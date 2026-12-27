// Detailed procedural motorcycles, four real-world archetypes (no brand names or logos):
//   classic  — retro single-cylinder cruiser: teardrop tank, round chrome headlamp, wire-spoke wheels, sprung seat, peashooter exhaust
//   naked    — aggressive street naked: angular tank shrouds, orange trellis frame, split headlight, stubby tail, upside-down forks
//   sport    — full-fairing sport bike: twin-headlight nose, windscreen, belly pan, high tail, clip-on bars
//   adventure— tall tourer: beak, big screen, boxer cylinders, spoked wheels, aluminium panniers
// Same interface as vehicles.js buildModel: { g, body, wheels, lights }. +Z is forward, ground at y = 0.
import * as THREE from 'three';

const mats = {};
const M = (c, r = 0.45, m = 0.2, extra) => mats[c + r + m + (extra ? 'x' : '')] ||= new (extra ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: c, roughness: r, metalness: m, ...(extra || {}) });
const PAINT = (c) => M(c, 0.32, 0.5, { clearcoat: 1, clearcoatRoughness: 0.06 });
const CHROME = () => M('#e6e8ea', 0.08, 1), ALU = () => M('#b9bcc0', 0.3, 0.9), BLACK = () => M('#141414', 0.6, 0.2), RUBBER = () => M('#161616', 0.92, 0);
const ENGINE = () => M('#3a3c40', 0.45, 0.7), GOLD = () => M('#c8962a', 0.3, 0.9), SEAT = () => M('#1d1a18', 0.75, 0);

function mesh(geo, mat, par, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (s) m.scale.set(...s); m.castShadow = true; par.add(m); return m;
}
// a tube between two points
function tube(par, a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 8), mat); m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; par.add(m); return m;
}
// side profile (z, y) extruded across x, centred
function slab(par, pts, width, mat, x = 0, bevel = 0.02) {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) sh.lineTo(p[0], p[1]); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, width - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  const m = new THREE.Mesh(g, mat); m.rotation.y = -Math.PI / 2; m.position.x = x; m.castShadow = true; par.add(m); return m;
}
function wheel(par, z, R, spoke, color) {
  const w = new THREE.Group(); w.position.set(0, R, z); par.add(w);
  const t = mesh(new THREE.TorusGeometry(R - 0.055, 0.058, 12, 32), RUBBER(), w, 0, 0, 0, 0, Math.PI / 2, 0); t.scale.set(1, 1, 1.15);
  mesh(new THREE.TorusGeometry(R - 0.1, 0.014, 6, 32), spoke === 'wire' ? CHROME() : M(color || '#222', 0.35, 0.6), w, 0, 0, 0, 0, Math.PI / 2, 0);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), ALU(), w, 0, 0, 0, 0, 0, Math.PI / 2);
  if (spoke === 'wire') for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2, side = k % 2 ? 0.035 : -0.035;
    tube(w, [side, Math.sin(a + 0.15) * 0.05, Math.cos(a + 0.15) * 0.05], [0, Math.sin(a) * (R - 0.11), Math.cos(a) * (R - 0.11)], 0.0035, CHROME()); }
  else for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; tube(w, [0, Math.sin(a) * 0.05, Math.cos(a) * 0.05], [0, Math.sin(a + 0.25) * (R - 0.11), Math.cos(a + 0.25) * (R - 0.11)], 0.016, M(color || '#222', 0.35, 0.6)); }
  mesh(new THREE.CylinderGeometry(R * 0.52, R * 0.52, 0.008, 24), M('#9a9a9e', 0.25, 0.95), w, 0.06, 0, 0, 0, 0, Math.PI / 2); // brake disc
  return w;
}

