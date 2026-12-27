// Outfits painted onto the skinned MakeHuman clothing, and fitted headwear.
// The clothing mesh keeps its skin weights, so whatever we paint deforms exactly with the body:
// every vertex is classified by the bone that moves it most (sleeve / torso / hips / thigh / calf) and
// by where it sits in the bind pose (front opening, coat hem, knee), and a fabric shader colours it.
// Headwear (dhaka topi, flat cap) is built in the head bone's own space from the real head + hair
// vertices, so its rim follows the skull: it never floats above the head or lets the scalp show through.
import * as THREE from 'three';

const R_SKIP = 0, R_COAT = 1, R_INNER = 2, R_LOWER = 3, R_SKIRT = 4, R_SHOE = 5, R_SLEEVE = 6;
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), M4 = new THREE.Matrix4();
const strip = (n) => n.replace(/^mixamorig:?/, '').replace(/^.*:/, '');

// outfit presets: colours + which layers exist
export const OUTFITS = {
  daura:     { inner: '#ece5d3', lower: '#e9e2cf', coat: '#3a3a42', coatLen: 'hip', vOpen: 0.075, skirt: true, hat: 'dhaka', tie: true, name: 'Daura suruwal + coat' },
  daura_nc:  { inner: '#ece5d3', lower: '#e9e2cf', coat: null, skirt: true, hat: 'dhaka', tie: true, name: 'Daura suruwal' },
  kurta:     { inner: '#7a2430', lower: '#ece5d3', coat: null, skirt: true, hat: null, name: 'Kurta pyjama' },
  kurta_vest:{ inner: '#e8e2d0', lower: '#e8e2d0', coat: '#5a3a24', coatLen: 'hip', vOpen: 0.06, sleeveless: true, skirt: true, hat: null, name: 'Kurta + waistcoat' },
  peaky:     { inner: '#d9d4c8', lower: '#2e2c2a', coat: '#3a3632', coatLen: 'thigh', vOpen: 0.06, tweed: true, hat: 'flatcap', name: 'Three-piece tweed' },
  gangster:  { inner: '#1c1c1f', lower: '#1e1e22', coat: '#141416', coatLen: 'hip', vOpen: 0.05, hat: null, name: 'Black suit' },
  bomber:    { inner: '#202326', lower: '#2c3240', coat: '#3c4a2c', coatLen: 'waist', vOpen: 0.02, hat: null, name: 'Bomber jacket' },
  f_kurta:   { inner: '#b0204a', lower: '#ece5d3', coat: null, skirt: true, hat: null, dupatta: true, name: 'Kurta suruwal' },
  sari:      { inner: '#b0204a', lower: '#b0204a', coat: null, skirt: true, long: true, sari: true, hat: null, name: 'Sari' },
  leather:   { inner: '#d8d8d0', lower: '#26303e', coat: '#3a2416', coatLen: 'hip', vOpen: 0.05, leather: true, hat: null, name: 'Leather jacket' },
};

function dhakaTexture() {
  if (dhakaTexture.t) return dhakaTexture.t;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#16120f'; x.fillRect(0, 0, 512, 256);
  const cols = ['#c8102e', '#f2efe6', '#e87b1e', '#1f6b3a', '#d9a521', '#2a3f8f', '#9b1b5a'];
  // woven dhaka: nested diamonds in rows, offset every other row, with thin weft stripes
  const D = 32;
  for (let row = 0; row < 256 / D * 2 + 2; row++) for (let col = -1; col < 512 / D + 1; col++) {
    const cx = col * D + (row % 2 ? D / 2 : 0), cy = row * D / 2, k = (row * 3 + col * 5) % cols.length;
    for (let s = 3; s >= 1; s--) {
      x.fillStyle = cols[(k + s * 2) % cols.length]; const r = s * D / 7;
      x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath(); x.fill();
    }
  }
  x.globalAlpha = 0.18; for (let y = 0; y < 256; y += 2) { x.fillStyle = y % 4 ? '#000' : '#fff'; x.fillRect(0, y, 512, 1); }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  return (dhakaTexture.t = t);
}

// bind-pose position of a vertex (shared space for every skinned mesh of one model)
function bindPos(mesh, i, out) { out.fromBufferAttribute(mesh.geometry.attributes.position, i); return out.applyMatrix4(mesh.bindMatrix); }
function boneBindPos(mesh, name, out) {
  const sk = mesh.skeleton, i = sk.bones.findIndex(b => strip(b.name) === name); if (i < 0) return null;
  return out.setFromMatrixPosition(M4.copy(sk.boneInverses[i]).invert());
}

