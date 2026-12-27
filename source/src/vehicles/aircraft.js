// Aircraft: a flyable light plane (4 seats, high wing, propeller) and ambient airliners crossing the sky.
// Plane flight model (kind 'air'): throttle on W/S, bank + turn on A/D, climb on Shift, dive on Ctrl.
// Below take-off speed it taxis like a car; it lifts off past ~26 m/s, stalls if too slow in the air,
// and lands softly if it touches down level and slow enough (otherwise it crashes and is wrecked).
import * as THREE from 'three';
import { G } from '../core/ctx.js';

const mats = {};
const M = (c, r = 0.4, m = 0.3, x) => mats[c + r + m + (x ? 'x' : '')] ||= new (x ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: c, roughness: r, metalness: m, ...(x || {}) });
const add = (par, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true; par.add(m); return m; };
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 20), sph = new THREE.SphereGeometry(1, 24, 16);

export function buildPlane(color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = M(color, 0.3, 0.4, { clearcoat: 1, clearcoatRoughness: 0.05 }), white = M('#f2f2ee', 0.3, 0.3, { clearcoat: 1, clearcoatRoughness: 0.05 }), glass = M('#1a2632', 0.05, 0.9), dark = M('#1a1a1a', 0.6, 0.3), rubber = M('#141414', 0.9, 0);
  // fuselage: tapered capsule along z, nose at +z
  const fus = add(body, sph, white, 0, 1.45, 0.4, 0.62, 0.7, 2.6);
  add(body, cyl, white, 0, 1.5, -2.6, 0.32, 3.2, 0.42, Math.PI / 2 + 0.08, 0, 0);   // tail boom
  add(body, box, paint, 0, 1.2, 0.2, 1.26, 0.08, 4.6);                               // stripe
  add(body, sph, glass, 0, 1.85, 1.25, 0.55, 0.42, 0.9);                             // windscreen
  for (const s of [-1, 1]) add(body, box, glass, s * 0.6, 1.72, 0.3, 0.02, 0.32, 1.3); // side windows
  // high wing with struts
  add(body, box, white, 0, 2.18, 0.45, 10.4, 0.12, 1.45);
  for (const s of [-1, 1]) { add(body, box, paint, s * 5.1, 2.18, 0.45, 0.25, 0.13, 1.46); const st = add(body, cyl, dark, s * 1.6, 1.62, 0.5, 0.035, 1.6, 0.035, 0, 0, s * 1.05); }
  // tail: fin + stabiliser
  add(body, box, white, 0, 2.25, -4.1, 0.1, 1.5, 1.0, 0.25, 0, 0); add(body, box, paint, 0, 2.75, -4.35, 0.11, 0.5, 0.7, 0.25, 0, 0);
  add(body, box, white, 0, 1.68, -4.15, 3.4, 0.07, 0.8);
  // engine cowl + propeller
  add(body, cyl, paint, 0, 1.45, 2.85, 0.42, 0.5, 0.42, Math.PI / 2, 0, 0);
  add(body, sph, dark, 0, 1.45, 3.15, 0.14, 0.14, 0.2);
  const prop = new THREE.Group(); prop.position.set(0, 1.45, 3.2); body.add(prop);
  add(prop, box, dark, 0, 0, 0, 0.12, 1.9, 0.03); add(prop, box, dark, 0, 0, 0, 1.9, 0.12, 0.03);
  // tricycle gear
  const wheels = [];
  for (const [x, z, r] of [[0, 2.4, 0.22], [-1.1, -0.2, 0.28], [1.1, -0.2, 0.28]]) {
    add(body, cyl, dark, x * 0.9, 0.62, z, 0.04, 0.9, 0.04, 0, 0, x ? (x > 0 ? -0.35 : 0.35) : 0);
    const w = new THREE.Group(); w.position.set(x, r, z); body.add(w); wheels.push(w);
    add(w, cyl, rubber, 0, 0, 0, r, 0.14, r, 0, 0, Math.PI / 2); add(w, cyl, M('#c8c8c8', 0.3, 0.9), 0, 0, 0, r * 0.5, 0.15, r * 0.5, 0, 0, Math.PI / 2);
  }
  const lights = [add(body, sph, M('#fffbe6', 0.1, 0), 0, 1.35, 3.05, 0.08, 0.08, 0.04)];
  for (const s of [-1, 1]) add(body, sph, M(s > 0 ? '#20ff40' : '#ff2020', 0.2, 0, { emissive: new THREE.Color(s > 0 ? '#0a5a14' : '#5a0a0a') }), s * 5.25, 2.18, 0.45, 0.07, 0.07, 0.07);
  return { g, body, wheels, lights, prop, plane: true };
}

