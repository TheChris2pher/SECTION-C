// Mission system v2: data-driven missions run as a state machine on the host.
// Two kinds of steps:
//  - together steps: the whole crew (humans + AI) does it at one place (heists, battles, escapes)
//  - split steps: every character has their OWN job at a different location, at the same time.
//    Human-played characters do theirs; AI-played characters really travel there (on foot or
//    by car) and do it themselves, so nothing is auto-completed out of nowhere.
// Every step type works the same whether a human or the AI plays the role.
import * as THREE from 'three';
import { G, local } from '../core/ctx.js';
import { POI } from '../world/world.js';
import { Interact } from './interaction.js';
import { Dialogue } from './dialogue.js';
import { Cutscene } from './cutscene.js';
import { CHAR, levelFromXp } from '../actors/characters.js';
import { Vehicle } from '../vehicles/vehicles.js';
import { buildShip } from '../vehicles/boats.js';
import { Audio } from '../core/audio.js';
import { saveAll } from '../core/save.js';
import { Combat } from './combat.js';
import { MAIN, SIDE } from './story.js';

export const ALL = [...MAIN, ...SIDE];
const BYID = Object.fromEntries(ALL.map(m => [m.id, m]));

export function point(at, inside = false) {
  if (typeof at === 'object') return at;
  const [pid, st] = at.split(':'); const p = POI[pid];
  if (!p) { console.warn('unknown POI', at); return { x: 0, z: 0 }; }
  if (st) { const s = p.stations?.find(s => s.id === st); if (s) return { x: s.x, z: s.z, y: p.y }; const n = +st; if (!isNaN(n)) { const a = n * 2.1; return { x: p.entrance.x + Math.cos(a) * 14, z: p.entrance.z + Math.sin(a) * 14 }; } }
  const q = inside && p.type === 'int' ? { x: p.x, z: p.z } : p.entrance;
  return { x: q.x, z: q.z, y: p.y };
}
const placeName = (at) => typeof at === 'string' ? (POI[at.split(':')[0]]?.name || 'the marker') : 'the marker';
const humans = () => Object.values(G.actors).filter(a => a.control !== 'ai');
const isAI = (id) => G.actors[id] && G.actors[id].control === 'ai';
const near = (a, p, r) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < r;
const upNear = (p, r, role) => Object.values(G.actors).filter(a => (!role || a.id === role) && !(a.downT > 0) && near(a.vehicle ? a.vehicle : a, p, r));
const roleTxt = (role) => role ? `[${CHAR[role].short}] ` : '';
let TAGN = 1;

// BFS path over the road graph
export function roadPath(fromP, toP) {
  const N = G.world.nodes, nearest = (p) => { let b = 0, bd = 1e9; N.forEach((n, i) => { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; b = i; } }); return b; };
  const s = nearest(fromP), e = nearest(toP), prev = new Map([[s, -1]]), q = [s];
  while (q.length) { const c = q.shift(); if (c === e) break; for (const n of N[c].n) if (!prev.has(n)) { prev.set(n, c); q.push(n); } }
  const path = []; let c = e; while (c !== -1 && c != null) { path.unshift(N[c]); c = prev.get(c); }
  path.push({ x: toP.x, z: toP.z });
  return path;
}
G.roadPath = roadPath;

// give an AI a job: walk / drive there, then do it for `dur` seconds (or stay until the step ends)
function aiJob(role, p, o = {}) { const a = G.actors[role]; if (!a) return; a.task = { x: p.x, z: p.z, dur: o.dur ?? 3, solo: o.solo ?? false, stay: !!o.stay, done: o.done, arriveCb: o.arrive }; }
function clearJob(role) { const a = G.actors[role]; if (a && a.task) a.task = null; }

// ---------------------------------------------------------------------------
const H = {}; // handlers: (step, ctx) -> { update(dt)->'done'|'fail'|null, cleanup(), text, progress, markers }

H.scene = (s) => {
  let fin = false; const M = G.missions, m = M.active, first = M.stepIdx === 0 && !M.titled;
  if (first) M.titled = true;
  let at = null; try { at = point(s.at || m.start, false); } catch (e) {}
  Cutscene.play({ lines: s.lines, intro: first, at: first ? at : null, title: m.title, sub: m.side ? 'SIDE JOB' : `CHAPTER ${m.ch}`, seed: (m.id.charCodeAt(m.id.length - 1) % 7) * 0.9, done: () => fin = true });
  return { text: 'Cutscene', update: () => fin ? 'done' : null, cleanup() { if (!fin) { if (Cutscene.cur) Cutscene.finish(true); if (Dialogue.cur) Dialogue.end(); } } }; };
// radio / phone lines: never block the game (used for far-away teammates in split jobs)
H.radio = (s) => { let i = 0, t = 0.2; return { text: s.text || '', update(dt) { t -= dt; if (t <= 0) { if (i >= s.lines.length) return 'done'; const [who, txt] = s.lines[i++]; G.events.emit('bark', who, txt); G.net?.broadcast({ t: 'bark', who, text: txt }); t = Math.min(4.5, 1.2 + txt.length * 0.05); } } }; };

H.goto = (s, ctx) => {
  const p = point(s.at, s.inside), r = s.r || 6, role = s.role;
  if (role && isAI(role)) { let fin = false; aiJob(role, p, { dur: 0.2, solo: ctx.split, done: () => fin = true }); return { text: `${CHAR[role].short} is heading to ${placeName(s.at)}`, markers: [p], update: () => fin ? 'done' : null, cleanup() { clearJob(role); } }; }
  return {
    text: roleTxt(role) + (s.text || `Go to ${placeName(s.at)}`), markers: [p],
    update() {
      const hs = humans().filter(h => !role || h.id === role);
      const ok = s.all ? hs.every(h => near(h, p, r)) && Object.values(G.actors).filter(a => a.control === 'ai').every(a => near(a, p, r + 25) || a.vehicle) : hs.some(h => near(h, p, r));
      if (ok) { if (s.time != null) G.sky.setTime(s.time); if (s.weather) G.sky.setWeather(s.weather, true); return 'done'; }
    },
  };
};

H.talk = (s, ctx) => {
  const p = point(s.at, s.inside ?? false); let fin = false, started = false;
  const npc = s.npc ? G.npcs.addNamed(s.npc.id, s.npc.name, p.x + 1.2, p.z + 1.2, s.npc.look, s.npc.yaw || 0) : null;
  const talkTo = npc ? npc.name : (CHAR[s.with]?.short || 'them');
  const target = () => npc ? npc.pos : G.actors[s.with]?.pos || p;
  const role = s.role;
  let radio = null;
  const begin = (actor) => { if (started) return; started = true; if (npc) npc.yaw = Math.atan2(actor.pos.x - npc.pos.x, actor.pos.z - npc.pos.z);
    // an AI teammate far from every human talks "off screen": lines arrive as radio barks
    if (ctx.split && (actor.control === 'ai' || humans().length > 1)) { radio = H.radio({ lines: s.lines }); return; }
    Dialogue.play(s.lines, () => fin = true); };
  let id = null;
  if (role && isAI(role)) { const t = target(); aiJob(role, { x: t.x + 1.5, z: t.z }, { dur: 0.5, solo: ctx.split, done: () => begin(G.actors[role]) }); }
  else id = Interact.add({ owner: 'mission', pos: target, r: 3, label: `Talk to ${talkTo}`, role, act: begin });
  return { text: roleTxt(role) + (s.text || `Talk to ${talkTo}`), markers: [target()], live: () => [target()],
    update(dt) { if (radio) { if (radio.update(dt) === 'done') return 'done'; return null; } return fin ? 'done' : null; },
    cleanup() { id && Interact.remove(id); clearJob(role); if (s.npc && !s.keep) setTimeout(() => G.npcs.removeNamed(s.npc.id), 15000); } };
};