export function applyOutfit(h, look, parts) {
  const P = OUTFITS[look.outfit]; if (!P) return;
  const { meshes } = parts;
  // find the garments by name (bounding boxes of quantized meshes can't be compared)
  const clothes = meshes.filter(x => x.o.isSkinnedMesh && /cloth|suit|shirt|pants|jacket|dress|tshirt|jeans|trouser/i.test(x.o.name) && !/shoe|boot|sandal/i.test(x.o.name));
  const hairMesh = meshes.find(x => /hair/i.test(x.o.name)) || null;
  parts = { ...parts, hairMesh, body: meshes.find(x => /^body/i.test(x.o.name)) || parts.body };
  if (!clothes.length) { console.warn('[outfit] no clothing mesh', meshes.map(x => x.o.name)); return; }
  for (const c of clothes) paint(c.o, look, P, meshes);
  if (P.hat) fitHat(h, P.hat, { ...parts, model: look.model }, frontOf(clothes[0].o, meshes));
}
function frontOf(mesh, meshes) {
  const neck = boneBindPos(mesh, 'Neck', new THREE.Vector3()); const front = new THREE.Vector3(0, 0, 1);
  const eyes = meshes.find(x => /eye/i.test(x.o.name) && x.o.isSkinnedMesh);
  if (eyes && neck) { const c = new THREE.Vector3(); const e = eyes.o, cnt = e.geometry.attributes.position.count; for (let i = 0; i < cnt; i += 7) c.add(bindPos(e, i, V)); c.multiplyScalar(1 / Math.ceil(cnt / 7)); front.set(c.x - neck.x, 0, c.z - neck.z).normalize(); }
  return front;
}
const GEO = new Map(), HAT = new Map();
function paint(mesh, look, P, meshes) {
  const key = (look.model || '?') + '|' + mesh.name + '|' + look.outfit, cached = GEO.get(key);
  if (cached) { mesh.geometry = cached.g; return material(mesh, look, P, cached.u); }
  mesh.geometry = mesh.geometry.clone();   // clones of a model share geometry: never paint the shared one
  const g = mesh.geometry, n = g.attributes.position.count, sk = mesh.skeleton;
  const names = sk.bones.map(b => strip(b.name));
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  // landmarks in bind space
  const hip = boneBindPos(mesh, 'Hips', new THREE.Vector3()), knee = boneBindPos(mesh, 'LeftLeg', new THREE.Vector3()), neck = boneBindPos(mesh, 'Neck', new THREE.Vector3()) || hip.clone().setY(hip.y + 0.5);
  const sp2 = boneBindPos(mesh, 'Spine2', new THREE.Vector3()) || neck;
  const front = frontOf(mesh, meshes);
  const side = new THREE.Vector3(front.z, 0, -front.x);
  const scale = Math.max(0.5, neck.y - hip.y) / 0.55;   // ~1 for an adult; keeps distances in metres-ish
  const hem = P.coatLen === 'thigh' ? hip.y - 0.2 * scale : P.coatLen === 'waist' ? hip.y + 0.04 * scale : hip.y - 0.07 * scale;
  const skirtHem = P.long ? hip.y - 0.85 * scale : knee ? knee.y + (P.dupatta ? 0.02 : 0.1) * scale : hip.y - 0.35 * scale;
  const reg = new Float32Array(n), rel = new Float32Array(n * 3), limb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let arm = 0, leg = 0, skip = 0;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), b = names[si.getComponent(i, k)] || '';
      if (/Hand|Finger|Thumb|Index|Middle|Ring|Pinky|Foot|Toe/.test(b)) skip += w; else if (/Arm|Shoulder/.test(b)) arm += w; else if (/Leg/.test(b)) leg += w; }
    const p = bindPos(mesh, i, V);
    const lat = (p.x - neck.x) * side.x + (p.z - neck.z) * side.z, fw = (p.x - neck.x) * front.x + (p.z - neck.z) * front.z;
    rel[i * 3] = lat / scale; rel[i * 3 + 1] = (p.y - hip.y) / scale; rel[i * 3 + 2] = fw / scale;
    limb[i * 3] = Math.min(1, arm * 1.6); limb[i * 3 + 1] = leg; limb[i * 3 + 2] = skip;
    reg[i] = skip > 0.5 ? R_SKIP : p.y < hem && p.y > skirtHem && leg > 0.3 ? R_SKIRT : 1;
  }
  g.setAttribute('aLimb', new THREE.BufferAttribute(limb, 3));
  g.setAttribute('aReg', new THREE.BufferAttribute(reg, 1)); g.setAttribute('aRel', new THREE.BufferAttribute(rel, 3));
  const u0 = { hem: (hem - hip.y) / scale, skirt: (skirtHem - hip.y) / scale, chest: (sp2.y - hip.y) / scale + 0.12 };
  // a thin flare: the daura / kurta skirt stands a little off the thighs (bind-pose offset along the normal)
  if (P.skirt && g.attributes.normal) {
    const pos = g.attributes.position, nor = g.attributes.normal, inv3 = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().copy(mesh.bindMatrix).invert()), off = new THREE.Vector3();
    const np = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { V.fromBufferAttribute(pos, i); np[i * 3] = V.x; np[i * 3 + 1] = V.y; np[i * 3 + 2] = V.z;
      if (reg[i] === R_SKIRT) { const y = rel[i * 3 + 1], k = Math.max(0, Math.min(1, -y / 0.35)); V2.fromBufferAttribute(nor, i).transformDirection(mesh.bindMatrix);
        off.copy(V2).multiplyScalar(0.014 * k * scale).applyMatrix3(inv3); np[i * 3] += off.x; np[i * 3 + 1] += off.y; np[i * 3 + 2] += off.z; } }
    g.setAttribute('position', new THREE.BufferAttribute(np, 3)); g.computeBoundingSphere();
  }
  GEO.set(key, { g, u: u0 }); material(mesh, look, P, u0);
}

