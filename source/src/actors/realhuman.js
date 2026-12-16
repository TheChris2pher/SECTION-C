// Realistic skinned humans built from a real 3D avatar (glTF) with motion-captured
// walk / run / idle clips. Each protagonist is tailored: height, muscle / fat (via bone
// scaling), skin tone, clothing colours and beard. Activities without a clip (sitting,
// driving, drinking tea, praying, knocked down…) are posed procedurally on the bones.
// Same interface as the procedural Human: root, head, phase, animate(), setHeadVisible().
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import manGlb from '../../assets/opt/man.glb';
import animA from '../../assets/opt/anim_a.glb';
import animB from '../../assets/opt/anim_b.glb';

const A = { ready: false };
const buf = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
const parse = (u8) => new Promise((res, rej) => new GLTFLoader().parse(buf(u8), '', res, rej));

// Retarget Mixamo clips onto the avatar: rename bones and convert each rotation from
// the source rig's rest pose to the target rig's rest pose: q' = restT * inv(restS) * q
function retarget(clip, name, srcScene) {
  const srcRest = {}; srcScene.traverse(o => { if (o.name) srcRest[o.name.replace(/^mixamorig:?/, '')] = o.quaternion.clone(); });
  const tracks = [], q = new THREE.Quaternion(), fix = new THREE.Quaternion();
  for (const t of clip.tracks) {
    if (!t.name.endsWith('.quaternion')) continue;
    const bone = t.name.split('.')[0].replace(/^mixamorig:?/, ''), rT = A.rest[bone], rS = srcRest[bone];
    if (!rT || !rS) continue;
    fix.copy(rS).invert().premultiply(rT);
    const v = t.values.slice();
    for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i).premultiply(fix); q.toArray(v, i); }
    tracks.push(new THREE.QuaternionKeyframeTrack(bone + '.quaternion', t.times, v));
  }
  return new THREE.AnimationClip(name, clip.duration, tracks);
}

export async function loadHumanAssets() {
  try {
    const [man, a, b] = await Promise.all([parse(manGlb), parse(animA), parse(animB)]);
    A.man = man.scene;
    A.man.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    const box = new THREE.Box3().setFromObject(A.man); A.height = box.max.y - box.min.y;
    A.rest = {}; A.man.traverse(o => { if (o.isBone) A.rest[o.name] = o.quaternion.clone(); });
    // measure the skull in the head bone's space (for fitting hair)
    A.man.updateMatrixWorld(true);
    let headMesh = null, headBone = null; A.man.traverse(o => { if (o.isMesh && /Wolf3D_Head/.test(o.name)) headMesh = o; if (o.isBone && o.name === 'Head') headBone = o; });
    if (headMesh && headBone) {
      headMesh.geometry.computeBoundingBox(); const bb = headMesh.geometry.boundingBox.clone().applyMatrix4(headMesh.matrixWorld);
      const inv = headBone.matrixWorld.clone().invert(), c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
      const topW = new THREE.Vector3(c.x, bb.max.y, c.z);
      A.skull = { center: c.clone().applyMatrix4(inv), top: topW.applyMatrix4(inv), radius: Math.max(size.x, size.z) * 0.5, height: size.y, scale: headBone.getWorldScale(new THREE.Vector3()).x };
    }
    const get = (g, n) => g.animations.find(x => x.name === n);
    A.clips = {
      idle: retarget(get(b, 'idle'), 'idle', b.scene), walk: retarget(get(b, 'walk'), 'walk', b.scene), run: retarget(get(b, 'run'), 'run', b.scene), idleA: retarget(get(a, 'Idle'), 'idleA', a.scene),
      sneak: retarget(get(b, 'sneak_pose'), 'sneak', b.scene), agree: retarget(get(b, 'agree'), 'agree', b.scene), shake: retarget(get(b, 'headShake'), 'shake', b.scene), idle2: retarget(get(b, 'idle'), 'idle2', b.scene),
    };
    A.ready = true;
  } catch (e) { console.warn('[realhuman] assets failed, using procedural humans', e); }
  return A.ready;
}
export const realHumansReady = () => A.ready;

const tint = (hex) => new THREE.Color(hex);
const Q = new THREE.Quaternion(), E = new THREE.Euler();