// press USE once, then stay close while the bar fills (hack a terminal, crack a safe, plant, empty a register…)
H.hold = (s, ctx) => {
  const p = point(s.at, s.inside ?? false), dur = s.dur || 6, r = s.r || 3, role = s.role; let prog = 0, who = null, id = null, alarmed = false;
  const prop = s.prop !== false ? markerProp(p, s.prop || 'box') : null;
  const start = (a) => { who = a.id; Interact.remove(id); id = null; Audio.ui(); };
  if (role && isAI(role)) aiJob(role, p, { stay: true, solo: ctx.split, arrive: () => { who = role; } });
  else id = Interact.add({ owner: 'mission', x: p.x, z: p.z, y: p.y, r: 2.4, label: s.label || 'Start', role, act: start });
  return {
    text: roleTxt(role) + (s.text || s.label || 'Work on it') + (who ? ' — stay close' : ''), markers: [p], get progress() { return prog / dur; },
    update(dt) {
      if (!who) return;
      const a = G.actors[who]; const ok = a && !(a.downT > 0) && near(a, p, a.control === 'ai' ? Math.max(r, 10) : r) && !a.vehicle;
      if (ok) { prog += dt * (a.id === 'kushal' ? 1.4 : 1); a.interacting = 0.2; } else if (a && a.control !== 'ai' && prog > 0) { prog = Math.max(0, prog - dt * 0.3); G.events.emit('hint', 'Stay close to finish!'); }
      if (s.alarm && !alarmed && prog > dur * (s.alarmAt ?? 0.3)) { alarmed = true; if (s.alarm.wanted) Combat.setWanted(s.alarm.wanted); if (s.alarm.faction) Combat.squad(point(s.alarm.at || s.at, false), { faction: s.alarm.faction, n: s.alarm.n || 4, tag: ctx.tag, radius: 14 }); G.events.emit('toast', s.alarm.text || 'Alarm! They know you are here.'); }
      if (prog >= dur) { if (s.money) G.missions.cash(s.money); G.events.emit('toast', s.done || 'Done!'); return 'done'; }
    },
    cleanup() { id && Interact.remove(id); prop && G.scene.remove(prop); clearJob(role); },
  };
};
function markerProp(p, kind) {
  const col = { box: '#4a4f55', safe: '#3a3d42', bag: '#2a2a2a', bomb: '#5a3a2a', cash: '#4a7a3a', laptop: '#22252a' }[kind] || '#4a4f55';
  const sz = { safe: [0.8, 1.0, 0.7], bag: [0.6, 0.35, 0.35], laptop: [0.4, 0.05, 0.3], cash: [0.5, 0.3, 0.4], bomb: [0.4, 0.3, 0.3] }[kind] || [0.6, 0.6, 0.6];
  const m = new THREE.Mesh(new THREE.BoxGeometry(...sz), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: kind === 'safe' ? 0.6 : 0.1 }));
  m.position.set(p.x + 0.6, (p.y ?? G.world.height(p.x, p.z)) + sz[1] / 2 + (kind === 'laptop' ? 0.8 : 0), p.z + 0.6); m.castShadow = true; G.scene.add(m); return m;
}

// grab bags of cash / items scattered around a spot (each one: walk up + USE)
H.loot = (s, ctx) => {
  const base = point(s.at, s.inside ?? false), n = s.n || 4, left = new Set(), ids = [], props = [], role = s.role;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4, rr = s.spread ?? 5, p = { x: base.x + Math.cos(a) * rr, z: base.z + Math.sin(a) * rr, y: base.y };
    const pp = new THREE.Vector3(p.x, 0, p.z); G.world.collide(pp, 0.6, 0.2); p.x = pp.x; p.z = pp.z;
    const m = markerProp(p, s.prop || 'cash'); props.push({ m, p, i }); left.add(i);
    if (!(role && isAI(role))) ids.push(Interact.add({ owner: 'mission', x: p.x + 0.6, z: p.z + 0.6, y: p.y, r: 2.2, label: s.label || 'Grab the cash', role, act: (who) => take(i, who) }));
  }
  const take = (i, who) => { if (!left.has(i)) return; left.delete(i); G.scene.remove(props[i].m); Interact.remove(ids[i]); Audio.success(); if (s.money) G.missions.cash(Math.round(s.money / n), who); };
  if (role && isAI(role)) { const next = () => { const k = [...left][0]; if (k == null) return; const q = props[k].p; aiJob(role, q, { dur: 1.2, solo: ctx.split, done: () => { take(k, G.actors[role]); next(); } }); }; next(); }
  return { text: roleTxt(role) + (s.text || 'Grab the loot'), get markers() { return [...left].map(i => props[i].p); }, get progress() { return 1 - left.size / n; },
    update: () => left.size === 0 ? 'done' : null, cleanup() { props.forEach(o => G.scene.remove(o.m)); ids.forEach(i => Interact.remove(i)); clearJob(role); } };
};

// beat everybody at a spot. Optional waves and a boss. Everyone nearby (humans + AI) can help.
H.fight = (s, ctx) => {
  const at = point(s.at, s.inside ?? false), role = s.role, tag = ctx.tag, waves = s.waves || [s.n || 5]; let wave = 0, waveT = 0;
  const spawnWave = () => Combat.squad(at, { faction: s.faction || 'street', n: waves[wave], tag, radius: s.radius ?? 10, weapon: s.weapon, passive: s.passive && wave === 0, boss: wave === waves.length - 1 ? s.boss : null, bossWeapon: s.bossWeapon, hold: s.hold, rot: wave * 1.3 });
  spawnWave();
  if (role && isAI(role)) aiJob(role, at, { stay: true, solo: ctx.split });
  else if (ctx.split && role) {} // human does it
  return {
    get text() { const l = Combat.left(tag).length; return roleTxt(role) + (s.text || `Take out the ${s.label || 'enemies'}`) + ` (${l} left${waves.length > 1 ? `, wave ${wave + 1}/${waves.length}` : ''})`; },
    get markers() { const l = Combat.left(tag); return l.length ? l.slice(0, 6).map(e => e.pos) : [at]; },
    get progress() { const tot = waves.reduce((a, b) => a + b, 0) + (s.boss ? 1 : 0), done = waves.slice(0, wave).reduce((a, b) => a + b, 0) + (waves[wave] + (wave === waves.length - 1 && s.boss ? 1 : 0) - Combat.left(tag).length); return Math.max(0, done / tot); },
    update(dt) {
      if (Combat.left(tag).length === 0) { if (wave < waves.length - 1) { waveT += dt; if (waveT > 2.5) { waveT = 0; wave++; spawnWave(); G.events.emit('toast', 'More of them are coming!'); } return; } return 'done'; }
    },
    cleanup() { Combat.clear(tag); clearJob(role); },
  };
};

// stay in the area until the timer runs out while enemies keep attacking
H.defend = (s, ctx) => {
  const at = point(s.at, s.inside ?? false), dur = s.dur || 60, r = s.r || 25, tag = ctx.tag, role = s.role; let t = 0, spawnT = 2, away = 0, arrived = false;
  if (role && isAI(role)) aiJob(role, at, { stay: true, solo: ctx.split });
  return {
    get text() { return roleTxt(role) + (arrived ? (s.text || 'Hold the position') : 'Get to the position: ' + (s.text || 'hold it')); }, markers: [at], get progress() { return t / dur; }, get timer() { return dur - t; },
    update(dt) {
      const here = upNear(at, r, role).length > 0;
      if (here) arrived = true;
      if (!arrived) return; // the clock (and the attack) starts once the defender gets there
      if (here) { t += dt; away = 0; } else { away += dt; if (away > 3 && !(role && isAI(role))) G.events.emit('hint', 'Get back to the position!'); if (away > 25) return 'fail'; }
      spawnT -= dt; if (spawnT <= 0 && Combat.left(tag).length < (s.max || 6)) { spawnT = s.every || 9; const a = Math.random() * Math.PI * 2; Combat.squad({ x: at.x + Math.cos(a) * 45, z: at.z + Math.sin(a) * 45, y: at.y }, { faction: s.faction || 'baagh', n: s.n || 3, tag, radius: 4 }).forEach(e => { e.alert = true; e.leash = 200; }); }
      if (t >= dur) return 'done';
    },
    failText: 'You abandoned the position.',
    cleanup() { Combat.clear(tag); clearJob(role); },
  };
};

