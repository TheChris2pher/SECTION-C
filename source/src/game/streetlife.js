// Street life: the city does things on its own around the player.
//   - police foot chases: a thief runs, officers chase; stop the thief yourself for a police reward
//   - street fights: two men brawl, a crowd stops to watch; break it up (knock the aggressor down) for a tip
//   - road accidents: two cars crumpled at a junction, smoke, drivers arguing, horns
//   - bounties (phone → Bounties): wanted people at a last-seen spot; they run or fight; take them down for cash
// Host-driven; outside missions and cutscenes only. Non-graphic: people fall down, no blood.
import * as THREE from 'three';
import { G, local } from '../core/ctx.js';
import { Combat } from './combat.js';
import { Audio } from '../core/audio.js';
import { Npc } from '../actors/npc.js';
import { randomAppearance } from '../actors/human.js';
import { Vehicle } from '../vehicles/vehicles.js';
import { POI } from '../world/world.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const angTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const H = (x, z) => G.world.height(x, z);
const RR = Object.assign(() => Math.random(), { pick, int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)) });

const THIEF_NAMES = ['Pakete Raju', 'Chor Bire', 'Lukhe Kanchha', 'Jhole Sunil', 'Bhagge Dinesh', 'Tauke Ramesh'];
const BOUNTY = [
  { name: 'Kale Dai', crime: 'Extortion on the Ring Road', reward: 2500, armed: 'pistol' },
  { name: 'Sujan "Chakku"', crime: 'Knife robberies in Asan', reward: 1800, armed: 'lathi' },
  { name: 'Bishal Gurung', crime: 'Car theft ring', reward: 2200, armed: null, runner: true },
  { name: 'Tika "Topi" Ram', crime: 'Fake police checkpoint scam', reward: 3000, armed: 'pistol' },
  { name: 'Manoj the Ghost', crime: 'Bank card skimming', reward: 2800, armed: null, runner: true },
  { name: 'Dilli Bahadur', crime: 'Smuggling at the harbour', reward: 3500, armed: 'smg' },
];
const BOUNTY_SPOTS = ['buspark', 'market', 'bazaar', 'suburbs', 'park', 'warehouse2', 'cargo', 'quarry', 'toll', 'village', 'square', 'harbour'];

