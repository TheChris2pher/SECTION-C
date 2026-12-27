// Greater Mahanagar: the 15.6 km × 15.6 km region around the city core.
// The core (±1300 m) is built once by world.js. Out here:
//  - arterial highways on a large grid (flat valley floor), part of the road graph (GPS, traffic, AI)
//  - districts: New Mahanagar CBD towers, northern suburbs, eastern industry, the airport,
//    a lake town in the west, southern farmlands and villages, the City Guard army base,
//    Kalo Pani jail, an old quarry, forests, and mountains all around the valley
//  - buildings, local streets and trees are streamed in 650 m chunks around the players
//    (built when someone comes near, dropped when everyone is far) so it runs on low-end devices.
import * as THREE from 'three';
import { rng, fbm, clamp } from '../core/util.js';

export const HALF = 7800, CORE = 1300, CHUNK = 650;
export const GL = [-4800, -3600, -2400, -1500, -780, 780, 1500, 2400, 3600, 4800];
const ROAD_W = 14;
const C = (h) => new THREE.Color(h);

// district map (first match wins)
export const DISTRICTS = [
  { id: 'jail', name: 'Kalo Pani Jail', kind: 'jail', x0: -4800, x1: -3600, z0: -4800, z1: -3600, ground: '#8a8778' },
  { id: 'cbd', name: 'Naya Mahanagar (CBD)', kind: 'cbd', x0: 1500, x1: 4800, z0: -4800, z1: -1500, ground: '#b9b8b0' },
  { id: 'north', name: 'Uttar Nagar', kind: 'suburb', x0: -3600, x1: 1500, z0: -4800, z1: -1300, ground: '#9aa070' },
  { id: 'lake', name: 'Tal Nagar Lake', kind: 'lake', x0: -3600, x1: -2400, z0: -1500, z1: 1500, ground: '#8aa060' },
  { id: 'west', name: 'Paschim Tole', kind: 'suburb', x0: -2400, x1: -1300, z0: -1500, z1: 1500, ground: '#9aa070' },
  { id: 'industry', name: 'Purba Industrial Area', kind: 'industrial', x0: 1300, x1: 3600, z0: -1500, z1: 1500, ground: '#8f8c80' },
  { id: 'airport', name: 'Mahanagar Airport', kind: 'airport', x0: 3600, x1: 4800, z0: -1500, z1: 1500, ground: '#7e8a6a' },
  { id: 'army', name: 'City Guard Army Base', kind: 'army', x0: -780, x1: 780, z0: 1500, z1: 2400, ground: '#8a8a6a' },
  { id: 'quarry', name: 'Old Quarry', kind: 'quarry', x0: -4800, x1: -3600, z0: 3600, z1: 4800, ground: '#a89a86' },
  { id: 'hwtown', name: 'Highway Bazaar', kind: 'village', x0: 1500, x1: 4800, z0: 1500, z1: 4800, ground: '#94a066' },
  { id: 'farms', name: 'Dakshin Farmlands', kind: 'farm', x0: -4800, x1: 4800, z0: 1300, z1: 4800, ground: '#9aa85a' },
  { id: 'westwood', name: 'Ban Kshetra Forest', kind: 'forest', x0: -4800, x1: -3600, z0: -3600, z1: 3600, ground: '#5e7a3e' },
  { id: 'east', name: 'Purba Tole', kind: 'suburb', x0: 4800, x1: 5200, z0: -4800, z1: 4800, ground: '#86955e' },
  { id: 'hills', name: 'Mahabharat Hills', kind: 'mountain', x0: -HALF, x1: HALF, z0: -HALF, z1: HALF, ground: '#5e7240' },
];
export function districtAt(x, z) {
  if (Math.abs(x) < CORE && Math.abs(z) < CORE) return null;
  if (Math.max(Math.abs(x), Math.abs(z)) > 5000) return DISTRICTS[DISTRICTS.length - 1];
  return DISTRICTS.find(d => x >= d.x0 && x < d.x1 && z >= d.z0 && z < d.z1) || DISTRICTS[DISTRICTS.length - 1];
}