function material(mesh, look, P, u0) {
  const old = mesh.material, mat = new THREE.MeshStandardMaterial({ map: old.map, normalMap: old.normalMap || null, roughness: 0.85, metalness: 0, color: 0xffffff });
  const U = { cCoat: { value: new THREE.Color(look.outfitCoat || P.coat || '#333') }, cInner: { value: new THREE.Color(look.outfitInner || P.inner) }, cLower: { value: new THREE.Color(P.sari ? (look.outfitInner || P.lower) : P.lower) },
    sari: { value: P.sari ? 1 : 0 },
    hemY: { value: u0.hem }, skirtY: { value: u0.skirt }, chestY: { value: u0.chest }, vOpen: { value: P.coat ? (P.vOpen || 0.06) : -1 },
    hasSkirt: { value: P.skirt ? 1 : 0 }, sleeveCoat: { value: P.coat && !P.sleeveless ? 1 : 0 },
    tie: { value: P.tie ? 1 : 0 }, tweed: { value: P.tweed ? 1 : 0 }, leather: { value: P.leather ? 1 : 0 } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aLimb; attribute vec3 aRel; varying vec3 vLimb; varying vec3 vRel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLimb = aLimb; vRel = aRel;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 cCoat, cInner, cLower; uniform float sari, tie, tweed, leather, hemY, skirtY, chestY, vOpen, hasSkirt, sleeveCoat; varying vec3 vLimb; varying vec3 vRel;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec4 diffuseColor = vec4( diffuse, opacity );
float fr = 0.0, rg = 0.0;
if (vLimb.z < 0.5) {
  float y = vRel.y;
  if (vLimb.x > 0.5) rg = sleeveCoat > 0.5 ? 6.0 : 2.0;
  else if (y > hemY) { float open = vOpen * (0.35 + 0.65 * clamp(y / chestY, 0.0, 1.0)); rg = (vOpen > 0.0 && !(vRel.z > 0.0 && abs(vRel.x) < open)) ? 1.0 : 2.0; }
  else if (vLimb.y > 0.5 && y < skirtY) rg = 3.0;
  else rg = hasSkirt > 0.5 ? 4.0 : (vLimb.y > 0.3 ? 3.0 : 2.0);
}
if (rg > 0.5) {
  vec3 base = (rg == 1.0 || rg == 6.0) ? cCoat : (rg == 3.0 ? cLower : cInner);
  vec2 q = vec2(vRel.x + vRel.z, vRel.y);
  float weave = 0.5 + 0.5 * sin(q.x * 1400.0) * sin(q.y * 1400.0);
  float grain = vn(q * 60.0) * 0.6 + vn(q * 220.0) * 0.4;
  vec3 col = base * (0.9 + 0.1 * grain) * (0.97 + 0.03 * weave);
  if ((rg == 1.0 || rg == 6.0) && tweed > 0.5) { float hb = step(0.5, fract((q.y + abs(fract(q.x * 30.0) - 0.5) * 0.04) * 90.0)); col *= 0.9 + 0.12 * hb; col += vec3(0.02, 0.015, 0.0) * vn(q * 400.0); }
  if ((rg == 1.0 || rg == 6.0) && leather > 0.5) { col *= 0.85 + 0.25 * vn(q * 90.0); }
  // daura: the crossed front with its ties
  if (tie > 0.5 && rg == 2.0 && vRel.z > 0.0) { float d = abs(vRel.x - (0.32 - (vRel.y - 0.25) * 0.55) * 0.18 + 0.02); float line = 1.0 - smoothstep(0.002, 0.006, d); col *= 1.0 - 0.35 * line;
    float t1 = 1.0 - smoothstep(0.004, 0.009, length(vec2(vRel.x - 0.055, vRel.y - 0.33))); col = mix(col, cInner * 0.55, t1); }
  if (sari > 0.5) { float pallu = step(abs(vRel.x + (vRel.y - 0.3) * 0.9 - 0.02), 0.07) * step(0.05, vRel.y); col = mix(col, base * 0.75 + vec3(0.06, 0.03, 0.0), pallu * 0.7);
    float border = (1.0 - smoothstep(0.0, 0.025, abs(vRel.x + (vRel.y - 0.3) * 0.9 - 0.09))) * step(0.05, vRel.y) + (1.0 - smoothstep(0.0, 0.03, vRel.y + 0.82));
    col = mix(col, vec3(0.78, 0.6, 0.22), clamp(border, 0.0, 1.0) * 0.85); }
  // hems: a soft shadow line where a garment ends
  if (rg == 4.0) { col *= 0.93 + 0.07 * vn(q * vec2(8.0, 80.0)); col *= 1.0 - 0.28 * (1.0 - smoothstep(0.0, 0.012, vRel.y - skirtY)); }
  if (rg == 3.0 && hasSkirt > 0.5) col *= 0.86 + 0.14 * smoothstep(0.0, 0.03, skirtY - vRel.y);
  if (rg == 1.0 && vOpen > 0.0) { col *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.006, vRel.y - hemY)); }
  diffuseColor.rgb = col;
  fr = 1.0;
}`)
      .replace('#include <map_fragment>', '#ifdef USE_MAP\nif (fr < 0.5) { vec4 sampledDiffuseColor = texture2D( map, vMapUv ); diffuseColor *= sampledDiffuseColor; }\n#endif');
  };
  mat.customProgramCacheKey = () => 'outfit2';
  mesh.material = mat;
}

// Headwear built from the head's own vertices, in head-bone space.
export function fitHat(h, kind, parts, frontBind) {
  const hb = h.bones.Head; if (!hb) { console.warn('[hat] no head bone'); return; }
  const { body, hairMesh, meshes } = parts;
  const ref = body?.o; if (!ref?.isSkinnedMesh) { console.warn('[hat] no body'); return; }
  const hi = ref.skeleton.bones.findIndex(b => strip(b.name) === 'Head'); if (hi < 0) { console.warn('[hat] no Head bone'); return; }
  const hk = (parts.model || '?') + '|' + kind; let C = HAT.get(hk);
  if (!C) { C = buildHat(kind, ref, hi, hairMesh, frontBind); if (!C) return; HAT.set(hk, C); }
  if (C.hairGeo && hairMesh?.o) { hairMesh.o.geometry = C.hairGeo; hideHairMat(hairMesh.o); }
  mountHat(h, kind, C.geo, ref, hi);
}
function hideHairMat(hm) {
  const hmat = hm.material = hm.material.clone(); hmat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHide; varying float vHide;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHide = aHide;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHide;').replace('void main() {', 'void main() {\n  if (vHide > 0.5) discard;');
  }; hmat.customProgramCacheKey = () => 'hairhide'; hmat.needsUpdate = true;
}
function buildHat(kind, ref, hi, hairMesh, frontBind) {
  // each skinned mesh can carry its own skeleton copy with its own bind matrices: use that mesh's Head inverse
  const invOf = new Map(); const headInv = (mesh) => { if (!invOf.has(mesh)) { const k = mesh.skeleton.bones.findIndex(b => strip(b.name) === 'Head'); invOf.set(mesh, mesh.skeleton.boneInverses[k >= 0 ? k : hi]); } return invOf.get(mesh); };
  const toHead = (mesh, i, out) => bindPos(mesh, i, out).applyMatrix4(headInv(mesh));
  const up = new THREE.Vector3(0, 1, 0).transformDirection(M4.copy(ref.skeleton.boneInverses[hi]));
  const fH = frontBind.clone().transformDirection(M4.copy(ref.skeleton.boneInverses[hi])); fH.addScaledVector(up, -fH.dot(up)).normalize();
  const sd = new THREE.Vector3().crossVectors(up, fH).normalize();
  // head + hair points (skin vertices moved mostly by the Head bone, and the hair)
  const pts = [];
  const take = (mesh, filter) => { const g = mesh.geometry, cnt = g.attributes.position.count; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    for (let i = 0; i < cnt; i++) { if (filter && !filter(si, sw, i)) continue; pts.push(toHead(mesh, i, new THREE.Vector3())); } };
  take(ref, (si, sw, i) => { for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi && sw.getComponent(i, k) > 0.6) return true; return false; });
  const nBody = pts.length;
  if (hairMesh?.o.isSkinnedMesh && nBody > 50) {   // hair cards: keep only points really on the scalp
    let lo = 1e9, hc = new THREE.Vector3(); for (let i = 0; i < nBody; i++) { lo = Math.min(lo, pts[i].dot(up)); hc.add(pts[i]); } hc.multiplyScalar(1 / nBody);
    const g = hairMesh.o.geometry, cnt = g.attributes.position.count;
    for (let i = 0; i < cnt; i++) { const p = toHead(hairMesh.o, i, new THREE.Vector3()); const t = p.dot(up); if (t < lo + 0.06) continue; V.copy(p).sub(hc).addScaledVector(up, -V.copy(p).sub(hc).dot(up)); if (V.length() > 0.15) continue; pts.push(p); }
  }
  if (pts.length < 50) { console.warn('[hat] too few head points', pts.length); return; }
  let tmax = -1e9, tmin = 1e9; for (let i = 0; i < nBody; i++) { const t = pts[i].dot(up); tmax = Math.max(tmax, t); tmin = Math.min(tmin, t); }   // the skull, not the hair volume
  const L = tmax - tmin;                      // head height in bone units (~0.23 m)
  const unit = L / 0.23;
  const ringH = tmax - (kind === 'dhaka' ? 0.068 : 0.05) * unit, slab = 0.012 * unit, N = 40;
  const rad = new Float32Array(N), cen = new THREE.Vector3();
  // centre of the ring slab
  let cn = 0; for (const p of pts) if (Math.abs(p.dot(up) - ringH) < slab) { cen.add(p); cn++; } if (!cn) { console.warn('[hat] empty ring', tmin, tmax, ringH); return; } cen.multiplyScalar(1 / cn); cen.addScaledVector(up, ringH - cen.dot(up));
  for (const p of pts) { const t = p.dot(up); if (Math.abs(t - ringH) > slab * 1.5) continue; V.copy(p).sub(cen); const a = Math.atan2(V.dot(sd), V.dot(fH)); const r = Math.hypot(V.dot(sd), V.dot(fH)); const k = ((Math.round(a / (Math.PI * 2) * N) % N) + N) % N; rad[k] = Math.max(rad[k], r); }
  // fill gaps and smooth (hair can be patchy)
  for (let it = 0; it < 3; it++) for (let k = 0; k < N; k++) if (!rad[k]) rad[k] = Math.max(rad[(k + 1) % N], rad[(k + N - 1) % N]);
  const sm = Float32Array.from(rad, (r, k) => (rad[(k + N - 1) % N] + 2 * r + rad[(k + 1) % N]) / 4);
  const grow = 0.005 * unit;
  const ring = (a) => sm[((Math.round(a / (Math.PI * 2) * N) % N) + N) % N] + grow;
  const geo = new THREE.BufferGeometry(), P = [], UV = [], I = [];
  const pt = (a, r, hgt) => cen.clone().addScaledVector(fH, Math.cos(a) * r).addScaledVector(sd, Math.sin(a) * r).addScaledVector(up, hgt);
  if (kind === 'dhaka') {
    // tall woven cap: follows the skull at the rim, straight sides, top a little smaller and tilted (higher at the back-left)
    const rows = 6, Ht = 0.086 * unit;
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= N; k++) {
      const a = k / N * Math.PI * 2, v = r / rows, tilt = (0.5 - 0.5 * Math.cos(a - 2.4)) * 0.018 * unit;
      const rr = ring(a) * (1 - 0.06 * v) + (v > 0.85 ? -0.004 * unit * (v - 0.85) / 0.15 : 0);
      const p = pt(a, rr, v * (Ht + tilt)); P.push(p.x, p.y, p.z); UV.push(k / N * 3.5, v * 0.42 + 0.12);
    }
    for (let r = 0; r < rows; r++) for (let k = 0; k < N; k++) { const a = r * (N + 1) + k, b = a + N + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const c0 = P.length / 3, topC = pt(0, 0, Ht + 0.009 * unit); P.push(topC.x, topC.y, topC.z); UV.push(0.5, 0.95);
    for (let k = 0; k <= N; k++) { const a = rows * (N + 1) + k; } for (let k = 0; k < N; k++) I.push(c0, rows * (N + 1) + k + 1, rows * (N + 1) + k);
    // black band along the rim
  } else {   // flat cap (newsboy): rim on the skull, flat crown pulled forward, stiff brim
    const rows = 4, Ht = 0.045 * unit;
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= N; k++) {
      const a = k / N * Math.PI * 2, v = r / rows, fwd = Math.max(0, Math.cos(a));
      const rr = ring(a) * (1 + 0.12 * Math.sin(v * Math.PI) - 0.5 * v * v) + fwd * v * 0.03 * unit;
      const p = pt(a, rr, v * Ht * (1 - 0.35 * fwd)); P.push(p.x, p.y, p.z); UV.push(k / N * 3, v);
    }
    for (let r = 0; r < rows; r++) for (let k = 0; k < N; k++) { const a = r * (N + 1) + k, b = a + N + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const c0 = P.length / 3, tc = pt(0.0, 0.025 * unit, Ht * 0.8); P.push(tc.x, tc.y, tc.z); UV.push(0.5, 0.5);
    for (let k = 0; k < N; k++) I.push(c0, rows * (N + 1) + k + 1, rows * (N + 1) + k);
    // brim: a half-moon at the front, slightly below the rim, angled down
    const b0 = P.length / 3, BN = 14;
    for (let k = 0; k <= BN; k++) { const a = -1.1 + 2.2 * k / BN; const p1 = pt(a, ring(a) - 0.002 * unit, 0.004 * unit), p2 = pt(a, ring(a) + 0.055 * unit * Math.cos(a * 0.9), -0.012 * unit); P.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z); UV.push(k / BN, 0, k / BN, 1); }
    for (let k = 0; k < BN; k++) { const a = b0 + k * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  let hairGeo = null;
  if (hairMesh?.o.isSkinnedMesh && kind === 'dhaka') {
    const hm = hairMesh.o; hairGeo = hm.geometry.clone(); const cnt = hairGeo.attributes.position.count, hide = new Float32Array(cnt);
    for (let i = 0; i < cnt; i++) { const p = toHead(hm, i, V); const t = p.dot(up); V2.copy(p).sub(cen); const fw = V2.dot(fH); if (t > ringH + 0.005 * unit || (fw > 0.03 * unit && t > ringH - 0.1 * unit)) hide[i] = 1; }
    hairGeo.setAttribute('aHide', new THREE.BufferAttribute(hide, 1));
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I); geo.computeVertexNormals();
  return { geo, hairGeo };
}
function mountHat(h, kind, geo, ref, hi) {
  const mat = kind === 'dhaka' ? new THREE.MeshStandardMaterial({ map: dhakaTexture(), roughness: 0.9, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: '#3b3632', roughness: 0.95, side: THREE.DoubleSide });
  const hat = new THREE.Mesh(geo, mat); hat.castShadow = true; hat.name = 'hat-' + kind;
  // the hat's vertices are in the head bone's bind space: follow the skinning transform exactly each frame
  hat.matrixAutoUpdate = false; h.root.add(hat); h.hat = hat; h.headMeshes?.push(hat);
  const bone = ref.skeleton.bones[hi], inv = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  h.hatSync = () => { ref.updateWorldMatrix(true, false); bone.updateWorldMatrix(true, false); h.root.updateWorldMatrix(true, false);
    tmp.copy(ref.matrixWorld).multiply(ref.bindMatrixInverse).multiply(bone.matrixWorld);
    hat.matrix.copy(inv.copy(h.root.matrixWorld).invert()).multiply(tmp); hat.matrixWorldNeedsUpdate = true; };
  h.hatSync();
}
