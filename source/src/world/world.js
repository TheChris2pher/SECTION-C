// MAHANAGAR — procedural Nepal-inspired town of "Mahanagar".
// Deterministic (seeded) so every multiplayer client builds the identical world.
import * as THREE from 'three';
import { HD } from './assets.js';
import { Outer, OUTER_POIS } from './outer.js';
import { G } from '../core/ctx.js';
import { rng, fbm, smooth, clamp } from '../core/util.js';
import * as TX from './textures.js';
import { normalTex } from './realism.js';

export const WORLD_SIZE = 2600;           // terrain extent (m)
export const LINES = [-780, -650, -450, -250, -150, -50, 50, 150, 250, 450, 650, 780];
const ROAD_W = 12, RING_W = 16, SIDEWALK = 3;
const roadW = (v) => (Math.abs(v) === 780 ? RING_W : ROAD_W);

export const REGIONS = [
  { id: 'central', name: 'Central Town', x0: -250, x1: 250, z0: -250, z1: 250, color: '#c9b79c' },
  { id: 'entertainment', name: 'Entertainment District', x0: -250, x1: 250, z0: -650, z1: -250, color: '#b58fc9' },
  { id: 'oldtown', name: 'Old Town', x0: 250, x1: 650, z0: -650, z1: -250, color: '#c98f6b' },
  { id: 'residential', name: 'Residential District', x0: -650, x1: -250, z0: -650, z1: 250, color: '#a9c98f' },
  { id: 'industrial', name: 'Industrial District', x0: 250, x1: 650, z0: -250, z1: 650, color: '#9aa3ad' },
  { id: 'rural', name: 'Rural District', x0: -650, x1: 250, z0: 250, z1: 650, color: '#b9c97a' },
  { id: 'highway', name: 'Highway District', x0: -780, x1: 780, z0: -780, z1: 780, color: '#8f8f8f' },
  { id: 'mountain', name: 'Mountain Region', x0: -1300, x1: 1300, z0: -1300, z1: 1300, color: '#7f9a6b' },
];
export function regionAt(x, z) {
  for (const r of REGIONS) if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) {
    if (r.id === 'highway' && (Math.abs(x) < 650 && Math.abs(z) < 650)) continue;
    return r;
  }
  return REGIONS[REGIONS.length - 1];
}

// Points of interest. type: 'int' = enterable interior, 'open' = plaza/outdoor, 'bld' = closed building
export const POIS = [
  { id: 'police', name: 'Mahanagar Police HQ', x: -100, z: -100, w: 40, d: 30, type: 'int', furn: 'police', color: '#d8d2c0', sign: '#1f3a7a' },
  { id: 'lab', name: 'Thapa Arms (Gun Shop)', x: 0, z: -100, w: 36, d: 26, type: 'int', furn: 'office', color: '#e6ebee', sign: '#1f5a5a' },
  { id: 'hospital', name: 'City Hospital', x: 100, z: -100, w: 44, d: 30, type: 'int', furn: 'hospital', color: '#f0f0ec', sign: '#7a1f1f' },
  { id: 'bank', name: 'Rastriya Bank', x: -100, z: 0, w: 30, d: 24, type: 'bld', color: '#cfc4a8', sign: '#2a4a2a' },
  { id: 'square', name: 'Durbar Chowk', x: 0, z: 0, w: 60, d: 60, type: 'open' },
  { id: 'news', name: 'Mahanagar TV Station', x: 100, z: 0, w: 26, d: 22, type: 'int', furn: 'office', color: '#d9cfb8', sign: '#333333' },
  { id: 'buspark', name: 'Central Bus Park', x: 200, z: 100, w: 60, d: 60, type: 'open' },
  { id: 'mall', name: 'Sagarmatha Mall', x: -200, z: -200, w: 60, d: 50, type: 'bld', color: '#b8c4cc', sign: '#5a1f6a' },
  { id: 'cafe', name: 'Chiya Adda Cafe', x: -100, z: 100, w: 18, d: 14, type: 'int', furn: 'cafe', color: '#e0c9a0', sign: '#6a3a1a' },
  { id: 'motors', name: 'Ringroad Motors', x: 715, z: 0, w: 40, d: 30, type: 'int', furn: 'showroom', color: '#dcdcdc', sign: '#a01f1f' },
  { id: 'fuel', name: 'Highway Fuel Depot', x: 715, z: 350, w: 40, d: 30, type: 'open' },
  { id: 'dhaba', name: 'Highway Dhaba', x: -715, z: -100, w: 22, d: 16, type: 'int', furn: 'cafe', color: '#d9b98a', sign: '#7a4a1a' },
  { id: 'home_krish', name: "Chaar Bhai Hideout", x: -350, z: 0, w: 18, d: 14, type: 'int', furn: 'home', color: '#e8c48a', sign: null },
  { id: 'home_aalok', name: "Aalok's Flat", x: -550, z: -200, w: 18, d: 14, type: 'int', furn: 'home', color: '#a8c4d8', sign: null },
  { id: 'school', name: 'Old School Ground', x: -350, z: -350, w: 50, d: 30, type: 'bld', color: '#e8d8a8', sign: '#1f4a1f' },
  { id: 'park', name: 'Shanti Park', x: -550, z: 100, w: 120, d: 120, type: 'open' },
  { id: 'teashop', name: 'Didi ko Chiya Pasal', x: -350, z: 200, w: 12, d: 10, type: 'int', furn: 'cafe', color: '#c8d890', sign: '#3a5a1a' },
  { id: 'home_niraj', name: "Niraj's Garage Flat", x: 550, z: -350, w: 16, d: 14, type: 'int', furn: 'home', color: '#b0563a', sign: null, brick: true },
  { id: 'temple', name: 'Bhairab Temple', x: 350, z: -350, w: 70, d: 70, type: 'open' },
  { id: 'market', name: 'Asan Tole Market', x: 350, z: -550, w: 70, d: 70, type: 'open' },
  { id: 'home_kushal', name: "Kushal's Den", x: 550, z: -550, w: 16, d: 14, type: 'int', furn: 'home', color: '#a84f35', sign: null, brick: true },
  { id: 'hotel', name: 'Royal Casino Hotel', x: 0, z: -550, w: 40, d: 30, type: 'int', furn: 'hotel', color: '#e8e0d0', sign: '#6a4a10' },
  { id: 'club', name: 'Club Neon', x: -100, z: -350, w: 30, d: 24, type: 'int', furn: 'club', color: '#2a2a35', sign: '#a0107a' },
  { id: 'hall', name: "Nagar Bhawan (President's Palace)", x: 100, z: -350, w: 40, d: 30, type: 'bld', color: '#d8c8e8', sign: '#4a1f7a' },
  { id: 'bar', name: 'Midnight Tongba Bar', x: 200, z: -550, w: 20, d: 16, type: 'int', furn: 'cafe', color: '#5a3a3a', sign: '#a05a10' },
  { id: 'cargo', name: 'Trishul Cargo Docks', x: 550, z: 100, w: 60, d: 40, type: 'int', furn: 'warehouse', color: '#9aa0a6', sign: '#a06010' },
  { id: 'factory', name: 'Old Pashmina Factory', x: 350, z: 350, w: 50, d: 40, type: 'int', furn: 'warehouse', color: '#8a7f74', sign: '#555555' },
  { id: 'workshop', name: 'Chop Shop Garage', x: 350, z: -100, w: 28, d: 20, type: 'int', furn: 'workshop', color: '#b8b0a0', sign: '#1f1f6a' },
  { id: 'village', name: 'Gaunbesi Village', x: -550, z: 520, w: 80, d: 60, type: 'open' },
  { id: 'bridge', name: 'Kaligandaki Bridge', x: -50, z: 560, w: 30, d: 40, type: 'open' },
  { id: 'farm', name: 'Basnet Farm', x: -350, z: 400, w: 24, d: 18, type: 'int', furn: 'barn', color: '#a0703a', sign: null, brick: true },
  { id: 'cabin', name: "Seth's Hill Villa", x: 170, z: 1000, w: 14, d: 12, type: 'int', furn: 'home', color: '#8a6a4a', sign: null, mountain: true },
  { id: 'viewpoint', name: 'Mahanagar Danda Viewpoint', x: 60, z: 1230, w: 30, d: 30, type: 'open', mountain: true },
];
export const POI = Object.fromEntries([...POIS, ...OUTER_POIS].map(p => [p.id, p]));

// Mountain road polyline (from the ring road south into the hills)
export const MOUNTAIN_ROAD = (() => { const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push([50 + 110 * Math.sin(t * 7.5) * t, 780 + t * 470]); } return pts; })();
export const RIVER_Z = 560;