// take out one named target (with bodyguards). Target may run to a car and flee.
H.kill = (s, ctx) => {
  const at = point(s.at, s.inside ?? false), tag = ctx.tag, role = s.role;
  const guards = Combat.squad(at, { faction: s.faction || 'baagh', n: s.guards ?? 3, tag, radius: s.radius ?? 8, passive: s.passive, weapon: s.weapon });
  const boss = Combat.spawn({ faction: s.faction || 'baagh', x: at.x, z: at.z, y: at.y, tag, boss: true, name: s.name || 'Target', weapon: s.bossWeapon || 'pistol', hp: s.hp, passive: s.passive, leash: 80 });
  let car = null, fleeing = false;
  if (s.flee && !(s.role && isAI(s.role))) { const sp = G.roadSpotNear(at); car = new Vehicle(s.flee, sp.x, sp.z, sp.yaw, { color: '#151515', persist: false }); car.mission = true; G.missionVehicles.push(car); }
  if (role && isAI(role)) aiJob(role, at, { stay: true, solo: ctx.split });
  let path = null, pi = 1;
  return {
    text: roleTxt(role) + (s.text || `Take out ${s.name}`), get markers() { return [car && fleeing ? car.pos : boss.pos]; },
    update(dt) {
      if (boss.dead) return 'done';
      if (car && !fleeing && boss.alert && boss.hp < boss.maxHp * 0.7) { fleeing = true; G.events.emit('toast', `${s.name} is running to a car!`); }
      if (fleeing && car) {
        if (!car.wrecked && !car.driver && boss.pos.distanceTo(car.pos) > 2) { const dx = car.pos.x - boss.pos.x, dz = car.pos.z - boss.pos.z; boss.moveDir(dt, dx, dz, 5); boss.yaw = Math.atan2(dx, dz); }
        else if (!car.wrecked) { // in the car: drive away along the roads
          boss.inCar = true; boss.pos.copy(car.pos); boss.model.root.visible = false; car.ai = true;
          if (!path) { const away = { x: car.pos.x + (car.pos.x > 0 ? -600 : 600), z: car.pos.z + (car.pos.z > 0 ? -500 : 500) }; path = roadPath(car.pos, away); }
          const n = path[pi]; if (!n) { return 'fail'; }
          const dx = n.x - car.pos.x, dz = n.z - car.pos.z; if (Math.hypot(dx, dz) < 8) pi++;
          const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - car.yaw), Math.cos(want - car.yaw));
          const dmin = Math.min(...humans().map(h => h.pos.distanceTo(car.pos)));
          car.input = { thr: Math.abs(diff) > 1.1 ? 0.3 : dmin > 90 ? 0.55 : 0.85, st: Math.max(-1, Math.min(1, diff * 2.2)), hb: false };
          if (dmin > 320) return 'fail';
        } else if (boss.inCar) { boss.inCar = false; boss.model.root.visible = true; boss.dead = true; boss.hp = 0; } // car destroyed
      }
    },
    failText: `${s.name || 'The target'} got away.`,
    cleanup() { Combat.clear(tag); if (car) { car.remove(); G.missionVehicles.splice(G.missionVehicles.indexOf(car), 1); } clearJob(role); },
  };
};

// sniper contract: get to the vantage point, then pick off the targets before they leave
H.snipe = (s, ctx) => {
  const van = point(s.at, false), tgt = point(s.target, s.inside ?? false), tag = ctx.tag, n = s.n || 3;
  let phase = 0, targets = [], T = s.time || 120, given = false;
  return {
    get text() { return phase === 0 ? (s.goText || `Get to the vantage point (${placeName(s.at)})`) : `${s.text || 'Snipe the targets'} — ${targets.filter(t => !t.dead).length} left · ${Math.ceil(T)} s`; },
    get timer() { return phase ? T : null; },
    get markers() { return phase === 0 ? [van] : targets.filter(t => !t.dead).map(t => t.pos); },
    update(dt) {
      const me = local();
      if (phase === 0) {
        if (me && Math.hypot(me.pos.x - van.x, me.pos.z - van.z) < 6) {
          phase = 1; if (!given) { given = true; Combat.give('sniper', 15); G.net?.broadcast({ t: 'giveW', w: 'sniper', n: 15 }); }
          for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const e = Combat.spawn({ faction: s.faction || 'seth', x: tgt.x + Math.cos(a) * 5, z: tgt.z + Math.sin(a) * 5, tag, name: i === 0 ? (s.name || 'Target') : null, boss: i === 0, weapon: 'pistol', passive: true, leash: 30 }); targets.push(e); }
          G.events.emit('toast', 'In position. Hold your breath — aim (right mouse) and fire.', true);
        }
        return null;
      }
      T -= dt; if (targets.every(t => t.dead)) return 'done';
      if (T <= 0) { this.failText = 'The targets got away.'; return 'fail'; }
      // targets mill around; once shooting starts they panic and run for cover
      for (const t of targets) if (!t.dead && t.passive && Math.random() < dt * 0.2) { t.yaw += (Math.random() - 0.5) * 2; }
      return null;
    },
    cleanup() {},
  };
};
// flying: board the plane at the airport, fly through the rings, optionally drop cargo or land
H.fly = (s, ctx) => {
  const rings = (s.rings || []).map(([x, z, y]) => ({ x, z, y }));
  const plane = () => G.vehicles.find(v => v.id === 'airport_plane');
  let i = 0, meshes = [], T = s.time || 240;
  const mk = (r) => { const m = new THREE.Mesh(new THREE.TorusGeometry(14, 1.1, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.75 })); m.position.set(r.x, r.y, r.z); G.scene.add(m); return m; };
  return {
    get text() { const p = plane(), me = local(); if (!me?.vehicle || me.vehicle !== p) return 'Get in the plane at Mahanagar Airport (W throttle · Shift climb · Ctrl dive · A/D bank)';
      return i < rings.length ? `${s.text || 'Fly through the rings'} — ${i}/${rings.length} · ${Math.ceil(T)} s` : (s.land ? 'Land back on the runway' : 'Done'); },
    get markers() { const p = plane(), me = local(); if (!me?.vehicle || me.vehicle !== p) return [p ? p.pos : { x: 3770, z: 200 }]; return i < rings.length ? [rings[i]] : s.land ? [{ x: 4200, z: 200 }] : []; },
    get timer() { return local()?.vehicle === plane() ? T : null; },
    update(dt) {
      const p = plane(), me = local(); if (!p) return 'done';
      if (p.wrecked) { this.failText = 'The plane went down.'; return 'fail'; }
      if (me?.vehicle !== p) return null;
      if (!meshes.length) meshes = rings.map(mk);
      T -= dt; if (T <= 0) { this.failText = 'Too slow.'; return 'fail'; }
      meshes.forEach((m, k) => { m.material.color.set(k === i ? 0xffd84a : 0x6a8aff); m.visible = k >= i; m.lookAt(p.pos.x, m.position.y, p.pos.z); });
      if (i < rings.length) { const r = rings[i]; if (Math.hypot(p.pos.x - r.x, p.pos.z - r.z) < 16 && Math.abs(p.pos.y - r.y) < 16) { i++; Audio.ui(); if (s.drop && i === rings.length) G.events.emit('toast', 'Cargo dropped!', true); } return null; }
      if (s.land) return p.onGround && Math.abs(p.speed) < 3 && Math.hypot(p.pos.x - 4200, p.pos.z - 200) < 600 ? 'done' : null;
      return 'done';
    },
    cleanup() { for (const m of meshes) G.scene.remove(m); },
  };
};
// lake job: take a speedboat, run down the smugglers' ship, board it, clear the deck, sail back
H.ship = (s, ctx) => {
  const sh = buildShip(); G.scene.add(sh.g);
  const C = { x: -3000, z: 0 }, RX = 330, RZ = 900; let ang = Math.random() * 6.28, phase = 0, plat = null, crew = [], boat = null, T = s.time || 300;
  const shipPos = () => ({ x: C.x + Math.cos(ang) * RX, z: C.z + Math.sin(ang) * RZ });
  const place = () => { const p = shipPos(), p2 = { x: C.x + Math.cos(ang + 0.01) * RX, z: C.z + Math.sin(ang + 0.01) * RZ }; sh.g.position.set(p.x, 0, p.z); sh.g.rotation.y = Math.atan2(p2.x - p.x, p2.z - p.z); };
  place();
  const toWorld = (lx, lz) => { const y = sh.g.rotation.y, c = Math.cos(y), si = Math.sin(y); return { x: sh.g.position.x + lx * c + lz * si, z: sh.g.position.z - lx * si + lz * c }; };
  return {
    get text() { return ['Take a speedboat at Tal Nagar Harbour', `Run down the smugglers' ship — ${Math.ceil(T)} s`, `Clear the deck — ${crew.filter(e => !e.dead).length} left`, 'Back in the boat — return to the harbour'][phase]; },
    get markers() { const hb = G.missionPoint('harbour', false); return [phase === 0 ? (G.vehicles.find(v => v.id === 'boat_1')?.pos || hb) : phase === 3 ? hb : sh.g.position]; },
    get timer() { return phase === 1 ? T : null; },
    update(dt) {
      const me = local(); if (!me) return null;
      if (phase <= 1) { ang += dt * (s.speed || 8) / ((RX + RZ) / 2); place(); }
      if (phase === 0) { if (me.vehicle?.def.kind === 'boat') { phase = 1; boat = me.vehicle; G.events.emit('toast', 'Catch the ship — come alongside to board her.', true); } return null; }
      if (phase === 1) {
        T -= dt; if (T <= 0) { this.failText = 'The ship reached the far shore.'; return 'fail'; }
        if (!me.vehicle || me.vehicle.def.kind !== 'boat') return null;
        const d = Math.hypot(me.pos.x - sh.g.position.x, me.pos.z - sh.g.position.z);
        if (d < 20) {   // board: the crew climbs up, the ship cuts its engines
          phase = 2; boat = me.vehicle; const side = toWorld(7, 0); boat.pos.set(side.x, 0.05, side.z); boat.speed = 0; boat.yaw = sh.g.rotation.y;
          plat = { x: sh.g.position.x, z: sh.g.position.z, yaw: sh.g.rotation.y, hw: sh.halfW, hl: sh.halfL, y: sh.deckY }; G.world.platforms.push(plat);
          const aboard = Object.values(G.actors).filter(a => a.vehicle === boat);
          aboard.forEach((a, i) => { G.vehicleExit(a, true); const p = toWorld(2.5 - i * 1.2, 6 - i); a.place(p.x, p.z, sh.g.rotation.y); a.pos.y = sh.deckY; });
          for (let i = 0; i < (s.n || 6); i++) { const p = toWorld((i % 2 ? 2 : -2), -9 + i * 3.2); crew.push(Combat.spawn({ faction: s.faction || 'seth', x: p.x, z: p.z, y: sh.deckY, tag: ctx.tag, weapon: i % 3 ? 'smg' : 'shotgun', name: i === 0 ? (s.boss || 'Captain') : null, boss: i === 0 })); }
          G.events.emit('toast', 'Boarded! Clear the deck.', true);
        }
        return null;
      }
      if (phase === 2) { if (crew.every(e => e.dead)) { phase = 3; G.profile.money += s.money || 0; if (s.money) G.events.emit('toast', `Cargo taken: +Rs ${s.money}`, true); } return null; }
      if (phase === 3) { const hb = G.missionPoint('harbour', false); return Math.hypot(me.pos.x - hb.x, me.pos.z - hb.z) < 60 ? 'done' : null; }
      return null;
    },
    cleanup() { G.scene.remove(sh.g); if (plat) { const k = G.world.platforms.indexOf(plat); if (k >= 0) G.world.platforms.splice(k, 1); } },
  };
};
H.drive = (s, ctx = {}) => {
  const p = point(s.to), r = s.r || 12, role = s.role; let t = s.time || 0;
  if (role && isAI(role)) { let fin = false; aiJob(role, p, { dur: 0.3, solo: true, done: () => fin = true }); return { text: `${CHAR[role].short} is driving to ${placeName(s.to)}`, markers: [p], update: () => fin ? 'done' : null, cleanup() { clearJob(role); } }; }
  if (s.wanted) Combat.setWanted(s.wanted);
  let ambT = s.ambush ? 6 : 0, ambN = 0;
  return {
    get text() { return roleTxt(role) + (s.text || `Drive to ${placeName(s.to)}`) + (s.ambush && Combat.left(ctx.tag).length ? ` — ${s.ambush.label || 'they are chasing you!'} (${Combat.left(ctx.tag).length})` : ''); },
    markers: [p],
    get timer() { return s.time ? t : null; },
    update(dt) {
      if (s.time) { t -= dt; if (t <= 0) return 'fail'; }
      if (s.ambush && humans().some(h => h.vehicle)) { ambT -= dt; if (ambT <= 0 && ambN < (s.ambush.cars || 2)) { ambN++; ambT = s.ambush.every || 14; const h = humans().find(h => h.vehicle) || humans()[0]; const back = (h.vehicle ? h.vehicle.yaw : h.yaw) + Math.PI; Combat.carSquad({ x: h.pos.x + Math.sin(back) * 80, z: h.pos.z + Math.cos(back) * 80 }, { faction: s.ambush.faction || 'baagh', tag: ctx.tag, crew: s.ambush.crew || 2 }); G.events.emit('toast', s.ambush.alert || 'Car behind you — they are shooting!'); } }
      const ok = humans().some(h => (!role || h.id === role) && near(h, p, h.vehicle ? r : Math.max(r, 14))); // walking there counts too
      if (ok && s.clean && Combat.wanted > 0) { G.events.emit('hint', 'Lose the police first!'); return null; }
      return ok ? 'done' : null;
    },
    failText: 'You ran out of time.',
    cleanup() { Combat.clearCars(ctx.tag); Combat.clear(ctx.tag); },
  };
};

