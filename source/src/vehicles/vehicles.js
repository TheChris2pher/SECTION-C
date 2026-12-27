// Vehicle framework: data-driven types, arcade physics with suspension feel,
// seats/passengers, damage states, headlights, traffic AI on the road graph.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { Audio } from '../core/audio.js';
import { clamp, lerp, angDiff, rng } from '../core/util.js';
import { LINES } from '../world/world.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { carModel } from '../world/models.js';
import { buildBike } from './bikes.js';
import { buildPlane, flyPlane } from './aircraft.js';
import { buildSpeedboat, sailBoat } from './boats.js';

export const VTYPES = {
  sedan:   { name: 'Suzuki-style Sedan', price: 0, len: 4.4, wid: 1.8, hgt: 1.4, max: 38, acc: 9, brake: 18, turn: 1.9, grip: 6, mass: 1, seats: 4, color: '#c8c8c8', camD: 7, camH: 2.0, kind: 'car', engine: 1 },
  suv:     { name: 'Mountain SUV', price: 3500, len: 4.8, wid: 2.0, hgt: 1.8, max: 34, acc: 8, brake: 16, turn: 1.6, grip: 7, mass: 1.4, seats: 4, color: '#2a3a2a', camD: 8, camH: 2.4, kind: 'car', engine: 1 },
  sports:  { name: 'Valley GT', price: 9000, len: 4.3, wid: 1.9, hgt: 1.2, max: 58, acc: 15, brake: 22, turn: 2.2, grip: 8, mass: 0.9, seats: 2, color: '#c82a2a', camD: 6.5, camH: 1.8, kind: 'car', engine: 1 },
  scooter: { name: 'Scooter', price: 900, len: 1.8, wid: 0.7, hgt: 1.1, max: 27, acc: 9, brake: 16, turn: 2.8, grip: 6, mass: 0.3, seats: 2, color: '#e8e0c8', camD: 4.8, camH: 1.7, kind: 'bike', engine: 2 },
  bike:    { name: 'Commuter 150', style: 'commuter', price: 1500, len: 2.1, wid: 0.7, hgt: 1.1, max: 44, acc: 13, brake: 20, turn: 2.6, grip: 7, mass: 0.4, seats: 2, color: '#1a1a1a', camD: 5, camH: 1.8, kind: 'bike', engine: 2 },
  classic: { name: 'Classic 350 Cruiser', style: 'classic', price: 3800, len: 2.2, wid: 0.8, hgt: 1.1, max: 40, acc: 11, brake: 18, turn: 2.3, grip: 7, mass: 0.5, seats: 2, color: '#5a1418', camD: 5.2, camH: 1.8, kind: 'bike', engine: 2 },
  naked:   { name: 'Naked Street 390', style: 'naked', price: 5200, len: 2.05, wid: 0.75, hgt: 1.1, max: 52, acc: 16, brake: 22, turn: 2.7, grip: 8, mass: 0.4, seats: 2, color: '#e86a10', camD: 5, camH: 1.8, kind: 'bike', engine: 2 },
  sportbike: { name: 'Racer RR 400', style: 'sport', price: 7800, len: 2.1, wid: 0.72, hgt: 1.15, max: 62, acc: 18, brake: 24, turn: 2.5, grip: 8, mass: 0.42, seats: 2, color: '#2a8a2a', camD: 5.2, camH: 1.8, kind: 'bike', engine: 2 },
  adventure: { name: 'Tourer ADV 1250', style: 'adventure', price: 9500, len: 2.3, wid: 0.95, hgt: 1.4, max: 54, acc: 14, brake: 20, turn: 2.2, grip: 8, mass: 0.6, seats: 2, color: '#e8e8e2', camD: 5.6, camH: 2.0, kind: 'bike', engine: 2 },
  van:     { name: 'Delivery Van', price: 2500, len: 5.0, wid: 2.0, hgt: 2.2, max: 30, acc: 6, brake: 13, turn: 1.4, grip: 5, mass: 1.7, seats: 4, color: '#e8e8e0', camD: 9, camH: 2.8, kind: 'car', engine: 1 },
  truck:   { name: 'Tata-style Truck', price: 6000, len: 7.5, wid: 2.4, hgt: 3.0, max: 24, acc: 4.5, brake: 10, turn: 1.1, grip: 4, mass: 3, seats: 2, color: '#d88a2a', camD: 12, camH: 3.6, kind: 'truck', engine: 1 },
  bus:     { name: 'Sajha-style City Bus', price: 8000, len: 10, wid: 2.5, hgt: 3.0, max: 22, acc: 4, brake: 9, turn: 1.0, grip: 4, mass: 3.5, seats: 4, color: '#2a7a3a', camD: 14, camH: 4, kind: 'truck', engine: 1 },
  plane:   { name: 'Light Plane', price: -1, len: 8.0, wid: 10.4, hgt: 2.8, max: 62, lift: 26, acc: 6, brake: 8, turn: 1.0, grip: 5, mass: 1.2, seats: 4, color: '#1d4f8a', camD: 16, camH: 5, kind: 'air', engine: 1 },
  speedboat: { name: 'Lake Speedboat', price: -1, len: 6.2, wid: 2.3, hgt: 1.4, max: 34, acc: 9, brake: 7, turn: 1.3, grip: 5, mass: 0.8, seats: 4, color: '#c82a2a', camD: 10, camH: 3.4, kind: 'boat', engine: 1 },
  police:  { name: 'Police Jeep', price: -1, len: 4.6, wid: 1.9, hgt: 1.8, max: 42, acc: 10, brake: 18, turn: 1.8, grip: 7, mass: 1.3, seats: 4, color: '#1a3a8a', camD: 8, camH: 2.4, kind: 'car', engine: 1, siren: true },
};