export function buildAirliner() {
  const g = new THREE.Group();
  const white = M('#eef0f2', 0.35, 0.35), blue = M('#1d3f7a', 0.35, 0.3), grey = M('#9aa0a8', 0.35, 0.6), glass = M('#141c24', 0.1, 0.8);
  add(g, cyl, white, 0, 0, 0, 2.0, 38, 2.0, Math.PI / 2, 0, 0);
  add(g, sph, white, 0, 0, 19, 2.0, 2.0, 3.5); add(g, sph, white, 0, 0.25, -19, 1.6, 1.8, 4.5);
  add(g, box, blue, 0, -0.4, 0, 4.06, 0.5, 44);
  add(g, box, glass, 0, 0.7, 20.6, 2.2, 0.6, 1.2);
  for (const s of [-1, 1]) {
    add(g, box, white, s * 9, -0.8, 1, 17, 0.35, 5.5, 0, s * 0.45, 0);
    add(g, cyl, grey, s * 6.5, -1.9, 3.2, 1.0, 3.4, 1.0, Math.PI / 2, 0, 0);
    add(g, box, white, s * 3.6, 0.6, -18.5, 6, 0.25, 2.6, 0, s * 0.4, 0);
  }
  add(g, box, blue, 0, 4.2, -18.8, 0.35, 6.5, 4.2, 0.35, 0, 0);
  for (let i = -8; i <= 8; i++) for (const s of [-1, 1]) add(g, box, glass, s * 2.0, 0.55, i * 2, 0.04, 0.32, 0.32);
  const blink = add(g, sph, M('#ff3030', 0.2, 0, { emissive: new THREE.Color('#ff2020') }), 0, -2.05, 0, 0.18, 0.18, 0.18);
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return { g, blink };
}

// Flight model, called from Vehicle.physics for kind 'air'
export function flyPlane(v, dt) {
  const d = v.def, inp = v.input || { thr: 0, st: 0, up: false, dn: false };
  if (v.wrecked) { v.speed *= Math.max(0, 1 - dt * 2); return; }
  const gy = G.world.height(v.pos.x, v.pos.z);
  v.thrK = Math.max(0, Math.min(1, (v.thrK || 0) + (v.driver ? inp.thr : -0.6) * dt * 0.45));
  const target = v.thrK * d.max;
  v.speed += Math.sign(target - v.speed) * Math.min(Math.abs(target - v.speed), dt * (target > v.speed ? d.acc : 4));
  if (inp.hb && v.onGround) v.speed = Math.max(0, v.speed - 12 * dt);
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  v.onGround = v.pos.y <= gy + 0.05;
  if (v.onGround && v.speed < d.lift) {                         // taxi
    v.vy = 0; v.flightPitch = (v.flightPitch || 0) * 0.9; v.roll *= 0.9;
    v.yaw += -(inp.st || 0) * 0.9 * Math.min(1, v.speed / 6) * dt;
    v.pos.x += fx * v.speed * dt; v.pos.z += fz * v.speed * dt; v.pos.y = gy;
  } else {                                                      // flying
    const climb = (inp.up ? 1 : 0) - (inp.dn ? 1 : 0), stall = v.speed < d.lift * 0.85;
    v.flightPitch = (v.flightPitch || 0) + ((climb * 0.32 + (stall ? -0.25 : 0)) - (v.flightPitch || 0)) * Math.min(1, dt * 1.4);
    v.roll += ((inp.st || 0) * 0.75 - v.roll) * Math.min(1, dt * 2);
    v.yaw += -v.roll * 0.55 * dt * Math.min(1, v.speed / d.lift);
    const cp = Math.cos(v.flightPitch);
    v.vy = Math.sin(v.flightPitch) * v.speed + (stall ? -6 : 0);
    v.pos.x += fx * v.speed * cp * dt; v.pos.z += fz * v.speed * cp * dt; v.pos.y += v.vy * dt;
    v.pos.y = Math.min(v.pos.y, 900);
    if (v.pos.y > gy + 1.5) v.air = true;
    // touching down: level and slow = landing, otherwise a crash
    if (v.pos.y <= gy) { const hard = v.air && (v.vy < -7 || Math.abs(v.roll) > 0.45); v.pos.y = gy; v.vy = 0; v.air = false; if (!hard) v.roll *= 0.8;
      if (hard) { v.health = 0; v.wrecked = true; v.speed = 0; G.events.emit('toast', 'The plane crashed!', true); } else if (v.flightPitch < 0) v.flightPitch = 0; }
    // flying into a building
    const probe = v.pos.clone(); if (v.air && G.world.collide(probe, 2.5, v.pos.y)) { v.health = 0; v.wrecked = true; v.speed = 0; G.events.emit('toast', 'The plane crashed into a building!', true); }
  }
  v.pitch = -(v.flightPitch || 0);
  if (v.model.prop) v.model.prop.rotation.z += (6 + v.thrK * 60) * dt;
  for (const w of v.model.wheels) w.rotation.x += v.onGround ? v.speed * dt * 3 : 0;
}

// Ambient airliners: one crosses the sky every minute or two, high over the city, blinking at night.
export const AirTraffic = {
  list: [], t: 8,
  update(dt, focus) {
    if (!G.scene) return;
    this.t -= dt;
    if (this.t <= 0 && this.list.length < 2) {
      this.t = 50 + Math.random() * 70;
      const a = Math.random() * Math.PI * 2, R = 2600, alt = 260 + Math.random() * 120;
      const from = new THREE.Vector3(focus.x + Math.cos(a) * R, alt, focus.z + Math.sin(a) * R), to = new THREE.Vector3(focus.x - Math.cos(a + 0.4) * R, alt, focus.z - Math.sin(a + 0.4) * R);
      const p = buildAirliner(); G.scene.add(p.g); p.from = from; p.to = to; p.k = 0; p.len = from.distanceTo(to); this.list.push(p);
    }
    for (const p of [...this.list]) {
      p.k += dt * 70 / p.len; const pos = p.from.clone().lerp(p.to, p.k); p.g.position.copy(pos);
      p.g.rotation.set(0, Math.atan2(p.to.x - p.from.x, p.to.z - p.from.z), 0); p.blink.visible = (G.t % 1.2) < 0.15;
      if (p.k >= 1) { G.scene.remove(p.g); this.list.splice(this.list.indexOf(p), 1); }
    }
  },
};
