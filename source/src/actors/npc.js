// NPC population: sidewalk pedestrians with behaviour profiles, "ambient" townspeople
// doing things (drinking tea, sitting on benches, praying, shopping, waiting for the bus),
// awareness of the player, conversations, bump/knock-down reactions (non-graphic),
// plus named mission NPCs. Simulated only near the players to stay fast.
import * as THREE from 'three';
import { G, local } from '../core/ctx.js';
import { rng, lerp, angDiff } from '../core/util.js';
import { Human, randomAppearance } from './human.js';
import { RealHuman, realHumansReady, hasModel } from './realhuman.js';
// realistic people near the player (limited count for speed); simple ones on Low settings
let REAL_N = 0;
function makePerson(look, detail) {
  const cap = { low: 0, medium: 14, high: 22, ultra: 32 }[G.settings.preset] ?? 14;
  if (realHumansReady() && look.model && hasModel(look.model) && G.settings.realChars !== false && REAL_N < cap) { REAL_N++; const h = new RealHuman(look); h.real = true; return h; }
  return new Human(look, detail);
}
import { labelSprite } from '../world/textures.js';
import { Audio } from '../core/audio.js';
import { POIS } from '../world/world.js';

const PROFILES = {
  commuter: { speed: 1.5, pause: 0.05 }, shopper: { speed: 1.1, pause: 0.25 }, elder: { speed: 0.8, pause: 0.4 },
  jogger: { speed: 3.2, pause: 0.0 }, worker: { speed: 1.3, pause: 0.15 }, phone: { speed: 1.0, pause: 0.3, act: 'phone' },
};
const CHATTER = ['Load-shedding again tonight, they say.', 'Did you hear? Somebody robbed the mall!', 'Bus fare went up. Again.', 'Namaste!', 'They say Chaar Bhai protect Asan Tole now.', 'The President was on TV again. Promises, promises.', 'Momo at the bus park is the best.', 'Stay away from the black jackets, Kaalo Baagh is dangerous.', 'Police everywhere today. Something big happened.']
const GREET = ['Namaste!', 'Namaste, dai.', 'Ke cha?', 'Sanchai?', 'Good morning!'];
const ANGRY = ['Oi! Dekhera hidnus na!', 'Eh! Watch where you are going!', 'Ke gareko yo?!', 'Aankha chhaina?', 'Slowly, brother!'];
const HIT = ['Aaiya! Are you mad?!', 'Bistarai chalau na!', 'Somebody call the police!', 'My leg… I am okay. No thanks to you!'];
const TALK = [
  ['Namaste! Fine weather today, no?', 'If it rains, the ring road floods. Always.'],
  ['You look lost, bhai. Need directions?', 'Ask at Didi ko Chiya Pasal — she knows everything.'],
  ['Have you tried the momo at the bus park?', 'Buff, extra achar. You will thank me.'],
  ['They say four boys from Galli No. 7 beat the Bhairav Gang.', 'Chaar Bhai, people call them. Gangsters or heroes, who knows.'],
  ['The President\'s convoy passed here this morning.', 'Twenty cars. For one man. Imagine.'],
  ['My son works at the hospital. Double shifts.', 'This city never sleeps, dai.'],
  ['The temple bells at six — best alarm clock in Mahanagar.', 'Come early, before the crowds.'],
];
let VOICE_SEED = 0;