// places for missions out in the region (open sites; built here, not by world.js)
export const OUTER_POIS = [
  { id: 'airport', name: 'Mahanagar Airport', x: 4200, z: 200, w: 120, d: 80, type: 'open', outer: true },
  { id: 'armybase', name: 'City Guard Army Base', x: 0, z: 1950, w: 400, d: 300, type: 'open', outer: true },
  { id: 'harbour', name: 'Tal Nagar Harbour', x: -2470, z: 300, w: 60, d: 60, type: 'open', outer: true },
  { id: 'cbdtower', name: 'Kunwar Tower', x: 3000, z: -3000, w: 60, d: 60, type: 'open', outer: true },
  { id: 'jail', name: 'Kalo Pani Jail', x: -4200, z: -4200, w: 300, d: 300, type: 'open', outer: true },
  { id: 'quarry', name: 'Old Quarry', x: -4200, z: 4200, w: 250, d: 250, type: 'open', outer: true },
  { id: 'warehouse2', name: 'Purba Freight Yard', x: 2400, z: 0, w: 200, d: 150, type: 'open', outer: true },
  { id: 'toll', name: 'Ring Highway Toll Plaza', x: 780, z: -3000, w: 60, d: 40, type: 'open', outer: true },
  { id: 'bazaar', name: 'Highway Bazaar', x: 3000, z: 3000, w: 80, d: 80, type: 'open', outer: true },
  { id: 'farmhouse', name: 'Thapa Farmhouse', x: -2000, z: 3000, w: 40, d: 40, type: 'open', outer: true },
  { id: 'suburbs', name: 'Uttar Nagar Chowk', x: -1500, z: -3000, w: 60, d: 60, type: 'open', outer: true },
  { id: 'forest', name: 'Ban Kshetra Forest', x: -4200, z: 0, w: 200, d: 200, type: 'open', outer: true },
];
// entrances: the roadside point nearest each site
for (const p of OUTER_POIS) {
  const nx = GL.reduce((a, b) => Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a), nz = GL.reduce((a, b) => Math.abs(b - p.z) < Math.abs(a - p.z) ? b : a);
  if (Math.abs(nx - p.x) < Math.abs(nz - p.z)) p.entrance = { x: nx + Math.sign(p.x - nx || 1) * 12, z: p.z }; else p.entrance = { x: p.x, z: nz + Math.sign(p.z - nz || 1) * 12 };
  p.y = 0; p.inside = { x: p.x, z: p.z };
}

const LAKE = { x0: -3480, x1: -2520, z0: -1380, z1: 1380 };
// Naya Mahanagar skyline: supertall glass landmarks (stepped needle, twin sails, crown tower, slim spire)
export const LANDMARKS = [
  { x: 2460, z: -2460, kind: 'needle', h: 420, w: 44 }, { x: 3540, z: -2460, kind: 'twin', h: 250, w: 30 },
  { x: 2460, z: -3540, kind: 'crown', h: 300, w: 40 }, { x: 3540, z: -3540, kind: 'spire', h: 340, w: 32 }, { x: 3000, z: -4140, kind: 'needle', h: 280, w: 36 },
];
export const inLake = (x, z) => x > LAKE.x0 && x < LAKE.x1 && z > LAKE.z0 && z < LAKE.z1;
const nearGL = (v, pad) => GL.some(l => Math.abs(l - v) < pad);

export class Outer {
  constructor(world) { this.w = world; this.chunks = new Map(); this.queue = []; this.r = rng(world.seed + 99); }

