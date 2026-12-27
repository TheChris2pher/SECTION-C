// Combat: weapons, aiming & shooting, melee, health / armour / revive, enemies with
// squad AI (gangs, guards, police, city guard), wanted level with police response,
// pickups, vehicle damage & explosions. Host-authoritative in multiplayer: clients
// show their own shots instantly and send them to the host, which resolves hits.
// Non-graphic by design: no blood; defeated people fall down, civilians are only hurt.
import * as THREE from 'three';
import { G, local } from '../core/ctx.js';
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { clamp, lerp, angDiff, rng } from '../core/util.js';
import { Human } from '../actors/human.js';
import { RealHuman, realHumansReady } from '../actors/realhuman.js';
import { labelSprite } from '../world/textures.js';
import { Vehicle } from '../vehicles/vehicles.js';
import { gunModel } from '../world/models.js';

// ------------------------------------------------------------------ weapons
export const WEAPONS = {
  fists:   { name: 'Fists', melee: true, dmg: 16, range: 1.9, rate: 0.42, slot: 0 },
  khukuri: { name: 'Khukuri', melee: true, dmg: 40, range: 2.0, rate: 0.5, slot: 1, price: 0, len: 0.42, blade: true },
  lathi:   { name: 'Lathi', melee: true, dmg: 32, range: 2.3, rate: 0.6, slot: 1, price: 150, len: 0.9 },
  pistol:  { name: 'Pistol', dmg: 26, rate: 0.26, mag: 12, spread: 0.010, range: 90, slot: 2, price: 1200, ammoPrice: 80, ammoPack: 24, snd: 'pistol', len: 0.22, npcDmg: 7 },
  smg:     { name: 'SMG', dmg: 16, rate: 0.085, mag: 30, spread: 0.032, range: 70, slot: 3, auto: true, price: 3500, ammoPrice: 150, ammoPack: 60, snd: 'smg', len: 0.42, npcDmg: 4 },
  shotgun: { name: 'Shotgun', dmg: 13, pellets: 8, rate: 0.85, mag: 6, spread: 0.07, range: 32, slot: 4, price: 4500, ammoPrice: 160, ammoPack: 12, snd: 'shotgun', len: 0.85, npcDmg: 4 },
  rifle:   { name: 'Assault Rifle', dmg: 30, rate: 0.12, mag: 30, spread: 0.016, range: 140, slot: 5, auto: true, price: 8000, ammoPrice: 220, ammoPack: 60, snd: 'rifle', len: 0.8, npcDmg: 8 },
  sniper:  { name: 'Sniper Rifle', dmg: 140, rate: 1.3, mag: 5, spread: 0.001, range: 400, slot: 6, price: 12000, ammoPrice: 300, ammoPack: 10, snd: 'sniper', len: 1.1, zoom: 18, npcDmg: 30 },
};
export const WEAPON_ORDER = ['fists', 'khukuri', 'lathi', 'pistol', 'smg', 'shotgun', 'rifle', 'sniper'];

// factions: look + stats. Guards / gangs / police / city guard (army-style)
const FACTIONS = {
  street:  { name: 'Street thug', hp: 45, acc: 0.30, looks: [{ model: 'm_tee', tint: '#6a6a70', coatColor: '#3a4a6a', pants: '#2a2a33', coat: 'short' }, { model: 'm_jacket', tint: '#5a4a3a', coatColor: '#5a3a2a', pants: '#1a1a22', coat: 'short' }], weapons: ['fists', 'lathi', 'pistol'] },
  bhairav: { name: 'Bhairav Gang', hp: 55, acc: 0.33, looks: [{ model: 'm_tee', tint: '#3a5a9a', coatColor: '#2a4a7a', shirt: '#2a4a7a', pants: '#20304a', coat: 'short', headgear: 'beanie', hat: '#7a1a1a' }], weapons: ['lathi', 'pistol', 'pistol', 'smg'] },
  baagh:   { name: 'Kaalo Baagh', hp: 60, acc: 0.38, looks: [{ model: 'm_jacket', tint: '#262628', coatColor: '#141414', pants: '#141414', coat: 'leather', headgear: 'cap', hat: '#8a1010' }, { model: 'm_jacket', tint: '#1a1a1c', coatColor: '#1a1a1a', pants: '#2a2a2a', coat: 'leather' }], weapons: ['pistol', 'smg', 'smg', 'shotgun'] },
  guard:   { name: 'Security guard', hp: 65, acc: 0.40, looks: [{ model: 'm_suit', tint: '#6a6a72', coatColor: '#4a4a52', shirt: '#4a4a52', pants: '#2a2a30', coat: 'short', headgear: 'cap', hat: '#2a2a30' }], weapons: ['pistol', 'smg', 'shotgun'] },
  seth:    { name: 'Syndicate', hp: 75, acc: 0.42, looks: [{ model: 'm_suit', coatColor: '#1c1c22', shirt: '#e8e8e8', pants: '#1c1c22', coat: 'long' }], weapons: ['smg', 'rifle', 'shotgun'] },
  police:  { name: 'Police', hp: 70, acc: 0.42, looks: [{ model: 'm_work', tint: '#3a4a7a', coatColor: '#2b3d6b', shirt: '#2b3d6b', pants: '#1f2a44', coat: 'short', headgear: 'cap', hat: '#1f2a44' }], weapons: ['pistol', 'pistol', 'smg', 'shotgun'] },
  swat:    { name: 'Armed Police', hp: 100, acc: 0.5, looks: [{ model: 'soldier', coatColor: '#20242a', pants: '#20242a', coat: 'short', headgear: 'helmet', hat: '#15181c' }], weapons: ['rifle', 'smg'] },
  army:    { name: 'City Guard', hp: 110, acc: 0.52, looks: [{ model: 'soldier', coatColor: '#4a5a3a', shirt: '#4a5a3a', pants: '#3e4a30', coat: 'short', headgear: 'helmet', hat: '#3a4a2a' }], weapons: ['rifle', 'rifle', 'sniper', 'smg'] },
};
const SKINS = ['#b07a52', '#c8946c', '#9a6a48', '#d8a880', '#8a5a3a', '#e0b48c'];

// ------------------------------------------------------------------ helpers
const V = () => new THREE.Vector3();
const tmp = V(), tmp2 = V();
const eye = (p, h = 1.5) => new THREE.Vector3(p.x, p.y + h, p.z);
function los(from, to) { const d = tmp.copy(to).sub(from), L = d.length(); if (L < 0.5) return true; d.divideScalar(L); return G.world.raycast(from, d, L) >= L - 0.6; }
const humans = () => Object.values(G.actors).filter(a => a.control !== 'ai' || (G.allAI && a.id === G.localId)); // G.allAI: trailer hook
const alive = (a) => a && !(a.downT > 0) && !a.dead;

// ray vs vertical capsule (feet at p, height h, radius r): distance along ray or Infinity
function rayCapsule(o, d, p, h = 1.8, r = 0.42) {
  // closest approach in xz, then check y
  const ox = o.x - p.x, oz = o.z - p.z, a = d.x * d.x + d.z * d.z;
  if (a < 1e-8) return Infinity;
  const b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r, disc = b * b - 4 * a * c;
  if (disc < 0) return Infinity;
  const t = (-b - Math.sqrt(disc)) / (2 * a); if (t < 0) return Infinity;
  const y = o.y + d.y * t; if (y < p.y || y > p.y + h) return Infinity;
  return t;
}
// ray vs vehicle box (oriented in xz)
function rayVehicle(o, d, v) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), hx = v.def.wid / 2, hz = v.def.len / 2, hy = v.def.kind === 'bike' ? 1.1 : v.def.kind === 'truck' || v.type === 'bus' ? 3 : 1.6;
  const rx = o.x - v.pos.x, rz = o.z - v.pos.z;
  const lo = [rx * c - rz * s, o.y - v.pos.y, rx * s + rz * c], ld = [d.x * c - d.z * s, d.y, d.x * s + d.z * c];
  let t0 = 0, t1 = 1e9; const mn = [-hx, 0.15, -hz], mx = [hx, hy, hz];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(ld[i]) < 1e-8) { if (lo[i] < mn[i] || lo[i] > mx[i]) return Infinity; continue; }
    let a = (mn[i] - lo[i]) / ld[i], b = (mx[i] - lo[i]) / ld[i]; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return Infinity;
  }
  return t0;
}