export class Npc {
  constructor(look, x, z, opts = {}) {
    this.model = makePerson(look, opts.detail || 'low'); G.scene.add(this.model.root);
    this.pos = new THREE.Vector3(x, G.world.height(x, z), z); this.yaw = opts.yaw || 0; this.speed = 0; this.state = 'idle';
    this.name = opts.name || null; this.id = opts.id || null; this.down = 0; this.flee = 0; this.talkT = 0; this.greeted = false; this.activity = opts.activity || null;
    this.voice = { pitch: 0.7 + ((VOICE_SEED * 37) % 10) / 14, rate: 0.9 + ((VOICE_SEED++ * 13) % 6) / 20, female: look.hairStyle === 'long' };
    if (this.name) { this.tag = labelSprite(this.name, '#ffe9b0', 0.5); this.tag.position.y = 2.2; this.model.root.add(this.tag); }
  }
  sync(dt) {
    const st = this.down > 0 ? 'down' : this.talkT > 0 ? 'chat' : (this.activity && this.speed < 0.2 && this.flee <= 0) ? this.activity : this.state;
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.yaw; this.model.animate(dt, st, this.speed, { pose: this.pose, gesture: (this.gestureT = Math.max(0, (this.gestureT || 0) - dt)) > 0 ? this.gesture : null, ground: !this.vehicle && G.actors?.[G.localId] && G.actors[G.localId].pos.distanceToSquared(this.pos) < 2000 ? G.world.height : null, talk: this.talking, fidget: this.fidget });
  }
  remove() { G.scene.remove(this.model.root); if (this.model.real) REAL_N--; }
  moveTo(dt, tx, tz, speed) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.3) { this.speed = 0; this.state = 'idle'; return true; }
    this.yaw += angDiff(this.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
    this.speed = lerp(this.speed, speed, dt * 4);
    this.pos.x += dx / d * this.speed * dt; this.pos.z += dz / d * this.speed * dt;
    G.world.collide(this.pos, 0.3, 0.3); this.pos.y = G.world.height(this.pos.x, this.pos.z);
    this.state = this.speed > 2.6 ? 'run' : 'walk'; return false;
  }
  // look at the player, greet, get bumped, get knocked down by vehicles (non-graphic)
  react(dt, me) {
    if (this.down > 0) { this.down -= dt; this.speed = 0; if (this.down <= 0) { this.flee = 5; this.say(HIT); } return true; }
    if (this.talkT > 0) { this.talkT -= dt; this.speed = 0; if (me) this.yaw += angDiff(this.yaw, Math.atan2(me.pos.x - this.pos.x, me.pos.z - this.pos.z)) * Math.min(1, dt * 5); return true; }
    for (const v of G.allVehicles()) {
      const sp = Math.abs(v.speed); if (sp < 3.5) continue;
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = this.pos.x - v.pos.x, dz = this.pos.z - v.pos.z;
      const along = dx * fx + dz * fz, side = dx * fz - dz * fx;
      if (Math.abs(along) < v.def.len / 2 + 0.4 && Math.abs(side) < v.def.wid / 2 + 0.35) {
        this.down = 3.5; this.activity = null;
        const push = Math.min(4, sp * 0.25), sx = side > 0 ? 1 : -1;
        this.pos.x += fx * push + fz * sx * 1.0; this.pos.z += fz * push - fx * sx * 1.0; this.pos.y = G.world.height(this.pos.x, this.pos.z);
        this.yaw = v.yaw + Math.PI;
        v.speed *= 0.7; v.health = Math.max(0, v.health - 4); Audio.beep(70, 0.18, 'square', 0.1); if (v.driver === G.localId) G.camShake?.(0.15);
        G.npcs?.panic(this.pos, 14);
        if (v.driver && G.actors[v.driver]?.control !== 'ai') G.events.emit('hint', 'Careful! You hit someone.');
        return true;
      }
    }
    if (!me || me.vehicle) return false;
    const d = this.pos.distanceTo(me.pos);
    if (d < 0.8 && me.speed > 3) { const dx = this.pos.x - me.pos.x, dz = this.pos.z - me.pos.z, l = Math.hypot(dx, dz) || 1; if (!this.ambient || !/drink|sitbench/.test(this.activity || '')) { this.pos.x += dx / l * 0.6; this.pos.z += dz / l * 0.6; } this.say(ANGRY); this.flee = this.ambient ? 0 : 1.5; return false; }
    if (d < 4.5 && this.flee <= 0) {
      if (!this.greeted && Math.random() < 0.01) { this.greeted = true; this.say(GREET); }
      this.model.head.rotation.y = Math.max(-0.9, Math.min(0.9, angDiff(this.yaw, Math.atan2(me.pos.x - this.pos.x, me.pos.z - this.pos.z))));
    }
    return false;
  }
  say(list) { const t = list[Math.floor(Math.random() * list.length)]; G.events.emit('npcSay', this, t); }
}