  // ---------------------------------------------------------------- road graph
  extendGraph() {
    const W = this.w, N = W.nodes;
    const find = (x, z) => N.findIndex(n => Math.abs(n.x - x) < 0.5 && Math.abs(n.z - z) < 0.5);
    const id = new Map();
    const inCore = (x, z) => Math.abs(x) <= 780 && Math.abs(z) <= 780;
    for (const x of GL) for (const z of GL) {
      if (inCore(x, z) && !(Math.abs(x) === 780 && Math.abs(z) === 780)) continue;
      let i = find(x, z); if (i < 0) { N.push({ x, z, n: [], outer: true }); i = N.length - 1; }
      id.set(x + ',' + z, i);
    }
    const link = (a, b) => { if (a == null || b == null || N[a].n.includes(b)) return; N[a].n.push(b); N[b].n.push(a); W.edges.push([a, b]); };
    for (const x of GL) for (let k = 0; k < GL.length - 1; k++) { const z0 = GL[k], z1 = GL[k + 1]; if (inCore(x, z0) && inCore(x, z1)) continue; link(id.get(x + ',' + z0), id.get(x + ',' + z1)); }
    for (const z of GL) for (let k = 0; k < GL.length - 1; k++) { const x0 = GL[k], x1 = GL[k + 1]; if (inCore(x0, z) && inCore(x1, z)) continue; link(id.get(x0 + ',' + z), id.get(x1 + ',' + z)); }
    // road rectangles (for "is this on a road" checks)
    for (const v of GL) {
      W.roads.push({ x0: v - ROAD_W / 2, x1: v + ROAD_W / 2, z0: -4800, z1: 4800, outer: true }, { x0: -4800, x1: 4800, z0: v - ROAD_W / 2, z1: v + ROAD_W / 2, outer: true });
    }
  }

