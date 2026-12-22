// GPS: road route (A* on the road graph) to the waypoint or the nearest
// mission marker, shown as animated arrows on the road, a light beam at the
// destination, and a line on the minimap / map.
import * as THREE from 'three';
import { G, local } from '../core/ctx.js';

const MAX = 1200; // ribbon quads
function arrowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(14, 0, 36, 64);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 8); g.lineTo(56, 34); g.lineTo(44, 34); g.lineTo(32, 22); g.lineTo(20, 34); g.lineTo(8, 34); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export const Route = {
  points: [], length: 0, target: null, kind: null, timer: 0,
  init(scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 6 * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAX * 6 * 2), 2));
    this.mat = new THREE.MeshBasicMaterial({ map: arrowTexture(), transparent: true, opacity: 0.85, depthWrite: false, color: 0xff5ad8, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
    this.ribbon = new THREE.Mesh(g, this.mat); this.ribbon.frustumCulled = false; this.ribbon.renderOrder = 5; scene.add(this.ribbon);
    // destination light beams (pool)
    this.beams = [];
    const bg = new THREE.CylinderGeometry(1.4, 1.4, 160, 14, 1, true);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; scene.add(m); this.beams.push(m); }
  },
  nodePath(from, to) {
    const N = G.world.nodes, near = (p) => { let b = 0, bd = 1e9; N.forEach((n, i) => { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; b = i; } }); return b; };
    const s = near(from), e = near(to); if (s === e) return [N[s]];
    const gS = new Map([[s, 0]]), prev = new Map(), open = new Set([s]);
    const h = (i) => Math.hypot(N[i].x - N[e].x, N[i].z - N[e].z);
    while (open.size) {
      let c = null, cf = 1e18; for (const i of open) { const f = gS.get(i) + h(i); if (f < cf) { cf = f; c = i; } }
      if (c === e) break; open.delete(c);
      for (const n of N[c].n) { const ng = gS.get(c) + Math.hypot(N[c].x - N[n].x, N[c].z - N[n].z); if (ng < (gS.get(n) ?? 1e18)) { gS.set(n, ng); prev.set(n, c); open.add(n); } }
    }
    const path = []; let c = e; while (c != null) { path.unshift(N[c]); c = prev.get(c); }
    return path;
  },
  pickTarget() {
    const me = local(); if (!me) return null;
    if (G.waypoint) return { ...G.waypoint, kind: 'wp' };
    const v = G.isHost ? G.missions?.view() : G.remoteMission; const ms = v?.markers || [];
    if (!ms.length) return null;
    const m = ms.reduce((a, b) => Math.hypot(a.x - me.pos.x, a.z - me.pos.z) < Math.hypot(b.x - me.pos.x, b.z - me.pos.z) ? a : b);
    return { x: m.x, z: m.z, kind: m.side ? 'side' : 'mission' };
  },
  compute() {
    const me = local(), t = this.pickTarget(); this.target = t;
    if (!me || !t) { this.points = []; return; }
    const from = { x: me.pos.x, z: me.pos.z }, d = Math.hypot(t.x - from.x, t.z - from.z);
    let pts = [from];
    if (d > 70) {
      const path = this.nodePath(from, t);
      // skip the first node if it lies behind us on the way to the second
      if (path.length > 1) { const a = path[0], b = path[1]; if (Math.hypot(b.x - from.x, b.z - from.z) < Math.hypot(b.x - a.x, b.z - a.z)) path.shift(); }
      pts.push(...path.map(n => ({ x: n.x, z: n.z })));
    }
    pts.push({ x: t.x, z: t.z });
    this.points = pts; this.length = 0; for (let i = 1; i < pts.length; i++) this.length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    this.buildRibbon();
  },
  buildRibbon() {
    const P = this.ribbon.geometry.attributes.position, U = this.ribbon.geometry.attributes.uv; let q = 0, dist = 0; const w = G.mapCam ? 7 : 1.1; this.builtWide = !!G.mapCam;
    const pts = this.points, hgt = (x, z) => G.world.height(x, z) + 0.35;
    for (let i = 1; i < pts.length && q < MAX; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.01) continue;
      const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, nx = -uz * w, nz = ux * w, steps = Math.max(1, Math.ceil(L / 4));
      for (let k = 0; k < steps && q < MAX; k++) {
        const t0 = k / steps, t1 = (k + 1) / steps;
        const x0 = a.x + (b.x - a.x) * t0, z0 = a.z + (b.z - a.z) * t0, x1 = a.x + (b.x - a.x) * t1, z1 = a.z + (b.z - a.z) * t1;
        const y0 = hgt(x0, z0), y1 = hgt(x1, z1), v0 = dist / 3, v1 = (dist + L / steps) / 3; dist += L / steps;
        const quad = [[x0 - nx, y0, z0 - nz, 0, v0], [x0 + nx, y0, z0 + nz, 1, v0], [x1 + nx, y1, z1 + nz, 1, v1], [x0 - nx, y0, z0 - nz, 0, v0], [x1 + nx, y1, z1 + nz, 1, v1], [x1 - nx, y1, z1 - nz, 0, v1]];
        quad.forEach((p, j) => { P.setXYZ(q * 6 + j, p[0], p[1], p[2]); U.setXY(q * 6 + j, p[3], -p[4]); });
        q++;
      }
    }
    this.ribbon.geometry.setDrawRange(0, q * 6); P.needsUpdate = true; U.needsUpdate = true;
  },
  update(dt) {
    if (G.cinematic) { this.ribbon.visible = false; for (const b of this.beams) b.visible = false; return; } // trailer / photo mode
    this.ribbon.visible = true;
    if (!this.ribbon) return;
    const me = local(); if (!me || !G.running) { this.ribbon.visible = false; this.beams.forEach(b => b.visible = false); return; }
    this.timer -= dt;
    const t = this.pickTarget(), moved = t && this.target && Math.hypot(t.x - this.target.x, t.z - this.target.z) > 2;
    if (this.timer <= 0 || moved || !!t !== !!this.target || this.builtWide !== !!G.mapCam) { this.timer = 1.0; this.compute(); }
    const show = (G.mapCam || G.settings.gpsRoute !== false) && !!this.target && Math.hypot(this.target.x - me.pos.x, this.target.z - me.pos.z) > 18;
    this.ribbon.visible = show;
    this.mat.color.set(this.target?.kind === 'wp' ? 0xff5ad8 : this.target?.kind === 'side' ? 0x4ab0ff : (G.settings.colorblind ? 0xffffff : 0xffd84a));
    this.mat.map.offset.y -= dt * 1.2;
    // beams at waypoint + every mission marker
    const v = G.isHost ? G.missions?.view() : G.remoteMission; const list = [];
    if (G.waypoint) list.push({ ...G.waypoint, c: 0xff5ad8 });
    for (const m of v?.markers || []) list.push({ x: m.x, z: m.z, c: m.side ? 0x4ab0ff : 0xffd84a });
    this.beams.forEach((b, i) => {
      const m = list[i]; if (!m || (!G.mapCam && Math.hypot(m.x - me.pos.x, m.z - me.pos.z) < 12)) { b.visible = false; return; }
      b.visible = true; b.position.set(m.x, G.world.height(m.x, m.z) + 80, m.z); b.material.color.setHex(m.c); b.material.opacity = 0.22 + Math.sin(G.t * 3) * 0.06;
    });
  },
  // draw the route on a 2D canvas using a world->screen function
  draw(g, toScreen, width = 4) {
    if (!this.points.length || !this.target) return;
    g.save(); g.strokeStyle = this.target.kind === 'wp' ? '#ff5ad8' : this.target.kind === 'side' ? '#4ab0ff' : '#ffd84a'; g.lineWidth = width; g.lineJoin = 'round'; g.lineCap = 'round'; g.globalAlpha = 0.9;
    g.beginPath(); this.points.forEach((p, i) => { const [x, y] = toScreen(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.restore();
  },
};