const mats = {}; const M = (c, r = 0.4, m = 0.3) => mats[c + r + m] ||= new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
// car paint: metallic base with a glossy clear coat (reflects the HDRI sky)
const PAINT = (c) => mats['paint' + c] ||= new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.38, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.08 });
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 18);
const rbox = new RoundedBoxGeometry(1, 1, 1, 3, 0.18), rboxSoft = new RoundedBoxGeometry(1, 1, 1, 4, 0.32);
const tire = new THREE.TorusGeometry(0.72, 0.28, 10, 22);

function buildModel(def, color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = PAINT(color), glass = M('#10161c', 0.03, 0.95), dark = M('#151515', 0.85, 0.05), chrome = M('#d8d8d8', 0.12, 1), rubber = M('#1b1b1b', 0.9, 0);
  const add = (geo, mat, x, y, z, sx, sy, sz, par = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; par.add(m); return m; };
  const L = def.len, W = def.wid, H = def.hgt, wheels = [];
  let lights = [];
  if (def.kind === 'bike') {
    add(box, paint, 0, 0.75, 0, 0.35, 0.35, 1.2); add(box, dark, 0, 0.95, -0.25, 0.3, 0.12, 0.7); add(box, chrome, 0, 1.05, 0.65, 0.7, 0.05, 0.05);
    for (const z of [-0.75, 0.75]) { const w = add(cyl, dark, 0, 0.33, z, 0.33, 0.12, 0.33); w.rotation.z = Math.PI / 2; wheels.push(w); }
    lights.push(add(box, M('#ffffee', 0.2, 0), 0, 0.95, 0.9, 0.15, 0.12, 0.05));
  } else {
    const cab = def.kind === 'truck' ? 0.3 : 0.55;
    add(rbox, paint, 0, 0.35 + H * 0.22, 0, W, H * 0.42, L);
    add(rbox, paint, 0, 0.35 + H * 0.36, L * 0.3, W * 0.98, H * 0.12, L * 0.36); // bonnet curve
    if (def.kind === 'truck') {
      add(box, paint, 0, H * 0.62, L * 0.36, W * 0.98, H * 0.6, L * 0.24); add(box, glass, 0, H * 0.72, L * 0.48 + 0.01, W * 0.85, H * 0.3, 0.02);
      if (def === VTYPES.bus) { add(box, paint, 0, H * 0.6, 0, W, H * 0.75, L * 0.98); for (const s of [-1, 1]) add(box, glass, s * W / 2, H * 0.72, 0, 0.02, H * 0.28, L * 0.85); add(box, glass, 0, H * 0.72, L * 0.49, W * 0.9, H * 0.3, 0.02); }
      else add(box, M('#6a5a3a', 0.9, 0), 0, H * 0.58, -L * 0.12, W * 1.02, H * 0.55, L * 0.72);
    } else {
      add(rboxSoft, glass, 0, 0.35 + H * 0.6, -L * 0.04, W * 0.86, H * 0.4, L * cab);
      add(rbox, paint, 0, 0.35 + H * 0.8, -L * 0.04, W * 0.88, 0.07, L * cab * 0.9);
      for (const sx of [-1, 1]) add(box, dark, sx * W * 0.5, 0.35 + H * 0.45, -L * 0.04, 0.03, 0.04, L * 0.7); // door lines / trim
      for (const sx of [-1, 1]) add(box, paint, sx * W * 0.52, 0.35 + H * 0.58, L * 0.15, 0.12, 0.08, 0.14); // mirrors
    }
    for (const s of [-1, 1]) for (const z of [-L * 0.32, L * 0.32]) {
      const w = new THREE.Group(); w.position.set(s * W * 0.47, 0.36, z); body.add(w); wheels.push(w);
      const t = new THREE.Mesh(tire, rubber); t.scale.set(0.36, 0.36, 0.42); t.rotation.y = Math.PI / 2; t.castShadow = true; w.add(t);
      const rim = new THREE.Mesh(cyl, chrome); rim.scale.set(0.22, 0.2, 0.22); rim.rotation.z = Math.PI / 2; w.add(rim);
      for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(box, chrome); sp.scale.set(0.05, 0.38, 0.05); sp.rotation.x = k / 5 * Math.PI * 2; sp.position.x = s * 0.06; w.add(sp); }
    }
    for (const s of [-1, 1]) { lights.push(add(rbox, M('#ffffee', 0.1, 0.3), s * W * 0.32, 0.62, L / 2 - 0.02, 0.38, 0.16, 0.08)); add(rbox, M('#a01010', 0.2, 0.2), s * W * 0.36, 0.62, -L / 2 + 0.02, 0.32, 0.13, 0.08); }
    add(box, dark, 0, 0.5, L / 2 + 0.02, W * 0.4, 0.14, 0.03); // grille
    add(box, M('#f0f0e8', 0.4, 0), 0, 0.34, -L / 2 - 0.06, 0.5, 0.12, 0.01); // number plate
    add(box, M('#f0f0e8', 0.4, 0), 0, 0.34, L / 2 + 0.06, 0.5, 0.12, 0.01);
    add(box, dark, 0, 0.3, L / 2 + 0.05, W * 0.95, 0.18, 0.1); add(box, dark, 0, 0.3, -L / 2 - 0.05, W * 0.95, 0.18, 0.1);
    if (def.siren) { add(box, M('#ff2020', 0.3, 0), -0.3, H + 0.38, 0, 0.5, 0.12, 0.25); add(box, M('#2040ff', 0.3, 0), 0.3, H + 0.38, 0, 0.5, 0.12, 0.25); }
  }
  return { g, body, wheels, lights };
}