// ------------------------------------------------------------------ gun meshes
const GM = {};
const gmat = (c, r = 0.45, m = 0.6) => GM[c + r + m] ||= new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function buildGun(id) {
  const w = WEAPONS[id], g = new THREE.Group(); if (!w || id === 'fists') return g;
  const real = gunModel(id); if (real) return real;
  const box = (x, y, z, sx, sy, sz, c = '#1d1f22', r, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), gmat(c, r, m)); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  if (id === 'khukuri') {   // the Gurkha knife: forward-curved blade, notch (cho) by the bolster, horn grip with a brass cap
    const sh = new THREE.Shape(); // side profile in (z forward, y up), blade spine on top, edge curving down
    sh.moveTo(0, 0.012); sh.bezierCurveTo(0.09, 0.03, 0.2, 0.035, 0.31, -0.02); sh.quadraticCurveTo(0.33, -0.05, 0.3, -0.07);
    sh.bezierCurveTo(0.24, -0.06, 0.16, -0.035, 0.07, -0.03); sh.lineTo(0.03, -0.028); sh.lineTo(0.022, -0.018); sh.lineTo(0.016, -0.028); sh.lineTo(0, -0.022); sh.closePath();
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.003, bevelSegments: 2, curveSegments: 18 }); bg.translate(0, 0, -0.003);
    const blade = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: '#d6d9dd', metalness: 0.85, roughness: 0.34 }));
    blade.rotation.y = -Math.PI / 2; blade.position.z = 0.11; blade.castShadow = true; g.add(blade);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.11, 10), gmat('#2a1d14', 0.55, 0.05)); grip.rotation.x = Math.PI / 2; grip.position.z = 0.05; g.add(grip);
    for (const z of [0.025, 0.075]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 6, 14), gmat('#b08d3a', 0.35, 0.9)); ring.position.z = z; g.add(ring); }
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.017, 0.012, 10), gmat('#b08d3a', 0.35, 0.9)); bol.rotation.x = Math.PI / 2; bol.position.z = 0.108; g.add(bol);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), gmat('#b08d3a', 0.35, 0.9)); cap.rotation.x = -Math.PI / 2; cap.position.z = -0.004; g.add(cap);
    return g;
  }
  if (id === 'lathi') { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.9, 8), gmat('#6a4a2a', 0.8, 0)); st.rotation.x = Math.PI / 2; st.position.z = 0.35; g.add(st); return g; }
  const L = w.len;
  box(0, 0.02, L * 0.45, 0.045, 0.06, L, '#1d1f22');                  // receiver / slide
  box(0, 0.035, L + 0.04, 0.022, 0.022, 0.12, '#111214', 0.3, 0.8);     // barrel
  box(0, -0.07, 0.02, 0.04, 0.12, 0.05, '#2a2622', 0.7, 0.1);           // grip
  if (id !== 'pistol') { box(0, -0.06, L * 0.4, 0.035, 0.12, 0.06, '#18191b'); box(0, 0.0, -0.16, 0.04, 0.08, 0.22, id === 'shotgun' ? '#5a3a22' : '#1d1f22', 0.6, 0.2); }
  if (id === 'shotgun') box(0, -0.02, L * 0.7, 0.05, 0.05, L * 0.5, '#5a3a22', 0.6, 0.1);
  if (id === 'sniper') { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 10), gmat('#0c0c0e', 0.3, 0.8)); sc.rotation.x = Math.PI / 2; sc.position.set(0, 0.09, L * 0.4); g.add(sc); }
  if (id === 'rifle') box(0, -0.09, L * 0.45, 0.03, 0.14, 0.05, '#18191b').rotation.x = 0.25;
  return g;
}