// protect an allied vehicle driving across the city while enemy cars attack it
H.escort = (s, ctx) => {
  const from = point(s.from), to = point(s.to), path = roadPath(from, to);
  const v = new Vehicle(s.vtype || 'van', path[0].x, path[0].z, 0, { color: s.color || '#e8e8e0', persist: false }); v.ai = true; v.mission = true; v.health = s.hp || 160; v.escort = true;
  G.missionVehicles.push(v); Combat.escortTarget = v; let i = 1, started = false, spawnT = 8, n = 0, stuckT = 0, revT = 0, tries = 0;
  return {
    get text() { return (s.text || `Protect the ${s.label || 'van'} until it reaches ${placeName(s.to)}`) + ` — ${Math.max(0, Math.round(v.health))}%`; },
    markers: [v.pos], live: () => [v.pos], get progress() { return Math.min(1, i / path.length); },
    update(dt) {
      if (v.wrecked || v.health <= 0) { if (!v.wrecked) Combat.explode(v); return 'fail'; }
      const dmin = Math.min(...humans().map(h => h.pos.distanceTo(v.pos)));
      if (!started) { if (dmin < 40) { started = true; G.events.emit('toast', 'Moving out — stay close!'); } else return null; }
      const tgt = path[i]; if (!tgt) { v.input = { thr: 0, st: 0, hb: true }; return 'done'; }
      const dx = tgt.x - v.pos.x, dz = tgt.z - v.pos.z; if (Math.hypot(dx, dz) < 8) i++;
      const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw));
      const slow = dmin > 60 ? 0 : dmin > 35 ? 0.35 : 0.6; // waits for the crew
      v.input = { thr: Math.abs(diff) > 1.2 ? 0.2 : slow, st: Math.max(-1, Math.min(1, diff * 2.2)), hb: slow === 0 };
      // stuck on a kerb, a wall or another car: back up and try again; never stall for good
      stuckT = slow > 0 && Math.abs(v.speed) < 0.6 ? stuckT + dt : Math.max(0, stuckT - dt * 2);
      if (revT > 0) { revT -= dt; v.input = { thr: -0.7, st: -Math.sign(diff || 1), hb: false }; }
      else if (stuckT > 2.5) { revT = 1.4; stuckT = 0; tries++; }
      if (tries >= 3 && tgt) { // still stuck: hop a few metres past the obstacle along the road
        const d = Math.hypot(dx, dz) || 1, hop = Math.min(10, d - 1); v.pos.x += dx / d * hop; v.pos.z += dz / d * hop; v.pos.y = G.world.height(v.pos.x, v.pos.z); v.yaw = want; v.speed = 0; tries = 0; }
      if (Math.abs(v.speed) > 15 && v.input.thr > 0) v.input.thr = 0; // a convoy speed the crew can keep up with
      spawnT -= dt; if (spawnT <= 0 && n < (s.cars || 3)) { spawnT = s.every || 16; n++; const back = v.yaw + Math.PI; Combat.carSquad({ x: v.pos.x + Math.sin(back) * 90, z: v.pos.z + Math.cos(back) * 90 }, { faction: s.faction || 'baagh', tag: ctx.tag, crew: 2 }); G.events.emit('toast', 'Enemy car incoming!'); }
      // enemies near the van shoot it
      for (const e of Combat.left(ctx.tag)) if (e.pos.distanceTo(v.pos) < 30) v.health -= dt * (e.car ? 1.6 : 1);
      if (dmin > 250) return 'fail';
    },
    failText: `The ${s.label || 'van'} was lost.`,
    cleanup() { Combat.escortTarget = null; Combat.clearCars(ctx.tag); Combat.clear(ctx.tag); setTimeout(() => { v.remove(); const k = G.missionVehicles.indexOf(v); if (k >= 0) G.missionVehicles.splice(k, 1); }, 3000); },
  };
};