let VID = 0;
export class Vehicle {
  constructor(type, x, z, yaw = 0, opts = {}) {
    this.id = opts.id || ('v' + (VID++)); this.type = type; this.def = VTYPES[type];
    this.color = opts.color || this.def.color;
    const m = (this.def.kind === 'boat' ? buildSpeedboat(this.color) : null) || (this.def.kind === 'air' ? buildPlane(this.color) : null) || (this.def.style ? buildBike(this.def.style, this.color) : null) || carModel(type, this.def, this.color) || buildModel(this.def, this.color); this.model = m; G.scene.add(m.g);
    this.pos = new THREE.Vector3(x, G.world.height(x, z), z); this.yaw = yaw; this.speed = 0; this.steer = 0; this.pitch = 0; this.roll = 0;
    this.seats = new Array(this.def.seats).fill(null); this.health = 100; this.owner = opts.owner || null; this.tag = opts.tag || null;
    this.lightsOn = false; this.headlight = null; this.netT = null; this.persist = opts.persist ?? true;
    this.sync();
  }
  get driver() { return this.seats[0]; }
  freeSeat(pref = 0) { if (this.seats[pref] == null) return pref; return this.seats.findIndex(s => s == null); }
  seatPos(i) {
    const d = this.def, side = d.kind === 'boat' ? (i % 2 === 0 ? 0.45 : -0.5) : d.kind === 'air' ? (i % 2 === 0 ? -0.26 : 0.26) : d.kind === 'bike' ? 0 : (i % 2 === 0 ? -1 : 1) * (d.kind === 'truck' ? 0.42 * d.wid : Math.min(0.37, 0.2 * d.wid)), back = d.kind === 'boat' ? (i < 2 ? -0.9 : -2.0) : d.kind === 'air' ? (i < 2 ? 0.75 : -0.25) : d.kind === 'bike' ? (i ? -0.55 : -0.05) : (i < 2 ? 0.1 : -0.75) * (d.kind === 'truck' ? 0 : 1) * Math.min(1, d.len / 4.4) + (d.kind === 'truck' ? d.len * 0.36 : 0);
    const lx = side, lz = back, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return new THREE.Vector3(this.pos.x + lx * c + lz * s, this.pos.y + (d.kind === 'bike' ? 0.45 : d.kind === 'truck' ? 1.1 : d.kind === 'air' ? 1.0 : d.kind === 'boat' ? 0.75 : d.kind === 'car' ? -0.12 : 0.15), this.pos.z - lx * s + lz * c);
  }
  drive(dt, inp) {
    // throttle/brake from keyboard axis, touch stick or gamepad triggers
    const ax = inp.axis(), p = inp.pad; let thr = ax.y, st = -ax.x;
    if (p) { if (p.rt > 0.05 || p.lt > 0.05) thr = p.rt - p.lt; }
    const hb = inp.key('handbrake');
    if (inp.pressed('horn')) Audio.horn();
    this.input = { thr, st, hb, up: inp.key('run') || (p && p.b?.[4]), dn: inp.key('crouch') || (p && p.b?.[5]) };
  }
  physics(dt) {
    const d = this.def, inp = this.input || { thr: 0, st: 0, hb: false };
    if (d.kind === 'boat') { sailBoat(this, dt); if (this.driver === G.localId) Audio.setEngine(true, Math.abs(this.speed) / d.max, 1); return; }
    if (d.kind === 'air') { flyPlane(this, dt); if (this.driver === G.localId) Audio.setEngine(true, (this.thrK || 0) * 0.8 + 0.2, 1); return; }
    if (this.wrecked) { this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 10 * dt); this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt; return this.settle(dt); }
    if (!this.driver && !this.ai) { // nobody driving: brake to a stop (no ghost-riding bikes)
      inp.thr = 0; inp.st = 0; this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 14 * dt);
      if (d.kind === 'bike' && Math.abs(this.speed) < 0.5) { this.roll = lerp(this.roll, 0.16, dt * 3); this.input = null; return this.settle(dt); } // on its side-stand
    }
    const dmg = this.health < 25 ? 0.5 : 1;
    const bonus = (this.driver && G.actors[this.driver]?.id === 'niraj' && (G.profile?.chars.niraj.level || 1) >= 3) ? 1.1 : 1;
    const max = d.max * dmg * bonus;
    if (inp.thr > 0) this.speed += (this.speed < 0 ? d.brake : d.acc) * inp.thr * dt;
    else if (inp.thr < 0) this.speed += (this.speed > 0 ? -d.brake : -d.acc * 0.6) * -inp.thr * dt * (this.speed > 0 ? 1 : 1);
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 3 * dt);
    if (inp.hb) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), d.brake * 1.2 * dt);
    this.speed = clamp(this.speed, -max * 0.3, max);
    this.steer = lerp(this.steer, inp.st, Math.min(1, dt * 5));
    const sf = clamp(Math.abs(this.speed) / 8, 0, 1) * (1 - clamp(Math.abs(this.speed) / (max * 1.6), 0, 0.5));
    this.yaw += this.steer * d.turn * sf * Math.sign(this.speed) * dt * (inp.hb ? 1.6 : 1);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const nx = this.pos.x + fx * this.speed * dt, nz = this.pos.z + fz * this.speed * dt;
    // collisions: sample front & back circles
    const probe = new THREE.Vector3(nx, 0, nz), r = d.wid * 0.55, half = Math.max(0, d.len / 2 - r);
    let hit = false;
    for (const s of [half, 0, -half]) {
      const c = new THREE.Vector3(nx + fx * s, 0, nz + fz * s), o = c.clone();
      if (G.world.collide(c, r, this.pos.y + 0.3)) { hit = true; probe.x += c.x - o.x; probe.z += c.z - o.z; }
    }
    // vehicle-vehicle
    for (const v of G.allVehicles()) { if (v === this) continue; const dx = probe.x - v.pos.x, dz = probe.z - v.pos.z, dd = Math.hypot(dx, dz), m = (d.len + v.def.len) * 0.32; if (dd < m && dd > 0.01) { probe.x += dx / dd * (m - dd) * 0.5; probe.z += dz / dd * (m - dd) * 0.5; hit = true; if (v.traffic) v.bump = 2; } }
    if (hit) {
      const imp = Math.abs(this.speed); if (imp > 12) { this.health = Math.max(5, this.health - (imp - 8) * 0.35); /* crashes dent the car but never blow it up */ Audio.beep(80, 0.2, 'square', 0.12); if (this.driver === G.localId) G.camShake?.(imp / 40); }
      this.speed *= -0.25;
    }
    this.pos.x = probe.x; this.pos.z = probe.z;
    // wedged against a wall with the throttle down: after a moment, slide out to the nearest clear spot
    if (this.driver && Math.abs(inp.thr) > 0.3 && Math.abs(this.speed) < 1.5 && hit) this.stuckT = (this.stuckT || 0) + dt; else this.stuckT = Math.max(0, (this.stuckT || 0) - dt * 2);
    if (this.stuckT > 1.4) { this.stuckT = 0; const f = G.world.freeSpot(this.pos.x - fx * 1.5, this.pos.z - fz * 1.5, d.wid * 0.7); this.pos.x = f.x; this.pos.z = f.z; this.speed = 0; }
    const gy = G.world.height(this.pos.x, this.pos.z), gf = G.world.height(this.pos.x + fx * 2, this.pos.z + fz * 2), gb = G.world.height(this.pos.x - fx * 2, this.pos.z - fz * 2);
    this.pos.y = lerp(this.pos.y, gy, Math.min(1, dt * 12));
    this.pitch = lerp(this.pitch, Math.atan2(gb - gf, 4), dt * 6);
    // suspension feel: body pitch on accel, roll on cornering
    this.bodyPitch = lerp(this.bodyPitch || 0, -inp.thr * 0.03 * (d.kind === 'bike' ? 0 : 1), dt * 4);
    this.roll = lerp(this.roll, (d.kind === 'bike' ? -1.2 : 0.6) * this.steer * sf * Math.min(1, Math.abs(this.speed) / 20) * (d.kind === 'bike' ? 0.5 : 0.08), dt * 5);
    if (this.driver === G.localId) Audio.setEngine(true, Math.abs(this.speed) / max, d.engine);
  }
  settle(dt) { const gy = G.world.height(this.pos.x, this.pos.z); this.pos.y = lerp(this.pos.y, gy, Math.min(1, dt * 12)); }
  sync() {
    const g = this.model.g; g.position.copy(this.pos); g.rotation.set(0, this.yaw, 0);
    this.model.body.rotation.set(this.pitch + (this.bodyPitch || 0), 0, this.roll);
    for (const w of this.model.wheels) w.rotation.x += this.speed * 0.05;
    const dmg = this.health < 50; if (dmg !== this._dmg) { this._dmg = dmg; if (this.model.glb) { for (const p of this.model.paint) p.material.color.set(dmg ? '#5a5a55' : this.color); } else this.model.body.children[0].material = M(dmg ? '#5a5a55' : this.color, dmg ? 0.9 : 0.35, dmg ? 0.1 : 0.5); }
  }
  setLights(on) { if (on === this.lightsOn) return; if (this.model.glb) { for (const l of this.model.lights) { l.material.emissive = new THREE.Color(on ? '#fff2c0' : '#000000'); l.material.emissiveIntensity = on ? 2 : 0; } } else for (const l of this.model.lights) l.material = M(on ? '#ffffcc' : '#e8e8d8', 0.2, 0); this.lightsOn = on; }
  remove() { G.scene.remove(this.model.g); }
}

