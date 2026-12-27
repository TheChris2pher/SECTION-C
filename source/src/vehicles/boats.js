// Boats on Tal Nagar Lake: a drivable speedboat and a big cargo ship (mission target with a walkable deck).
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { inLake } from '../world/outer.js';

const mats = {};
const M = (c, r = 0.4, m = 0.2, x) => mats[c + r + m + (x ? 'x' : '')] ||= new (x ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: c, roughness: r, metalness: m, ...(x || {}) });
const add = (par, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true; par.add(m); return m; };
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 16);

// V-hull from cross sections along z (bow at +z)
function hull(L, W, H, deadrise, bowSharp, mat) {
  const S = 14, R = 9, pos = [], idx = [];
  for (let i = 0; i <= S; i++) { const t = i / S, z = -L / 2 + t * L, taper = t > 0.6 ? Math.pow(1 - (t - 0.6) / 0.4, bowSharp) : 1, w = W / 2 * Math.max(0.02, taper), keel = -H * (0.6 + 0.4 * Math.sin(t * Math.PI * 0.9)) * (t > 0.85 ? 1 - (t - 0.85) * 3 : 1);
    for (let j = 0; j <= R; j++) { const u = j / R, a = (u - 0.5) * 2; const x = a * w, y = Math.abs(a) < 1 ? keel * (1 - Math.pow(Math.abs(a), 1 + deadrise)) : 0; pos.push(x, y + (t > 0.85 ? (t - 0.85) * H * 1.2 : 0), z); } }
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.material.side = THREE.DoubleSide; m.castShadow = true; return m;
}

export function buildSpeedboat(color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = M(color, 0.25, 0.3, { clearcoat: 1, clearcoatRoughness: 0.05 }), white = M('#f4f4f0', 0.3, 0.1), dark = M('#1a1a1a', 0.5, 0.4), glass = M('#24323e', 0.05, 0.3, { transparent: true, opacity: 0.55 });
  const h = hull(6.2, 2.3, 0.75, 0.6, 1.6, paint); h.position.y = 0.55; body.add(h);
  add(body, box, white, 0, 0.62, -0.3, 2.1, 0.12, 4.6);                   // deck
  for (const s of [-1, 1]) add(body, box, paint, s * 1.1, 0.75, -0.4, 0.1, 0.28, 4.8); // gunwales
  add(body, box, glass, 0, 1.25, 0.55, 1.6, 0.55, 0.05, -0.5, 0, 0);       // windscreen
  add(body, box, dark, 0.45, 0.95, 0.2, 0.6, 0.5, 0.5); add(body, cyl, dark, 0.45, 1.3, 0.1, 0.18, 0.04, 0.18, 1.1, 0, 0); // console + wheel
  for (const x of [-0.5, 0.45]) add(body, box, M('#c8c2b0', 0.8, 0), x, 0.9, -0.9, 0.6, 0.3, 0.6);    // seats
  add(body, box, M('#c8c2b0', 0.8, 0), 0, 0.9, -2.0, 1.8, 0.3, 0.7);
  const eng = add(body, box, dark, 0, 0.9, -3.3, 0.5, 0.7, 0.45); add(body, box, white, 0, 1.3, -3.3, 0.52, 0.12, 0.5);
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(3, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.08, -8); g.add(wake);
  return { g, body, wheels: [], lights: [add(body, box, M('#fffbe6', 0.1, 0), 0, 0.85, 2.8, 0.3, 0.12, 0.05)], wake, boat: true };
}

export function buildShip() {
  const g = new THREE.Group();
  const hullM = M('#2a3a4a', 0.6, 0.3), red = M('#7a1a14', 0.7, 0.1), white = M('#e8e8e2', 0.5, 0.1), deck = M('#6a5a48', 0.85, 0), dark = M('#1c1c1e', 0.6, 0.5);
  const h = hull(34, 9, 3.2, 1.4, 1.2, hullM); h.position.y = 2.6; g.add(h);
  add(g, box, hullM, 0, 1.9, -0.5, 8.5, 2.1, 29);                          // hull sides
  add(g, box, red, 0, 0.45, -0.5, 8.55, 0.9, 29.1);                         // waterline band
  add(g, box, deck, 0, 2.95, 0, 8.4, 0.3, 30);                             // main deck (walkable at y≈3.1)
  for (const s of [-1, 1]) add(g, box, white, s * 4.25, 3.45, 0, 0.12, 0.8, 30); // rails
  add(g, box, white, 0, 6, -11, 7, 6, 6); add(g, box, white, 0, 9.5, -11.5, 6, 1.6, 4.5); add(g, box, M('#1a2632', 0.05, 0.8), 0, 9.6, -9.2, 5.6, 0.9, 0.1); // bridge
  add(g, cyl, red, 0, 11.5, -13, 0.7, 3, 0.7);                              // funnel
  const cols = ['#a83a2a', '#2a5a8a', '#3a7a3a', '#c88a2a', '#5a5a62'];
  for (let i = 0; i < 6; i++) for (let k = 0; k < (i % 3 ? 2 : 1); k++) add(g, box, M(cols[(i + k) % cols.length], 0.7, 0.3), (k ? 1.4 : -1.4) * (i % 3 ? 1 : 0), 4.3 + k * 0, 2 + i * 2.6 - 4, 2.4, 2.4, 2.4);
  const mast = add(g, cyl, dark, 0, 7, 9, 0.15, 8, 0.15); add(g, box, dark, 0, 9.5, 9, 4, 0.12, 0.12);
  g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  return { g, deckY: 3.1, halfL: 14.5, halfW: 3.9 };
}

// speedboat physics: planes over the water, carves turns, cannot leave the lake
export function sailBoat(v, dt) {
  const d = v.def, inp = v.input || { thr: 0, st: 0 };
  const max = d.max * (v.health < 25 ? 0.5 : 1);
  if (!v.driver && !v.ai) inp.thr = 0;
  if (inp.thr > 0) v.speed += d.acc * inp.thr * dt; else if (inp.thr < 0) v.speed += (v.speed > 0 ? -d.brake : -d.acc * 0.5) * -inp.thr * dt; else v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), 2.2 * dt);
  v.speed = Math.max(-max * 0.25, Math.min(max, v.speed));
  v.steer += ((inp.st || 0) - v.steer) * Math.min(1, dt * 3);
  v.yaw += v.steer * d.turn * Math.min(1, Math.abs(v.speed) / 6) * Math.sign(v.speed || 1) * dt;
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), nx = v.pos.x + fx * v.speed * dt, nz = v.pos.z + fz * v.speed * dt;
  if (inLake(nx + fx * d.len * 0.5, nz + fz * d.len * 0.5)) { v.pos.x = nx; v.pos.z = nz; } else { v.speed *= -0.3; }
  const k = Math.min(1, Math.abs(v.speed) / max), t = G.t;
  v.pos.y = 0.05 + Math.sin(t * 1.7 + v.pos.x * 0.1) * 0.06 * (1 - k);
  v.pitch = -0.07 * k + Math.sin(t * 2.1) * 0.02 * (1 - k); v.roll = -v.steer * 0.18 * k + Math.sin(t * 1.3) * 0.03 * (1 - k);
  if (v.model.wake) { v.model.wake.material.opacity = 0.35 * k; v.model.wake.scale.y = 0.4 + k; }
}