// hit squads in cars attack while you stay alive (e.g. after a heist): survive until they are all down
H.carfight = (s, ctx) => {
  let n = 0, spawnT = 1;
  return {
    get text() { return (s.text || 'Take out the attack cars') + ` (${(s.cars || 3) - n + Combat.left(ctx.tag).length > 0 ? Combat.left(ctx.tag).length + ' gunmen' : ''})`; },
    get markers() { return Combat.left(ctx.tag).slice(0, 6).map(e => e.pos); },
    update(dt) {
      spawnT -= dt; if (spawnT <= 0 && n < (s.cars || 3)) { n++; spawnT = s.every || 7; const h = humans()[0]; const a = Math.random() * 6.28; Combat.carSquad({ x: h.pos.x + Math.cos(a) * 90, z: h.pos.z + Math.sin(a) * 90 }, { faction: s.faction || 'baagh', tag: ctx.tag, crew: s.crew || 3 }); }
      if (n >= (s.cars || 3) && Combat.left(ctx.tag).length === 0) return 'done';
    },
    cleanup() { Combat.clearCars(ctx.tag); Combat.clear(ctx.tag); },
  };
};

// lose the police
H.escape = (s, ctx = {}) => {
  const role = s.role;
  if (role && isAI(role)) { // an AI teammate's own getaway: real police cars chase them across the city
    const a = G.actors[role], tag = (ctx.tag || 'esc') + 'p', ang = Math.random() * Math.PI * 2;
    const far = G.roadSpotNear({ x: a.pos.x + Math.cos(ang) * 700, z: a.pos.z + Math.sin(ang) * 700 }, 400) || { x: a.pos.x + 500, z: a.pos.z };
    let t = 0, fin = false; aiJob(role, far, { dur: 0.3, solo: true, done: () => { fin = true; } });
    for (let i = 0; i < Math.min(3, Math.ceil((s.stars || 2) / 2)); i++) Combat.carSquad({ x: a.pos.x - 60 - i * 20, z: a.pos.z }, { faction: 'police', tag, crew: 2 });
    return { get text() { return roleTxt(role) + `Lose the police (${'★'.repeat(s.stars || 2)})`; }, get markers() { return [a.pos]; },
      update(dt) { t += dt; if (fin || t > 95) return 'done'; }, cleanup() { Combat.clearCars(tag); Combat.clear(tag); clearJob(role); } };
  }
  Combat.setWanted(s.stars || 2); let t = 0; const st = s.stars || 2, R = 350 + st * 110, o = { x: local()?.pos.x || 0, z: local()?.pos.z || 0 };
  const farOut = () => humans().every(h => !(h.downT > 0) && Math.hypot(h.pos.x - o.x, h.pos.z - o.z) > R);
  return { get text() { return s.text || `Lose the police (${'★'.repeat(Combat.wanted)}) — or get ${R} m out of the area`; }, markers: [],
    update(dt) { t += dt; if (t > 2 && (Combat.wanted === 0 || farOut())) { if (Combat.wanted) Combat.setWanted(0); Combat.clearCars?.('police'); return 'done'; } } };
};

// steal a specific vehicle and deliver it
H.steal = (s, ctx) => {
  const at = point(s.at), to = point(s.to), sp = G.roadSpotNear(at, 200);
  const v = new Vehicle(s.vtype || 'sports', sp.x, sp.z, sp.yaw, { id: 'msteal' + (TAGN++), color: s.color || '#c01a1a', persist: false }); v.target = true; G.vehicles.push(v);
  if (s.guards) Combat.squad(at, { faction: s.faction || 'guard', n: s.guards, tag: ctx.tag, radius: 8, passive: true });
  const role = s.role; let inside = false, hideT = 0;
  if (role && isAI(role)) aiJob(role, v.pos, { dur: 0.3, solo: ctx.split, done: () => { G.vehicleEnter(G.actors[role], v, 0); G.actors[role].task = { x: to.x, z: to.z, dur: 0.3, solo: true, done: () => {} }; } });
  return {
    get text() { return roleTxt(role) + (inside ? `Deliver the ${v.def.name} to ${placeName(s.to)}` : s.text || `Steal the ${s.label || v.def.name}`); },
    get markers() { return [inside ? to : v.pos]; },
    update(dt = 1 / 60) {
      if (v.wrecked) return 'fail';
      inside = !!v.driver;
      if (role && isAI(role) && near(v, to, 45) && Math.abs(v.speed) < 6) { const d = v.driver && G.actors[v.driver]; if (d) G.vehicleExit(d); return 'done'; }
      if (inside && near(v, to, (v.driver && isAI(v.driver)) ? 36 : s.r || 12) && Math.abs(v.speed) < 6) { if (s.clean && Combat.wanted > 0) { // hide in the garage: no cop close by for a few seconds and the door comes down
          const copNear = Combat.enemies.some(e => e.tag === 'police' && !e.dead && e.pos.distanceTo(v.pos) < 45) || (Combat.cars || []).some(c => c.tag === 'police' && !c.wrecked && c.pos.distanceTo(v.pos) < 60);
          hideT = copNear ? 0 : hideT + dt; G.events.emit('hint', copNear ? 'Cops too close — lose them, then come back!' : 'Hiding in the garage…');
          if (hideT < 4) return null; Combat.setWanted(0); } const d = G.actors[v.driver]; if (d) G.vehicleExit(d); return 'done'; }
    },
    failText: 'The car was destroyed.',
    cleanup() { Combat.clear(ctx.tag); clearJob(role); setTimeout(() => { if (!v.driver) { v.remove(); const i = G.vehicles.indexOf(v); if (i >= 0) G.vehicles.splice(i, 1); } }, 4000); },
  };
};

// destroy vehicles (rival trucks, a convoy…)
H.destroy = (s, ctx) => {
  const at = point(s.at), list = [];
  for (let i = 0; i < (s.n || 2); i++) { const sp = G.roadSpotNear({ x: at.x + i * 9, z: at.z + i * 4 }, 150); const v = new Vehicle(s.vtype || 'truck', sp.x, sp.z, sp.yaw, { color: s.color || '#5a4a3a', persist: false }); v.mission = true; G.missionVehicles.push(v); list.push(v); }
  if (s.guards) Combat.squad(at, { faction: s.faction || 'baagh', n: s.guards, tag: ctx.tag, radius: 10 });
  const role = s.role; if (role && isAI(role)) aiJob(role, at, { stay: true, solo: ctx.split });
  // AI teammates shoot the vehicles when no enemies are left
  return {
    get text() { return roleTxt(role) + (s.text || `Destroy the ${s.label || 'vehicles'}`) + ` (${list.filter(v => !v.wrecked).length} left)`; },
    get markers() { return list.filter(v => !v.wrecked).map(v => v.pos); },
    get progress() { return list.filter(v => v.wrecked).length / list.length; },
    update(dt) {
      if (role && isAI(role)) { const a = G.actors[role], v = list.filter(v => !v.wrecked).sort((x, y) => x.pos.distanceTo(a.pos) - y.pos.distanceTo(a.pos))[0]; if (v && a.task) { a.task.x = v.pos.x + 6; a.task.z = v.pos.z + 6; } }
      for (const a of Object.values(G.actors)) if (a.control === 'ai' && !a.combatTarget && !a.vehicle && !(a.downT > 0)) { const v = list.find(v => !v.wrecked && v.pos.distanceTo(a.pos) < 45); if (v) { a.vShootT = (a.vShootT || 0) - dt; if (a.vShootT <= 0) { a.vShootT = 0.5; Combat.damageVehicle(v, 6, a); a.shootT = 0.15; a.yaw = Math.atan2(v.pos.x - a.pos.x, v.pos.z - a.pos.z); } } }
      return list.every(v => v.wrecked) ? 'done' : null;
    },
    cleanup() { Combat.clear(ctx.tag); setTimeout(() => list.forEach(v => { v.remove(); const i = G.missionVehicles.indexOf(v); if (i >= 0) G.missionVehicles.splice(i, 1); }), 8000); clearJob(role); },
  };
};