// -------------------------------------------------------------------------
// Traffic: kinematic cars that follow lanes on the road graph.
// Traffic: cars follow the road graph on the left lane, curve smoothly through junctions, keep distance,
// and stop at red / yellow lights at city crossroads (signals: 10 s green, 2 s yellow per direction).
const SIG_CYCLE = 24;
export class Traffic {
  constructor(n) {
    this.cars = []; this.r = rng(77);
    const types = ['sedan', 'sedan', 'sedan', 'suv', 'bike', 'classic', 'naked', 'sportbike', 'adventure', 'bike', 'van', 'truck', 'bus', 'sedan'];
    const colors = ['#c8c8c8', '#2a2a2a', '#e8e8e8', '#8a1a1a', '#1a3a6a', '#d8b02a', '#3a5a3a', '#6a6a7a', '#e86a2a'];
    for (let i = 0; i < n; i++) {
      const v = new Vehicle(this.r.pick(types), 0, 0, 0, { color: this.r.pick(colors), persist: false });
      v.traffic = true; v.ai = true; this.respawn(v); this.cars.push(v);
    }
    this.lightSets = []; this.lightT = 0;
  }
  nodes() { return G.world.nodes; }
  isJunction(i) { const n = this.nodes()[i]; return n && !n.mountain && n.n.length >= 3 && Math.abs(n.x) < 790 && Math.abs(n.z) < 790; }
  // signal state for traffic moving along axis 'ew' or 'ns' into junction i
  signal(i, axis) { const t = (G.t + (i * 7.3) % SIG_CYCLE) % SIG_CYCLE; const ns = t < 10 ? 'g' : t < 12 ? 'y' : 'r', ew = t < 12 ? 'r' : t < 22 ? 'g' : 'y'; return axis === 'ns' ? ns : ew; }
  pickNext(from, to) { const N = this.nodes(); const o = N[to].n.filter(n => n !== from && !N[n].mountain); return o.length ? this.r.pick(o) : from; }
  respawn(v, near = null) {
    const N = this.nodes(); let a, tries = 0;
    do { a = this.r.int(0, N.length - 1); tries++; } while ((N[a].mountain || (near && Math.hypot(N[a].x - near.x, N[a].z - near.z) > 350) || (near && Math.hypot(N[a].x - near.x, N[a].z - near.z) < 80)) && tries < 60);
    v.from = a; v.to = this.r.pick(N[a].n); v.t = this.r() * 0.8; v.speed = 0; v.turn = null; v.next = this.pickNext(v.from, v.to); this.place(v, 0);
  }
  laneOf(a, b) { const N = this.nodes(), A = N[a], B = N[b]; const dx = B.x - A.x, dz = B.z - A.z, len = Math.hypot(dx, dz) || 1; return { A, B, ux: dx / len, uz: dz / len, len, lane: 3.2 + (Math.abs(A.x) === 780 || Math.abs(A.z) === 780 ? 1 : 0) }; }
  lanePoint(a, b, t) { const L = this.laneOf(a, b); return new THREE.Vector3(L.A.x + (L.B.x - L.A.x) * t + L.uz * L.lane, 0, L.A.z + (L.B.z - L.A.z) * t - L.ux * L.lane); } // Nepal drives on the left
  place(v, dt) {
    if (v.turn) { const T = v.turn, k = T.k, q = 1 - k;
      const x = q * q * T.p0.x + 2 * q * k * T.p1.x + k * k * T.p2.x, z = q * q * T.p0.z + 2 * q * k * T.p1.z + k * k * T.p2.z;
      const dx = 2 * q * (T.p1.x - T.p0.x) + 2 * k * (T.p2.x - T.p1.x), dz = 2 * q * (T.p1.z - T.p0.z) + 2 * k * (T.p2.z - T.p1.z);
      v.pos.set(x, G.world.height(x, z), z); if (dx || dz) v.yaw = Math.atan2(dx, dz); return; }
    const L = this.laneOf(v.from, v.to), p = this.lanePoint(v.from, v.to, v.t);
    v.pos.set(p.x, G.world.height(p.x, p.z), p.z); v.yaw = Math.atan2(L.ux, L.uz); v.len = L.len;
  }
  startTurn(v) {
    const N = this.nodes(), R = 7, Lin = this.laneOf(v.from, v.to), Lout = this.laneOf(v.to, v.next);
    const p0 = v.pos.clone(), p2 = this.lanePoint(v.to, v.next, Math.min(0.5, R / Lout.len)), node = N[v.to];
    const endIn = this.lanePoint(v.from, v.to, 1), startOut = this.lanePoint(v.to, v.next, 0);
    const straight = Lin.ux * Lout.ux + Lin.uz * Lout.uz > 0.9;
    const p1 = straight ? p0.clone().lerp(p2, 0.5) : endIn.clone().add(startOut).sub(new THREE.Vector3(node.x, 0, node.z));
    v.turn = { p0, p1, p2, k: 0, L: p0.distanceTo(p1) + p1.distanceTo(p2), straight };
    v.from = v.to; v.to = v.next; v.t = Math.min(0.5, R / Lout.len); v.next = this.pickNext(v.from, v.to);
  }
  update(dt, focus) {
    for (const v of this.cars) {
      if (G.isHost) {
        let target = v.def.max * 0.42;
        if (v.bump > 0) { v.bump -= dt; target = 0; if (!v.honked && focus.distanceTo(v.pos) < 40) { v.honked = true; Audio.horn(); G.npcs?.panic?.(v.pos, 6); } } else v.honked = false;
        // brake for anything ahead (players, NPC actors, other cars)
        const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
        const ahead = (px, pz, r) => { const dx = px - v.pos.x, dz = pz - v.pos.z, f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); return f > 0 && f < r && s < 2.6; };
        for (const a of Object.values(G.actors)) if (ahead(a.pos.x, a.pos.z, 12)) target = 0;
        for (const o of G.allVehicles()) if (o !== v && ahead(o.pos.x, o.pos.z, v.def.len + 7)) target = Math.min(target, 2);
        for (const p of G.npcs?.peds || []) if (p.down <= 0 && ahead(p.pos.x, p.pos.z, 7)) { target = 0; break; }
        if (v.turn) { if (!v.turn.straight) target = Math.min(target, 7); }
        else {
          const L = this.laneOf(v.from, v.to), rem = (1 - v.t) * L.len;
          // traffic light at the junction ahead: stop at the line on red, and on yellow unless already too close
          if (this.isJunction(v.to) && rem > 6.5 && rem < 18) { const st = this.signal(v.to, Math.abs(L.ux) > Math.abs(L.uz) ? 'ew' : 'ns'); if (st === 'r' || (st === 'y' && rem > 10)) target = Math.min(target, Math.max(0, (rem - 8) * 0.8)); }
          else if (rem < 16 && this.laneOf(v.to, v.next) && !(L.ux * this.laneOf(v.to, v.next).ux + L.uz * this.laneOf(v.to, v.next).uz > 0.9)) target = Math.min(target, 8);  // slow for the corner
        }
        v.speed = lerp(v.speed, target, Math.min(1, dt * (target < v.speed ? 3 : 0.8)));
        if (v.turn) { v.turn.k += v.speed * dt / Math.max(1, v.turn.L); if (v.turn.k >= 1) v.turn = null; }
        else { v.t += v.speed * dt / (v.len || 100); if ((1 - v.t) * (v.len || 100) <= 7) this.startTurn(v); }
        this.place(v, dt);
        if (Math.hypot(v.pos.x - focus.x, v.pos.z - focus.z) > 450) this.respawn(v, focus);
      }
      v.sync();
    }
    this.updateLights(dt, focus);
  }
  // signal poles at the junctions nearest the player (a small pool moved around as you travel)
  updateLights(dt, focus) {
    if (!G.scene) return;
    if (!this.lightSets.length) for (let i = 0; i < 6; i++) this.lightSets.push(this.makeLights());
    this.lightT -= dt;
    if (this.lightT <= 0) { this.lightT = 1.5;
      const N = this.nodes(), js = []; N.forEach((n, i) => { if (this.isJunction(i)) js.push([i, Math.hypot(n.x - focus.x, n.z - focus.z)]); }); js.sort((a, b) => a[1] - b[1]);
      this.lightSets.forEach((L, k) => { const j = js[k]; if (!j || j[1] > 260) { L.g.visible = false; L.node = -1; return; } L.node = j[0]; L.g.visible = true; L.g.position.set(N[j[0]].x, G.world.height(N[j[0]].x, N[j[0]].z), N[j[0]].z); }); }
    for (const L of this.lightSets) if (L.node >= 0) for (const ax of ['ns', 'ew']) { const st = this.signal(L.node, ax); for (const c of ['r', 'y', 'g']) L.m[ax + c].emissiveIntensity = st === c ? 2.2 : 0.04; }
  }
  makeLights() {
    const g = new THREE.Group(), pole = new THREE.MeshStandardMaterial({ color: '#2a2c2e', roughness: 0.6, metalness: 0.6 }), m = {};
    const col = { r: '#ff2a1a', y: '#ffb020', g: '#30ff60' };
    for (const ax of ['ns', 'ew']) for (const c of ['r', 'y', 'g']) m[ax + c] = new THREE.MeshStandardMaterial({ color: '#111', emissive: new THREE.Color(col[c]), emissiveIntensity: 0.05, roughness: 0.3 });
    const head = (ax, yaw, x, z) => { const h = new THREE.Group(); h.position.set(x, 4.2, z); h.rotation.y = yaw; g.add(h);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.26), pole); h.add(b);
      ['r', 'y', 'g'].forEach((c, i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), m[ax + c]); l.position.set(0, 0.3 - i * 0.3, 0.14); h.add(l); const v = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.14), pole); v.position.set(0, 0.42 - i * 0.3, 0.2); h.add(v); }); };
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = sx * 6.6, z = sz * 6.6; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8), pole); p.position.set(x, 2.3, z); p.castShadow = true; g.add(p);
      head('ns', sz > 0 ? 0 : Math.PI, x, z + sz * 0.2); head('ew', sx > 0 ? Math.PI / 2 : -Math.PI / 2, x + sx * 0.2, z);
    }
    g.visible = false; G.scene.add(g); return { g, m, node: -1 };
  }
}
