// Procedural human with realistic proportions (height in metres, muscle, fat),
// facial features, hair/beard, clothing layers and a small animation state machine:
// idle, walk, run, sprint, crouch, jump/fall, land, sit/drive, interact, talk, photo.
import * as THREE from 'three';

const geoCache = {}, matCache = {};
const geo = (k, f) => geoCache[k] ||= f();
const mat = (c, rough = 0.8, extra = {}) => matCache[c + rough + JSON.stringify(extra)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: rough, ...extra });

function part(g, m, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, shadow = true) {
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = shadow; mesh.receiveShadow = false; parent.add(mesh); return mesh;
}
function joint(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
const BASE_H = 2.07; // model height when s = 1

export class Human {
  // a: { skin, shirt, pants, shoes, hair, hairStyle, meters | height, build, muscle, fat, jaw, coat, coatColor, hood, glasses, cap, topi, beard, stubble, watch, shortSleeve }
  constructor(a, detail = 'high') {
    this.a = a; this.root = new THREE.Group(); this.phase = Math.random() * 10;
    const hi = detail === 'high';
    const s = a.meters ? a.meters / BASE_H : (a.height || 1) * (1.72 / BASE_H) * 1.0;
    const b = a.build || 1, mu = a.muscle ?? 0.4, fat = a.fat ?? 0.2;
    const seg = hi ? 14 : 7;
    const cap = geo('cap' + seg, () => new THREE.CapsuleGeometry(0.5, 1, 4, seg));
    const sph = geo('sph' + seg, () => new THREE.SphereGeometry(0.5, seg + 2, Math.round(seg * 0.8)));
    const box = geo('box', () => new THREE.BoxGeometry(1, 1, 1));
    const cyl = geo('cyl' + seg, () => new THREE.CylinderGeometry(0.5, 0.5, 1, seg));
    const skin = mat(a.skin, 0.55), shirt = mat(a.shirt, 0.85), pants = mat(a.pants, 0.9), shoes = mat(a.shoes || '#222222', 0.35), hair = mat(a.hair, 0.75);
    const coatM = a.coat ? mat(a.coatColor, a.coat === 'leather' ? 0.45 : 0.8) : shirt;
    const sleeve = a.coat ? coatM : (a.shortSleeve ? skin : shirt);
    const W = b * (1 + mu * 0.22 + fat * 0.12), D = b * (1 + mu * 0.1 + fat * 0.45); // torso width / depth factors

    const body = joint(this.root, 0, 0, 0); this.body = body;
    this.hips = joint(body, 0, 0.98 * s, 0);
    part(sph, pants, this.hips, 0, 0, 0, 0.36 * b * (1 + fat * 0.25), 0.24, 0.24 * D); // pelvis
    this.spine = joint(this.hips, 0, 0.06, 0);
    // abdomen + chest (chest gets wider and deeper with muscle, belly grows with fat)
    part(cap, coatM, this.spine, 0, 0.16 * s, 0, 0.33 * W, 0.16 * s, 0.22 * D);
    this.torso = part(cap, coatM, this.spine, 0, 0.38 * s, 0.01, 0.42 * W * (1 + mu * 0.12), 0.2 * s, 0.25 * b * (1 + mu * 0.2 + fat * 0.25));
    if (fat > 0.35) part(sph, a.coat === 'long' ? shirt : coatM, this.spine, 0, 0.17 * s, 0.07 + fat * 0.05, 0.36 * W, 0.3 * s, 0.25 * (0.8 + fat * 0.7)); // belly
    if (mu > 0.6) for (const sx of [-1, 1]) part(sph, coatM, this.spine, sx * 0.09 * W, 0.42 * s, 0.1 * b, 0.17, 0.12, 0.08); // pecs
    if (a.coat) part(box, shirt, this.spine, 0, 0.4 * s, 0.13 * b * (1 + mu * 0.2 + fat * 0.2), 0.12 * W, 0.3 * s, 0.04); // open jacket shows shirt
    if (a.coat === 'long') part(cap, coatM, this.hips, 0, -0.28 * s, 0, 0.42 * W, 0.34 * s, 0.27 * D);
    if (a.hood) part(sph, coatM, this.spine, 0, 0.6 * s, -0.12, 0.34, 0.16, 0.2);
    // neck & head
    this.neck = joint(this.spine, 0, 0.6 * s, 0);
    part(cyl, skin, this.neck, 0, 0.06, 0, 0.12 * (1 + mu * 0.35 + fat * 0.3), 0.14, 0.12 * (1 + mu * 0.3 + fat * 0.3));
    this.head = joint(this.neck, 0, 0.2, 0.01);
    const jaw = a.jaw || 1, hs = 1 + fat * 0.08;
    const headM = part(sph, skin, this.head, 0, 0.03, 0, 0.2 * hs, 0.25, 0.23);
    this.headMeshes = [headM];
    const H = (m) => { this.headMeshes.push(m); return m; };
    H(part(sph, skin, this.head, 0, -0.07, 0.04, 0.17 * jaw * hs, 0.12, 0.17 * hs)); // jaw / chin
    if (hi) {
      const eyeW = mat('#f4f2ec', 0.3), iris = mat(a.eyes || '#2a1a10', 0.2), lip = mat(shade(a.skin, -0.25), 0.5);
      for (const sx of [-1, 1]) {
        H(part(sph, eyeW, this.head, sx * 0.058, 0.05, 0.098, 0.036, 0.02, 0.016, false));
        H(part(sph, iris, this.head, sx * 0.058, 0.05, 0.106, 0.018, 0.018, 0.008, false));
        H(part(sph, skin, this.head, sx * 0.098, 0.03, 0.0, 0.025, 0.055, 0.04)); // ears
        H(part(box, hair, this.head, sx * 0.062, 0.095, 0.112, 0.065, 0.014, 0.012, false)); // brows
        H(part(sph, skin, this.head, sx * 0.075, -0.01, 0.1, 0.06, 0.05, 0.04, false)); // cheeks
      }
      H(part(sph, skin, this.head, 0, 0.0, 0.125, 0.04, 0.075, 0.055, false)); // nose
      H(part(sph, lip, this.head, 0, -0.065, 0.112, 0.06, 0.018, 0.025, false)); // lips
    }
    // hair styles
    const hs2 = a.hairStyle || 'short';
    if (hs2 === 'short') H(part(sph, hair, this.head, 0, 0.115, -0.025, 0.205, 0.155, 0.235));
    if (hs2 === 'side') { H(part(sph, hair, this.head, 0.003, 0.115, -0.025, 0.207, 0.16, 0.235)); H(part(sph, hair, this.head, -0.035, 0.17, 0.06, 0.15, 0.05, 0.12)); }
    if (hs2 === 'messy') { H(part(sph, hair, this.head, 0, 0.11, -0.01, 0.22, 0.21, 0.25)); H(part(sph, hair, this.head, 0.05, 0.2, 0.05, 0.12, 0.07, 0.12)); H(part(sph, hair, this.head, -0.06, 0.19, 0.02, 0.1, 0.06, 0.1)); }
    if (hs2 === 'long') { H(part(sph, hair, this.head, 0, 0.07, -0.03, 0.23, 0.25, 0.25)); part(box, hair, this.head, 0, -0.13, -0.1, 0.3, 0.32, 0.08); }
    if (hs2 === 'buzz') H(part(sph, hair, this.head, 0, 0.07, -0.01, 0.205, 0.2, 0.235));
    if (a.beard) { H(part(sph, hair, this.head, 0, -0.09, 0.05, 0.175 * jaw * hs, 0.11, 0.15 * hs)); H(part(box, hair, this.head, 0, -0.035, 0.118, 0.08, 0.018, 0.02, false)); }
    else if (a.stubble) H(part(sph, mat(shade(a.skin, -0.18), 0.8), this.head, 0, -0.08, 0.045, 0.172 * jaw * hs, 0.1, 0.15 * hs));
    if (a.glasses) { const gm = mat('#111111', 0.25, { metalness: 0.6 }); for (const sx of [-1, 1]) H(part(box, gm, this.head, sx * 0.063, 0.05, 0.13, 0.075, 0.05, 0.008, false)); H(part(box, gm, this.head, 0, 0.06, 0.13, 0.04, 0.01, 0.01, false)); }
    if (a.cap) { H(part(sph, mat(a.cap), this.head, 0, 0.13, 0, 0.23, 0.14, 0.25)); H(part(box, mat(a.cap), this.head, 0, 0.12, 0.17, 0.2, 0.02, 0.14)); }
    if (a.topi) H(part(cyl, mat(a.topi), this.head, 0.01, 0.21, -0.01, 0.42, 0.14, 0.44)); // dhaka topi
    // arms: deltoid, upper arm (bicep), forearm, hand
    const armT = 1 + mu * 0.55 + fat * 0.25;
    this.arms = [-1, 1].map(sx => {
      const sh = joint(this.spine, sx * (0.2 * W + 0.03 * mu), 0.5 * s, 0);
      part(sph, sleeve, sh, 0, -0.02, 0, 0.11 * armT, 0.1 * (1 + mu * 0.25), 0.11 * armT); // shoulder
      part(cap, sleeve, sh, 0, -0.16 * s, 0, 0.085 * armT, 0.15 * s, 0.09 * armT);
      const el = joint(sh, 0, -0.32 * s, 0);
      part(cap, a.shortSleeve && !a.coat ? skin : sleeve, el, 0, -0.13 * s, 0, 0.072 * (1 + mu * 0.35 + fat * 0.15), 0.13 * s, 0.072 * (1 + mu * 0.3));
      const hand = part(sph, skin, el, 0, -0.31 * s, 0.01, 0.07, 0.1, 0.045);
      part(sph, skin, el, sx * -0.03, -0.29 * s, 0.03, 0.025, 0.05, 0.025, false); // thumb
      if (a.watch && sx < 0) part(cyl, mat('#d4af37', 0.25, { metalness: 0.9 }), el, 0, -0.245 * s, 0, 0.085, 0.03, 0.085, false);
      return { sh, el, hand };
    });
    // legs: thigh, knee, calf, shoe
    const legT = 1 + mu * 0.3 + fat * 0.35;
    this.legs = [-1, 1].map(sx => {
      const hip = joint(this.hips, sx * 0.1 * b * (1 + fat * 0.2), -0.02, 0);
      part(cap, a.coat === 'long' ? pants : pants, hip, 0, -0.22 * s, 0, 0.125 * legT, 0.21 * s, 0.13 * legT);
      const kn = joint(hip, 0, -0.46 * s, 0);
      part(cap, pants, kn, 0, -0.2 * s, -0.005, 0.1 * (1 + mu * 0.25 + fat * 0.2), 0.2 * s, 0.1 * (1 + mu * 0.3));
      const shoe = geo('shoe', () => new THREE.CapsuleGeometry(0.5, 1, 3, 8));
      const sh = part(shoe, shoes, kn, 0, -0.455 * s, 0.05, 0.11, 0.16, 0.11); sh.rotation.x = Math.PI / 2;
      part(box, mat('#e8e8e4', 0.6), kn, 0, -0.495 * s, 0.05, 0.11, 0.02, 0.27, false); // sole
      return { hip, kn };
    });
    // tea cup held in the right hand during the "drink" activity
    this.cup = new THREE.Group(); this.arms[1].el.add(this.cup); this.cup.position.set(0, -0.36 * s, 0.05); this.cup.visible = false;
    part(cyl, mat('#f4f0e6', 0.3), this.cup, 0, 0, 0, 0.07, 0.08, 0.07, false); part(cyl, mat('#8a5a2a', 0.2), this.cup, 0, 0.035, 0, 0.06, 0.01, 0.06, false);
    this.root.traverse(o => { if (o.isMesh) o.userData.human = this; });
    this.s = s;
  }
  handWorld(out) { this.root.updateWorldMatrix(true, true); return this.arms[1].hand.getWorldPosition(out); }
  setHeadVisible(v) { for (const m of this.headMeshes) m.visible = v; }

  animate(dt, state, speed = 0, extra = {}) {
    const s = this.s; this.phase += dt * (state === 'sprint' ? 11 : state === 'run' ? 9.5 : 6.5) * (speed > 0.1 ? Math.min(1.6, 0.6 + speed / 4) : 0.3);
    const p = this.phase, L = this.legs, A = this.arms;
    let hipY = 0.98 * s, lean = 0, legA = 0, kneeA = 0, armA = 0;
    this.t = (this.t || 0) + dt; const breathe = Math.sin(this.t * 1.8) * 0.012;
    for (const l of L) { l.hip.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); }
    for (const a of A) { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); }
    this.spine.rotation.set(0, 0, 0); this.head.rotation.set(0, 0, 0); this.neck.rotation.set(0, 0, 0); this.hips.rotation.set(0, 0, 0);
    this.cup.visible = state === 'drink';
    this.body.rotation.x = 0; this.body.position.y = 0;
    if (state === 'down') { // knocked over (non-graphic): lies on the back, limbs relaxed
      this.body.rotation.x = -1.45; this.body.position.y = 0.18; hipY = 0.98 * s;
      A.forEach((a, i) => { a.sh.rotation.z = (i ? -1 : 1) * 0.9; a.el.rotation.x = -0.3; }); L.forEach((l, i) => { l.hip.rotation.x = i ? -0.3 : 0.1; l.kn.rotation.x = i ? 0.6 : 0.2; });
      this.hips.position.y = hipY; return;
    }
    if (state === 'drink' || state === 'sitbench' || state === 'eat') {
      hipY = 0.55 * s; for (const l of L) { l.hip.rotation.x = -1.5; l.kn.rotation.x = 1.5; }
      const cyc = (this.t % 7) / 7, raise = state !== 'sitbench' && cyc < 0.22 ? Math.sin(cyc / 0.22 * Math.PI) : 0;
      if (state === 'sitbench') { A.forEach((a, i) => { a.sh.rotation.x = -0.35; a.el.rotation.x = -0.9; a.sh.rotation.z = (i ? -1 : 1) * 0.12; }); this.head.rotation.y = Math.sin(this.t * 0.3) * 0.5; }
      else {
        A[0].sh.rotation.x = -0.75; A[0].el.rotation.x = -1.1; // left forearm on the table
        A[1].sh.rotation.x = -0.7 - raise * 0.75; A[1].el.rotation.x = -1.0 - raise * 1.25; A[1].sh.rotation.z = -0.1 - raise * 0.25;
        this.head.rotation.x = -raise * 0.25; this.head.rotation.y = raise ? 0 : Math.sin(this.t * 0.5) * 0.3;
      }
      this.spine.rotation.x = 0.05 + breathe; this.hips.position.y = hipY; return;
    }
    if (state === 'pray') { A.forEach((a, i) => { a.sh.rotation.x = -0.55; a.sh.rotation.z = (i ? 1 : -1) * 0.35; a.el.rotation.x = -1.75; }); this.head.rotation.x = 0.25; this.spine.rotation.x = 0.08 + breathe; this.hips.position.y = hipY; return; }
    if (state === 'phone' || state === 'browse' || state === 'chat') {
      this.spine.rotation.x = breathe;
      if (state === 'phone') { A[1].sh.rotation.x = -0.7; A[1].el.rotation.x = -1.4; this.head.rotation.x = 0.35; }
      if (state === 'browse') { A.forEach((a, i) => { a.sh.rotation.x = -0.45; a.el.rotation.x = -0.9; }); this.head.rotation.x = 0.3; this.head.rotation.y = Math.sin(this.t * 0.6) * 0.4; this.spine.rotation.x = 0.15; }
      if (state === 'chat') { A[1].sh.rotation.x = -0.5 + Math.sin(this.t * 3) * 0.25; A[1].el.rotation.x = -1.0; A[0].sh.rotation.z = 0.5; A[0].el.rotation.x = -1.3; this.head.rotation.y = Math.sin(this.t * 0.8) * 0.2; }
      this.hips.position.y = hipY; return;
    }
    if (state === 'sit' || state === 'drive') {
      hipY = 0.55 * s; for (const l of L) { l.hip.rotation.x = -1.5; l.kn.rotation.x = 1.45; }
      if (state === 'drive') A.forEach((a, i) => { a.sh.rotation.x = -1.0; a.el.rotation.x = -0.6; a.sh.rotation.z = (i ? -1 : 1) * 0.15 + (extra.steer || 0) * 0.3; });
      else for (const a of A) { a.sh.rotation.x = -0.4; a.el.rotation.x = -0.9; }
      if (extra.talk) this.head.rotation.y = Math.sin(this.t * 2) * 0.2;
    } else if (state === 'air') {
      L.forEach((l, i) => { l.hip.rotation.x = i ? -0.5 : 0.2; l.kn.rotation.x = i ? 0.9 : 0.4; });
      A.forEach((a, i) => { a.sh.rotation.x = -0.4; a.sh.rotation.z = (i ? -1 : 1) * 0.5; a.el.rotation.x = -0.5; });
    } else {
      const moving = speed > 0.15;
      const amp = state === 'sprint' ? 0.85 : state === 'run' ? 0.7 : state === 'crouch' ? 0.35 : 0.42;
      if (moving) { legA = Math.sin(p) * amp; kneeA = amp * 1.25; armA = Math.sin(p) * amp * 0.85; }
      lean = state === 'sprint' ? 0.25 : state === 'run' ? 0.12 : 0;
      L[0].hip.rotation.x = legA; L[1].hip.rotation.x = -legA;
      L[0].kn.rotation.x = moving ? Math.max(0, Math.sin(p - 1.2)) * kneeA : 0; L[1].kn.rotation.x = moving ? Math.max(0, Math.sin(p + Math.PI - 1.2)) * kneeA : 0;
      A[0].sh.rotation.x = -armA; A[1].sh.rotation.x = armA; A[0].sh.rotation.z = 0.1; A[1].sh.rotation.z = -0.1;
      for (const a of A) a.el.rotation.x = moving ? -(0.3 + amp * 0.8) : -0.12;
      if (moving) { hipY += Math.abs(Math.cos(p)) * 0.04 * amp; this.hips.rotation.y = Math.sin(p) * 0.08 * amp; this.spine.rotation.y = -Math.sin(p) * 0.12 * amp; }
      if (state === 'crouch') { hipY = 0.62 * s; lean = 0.35; for (const l of L) { l.hip.rotation.x -= 0.9; l.kn.rotation.x += 1.3; } }
      if (!moving && state !== 'crouch') {
        this.spine.rotation.x = breathe; this.hips.rotation.z = Math.sin(this.t * 0.5) * 0.015; this.head.rotation.y = Math.sin(this.t * 0.4) * 0.25 * (extra.look ?? 1);
        if (extra.fidget === 'phone') { A[1].sh.rotation.x = -0.7; A[1].el.rotation.x = -1.4; this.head.rotation.x = 0.35; this.head.rotation.y = 0; }
        if (extra.fidget === 'arms') A.forEach((a, i) => { a.sh.rotation.x = -0.5; a.sh.rotation.z = (i ? -1 : 1) * 0.5; a.el.rotation.x = -1.6; a.el.rotation.y = (i ? 1 : -1) * 0.6; });
        if (extra.fidget === 'hips') A.forEach((a, i) => { a.sh.rotation.z = (i ? -1 : 1) * 0.6; a.el.rotation.x = -1.2; });
      }
      if (state === 'interact') { A[1].sh.rotation.x = -1.2; A[1].el.rotation.x = -0.3; lean = 0.15; }
      if (state === 'talk' || extra.talk) { A[1].sh.rotation.x = -0.5 + Math.sin(this.t * 3) * 0.2; A[1].el.rotation.x = -1.0; A[1].sh.rotation.z = -0.2; }
      if (extra.photo) for (const a of A) { a.sh.rotation.x = -1.4; a.el.rotation.x = -1.2; }
    }
    if (extra.slap > 0) { const k = Math.sin(Math.min(1, extra.slap) * Math.PI); A[1].sh.rotation.x = -1.4 * k; A[1].sh.rotation.z = -0.6 * k; }
    if (extra.hit > 0) this.head.rotation.x = 0.5 * Math.sin(Math.min(1, extra.hit) * Math.PI);
    if (extra.aim) { const pt = -(extra.aimPitch || 0); A[1].sh.rotation.x = -1.55 - pt; A[1].el.rotation.x = -0.05; A[1].sh.rotation.z = 0.15; A[0].sh.rotation.x = -1.45 - pt; A[0].sh.rotation.z = -0.55; A[0].el.rotation.x = -0.4; }
    if (extra.hands) A.forEach((a, i) => { a.sh.rotation.x = -2.9; a.sh.rotation.z = (i ? -1 : 1) * 0.3; a.el.rotation.x = -0.4; });
    this.hips.position.y = hipY; this.spine.rotation.x += lean; if (extra.landK) this.hips.position.y -= extra.landK * 0.15;
    if (extra.headPitch != null && state !== 'sit' && state !== 'drive') this.neck.rotation.x = extra.headPitch * 0.4;
  }
}