// Height of the terrain *as drawn*: the same triangles the meshes use (city 2.6 km grid,
// outer 50 m grid). Walking on the raw formula put feet up to 1.5 m inside steep slopes.
const _hc = new Map();
function hv(x, z) { const k = x * 100003 + z; let v = _hc.get(k); if (v === undefined) { v = height(x, z); if (_hc.size > 200000) _hc.clear(); _hc.set(k, v); } return v; }
export function surfaceHeight(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax < 860 && az < 860) return 0; // flat valley floor
  const core = ax < 1299 && az < 1299, size = core ? 2600 : 15600, step = size / (core ? 220 : 312), half = size / 2;
  if (ax >= half || az >= half) return height(x, z);
  const fx = (x + half) / step, fz = (z + half) / step, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const x0 = -half + ix * step, z0 = -half + iz * step, x1 = x0 + step, z1 = z0 + step;
  const ha = hv(x0, z0), hb = hv(x0, z1), hd = hv(x1, z0);
  if (u + v <= 1) return ha + (hd - ha) * u + (hb - ha) * v;
  const hc = hv(x1, z1); return hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
}
export function height(x, z) {
  const d = Math.max(Math.abs(x), Math.abs(z));
  if (d < 860) return 0;
  // the valley floor is flat (Greater Mahanagar); big mountains ring the valley beyond 5 km
  let far = d > 5000 ? smooth(5000, 7300, d) * (140 + fbm(x / 700 + 3, z / 700 + 9, 4) * 650) : 0;
  // Mahanagar Danda: the hill south of the city with the mountain road
  const hill = smooth(760, 560, Math.abs(x)) * smooth(800, 900, z) * smooth(1450, 1320, z);
  if (hill <= 0) return far;
  const ramp = smooth(860, 1150, d);
  let h = ramp * (25 + fbm(x / 260 + 7, z / 260 + 3, 5) * 210);
  // carve a gentle corridor for the mountain road and its POIs
  if (z > 780) {
    let best = 1e9; for (const p of MOUNTAIN_ROAD) { const dd = Math.hypot(x - p[0], z - p[1]); if (dd < best) best = dd; }
    const base = roadHeightAlong(z);
    const k = smooth(14, 60, best);
    h = base + (h - base) * k;
  }
  return Math.max(far, h * hill);
}
function roadHeightAlong(z) { const t = clamp((z - 780) / 470, 0, 1); return smooth(0, 1, t) * 95; }

// ---------------------------------------------------------------------------
// Geometry accumulator (non-indexed, vertex-coloured) to keep draw calls low.
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  push(px, py, pz, nx, ny, nz, u, v, col) { this.p.push(px, py, pz); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(col.r, col.g, col.b); }
  quad(a, b, c, d, n, uv, col) { // a b c d counter-clockwise seen from normal side
    const P = [a, b, c, a, c, d], U = [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]];
    for (let i = 0; i < 6; i++) this.push(P[i][0], P[i][1], P[i][2], n[0], n[1], n[2], U[i][0], U[i][1], col);
  }
  // walls of a box, uv in window-atlas units (one window per bay x floor)
  walls(cx, y0, cz, w, h, d, col, bay = 4, floor = 3.2, sides = [1, 1, 1, 1]) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    const uw = w / bay / 4, ud = d / bay / 4, vh = h / floor / 4;
    if (sides[0]) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[0, 0], [uw, 0], [uw, vh], [0, vh]], col);
    if (sides[1]) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[0, 0], [uw, 0], [uw, vh], [0, vh]], col);
    if (sides[2]) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[0, 0], [ud, 0], [ud, vh], [0, vh]], col);
    if (sides[3]) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[0, 0], [ud, 0], [ud, vh], [0, vh]], col);
  }
  box(cx, cy, cz, w, h, d, col, top = true) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2, z = [[0, 0], [1, 0], [1, 1], [0, 1]];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], z, col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], z, col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], z, col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], z, col);
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], z, col);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], z, col); // underside (ceilings seen from inside)
  }
  // add an arbitrary THREE geometry with a transform
  geom(g, m, col) {
    const ng = g.index ? g.toNonIndexed() : g; ng.applyMatrix4(m);
    const P = ng.attributes.position.array, N = ng.attributes.normal.array;
    for (let i = 0; i < P.length / 3; i++) this.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], 0, 0, col);
  }
  mesh(mat, cast = true, recv = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; return m;
  }
}
const C = (h) => new THREE.Color(h);
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
const mat4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => M4.compose(V.set(x, y, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), S.set(sx, sy, sz)).clone();