// chase and stop a vehicle (ram it or shoot it until it breaks down)
H.chase = (s, ctx) => {
  const from = point(s.from), to = point(s.to), path = roadPath(from, to);
  const v = new Vehicle(s.vtype || 'suv', path[0].x, path[0].z, 0, { color: s.color || '#202020', persist: false, tag: 'target' }); v.ai = true; v.mission = true; v.health = s.hp || 100;
  G.missionVehicles.push(v); let i = 1, lost = 0, started = false;
  const role = s.role, aiRole = role && isAI(role);
  // an AI teammate chases it alone: drives after it and shoots / rams it
  if (aiRole) aiJob(role, v.pos, { stay: true, solo: true });
  const chasers = () => aiRole ? [G.actors[role]] : humans();
  return {
    text: s.text || 'Stop that vehicle! (shoot or ram it)', markers: [v.pos], live: () => [v.pos], get progress() { return 1 - v.health / (s.hp || 100); },
    update(dt) {
      if (v.wrecked || v.health <= 0) { if (!v.wrecked) Combat.explode(v); return 'done'; }
      const hs = chasers(); const dmin = Math.min(...hs.map(h => h.pos.distanceTo(v.pos)));
      if (aiRole) { const a = G.actors[role], t = a.task; if (t) { t.x = v.pos.x; t.z = v.pos.z; t.arrived = false; t.repT = (t.repT || 0) - dt; if (t.repT <= 0) { t.repT = 3; t.path = null; } } if (dmin < 30) { v.health -= dt * 9; a.shootT = 0.15; } }
      if (!started) { if (dmin < 70) started = true; else return null; }
      const tgt = path[i]; if (!tgt) return aiRole ? (v.input = { thr: 0, st: 0, hb: true }, null) : 'fail';
      const dx = tgt.x - v.pos.x, dz = tgt.z - v.pos.z, d = Math.hypot(dx, dz); if (d < 7) i++;
      const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw));
      const rubber = dmin > 80 ? 0.5 : dmin < 20 ? 1.0 : 0.8;
      v.input = { thr: Math.abs(diff) > 1.2 ? 0.2 : rubber * (v.health < 30 ? 0.6 : 1), st: Math.max(-1, Math.min(1, diff * 2.2)), hb: false };
      if (dmin > 240 && !aiRole) { lost += dt; if (lost > 6) return 'fail'; } else lost = 0;
    },
    failText: 'They got away.',
    cleanup() { clearJob(role); setTimeout(() => { v.remove(); const k = G.missionVehicles.indexOf(v); if (k >= 0) G.missionVehicles.splice(k, 1); }, v.wrecked ? 8000 : 0); },
  };
};

// follow someone without being seen
H.tail = (s) => {
  const from = point(s.from), to = point(s.to), path = roadPath(from, to);
  let len = 0; for (let k = 1; k < path.length; k++) len += Math.hypot(path[k].x - path[k - 1].x, path[k].z - path[k - 1].z);
  const byCar = len > 600; // long trips: the target drives and you tail them in traffic (GTA style)
  const npc = G.npcs.addNamed(s.npc.id, s.npc.name, from.x, from.z, s.npc.look); let i = 0, warn = 0, lost = 0, stuck = 0, car = null, sp = 0; const lastP = { x: from.x, z: from.z };
  const close = byCar ? 12 : 6, far = byCar ? 150 : 60;
  if (byCar) {
    const st = G.roadSpotNear(from, 120) || { x: from.x, z: from.z, yaw: 0 };
    car = new Vehicle(s.vtype || 'sedan', st.x, st.z, st.yaw, { id: 'mtail' + (TAGN++), color: s.color || '#30343a', persist: false }); car.target = false; car.tailCar = true; G.vehicles.push(car);
    npc.root && (npc.root.visible = false); npc.model?.root && (npc.model.root.visible = false);
  }
  let started = false; // the target waits until you arrive — you can't lose someone you never found
  npc.update = (dt) => {
    if (!started) { npc.state = 'idle'; npc.speed = 0; return; }
    const tgt = path[i];
    if (byCar) {
      if (!tgt) { if (car && npc.hidden !== false) { npc.hidden = false; npc.pos.set(car.pos.x + 2.2, 0, car.pos.z); npc.root && (npc.root.visible = true); npc.model?.root && (npc.model.root.visible = true); } return; }
      // drive the path at a steady, followable speed; slow down for corners
      const nx = path[i + 1] || tgt, turn = Math.abs(Math.atan2(Math.sin(Math.atan2(nx.x - tgt.x, nx.z - tgt.z) - car.yaw), Math.cos(Math.atan2(nx.x - tgt.x, nx.z - tgt.z) - car.yaw)));
      sp += ((turn > 0.6 ? 8 : 16) - sp) * Math.min(1, dt * 1.5);
      const dx = tgt.x - car.pos.x, dz = tgt.z - car.pos.z, dn = Math.hypot(dx, dz), step = Math.min(dn, sp * dt);
      if (dn > 0.01) { car.pos.x += dx / dn * step; car.pos.z += dz / dn * step; car.pos.y = G.world.height(car.pos.x, car.pos.z); car.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - car.yaw), Math.cos(Math.atan2(dx, dz) - car.yaw)) * Math.min(1, dt * 4); }
      car.speed = 0; car.input = { thr: 0, st: 0, hb: false }; if (dn < 3) i++;
      npc.pos.set(car.pos.x, car.pos.y, car.pos.z); return;
    }
    if (!tgt) { npc.state = 'idle'; npc.speed = 0; return; } const off = 7.5, nx = path[i + 1] || tgt; const dx = nx.x - tgt.x, dz = nx.z - tgt.z, l = Math.hypot(dx, dz) || 1; const px = tgt.x + (-dz / l) * off, pz = tgt.z + (dx / l) * off;
    if (npc.moveTo(dt, px, pz, 1.7) || Math.hypot(px - npc.pos.x, pz - npc.pos.z) < 1.5) { i++; stuck = 0; return; }
    // blocked by a wall or kerb: try the next waypoint, and never get stuck for good
    const mv = Math.hypot(npc.pos.x - lastP.x, npc.pos.z - lastP.z); lastP.x = npc.pos.x; lastP.z = npc.pos.z;
    stuck = mv < 0.4 * dt ? stuck + dt : Math.max(0, stuck - dt);
    if (stuck > 2) { i++; stuck = 0; const nt = path[i]; if (nt && !humans().some(h => h.pos.distanceTo(npc.pos) < 70)) { npc.pos.x = nt.x; npc.pos.z = nt.z; } } };
  const role = s.role, aiRole = role && isAI(role);
  if (aiRole) aiJob(role, npc.pos, { stay: true, solo: true });
  const pos = () => car && i < path.length ? car.pos : npc.pos;
  return {
    get text() { if (!started) return roleTxt(role) + `Find ${s.npc.name} (marked) and keep your distance`; return roleTxt(role) + (s.text || `Follow ${s.npc.name}`) + (byCar ? ` — tail the dark ${car.def.name}, not too close` : ` — don't get too close`); }, get markers() { return [pos()]; }, live: () => [pos()], get warn() { return warn; },
    update(dt) {
      if (!started) { const p0 = pos(), who = aiRole ? [G.actors[role]] : humans(); if (who.some(h => h && h.pos.distanceTo(p0) < far * 0.8)) { started = true; G.events.emit('toast', `${s.npc.name} is on the move — follow!`); } else return null; }
      if (aiRole) { const a = G.actors[role], t = a.task, p = pos(); if (t) { const back = Math.atan2(p.x - a.pos.x, p.z - a.pos.z); t.x = p.x - Math.sin(back) * 14; t.z = p.z - Math.cos(back) * 14; } if (i >= path.length) return 'done'; return null; }
      const p = pos(), dmin = Math.min(...humans().map(h => h.pos.distanceTo(p)));
      if (dmin < close) { warn += dt; if (warn > 2.5) return 'fail'; G.events.emit('hint', 'Too close! Back off.'); } else warn = Math.max(0, warn - dt);
      if (dmin > far) { lost += dt; G.events.emit('hint', 'You are losing them!'); if (lost > (byCar ? 12 : 8)) return 'fail'; } else lost = 0;
      if (i >= path.length && dmin < far) return 'done'; },
    failText: 'They noticed you or slipped away.',
    cleanup() { clearJob(role); npc.update = null; setTimeout(() => { G.npcs.removeNamed(s.npc.id); if (car && !car.driver) { car.remove(); const k = G.vehicles.indexOf(car); if (k >= 0) G.vehicles.splice(k, 1); } }, 15000); },
  };
};

H.choice = (s) => {
  let fin = false; const role = s.role, who = role && !isAI(role) ? G.actors[role] : local();
  setTimeout(() => G.missions.openUI(who, 'choice', s, () => fin = true), 300);
  return { text: 'Make a decision', update: () => fin ? 'done' : null };
};