export function buildBike(style, color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = PAINT(color), wheels = [], lights = [];
  const S = {
    classic:   { R: 0.33, wb: 1.38, spoke: 'wire', seatY: 0.8 },
    naked:     { R: 0.31, wb: 1.36, spoke: 'alloy', rim: '#e06010', seatY: 0.84 },
    sport:     { R: 0.31, wb: 1.4, spoke: 'alloy', rim: '#111', seatY: 0.84 },
    adventure: { R: 0.36, wb: 1.5, spoke: 'wire', seatY: 0.9 },
    commuter:  { R: 0.3, wb: 1.3, spoke: 'alloy', rim: '#222', seatY: 0.78 },
  }[style] || { R: 0.31, wb: 1.36, spoke: 'alloy', seatY: 0.8 };
  const R = S.R, fz = S.wb / 2, rz = -S.wb / 2;
  wheels.push(wheel(body, fz, R, S.spoke, S.rim), wheel(body, rz, R, S.spoke, S.rim));
  // forks, swingarm, rear shocks
  const forkTop = [0, R + 0.62, fz - 0.22];
  for (const sx of [-0.085, 0.085]) tube(body, [sx, R, fz], [sx, forkTop[1], forkTop[2]], style === 'naked' || style === 'sport' ? 0.026 : 0.02, style === 'naked' ? GOLD() : CHROME());
  for (const sx of [-0.09, 0.09]) { tube(body, [sx, R, rz], [sx * 0.8, R + 0.12, -0.12], 0.025, style === 'classic' ? BLACK() : ALU()); tube(body, [sx, R + 0.02, rz + 0.08], [sx * 0.9, S.seatY - 0.05, rz + 0.42], 0.022, style === 'classic' ? CHROME() : M('#c03010', 0.4, 0.5)); }
  // engine
  const eng = new THREE.Group(); eng.position.set(0, R + 0.18, 0.02); body.add(eng);
  if (style === 'adventure') { mesh(new THREE.BoxGeometry(0.28, 0.26, 0.38), ENGINE(), eng); for (const s of [-1, 1]) { const c = mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.26, 16), ALU(), eng, s * 0.27, 0.03, 0.08, 0, 0, Math.PI / 2); for (let k = 0; k < 4; k++) mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16), ALU(), eng, s * (0.2 + k * 0.035), 0.03, 0.08, 0, 0, Math.PI / 2); } }
  else {
    mesh(new THREE.BoxGeometry(0.22, 0.24, 0.36), ENGINE(), eng);
    const cyl = new THREE.Group(); cyl.position.set(0, 0.2, 0.08); cyl.rotation.x = style === 'classic' ? -0.15 : -0.35; eng.add(cyl);
    mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.2, 14), style === 'classic' ? ALU() : ENGINE(), cyl);
    for (let k = 0; k < (style === 'classic' ? 7 : 4); k++) mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 14), style === 'classic' ? ALU() : ENGINE(), cyl, 0, -0.08 + k * 0.028, 0);
    mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20), style === 'classic' ? CHROME() : ALU(), eng, 0.13, -0.02, -0.04, 0, 0, Math.PI / 2); // clutch cover
  }
  // frame spine
  if (style === 'naked') { const tr = M('#e06010', 0.35, 0.4); const P = [[0, R + 0.62, fz - 0.24], [0, R + 0.36, 0.25], [0, R + 0.2, -0.12], [0, S.seatY - 0.06, rz + 0.45]];
    for (const sx of [-0.1, 0.1]) { for (let i = 0; i < P.length - 1; i++) tube(body, [sx, P[i][1], P[i][2]], [sx, P[i + 1][1], P[i + 1][2]], 0.014, tr); tube(body, [sx, R + 0.62, fz - 0.24], [sx, R + 0.2, -0.12], 0.012, tr); tube(body, [sx, R + 0.36, 0.25], [sx, R + 0.58, 0.0], 0.012, tr); } }
  else tube(body, [0, R + 0.62, fz - 0.24], [0, R + 0.42, -0.2], 0.035, style === 'classic' ? BLACK() : ALU());
  // tank, seat, tail per style
  if (style === 'classic') {
    const tank = mesh(new THREE.SphereGeometry(0.2, 20, 14), paint, body, 0, R + 0.6, 0.18); tank.scale.set(0.85, 0.62, 1.45);
    mesh(new THREE.BoxGeometry(0.01, 0.06, 0.18), CHROME(), body, 0.17, R + 0.6, 0.2); mesh(new THREE.BoxGeometry(0.01, 0.06, 0.18), CHROME(), body, -0.17, R + 0.6, 0.2);   // knee pads trim
    const seat = mesh(new THREE.CapsuleGeometry(0.09, 0.22, 4, 10), SEAT(), body, 0, S.seatY, -0.24, Math.PI / 2, 0, 0); seat.scale.set(1.35, 1, 0.5);
    const pil = mesh(new THREE.CapsuleGeometry(0.07, 0.16, 4, 10), SEAT(), body, 0, S.seatY - 0.02, -0.55, Math.PI / 2, 0, 0); pil.scale.set(1.3, 1, 0.45);
    for (const z of [fz, rz]) { const mg = mesh(new THREE.TorusGeometry(R + 0.04, 0.04, 6, 20, Math.PI * 0.75), z > 0 ? CHROME() : paint, body, 0, R, z, 0, Math.PI / 2, z > 0 ? Math.PI * 0.2 : Math.PI * 0.05); mg.scale.set(1, 1, 2.2); }
    tube(body, [0.12, R + 0.05, 0.1], [0.14, R + 0.1, -0.85], 0.035, CHROME()); mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.32, 14), CHROME(), body, 0.14, R + 0.1, -0.95, Math.PI / 2 + 0.05, 0, 0);
    mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 20), CHROME(), body, 0, R + 0.62, fz - 0.12, Math.PI / 2, 0, 0); lights.push(mesh(new THREE.CircleGeometry(0.075, 20), M('#fffbe6', 0.1, 0), body, 0, R + 0.62, fz - 0.07));
    tube(body, [-0.36, R + 0.78, fz - 0.32], [0.36, R + 0.78, fz - 0.32], 0.012, CHROME()); tube(body, [-0.36, R + 0.78, fz - 0.32], [-0.3, R + 0.72, fz - 0.22], 0.012, CHROME()); tube(body, [0.36, R + 0.78, fz - 0.32], [0.3, R + 0.72, fz - 0.22], 0.012, CHROME());
  } else if (style === 'naked' || style === 'commuter') {
    slab(body, [[0.4, 0.6 + R], [0.2, 0.66 + R], [-0.1, 0.6 + R], [-0.1, 0.5 + R], [0.15, 0.42 + R], [0.4, 0.47 + R]], 0.32, paint);
    for (const s of [-1, 1]) slab(body, [[0.5, 0.58 + R], [0.32, 0.6 + R], [0.18, 0.4 + R], [0.36, 0.36 + R]], 0.02, style === 'naked' ? M('#d0d2d4', 0.3, 0.3) : paint, s * 0.18, 0.006);
    const seat = mesh(new THREE.BoxGeometry(0.24, 0.07, 0.42), SEAT(), body, 0, S.seatY, -0.3, 0.12, 0, 0);
    slab(body, [[-0.1, S.seatY], [-0.6, S.seatY + 0.11], [-0.66, S.seatY + 0.07], [-0.18, S.seatY - 0.12]], 0.16, paint);
    slab(body, [[fz - 0.1, 0.66 + R], [fz + 0.02, 0.6 + R], [fz - 0.02, 0.46 + R], [fz - 0.14, 0.5 + R]], 0.18, style === 'naked' ? BLACK() : paint, 0, 0.01);
    lights.push(mesh(new THREE.BoxGeometry(0.06, 0.07, 0.02), M('#fffbe6', 0.1, 0), body, -0.04, 0.58 + R, fz + 0.02)); lights.push(mesh(new THREE.BoxGeometry(0.06, 0.07, 0.02), M('#fffbe6', 0.1, 0), body, 0.04, 0.58 + R, fz + 0.02));
    tube(body, [-0.34, R + 0.76, fz - 0.3], [0.34, R + 0.76, fz - 0.3], 0.013, BLACK());
    mesh(new THREE.BoxGeometry(0.14, 0.1, 0.22), M('#2a2a2c', 0.4, 0.8), body, 0, R + 0.02, -0.15); // underbelly exhaust
  } else if (style === 'sport') {
    slab(body, [[0.38, 0.66 + R], [0.1, 0.74 + R], [-0.12, 0.66 + R], [-0.1, 0.52 + R], [0.3, 0.5 + R]], 0.32, paint);
    slab(body, [[fz + 0.1, 0.58 + R], [fz - 0.04, 0.72 + R], [fz - 0.34, 0.72 + R], [0.05, 0.42 + R], [-0.08, 0.14 + R], [0.25, 0.06 + R], [fz - 0.06, 0.32 + R]], 0.36, paint);
    slab(body, [[fz - 0.1, 0.8 + R], [fz - 0.3, 0.95 + R], [fz - 0.38, 0.82 + R]], 0.26, M('#24303a', 0.05, 0.1, { transparent: true, opacity: 0.55 }), 0, 0.005);
    for (const s of [-1, 1]) lights.push(mesh(new THREE.BoxGeometry(0.09, 0.04, 0.03), M('#fffbe6', 0.1, 0), body, s * 0.08, 0.62 + R, fz + 0.06, -0.3, 0, s * 0.2));
    mesh(new THREE.BoxGeometry(0.22, 0.06, 0.36), SEAT(), body, 0, S.seatY + 0.02, -0.32, 0.18, 0, 0);
    slab(body, [[-0.14, S.seatY + 0.02], [-0.68, S.seatY + 0.15], [-0.72, S.seatY + 0.09], [-0.26, S.seatY - 0.14]], 0.2, paint);
    tube(body, [0.1, R + 0.15, -0.2], [0.14, R + 0.42, -0.68], 0.04, ALU()); mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.3, 12), M('#2a2a2c', 0.3, 0.9), body, 0.15, R + 0.46, -0.72, Math.PI / 2 - 0.5, 0, 0);
    for (const s of [-1, 1]) tube(body, [s * 0.09, R + 0.7, fz - 0.26], [s * 0.26, R + 0.66, fz - 0.32], 0.013, BLACK());
  } else { // adventure
    slab(body, [[0.42, 0.72 + R], [0.12, 0.8 + R], [-0.14, 0.72 + R], [-0.12, 0.5 + R], [0.36, 0.48 + R]], 0.42, paint);
    slab(body, [[fz + 0.05, 0.6 + R], [fz - 0.05, 0.66 + R], [fz - 0.25, 0.72 + R], [fz - 0.25, 0.54 + R]], 0.16, paint);           // beak
    slab(body, [[fz - 0.2, 0.84 + R], [fz - 0.32, 1.12 + R], [fz - 0.4, 1.1 + R], [fz - 0.3, 0.82 + R]], 0.32, M('#24303a', 0.05, 0.1, { transparent: true, opacity: 0.5 }), 0, 0.005);
    lights.push(mesh(new THREE.BoxGeometry(0.16, 0.09, 0.03), M('#fffbe6', 0.1, 0), body, 0, 0.78 + R, fz - 0.18));
    mesh(new THREE.BoxGeometry(0.28, 0.08, 0.5), SEAT(), body, 0, S.seatY, -0.32, 0.06, 0, 0);
    for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.16, 0.34, 0.44), ALU(), body, s * 0.3, S.seatY - 0.12, -0.62); mesh(new THREE.BoxGeometry(0.165, 0.02, 0.445), BLACK(), body, s * 0.3, S.seatY + 0.04, -0.62); }
    tube(body, [-0.4, R + 0.86, fz - 0.4], [0.4, R + 0.86, fz - 0.4], 0.014, BLACK());
    tube(body, [0.14, R + 0.1, 0.0], [0.17, R + 0.42, -0.8], 0.04, ALU()); mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.32, 12), ALU(), body, 0.18, R + 0.46, -0.88, Math.PI / 2 - 0.35, 0, 0);
  }
  // mirrors, tail light, number plate, footpegs
  for (const s of [-1, 1]) { tube(body, [s * 0.28, R + 0.78, fz - 0.3], [s * 0.33, R + 0.98, fz - 0.33], 0.006, BLACK()); mesh(new THREE.BoxGeometry(0.09, 0.05, 0.01), BLACK(), body, s * 0.34, R + 1.0, fz - 0.34); mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), ALU(), body, s * 0.2, R + 0.12, -0.12); }
  mesh(new THREE.BoxGeometry(0.1, 0.04, 0.02), M('#c01010', 0.2, 0.1, { emissive: new THREE.Color('#300000') }), body, 0, S.seatY - 0.02, style === 'classic' ? -0.86 : -0.8);
  mesh(new THREE.BoxGeometry(0.16, 0.1, 0.005), M('#f0f0e8', 0.5, 0), body, 0, S.seatY - 0.16, style === 'classic' ? -0.88 : -0.84, 0.35, 0, 0);
  return { g, body, wheels, lights, bike: true, wheelR: R };
}