// ---------------------------------------------------------------------------
export class World {
  constructor(seed = 1337) {
    this.seed = seed; this.r = rng(seed);
    this.colliders = []; this.grid = new Map(); this.cell = 32;
    this.doors = []; this.interiors = []; this.lamps = []; this.reserved = [];
    this.roads = []; this.nodes = []; this.edges = []; this.collectibles = []; this.photoSpots = []; this.parking = [];
    this.group = new THREE.Group();
    // moving platforms (a ship's deck) override the ground under them
    this.platforms = [];
    this.height = (x, z) => { if (this.platforms.length) for (const p of this.platforms) { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < p.hw && Math.abs(lz) < p.hl) return p.y; } return surfaceHeight(x, z); };
    // nearest open ground (not inside a building, wall or booth) to stand someone on
    this.freeSpot = (x, z, pad = 0.7) => {
      const blocked = (px, pz) => { for (const c of this.query(px, pz, pad + 0.5)) if (c.h > 0.6 && px > c.x0 - pad && px < c.x1 + pad && pz > c.z0 - pad && pz < c.z1 + pad) return true; return false; };
      if (!blocked(x, z)) return { x, z };
      for (let r = 2; r <= 40; r += 1.5) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!blocked(px, pz)) return { x: px, z: pz }; }
      return { x, z };
    }; // matches the drawn terrain triangles, so feet never sink into a slope
  }

  build(scene) {
    const wa = TX.windowAtlas('modern'), wb = TX.windowAtlas('brick');
    this.mats = {
      wall: new THREE.MeshStandardMaterial({ map: wa.map, emissiveMap: wa.emissive, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, vertexColors: true, roughness: 1, metalness: 1, roughnessMap: wa.rm, metalnessMap: wa.rm, normalMap: wa.normal, normalScale: new THREE.Vector2(0.6, 0.6) }),
      brick: new THREE.MeshStandardMaterial({ map: wb.map, emissiveMap: wb.emissive, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, vertexColors: true, roughness: 1, metalness: 1, roughnessMap: wb.rm, metalnessMap: wb.rm, normalMap: wb.normal, normalScale: new THREE.Vector2(0.8, 0.8) }),
      plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, normalMap: normalTex('plaster', 1), normalScale: new THREE.Vector2(0.15, 0.15) }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      road: new THREE.MeshStandardMaterial({ map: TX.asphalt(), roughness: 0.92, color: 0xffffff, normalMap: normalTex('asphalt', 1), normalScale: new THREE.Vector2(0.6, 0.6) }),
      walk: new THREE.MeshStandardMaterial({ map: TX.paving(), vertexColors: true, roughness: 0.85, normalMap: normalTex('paving', 1), normalScale: new THREE.Vector2(0.8, 0.8) }),
      mark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
    };
    if (HD.on) this.hdMaterials(wa, wb);
    this.buildTerrain(); this.buildRoads(); this.buildRiver();
    this.outer = new Outer(this); this.outer.extendGraph();
    const gt = this.terrain.material.map;
    this.mats.glass = new THREE.MeshStandardMaterial({ map: wa.map, emissiveMap: wa.emissive, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, vertexColors: true, roughness: 0.25, metalness: 0.85, envMapIntensity: 1.4 });
    this.outer.buildStatic(this.group, { ...this.mats, groundTex: gt }, Geo, height);
    for (const p of POIS) this.buildPOI(p);
    this.buildLanes(); this.buildBlocks(); this.buildTrees(); this.buildLamps(); this.buildFlags(); this.placeCollectibles();
    this.finish();
    scene.add(this.group);
    return this;
  }

  // building personalities: each kind has its own facade (HD) — falls back to the two classic atlases
  fac(kind) {
    if (kind === 'brick') return this.brickGeo;
    if (!HD.on || kind === 'modern') return this.wallGeo;
    return (this.facGeos ||= {})[kind] ||= new Geo();
  }
  poiKind(p) {
    const K = { hospital: 'hospital', lab: 'hospital', bank: 'glass', mall: 'glass', club: 'glass', hotel: 'apartment', news: 'modern', police: 'modern', hall: 'modern',
      factory: 'industrial', cargo: 'industrial', workshop: 'industrial', motors: 'industrial', school: 'painted', teashop: 'painted', cafe: 'painted', bar: 'painted', dhaba: 'block', farm: 'block' };
    return K[p.id] || (p.furn === 'home' ? 'painted' : 'modern');
  }
  // HD: real PBR texture sets on the shared materials (roads, pavements, facades, props, terrain)
  hdMaterials(wa, wb) {
    const M = this.mats;
    M.road.color.set(0xffffff); HD.apply(M.road, 'asphalt', { repeat: [3, 3], normalScale: 1.1 });
    HD.apply(M.walk, 'paving', { repeat: [1.6, 1.6], normalScale: 1.3 });
    for (const [m, n] of [[M.wall, 'facade_modern'], [M.brick, 'facade_brick']]) HD.apply(m, n, { metal: true, emissive: true, normalScale: 1.2 });
    HD.triplanar(M.plain, 'plaster', 0.45, 0.85);
  }
  // per-frame HD effects (grass follows the camera, water ripples)
  hdUpdate(dt, cam) {
    this.hdGrass?.update(dt, cam); HD.windTick(dt);
    if (this.hdWater) { const u = this.hdWater.material.uniforms; u.time.value += dt * 0.6; if (G.sky?.sunVec) u.sunDirection.value.copy(G.sky.sunVec); }
  }

  addCollider(x0, z0, x1, z1, h = 30, tag = null) {
    const c = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h, on: true, tag };
    this.colliders.push(c);
    const s = this.cell;
    for (let i = Math.floor(c.x0 / s); i <= Math.floor(c.x1 / s); i++) for (let j = Math.floor(c.z0 / s); j <= Math.floor(c.z1 / s); j++) {
      const k = i + ',' + j; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(c);
    }
    return c;
  }
  query(x, z, r) {
    const s = this.cell, out = new Set();
    for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++) {
      const a = this.grid.get(i + ',' + j); if (a) for (const c of a) if (c.on) out.add(c);
    }
    return out;
  }
  // circle vs AABB push-out; returns true if collided
  collide(pos, radius, yFeet = 0) {
    let hit = false;
    for (const c of this.query(pos.x, pos.z, radius + 2)) {
      if (yFeet > c.h) continue;
      const nx = clamp(pos.x, c.x0, c.x1), nz = clamp(pos.z, c.z0, c.z1);
      let dx = pos.x - nx, dz = pos.z - nz; const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 < 1e-6) { // inside: push out along smallest axis
          const l = pos.x - c.x0, rr = c.x1 - pos.x, t = pos.z - c.z0, b = c.z1 - pos.z, m = Math.min(l, rr, t, b);
          if (m === l) pos.x = c.x0 - radius; else if (m === rr) pos.x = c.x1 + radius; else if (m === t) pos.z = c.z0 - radius; else pos.z = c.z1 + radius;
        } else { const d = Math.sqrt(d2); pos.x = nx + dx / d * radius; pos.z = nz + dz / d * radius; }
        hit = true;
      }
    }
    return hit;
  }
  // ray vs colliders for camera (2.5D slab test with height)
  raycast(o, dir, maxD) {
    let best = maxD;
    const steps = Math.ceil(maxD / 4), seen = new Set();
    for (let s = 0; s <= steps; s++) {
      const px = o.x + dir.x * s * 4, pz = o.z + dir.z * s * 4;
      for (const c of this.query(px, pz, 4)) {
        if (seen.has(c)) continue; seen.add(c);
        let tmin = 0, tmax = best;
        for (const [oo, dd, a, b] of [[o.x, dir.x, c.x0, c.x1], [o.y, dir.y, -1, c.h], [o.z, dir.z, c.z0, c.z1]]) {
          if (Math.abs(dd) < 1e-6) { if (oo < a || oo > b) { tmin = 1e9; break; } continue; }
          let t1 = (a - oo) / dd, t2 = (b - oo) / dd; if (t1 > t2) [t1, t2] = [t2, t1];
          tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) break;
        }
        if (tmin <= tmax && tmin < best) best = tmin;
      }
    }
    return best;
  }
  isReserved(x0, z0, x1, z1) { return this.reserved.some(r => x0 < r[2] && x1 > r[0] && z0 < r[3] && z1 > r[1]); }

  buildTerrain() {
    const seg = 220, g = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg); g.rotateX(-Math.PI / 2);
    const P = g.attributes.position, col = [], cc = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), h = height(x, z); P.setY(i, h);
      const n = fbm(x / 60, z / 60, 3), reg = regionAt(x, z).id;
      if (h > 170) cc.set('#e8eef2');
      else if (h > 110) cc.set('#7d7466').lerp(C('#5d6b48'), n * 0.6);
      else if (h > 3) cc.set('#4f6b35').lerp(C('#6b7d3f'), n);
      else if (reg === 'rural') { const f = (Math.floor(x / 40) + Math.floor(z / 30)) % 3; cc.set(['#8a9a3a', '#a8a050', '#6b8a35'][Math.abs(f)]).lerp(C('#7a6a40'), n * 0.3); }
      else if (reg === 'industrial') cc.set('#7c7a6c').lerp(C('#6b6b5a'), n);
      else cc.set('#6b8040').lerp(C('#87925a'), n);
      col.push(cc.r, cc.g, cc.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const t = TX.ground(); t.repeat.set(300, 300);
    if (HD.on) { const C2 = g.attributes.color, cc2 = new THREE.Color(); for (let i = 0; i < C2.count; i++) { cc2.fromBufferAttribute(C2, i); const l = (cc2.r + cc2.g + cc2.b) / 3; const snow = l > 0.85; if (!snow) { cc2.lerp(new THREE.Color(1, 1, 1), 0.55); cc2.multiplyScalar(1.05); } C2.setXYZ(i, cc2.r, cc2.g, cc2.b); } }
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: t, roughness: 1, normalMap: (() => { const n = normalTex('ground', 1); n.repeat.set(300, 300); return n; })(), normalScale: new THREE.Vector2(0.7, 0.7) }));
    if (HD.on) HD.apply(m.material, 'ground', { repeat: [650, 650], normalScale: 1.0 });
    m.receiveShadow = true; this.group.add(m); this.terrain = m;
  }

  buildRoads() {
    const road = new Geo(), walk = new Geo(), mark = new Geo(), gray = C('#ffffff'), wc = C('#cfc8b8'), white = C('#f4f4f0'), yellow = C('#e8c040');
    const L = LINES, lo = L[0], hi = L[L.length - 1];
    // graph nodes
    const idx = (i, j) => i * L.length + j;
    for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) this.nodes.push({ x: L[i], z: L[j], n: [] });
    const link = (a, b) => { this.nodes[a].n.push(b); this.nodes[b].n.push(a); this.edges.push([a, b]); };
    for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) { if (i + 1 < L.length) link(idx(i, j), idx(i + 1, j)); if (j + 1 < L.length) link(idx(i, j), idx(i, j + 1)); }
    const y = 0.03;
    // vertical roads (along z at x=L[i]) and horizontal (along x at z=L[j])
    for (const v of L) {
      const w = roadW(v) / 2, len = hi - lo;
      road.quad([v - w, y, hi], [v + w, y, hi], [v + w, y, lo], [v - w, y, lo], [0, 1, 0], [[0, 0], [w / 6, 0], [w / 6, len / 12], [0, len / 12]], gray);
      road.quad([lo, y + 0.002, v + w], [hi, y + 0.002, v + w], [hi, y + 0.002, v - w], [lo, y + 0.002, v - w], [0, 1, 0], [[0, 0], [len / 12, 0], [len / 12, w / 6], [0, w / 6]], gray);
      this.roads.push({ x0: v - w, x1: v + w, z0: lo, z1: hi }, { x0: lo, x1: hi, z0: v - w, z1: v + w });
      // sidewalks and dashed centre lines (skip across intersections)
      for (let k = 0; k < L.length - 1; k++) {
        const a = L[k] + roadW(L[k]) / 2, b = L[k + 1] - roadW(L[k + 1]) / 2, sy = 0.1, sw = SIDEWALK;
        for (const s of [-1, 1]) {
          const e0 = v + s * w, e1 = v + s * (w + sw);
          walk.quad([Math.min(e0, e1), sy, b], [Math.max(e0, e1), sy, b], [Math.max(e0, e1), sy, a], [Math.min(e0, e1), sy, a], [0, 1, 0], [[0, 0], [1, 0], [1, (b - a) / 4], [0, (b - a) / 4]], wc);
          walk.quad([a, sy, Math.max(e0, e1)], [b, sy, Math.max(e0, e1)], [b, sy, Math.min(e0, e1)], [a, sy, Math.min(e0, e1)], [0, 1, 0], [[0, 0], [(b - a) / 4, 0], [(b - a) / 4, 1], [0, 1]], wc);
        }
        const isRing = Math.abs(v) === 780, mc = isRing ? yellow : white;
        for (let p = a + 2; p < b - 4; p += 9) {
          mark.quad([v - 0.12, y + 0.01, p + 4], [v + 0.12, y + 0.01, p + 4], [v + 0.12, y + 0.01, p], [v - 0.12, y + 0.01, p], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], mc);
          mark.quad([p, y + 0.01, v + 0.12], [p + 4, y + 0.01, v + 0.12], [p + 4, y + 0.01, v - 0.12], [p, y + 0.01, v - 0.12], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], mc);
        }
        // zebra crossings near intersections in town
        if (Math.abs(v) < 650) for (let q = 0; q < 6; q++) {
          const zz = a + 1 + q * 0; const off = -w + 1 + q * (2 * w - 2) / 6;
          mark.quad([v + off, y + 0.012, a + 3], [v + off + 0.9, y + 0.012, a + 3], [v + off + 0.9, y + 0.012, a + 0.5], [v + off, y + 0.012, a + 0.5], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], white);
        }
      }
    }
    // mountain road (follows terrain)
    const mr = MOUNTAIN_ROAD, mw = 5;
    let prev = null;
    for (let i = 0; i < mr.length; i++) {
      const [x, z] = mr[i], nx = mr[Math.min(i + 1, mr.length - 1)], px = mr[Math.max(i - 1, 0)];
      const dx = nx[0] - px[0], dz = nx[1] - px[1], l = Math.hypot(dx, dz), ox = -dz / l * mw, oz = dx / l * mw;
      const hh = height(x, z) + 0.08, cur = [[x - ox, hh, z - oz], [x + ox, hh, z + oz]];
      if (prev) road.quad(prev[0], prev[1], cur[1], cur[0], [0, 1, 0], [[0, 0], [1, 0], [1, 2], [0, 2]], gray);
      prev = cur;
    }
    const base = this.nodes.findIndex(n => n.x === 50 && n.z === 780); let last = base;
    for (let i = 1; i < mr.length; i++) { this.nodes.push({ x: mr[i][0], z: mr[i][1], n: [], mountain: true }); link(last, this.nodes.length - 1); last = this.nodes.length - 1; }
    this.group.add(road.mesh(this.mats.road, false, true), walk.mesh(this.mats.walk, false, true), mark.mesh(this.mats.mark, false, false));
  }

  buildRiver() {
    const g = new THREE.PlaneGeometry(1600, 34, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2f5866, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.92 }));
    m.position.set(-50, 0.06, RIVER_Z); this.group.add(m); this.water = m;
    if (HD.on) { this.group.remove(m); this.water = null; this.hdWater = HD.water(1600, 34, new THREE.Vector3(-50, 0.08, RIVER_Z), new THREE.Vector3(0.6, 0.6, 0.3).normalize()); this.group.add(this.hdWater); }
    // bridge railings where roads cross
    const det = new Geo(), rc = C('#9a958a');
    for (const v of LINES) if (v > -780 && v < 780) {
      const w = roadW(v) / 2;
      for (const s of [-1, 1]) { det.box(v + s * (w + 0.3), 0.6, RIVER_Z, 0.4, 1.2, 40, rc); this.addCollider(v + s * w + s * 0.1, RIVER_Z - 20, v + s * w + s * 0.5, RIVER_Z + 20, 1.2); }
    }
    this.detailGeo = det;
  }

  // -------------------------------------------------------------------------
  buildPOI(p) {
    const det = this.detailGeo, r = this.r;
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2;
    this.reserved.push([x0 - 2, z0 - 2, x1 + 2, z1 + 2]);
    const gy = p.mountain ? height(p.x, p.z) : 0;
    p.y = gy;
    // which side faces the nearest road (front door)
    const nearest = (v) => LINES.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
    const lx = nearest(p.x), lz = nearest(p.z);
    const front = p.mountain ? 'w' : (Math.abs(lz - p.z) - p.d / 2 < Math.abs(lx - p.x) - p.w / 2 ? (lz > p.z ? 's' : 'n') : (lx > p.x ? 'e' : 'w'));
    p.front = front;
    const fdir = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[front];
    p.entrance = { x: p.x + fdir[0] * (p.w / 2 + 3) * (front === 'e' || front === 'w' ? 1 : 0) + 0, z: p.z + fdir[1] * (p.d / 2 + 3) * (front === 'n' || front === 's' ? 1 : 0) };
    if (front === 'e' || front === 'w') p.entrance = { x: p.x + fdir[0] * (p.w / 2 + 3), z: p.z };
    p.inside = { x: p.x, z: p.z };

    if (p.type === 'open') return this.buildOpen(p);
    const h = p.type === 'int' ? 5 : (p.id === 'mall' ? 18 : 12 + r.int(0, 6));
    const col = C(p.color);
    if (p.type === 'bld') {
      const geo = this.fac(p.brick ? 'brick' : this.poiKind(p)); geo.walls(p.x, gy, p.z, p.w, h, p.d, HD.on && this.poiKind(p) === 'glass' ? C('#ffffff') : col);
      det.box(p.x, gy + h + 0.3, p.z, p.w + 0.6, 0.6, p.d + 0.6, C('#7a746a'));
      this.addCollider(x0, z0, x1, z1, h);
    } else this.buildInterior(p, h, col, gy);
    // sign above entrance
    if (p.sign) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(14, p.w * 0.7), 2.4), new THREE.MeshBasicMaterial({ map: TX.signTexture(p.name, p.sign) }));
      const off = 0.35;
      if (front === 's') { s.position.set(p.x, gy + h - 1.2, z1 + off); }
      if (front === 'n') { s.position.set(p.x, gy + h - 1.2, z0 - off); s.rotation.y = Math.PI; }
      if (front === 'e') { s.position.set(x1 + off, gy + h - 1.2, p.z); s.rotation.y = Math.PI / 2; }
      if (front === 'w') { s.position.set(x0 - off, gy + h - 1.2, p.z); s.rotation.y = -Math.PI / 2; }
      if (p.type === 'bld') s.position.y = gy + Math.min(h - 1.5, 8);
      this.group.add(s);
    }
    // parking spot near entrance
    this.parking.push({ x: p.entrance.x + (front === 'n' || front === 's' ? 8 : 0), z: p.entrance.z + (front === 'e' || front === 'w' ? 8 : 0), poi: p.id, yaw: front === 'n' || front === 's' ? Math.PI / 2 : 0 });
  }

  buildInterior(p, h, col, gy) {
    const det = this.detailGeo, geo = this.fac(p.brick ? 'brick' : this.poiKind(p)), t = 0.35, door = 3.2;
    if (HD.on && p.id === 'hospital') { col = C('#ffffff'); det.box(p.x, gy + h + 1.6, p.z, 4, 1.2, 0.3, C('#d82020')); det.box(p.x, gy + h + 1.6, p.z, 1.2, 4, 0.3, C('#d82020')); }
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2;
    // walls as thin boxes; front wall split by a door gap
    const wallBox = (ax, az, bx, bz) => {
      const cx = (ax + bx) / 2, cz = (az + bz) / 2, w = Math.abs(bx - ax) || t, d = Math.abs(bz - az) || t;
      geo.walls(cx, gy, cz, w, h, d, col); det.box(cx, gy + h + 0.15, cz, w + 0.1, 0.3, d + 0.1, C('#6a645a'));
      this.addCollider(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, h);
    };
    const f = p.front;
    const seg = (a0, a1, fixed, horiz) => { if (horiz) wallBox(a0, fixed - t / 2, a1, fixed + t / 2); else wallBox(fixed - t / 2, a0, fixed + t / 2, a1); };
    const sides = { n: [x0, x1, z0, true], s: [x0, x1, z1, true], w: [z0, z1, x0, false], e: [z0, z1, x1, false] };
    let doorPos = null;
    for (const [k, [a0, a1, fx, horiz]] of Object.entries(sides)) {
      if (k === f) { const m = (a0 + a1) / 2; seg(a0, m - door / 2, fx, horiz); seg(m + door / 2, a1, fx, horiz); doorPos = { m, fx, horiz }; }
      else seg(a0, a1, fx, horiz);
    }
    // floor + ceiling/roof
    det.box(p.x, gy + 0.06, p.z, p.w - 0.2, 0.12, p.d - 0.2, C(p.furn === 'club' ? '#1a1a22' : p.furn === 'warehouse' || p.furn === 'workshop' ? '#6a6a66' : '#b8a888'));
    det.box(p.x, gy + h - 0.1, p.z, p.w, 0.2, p.d, C('#d8d4cc'));
    det.box(p.x, gy + h + 0.4, p.z, p.w + 0.8, 0.4, p.d + 0.8, C(p.brick ? '#6a3a2a' : '#7a746a'));
    // door (hinged, auto opens)
    const dm = new THREE.Mesh(new THREE.BoxGeometry(door - 0.1, 2.8, 0.12), new THREE.MeshStandardMaterial({ color: p.brick ? 0x4a2c1a : 0x5a4030, roughness: 0.7 }));
    const pivot = new THREE.Group(); dm.position.x = (door - 0.1) / 2; dm.position.y = 1.4; dm.castShadow = true; pivot.add(dm);
    let dx, dz; if (doorPos.horiz) { dx = doorPos.m - door / 2; dz = doorPos.fx; } else { dx = doorPos.fx; dz = doorPos.m - door / 2; pivot.rotation.y = -Math.PI / 2; }
    pivot.position.set(dx, gy, dz); this.group.add(pivot);
    const dc = doorPos.horiz ? this.addCollider(doorPos.m - door / 2, doorPos.fx - 0.2, doorPos.m + door / 2, doorPos.fx + 0.2, 2.8, 'door') : this.addCollider(doorPos.fx - 0.2, doorPos.m - door / 2, doorPos.fx + 0.2, doorPos.m + door / 2, 2.8, 'door');
    this.doors.push({ pivot, base: pivot.rotation.y, open: 0, target: 0, collider: dc, x: doorPos.horiz ? doorPos.m : doorPos.fx, z: doorPos.horiz ? doorPos.fx : doorPos.m, poi: p.id, locked: false });
    this.interiors.push({ poi: p.id, x0, z0, x1, z1, h, y: gy, light: p.furn === 'club' ? 0xff40c0 : 0xffe6c0 });
    this.furnish(p, gy);
  }

  furnish(p, gy) {
    const det = this.detailGeo, r = rng(p.x * 31 + p.z * 17), x0 = p.x - p.w / 2 + 1.5, z0 = p.z - p.d / 2 + 1.5, W = p.w - 3, D = p.d - 3;
    const wood = C('#7a5536'), dark = C('#3a3a40'), white = C('#e8e8e8'), metal = C('#8a9098');
    const solid = (x, z, w, d, h, c, coll = true) => { det.box(x, gy + h / 2 + 0.1, z, w, h, d, c); if (coll) this.addCollider(x - w / 2, z - d / 2, x + w / 2, z + d / 2, gy + h); };
    p.stations = [];
    const station = (id, x, z, label) => p.stations.push({ id, x, z, label });
    switch (p.furn) {
      case 'police':
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = x0 + 5 + i * 9, z = z0 + 5 + j * 9; solid(x, z, 3, 1.5, 0.8, wood); det.box(x, gy + 1.2, z - 0.3, 0.8, 0.5, 0.05, dark); }
        solid(x0 + W - 3, z0 + D / 2, 4, D * 0.8, 0.15, C('#8b0000'), false);
        for (let k = 0; k < 6; k++) det.box(x0 + W - 1, gy + 1.5, z0 + 3 + k * 1.2, 0.08, 3, 0.08, metal);
        solid(x0 + 3, z0 + D - 2, 6, 1.2, 2.2, C('#5a6a7a')); // lockers
        station('files', x0 + 5, z0 + 5, 'Police records');
        det.box(x0 + 14, gy + 1.8, z0 + D - 0.4, 5, 2.4, 0.1, C('#8a6a4a'));
        break;
      case 'hospital':
        for (let i = 0; i < 4; i++) { solid(x0 + 4 + i * 8, z0 + 3, 2, 3.5, 0.7, white); det.box(x0 + 4 + i * 8, gy + 0.9, z0 + 1.6, 1.9, 0.4, 0.6, C('#cfe0f0')); }
        solid(p.x, z0 + D - 2, 8, 1.2, 1.1, C('#d0d8e0')); station('reception', p.x, z0 + D - 3.5, 'Reception');
        break;
      case 'home':
        solid(x0 + 2, z0 + 2.2, 2.2, 4, 0.6, C('#6a7a9a')); // bed
        solid(x0 + W - 2, z0 + 1, 3, 1, 0.8, wood); det.box(x0 + W - 2, gy + 1.15, z0 + 1, 0.9, 0.6, 0.05, dark); // desk+laptop
        solid(p.x, z0 + D - 1.2, 4, 1.4, 0.7, C('#8a4a3a')); // sofa
        solid(x0 + 1, z0 + D - 1, 1.5, 1.5, 1.8, wood); // cupboard
        station('bed', x0 + 2, z0 + 4.8, 'Sleep (skip time)'); station('wardrobe', x0 + 2.5, z0 + D - 1, 'Wardrobe'); station('laptop', x0 + W - 2, z0 + 2.2, 'Laptop');
        det.box(p.x, gy + 1.7, z0 + D + 0.95, 3.2, 1.6, 0.06, C('#6a4a2c')); det.box(p.x, gy + 1.7, z0 + D + 0.91, 2.9, 1.35, 0.03, C('#c8b08a')); // empire board (map, photos, cash)
        for (let k = 0; k < 6; k++) det.box(p.x - 1.1 + (k % 3) * 1.1, gy + 1.95 - Math.floor(k / 3) * 0.6, z0 + D + 0.88, 0.5, 0.38, 0.02, C(['#e8e2d0', '#d84a3a', '#e8e2d0', '#4a8a4a', '#e8e2d0', '#d8b84a'][k]));
        station('empire', p.x, z0 + D - 0.6, 'Empire Board');
        break;
      case 'cafe':
        p.seats = [];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
          const x = x0 + 2.5 + i * (W - 4) / 2, z = z0 + 2.5 + j * 4; solid(x, z, 1.2, 1.2, 0.75, wood);
          for (const sd of [-1, 1]) { det.box(x, gy + 0.25, z + sd * 1.05, 0.5, 0.45, 0.5, C('#5a3a20')); p.seats.push({ x, z: z + sd * 0.95, yaw: sd < 0 ? 0 : Math.PI, y: gy }); } // stools
        }
        solid(p.x, z0 + D - 0.8, W * 0.6, 1, 1.1, C('#5a3a2a')); station('counter', p.x, z0 + D - 2, 'Order chiya (Rs 30)');
        break;
      case 'hotel':
        solid(p.x, z0 + D - 3, 10, 1.4, 1.1, wood); station('reception', p.x, z0 + D - 5, 'Reception');
        for (let i = 0; i < 4; i++) solid(x0 + 3 + i * 9, z0 + 4, 3, 1.4, 0.7, C('#7a2a2a'));
        det.box(p.x, gy + 4, p.z, 3, 0.3, 3, C('#ffe0a0'));
        break;
      case 'club':
        solid(p.x, z0 + D - 1.2, 8, 1.2, 1.2, C('#20202a')); det.box(p.x, gy + 0.16, p.z - 2, 10, 0.05, 8, C('#5010a0'));
        for (let i = 0; i < 4; i++) det.box(x0 + 2 + i * (W - 4) / 3, gy + 4.4, p.z, 0.6, 0.6, 0.6, C(['#ff2080', '#20c0ff', '#ffe020', '#80ff40'][i]));
        station('bar', p.x, z0 + D - 2.5, 'Bar counter');
        break;
      case 'warehouse': case 'barn':
        for (let i = 0; i < 18; i++) { const w = 1.5 + r() * 1.5; solid(x0 + 2 + r() * (W - 4), z0 + 2 + r() * (D - 6), w, w, w, C(r() < 0.5 ? '#8a6a3a' : '#6a7a5a')); }
        station('office', x0 + W - 3, z0 + D - 2, 'Office desk');
        break;
      case 'workshop':
        solid(p.x - 4, p.z, 4.5, 2, 1.2, C('#3a5a8a')); solid(x0 + 1, p.z, 1, D * 0.6, 1, metal); station('bench', x0 + 2, p.z, 'Tool bench');
        break;
      case 'showroom':
        station('dealer', p.x, z0 + D - 2, 'Buy vehicles'); solid(p.x, z0 + D - 0.8, 5, 1, 1, white);
        break;
      case 'office':
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) solid(x0 + 4 + i * 7, z0 + 4 + j * 7, 2.5, 1.4, 0.8, wood);
        station('archive', x0 + W - 2, z0 + 2, 'Newspaper archive'); solid(x0 + W - 1, z0 + 4, 1, 6, 2.2, C('#6a5a4a'));
        break;
    }
  }

  buildOpen(p) {
    const det = this.detailGeo, r = rng(p.x * 7 + p.z * 13), gy = p.y || 0;
    const stone = C('#b8a890'), red = C('#8a3a2a'), wood = C('#5a3a20'), gold = C('#c8a040');
    if (p.id === 'square' || p.id === 'temple' || p.id === 'market' || p.id === 'viewpoint') {
      const pave = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d), new THREE.MeshStandardMaterial({ map: TX.paving(), color: p.id === 'temple' || p.id === 'market' ? 0xc89878 : 0xd8d0c0 }));
      pave.material.map.repeat.set(p.w / 4, p.d / 4);
      if (HD.on) { pave.material.color.set(p.id === 'temple' || p.id === 'market' ? 0xd8b8a0 : 0xffffff); HD.apply(pave.material, p.id === 'temple' || p.id === 'market' ? 'brick_newari' : 'paving', { repeat: [p.w / 2.5, p.d / 2.5], normalScale: 1.2 }); } pave.rotation.x = -Math.PI / 2; pave.position.set(p.x, gy + 0.08, p.z); pave.receiveShadow = true; this.group.add(pave);
    }
    if (p.id === 'square') { // statue on plinth + fountain ring
      det.box(p.x, 1, p.z, 6, 2, 6, stone); det.box(p.x, 3.5, p.z, 1.2, 3, 1.2, C('#6a6a5a')); det.geom(new THREE.SphereGeometry(0.7, 10, 8), mat4(p.x, 5.5, p.z), C('#6a6a5a'));
      this.addCollider(p.x - 3, p.z - 3, p.x + 3, p.z + 3, 2);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, bx = p.x + Math.cos(a) * 20, bz = p.z + Math.sin(a) * 20; det.box(bx, 0.22, bz, 1.6, 0.44, 0.6, stone); this.benches.push({ x: bx, z: bz, yaw: Math.atan2(p.x - bx, p.z - bz), y: 0 }); }
    }
    if (p.id === 'temple') this.pagoda(p.x, p.z, 3, 9);
    if (p.id === 'temple') { this.pagoda(p.x + 22, p.z - 20, 2, 5); this.stupa(p.x - 22, p.z + 18); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const x = p.x + Math.cos(a) * 12, z = p.z + Math.sin(a) * 12; this.spots.push({ x, z, yaw: Math.atan2(p.x - x, p.z - z), act: 'pray', poi: 'temple' }); } }
    if (p.id === 'market') {
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
        if (r() < 0.2) continue; const x = p.x - 25 + i * 10, z = p.z - 22 + j * 14;
        det.box(x, 0.5, z, 4, 1, 2.5, wood); this.addCollider(x - 2, z - 1.25, x + 2, z + 1.25, 1);
        const cc = C(['#c83030', '#3060c8', '#e0a020', '#30a060', '#c060a0'][Math.floor(r() * 5)]);
        det.box(x, 2.4, z, 4.6, 0.1, 3.2, cc); for (const sx of [-2, 2]) for (const sz of [-1.4, 1.4]) det.box(x + sx, 1.2, z + sz, 0.1, 2.4, 0.1, wood);
        det.box(x, 1.15, z, 3.6, 0.3, 2, C(['#e07030', '#a0c040', '#e0d040', '#c04040'][Math.floor(r() * 4)]));
        this.spots.push({ x, z: z - 1.9, yaw: Math.PI, act: 'chat', poi: 'market' }, { x: x + (r() - 0.5) * 2, z: z + 2.2, yaw: Math.PI, act: 'browse', poi: 'market' });
      }
    }
    if (p.id === 'buspark') {
      const pave = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d), this.mats.road); pave.rotation.x = -Math.PI / 2; pave.position.set(p.x, 0.04, p.z); this.group.add(pave);
      det.box(p.x, 3, p.z - 20, 30, 0.3, 6, C('#3a6a8a')); for (let i = 0; i < 4; i++) det.box(p.x - 14 + i * 9.3, 1.5, p.z - 20, 0.3, 3, 0.3, C('#666'));
      for (let i = 0; i < 8; i++) this.spots.push({ x: p.x - 13 + i * 3.5, z: p.z - 19, yaw: 0, act: r() < 0.5 ? 'phone' : 'chat', poi: 'buspark' });
    }
    if (p.id === 'fuel') {
      det.box(p.x, 5, p.z, 24, 0.6, 14, C('#d02020')); for (const sx of [-10, 10]) for (const sz of [-5, 5]) det.box(p.x + sx, 2.5, p.z + sz, 0.5, 5, 0.5, C('#e8e8e8'));
      for (const sx of [-5, 5]) { det.box(p.x + sx, 0.8, p.z, 1, 1.6, 0.6, C('#f0f0f0')); this.addCollider(p.x + sx - 0.5, p.z - 0.3, p.x + sx + 0.5, p.z + 0.3, 1.6); }
      det.box(p.x + 14, 2, p.z + 10, 8, 4, 6, C('#e8e0d0')); this.addCollider(p.x + 10, p.z + 7, p.x + 18, p.z + 13, 4);
    }
    if (p.id === 'park') for (let i = 0; i < 10; i++) { const x = p.x - 50 + r() * 100, z = p.z - 50 + r() * 100; det.box(x, 0.42, z, 2, 0.08, 0.6, wood); det.box(x, 0.2, z - 0.25, 1.8, 0.4, 0.08, wood); det.box(x, 0.75, z - 0.3, 2, 0.5, 0.06, wood); this.benches.push({ x: x - 0.5, z: z + 0.05, yaw: 0, y: 0 }, { x: x + 0.5, z: z + 0.05, yaw: 0, y: 0 }); }
    if (p.id === 'village') {
      for (let i = 0; i < 9; i++) { const x = p.x - 35 + (i % 3) * 30 + r() * 6, z = p.z - 25 + Math.floor(i / 3) * 22 + r() * 4; this.ruralHouse(x, z, r); }
    }
    if (p.id === 'viewpoint') {
      det.box(p.x, gy + 0.5, p.z + 14, 30, 1, 0.3, wood); this.addCollider(p.x - 15, p.z + 13.8, p.x + 15, p.z + 14.2, gy + 1.2);
      this.flagLine(p.x - 15, gy + 6, p.z - 10, p.x + 15, gy + 6, p.z - 10);
      this.photoSpots.push({ x: p.x, z: p.z + 10, name: 'Himalaya panorama' });
    }
  }

  pagoda(x, z, tiers, base) {
    const det = this.detailGeo, brick = C('#8a3a2a'), roof = C('#5a3a28'), gold = C('#c8a040');
    let y = 0;
    for (let k = 0; k < 3; k++) { const s = base + 6 - k * 2; det.box(x, y + 0.5, z, s, 1, s, C('#b8a890')); y += 1; }
    this.addCollider(x - base / 2 - 3, z - base / 2 - 3, x + base / 2 + 3, z + base / 2 + 3, 3);
    let s = base;
    for (let t = 0; t < tiers; t++) {
      const h = 3.2 - t * 0.3; det.box(x, y + h / 2, z, s, h, s, brick); y += h;
      const rg = new THREE.ConeGeometry(s * 0.95, 2.2, 4, 1, true); det.geom(rg, mat4(x, y + 1.0, z, Math.PI / 4), roof);
      det.box(x, y + 0.05, z, s * 1.3, 0.1, s * 1.3, roof);
      y += 1.6; s *= 0.68;
    }
    det.geom(new THREE.ConeGeometry(0.5, 2.5, 8), mat4(x, y + 1.2, z), gold);
    this.addCollider(x - base / 2, z - base / 2, x + base / 2, z + base / 2, y);
  }
  stupa(x, z) {
    const det = this.detailGeo;
    det.box(x, 0.6, z, 10, 1.2, 10, C('#e8e4d8'));
    det.geom(new THREE.SphereGeometry(4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat4(x, 1.2, z), C('#f4f2ec'));
    det.box(x, 6, z, 2.2, 1.6, 2.2, C('#d8c070'));
    det.geom(new THREE.ConeGeometry(1.1, 4, 4), mat4(x, 8.8, z, Math.PI / 4), C('#c8a040'));
    this.addCollider(x - 5, z - 5, x + 5, z + 5, 8);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; this.flagLine(x, 10, z, x + Math.cos(a) * 14, 1.5, z + Math.sin(a) * 14); }
  }
  ruralHouse(x, z, r) {
    const det = this.detailGeo, w = 6 + r() * 3, d = 5 + r() * 2, h = 4 + r() * 2, gy = height(x, z);
    this.brickGeo.walls(x, gy, z, w, h * 0.45, d, C('#a8563a'), 3, 2.5);
    this.brickGeo.walls(x, gy + h * 0.45, z, w, h * 0.55, d, C('#e8dcc0'), 3, 2.5);
    const rg = new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.2, 4); det.geom(rg, mat4(x, gy + h + 1.1, z, Math.PI / 4, w / Math.max(w, d), 1, d / Math.max(w, d)), C('#6a5a4a'));
    this.addCollider(x - w / 2, z - d / 2, x + w / 2, z + d / 2, gy + h);
  }

  // secondary streets & old-town lanes inside the big blocks, plus a winding village road,
  // so the town reads like a real city rather than a perfect grid
  buildLanes() {
    const L = LINES, r = rng(this.seed + 7), lane = new Geo(), stone = new Geo(), col = C('#ffffff'), pave = C('#c8b8a0');
    this.lanes = [];
    const add = (x0, z0, x1, z1, w, oldtown) => {
      const g = oldtown ? stone : lane, y = 0.035;
      if (Math.abs(x1 - x0) < 0.01) { g.quad([x0 - w / 2, y, z1], [x0 + w / 2, y, z1], [x0 + w / 2, y, z0], [x0 - w / 2, y, z0], [0, 1, 0], [[0, 0], [w / 6, 0], [w / 6, (z1 - z0) / 12], [0, (z1 - z0) / 12]], oldtown ? pave : col); this.reserved.push([x0 - w / 2 - 1.5, z0, x0 + w / 2 + 1.5, z1]); }
      else { g.quad([x0, y, z0 + w / 2], [x1, y, z0 + w / 2], [x1, y, z0 - w / 2], [x0, y, z0 - w / 2], [0, 1, 0], [[0, 0], [(x1 - x0) / 12, 0], [(x1 - x0) / 12, w / 6], [0, w / 6]], oldtown ? pave : col); this.reserved.push([x0, z0 - w / 2 - 1.5, x1, z0 + w / 2 + 1.5]); }
      this.lanes.push({ x0, z0, x1, z1, w });
    };
    for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < L.length - 1; j++) {
      const a0 = L[i] + roadW(L[i]) / 2, a1 = L[i + 1] - roadW(L[i + 1]) / 2, b0 = L[j] + roadW(L[j]) / 2, b1 = L[j + 1] - roadW(L[j + 1]) / 2;
      const cx = (a0 + a1) / 2, cz = (b0 + b1) / 2, reg = regionAt(cx, cz).id;
      if (a1 - a0 < 120 || reg === 'mountain' || reg === 'highway' || (reg === 'rural' && Math.abs(cz - RIVER_Z) < 120)) continue;
      if (this.isReserved(cx - 40, cz - 40, cx + 40, cz + 40) && reg !== 'oldtown') continue;
      const old = reg === 'oldtown', w = old ? 4.5 : 7;
      // a lane across the block (sometimes ending half-way = T-junction / dead end)
      if (r() < 0.85) { const x = cx + (r() - 0.5) * 50, end = r() < 0.3 ? cz + (r() - 0.5) * 30 : b1; add(x, b0, x, end, w, old); }
      if (r() < 0.6) { const z = cz + (r() - 0.5) * 50, start = r() < 0.3 ? cx + (r() - 0.5) * 30 : a0; add(start, z, a1, z, w, old); }
      if (old && r() < 0.7) { const x = a0 + (a1 - a0) * (0.2 + r() * 0.15); add(x, b0, x, cz, 3.5, true); } // narrow galli
    }
    // winding road from the village down to the river bridge
    const pts = []; for (let t = 0; t <= 1.0001; t += 0.04) pts.push([POI.village.x + 40 + (POI.bridge.x - POI.village.x - 40) * t + Math.sin(t * 9) * 25, POI.village.z - 30 + (RIVER_Z - 30 - POI.village.z + 30) * t + Math.sin(t * 5) * 12]);
    let prev = null;
    for (let k = 0; k < pts.length; k++) {
      const [x, z] = pts[k], n = pts[Math.min(k + 1, pts.length - 1)], p = pts[Math.max(k - 1, 0)], dx = n[0] - p[0], dz = n[1] - p[1], l = Math.hypot(dx, dz) || 1, ox = -dz / l * 3.5, oz = dx / l * 3.5;
      const cur = [[x - ox, 0.04, z - oz], [x + ox, 0.04, z + oz]];
      if (prev) lane.quad(prev[0], prev[1], cur[1], cur[0], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], col);
      prev = cur;
    }
    this.villageRoad = pts;
    this.group.add(lane.mesh(this.mats.road, false, true), stone.mesh(this.mats.walk, false, true));
  }

  buildBlocks() {
    const L = LINES, r = this.r, det = this.detailGeo;
    const neon = new Geo(); this.neonGeo = neon;
    const shopNames = ['Sharma Kirana Pasal', 'Himalayan Momo House', 'Everest Mobile Centre', 'Lumbini Sweets', 'Annapurna Hardware', 'Gurkha Tailors', 'New Bhojanalaya', 'Sagun Fancy Store', 'Rara Books', 'Makalu Pharmacy', 'Tamang Thakali Kitchen', 'Sunrise Photo Studio', 'Phewa Electronics', 'Mustang Coffee', 'Gorkha Bakery', 'Shrestha Jewellers'];
    let shopIdx = 0;
    for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < L.length - 1; j++) {
      const bx0 = L[i] + roadW(L[i]) / 2 + SIDEWALK + 1, bx1 = L[i + 1] - roadW(L[i + 1]) / 2 - SIDEWALK - 1;
      const bz0 = L[j] + roadW(L[j]) / 2 + SIDEWALK + 1, bz1 = L[j + 1] - roadW(L[j + 1]) / 2 - SIDEWALK - 1;
      const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, reg = regionAt(cx, cz).id;
      if (Math.abs(cz - RIVER_Z) < 120 && reg === 'rural') { this.fields(bx0, bz0, bx1, bz1); continue; }
      const style = { central: [26, 0.9], entertainment: [24, 0.85], oldtown: [12, 0.92], residential: [17, 0.8], industrial: [42, 0.75], rural: [40, 0.18], highway: [30, 0.35], mountain: [40, 0.1] }[reg];
      const [lot, fill] = style;
      const nx = Math.max(1, Math.floor((bx1 - bx0) / lot)), nz = Math.max(1, Math.floor((bz1 - bz0) / lot));
      const lw = (bx1 - bx0) / nx, ld = (bz1 - bz0) / nz;
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        const edge = a === 0 || b === 0 || a === nx - 1 || b === nz - 1;
        if (!edge && reg !== 'industrial' && reg !== 'rural' && r() < 0.65) continue; // courtyards / backyards
        if (r() > fill) { if (r() < 0.5) this.treeSpots.push([bx0 + (a + 0.5) * lw, bz0 + (b + 0.5) * ld]); continue; }
        const m = reg === 'oldtown' ? 0.6 : reg === 'central' ? 1.5 : 2;
        const x0 = bx0 + a * lw + m, x1 = bx0 + (a + 1) * lw - m, z0 = bz0 + b * ld + m, z1 = bz0 + (b + 1) * ld - m;
        if (this.isReserved(x0, z0, x1, z1)) continue;
        const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
        let h, col, geo = this.wallGeo, bay = 4, fl = 3.2, kind = 'modern';
        const PAINT = ['#e8b44a', '#e88a7a', '#8ac0e0', '#b8d878', '#f0d8a0', '#d8a0d8', '#f4f0e8', '#f0a050', '#a0d0c0'];
        if (reg === 'central') { h = 9 + r() * 28; col = C(r.pick(['#d8d0c0', '#c8ccd0', '#e0d8c8', '#b8c0c8', '#d0c0a8'])); bay = 3.2; kind = h > 22 ? (r() < 0.55 ? 'glass' : 'apartment') : (r() < 0.5 ? 'modern' : 'apartment'); }
        else if (reg === 'entertainment') { h = 8 + r() * 16; col = C(r.pick(['#3a3040', '#d8c8b8', '#5a4a5a', '#c8b8d8'])); kind = r() < 0.4 ? 'glass' : r() < 0.7 ? 'painted' : 'modern'; }
        else if (reg === 'oldtown') { h = 7 + r() * 6; col = C(r.pick(['#a8503a', '#9a4632', '#b05a40', '#8e4030'])); geo = this.brickGeo; bay = 3; fl = 2.8; kind = 'brick'; }
        else if (reg === 'residential') { h = 6 + r() * 7; col = C(r.pick(['#e8c48a', '#a8c4d8', '#e8a8a0', '#c8d890', '#f0e0b0', '#d8b8e0', '#f4f0e8'])); bay = 3.5; fl = 3; kind = h >= 11 ? 'apartment' : r() < 0.6 ? 'painted' : 'block'; }
        else if (reg === 'industrial') { h = 7 + r() * 6; col = C(r.pick(['#9aa0a6', '#8a8a80', '#a8a090', '#7a8a9a'])); bay = 8; fl = 5; kind = 'industrial'; }
        else { if (reg === 'rural' || reg === 'mountain' || r() < 0.6) { this.ruralHouse(x, z, r); continue; } h = 5 + r() * 3; col = C('#d8d0c0'); kind = r() < 0.5 ? 'block' : 'painted'; }
        h = Math.round(h / fl) * fl || fl;
        if (HD.on) {   // each building its own look: paint colour / block grey / glass tint, optional shop floor
          if (kind === 'painted') col = C(r.pick(PAINT));
          else if (kind === 'block') col = C(r.pick(['#ffffff', '#ece8e0', '#dcdcd4']));
          else if (kind === 'glass') col = C(r.pick(['#ffffff', '#d8f0ff', '#e4ffe8', '#fff0dc', '#e0e4ff']));
          else if (kind === 'apartment') col = C(r.pick(['#ffffff', '#fff4e0', '#e8f4ff', '#f8e8e8', '#eef8e4']));
          const shop = h >= fl * 2 && (reg === 'central' || reg === 'oldtown' || reg === 'residential' || reg === 'entertainment') && kind !== 'glass' && r() < 0.5;
          if (shop) { this.fac('shop').walls(x, 0, z, w, fl, d, C('#ffffff'), Math.max(3, bay), fl); this.fac(kind).walls(x, fl, z, w, h - fl, d, col, bay, fl); }
          else this.fac(kind).walls(x, 0, z, w, h, d, col, bay, fl);
          if (kind === 'apartment') for (let f = fl * (shop ? 2 : 1); f < h - 0.5; f += fl) det.box(x, f - 0.05, z1 + 0.45, w * 0.92, 0.16, 0.9, C('#e8e6e0'));   // balcony slabs
          if (kind === 'glass') { det.box(x, h + 1.2, z, w * 0.7, 2.4, d * 0.7, C('#5a646e')); if (h > 28) det.box(x, h + 6, z, 0.25, 8, 0.25, C('#8a8a8a')); }
          if (kind === 'block' && r() < 0.7) for (let k = 0; k < 4; k++) det.box(x0 + 0.5 + (k % 2) * (w - 1), h + 1, z0 + 0.5 + Math.floor(k / 2) * (d - 1), 0.12, 2, 0.12, C('#5a5a5a'));
        } else geo.walls(x, 0, z, w, h, d, col, bay, fl);
        this.addCollider(x0, z0, x1, z1, h);
        // roofs and region-specific details
        if (reg === 'industrial') { const rg = new THREE.CylinderGeometry(0.01, d * 0.6, 2.5, 4, 1); det.geom(rg, mat4(x, h + 1.2, z, Math.PI / 4, w / d * 1.0, 1, 1), C('#6a7078')); }
        else det.box(x, h + 0.25, z, w + 0.3, 0.5, d + 0.3, C(reg === 'oldtown' ? '#5a3a28' : '#8a847a'));
        if (reg === 'residential' && r() < 0.6) for (let k = 0; k < 4; k++) det.box(x0 + 0.5 + (k % 2) * (w - 1), h + 1, z0 + 0.5 + Math.floor(k / 2) * (d - 1), 0.12, 2, 0.12, C('#5a5a5a')); // rooftop rebar (very Nepali)
        if (reg === 'residential' && r() < 0.5) det.box(x, h + 1.5, z + d / 2 - 1, 1.2, 1.2, 1.2, C('#2a2a2a')); // water tank
        if (reg === 'oldtown') { det.box(x, h * 0.6, z + d / 2 + 0.4, w, 0.25, 0.8, C('#4a2c1a')); det.box(x, h * 0.6, z - d / 2 - 0.4, w, 0.25, 0.8, C('#4a2c1a')); }
        if (reg === 'entertainment') neon.box(x, h * (0.3 + r() * 0.5), z + d / 2 + 0.15, w * 0.8, 0.3, 0.1, C(r.pick(['#ff2a8a', '#2ad4ff', '#ffd42a', '#a02aff'])));
        if ((reg === 'central' || reg === 'oldtown' || reg === 'residential') && h < 20 && r() < 0.25 && shopIdx < 40) {
          // ground-floor shop sign on a street-facing side
          const name = shopNames[shopIdx++ % shopNames.length];
          const s = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.8, 9), 1.4), new THREE.MeshBasicMaterial({ map: TX.signTexture(name, r.pick(['#7a1f1f', '#1f4a7a', '#1f5a2a', '#6a3a10', '#4a1f6a'])) }));
          s.position.set(x, 3.6, z1 + 0.05); this.group.add(s);
        }
      }
    }
  }
  fields(x0, z0, x1, z1) { for (let i = 0; i < 30; i++) this.treeSpots.push([x0 + this.r() * (x1 - x0), z0 + this.r() * (z1 - z0) < RIVER_Z - 25 || true ? z0 + this.r() * (z1 - z0) : z0]); }

  buildTrees() {
    const r = this.r, spots = this.treeSpots;
    // forests on the hills
    for (let i = 0; i < 2600; i++) { const x = (r() - 0.5) * WORLD_SIZE * 0.95, z = (r() - 0.5) * WORLD_SIZE * 0.95; const d = Math.max(Math.abs(x), Math.abs(z)); if (d > 880 && height(x, z) < 150 && fbm(x / 200, z / 200) > 0.42) spots.push([x, z]); }
    // park + river banks
    for (let i = 0; i < 80; i++) spots.push([POI.park.x - 55 + r() * 110, POI.park.z - 55 + r() * 110]);
    for (let i = 0; i < 160; i++) { const x = -800 + r() * 1500; spots.push([x, RIVER_Z + (r() < 0.5 ? -22 : 22) + r() * 6]); }
    const keep = spots.filter(([x, z]) => !this.onRoad(x, z, 3) && Math.abs(z - RIVER_Z) > 18 && !this.isReserved(x - 1, z - 1, x + 1, z + 1));
    const n = Math.floor(keep.length * (G.settings?.trees ?? 1));
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 3, 6), new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }), n);
    const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.8, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), n);
    const pine = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 5, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), n);
    let np = 0, nl = 0; const cc = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const [x, z] = keep[i], y = height(x, z), s = 0.8 + r() * 0.7;
      trunk.setMatrixAt(i, mat4(x, y + 1.5 * s, z, 0, s, s, s));
      if (y > 20 || r() < 0.15) { pine.setMatrixAt(np, mat4(x, y + 4.5 * s, z, r() * 6, s, s * 1.2, s)); pine.setColorAt(np++, cc.setHSL(0.3 + r() * 0.05, 0.4, 0.18 + r() * 0.08)); }
      else { leaf.setMatrixAt(nl, mat4(x, y + 3.6 * s, z, r() * 6, s * 1.2, s, s * 1.2)); leaf.setColorAt(nl++, cc.setHSL(0.22 + r() * 0.08, 0.45, 0.22 + r() * 0.1)); }
      if (y < 5) this.addCollider(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 3);
    }
    pine.count = np; leaf.count = nl; this.leafMat = leaf.material;
    if (HD.on) { HD.windify(leaf.material, 0.22, 1.8); HD.windify(pine.material, 0.16, 2.5); }
    for (const m of [trunk, leaf, pine]) { m.castShadow = true; m.receiveShadow = true; this.group.add(m); }
  }
  // where procedural grass may grow: open ground, not roads, plazas, buildings, river or snow
  grassOK(x, z) {
    if (this.onRoad(x, z, 3.4) || Math.abs(z - RIVER_Z) < 19) return false;
    const pk = POI.park, inPark = Math.abs(x - pk.x) < pk.w / 2 - 2 && Math.abs(z - pk.z) < pk.d / 2 - 2;
    if (!inPark && this.isReserved(x - 0.3, z - 0.3, x + 0.3, z + 0.3)) return false;
    for (const p of POIS) if (p.type !== 'park' && p.id !== 'park' && p.id !== 'school' && Math.abs(x - p.x) < (p.w || 0) / 2 + 1 && Math.abs(z - p.z) < (p.d || 0) / 2 + 1) return false;
    const y = height(x, z); if (y > 120) return false;
    for (const c of this.query(x, z, 1)) if (c.on && x > c.x0 - 0.4 && x < c.x1 + 0.4 && z > c.z0 - 0.4 && z < c.z1 + 0.4) return false;
    return true;
  }
  // how thick grass grows here (0..1): fields, hills, parks and river banks are grassy; city verges only a little;
  // patches of bare earth in between follow a noise field
  grassDensity(x, z) {
    if (!this.grassOK(x, z)) return 0;
    const reg = regionAt(x, z).id;
    let base = { rural: 0.95, mountain: 0.85, highway: 0.55, residential: 0.3, industrial: 0.2, central: 0.12, entertainment: 0.12, oldtown: 0.1 }[reg] ?? 0.5;
    const pk = POI.park; if (Math.abs(x - pk.x) < pk.w / 2 && Math.abs(z - pk.z) < pk.d / 2) base = 1;
    if (Math.abs(z - RIVER_Z) < 45) base = Math.max(base, 0.9);
    const patch = fbm(x / 11, z / 11, 3) * 2.25, clump = Math.min(1, fbm(x / 2.5 + 40, z / 2.5, 2) * 2.4);   // fbm is about 0..0.44
    return base * Math.min(1, Math.max(0, (patch - 0.36) / 0.24)) * (0.55 + 0.45 * clump);
  }
  onRoad(x, z, pad = 0) { for (const r of this.roads) if (x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad) return true; return false; }

  buildLamps() {
    const pts = [];
    for (const v of LINES) { if (Math.abs(v) > 700) continue; for (let p = -640; p < 640; p += 36) { const o = roadW(v) / 2 + 1; pts.push([v + o, p, 1], [p, v + o, 0]); } }
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 5), new THREE.MeshStandardMaterial({ color: 0x40444a, roughness: 0.6, metalness: 0.5 }), pts.length);
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0x555555 });
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.15, 0.9), this.lampMat, pts.length);
    pts.forEach(([x, z, o], i) => { pole.setMatrixAt(i, mat4(x, 3, z)); head.setMatrixAt(i, mat4(x, 6, z, o ? Math.PI / 2 : 0)); this.lamps.push([x, z]); });
    this.group.add(pole, head);
  }

  buildPoles() {
    const poles = [], wire = [], r = rng(808);
    for (const v of LINES) {
      if (Math.abs(v) > 650) continue;
      for (const vertical of [true, false]) {
        let prev = null;
        for (let p = -640; p <= 640; p += 38) {
          if (LINES.some(l => Math.abs(l - p) < 9)) { prev = null; continue; }
          const o = -(roadW(v) / 2 + 1.2), x = vertical ? v + o : p, z = vertical ? p : v + o, lean = (r() - 0.5) * 0.06;
          poles.push([x, z, lean, vertical]);
          if (prev) for (let k = 0; k < 3 + (r() < 0.4 ? 3 : 0); k++) { // 3 main wires (+ tangled cable bundles)
            const y = 7.4 - k * 0.35 + (k > 2 ? -0.6 : 0), sag = 0.6 + k * 0.15 + r() * 0.4, n = 8;
            for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; const off = (k % 3 - 1) * 0.45;
              const P = (t) => [prev[0] + (x - prev[0]) * t + (vertical ? off : 0), y - Math.sin(t * Math.PI) * sag, prev[1] + (z - prev[1]) * t + (vertical ? 0 : off)];
              wire.push(...P(t0), ...P(t1)); }
          }
          prev = [x, z];
        }
      }
    }
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.9 }), poles.length);
    const bar = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x4a4a48, roughness: 0.7 }), poles.length);
    poles.forEach(([x, z, lean, vert], i) => { const m = mat4(x, 4, z); m.multiply(new THREE.Matrix4().makeRotationZ(lean)); pole.setMatrixAt(i, m); bar.setMatrixAt(i, mat4(x, 7.5, z, vert ? 0 : Math.PI / 2)); this.addCollider(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 8); });
    pole.castShadow = true; this.group.add(pole, bar);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    this.group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1a1a1a })));
  }

  flagLine(x0, y0, z0, x1, y1, z1) {
    // Buddhist prayer flags (lungta) — five colours
    const cols = ['#2a5ad0', '#f4f4f4', '#d02a2a', '#2aa04a', '#e8c020'].map(C), n = Math.max(6, Math.floor(Math.hypot(x1 - x0, z1 - z0) / 0.9));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, sag = Math.sin(t * Math.PI) * 1.2;
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - sag, z = z0 + (z1 - z0) * t;
      this.flagGeo.box(x, y - 0.25, z, 0.5, 0.5, 0.03, cols[i % 5]);
    }
  }
  buildFlags() {
    const r = this.r;
    for (let i = 0; i < 40; i++) { const x = 260 + r() * 380, z = -640 + r() * 380; this.flagLine(x, 8, z, x + 10 + r() * 10, 8, z + (r() - 0.5) * 8); }
  }

  placeCollectibles() {
    // 20 hidden "old Mahanagar coins" across regions + 8 photo spots
    const r = rng(this.seed + 99);
    while (this.collectibles.length < 20) {
      const x = (r() - 0.5) * 1500, z = (r() - 0.5) * 1500;
      if (this.onRoad(x, z, 1) || this.query(x, z, 2).size || this.isReserved(x - 2, z - 2, x + 2, z + 2)) continue;
      this.collectibles.push({ id: 'coin' + this.collectibles.length, x, z });
    }
    this.photoSpots.push({ x: POI.temple.x, z: POI.temple.z + 30, name: 'Bhairab temple' }, { x: POI.square.x, z: POI.square.z + 25, name: 'Durbar Chowk statue' }, { x: POI.bridge.x, z: POI.bridge.z - 25, name: 'Kaligandaki river' },
      { x: POI.market.x, z: POI.market.z + 30, name: 'Asan Tole market' }, { x: POI.village.x, z: POI.village.z, name: 'Gaunbesi rooftops' }, { x: POI.hotel.x, z: POI.hotel.z + 22, name: 'Himshikhar at night' }, { x: POI.cabin.x - 15, z: POI.cabin.z, name: 'Forest cabin' });
  }

  finish() {
    this.group.add(this.wallGeo.mesh(this.mats.wall), this.brickGeo.mesh(this.mats.brick), this.detailGeo.mesh(this.mats.plain), this.flagGeo.mesh(this.mats.plain, false, false));
    if (this.neonGeo.p.length) this.group.add(this.neonGeo.mesh(this.mats.glow, false, false));
    this.facMats = [];
    for (const [kind, geo] of Object.entries(this.facGeos || {})) {
      if (!geo.p.length) continue;
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, envMapIntensity: kind === 'glass' ? 1.5 : 1 });
      HD.apply(m, 'facade_' + kind, { metal: true, emissive: true, normalScale: 1.2 }); this.facMats.push(m);
      this.group.add(geo.mesh(m));
    }
    if (HD.on) {   // procedural instanced grass around the camera + volumetric cones under street lamps
      this.hdGrass = HD.grass(this); this.group.add(this.hdGrass.mesh);
      this.hdCones = HD.lampCones(this.lamps.map(([x, z]) => [x, z, height(x, z)])); this.group.add(this.hdCones.mesh);
    }
  }

  // night lighting for windows/lamps
  setNight(k) {
    if (this.mats.glass) this.mats.glass.emissiveIntensity = k * 0.9;
    this.mats.wall.emissiveIntensity = k * (HD.on ? 0.75 : 0.9); this.mats.brick.emissiveIntensity = k * (HD.on ? 0.75 : 0.9);
    for (const m of this.facMats || []) m.emissiveIntensity = k * 0.75;
    this.lampMat.color.setRGB(0.35 + k * 0.65, 0.33 + k * 0.55, 0.3 + k * 0.3);
    if (HD.on) this.lampMat.color.multiplyScalar(1 + k * 2.5);   // HDR emission so the lamps bloom
    this.hdCones?.set(k); this.nightK = k;
  }
  updateDoors(dt, actors) {
    for (const d of this.doors) {
      let near = false;
      if (!d.locked) for (const a of actors) { if (Math.abs(a.x - d.x) < 3.2 && Math.abs(a.z - d.z) < 3.2) { near = true; break; } }
      d.target = near ? 1 : 0;
      d.open += (d.target - d.open) * Math.min(1, dt * 6);
      d.pivot.rotation.y = d.base + d.open * (Math.PI / 2) * -1;
      d.collider.on = d.open < 0.5;
    }
  }
  interiorAt(x, z) { return this.interiors.find(i => x > i.x0 && x < i.x1 && z > i.z0 && z < i.z1) || null; }
}

// lazily created accumulators (constructed before build())
Object.defineProperties(World.prototype, {
  wallGeo: { get() { return this._wg ||= new Geo(); } },
  brickGeo: { get() { return this._bg ||= new Geo(); } },
  detailGeo: { get() { return this._dg ||= new Geo(); }, set(v) { this._dg = v; } },
  flagGeo: { get() { return this._fg ||= new Geo(); } },
  treeSpots: { get() { return this._ts ||= []; } },
  benches: { get() { return this._be ||= []; } },
  spots: { get() { return this._sp ||= []; } },
});