export const StreetLife = {
  events: [], t: 25, bounties: null, activeBounty: null,
  // a road point 25-60 m away from the player, preferably ahead of where they're looking
  spot(me, near = 25, far = 60) {
    const N = G.world.nodes; let best = null, bs = -1e9;
    const cy = Number.isFinite(G.Cam?.yaw) ? G.Cam.yaw + Math.PI : me.yaw, fx = Math.sin(cy), fz = Math.cos(cy);
    for (const a of N) {   // points every 6 m along the road edges near the player
      if (a.mountain || !a.n?.length || Math.hypot(a.x - me.pos.x, a.z - me.pos.z) > far + 220) continue;
      for (const j of a.n) { const b = N[j]; if (!b || b.mountain) continue; const L = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.floor(L / 6));
        for (let q = 0; q <= k; q++) { const t = q / k, n = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, d = Math.hypot(n.x - me.pos.x, n.z - me.pos.z); if (d < near || d > far) continue;
          let sc = ((n.x - me.pos.x) * fx + (n.z - me.pos.z) * fz) / d + Math.random() * 0.8; if (!Number.isFinite(sc)) sc = Math.random(); if (sc > bs) { bs = sc; best = n; } } } }
    if (!best) return null; const f = G.world.freeSpot(best.x + rnd(-4, 4), best.z + rnd(-4, 4), 1); return V3(f.x, H(f.x, f.z), f.z);
  },
  busy() { return !G.isHost || !G.running || G.inMenu || G.cutscene || G.missions?.active || Combat.wanted > 0; },
  update(dt) {
    if (!G.isHost || !G.running) return;
    const me = local(); if (!me) return;
    this.events = this.events.filter(Boolean);
    for (const ev of [...this.events]) { let done = false; try { done = ev.update(dt, me); } catch (e) { console.error('[streetlife]', e); done = true; } if (done) { ev.end?.(); this.events.splice(this.events.indexOf(ev), 1); } }
    this.bountyTick(dt, me);
    if (this.busy()) return;
    this.t -= dt; if (this.t > 0 || this.events.length >= 2) return;
    this.t = rnd(45, 90);
    const kind = pick(['chase', 'chase', 'fight', 'accident']);
    const ev = kind === 'chase' ? this.chase(me) : kind === 'fight' ? this.fight(me) : this.accident(me);
    if (ev) this.events.push(ev);
  },
  markers() {
    const out = []; for (const e of this.events) if (e && e.marker) { const m = e.marker(); if (m) out.push({ x: m.x, z: m.z, side: true }); }
    if (this.activeBounty) { const b = this.activeBounty; const p = b.target && !b.target.dead ? b.target.pos : b.at; out.push({ x: p.x, z: p.z, side: true }); }
    return out;
  },
  reward(n, text) { G.profile.money += n; G.events.emit('toast', `${text}  +Rs ${n}`, true); G.net?.broadcast({ t: 'toast', text: `${text} +Rs ${n}` }); Audio.success?.();
    G.campaign && (G.campaign.respect = (G.campaign.respect || 0) + Math.round(n / 100)); },
  // ---------------- police foot chase
  chase(me) {
    const at = this.spot(me, 30, 55); if (!at) return null;
    const away = angTo(me.pos, at);
    const thief = Combat.spawn({ x: at.x, z: at.z, faction: 'street', weapon: 'fists', hp: 40, name: pick(THIEF_NAMES) + ' (thief)', passive: true, leash: 1e9 });
    thief.noDrop = true;
    const cops = [0, 1].slice(0, Math.random() < 0.6 ? 2 : 1).map(i => { const back = G.world.freeSpot(at.x - Math.sin(away) * (9 + i * 2) + i * 1.5, at.z - Math.cos(away) * (9 + i * 2), 0.8);
      const c = Combat.spawn({ x: back.x, z: back.z, faction: 'police', weapon: 'pistol', passive: true, leash: 1e9 }); c.noDrop = true; return c; });
    let dir = away, turnT = 2, T = 0, caught = false, shout = 0;
    const flee = (dt, e) => {
      if (e.dead) return;
      turnT -= dt; if (turnT <= 0) { turnT = rnd(1.5, 3.5); dir += rnd(-0.9, 0.9); }
      // run away from whoever is closest of cops and player
      let th = cops.filter(c => !c.dead).concat([me]).sort((a, b) => a.pos.distanceTo(e.pos) - b.pos.distanceTo(e.pos))[0];
      if (th && th.pos.distanceTo(e.pos) < 14) dir = dir + Math.atan2(Math.sin(angTo(th.pos, e.pos) - dir), Math.cos(angTo(th.pos, e.pos) - dir)) * Math.min(1, dt * 2);
      const sp = 5.4, nx = e.pos.x + Math.sin(dir) * sp * dt, nz = e.pos.z + Math.cos(dir) * sp * dt, before = V3(nx, 0, nz);
      e.pos.x = nx; e.pos.z = nz; G.world.collide(e.pos, 0.35, e.pos.y + 0.3); if (Math.hypot(e.pos.x - before.x, e.pos.z - before.z) > 0.01) dir += Math.PI * 0.5 * (Math.random() < 0.5 ? 1 : -1); // hit a wall: turn
      e.pos.y = H(e.pos.x, e.pos.z); e.yaw = dir; e.speed = sp; e.state = 'run';
    };
    const chaseCop = (dt, c) => {
      if (c.dead) return; if (thief.dead || caught) { c.speed = 0; c.state = 'idle'; return; }
      const dx = thief.pos.x - c.pos.x, dz = thief.pos.z - c.pos.z, d = Math.hypot(dx, dz);
      if (d < 1.4) { caught = true; Audio.punch(); thief.hp = 0; thief.dead = true; thief.deadT = 0; G.events.emit('npcSay', c, 'Got you! Hands behind your back!'); return; }
      const sp = 5.0; c.pos.x += dx / d * sp * dt; c.pos.z += dz / d * sp * dt; G.world.collide(c.pos, 0.35, c.pos.y + 0.3); c.pos.y = H(c.pos.x, c.pos.z); c.yaw = Math.atan2(dx, dz); c.speed = sp; c.state = 'run';
    };
    thief.script = flee; cops.forEach(c => c.script = chaseCop);
    G.events.emit('hint', 'Police chase nearby — stop the thief (red marker) for a reward.');
    Audio.siren?.(true); setTimeout(() => { if (!Combat.wanted) Audio.siren?.(false); }, 4000);
    return {
      marker: () => thief.dead ? null : thief.pos,
      update: (dt) => {
        T += dt; shout -= dt;
        if (shout <= 0 && !thief.dead) { shout = rnd(4, 7); G.events.emit('npcSay', cops[0], pick(['Stop! Police!', 'Rok! Chor!', 'Somebody stop him!', 'Get back here!'])); }
        if (thief.dead && !caught) { this.reward(Math.round(rnd(5, 9)) * 100, 'Thief stopped — police reward'); caught = true; T = Math.max(T, 1e3); cops.forEach(c => { if (!c.dead) G.events.emit('npcSay', c, 'Thank you! Nice work.'); }); }
        if (thief.dead || caught) { return (this._cT = (this._cT || 0) + dt) > 8 ? (this._cT = 0, true) : false; }
        return T > 70 || thief.pos.distanceTo(me.pos) > 140;
      },
      end: () => { for (const e of [thief, ...cops]) { e.script = null; e.leave = true; e.alert = false; e.passive = true; } },
    };
  },
  // ---------------- street fight
  fight(me) {
    const at = this.spot(me, 18, 45); if (!at) return null;
    const a = Combat.spawn({ x: at.x, z: at.z, faction: 'street', weapon: 'fists', hp: 60, name: 'Troublemaker', passive: true, leash: 1e9 });
    const b = Combat.spawn({ x: at.x + 1.2, z: at.z + 0.4, faction: 'street', weapon: 'fists', hp: 60, passive: true, leash: 1e9 });
    a.noDrop = b.noDrop = true;
    let T = 0, swing = 0, paid = false;
    const brawl = (who, other) => (dt, e) => {
      if (e.dead || other.dead) { e.speed = 0; e.state = 'idle'; return; }
      const dx = other.pos.x - e.pos.x, dz = other.pos.z - e.pos.z, d = Math.hypot(dx, dz); e.yaw = Math.atan2(dx, dz);
      if (d > 1.3) { e.pos.x += dx / d * 2.2 * dt; e.pos.z += dz / d * 2.2 * dt; e.speed = 2.2; e.state = 'walk'; } else { e.speed = 0; e.state = 'idle'; }
      e.meleeT = Math.max(0, (e.meleeT || 0) - dt);
      if (d < 1.6 && Math.random() < dt * (who === a ? 1.1 : 0.7)) { e.meleeT = 0.45; e.meleeAlt = Math.random() < 0.5; Audio.punch(); other.hp -= who === a ? 6 : 4; other.hitT = 0.3; if (other.hp <= 0) { other.dead = true; other.deadT = 0; } }
    };
    a.script = brawl(a, b); b.script = brawl(b, a);
    // a crowd stops to watch
    const crowd = (G.npcs?.peds || []).filter(p => p.pos.distanceTo(at) < 30 && p.down <= 0).slice(0, 6);
    for (const p of crowd) { p.pause = 25; p.idleAct = null; p.yaw = angTo(p.pos, at); }
    G.events.emit('hint', 'A fight broke out — knock down the troublemaker to break it up.');
    return {
      marker: () => (a.dead && b.dead) ? null : a.pos,
      update: (dt) => {
        T += dt; swing -= dt;
        if (swing <= 0) { swing = rnd(3, 5); G.events.emit('npcSay', pick([a, b]), pick(['Kasto tauko kharab manche!', 'You want trouble?', 'Aija, aija!', 'Mero paisa firta de!', 'Hit me again, I dare you!'])); }
        for (const p of crowd) if (p.down <= 0) p.yaw = angTo(p.pos, a.pos);
        if (a.dead && !paid && a.target && G.actors[a.target.id]) { paid = true; if (a.pos.distanceTo(me.pos) < 25) this.reward(Math.round(rnd(2, 4)) * 100, 'Fight broken up — shopkeepers tipped you'); }
        return T > 40 || (a.dead || b.dead) && T > 6 || a.pos.distanceTo(me.pos) > 120;
      },
      end: () => { for (const e of [a, b]) { e.script = null; e.leave = true; e.alert = false; e.passive = true; } for (const p of crowd) p.pause = 0; },
    };
  },
  // ---------------- road accident
  accident(me) {
    const N = G.world.nodes; let n = null;
    let bd = 1e9; for (const c of N) { if (c.mountain) continue; const d = Math.hypot(c.x - me.pos.x, c.z - me.pos.z); const sc = Math.abs(d - 75) - (c.n.length >= 3 ? 20 : 0); if (d > 40 && d < 160 && sc < bd) { bd = sc; n = c; } }
    if (!n) return null;
    const yaw = Math.random() * 6.28, types = ['sedan', 'suv', 'van', 'scooter', 'sedan'];
    const c1 = new Vehicle(pick(types), n.x + 1.5, n.z, yaw, { id: 'acc' + Math.random().toString(36).slice(2, 6), persist: false });
    const c2 = new Vehicle(pick(['sedan', 'van', 'truck', 'suv']), n.x - 1.6, n.z + 2.6, yaw + 1.9, { id: 'acc' + Math.random().toString(36).slice(2, 6), persist: false });
    for (const c of [c1, c2]) { c.mission = true; c.health = Math.max(20, c.health * 0.35); c.speed = 0; c.locked = false; G.missionVehicles.push(c); }
    const drivers = [0, 1].map(i => { const p = new Npc(randomAppearance(RR), n.x + (i ? -3 : 3.5), n.z + (i ? 4 : -1.5), {}); return p; });
    let T = 0, honk = 1, argue = 0;
    // a little smoke from the crumpled bonnet
    const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0x777777, transparent: true, opacity: 0.35, depthWrite: false }));
    G.scene.add(smoke);
    return {
      update: (dt) => {
        T += dt; honk -= dt; argue -= dt;
        const mid = V3((drivers[0].pos.x + drivers[1].pos.x) / 2, 0, (drivers[0].pos.z + drivers[1].pos.z) / 2);
        drivers.forEach((d, i) => { const o = drivers[1 - i]; const dist = d.pos.distanceTo(o.pos); if (dist > 1.6) d.moveTo(dt, mid.x + (i ? -0.6 : 0.6), mid.z, 1.4); else { d.speed = 0; d.state = 'idle'; d.yaw = angTo(d.pos, o.pos); } d.sync(dt); });
        if (argue <= 0) { argue = rnd(2.5, 4); const d = pick(drivers); d.gesture = pick(['taunt', 'taunt', 'wave']); d.gestureT = 1.8; G.events.emit('npcSay', d, pick(['Aankha chaina? You hit my car!', 'Who will pay for this?', 'You were on the wrong side!', 'Call the traffic police!', 'My insurance… my boss will kill me.'])); }
        if (honk <= 0) { honk = rnd(1.5, 4); if (me.pos.distanceTo(mid) < 70) Audio.beep?.(380, 0.25, 'square', 0.05); }
        const sp = c1.pos.clone().add(V3(Math.sin(c1.yaw) * 1.6, 1.1 + (T * 0.6 % 1.6), Math.cos(c1.yaw) * 1.6)); smoke.position.copy(sp); smoke.scale.setScalar(0.6 + (T * 0.6 % 1.6)); smoke.material.opacity = 0.35 * (1 - (T * 0.6 % 1.6) / 1.6);
        return T > 120 || mid.distanceTo(me.pos) > 220;
      },
      end: () => { G.scene.remove(smoke); drivers.forEach(d => d.remove()); for (const c of [c1, c2]) { if (!c.driver) { c.remove?.(); const k = G.missionVehicles.indexOf(c); if (k >= 0) G.missionVehicles.splice(k, 1); } } },
    };
  },
  // ---------------- bounties
  boardList() {
    if (!this.bounties || G.t - (this.boardT || 0) > 600) { this.boardT = G.t; const done = G.campaign?.bountiesDone || [];
      this.bounties = BOUNTY.filter(b => !done.includes(b.name)).sort(() => Math.random() - 0.5).slice(0, 3).map(b => ({ ...b, spot: pick(BOUNTY_SPOTS) })); }
    return this.bounties;
  },
  takeBounty(b) {
    const p = POI[b.spot]; if (!p) return;
    const e0 = p.entrance || p, f = G.world.freeSpot(e0.x + rnd(-8, 8), e0.z + rnd(-8, 8), 1);
    this.activeBounty = { ...b, at: V3(f.x, H(f.x, f.z), f.z), target: null, t: 0 };
    G.events.emit('toast', `Bounty: ${b.name} — last seen near ${p.name}. Rs ${b.reward}`, true);
  },
  bountyTick(dt, me) {
    const b = this.activeBounty; if (!b) return;
    if (!b.target && me.pos.distanceTo(b.at) < 70) {
      const e = Combat.spawn({ x: b.at.x, z: b.at.z, faction: 'street', weapon: b.armed || 'fists', hp: 90, name: b.name + ' (WANTED)', passive: true, leash: 1e9 });
      e.noDrop = false; b.target = e; G.events.emit('hint', `${b.name} is here. Take him down.`);
      if (b.runner) { let dir = 0, turn = 0; e.script = (dt2, en) => { if (en.dead) return; const d = en.pos.distanceTo(me.pos); if (d > 22) { en.speed = 0; en.state = 'idle'; return; }
        turn -= dt2; if (turn <= 0) { turn = rnd(1, 2.5); dir = angTo(me.pos, en.pos) + rnd(-0.7, 0.7); } const sp = 5.6; en.pos.x += Math.sin(dir) * sp * dt2; en.pos.z += Math.cos(dir) * sp * dt2; G.world.collide(en.pos, 0.35, en.pos.y + 0.3); en.pos.y = H(en.pos.x, en.pos.z); en.yaw = dir; en.speed = sp; en.state = 'run'; }; }
      else setTimeout(() => { if (!e.dead) { e.passive = false; e.alert = true; e.target = me; } }, 1500);
    }
    if (b.target?.dead) { this.reward(b.reward, `Bounty collected: ${b.name}`); (G.campaign.bountiesDone ||= []).push(b.name); this.bounties = this.bounties?.filter(x => x.name !== b.name); b.target.leave = true; this.activeBounty = null; }
    else if (b.target && b.target.pos.distanceTo(me.pos) > 220) { G.events.emit('toast', `${b.name} got away. The bounty is still open.`); b.target.script = null; b.target.leave = true; b.target = null; }
  },
  clear() { for (const e of this.events) e.end?.(); this.events = []; },
};