function shade(hex, k) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, k * 0.5); return '#' + c.getHexString(); }

export function randomAppearance(r) {
  const skins = ['#c8946c', '#b07a52', '#d8a880', '#9a6a48', '#e0b48c', '#a8764e', '#8a5a3a'];
  const shirts = ['#c83a3a', '#3a5ac8', '#e8e0d0', '#3a8a5a', '#d8a030', '#6a3a8a', '#2a2a2a', '#8a8a8a', '#e08aa0', '#5ab0c8'];
  const pants = ['#2a3a5a', '#3a3a3a', '#5a4a3a', '#6a6a6a', '#1a1a2a', '#8a7a5a'];
  const female = r() < 0.5;
  const NPCM = female ? ['f_casual', 'f_office', 'f_dress'] : ['m_tee', 'm_work', 'm_old', 'm_jacket', 'm_suit', 'm_tee', 'm_work'];
  const TINTS = [null, null, '#8a9ab8', '#b8a080', '#7a6a6a', '#9ab89a', '#c0a0a8', '#6a7a8a'];
  return {
    model: r.pick(NPCM), tint: r.pick(TINTS),
    skin: r.pick(skins), shirt: r.pick(shirts), pants: female && r() < 0.5 ? r.pick(['#a02a5a', '#e0c040', '#2a8a8a', '#8a2a2a']) : r.pick(pants), shoes: r.pick(['#222', '#5a3a2a', '#ddd']),
    hair: r.pick(['#111', '#1a1410', '#2a1e14', '#555']), hairStyle: female ? 'long' : r.pick(['short', 'short', 'messy', 'side', 'buzz']),
    meters: female ? 1.64 : 1.75, /* same height for everyone */ build: female ? 0.88 : 0.95 + r() * 0.15, muscle: r() * 0.5, fat: r() * 0.6,
    // many people in Nepali dress: daura suruwal (with or without coat), kurta; women in kurta suruwal or sari
    outfit: female ? (r() < 0.45 ? r.pick(['f_kurta', 'f_kurta', 'sari']) : null) : (r() < 0.4 ? r.pick(['daura', 'daura_nc', 'kurta', 'kurta_vest', 'daura']) : null),
    outfitCoat: r.pick(['#2c2c33', '#3d2a1e', '#1f2a44', '#3a3a30', '#4a4038']), outfitInner: female ? r.pick(['#b0204a', '#d8a020', '#2a7a6a', '#7a2a8a', '#c85a20', '#2a4aa0']) : null,
    topi: !female && r() < 0.18 ? r.pick(['#a03a3a', '#3a3a8a', '#8a6a3a']) : null, shortSleeve: r() < 0.4, beard: !female && r() < 0.12, stubble: !female && r() < 0.3,
  };
}