export class RealHuman {
  // look: { meters, skin, coatColor, shirt, pants, shoes, beard, muscle, fat, build, hair }
  constructor(look) {
    this.root = new THREE.Group(); this.phase = 0; this.t = 0;
    const m = skClone(A.man); this.model = m; this.root.add(m);
    const s = (look.meters || 1.75) / A.height; m.scale.setScalar(s);
    this.bones = {}; m.traverse(o => { if (o.isBone) this.bones[o.name] = o; });
    // materials per instance
    this.headMeshes = [];
    m.traverse(o => {
      if (!o.isMesh) return;
      o.material = o.material.clone(); const n = o.material.name;
      if (/Skin/.test(n)) o.material.color = tint(skinMul(look.skin));
      if (/Body/.test(n)) { o.material.map = null; o.material.color = tint(look.skin || '#c69071'); o.material.roughness = 0.6; } // hands / neck
      // clothing: drop the baked colour texture, keep fabric normal detail, apply our colours
      if (/Outfit_Top/.test(n)) { o.material.map = null; o.material.color = tint(look.coatColor || look.shirt || '#ffffff'); o.material.roughness = look.coat === 'leather' ? 0.45 : 0.85; }
      if (/Outfit_Bottom/.test(n)) { o.material.map = null; o.material.color = tint(look.pants || '#333344'); o.material.roughness = 0.9; }
      if (/Footwear/.test(n)) { o.material.map = null; o.material.color = tint(look.shoes || '#222222'); o.material.roughness = 0.4; }
      if (/Headwear/.test(n)) { o.visible = false; o.userData.hidden = true; } // remove the fedora
      if (/Beard/.test(n)) { o.visible = !!look.beard || !!look.stubble; if (!o.visible) o.userData.hidden = true; if (look.stubble && !look.beard) { o.material.transparent = true; o.material.opacity = 0.45; } }
      if (/Head|Eye|Teeth|Beard|Headwear/.test(o.name) || /Headwear|Eye|Teeth|Beard/.test(n) || o.name === 'Mesh') this.headMeshes.push(o);
      o.material.roughness = Math.min(1, (o.material.roughness ?? 0.8));
    });
    // body shape through bone scaling (limb bones point along +Y)
    const mu = look.muscle ?? 0.4, fat = look.fat ?? 0.2, b = look.build || 1, sc = (n, x, y, z) => this.bones[n]?.scale.set(x, y, z);
    const belly = 1 + fat * 0.62, chest = b * (1 + mu * 0.16 + fat * 0.22), arm = 1 + mu * 0.35 + fat * 0.3, leg = 1 + mu * 0.18 + fat * 0.3;
    if (fat > 0.5) sc('Hips', 1 + (fat - 0.5) * 0.3, 1, 1 + (fat - 0.5) * 0.4);
    sc('Spine', belly, 1, belly * 1.18); sc('Spine1', chest / belly, 1, (chest * 1.05) / (belly * 1.18)); sc('Spine2', 1, 1, 1);
    for (const sd of ['Left', 'Right']) { sc(sd + 'Arm', arm, 1, arm); sc(sd + 'ForeArm', 1 / arm * (1 + mu * 0.2), 1, 1 / arm * (1 + mu * 0.2)); sc(sd + 'Hand', 1 / (1 + mu * 0.2), 1, 1 / (1 + mu * 0.2)); sc(sd + 'UpLeg', leg, 1, leg); sc(sd + 'Leg', 1 / leg * (1 + fat * 0.1), 1, 1 / leg * (1 + fat * 0.1)); sc(sd + 'Foot', 1 / (1 + fat * 0.1), 1, 1 / (1 + fat * 0.1)); sc(sd + 'Shoulder', 1 + mu * 0.12, 1, 1); }
    sc('Neck', (1 + mu * 0.25 + fat * 0.2) / (chest), 1, (1 + mu * 0.2 + fat * 0.2) / chest);
    sc('Head', chest / (1 + mu * 0.25 + fat * 0.2), 1, chest / (1 + mu * 0.2 + fat * 0.2));
    this.rest = {}; for (const [n, bn] of Object.entries(this.bones)) this.rest[n] = bn.quaternion.clone();
    // hair fitted to the measured skull, on the head bone (the avatar's own hair was the removed hat)
    const hb = this.bones.Head, top = this.bones.HeadTop_End;
    if (hb && top) {
      const hm = new THREE.MeshStandardMaterial({ color: look.hair || '#151210', roughness: 0.85 });
      const L = top.position.length(), up = top.position.clone().normalize();
      const R = L * 0.5, g = new THREE.Group(); hb.add(g); this.hair = g;
      g.position.copy(up).multiplyScalar(L * 0.36); g.position.z -= L * 0.03; g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(R, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), hm); cap.scale.set(1, 1.0, 1.1); cap.castShadow = true; g.add(cap);
      const back = new THREE.Mesh(new THREE.SphereGeometry(R * 1.01, 18, 10, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.35, Math.PI * 0.3), hm); back.rotation.y = Math.PI; back.scale.set(1, 1.05, 1.1); g.add(back);
      const style = look.hairStyle || 'short';
      if (style === 'side' || style === 'messy') { const q = new THREE.Mesh(new THREE.SphereGeometry(R * 0.6, 14, 10), hm); q.scale.set(1.3, 0.35, 0.9); q.position.set(style === 'side' ? -R * 0.2 : 0, R * 0.92, R * 0.25); g.add(q); }
      if (style === 'messy') for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.SphereGeometry(R * 0.2, 8, 6), hm); t.position.set((i - 2) * R * 0.25, R * 0.98, R * (0.05 + (i % 2) * 0.15)); g.add(t); }
    }
    this.head = new THREE.Object3D(); // NPC code rotates head.rotation.y: forwarded to the Head bone
    this.mixer = new THREE.AnimationMixer(m); this.actions = {};
    for (const [k, c] of Object.entries(A.clips)) { const a = this.mixer.clipAction(c); a.enabled = true; this.actions[k] = a; }
    this.cur = null; this.play('idle');
    // tea cup in the right hand
    this.cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.3 }));
    this.cup.visible = false; this.root.add(this.cup);
  }
  setHeadVisible(v) { for (const o of this.headMeshes) if (!o.userData.hidden) o.visible = v; if (this.hair) this.hair.visible = v; }
  play(k, fade = 0.25, ts = 1) {
    const a = this.actions[k]; if (!a) return; a.timeScale = ts;
    if (this.cur === k) return; const prev = this.actions[this.cur];
    a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (prev) prev.fadeOut(fade);
    this.cur = k;
  }
  // rotate a bone relative to its animated pose (degrees on local axes)
  rot(n, x = 0, y = 0, z = 0) { const b = this.bones[n]; if (!b) return; Q.setFromEuler(E.set(x, y, z)); b.quaternion.multiply(Q); }
  setPose(n, x = 0, y = 0, z = 0) { const b = this.bones[n]; if (!b) return; b.quaternion.copy(this.rest[n]); Q.setFromEuler(E.set(x, y, z)); b.quaternion.multiply(Q); }

  animate(dt, state, speed = 0, extra = {}) {
    this.t += dt; this.phase += dt * Math.max(1, speed) * 2;
    const seated = /^(sit|drive|drink|sitbench|eat)$/.test(state), posed = seated || /^(down|pray)$/.test(state);
    let k = 'idle', ts = 1;
    if (state === 'walk') { k = 'walk'; ts = Math.max(0.6, speed / 1.6); }
    else if (state === 'run') { k = 'run'; ts = Math.max(0.7, speed / 5.2); }
    else if (state === 'sprint') { k = 'run'; ts = 1.35; }
    else if (state === 'crouch') { k = speed > 0.3 ? 'walk' : 'sneak'; ts = 0.6; }
    else if (state === 'air') { k = 'run'; ts = 0.05; }
    else if (state === 'talk' || state === 'chat' || extra.talk) k = 'agree';
    if (posed) k = 'idle';
    this.play(k, 0.25, ts);
    this.mixer.update(dt);
    this.model.position.y = 0; this.model.rotation.set(0, 0, 0);
    // procedural layers on top of the clip
    if (state === 'crouch' && speed > 0.3) { this.rot('LeftUpLeg', -0.6); this.rot('RightUpLeg', -0.6); this.rot('LeftLeg', 0.9); this.rot('RightLeg', 0.9); this.rot('Spine', 0.35); this.model.position.y = -0.3; }
    if (seated) {
      this.setPose('LeftUpLeg', -1.45, 0, 0.05); this.setPose('RightUpLeg', -1.45, 0, -0.05); this.setPose('LeftLeg', 1.5); this.setPose('RightLeg', 1.5);
      this.setPose('LeftFoot', 0.2); this.setPose('RightFoot', 0.2); this.setPose('Hips', 0); this.setPose('Spine', 0.05);
      this.model.position.y = -0.42 * this.model.scale.y / (this.model.scale.y || 1) * 1;
      if (state === 'drive') { this.armsForward(extra.steer || 0); }
      else if (state === 'drink' || state === 'eat') {
        const cyc = (this.t % 7) / 7, raise = cyc < 0.22 ? Math.sin(cyc / 0.22 * Math.PI) : 0;
        this.setPose('LeftArm', 0.9, 0, -0.2); this.setPose('LeftForeArm', 0, 0, 0); this.setPose('LeftForeArm', 0, -1.4, 0);
        this.setPose('RightArm', 0.9 + raise * 0.3, 0, 0.2 - raise * 0.3); this.setPose('RightForeArm', 0, 1.2 + raise * 1.0, 0);
        this.setPose('Head', -raise * 0.25 + 0.05, Math.sin(this.t * 0.5) * 0.25 * (1 - raise), 0);
      } else if (state === 'sitbench') { this.setPose('LeftArm', 1.0, 0, -0.1); this.setPose('RightArm', 1.0, 0, 0.1); this.setPose('LeftForeArm', 0, -0.9, 0); this.setPose('RightForeArm', 0, 0.9, 0); this.setPose('Head', 0, Math.sin(this.t * 0.3) * 0.5, 0); }
      else this.setPose('Head', 0, Math.sin(this.t * 0.4) * 0.3, 0);
    }
    if (state === 'down') { this.model.rotation.x = -Math.PI / 2; this.model.position.y = 0.15; this.setPose('LeftArm', 0.6, 0, -0.9); this.setPose('RightArm', 0.6, 0, 0.9); this.setPose('RightUpLeg', -0.4); this.setPose('RightLeg', 0.7); }
    if (state === 'pray') { this.setPose('LeftArm', 1.0, 0.6, -0.4); this.setPose('RightArm', 1.0, -0.6, 0.4); this.setPose('LeftForeArm', 0, -1.9, 0); this.setPose('RightForeArm', 0, 1.9, 0); this.rot('Head', 0.25); }
    if (state === 'phone' || extra.fidget === 'phone') { this.setPose('RightArm', 1.15, 0, 0.35); this.setPose('RightForeArm', 0, 1.9, 0); this.rot('Head', 0.35); }
    if (extra.fidget === 'arms') { this.setPose('LeftArm', 1.1, 0.5, -0.5); this.setPose('RightArm', 1.1, -0.5, 0.5); this.setPose('LeftForeArm', 0, -1.9, 0); this.setPose('RightForeArm', 0, 1.9, 0); }
    if (state === 'interact' || extra.photo) { this.setPose('RightArm', extra.photo ? 0.3 : 0.6, 0, 0.9); this.setPose('RightForeArm', 0, extra.photo ? 1.6 : 0.3, 0); if (extra.photo) { this.setPose('LeftArm', 0.3, 0, -0.9); this.setPose('LeftForeArm', 0, -1.6, 0); } }
    if (state === 'browse') { this.rot('Spine1', 0.2); this.rot('Head', 0.3, Math.sin(this.t * 0.6) * 0.4); }
    if (extra.headPitch != null && !seated) this.rot('Neck', extra.headPitch * 0.4);
    if (this.head.rotation.y) { this.rot('Head', 0, this.head.rotation.y * 0.8, 0); this.head.rotation.y *= 0.9; }
    if (extra.slap > 0) { const k = Math.sin(Math.min(1, extra.slap) * Math.PI); this.setPose('RightArm', 0.5 + k * 1.1, -k * 0.6, 0.6 - k * 0.2); this.setPose('RightForeArm', 0, 0.4 + k * 0.6, 0); this.rot('Spine1', 0, -k * 0.3, 0); }
    if (extra.hit > 0) { const k = Math.sin(Math.min(1, extra.hit) * Math.PI); this.rot('Head', k * 0.5, k * 0.3, 0); this.rot('Spine1', k * 0.15); }
    if (extra.landK) this.model.position.y -= extra.landK * 0.1;
    // keep the cup in the right hand
    this.cup.visible = state === 'drink';
    if (this.cup.visible) { const h = this.bones.RightHand; h.updateWorldMatrix(true, false); this.root.updateWorldMatrix(true, false); const p = new THREE.Vector3(); h.getWorldPosition(p); this.root.worldToLocal(p); this.cup.position.copy(p); }
  }
  armsForward(steer) { this.setPose('LeftArm', 1.2, 0.2, -0.3 + steer * 0.2); this.setPose('RightArm', 1.2, -0.2, 0.3 + steer * 0.2); this.setPose('LeftForeArm', 0, -0.7, 0); this.setPose('RightForeArm', 0, 0.7, 0); }
}

// map our skin colour to a multiplier for the avatar's skin texture
function skinMul(hex) { const c = new THREE.Color(hex || '#c69071'); const base = new THREE.Color('#c08a68'); return '#' + new THREE.Color(Math.min(1, c.r / base.r * 0.85), Math.min(1, c.g / base.g * 0.85), Math.min(1, c.b / base.b * 0.85)).getHexString(); }