  // ---------------------------------------------------------------- static: terrain, highways, water, landmark sites
  buildStatic(group, mats, Geo, height) {
    this.height = height;
    // terrain for the whole region at 50 m resolution; the core square is cut out (the city's own terrain is there)
    const seg = 312, g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, seg, seg); g.rotateX(-Math.PI / 2);
    const P = g.attributes.position, col = [], cc = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i);
      if (Math.abs(x) < CORE - 1 && Math.abs(z) < CORE - 1) { P.setY(i, -30); col.push(0, 0, 0); continue; }
      const h = height(x, z); P.setY(i, h - (inLake(x, z) ? 3 : 0));
      const d = districtAt(x, z) || DISTRICTS[0], n = fbm(x / 90, z / 90, 3);
      if (h > 420) cc.set('#e8eef2'); else if (h > 160) cc.set('#6d6a5a').lerp(C('#5d6b48'), n); else if (h > 8) cc.set('#4f6b35').lerp(C('#6b7d3f'), n);
      else if (d.kind === 'farm' || d.kind === 'village') { const f = (Math.floor(x / 60) + Math.floor(z / 45)) % 4; cc.set(['#8a9a3a', '#a8a050', '#6b8a35', '#9a8a4a'][Math.abs(f)]).lerp(C('#7a6a40'), n * 0.25); }
      else cc.set(d.ground).lerp(C('#6b7d45'), n * 0.35);
      col.push(cc.r, cc.g, cc.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const tex = mats.groundTex.clone(); tex.repeat.set(1800, 1800); tex.needsUpdate = true;
    const terr = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 1 }));
    terr.receiveShadow = true; group.add(terr); this.terrain = terr;
    // highways (flat valley floor), centre dashes and edge lines
    const road = new Geo(), mark = new Geo(), white = C('#f0f0ea'), yel = C('#e8c040'), gray = C('#ffffff'), y = 0.035;
    const inCore = (a, b) => Math.abs(a) < 780 && Math.abs(b) < 780;
    for (const v of GL) for (let k = 0; k < GL.length - 1; k++) {
      const a = GL[k], b = GL[k + 1]; if (inCore(v, (a + b) / 2)) continue;
      const w = ROAD_W / 2, a2 = a + (k ? w : -w), b2 = b + w;
      road.quad([v - w, y, b2], [v + w, y, b2], [v + w, y, a2], [v - w, y, a2], [0, 1, 0], [[0, 0], [w / 6, 0], [w / 6, (b2 - a2) / 12], [0, (b2 - a2) / 12]], gray);
      road.quad([a2, y + 0.002, v + w], [b2, y + 0.002, v + w], [b2, y + 0.002, v - w], [a2, y + 0.002, v - w], [0, 1, 0], [[0, 0], [(b2 - a2) / 12, 0], [(b2 - a2) / 12, w / 6], [0, w / 6]], gray);
      for (let p = a + 12; p < b - 12; p += 12) {
        mark.quad([v - 0.14, y + 0.01, p + 5], [v + 0.14, y + 0.01, p + 5], [v + 0.14, y + 0.01, p], [v - 0.14, y + 0.01, p], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], yel);
        mark.quad([p, y + 0.01, v + 0.14], [p + 5, y + 0.01, v + 0.14], [p + 5, y + 0.01, v - 0.14], [p, y + 0.01, v - 0.14], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], yel);
      }
      for (const s of [-1, 1]) { const e = v + s * (w - 0.6);
        mark.quad([e - 0.1, y + 0.01, b - 8], [e + 0.1, y + 0.01, b - 8], [e + 0.1, y + 0.01, a + 8], [e - 0.1, y + 0.01, a + 8], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], white);
        mark.quad([a + 8, y + 0.01, e + 0.1], [b - 8, y + 0.01, e + 0.1], [b - 8, y + 0.01, e - 0.1], [a + 8, y + 0.01, e - 0.1], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], white); }
    }
    group.add(road.mesh(mats.road, false, true), mark.mesh(mats.mark, false, false));
    // lake + the river continuing across the whole valley
    const water = new THREE.MeshStandardMaterial({ color: 0x2f5866, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.92 });
    const lk = new THREE.Mesh(new THREE.PlaneGeometry(LAKE.x1 - LAKE.x0, LAKE.z1 - LAKE.z0), water); lk.rotation.x = -Math.PI / 2; lk.position.set((LAKE.x0 + LAKE.x1) / 2, 0.04, (LAKE.z0 + LAKE.z1) / 2); group.add(lk);
    for (const [x0, x1] of [[-4800, -850], [750, 4800]]) { const rv = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 34), water); rv.rotation.x = -Math.PI / 2; rv.position.set((x0 + x1) / 2, 0.06, 560); group.add(rv); }
    // landmark sites
    const det = new Geo(), wall = new Geo(), plain = mats.plain;
    const W = this.w;
    const bld = (x, z, w, d, h, c, geo = wall, bay = 4, fl = 3.2) => { geo.walls(x, 0, z, w, h, d, C(c), bay, fl); det.box(x, h + 0.3, z, w + 0.6, 0.6, d + 0.6, C('#7a746a')); W.addCollider(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h); };
    const fence = (x0, z0, x1, z1, h = 3.5, c = '#8a8a80', gate = null) => {
      const seg = (ax, az, bx, bz) => { const cx = (ax + bx) / 2, cz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az), alongX = Math.abs(bx - ax) > Math.abs(bz - az); det.box(cx, h / 2, cz, alongX ? len : 0.5, h, alongX ? 0.5 : len, C(c)); W.addCollider(cx - (alongX ? len / 2 : 0.3), cz - (alongX ? 0.3 : len / 2), cx + (alongX ? len / 2 : 0.3), cz + (alongX ? 0.3 : len / 2), h); };
      const g2 = gate || 0; // gap of 14 m in the middle of the side facing the road
      seg(x0, z0, x1, z0); seg(x0, z1, x1, z1); seg(x0, z0, x0, z1);
      if (g2) { const m = (z0 + z1) / 2; seg(x1, z0, x1, m - 7); seg(x1, m + 7, x1, z1); } else seg(x1, z0, x1, z1);
    };
    // airport: runway, taxiway, terminal, hangars, tower
    det.box(4200, 0.04, 200, 1000, 0.05, 45, C('#3a3c40')); for (let x = 3740; x < 4660; x += 40) det.box(x, 0.08, 200, 20, 0.02, 1, C('#f0f0f0'));
    det.box(4200, 0.04, 140, 900, 0.05, 18, C('#45474c'));
    bld(4200, 40, 180, 40, 16, '#c8ccd0', wall, 3.2); bld(3900, 60, 60, 40, 14, '#9aa0a6', wall, 8, 5); bld(4500, 60, 60, 40, 14, '#9aa0a6', wall, 8, 5);
    bld(4380, 20, 10, 10, 30, '#d8d8d0'); det.box(4380, 32, 20, 14, 4, 14, C('#2a3a4a'));
    // army base: walls, barracks, watch towers, parade ground
    fence(-200, 1800, 200, 2100, 4, '#7a7a68', true);
    for (let i = 0; i < 4; i++) bld(-120 + i * 70, 2050, 50, 18, 7, '#7a8060', wall, 6, 3.5);
    for (const [x, z] of [[-195, 1805], [195, 1805], [-195, 2095], [195, 2095]]) { det.box(x, 5, z, 4, 10, 4, C('#5a5a48')); det.box(x, 10.5, z, 6, 1, 6, C('#4a4a3a')); }
    det.box(0, 0.05, 1900, 200, 0.05, 90, C('#a09a86'));
    // jail: high walls, cell blocks, towers
    fence(-4350, -4350, -4050, -4050, 8, '#9a978a', true);
    for (let i = 0; i < 3; i++) bld(-4280 + i * 90, -4200, 60, 30, 12, '#b8b4a8', wall, 4, 3);
    for (const [x, z] of [[-4345, -4345], [-4055, -4345], [-4345, -4055], [-4055, -4055]]) { det.box(x, 8, z, 5, 16, 5, C('#6a6a60')); det.box(x, 16.5, z, 7, 1, 7, C('#4a4a40')); }
    // harbour: docks into the lake, boat sheds
    for (let i = 0; i < 4; i++) det.box(-2560, 0.6, 200 + i * 50, 80, 0.4, 8, C('#6a5038'));
    bld(-2460, 260, 30, 20, 8, '#8a6a4a', wall, 6, 4); bld(-2460, 360, 30, 20, 8, '#6a7a8a', wall, 6, 4);
    // quarry: pale pit floor, rock walls, crusher
    det.box(-4200, 0.05, 4200, 220, 0.05, 220, C('#bcae98')); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; bld(-4200 + Math.cos(a) * 125, 4200 + Math.sin(a) * 125, 40, 40, 12 + (i % 3) * 6, '#9a8c78', det, 8, 6); }
    bld(-4180, 4150, 20, 30, 12, '#7a6a5a');
    // toll plaza
    for (let i = 0; i < 5; i++) { det.box(780 - 12 + i * 6, 3, -3000, 1.2, 6, 4, C('#d8d0b0')); W.addCollider(780 - 12.6 + i * 6, -3002, 780 - 11.4 + i * 6, -2998, 6); }
    det.box(780, 6.5, -3000, 34, 0.8, 12, C('#c83a2a'));
    group.add(wall.mesh(mats.wall), det.mesh(plain));
    this.mats = mats; this.Geo = Geo;
  }

  // ---------------------------------------------------------------- streamed chunks
  chunkKey(i, j) { return i + ',' + j; }
  update(focus) {
    // which chunks should exist
    const want = new Set();
    for (const f of focus) {
      const ci = Math.floor((f.x + HALF) / CHUNK), cj = Math.floor((f.z + HALF) / CHUNK);
      for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) {
        const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= HALF * 2 / CHUNK || j >= HALF * 2 / CHUNK) continue;
        const cx = -HALF + (i + 0.5) * CHUNK, cz = -HALF + (j + 0.5) * CHUNK;
        if (Math.abs(cx) < CORE && Math.abs(cz) < CORE) continue;
        if (Math.hypot(cx - f.x, cz - f.z) < 1400) want.add(this.chunkKey(i, j));
      }
    }
    for (const [k, c] of this.chunks) { if (!want.has(k) && c.mesh) { c.group.parent?.remove(c.group); c.group.traverse(o => { if (!o.isInstancedMesh) o.geometry?.dispose(); else o.dispose?.(); }); c.mesh = null; for (const col of c.cols) col.on = false; } }
    let built = 0;
    for (const k of want) { const c = this.chunks.get(k); if (c && c.mesh) continue; if (built++ >= 1) break; this.buildChunk(k); }
  }
  buildChunk(k) {
    const [i, j] = k.split(',').map(Number), x0 = -HALF + i * CHUNK, z0 = -HALF + j * CHUNK, x1 = x0 + CHUNK, z1 = z0 + CHUNK;
    let c = this.chunks.get(k); const first = !c; if (!c) { c = { cols: [] }; this.chunks.set(k, c); } else for (const col of c.cols) col.on = true;
    const W = this.w, Geo = this.Geo, wall = new Geo(), brick = new Geo(), det = new Geo(), lane = new Geo(), glass = new Geo(), r = rng(i * 7919 + j * 104729 + 13);
    const addCol = (a, b, cc, d, h) => { if (first) c.cols.push(W.addCollider(a, b, cc, d, h)); };
    const trees = [];
    const reservedOuter = (x, z, pad) => OUTER_POIS.some(p => Math.abs(x - p.x) < p.w / 2 + pad && Math.abs(z - p.z) < p.d / 2 + pad) || LANDMARKS.some(L => Math.abs(x - L.x) < L.w * 1.1 + pad && Math.abs(z - L.z) < L.w * 1.1 + pad);
    for (const L of LANDMARKS) if (L.x >= x0 && L.x < x1 && L.z >= z0 && L.z < z1) {
      const g0 = W.height(L.x, L.z), col = L.kind === 'twin' ? '#7d97ad' : L.kind === 'crown' ? '#a8b8c6' : '#8ea6ba';
      const seg = (cx, cz, w, d, y, h) => { glass.walls(cx, g0 + y, cz, w, h, d, C(col), 3, 4); det.box(cx, g0 + y + h + 0.4, cz, w + 0.8, 0.8, d + 0.8, C('#c8ccd0')); };
      if (L.kind === 'needle') { let y = 0, w = L.w; const steps = 7; for (let k = 0; k < steps; k++) { const h = L.h * (k === 0 ? 0.24 : 0.12); seg(L.x, L.z, w, w * (k % 2 ? 0.8 : 1), y, h); y += h; w *= 0.8; } det.box(L.x, g0 + y + 45, L.z, 1.4, 90, 1.4, C('#d8dce0')); }
      else if (L.kind === 'twin') { for (const s2 of [-1, 1]) { let y = 0, w = L.w; for (let k = 0; k < 4; k++) { const h = L.h * 0.25; seg(L.x + s2 * L.w * 0.75, L.z, w, L.w * 0.7, y, h); y += h; w *= 0.85; } } det.box(L.x, g0 + L.h * 0.62, L.z, L.w * 0.8, 8, 6, C('#c8ccd0')); }
      else if (L.kind === 'crown') { seg(L.x, L.z, L.w, L.w, 0, L.h * 0.85); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; det.box(L.x + Math.cos(a) * L.w * 0.42, g0 + L.h * 0.92, L.z + Math.sin(a) * L.w * 0.42, 3, L.h * 0.14, 3, C('#d8c890')); } }
      else { let y = 0, w = L.w; for (let k = 0; k < 10; k++) { const h = L.h * 0.08; seg(L.x, L.z, w, w, y, h); y += h; w *= 0.93; } det.box(L.x, g0 + y + 70, L.z, 2, 140, 2, C('#e0e0e0')); }
      addCol(L.x - L.w * (L.kind === 'twin' ? 1.2 : 0.5), L.z - L.w * 0.5, L.x + L.w * (L.kind === 'twin' ? 1.2 : 0.5), L.z + L.w * 0.5, L.h);
    }
    // local streets (visual) in built-up districts, every 120 m
    const dCenter = districtAt((x0 + x1) / 2, (z0 + z1) / 2);
    for (let gx = Math.ceil(x0 / 120) * 120; gx < x1; gx += 120) for (let gz = Math.ceil(z0 / 120) * 120; gz < z1; gz += 120) {
      const d = districtAt(gx + 60, gz + 60); if (!d || !['suburb', 'cbd', 'industrial', 'village'].includes(d.kind)) continue;
      if (!nearGL(gx, 20)) lane.quad([gx - 4, 0.03, gz + 120], [gx + 4, 0.03, gz + 120], [gx + 4, 0.03, gz], [gx - 4, 0.03, gz], [0, 1, 0], [[0, 0], [0.7, 0], [0.7, 10], [0, 10]], C('#ffffff'));
      if (!nearGL(gz, 20)) lane.quad([gx, 0.031, gz + 4], [gx + 120, 0.031, gz + 4], [gx + 120, 0.031, gz - 4], [gx, 0.031, gz - 4], [0, 1, 0], [[0, 0], [10, 0], [10, 0.7], [0, 0.7]], C('#ffffff'));
    }
    // lots on a 60 m grid
    for (let lx = Math.floor(x0 / 60) * 60 + 30; lx < x1; lx += 60) for (let lz = Math.floor(z0 / 60) * 60 + 30; lz < z1; lz += 60) {
      if (lx < x0 || lz < z0) continue;
      const d = districtAt(lx, lz); if (!d) continue;
      const h0 = this.height(lx, lz);
      if (nearGL(lx, 32) || nearGL(lz, 32) || inLake(lx, lz) || Math.abs(lz - 560) < 40 || reservedOuter(lx, lz, 20) || h0 > 30) { if (d.kind !== 'cbd' && r() < 0.3 && !nearGL(lx, 12) && !nearGL(lz, 12) && !inLake(lx, lz)) trees.push([lx + (r() - 0.5) * 40, lz + (r() - 0.5) * 40]); continue; }
      const K = d.kind; let p = { cbd: 0.85, suburb: 0.7, industrial: 0.55, village: 0.35, farm: 0.06, airport: 0.05, army: 0.1, jail: 0, quarry: 0.02, forest: 0.02, lake: 0.25, mountain: 0.01 }[K] ?? 0.05;
      if (r() > p) { const nt = { farm: 2, forest: 8, mountain: 3, village: 2, suburb: 1, lake: 2 }[K] || 0; for (let t = 0; t < nt; t++) trees.push([lx + (r() - 0.5) * 50, lz + (r() - 0.5) * 50]); continue; }
      let w, dd, h, col, geo = wall, bay = 4, fl = 3.2;
      if (K === 'cbd') { w = 26 + r() * 14; dd = 26 + r() * 14; h = r() < 0.35 ? 60 + r() * 90 : 18 + r() * 40; col = r.pick(['#a8b4c0', '#c8ccd0', '#8a9aa8', '#d8d4cc', '#6a7a8a']); bay = 3; geo = r() < 0.5 ? glass : wall; }
      else if (K === 'suburb' || K === 'lake') { w = 12 + r() * 14; dd = 10 + r() * 12; h = 6 + r() * 9; col = r.pick(['#e8c48a', '#a8c4d8', '#e8a8a0', '#c8d890', '#f0e0b0', '#d8b8e0', '#f4f0e8']); bay = 3.5; fl = 3; }
      else if (K === 'industrial') { w = 36 + r() * 16; dd = 26 + r() * 20; h = 8 + r() * 6; col = r.pick(['#9aa0a6', '#8a8a80', '#a8a090', '#7a8a9a']); bay = 8; fl = 5; }
      else { // villages, farms: small brick houses
        const hw = 6 + r() * 4, hd = 5 + r() * 3, hh = 5 + r() * 2;
        brick.walls(lx, h0, lz, hw, hh * 0.45, hd, C('#a8563a'), 3, 2.5); brick.walls(lx, h0 + hh * 0.45, lz, hw, hh * 0.55, hd, C('#e8dcc0'), 3, 2.5);
        det.box(lx, h0 + hh + 0.4, lz, hw + 1, 0.8, hd + 1, C('#6a5a4a')); addCol(lx - hw / 2, lz - hd / 2, lx + hw / 2, lz + hd / 2, h0 + hh);
        for (let t = 0; t < 3; t++) trees.push([lx + (r() - 0.5) * 40, lz + (r() - 0.5) * 40]);
        continue;
      }
      h = Math.max(fl, Math.round(h / fl) * fl);
      geo.walls(lx, h0, lz, w, h, dd, C(col), bay, fl);
      det.box(lx, h0 + h + 0.3, lz, w + 0.5, 0.6, dd + 0.5, C(K === 'industrial' ? '#6a7078' : '#7a746a'));
      if (K === 'cbd' && h > 50) { det.box(lx, h0 + h + 3, lz, w * 0.5, 6, dd * 0.5, C('#5a6068')); if (r() < 0.5) det.box(lx, h0 + h + 12, lz, 0.5, 12, 0.5, C('#9a9a9a')); }
      if (K === 'suburb' && r() < 0.5) det.box(lx, h0 + h + 1.5, lz + dd / 2 - 1, 1.2, 1.2, 1.2, C('#2a2a2a'));
      addCol(lx - w / 2, lz - dd / 2, lx + w / 2, lz + dd / 2, h0 + h);
    }
    const group = new THREE.Group();
    if (wall.p.length) group.add(wall.mesh(this.mats.wall));
    if (glass.p.length) group.add(glass.mesh(this.mats.glass || this.mats.wall));
    if (brick.p.length) group.add(brick.mesh(this.mats.brick));
    if (det.p.length) group.add(det.mesh(this.mats.plain));
    if (lane.p.length) group.add(lane.mesh(this.mats.road, false, true));
    // trees
    const keep = trees.filter(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1 && !inLake(x, z) && !nearGL(x, 10) && !nearGL(z, 10) && Math.abs(z - 560) > 22);
    const n = Math.floor(keep.length * (this.w.treeDensity ?? 1));
    if (n) {
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), cc = new THREE.Color();
      const trunk = new THREE.InstancedMesh(this.trunkGeo ||= new THREE.CylinderGeometry(0.18, 0.28, 3, 6), this.trunkMat ||= new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }), n);
      const leaf = new THREE.InstancedMesh(this.leafGeo ||= new THREE.IcosahedronGeometry(1.8, 0), this.leafMat ||= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), n);
      const pine = new THREE.InstancedMesh(this.pineGeo ||= new THREE.ConeGeometry(1.6, 5, 7), this.leafMat, n);
      let np = 0, nl = 0;
      for (let t = 0; t < n; t++) {
        const [x, z] = keep[t], y = this.height(x, z), s = 0.8 + r() * 0.8;
        trunk.setMatrixAt(t, M.compose(V.set(x, y + 1.5 * s, z), Q.identity(), S.set(s, s, s)));
        if (y > 15 || r() < 0.25) { pine.setMatrixAt(np, M.compose(V.set(x, y + 4.5 * s, z), Q.identity(), S.set(s, s * 1.3, s))); pine.setColorAt(np++, cc.setHSL(0.3 + r() * 0.05, 0.4, 0.17 + r() * 0.08)); }
        else { leaf.setMatrixAt(nl, M.compose(V.set(x, y + 3.6 * s, z), Q.identity(), S.set(s * 1.2, s, s * 1.2))); leaf.setColorAt(nl++, cc.setHSL(0.22 + r() * 0.08, 0.45, 0.22 + r() * 0.1)); }
        if (y < 8 && t % 2 === 0) addCol(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y + 3);
      }
      pine.count = np; leaf.count = nl;
      for (const m of [trunk, leaf, pine]) { m.castShadow = true; m.receiveShadow = true; group.add(m); }
    }
    this.w.group.add(group); c.group = group; c.mesh = true;
  }
}