export class Population {
  constructor() { this.r = rng(4242); this.peds = []; this.ambient = []; this.named = new Map(); this.chatT = 10; this.ambT = 0; }
  spawnPed(focus) {
    const N = G.world.nodes, r = this.r; let a, tries = 0;
    do { a = r.int(0, N.length - 1); tries++; } while ((N[a].mountain || Math.hypot(N[a].x - focus.x, N[a].z - focus.z) > 200) && tries < 80);
    const b = r.pick(N[a].n), side = r() < 0.5 ? -1 : 1;
    const p = new Npc(randomAppearance(r), 0, 0);
    p.from = a; p.to = b; p.t = r(); p.side = side; p.prof = PROFILES[r.pick(Object.keys(PROFILES))]; p.pause = 0; p.idleAct = p.prof.act || (r() < 0.3 ? 'phone' : null);
    p.snap = true; this.place(p); this.peds.push(p); return p;
  }
  place(p) {
    const N = G.world.nodes, A = N[p.from], B = N[p.to], dx = B.x - A.x, dz = B.z - A.z, len = Math.hypot(dx, dz) || 1;
    const off = (Math.abs(A.x) === 780 || Math.abs(A.z) === 780 ? 9.5 : 7.5) * p.side;
    p.tx = A.x + dx * p.t + (-dz / len) * off; p.tz = A.z + dz * p.t + (dx / len) * off; p.len = len;
    if (p.snap) { p.pos.set(p.tx, G.world.height(p.tx, p.tz), p.tz); p.snap = false; }
  }
  panic(at, r) { for (const p of [...this.peds, ...this.ambient]) if (p.down <= 0 && p.pos.distanceTo(at) < r) { p.flee = 4 + Math.random() * 2; if (p.ambient) p.activity = null; } }
  seatList() {
    if (this._seats) return this._seats;
    const out = [];
    for (const p of POIS) for (const s of p.seats || []) out.push({ ...s, act: 'drink' });
    for (const b of G.world.benches) out.push({ ...b, act: 'sitbench' });
    for (const s of G.world.spots) out.push({ ...s });
    return (this._seats = out);
  }
  seatTaken(s, except) { return [...this.ambient, ...Object.values(G.actors)].some(a => a !== except && ((a.home && a.home.x === s.x && a.home.z === s.z) || (a.activity?.x === s.x && a.activity?.z === s.z))); }
  updateAmbient(dt, focus) {
    this.ambT -= dt; if (this.ambT > 0) return; this.ambT = 1.5;
    const want = Math.round(G.settings.npcs * 0.7);
    for (let i = this.ambient.length - 1; i >= 0; i--) { const a = this.ambient[i]; if (a.pos.distanceTo(focus) > 170) { a.remove(); this.ambient.splice(i, 1); } }
    const r = this.r;
    for (const s of this.seatList()) {
      if (this.ambient.length >= want) break;
      if (Math.hypot(s.x - focus.x, s.z - focus.z) > 130 || this.seatTaken(s)) continue;
      if (r() < 0.4) continue; // leave some seats free
      const n = new Npc(randomAppearance(r), s.x, s.z, { yaw: s.yaw, activity: s.act }); n.ambient = true; n.home = { x: s.x, z: s.z, yaw: s.yaw, act: s.act };
      if (s.y) n.pos.y = s.y;
      this.ambient.push(n);
    }
  }
  update(dt, focus) {
    if (!G.world) return;
    const want = G.settings.npcs, me = G.inMenu ? null : local();
    while (this.peds.length < want) this.spawnPed(focus);
    while (this.peds.length > want) this.peds.pop().remove();
    const N = G.world.nodes;
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i];
      const d = Math.hypot(p.pos.x - focus.x, p.pos.z - focus.z);
      if (d > 240) { p.remove(); this.peds.splice(i, 1); this.spawnPed(focus); continue; }
      if (d < 140 && p.react(dt, me)) { p.sync(dt); continue; }
      let scared = p.flee > 0; if (scared) p.flee -= dt;
      if (!scared) for (const v of G.allVehicles()) if (Math.abs(v.speed) > 10 && v.pos.distanceTo(p.pos) < 7) { scared = true; break; }
      if (scared) { const src = me && me.pos.distanceTo(p.pos) < 20 ? me.pos : p.pos.clone().add(new THREE.Vector3(1, 0, 0)); const dx = p.pos.x - src.x, dz = p.pos.z - src.z, l = Math.hypot(dx, dz) || 1; p.moveTo(dt, p.pos.x + dx / l * 3, p.pos.z + dz / l * 3, 4.2); p.activity = null; }
      else if (p.pause > 0) { p.pause -= dt; p.speed = 0; p.state = 'idle'; p.activity = p.idleAct; }
      else {
        p.activity = null;
        p.t += p.prof.speed * dt / p.len;
        if (p.t >= 1) { const prev = p.from; p.from = p.to; const o = N[p.from].n.filter(n => n !== prev && !N[n].mountain); p.to = o.length ? this.r.pick(o) : prev; p.t = 0; if (this.r() < p.prof.pause) p.pause = 3 + this.r() * 8; }
        this.place(p);
        if (d < 140) p.moveTo(dt, p.tx, p.tz, p.prof.speed); else p.pos.set(p.tx, 0, p.tz);
      }
      if (d < 140) p.sync(dt); p.model.root.visible = d < G.settings.viewDist * 0.6;
    }
    this.updateAmbient(dt, focus);
    for (const a of this.ambient) {
      const d = a.pos.distanceTo(focus); a.model.root.visible = d < 160;
      if (d > 140) continue;
      if (!a.react(dt, me)) {
        if (a.flee > 0) { a.flee -= dt; const src = me ? me.pos : a.pos; const dx = a.pos.x - src.x, dz = a.pos.z - src.z, l = Math.hypot(dx, dz) || 1; a.moveTo(dt, a.pos.x + dx / l * 3, a.pos.z + dz / l * 3, 3.8); }
        else if (!a.activity) { if (a.moveTo(dt, a.home.x, a.home.z, 1.3)) { a.activity = a.home.act; a.yaw = a.home.yaw; } }
      }
      a.sync(dt);
    }
    this.chatT -= dt;
    if (this.chatT < 0 && me) { this.chatT = 25 + Math.random() * 30; const p = [...this.peds, ...this.ambient].find(p => p.pos.distanceTo(focus) < 7 && p.down <= 0); if (p && !G.dialogueActive) p.say(CHATTER); }
    for (const n of this.named.values()) { if (n.update) n.update(dt); n.sync(dt); }
  }
  nearestTalkable(pos, r = 2.6) { let b = null, bd = r; for (const p of [...this.peds, ...this.ambient]) { if (p.down > 0) continue; const d = p.pos.distanceTo(pos); if (d < bd) { bd = d; b = p; } } return b; }
  talk(p) {
    p.talkT = 8; p.flee = 0; let lines = TALK[Math.floor(Math.random() * TALK.length)].slice();
    const m = G.missions?.nextMain?.();
    if (m && !G.missions.active && Math.random() < 0.4) { lines = ['Looking for trouble? Everyone is talking about it…', `"${m.title}". I marked the place on your map.`]; G.waypoint = null; }
    G.events.emit('npcTalk', p, lines);
  }
  addNamed(id, name, x, z, look, yaw = 0) {
    if (this.named.has(id)) return this.named.get(id);
    const r = rng([...id].reduce((s, c) => s + c.charCodeAt(0), 0));
    const n = new Npc({ ...randomAppearance(r), ...(look || {}) }, x, z, { name, id, yaw, detail: 'high' });
    this.named.set(id, n); return n;
  }
  removeNamed(id) { const n = this.named.get(id); if (n) { n.remove(); this.named.delete(id); } }
  clearNamed() { for (const id of [...this.named.keys()]) this.removeNamed(id); }
}