// ------------------------------------------------------------------ FX (tracers, flashes, puffs, fire)
const FX = { list: [] };
function fxInit(scene) {
  FX.scene = scene;
  FX.tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  FX.flashMat = new THREE.MeshBasicMaterial({ color: 0xffc060, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  FX.puffMat = new THREE.MeshBasicMaterial({ color: 0xb8b0a0, transparent: true, opacity: 0.6, depthWrite: false });
  FX.fireMat = new THREE.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  FX.smokeMat = new THREE.MeshBasicMaterial({ color: 0x2a2a2a, transparent: true, opacity: 0.55, depthWrite: false });
  FX.tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1, true); FX.tracerGeo.rotateX(Math.PI / 2); FX.tracerGeo.translate(0, 0, 0.5);
  FX.sph = new THREE.SphereGeometry(1, 8, 6);
  FX.light = new THREE.PointLight(0xffb060, 0, 12, 2); scene.add(FX.light);
}
function fxAdd(mesh, life, upd) { FX.scene.add(mesh); FX.list.push({ mesh, life, t: 0, upd }); }
function tracer(from, to, strong = false) {
  const d = tmp2.copy(to).sub(from), L = d.length(); if (L < 0.3) return;
  const m = new THREE.Mesh(FX.tracerGeo, FX.tracerMat); m.position.copy(from); m.lookAt(to); m.scale.set(strong ? 1.6 : 1, strong ? 1.6 : 1, L);
  fxAdd(m, 0.06);
}
function flash(at, big = 1) {
  const m = new THREE.Mesh(FX.sph, FX.flashMat); m.position.copy(at); m.scale.setScalar(0.09 * big); fxAdd(m, 0.05);
  if (at.distanceTo(G.camera.position) < 40) { FX.light.position.copy(at); FX.light.intensity = 6 * big; FX.lightT = 0.05; }
}
function puff(at, col) { const m = new THREE.Mesh(FX.sph, col ? new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, depthWrite: false }) : FX.puffMat); m.position.copy(at); m.scale.setScalar(0.06); fxAdd(m, 0.35, (f, k) => { f.mesh.scale.setScalar(0.06 + k * 0.25); f.mesh.material.opacity = 0.6 * (1 - k); }); }
function explosionFx(at) {
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(FX.sph, i < 8 ? FX.fireMat.clone() : FX.smokeMat.clone()); m.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0.5 + Math.random() * 1.5, (Math.random() - 0.5) * 2)); const sp = new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 4, (Math.random() - 0.5) * 4); fxAdd(m, 1 + Math.random() * 1.2, (f, k, dt) => { f.mesh.position.addScaledVector(sp, dt); f.mesh.scale.setScalar(0.6 + k * 2.5); f.mesh.material.opacity = (i < 8 ? 0.9 : 0.6) * (1 - k); }); }
  FX.light.position.copy(at).y += 2; FX.light.intensity = 60; FX.lightT = 0.4;
}
function fxUpdate(dt) {
  for (let i = FX.list.length - 1; i >= 0; i--) { const f = FX.list[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { FX.scene.remove(f.mesh); FX.list.splice(i, 1); continue; } f.upd?.(f, k, dt); }
  if (FX.lightT > 0) { FX.lightT -= dt; if (FX.lightT <= 0) FX.light.intensity = 0; }
}

// ------------------------------------------------------------------ enemies
let EID = 1;
export class Enemy {
  constructor(o) {
    const F = FACTIONS[o.faction] || FACTIONS.street; this.F = F;
    this.id = o.id || ('e' + (EID++)); this.faction = o.faction || 'street'; this.tag = o.tag || null;
    const r = rng([...this.id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) >>> 0);
    this.weapon = o.weapon || r.pick(F.weapons); this.boss = !!o.boss; this.name = o.name || null;
    this.maxHp = Math.round((o.hp || F.hp) * (this.boss ? 4 : 1)); this.hp = this.maxHp; this.acc = (o.acc ?? F.acc) * (this.boss ? 1.15 : 1);
    this.pos = new THREE.Vector3(o.x, G.world.height(o.x, o.z) + (o.y || 0), o.z); if (o.y) this.pos.y = o.y; this.yaw = o.yaw ?? r() * 6.28; this.speed = 0; this.state = 'idle';
    this.home = { x: o.x, z: o.z }; this.alert = !o.passive; this.passive = !!o.passive; this.fireT = r() * 1.5; this.mag = WEAPONS[this.weapon].mag || 0;
    this.strafe = r() < 0.5 ? 1 : -1; this.strafeT = 1 + r() * 2; this.dead = false; this.deadT = 0; this.target = null; this.aimK = 0; this.hitT = 0;
    this.keep = o.keep; this.leash = o.leash ?? 45; this.hold = o.hold || false; this.vehicle = null; this.surrender = false; this.civil = !!o.civil;
    const look = { ...r.pick(F.looks), skin: r.pick(SKINS), meters: 1.75, build: 0.95 + r() * 0.2, muscle: 0.3 + r() * 0.5, fat: r() * 0.4, hair: '#111', hairStyle: r.pick(['short', 'buzz', 'messy', 'side']), beard: r() < 0.25, stubble: r() < 0.5, ...(o.look || {}) };
    const real = realHumansReady() && G.settings.realChars !== false && G.settings.preset !== 'low' && Combat.enemies.filter(e => e.real).length < (G.settings.preset === 'medium' ? 10 : 16);
    this.real = real; this.model = real ? new RealHuman(look) : new Human(look, 'low'); G.scene.add(this.model.root);
    this.gun = buildGun(this.weapon); G.scene.add(this.gun);
    if (this.boss || this.name) { this.label = labelSprite(this.name || 'Boss', '#ff6a5a', 0.5); this.label.position.y = 2.3; this.model.root.add(this.label); }
  }
  get hostile() { return this.alert && !this.dead && !this.surrender; }
  remove() { G.scene.remove(this.model.root); G.scene.remove(this.gun); }
  moveDir(dt, dx, dz, sp) {
    const l = Math.hypot(dx, dz); if (l < 0.01) { this.speed = lerp(this.speed, 0, dt * 8); return; }
    this.speed = lerp(this.speed, sp, dt * 6);
    this.pos.x += dx / l * this.speed * dt; this.pos.z += dz / l * this.speed * dt;
    const y0 = this.pos.y; G.world.collide(this.pos, 0.35, this.pos.y + 0.3);
    const gy = G.world.height(this.pos.x, this.pos.z); this.pos.y = Math.abs(y0 - gy) > 2.5 ? y0 : gy; // keep floor height inside upper floors
  }
  sync(dt) {
    const m = this.model.root; m.position.copy(this.pos); m.rotation.y = this.yaw;
    const st = this.car ? 'sit' : this.dead ? 'down' : this.surrender ? 'surrender' : this.speed > 4 ? 'run' : this.speed > 0.3 ? 'walk' : 'idle';
    const ranged = !WEAPONS[this.weapon].melee;
    this.firing = Math.max(0, (this.firing || 0) - dt); this.model.animate(dt, st === 'surrender' ? 'idle' : st, this.speed, { ground: !this.vehicle && G.actors?.[G.localId] && G.actors[G.localId].pos.distanceToSquared(this.pos) < 2000 ? G.world.height : null, aim: !this.dead && !this.surrender && ranged && this.aimK > 0.2, aimPitch: this.aimPitch || 0, hands: this.surrender, gun: this.weapon, firing: this.firing > 0, melee: this.meleeT > 0 ? 1 : 0, deathAlt: this.id.charCodeAt(this.id.length - 1) % 2, slap: this.meleeT > 0 ? 1 - this.meleeT / 0.4 : 0, hit: this.hitT > 0 ? 1 - this.hitT / 0.4 : 0 });
    this.hitT = Math.max(0, this.hitT - dt); this.meleeT = Math.max(0, (this.meleeT || 0) - dt);
    placeGun(this.gun, this.model, this.pos, this.yaw, !this.dead && ranged ? (this.aimK > 0.2 ? this.aimPitch || 0 : 0.9) : null, this.dead);
    const far = this.pos.distanceTo(G.camera.position) > (G.settings.viewDist || 600) * 0.5; m.visible = !far; this.gun.visible = !far && !this.dead && this.weapon !== 'fists';
  }
}
// put a gun mesh in the character's right hand, pointing along the aim
function placeGun(gun, model, pos, yaw, pitch, hide) {
  if (pitch == null || hide) { gun.visible = false; return; }
  const p = model.handWorld ? model.handWorld(tmp) : tmp.set(pos.x + Math.cos(yaw) * -0.25, pos.y + 1.1, pos.z + Math.sin(yaw) * 0.25);
  gun.position.copy(p); gun.rotation.set(0, 0, 0, 'YXZ'); gun.rotation.order = 'YXZ'; gun.rotation.y = yaw; gun.rotation.x = pitch; gun.visible = true;
}

// ------------------------------------------------------------------ the system
export const Combat = {
  enemies: [], pickups: [], wanted: 0, heat: 0, lostT: 0, policeT: 0, wantedLock: null, noPolice: false, recentShots: [],
  init(scene) { fxInit(scene); this.guns = {}; },
  reset() { this.clearCars(); this.escortTarget = null; for (const e of this.enemies) e.remove(); this.enemies = []; for (const p of this.pickups) G.scene.remove(p.mesh); this.pickups = []; this.wanted = 0; this.lostT = 0; this.wantedLock = null; Audio.siren(false); for (const g of Object.values(this.guns)) G.scene.remove(g.mesh); this.guns = {}; this.policeCars?.forEach(v => { v.remove(); }); this.policeCars = []; },

  // ---------------- actor state helpers (works for the 4 protagonists)
  ensure(a) {
    if (a.hp == null) { a.hp = 100; a.armor = 0; a.downT = 0; a.lastHurt = 0; }
    if (!a.weapon) a.weapon = 'fists';
    return a;
  },
  arms() { const p = G.profile; p.arms ||= { owned: ['fists', 'khukuri'], ammo: {} }; if (!p.arms.owned.includes('khukuri')) p.arms.owned.splice(1, 0, 'khukuri'); return p.arms; },
  give(w, ammo = 0) { const A = this.arms(); if (!A.owned.includes(w)) A.owned.push(w); if (WEAPONS[w].mag) A.ammo[w] = (A.ammo[w] || 0) + (ammo || WEAPONS[w].mag * 3); },
  owned() { const A = this.arms(); return WEAPON_ORDER.filter(w => A.owned.includes(w)); },
  weaponDef(a) { return WEAPONS[a?.weapon] || null; },
  aiWeapon(a) { // AI teammates use the best gun the team has unlocked
    const lvl = G.campaign?.mission || 0; const best = lvl >= 30 ? 'rifle' : lvl >= 14 ? 'smg' : lvl >= 2 ? 'pistol' : 'khukuri';
    return a.def?.aiWeapon && lvl >= 3 ? (lvl >= 14 ? a.def.aiWeapon : 'pistol') : best;
  },
  gunFor(a) { // gun mesh per protagonist
    let g = this.guns[a.id]; if (g && g.w === a.weapon) return g.mesh;
    if (g) G.scene.remove(g.mesh); const mesh = buildGun(a.weapon); G.scene.add(mesh); this.guns[a.id] = { w: a.weapon, mesh }; return mesh;
  },

  // ---------------- local player input (aim, shoot, reload, switch, melee)
  playerInput(dt, a) {
    this.ensure(a);
    const pad = Input.pad, inVeh = !!a.vehicle;
    // a reload always finishes on time, whatever else is going on (driving, a cutscene, a menu, switching guns)
    a.reloadT = Math.max(0, (a.reloadT || 0) - dt);
    if (this.reloading && a.reloadT <= 0) { const rw = this.reloading, RW = WEAPONS[rw], A0 = this.arms(); a.clip ??= {}; const need = RW.mag - (a.clip[rw] || 0), take = Math.min(need, A0.ammo[rw] || 0); a.clip[rw] = (a.clip[rw] || 0) + take; A0.ammo[rw] = (A0.ammo[rw] || 0) - take; this.reloading = null; }
    if (this.reloading && this.reloading !== a.weapon) { this.reloading = null; a.reloadT = 0; }
    if (a.downT > 0 || G.uiBlocking || G.dialogueActive) { this.aiming = false; return; }
    if (inVeh && a.seat === 0) { this.aiming = false; return; } // drivers drive; passengers can shoot
    // switching
    const own = this.owned(); let wi = own.indexOf(a.weapon); if (wi < 0) { a.weapon = own[0]; wi = 0; }
    if (Input.pressed('nextWeapon') || (pad && Input.padPressed.has(5) && !inVeh)) { a.weapon = own[(wi + 1) % own.length]; this.switched(a); }
    if (Input.pressed('prevWeapon') || (pad && Input.padPressed.has(4) && !inVeh)) { a.weapon = own[(wi - 1 + own.length) % own.length]; this.switched(a); }
    for (let i = 1; i <= 8; i++) if (Input.raw('Digit' + i) && own.includes(WEAPON_ORDER[i - 1]) && a.weapon !== WEAPON_ORDER[i - 1] && !this._dg) { a.weapon = WEAPON_ORDER[i - 1]; this.switched(a); }
    if (inVeh && WEAPONS[a.weapon].melee) a.weapon = own.find(w => ['pistol', 'smg'].includes(w)) || a.weapon;
    const w = WEAPONS[a.weapon];
    // aim / fire
    this.aiming = Input.mouseR && !!document.pointerLockElement || (pad && pad.lt > 0.4 && !inVeh) || (pad && inVeh && pad.lt > 0.4) || Input.key('aim');
    const fireHeld = (Input.mouseL && !!document.pointerLockElement) || (pad && pad.rt > 0.4) || Input.key('fire');
    const firePressed = (Input.clickL() && !!document.pointerLockElement && !this.promptClick) || (pad && pad.rt > 0.4 && !this._rtPrev) || Input.pressed('fire');
    this._rtPrev = pad ? pad.rt > 0.4 : false;
    a.fireCd = Math.max(0, (a.fireCd || 0) - dt);
    if (w.mag) {
      a.clip ??= {}; const A = this.arms();
      if (a.clip[a.weapon] == null) { const take = Math.min(w.mag, A.ammo[a.weapon] || 0); a.clip[a.weapon] = take; A.ammo[a.weapon] = (A.ammo[a.weapon] || 0) - take; }
      const wantReload = Input.pressed('reload') || (pad && ((Input.padPressed.has(14) && !a.vehicle) || Input.padPressed.has(13)));
      if (wantReload && !(A.ammo[a.weapon] > 0) && a.clip[a.weapon] < w.mag) G.events.emit('hint', `No spare ${w.name} ammo — buy more at the gun shop (B) or pick it up from enemies`);
      if ((wantReload || (a.clip[a.weapon] === 0 && (A.ammo[a.weapon] || 0) > 0)) && a.reloadT <= 0 && a.clip[a.weapon] < w.mag && (A.ammo[a.weapon] || 0) > 0) { a.reloadT = w.mag > 10 ? 1.6 : 1.1; Audio.click(); this.reloading = a.weapon; }
    }
    if (this.aiming) a.yaw = G.camera ? Math.atan2(-(G.camera.getWorldDirection(tmp).x), -tmp.z) + Math.PI : a.yaw;
    if (!this.aiming) this._wasAiming = false;
    if (this.aiming || this.fireHold > 0) this.assist(dt, a, w);
    const want = w.auto ? fireHeld : firePressed;
    if (want && a.fireCd <= 0 && a.reloadT <= 0) {
      if (w.melee) { a.fireCd = w.rate; this.melee(a); }
      else if ((a.clip?.[a.weapon] || 0) > 0) { a.fireCd = w.rate; a.clip[a.weapon]--; this.fireLocal(a, w); this.fireHold = 0.6; }
      else if (firePressed) { Audio.click(); a.fireCd = 0.25; if (!(this.arms().ammo[a.weapon] > 0)) G.events.emit('hint', `No ${w.name} ammo — buy more at the gun shop`); }
    }
    this.fireHold = Math.max(0, (this.fireHold || 0) - dt);
    a.aimK = lerp(a.aimK || 0, this.aiming || this.fireHold > 0 ? 1 : 0, Math.min(1, dt * 14));
  },
  switched(a) { Audio.click(); this.reloading = null; a.reloadT = 0; G.events.emit('weapon', a.weapon); G.net && !G.isHost && G.net.send({ t: 'weapon', w: a.weapon }); },
  // aim assist: controller / touch (or setting) nudges the camera onto the nearest enemy near the crosshair
  assist(dt, a, w) {
    const mode = G.settings.aimAssist ?? 'auto'; if (mode === 'off') return;
    const snap = this.aiming && !this._wasAiming; this._wasAiming = this.aiming;   // GTA-style: pressing aim locks onto the nearest threat near the crosshair
    const device = Input.lastDevice, mouse = device === 'keyboard';
    const cam = G.camera, f = cam.getWorldDirection(tmp).clone(); let best = null, bd = snap ? 0.6 : device === 'touch' ? 0.35 : mouse ? 0.12 : 0.2;
    for (const e of this.enemies) { if (!e.hostile && !e.passive) continue; if (e.dead) continue; const to = eye(e.pos, 1.25).sub(cam.position), d = to.length(); if (d > (w.range || 30)) continue; to.divideScalar(d); const ang = Math.acos(clamp(to.dot(f), -1, 1)); if (ang < bd) { bd = ang; best = to; } }
    if (!best) return;
    const k = snap ? 0.92 : Math.min(1, dt * (device === 'touch' ? 8 : mouse ? (this.aiming ? 5 : 2) : 5));
    const Cam = G.Cam; const wantYaw = Math.atan2(-best.x, -best.z), wantPitch = -Math.asin(clamp(best.y, -1, 1));
    Cam.yaw += angDiff(Cam.yaw, wantYaw) * k; Cam.pitch += (wantPitch - Cam.pitch) * k * 0.7;
  },
  muzzle(a) { const g = this.guns[a.id]?.mesh; if (g && g.visible) { const p = V(); g.localToWorld(p.set(0, 0.035, (WEAPONS[a.weapon].len || 0.3) + 0.12)); return p; } return eye(a.pos, 1.35).add(new THREE.Vector3(Math.sin(a.yaw) * 0.5, 0, Math.cos(a.yaw) * 0.5)); },
  fireLocal(a, w) {
    const cam = G.camera, dir = cam.getWorldDirection(V());
    // start the hit ray at the player's depth so nothing between camera and player is hit
    const o = cam.position.clone().addScaledVector(dir, Math.max(0, cam.position.distanceTo(eye(a.pos, 1.4)) - 0.3));
    const pellets = w.pellets || 1, shots = [];
    const sp = w.spread * (this.aiming ? 0.6 : 1.4) * (a.crouch ? 0.7 : 1) * (a.speed > 3 ? 1.5 : 1);
    for (let i = 0; i < pellets; i++) { const d = dir.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2 * sp, (Math.random() - 0.5) * 2 * sp, (Math.random() - 0.5) * 2 * sp)).normalize(); shots.push(d); }
    const mz = this.muzzle(a); Audio.shot(w.snd); flash(mz, w.pellets ? 1.6 : 1); G.camShake?.(w.pellets ? 0.12 : w.dmg > 60 ? 0.2 : 0.04);
    a.shootT = 0.15; a.yaw = Math.atan2(dir.x, dir.z);
    if (G.isHost) { for (const d of shots) { const end = this.resolve(a, o, d, a.weapon); tracer(mz, end, true); } this.broadcastFx(a.id, mz, null, a.weapon); }
    else { for (const d of shots) { const end = this.trace(o, d, w.range, a).point; tracer(mz, end, true); } G.net?.send({ t: 'shoot', o: [o.x, o.y, o.z], d: shots.map(d => [d.x, d.y, d.z]), w: a.weapon, m: [mz.x, mz.y, mz.z] }); }
    this.crime(a, 'shoot');
  },
  // trace without applying (also used by host resolve)
  trace(o, d, range, shooter) {
    let best = G.world.raycast(o, d, range), hit = null, kind = 'world';
    const gy = G.world.height(o.x + d.x * best, o.z + d.z * best); if (d.y < 0) { const tg = (o.y - gy) / -d.y; if (tg > 0 && tg < best) { best = tg; kind = 'ground'; } }
    const mag = shooter && shooter.control !== 'ai' && shooter.F === undefined && (G.settings.aimAssist ?? 'auto') !== 'off' ? 0.7 : 0.42; // aim assist: near misses count
    for (const e of this.enemies) { if (e.dead) continue; const t = rayCapsule(o, d, e.pos, 1.8, mag); if (t < best) { best = t; hit = e; kind = 'enemy'; } }
    for (const a of Object.values(G.actors)) { if (a === shooter || a.vehicle) continue; if (shooter && !shooter.F) continue; // protagonists can't hurt each other
      const t = rayCapsule(o, d, a.pos, 1.8, 0.4); if (t < best) { best = t; hit = a; kind = 'actor'; } }
    for (const v of G.allVehicles()) { if (v.pos.distanceTo(o) > range + 10) continue; const t = rayVehicle(o, d, v); if (t < best) { best = t; hit = v; kind = 'vehicle'; } }
    if (G.npcs) for (const p of [...G.npcs.peds, ...G.npcs.ambient]) { if (p.down > 0 || p.pos.distanceTo(o) > range) continue; const t = rayCapsule(o, d, p.pos, 1.7, 0.35); if (t < best) { best = t; hit = p; kind = 'npc'; } }
    return { t: best, hit, kind, point: o.clone().addScaledVector(d, best) };
  },
  // host: apply a protagonist's shot
  resolve(a, o, d, wid) {
    const w = WEAPONS[wid], r = this.trace(o, d, w.range, a);
    if (r.kind === 'enemy') { const head = r.point.y - r.hit.pos.y > 1.5; this.damageEnemy(r.hit, w.dmg * (head ? 1.8 : 1), a); }
    else if (r.kind === 'vehicle') this.damageVehicle(r.hit, w.dmg * (r.hit.hostileCar ? 0.075 : 0.022), a);   // ~5 AK magazines to wreck a car (mission cars ~2)
    else if (r.kind === 'npc') this.hurtCivilian(r.hit, a);
    else if (r.kind === 'world' || r.kind === 'ground') puff(r.point);
    this.noise(a.pos, 45);
    return r.point;
  },
  broadcastFx(by, from, to, w) { G.net?.broadcast({ t: 'shotfx', by, f: [from.x, from.y, from.z].map(v => +v.toFixed(2)), e: to ? [to.x, to.y, to.z].map(v => +v.toFixed(2)) : null, w }); },
  // host receives a client's shot
  remoteShot(a, d) {
    const w = WEAPONS[d.w]; if (!w || w.melee) return; if ((a._lastShot || 0) > G.t - w.rate * 0.6) return; a._lastShot = G.t; a.weapon = d.w;
    const o = new THREE.Vector3(...d.o); if (o.distanceTo(a.pos) > 14) return;
    const mz = new THREE.Vector3(...d.m); a.shootT = 0.15;
    for (const dd of d.d.slice(0, w.pellets || 1)) { const dir = new THREE.Vector3(...dd).normalize(); const end = this.resolve(a, o, dir, d.w); tracer(mz, end); }
    flash(mz); Audio.shot(w.snd, mz.distanceTo(G.camera.position));
    G.net.broadcast({ t: 'shotfx', by: a.id, f: d.m, e: null, w: d.w, skip: a.id });
    this.crime(a, 'shoot');
  },
  shotFx(d) { // client: show someone else's shot
    if (d.skip === G.localId || d.by === G.localId) return;
    const f = new THREE.Vector3(...d.f); const w = WEAPONS[d.w] || WEAPONS.pistol; flash(f); Audio.shot(w.snd, f.distanceTo(G.camera.position));
    if (d.e) tracer(f, new THREE.Vector3(...d.e)); const a = G.actors[d.by]; if (a) a.shootT = 0.15;
  },
  melee(a) {
    a.slapT = 0.4; a.meleeN = (a.meleeN || 0) + 1; Audio.punch();
    if (!G.isHost) { G.net?.send({ t: 'melee' }); return; }
    this.meleeHost(a);
  },
  meleeHost(a) {
    const w = WEAPONS[a.weapon] || WEAPONS.fists, f = { x: Math.sin(a.yaw), z: Math.cos(a.yaw) };
    let best = null, bd = w.range + 0.4;
    for (const e of this.enemies) { if (e.dead) continue; const dx = e.pos.x - a.pos.x, dz = e.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d < bd && (dx * f.x + dz * f.z) / (d || 1) > 0.4) { bd = d; best = e; } }
    if (best) { this.damageEnemy(best, w.dmg, a); best.pos.x += f.x * 0.6; best.pos.z += f.z * 0.6; return; }
    if (G.npcs) for (const p of [...G.npcs.peds, ...G.npcs.ambient]) { if (p.down > 0) continue; const d = p.pos.distanceTo(a.pos); if (d < w.range + 0.3) { this.hurtCivilian(p, a, true); return; } }
  },
  damageEnemy(e, dmg, by) {
    if (e.dead) return; e.hp -= dmg; e.hitT = 0.4; e.alert = true; e.passive = false; e.target = by || e.target; e.surrender = false;
    if (by && G.localId === by.id) G.events.emit('hitmark', e.hp <= 0);
    else if (by && by.control === 'remote') G.net?.sendTo(by.id, { t: 'hitmark', k: e.hp <= 0 });
    this.noise(e.pos, 25);
    if (e.hp <= 0) {
      e.dead = true; e.speed = 0; e.deadT = 0; Audio.punch(); G.events.emit('enemyDown', e, by);
      if (e.faction === 'police' || e.faction === 'swat') this.crime(by, 'copdown');
      if (!e.noDrop && Math.random() < 0.55) this.drop(e);
    }
  },
  damageActor(a, dmg, from) {
    this.ensure(a); if (a.downT > 0 || a.god) return;
    const diff = { casual: 0.5, normal: 0.75, advanced: 1.1 }[G.settings.aiDifficulty] || 0.75;
    dmg *= a.control === 'ai' ? 0.55 : diff; // AI teammates are tougher so split missions stay winnable
    if (a.armor > 0) { const ab = Math.min(a.armor, dmg * 0.7); a.armor -= ab; dmg -= ab; }
    a.hp -= dmg; a.lastHurt = G.t; a.hitT = 0.3;
    if (a.id === G.localId) { G.events.emit('hurt', dmg, from); }
    if (a.hp <= 0) { a.hp = 0; a.downT = a.control === 'ai' ? 9 : 25; a.speed = 0; if (a.vehicle) G.vehicleExit(a); G.events.emit('downed', a); G.net?.broadcast({ t: 'toast', text: `${a.def.short} is down!` }); if (a.id === G.localId || a.control !== 'remote') G.events.emit('toast', `${a.def.short} is down!`); }
  },
  revive(a, by) { a.downT = 0; a.hp = 45; a.lastHurt = G.t; G.events.emit('toast', by ? `${by.def.short} revived ${a.def.short}` : `${a.def.short} is back up`); },
  hurtCivilian(p, by, melee = false) {
    p.down = 6; p.activity = null; p.flee = 0; G.npcs.panic(p.pos, 30); Audio.punch();
    this.crime(by, melee ? 'assault' : 'civilian');
  },
  damageVehicle(v, dmg, by) {
    if (v.wrecked) return; if (v.seats.some(id => id && G.actors[id])) dmg *= 0.45; // the crew's own car is armoured-ish
    v.health = Math.max(0, v.health - dmg); if (v.traffic) { v.flee = 8; }
    if (v.health <= 0) this.explode(v, by);
  },
  explode(v, by) {
    if (v.wrecked) return; v.wrecked = true; v.health = 0; v.speed = 0; Audio.boom(v.pos.distanceTo(G.camera.position)); explosionFx(v.pos.clone());
    v.model.g.traverse(o => { if (o.isMesh && o.material && !o.material._w) { o.material = o.material.clone(); o.material.color?.multiplyScalar(0.18); o.material._w = true; } });
    for (const s of [...v.seats]) if (s) { const a = G.actors[s]; if (a) { G.vehicleExit(a); this.damageActor(a, 60, null); } }
    for (const e of this.enemies) if (!e.dead && e.pos.distanceTo(v.pos) < 6) this.damageEnemy(e, 120, by);
    for (const a of Object.values(G.actors)) if (!a.vehicle && a.pos.distanceTo(v.pos) < 5) this.damageActor(a, 35, null);
    G.camShake?.(0.5); G.net?.broadcast({ t: 'boom', id: v.id, x: v.pos.x, y: v.pos.y, z: v.pos.z });
    this.crime(by, 'shoot'); G.events.emit('vehicleWrecked', v);
  },
  boomFx(d) { const v = G.allVehicles().find(x => x.id === d.id); if (v && !v.wrecked) { v.wrecked = true; v.model.g.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color?.multiplyScalar(0.18); } }); } Audio.boom(); explosionFx(new THREE.Vector3(d.x, d.y, d.z)); G.camShake?.(0.4); },
  // gunfire alerts enemies and scares people
  noise(at, r) { for (const e of this.enemies) if (!e.dead && e.pos.distanceTo(at) < r) { e.alert = true; e.passive = false; } G.npcs?.panic(at, r * 0.8); },

  // ---------------- wanted level
  crime(by, kind) {
    if (!G.isHost || !by || by.F || by.control === 'ai') return; // AI teammates' shots and driving never bring the police
    if (this.noPolice || G.missions?.active?.noPolice) return;
    const add = { shoot: 0, civilian: 1, assault: 0.5, copdown: 1, cophit: 0.6, steal: 0 }[kind] ?? 0;
    // shooting in public only matters when people or police are close
    if (kind === 'shoot') { const near = [...(G.npcs?.peds || [])].some(p => p.pos.distanceTo(by.pos) < 35) || this.enemies.some(e => !e.dead && (e.faction === 'police') && e.pos.distanceTo(by.pos) < 60); if (!near || this.wanted >= 1) { if (this.wanted > 0) this.lostT = 0; return; } this.setWanted(Math.max(this.wanted, 1)); return; }
    this.heat += add; const want = Math.min(5, Math.max(this.wanted, Math.floor(this.heat) + (this.wanted ? 0 : 1)));
    if (want > this.wanted) this.setWanted(want); this.lostT = 0;
  },
  setWanted(n, lock = false) {
    n = clamp(Math.round(n), 0, 5); if (lock) this.wantedLock = n || null;
    if (n === this.wanted) return; const up = n > this.wanted; this.wanted = n; this.lostT = 0; if (!n) this.heat = 0; else this.heat = Math.max(this.heat, n - 1);
    G.events.emit('wanted', n, up); Audio.siren(n > 0);
    if (!n) { for (const e of this.enemies) if (e.tag === 'police') e.leave = true; }
  },
  updatePolice(dt) {
    if (!this.wanted) { Audio.siren(false); return; }
    const H = humans().filter(alive); if (!H.length) return;
    const cops = this.enemies.filter(e => e.tag === 'police' && !e.dead);
    // spotted? any cop with line of sight to a human within 70 m
    const seen = cops.some(c => H.some(h => c.pos.distanceTo(h.pos) < 70 && los(eye(c.pos), eye(h.pos))));
    if (seen) this.lostT = 0; else this.lostT += dt;
    const need = 6 + this.wanted * 3;
    if (this.wantedLock == null && this.lostT > need) { this.setWanted(0); G.events.emit('toast', 'You lost the police'); return; }
    if (this.wantedLock != null && this.wanted < this.wantedLock) this.setWanted(this.wantedLock);
    Audio.sirenVol(seen ? 1 : 0.4);
    // keep enough police around: 2 per star (cap 10), arriving in cars out of sight
    this.policeT -= dt;
    if (this.wanted >= 3 && this.policeT <= 0 && (this.cars || []).filter(v => v.tag === 'police' && !v.wrecked).length < this.wanted - 1) { const h = H[Math.floor(Math.random() * H.length)]; const back = h.vehicle ? h.vehicle.yaw + Math.PI : Math.random() * 6.28; this.carSquad({ x: h.pos.x + Math.sin(back) * 90, z: h.pos.z + Math.cos(back) * 90 }, { faction: this.wanted >= 4 ? 'swat' : 'police', tag: 'police', crew: 2 }); }
    if (this.policeT <= 0 && cops.length < Math.min(10, this.wanted * 2)) {
      this.policeT = 7 - this.wanted; const h = H[Math.floor(Math.random() * H.length)];
      const ang = Math.random() * Math.PI * 2, sp = G.roadSpotNear({ x: h.pos.x + Math.cos(ang) * 120, z: h.pos.z + Math.sin(ang) * 120 }, 120);
      if (sp && Math.hypot(sp.x - h.pos.x, sp.z - h.pos.z) > 75) {
        const car = new Vehicle('police', sp.x, sp.z, sp.yaw, { id: 'cop' + (EID++), persist: false }); car.mission = true; car.cop = true; G.missionVehicles.push(car); (this.policeCars ||= []).push(car); car.bornT = G.t;
        const fac = this.wanted >= 4 ? 'swat' : 'police', n = this.wanted >= 3 ? 3 : 2;
        for (let i = 0; i < n; i++) { const e = this.spawn({ faction: fac, x: sp.x + Math.cos(sp.yaw) * (i % 2 ? 2.2 : -2.2), z: sp.z - Math.sin(sp.yaw) * (i % 2 ? 2.2 : -2.2) + i * 0.8, tag: 'police', weapon: this.wanted === 1 ? 'lathi' : undefined, leash: 400 }); e.alert = true; e.target = h; }
      }
    }
    // clean up far police cars
    for (const v of [...(this.policeCars || [])]) if (H.every(h => h.pos.distanceTo(v.pos) > 260) && G.t - v.bornT > 20) { v.remove(); this.policeCars.splice(this.policeCars.indexOf(v), 1); const i = G.missionVehicles.indexOf(v); if (i >= 0) G.missionVehicles.splice(i, 1); }
  },

  // ---------------- spawning
  spawn(o) { const e = new Enemy(o); this.enemies.push(e); return e; },
  squad(at, o = {}) {
    const n = o.n || 4, out = [], r = o.radius ?? 6;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (o.rot || 0.3), rr = r * (0.5 + ((i * 37) % 10) / 20); let x = at.x + Math.cos(a) * rr, z = at.z + Math.sin(a) * rr; const p = new THREE.Vector3(x, 0, z); G.world.collide(p, 0.6, 0.3); out.push(this.spawn({ ...o, x: p.x, z: p.z, y: at.y, yaw: a + Math.PI, boss: false, name: null })); }
    if (o.boss) out.push(this.spawn({ ...o, x: at.x, z: at.z, y: at.y, boss: true, name: o.boss, weapon: o.bossWeapon || 'smg' }));
    return out;
  },
  // enemy car with gunmen: chases the crew, shoots from the windows, bails out when close
  carSquad(at, o = {}) {
    const sp = G.roadSpotNear(at, 260) || { x: at.x, z: at.z, yaw: 0 };
    const v = new Vehicle(o.vtype || (o.faction === 'police' || o.faction === 'swat' ? 'police' : 'suv'), sp.x, sp.z, sp.yaw, { id: 'hc' + (EID++), color: o.color || (o.faction === 'army' ? '#4a5a3a' : '#1a1a1a'), persist: false });
    v.mission = true; v.ai = true; v.hostileCar = true; v.health = o.hp || 120; v.tag = o.tag; v.bornT = G.t; G.missionVehicles.push(v); (this.cars ||= []).push(v);
    v.crew = []; for (let i = 0; i < (o.crew || 2); i++) { const e = this.spawn({ faction: o.faction || 'baagh', x: sp.x, z: sp.z, tag: o.tag, leash: 3000, weapon: o.weapon }); e.car = v; e.seat = i; e.alert = true; v.crew.push(e); }
    if (o.faction === 'police' || o.faction === 'swat') v.siren = true;
    return v;
  },
  updateCars(dt) {
    for (const v of [...(this.cars || [])]) {
      const crewAlive = v.crew.filter(e => !e.dead && e.car === v);
      if (v.wrecked || !crewAlive.length) { for (const e of crewAlive) { e.car = null; if (v.wrecked) { e.dead = true; e.hp = 0; } else e.pos.copy(v.pos).add(new THREE.Vector3(2, 0, 0)); } v.input = { thr: 0, st: 0, hb: true }; if (G.t - v.bornT > 5 && (v.wrecked || !crewAlive.length)) { this.cars.splice(this.cars.indexOf(v), 1); setTimeout(() => { v.remove(); const i = G.missionVehicles.indexOf(v); if (i >= 0) G.missionVehicles.splice(i, 1); }, v.wrecked ? 15000 : 30000); } continue; }
      // chase the nearest crew member (or the escorted car)
      let tgt = null, td = 1e9; for (const a of Object.values(G.actors)) { if (!alive(a)) continue; const p = a.vehicle ? a.vehicle.pos : a.pos, d = p.distanceTo(v.pos); if (d < td) { td = d; tgt = a.vehicle || a; } }
      if (this.escortTarget && !this.escortTarget.wrecked) { const d = this.escortTarget.pos.distanceTo(v.pos); if (d < td + 40) { td = d; tgt = this.escortTarget; } }
      if (!tgt) { v.input = { thr: 0, st: 0, hb: true }; continue; }
      const onFoot = !tgt.def; // a person, not a vehicle
      if (onFoot && td < 18 && Math.abs(v.speed) < 4) { // bail out and fight on foot
        crewAlive.forEach((e, i) => { e.car = null; e.pos.copy(v.seatPos(i)); e.pos.y = G.world.height(e.pos.x, e.pos.z); }); v.input = { thr: 0, st: 0, hb: true }; continue; }
      const side = (v.id.charCodeAt(v.id.length - 1) % 2 ? 1 : -1) * 6, tp = tgt.pos, ty = tgt.yaw || 0;
      const gx = tp.x + Math.cos(ty) * side - Math.sin(ty) * 6, gz = tp.z - Math.sin(ty) * side - Math.cos(ty) * 6;
      const dx = gx - v.pos.x, dz = gz - v.pos.z, want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw));
      const tspd = Math.abs(tgt.speed || 0), dist = Math.hypot(dx, dz);
      let thr = Math.abs(diff) > 1.4 ? 0.35 : dist > 40 ? 1 : dist > 12 ? 0.75 : (Math.abs(v.speed) > tspd + 2 ? 0 : 0.5);
      v.stuckT = Math.abs(v.speed) < 1 && thr > 0 ? (v.stuckT || 0) + dt : 0; if (v.stuckT > 2) { v.revT = 1.3; v.stuckT = 0; }
      if (v.revT > 0) { v.revT -= dt; v.input = { thr: -0.8, st: -Math.sign(diff), hb: false }; } else v.input = { thr, st: Math.max(-1, Math.min(1, diff * 2.2)), hb: false };
      crewAlive.forEach(e => { e.pos.copy(v.seatPos(e.seat)); });
      if (v.siren) Audio.sirenVol(1);
    }
  },
  clearCars(tag) { for (const v of [...(this.cars || [])]) if (!tag || v.tag === tag) { for (const e of v.crew) { e.car = null; } this.cars.splice(this.cars.indexOf(v), 1); v.remove(); const i = G.missionVehicles.indexOf(v); if (i >= 0) G.missionVehicles.splice(i, 1); } },
  clear(tag) { for (let i = this.enemies.length - 1; i >= 0; i--) { const e = this.enemies[i]; if (!tag || e.tag === tag) { e.remove(); this.enemies.splice(i, 1); } } },
  left(tag) { return this.enemies.filter(e => e.tag === tag && !e.dead && !e.surrender); },

  // ---------------- pickups (ammo / health / armour / cash)
  drop(e) {
    const w = WEAPONS[e.weapon]; const newGun = w.mag && !this.arms().owned.includes(e.weapon) && Math.random() < 0.45; // enemies sometimes drop their gun
    const kind = newGun ? 'weapon' : w.mag ? 'ammo' : Math.random() < 0.5 ? 'cash' : 'health';
    this.addPickup({ x: e.pos.x + 0.6, z: e.pos.z + 0.4, y: e.pos.y, kind, w: w.mag ? e.weapon : null, amount: kind === 'weapon' ? w.mag * 2 : kind === 'ammo' ? Math.ceil(w.mag * 0.6) : kind === 'cash' ? 40 + Math.floor(Math.random() * 120) : 25 });
  },
  addPickup(p) {
    p.id ||= 'pk' + (EID++); const col = { ammo: '#d8b040', health: '#40c060', armor: '#4080e0', cash: '#60c040', weapon: '#e06030' }[p.kind];
    const m = new THREE.Mesh(p.kind === 'cash' ? new THREE.BoxGeometry(0.3, 0.08, 0.16) : p.kind === 'health' ? new THREE.BoxGeometry(0.3, 0.22, 0.3) : new THREE.BoxGeometry(0.28, 0.18, 0.18), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.5 }));
    m.position.set(p.x, (p.y ?? G.world.height(p.x, p.z)) + 0.4, p.z); G.scene.add(m); p.mesh = m; p.t = 0; this.pickups.push(p); return p;
  },
  collect(p, a) {
    const amt = p.amount;
    const apply = (who) => {
      if (p.kind === 'ammo' && p.w) { const A = this.arms(); let w = p.w;
        if (!A.owned.includes(w)) { if (Math.random() < 0.5) A.owned.push(w); else { // ammo for a gun you don't have tops up the gun in your hand instead
          const mine = WEAPONS[G.actors[G.localId]?.weapon]?.mag ? G.actors[G.localId].weapon : A.owned.find(x => WEAPONS[x].mag); if (mine) w = mine; } }
        const n = w === p.w ? amt : Math.ceil(WEAPONS[w].mag * 0.8); A.ammo[w] = (A.ammo[w] || 0) + n; G.events.emit('toast', `+${n} ${WEAPONS[w].name} ammo`); }
      if (p.kind === 'weapon') { this.give(p.w, p.amount); G.events.emit('toast', `Picked up: ${WEAPONS[p.w].name}`); }
      if (p.kind === 'cash') { G.profile.money += amt; G.events.emit('toast', `+Rs ${amt}`); }
      Audio.ui();
    };
    if (p.kind === 'health') a.hp = Math.min(100, a.hp + amt); if (p.kind === 'armor') a.armor = Math.min(100, (a.armor || 0) + amt);
    if (a.id === G.localId) apply(a); else if (a.control === 'remote') G.net?.sendTo(a.id, { t: 'give', p: { kind: p.kind, w: p.w, amount: amt } });
    G.scene.remove(p.mesh); this.pickups.splice(this.pickups.indexOf(p), 1);
  },
  giveRemote(p) { if (p.kind === 'weapon' && p.w) { this.give(p.w, p.amount); G.events.emit('toast', `Picked up: ${WEAPONS[p.w].name}`); } if (p.kind === 'ammo' && p.w) { const A = this.arms(); A.ammo[p.w] = (A.ammo[p.w] || 0) + p.amount; G.events.emit('toast', `+${p.amount} ${WEAPONS[p.w].name} ammo`); } if (p.kind === 'cash') { G.profile.money += p.amount; G.events.emit('toast', `+Rs ${p.amount}`); } if (p.kind === 'weapon') { this.give(p.w, p.amount); G.events.emit('toast', `Picked up: ${WEAPONS[p.w].name}`); } Audio.ui(); },

  // ---------------- AI teammates fight too (called from the AI controller)
  aiFight(dt, a) {
    this.ensure(a); if (a.downT > 0) return false;
    if (a.vehicle && a.seat === 0) return false;
    a.weapon = this.aiWeapon(a); const w = WEAPONS[a.weapon];
    let best = null, bd = w.melee ? 14 : Math.min(55, w.range); const ep = eye(a.pos, 1.45);
    for (const e of this.enemies) { if (!e.hostile) continue; const d = e.pos.distanceTo(a.pos); if (d < bd && los(ep, eye(e.pos, 1.3))) { bd = d; best = e; } }
    a.combatTarget = best; if (!best) { a.aimK = lerp(a.aimK || 0, 0, dt * 6); return false; }
    a.aimK = lerp(a.aimK || 0, 1, dt * 8);
    a.fireCd = Math.max(0, (a.fireCd || 0) - dt);
    const want = Math.atan2(best.pos.x - a.pos.x, best.pos.z - a.pos.z); if (!a.vehicle) a.yaw += angDiff(a.yaw, want) * Math.min(1, dt * 10);
    a.aimPitch = -Math.atan2(best.pos.y + 1.2 - (a.pos.y + 1.4), bd);
    if (w.melee) { if (bd < 1.8 && a.fireCd <= 0) { a.fireCd = w.rate * 1.4; a.slapT = 0.4; Audio.punch(); this.damageEnemy(best, w.dmg, a); } return bd < 10; }
    if (a.fireCd <= 0) {
      a.fireCd = w.rate * (w.auto ? 2.2 : 1.6) + Math.random() * 0.25;
      const o = this.muzzle(a), tgt = eye(best.pos, 0.9 + Math.random() * 0.8), d = tgt.clone().sub(o).normalize();
      const acc = { casual: 0.85, normal: 0.72, advanced: 0.6 }[G.settings.aiDifficulty] || 0.72;
      const miss = Math.random() > acc; if (miss) d.add(new THREE.Vector3((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.12)).normalize();
      const end = this.resolve(a, o, d, a.weapon); tracer(o, end); flash(o); Audio.shot(w.snd, o.distanceTo(G.camera.position)); a.shootT = 0.15;
      this.broadcastFx(a.id, o, end, a.weapon);
    }
    return true;
  },

  // ---------------- per-frame (host: enemy AI, police, pickups; everyone: fx, models)
  update(dt) {
    fxUpdate(dt);
    if (!G.running) return;
    if (G.isHost) {
      for (const a of Object.values(G.actors)) this.actorTick(dt, a);
      this.wipeCheck(dt);
      for (const e of this.enemies) this.enemyAI(dt, e);
      for (let i = this.enemies.length - 1; i >= 0; i--) { const e = this.enemies[i]; if ((e.dead && e.deadT > (e.keep ? 1e9 : 30)) || (e.leave && humans().every(h => h.pos.distanceTo(e.pos) > 90))) { e.remove(); this.enemies.splice(i, 1); } }
      this.updatePolice(dt); this.updateCars(dt);
      for (const p of [...this.pickups]) { p.t += dt; if (p.t > 90) { G.scene.remove(p.mesh); this.pickups.splice(this.pickups.indexOf(p), 1); continue; } for (const a of humans()) if (!a.vehicle && alive(a) && Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < 1.3) { this.collect(p, a); break; } }
    }
    for (const p of this.pickups) { p.mesh.rotation.y += dt * 2; p.mesh.position.y += Math.sin(G.t * 3) * 0.002; }
    for (const e of this.enemies) e.sync(dt);
    // protagonists' guns
    for (const a of Object.values(G.actors)) {
      this.ensure(a); const w = WEAPONS[a.weapon], g = this.gunFor(a);
      if (w.melee) { // blades and sticks are carried in the hand; a swing sweeps them through
        const on = a.weapon !== 'fists' && !a.activity && !(a.downT > 0) && !a.vehicle && !G.cutscene;
        if (!on) { g.visible = false; continue; }
        const sw = a.meleeT > 0 ? Math.sin(Math.min(1, a.meleeT / (w.rate || 0.5)) * Math.PI) : 0;
        placeGun(g, a.model, a.pos, a.yaw, 1.25 - sw * 1.9, false); continue;
      }
      const show = !w.melee && !a.activity && !(a.downT > 0) && (!a.vehicle || a.seat > 0) && (a.aimK > 0.2 || a.combatTarget || a === local() || a.control === 'remote');
      if (!show) { g.visible = false; continue; }
      const pitch = (a.aimK || 0) > 0.2 ? (a === local() ? -G.Cam.pitch * 0.9 + 0.05 : a.aimPitch || 0) : 0.9;
      placeGun(g, a.model, a.pos, a.vehicle ? (a.aimK > 0.2 ? G.Cam.yaw + Math.PI : a.vehicle.yaw) : a.yaw, pitch, false);
      if (a.vehicle && g.visible && a.aimK < 0.2) g.visible = false;
    }
  },
  actorTick(dt, a) {
    this.ensure(a);
    if (a.downT > 0) {
      a.downT -= dt;
      // someone standing close revives (humans hold near, AI teammates come over)
      const helper = Object.values(G.actors).find(o => o !== a && alive(o) && !o.vehicle && o.pos.distanceTo(a.pos) < 1.8);
      if (helper) { a.reviveP = (a.reviveP || 0) + dt; if (a.reviveP > 2.2) { a.reviveP = 0; this.revive(a, helper); return; } } else a.reviveP = Math.max(0, (a.reviveP || 0) - dt);
      if (a.downT <= 0) { if (a.control === 'ai') this.revive(a); else this.respawn(a); }
      return;
    }
    if (G.t - (a.lastHurt || 0) > 6 && a.hp < 60) a.hp = Math.min(60, a.hp + dt * 6);
    if (a.control === 'ai' && G.t - (a.lastHurt || 0) > 5 && a.hp < 100) a.hp = Math.min(100, a.hp + dt * 8);
  },
  // the whole crew is down (nobody standing close enough to help): everyone wakes up at the
  // City Hospital, Rs 100 each, and the police lose interest — GTA "wasted"
  wipeCheck(dt) {
    const H = humans(); if (!H.length) return;
    const allDown = H.every(h => h.downT > 0) && !Object.values(G.actors).some(a => a.control === 'ai' && !(a.downT > 0) && H.some(h => h.pos.distanceTo(a.pos) < 80));
    this.wipeT = allDown ? (this.wipeT || 0) + dt : 0;
    if (this.wipeT < 3) return; this.wipeT = 0;
    if (G.missions?.active) G.missions.failNow?.('The whole crew went down.');
    this.setWanted(0); this.heat = 0; this.lostT = 0;
    for (const e of [...this.enemies]) if (e.faction === 'police' || e.faction === 'swat') { e.leave = true; e.alert = false; }
    this.clearCars?.('police');
    const h = G.POI?.hospital, p = h ? h.entrance : { x: 0, z: 0 }; let i = 0;
    for (const a of Object.values(G.actors)) { i++;
      if (a.control === 'ai') { a.downT = 0; a.hp = 100; a.reviveP = 0; if (a.vehicle) G.vehicleExit(a, true); a.task = null; a.place(p.x + 3 + i, p.z + 3); continue; }
      this.respawn(a); }
    G.events.emit('toast', 'WASTED — the crew woke up at City Hospital'); G.net?.broadcast({ t: 'toast', text: 'WASTED — the crew woke up at City Hospital' });
  },
  respawn(a) {
    const h = G.world && (G.POI?.hospital); const p = h ? h.entrance : { x: 0, z: 0 };
    a.hp = 100; a.armor = 0; a.downT = 0; a.reviveP = 0;
    const loss = Math.min(G.profile.money, 100);
    if (a.id === G.localId) { G.events.emit('fade', 1.4); setTimeout(() => { a.place(p.x + 2, p.z + 2, 0); G.profile.money -= loss; G.events.emit('toast', `You woke up at the hospital (-Rs ${loss})`); }, 600); }
    else if (a.control === 'remote') { a.place(p.x + 2, p.z + 2, 0); G.net?.sendTo(a.id, { t: 'correct', x: p.x + 2, z: p.z + 2, respawn: loss }); }
    if (humans().every(h => h === a || h.downT > 0 || h.pos.distanceTo(a.pos) > 1e9)) this.setWanted(0);
    G.events.emit('respawned', a);
  },
  enemyAI(dt, e) {
    if (e.dead) { e.deadT += dt; e.speed = 0; return; }
    if (e.script) { e.script(dt, e); return; }   // scripted street-life roles (thief, brawler, police chaser)
    if (e.surrender) { e.speed = 0; return; }
    const W = WEAPONS[e.weapon];
    // targets: protagonists that are up
    let tgt = null, td = 1e9; const ep = eye(e.pos, 1.5);
    for (const a of Object.values(G.actors)) { if (!alive(a)) continue; const d = a.pos.distanceTo(e.pos); const sight = e.alert ? 75 : 14; if (d < sight && d < td && (d < 4 || los(ep, eye(a.vehicle ? a.vehicle.pos : a.pos, a.vehicle ? 1 : 1.4)))) { td = d; tgt = a; } }
    if (e.passive && !e.alert) { // guards on patrol notice armed / close players
      if (tgt && td < 10 && (WEAPONS[tgt.weapon] && !WEAPONS[tgt.weapon].melee && (tgt.aimK > 0.3))) e.alert = true;
      if (!e.patrol) e.patrol = { x: e.home.x, z: e.home.z, t: 3 };
      e.patrol.t -= dt; if (e.patrol.t < 0) { e.patrol = { x: e.home.x + (Math.random() - 0.5) * 10, z: e.home.z + (Math.random() - 0.5) * 10, t: 4 + Math.random() * 5 }; }
      const dx = e.patrol.x - e.pos.x, dz = e.patrol.z - e.pos.z; if (Math.hypot(dx, dz) > 0.6) { e.moveDir(dt, dx, dz, 1.4); e.yaw += angDiff(e.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 5); } else e.moveDir(dt, 0, 0, 0);
      e.aimK = lerp(e.aimK, 0, dt * 4); return;
    }
    if (!tgt && e.car) { e.aimK = 0; return; }
    if (!tgt) { // search: walk back towards home / last known target
      e.aimK = lerp(e.aimK, 0, dt * 4);
      let goal = e.target && alive(e.target) && e.target.pos.distanceTo(e.pos) < (e.leash + 40) ? e.target.pos : e.home;
      if (e.alert && !e.hold) { let nd = 80; for (const a of Object.values(G.actors)) { if (!alive(a)) continue; const d = a.pos.distanceTo(e.pos); if (d < nd) { nd = d; goal = a.pos; } } } // hunt the crew around corners
      const dx = goal.x - e.pos.x, dz = goal.z - e.pos.z, d = Math.hypot(dx, dz);
      if (d > 2 && !e.hold) { e.moveDir(dt, dx, dz, e.tag === 'police' ? 5.5 : 3.5); e.yaw += angDiff(e.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6); } else e.moveDir(dt, 0, 0, 0);
      return;
    }
    e.target = tgt; const tp = tgt.vehicle ? tgt.vehicle.pos : tgt.pos;
    if (e.car) { e.yaw = Math.atan2(tp.x - e.pos.x, tp.z - e.pos.z); e.aimK = lerp(e.aimK, 1, dt * 6); e.aimPitch = 0; return this.enemyShoot(dt, e, tgt, td, tp); }
    const dx = tp.x - e.pos.x, dz = tp.z - e.pos.z, face = Math.atan2(dx, dz);
    e.yaw += angDiff(e.yaw, face) * Math.min(1, dt * 7);
    e.aimPitch = -Math.atan2(tp.y + 1.2 - (e.pos.y + 1.4), td);
    // leash: don't chase forever away from where they guard
    const homeD = Math.hypot(e.pos.x - e.home.x, e.pos.z - e.home.z);
    if (W.melee) {
      e.aimK = 0;
      if (td > 1.5 && homeD < e.leash) e.moveDir(dt, dx, dz, 5.4); else e.moveDir(dt, 0, 0, 0);
      e.fireT -= dt; if (td < 1.8 && e.fireT <= 0 && !tgt.vehicle) { e.fireT = W.rate * 1.6; e.meleeT = 0.4; Audio.punch(); this.damageActor(tgt, W.dmg * 0.45, e); if (e.tag === 'police' && tgt.control !== 'ai') this.tryArrest(tgt); }
      return;
    }
    e.aimK = lerp(e.aimK, 1, dt * 6);
    // keep a fighting distance, strafe, sometimes advance
    e.strafeT -= dt; if (e.strafeT < 0) { e.strafeT = 1.2 + Math.random() * 2.5; e.strafe = -e.strafe; e.advance = Math.random() < 0.35; }
    const want = W.range > 100 ? 40 : W.pellets ? 7 : 14; let mx = 0, mz = 0, sp = 2.2;
    if (e.hold) { /* guards holding a position only turn and shoot */ }
    else if (td > want + 6 || e.advance) { if (homeD < e.leash || td < 12) { mx = dx; mz = dz; sp = td > 30 ? 5.2 : 3.4; } }
    else if (td < want * 0.45) { mx = -dx; mz = -dz; sp = 2.4; }
    else { mx = -dz * e.strafe; mz = dx * e.strafe; sp = 1.6; }
    e.moveDir(dt, mx, mz, sp);
    this.enemyShoot(dt, e, tgt, td, tp);
  },
  enemyShoot(dt, e, tgt, td, tp) {
    const W = WEAPONS[e.weapon]; if (W.melee) return; e.seeT = (e.seeT || 0) + dt;
    e.fireT -= dt;
    if (e.fireT <= 0 && e.aimK > 0.6) {
      if (e.mag <= 0) { e.mag = W.mag; e.fireT = 1.6; return; }
      e.mag--; e.fireT = W.rate * (W.auto ? 1.6 : 2.4) + Math.random() * 0.5 + (W.auto && e.mag % 5 === 0 ? 0.8 : 0);
      const from = e.real && e.model.handWorld ? e.model.handWorld(V()).add(new THREE.Vector3(Math.sin(e.yaw) * 0.25, 0.05, Math.cos(e.yaw) * 0.25)) : eye(e.pos, 1.35);
      // fair fights: running, cover and being in a moving car make you hard to hit; enemies need a moment to
      // find their aim, and a player who was just hit gets a short breather (no instant melt from five guns)
      if (e._tgt !== tgt) { e._tgt = tgt; e.seeT = 0; }
      const mv = tgt.vehicle ? (Math.abs(tgt.vehicle.speed) > 10 ? 0.35 : 0.7) : tgt.speed > 6.5 ? 0.3 : tgt.speed > 3 ? 0.45 : 1;
      let p = e.acc * 0.7 * clamp(1.15 - td / W.range, 0.15, 1) * (tgt.crouch ? 0.7 : 1) * mv * clamp((e.seeT || 0) / 2.5, 0.25, 1) * (G.t - (tgt.lastHurt || -9) < 0.4 ? 0.3 : 1);
      const diff = { casual: 0.65, normal: 1, advanced: 1.25 }[G.settings.aiDifficulty] || 1; p *= diff;
      const pellets = W.pellets || 1; let end = null;
      for (let i = 0; i < pellets; i++) {
        if (Math.random() < p / (pellets > 1 ? 2 : 1)) { end = eye(tp, 0.8 + Math.random() * 0.8); if (tgt.vehicle) this.damageVehicle(tgt.vehicle, W.npcDmg * 0.08, e); else this.damageActor(tgt, W.npcDmg * (e.boss ? 1.4 : 1), e); }
        else { const miss = eye(tp, 0.5 + Math.random() * 1.6).add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3)); end = end || miss; puff(miss); }
      }
      e.firing = 0.25; tracer(from, end); flash(from); Audio.shot(W.snd, from.distanceTo(G.camera.position)); this.broadcastFx(e.id, from, end, e.weapon);
      G.npcs?.panic(e.pos, 30);
    }
  },
  tryArrest(t) { // one star: police can arrest you instead of shooting
    if (this.wanted !== 1 || t.downT > 0) return; t.arrestP = (t.arrestP || 0) + 1;
    if (t.arrestP >= 3) { t.arrestP = 0; const p = G.POI.police.entrance; const fine = Math.min(G.profile.money, 500); this.setWanted(0); this.clear('police');
      if (t.id === G.localId) { G.events.emit('fade', 1.4); setTimeout(() => { t.place(p.x + 3, p.z + 3); G.profile.money -= fine; G.events.emit('toast', `BUSTED! Fine paid: Rs ${fine}`); }, 600); }
      else G.net?.sendTo(t.id, { t: 'correct', x: p.x + 3, z: p.z + 3, busted: fine });
      G.missions?.active && G.missions.failNow?.('You got arrested.'); }
  },

  // ---------------- network
  snapshot() {
    const r = (v) => Math.round(v * 100) / 100;
    return {
      e: this.enemies.map(e => ({ id: e.id, f: e.faction, w: e.weapon, x: r(e.pos.x), y: r(e.pos.y), z: r(e.pos.z), yaw: r(e.yaw), sp: r(e.speed), hp: Math.round(e.hp / e.maxHp * 100), d: e.dead ? 1 : 0, a: r(e.aimK), ap: r(e.aimPitch || 0), b: e.boss ? 1 : 0, n: e.name || null, s: e.surrender ? 1 : 0 })),
      p: this.pickups.map(p => ({ id: p.id, k: p.kind, x: r(p.x), z: r(p.z), y: r(p.mesh.position.y - 0.4) })),
      wl: this.wanted,
      h: Object.values(G.actors).map(a => [a.id, Math.round(a.hp ?? 100), Math.round(a.armor || 0), a.downT > 0 ? 1 : 0, a.weapon || 'fists', r(a.aimK || 0)]),
    };
  },
  applySnapshot(d) {
    if (!d) return;
    const seen = new Set();
    for (const s of d.e) {
      seen.add(s.id); let e = this.enemies.find(x => x.id === s.id);
      if (!e) { e = new Enemy({ id: s.id, faction: s.f, weapon: s.w, x: s.x, z: s.z, boss: !!s.b, name: s.n }); e.pos.y = s.y; this.enemies.push(e); }
      e.netT = s; e.dead = !!s.d; e.surrender = !!s.s; e.aimK = s.a; e.aimPitch = s.ap; e.hpPct = s.hp;
      const k = 0.35; e.pos.x = lerp(e.pos.x, s.x, k); e.pos.y = lerp(e.pos.y, s.y, k); e.pos.z = lerp(e.pos.z, s.z, k); e.yaw += angDiff(e.yaw, s.yaw) * 0.5; e.speed = s.sp;
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) if (!seen.has(this.enemies[i].id)) { this.enemies[i].remove(); this.enemies.splice(i, 1); }
    const ps = new Set(d.p.map(p => p.id));
    for (let i = this.pickups.length - 1; i >= 0; i--) if (!ps.has(this.pickups[i].id)) { G.scene.remove(this.pickups[i].mesh); this.pickups.splice(i, 1); }
    for (const p of d.p) if (!this.pickups.find(x => x.id === p.id)) this.addPickup({ id: p.id, kind: p.k, x: p.x, z: p.z, y: p.y });
    if (d.wl !== this.wanted) { const up = d.wl > this.wanted; this.wanted = d.wl; G.events.emit('wanted', d.wl, up); Audio.siren(d.wl > 0); }
    for (const [id, hp, ar, dn, w, ak] of d.h) { const a = G.actors[id]; if (!a) continue; const wasDown = a.downT > 0; a.hp = hp; a.armor = ar; a.downT = dn ? (wasDown ? a.downT : 25) : 0; if (id !== G.localId) { a.weapon = w; a.aimK = ak; } if (id === G.localId && dn && !wasDown) G.events.emit('downed', a); }
  },
};
G.Combat = Combat;