H.wait = (s) => { let t = s.dur || 3; return { text: s.text || '', update(dt) { t -= dt; if (t <= 0) return 'done'; } }; };

// several objectives at once; all must be finished (any crew member can do any of them)
H.team = (s, ctx) => {
  const subs = s.tasks.map(t => ({ t, h: H[t.t](t, ctx), done: false }));
  return {
    get text() { return subs.filter(x => !x.done).map(x => x.h.text).join('\n'); },
    get markers() { return subs.filter(x => !x.done).flatMap(x => x.h.live ? x.h.live() : (x.h.markers || [])); },
    update(dt) { for (const x of subs) if (!x.done) { const r = x.h.update(dt); if (r === 'done') { x.done = true; x.h.cleanup?.(); Audio.success(); } if (r === 'fail') return 'fail'; } return subs.every(x => x.done) ? 'done' : null; },
    cleanup() { subs.forEach(x => !x.done && x.h.cleanup?.()); },
  };
};

// SPLIT: every character has their own chain of steps at a different place, all at the same time.
H.split = (s, ctx) => {
  const done = ctx.splitDone ||= {};
  const br = Object.entries(s.parts).map(([role, steps]) => ({ role, steps, i: done[role] ?? 0, h: null, tag: 'sp' + (TAGN++) }));
  const startStep = (b) => { b.h?.cleanup?.(); b.h = null; const st = b.steps[b.i]; if (!st) { done[b.role] = b.i; return; } const step = { ...st, role: st.role === undefined ? b.role : st.role }; b.h = H[step.t](step, { split: true, tag: b.tag }); };
  br.forEach(startStep);
  const me = () => G.localId;
  return {
    branches: br,
    get text() { // your own job first, then how the others are doing
      const mine = br.find(b => b.role === me()), out = [];
      if (mine) out.push(mine.h ? mine.h.text.replace(/^\[[^\]]+\] /, '') : '✔ Your part is done — help the others or wait');
      for (const b of br) if (b !== mine) out.push(`${CHAR[b.role].short}: ${b.h ? b.h.text.replace(/^\[[^\]]+\] /, '').split('\n')[0] : '✔ done'}`);
      return out.join('\n');
    },
    get markers() { const mine = br.find(b => b.role === me()); const own = mine?.h ? (mine.h.live ? mine.h.live() : mine.h.markers || []) : []; const others = br.filter(b => b !== mine && b.h && !isAI(b.role)).flatMap(b => (b.h.live ? b.h.live() : b.h.markers || []).slice(0, 1)); return [...own, ...others]; },
    get progress() { const mine = br.find(b => b.role === me()); return mine?.h?.progress ?? null; },
    get timer() { const mine = br.find(b => b.role === me()); return mine?.h?.timer ?? null; },
    roleView() { return br.map(b => ({ role: b.role, text: b.h ? b.h.text.replace(/^\[[^\]]+\] /, '').split('\n')[0] : 'done', markers: b.h ? (b.h.live ? b.h.live() : b.h.markers || []).map(p => ({ x: p.x, z: p.z })) : [], progress: b.h?.progress ?? null, timer: b.h?.timer ?? null })); },
    update(dt) {
      for (const b of br) {
        if (!b.h) continue;
        let r = b.h.update(dt);
        // an AI teammate's own job: a slip-up retries just that step (not the whole mission), and a job
        // that drags on far from every human gets wrapped up off screen (nobody is watching it anyway)
        if (isAI(b.role)) {
          b.t = (b.t || 0) + dt; const a = G.actors[b.role], seen = a && humans().some(h => h.pos.distanceTo(a.pos) < 120);
          if (r === 'fail') { b.fails = (b.fails || 0) + 1; r = b.fails >= 2 ? 'done' : null; if (!r) { b.t = 0; startStep(b); continue; } }
          if (!r && b.t > (seen ? 300 : 150)) r = 'done';
          if (r === 'done') { b.t = 0; b.fails = 0; }
        }
        if (r === 'done') { Audio.ui(); b.i++; done[b.role] = b.i; startStep(b); if (!b.h) { G.events.emit('toast', `${CHAR[b.role].short} finished their part`); G.net?.broadcast({ t: 'toast', text: `${CHAR[b.role].short} finished their part` }); } }
        if (r === 'fail') { this.failText = `${CHAR[b.role].short}: ${b.h.failText || 'objective failed'}`; return 'fail'; }
      }
      if (br.every(b => !b.h)) { ctx.splitDone = null; return 'done'; }
    },
    cleanup() { br.forEach(b => b.h?.cleanup?.()); },
  };
};

// ---------------------------------------------------------------------------
export class MissionSystem {
  constructor() { this.active = null; this.h = null; this.stepIdx = 0; this.startIds = []; this.ui = null; this.failT = 0; this.ctx = {}; G.missionVehicles ||= []; }
  get c() { return G.campaign; }
  chapter() { const m = MAIN[Math.min(this.c.mission, MAIN.length - 1)]; return this.c.mission >= MAIN.length ? 6 : m.ch; }
  nextMain() { return this.c.mission < MAIN.length ? MAIN[this.c.mission] : null; }
  sides() { return SIDE.filter(m => !this.c.side.includes(m.id) && this.chapter() >= m.ch); }
  available() { return [this.nextMain(), ...this.sides()].filter(Boolean); }
  refreshStarts() {
    Interact.clear('mstart'); this.startIds = [];
    if (this.active || !G.isHost) return; // friends see these too (shared) and their E goes to the host
    // A side job that shares its spot with the next story mission stands a few metres aside.
    const used = new Map();
    for (const m of this.available()) {
      const p = point(m.start, false), k = Math.round(p.x) + ',' + Math.round(p.z), n = used.get(k) || 0; used.set(k, n + 1);
      const x = p.x + (n ? Math.cos(n * 2.1) * 6 : 0), z = p.z + (n ? Math.sin(n * 2.1) * 6 : 0);
      this.startIds.push(Interact.add({ owner: 'mstart', shared: true, x, z, r: 4, label: `${m.side ? 'Side job' : 'Start'}: ${m.title}`,
        act: () => this.start(m.id) }));
    }
  }
  start(id) {
    if (this.active) return; const m = BYID[id]; if (!m) return;
    this.active = m; this.stepIdx = 0; this.ctx = { tag: 'm' + (TAGN++) }; Interact.clear('mstart');
    this.fails = 0;
    if (m.give) for (const [w, n] of Object.entries(m.give)) { Combat.give(w, n); G.net?.broadcast({ t: 'giveW', w, n }); }
    try { m.pre && m.pre(this.c); } catch (e) { console.error(e); }
    this.titled = false; G.street?.clear(); G.events.emit('missionStart', m); G.net?.broadcast({ t: 'mstart', id }); Audio.success();
    if (m.steps[0]?.t !== 'scene') { this.titled = true; G.events.emit('missionTitle', { title: m.title, sub: m.side ? 'SIDE JOB' : `CHAPTER ${m.ch}` }); }
    this.runStep();
  }
  runStep() {
    this.h?.cleanup?.(); this.h = null; this.ctx.tag = 'm' + (TAGN++);
    const s = this.active.steps[this.stepIdx];
    if (!s) return this.complete();
    if (s.flagIf && !Object.entries(s.flagIf).every(([k, v]) => this.c.flags[k] === v)) { this.stepIdx++; return this.runStep(); }
    if (s.set) Object.assign(this.c.flags, s.set);
    if (s.time != null && s.t !== 'goto') G.sky.setTime(s.time);
    if (s.weather && s.t !== 'goto') G.sky.setWeather(s.weather, true);
    if (s.wantedOnStart) Combat.setWanted(s.wantedOnStart);
    try { this.h = H[s.t](s, this.ctx); } catch (e) { console.error('[mission step]', s, e); this.stepIdx++; return this.runStep(); }
  }
  // GTA-style: walking (or pulling up slowly) into the next story mission's spot starts it.
  autoStart() {
    const m = this.nextMain(), me = local(); if (!m || !me || G.inMenu || G.uiBlocking || Cutscene.on) return;
    let p; try { p = point(m.start, false); } catch (e) { return; }
    const d = Math.hypot(me.pos.x - p.x, me.pos.z - p.z), v = me.vehicle;
    if (this.autoBlock === m.id) { if (d > 25) this.autoBlock = null; return; }
    if (d < 4.5 && (!v || Math.abs(v.speed) < 4) || (v && d < 8 && Math.abs(v.speed) < 2.5)) {
      if (v) G.vehicleExit?.(me);
      this.start(m.id);
    }
  }
  update(dt) {
    if (G.isHost && !this.active) this.autoStart();
    if (!G.isHost || !this.active || !this.h) return;
    if (this.failT > 0) { this.failT -= dt; if (this.failT <= 0) this.runStep(); return; }
    let r = null; try { r = this.h.update(dt); } catch (e) { console.error('[mission update]', e); r = 'done'; }
    if (r === 'done') { this.stepIdx++; Audio.ui(); this.runStep(); }
    if (r === 'fail') this.failNow(this.h.failText);
  }
  failNow(text) {
    if (!this.active || this.failT > 0) return;
    const t = text || 'Objective failed.'; this.h?.cleanup?.(); this.h = { text: 'Retrying from checkpoint…', update: () => null }; this.failT = 4; Audio.fail();
    Combat.setWanted(0); Combat.wantedLock = null;
    this.fails = (this.fails || 0) + 1;
    if (this.canSkip()) { const msg = `Failed ${this.fails} times — you can skip this mission: Pause (Esc) → Skip mission.`; setTimeout(() => { G.events.emit('toast', msg, true); G.net?.broadcast({ t: 'toast', text: msg }); }, 4300); }
    G.events.emit('missionFail', t); G.net?.broadcast({ t: 'toast', text: 'Mission failed: ' + t });
  }
  // cash from a job goes to the whole crew
  cash(n, who) { G.profile.money += n; G.events.emit('toast', `+Rs ${n}`); G.net?.broadcast({ t: 'cash', n }); }
  complete() {
    const m = this.active; this.active = null; this.h = null; G.sky.lockWeather = false; Combat.wantedLock = null;
    if (m.side) this.c.side.push(m.id); else { this.c.completed.push(m.id); this.c.mission++; }
    if (m.turf) { this.c.turf ||= []; for (const t of [].concat(m.turf)) if (!this.c.turf.includes(t)) this.c.turf.push(t); }
    if (m.ending) this.c.ending = m.ending(this.c.flags);
    const xp = 120 + m.ch * 40, money = m._skipMoney ?? m.money ?? (200 + m.ch * 150); delete m._skipMoney;
    const rewardFor = (charId) => ({ xp, money, char: charId, title: m.title, unlock: m.unlock || null });
    this.applyReward(rewardFor(G.localId));
    G.net?.sendRewards?.((cid) => rewardFor(cid));
    G.events.emit('missionComplete', m, { xp, money, unlock: m.unlock }); G.net?.broadcast({ t: 'mdone', id: m.id, xp, money, unlock: m.unlock || null, campaign: this.c });
    saveAll('mission complete'); this.refreshStarts();
  }
  applyReward(r) {
    const p = G.profile; p.money += r.money;
    if (r.unlock) for (const w of [].concat(r.unlock)) Combat.give(w);
    for (const id of Object.keys(p.chars)) { const c = p.chars[id], g = id === r.char ? r.xp : Math.floor(r.xp * 0.4); const before = c.level; c.xp += g; c.level = levelFromXp(c.xp); if (id === r.char) c.missions++; if (c.level > before && id === r.char) G.events.emit('toast', `${CHAR[id].short} reached level ${c.level}!`); }
  }
  canSkip() { return !!this.active && (this.fails || 0) >= 3; }
  // skip (after 3 fails): tidy up the job, then count it as done with half pay
  skip() {
    if (!this.canSkip()) return; const m = this.active;
    this.h?.cleanup?.(); Dialogue.reset(); this.failT = 0; this.ctx = {}; Combat.setWanted(0); Combat.wantedLock = null; Combat.clear?.(); Combat.clearCars?.();
    for (const a of Object.values(G.actors)) { if (a.control === 'ai') a.task = null; if (a.downT > 0) Combat.revive?.(a); }
    for (const s of m.steps) if (s.set) Object.assign(this.c.flags, s.set);
    m._skipMoney = Math.floor((m.money ?? (200 + m.ch * 150)) / 2);
    G.events.emit('toast', 'Mission skipped'); G.net?.broadcast({ t: 'toast', text: 'Mission skipped by host' });
    this.complete();
  }
  // owner-only mission select: jump the campaign to any main mission (earlier ones count as done)
  jumpTo(id) {
    if (!G.isHost) return; if (this.active) this.abandon();
    const idx = MAIN.findIndex(m => m.id === id), side = SIDE.find(m => m.id === id), c = this.c;
    if (idx >= 0) {
      c.completed = MAIN.slice(0, idx).map(m => m.id); c.mission = idx; c.ending = null; c.turf = [];
      for (const m of MAIN.slice(0, idx)) { for (const s of m.steps) if (s.set) Object.assign(c.flags, s.set); if (m.turf) for (const t of [].concat(m.turf)) if (!c.turf.includes(t)) c.turf.push(t); if (m.unlock) for (const w of [].concat(m.unlock)) Combat.give(w); if (m.give) for (const [w, n] of Object.entries(m.give)) Combat.give(w, n); }
    }
    const m = idx >= 0 ? MAIN[idx] : side; if (!m) return;
    if (side) { c.side = c.side.filter(x => x !== id); if (MAIN.findIndex(x => x.ch >= side.ch) > c.mission) c.mission = Math.max(c.mission, MAIN.findIndex(x => x.ch >= side.ch)); }
    const p = point(m.start, false), me = local();
    if (me) { if (me.vehicle) G.vehicleExit(me, true); const f = G.world.freeSpot(p.x + 3, p.z + 3); me.place(f.x, f.z); }
    for (const a of Object.values(G.actors)) if (a !== me && a.control === 'ai') { if (a.vehicle) G.vehicleExit(a, true); { const f = G.world.freeSpot(p.x + 4 + Math.random() * 3, p.z + 4 + Math.random() * 3); a.place(f.x, f.z); } }
    G.net?.broadcast({ t: 'mjump', campaign: c, x: p.x, z: p.z, title: m.title });
    G.events.emit('toast', `★ Mission select: ${m.title}`); saveAll(); this.refreshStarts();
  }
  abandon() { if (!this.active) return; if (!this.active.side) this.autoBlock = this.active.id; if (Cutscene.cur) Cutscene.finish(true); this.h?.cleanup?.(); Dialogue.reset(); this.active = null; this.h = null; this.ctx = {}; G.sky.lockWeather = false; Combat.setWanted(0); Combat.wantedLock = null; for (const a of Object.values(G.actors)) if (a.control === 'ai') a.task = null; G.events.emit('toast', 'Mission abandoned'); G.net?.broadcast({ t: 'mabandon' }); this.refreshStarts(); }
  applyChoice(s, idx) { const o = s.opts[idx]; if (o?.set) Object.assign(this.c.flags, o.set); this.c.choices[s.q] = idx; }
  openUI(actor, kind, s, cb) {
    if (!actor) return cb(true);
    if (actor.id === G.localId) { G.events.emit('openUI', kind, s, (ok, idx) => { if (kind === 'choice') this.applyChoice(s, idx); cb(ok); }); }
    else { this.pendingUI = { kind, s, cb, who: actor.id }; G.net?.sendTo(actor.id, { t: 'openUI', kind, s }); }
  }
  remoteUIResult(fromId, ok, idx) { const p = this.pendingUI; if (!p || p.who !== fromId) return; if (p.kind === 'choice') this.applyChoice(p.s, idx); this.pendingUI = null; p.cb(ok); }
  // HUD / network view of the current objective (per role, so split jobs show each player their own part)
  view() { const v = this._view(); if (G.street) v.markers = [...(v.markers || []), ...G.street.markers()]; return v; }
  _view() {
    if (!this.active) { const n = this.nextMain(); return { title: null, text: n ? `Next: ${n.title} — go to ${placeName(n.start)}` : 'Mahanagar is yours. Free roam & side jobs.', markers: this.available().map(m => ({ ...point(m.start, false), side: !!m.side })) }; }
    const h = this.h || {}; const live = h.live ? h.live() : h.markers || [];
    return { title: this.active.title, ch: this.active.ch, text: h.text || '', progress: h.progress ?? null, timer: h.timer ?? null, markers: live.map(p => ({ x: p.x, z: p.z })), step: this.stepIdx + 1, steps: this.active.steps.length, split: h.roleView ? h.roleView() : null, kind: this.active.kind || null };
  }
}
G.missionPoint = (k, i) => point(k, i);
