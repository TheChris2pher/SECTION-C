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
import MX from '../../assets/mixamo_anims.json';
import { applyOutfit } from './outfits.js';
import soldierAnims from '../../assets/opt/soldier_anims.glb';
// realistic MakeHuman-based people (humanforge, CC0 assets) with a Mixamo skeleton, plus the Soldier
import hKrish from '../../assets/humans_opt/krish.glb';
import hAalok from '../../assets/humans_opt/aalok.glb';
import hKushal from '../../assets/humans_opt/kushal.glb';
import hNiraj from '../../assets/humans_opt/niraj.glb';
import hSuit from '../../assets/humans_opt/m_suit.glb';
import hWork from '../../assets/humans_opt/m_work.glb';
import hTee from '../../assets/humans_opt/m_tee.glb';
import hOld from '../../assets/humans_opt/m_old.glb';
import hJacket from '../../assets/humans_opt/m_jacket.glb';
import hFCasual from '../../assets/humans_opt/f_casual.glb';
import hFOffice from '../../assets/humans_opt/f_office.glb';
import hFDress from '../../assets/humans_opt/f_dress.glb';
import hSoldier from '../../assets/humans_opt/soldier.glb';
const HF = { krish: hKrish, aalok: hAalok, kushal: hKushal, niraj: hNiraj, m_suit: hSuit, m_work: hWork, m_tee: hTee, m_old: hOld, m_jacket: hJacket, f_casual: hFCasual, f_office: hFOffice, f_dress: hFDress, soldier: hSoldier };
export const NPC_MODELS = { male: ['m_tee', 'm_work', 'm_old', 'm_jacket', 'm_suit'], female: ['f_casual', 'f_office', 'f_dress'] };
const STRIP = (n) => n.replace(/^mixamorig:?/, '');
const _v1 = new THREE.Vector3();
// Analytic two-bone IK (thigh + shin) that keeps the knee in its animated bend plane.
function twoBoneIK(upper, lower, a, b, c, target) {
  const la = a.distanceTo(b), lb = b.distanceTo(c), at = target.clone().sub(a), d = Math.min(Math.max(at.length(), 1e-4), la + lb - 1e-4);
  const dir = at.normalize(), cur = b.clone().sub(a);
  let pole = cur.clone().sub(dir.clone().multiplyScalar(cur.dot(dir))); if (pole.lengthSq() < 1e-8) return; pole.normalize();
  const cosA = Math.max(-1, Math.min(1, (la * la + d * d - lb * lb) / (2 * la * d))), sinA = Math.sqrt(1 - cosA * cosA);
  const nb = a.clone().add(dir.clone().multiplyScalar(la * cosA)).add(pole.multiplyScalar(la * sinA));
  const rot = (bone, from, to) => { const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()); const w = bone.getWorldQuaternion(new THREE.Quaternion()); const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion()); bone.quaternion.copy(pw.invert().multiply(q.multiply(w))); bone.updateMatrixWorld(true); };
  rot(upper, b.clone().sub(a), nb.clone().sub(a));
  const nc = lower.children.find(x => x.isBone)?.getWorldPosition(new THREE.Vector3()) || c; // ankle after the thigh moved
  const kn = lower.getWorldPosition(new THREE.Vector3());
  rot(lower, nc.clone().sub(kn), target.clone().sub(kn));
}
export const BASES = {};

const A = { ready: false };
const buf = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
const parse = (u8) => new Promise((res, rej) => new GLTFLoader().parse(buf(u8), '', res, rej));

// Retarget Mixamo clips onto the avatar: rename bones and convert each rotation from
// the source rig's rest pose to the target rig's rest pose: q' = restT * inv(restS) * q
function retarget(clip, name, srcScene, B = A) {
  const srcRest = {}; srcScene.traverse(o => { if (o.name) srcRest[o.name.replace(/^mixamorig:?/, '')] = o.quaternion.clone(); });
  const tracks = [], q = new THREE.Quaternion(), fix = new THREE.Quaternion();
  for (const t of clip.tracks) {
    if (!t.name.endsWith('.quaternion')) continue;
    const bone = t.name.split('.')[0].replace(/^mixamorig:?/, ''), rT = B.rest[bone], rS = srcRest[bone];
    if (!rT || !rS) continue;
    fix.copy(rS).invert().premultiply(rT);
    const v = t.values.slice();
    for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i).premultiply(fix); q.toArray(v, i); }
    tracks.push(new THREE.QuaternionKeyframeTrack((B.nameOf?.[bone] || bone) + '.quaternion', t.times, v));
  }
  return new THREE.AnimationClip(name, clip.duration, tracks);
}

// Mixamo clips stored compactly (bone, q|p, times, values); positions only for Hips (vertical only)
function retargetMx(name, c, B = A) {
  const tracks = [], q = new THREE.Quaternion(), fix = new THREE.Quaternion(), rS = new THREE.Quaternion();
  const N = (b) => B.nameOf?.[b] || b;
  const hipT = B.restPos?.Hips, k = hipT ? hipT.y / (c.hipY || 100) : 0.01;
  for (const [bone, prop, times, vals] of c.tracks) {
    const rT = B.rest[bone]; if (!rT) continue;
    if (prop === 'q') {
      const r = MX.rest[bone]; if (!r) continue; rS.fromArray(r); fix.copy(rS).invert().premultiply(rT);
      const v = vals.slice(); for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i).premultiply(fix).normalize(); q.toArray(v, i); }
      tracks.push(new THREE.QuaternionKeyframeTrack(N(bone) + '.quaternion', times, v));
    } else if (bone === 'Hips' && hipT) {
      const v = []; for (let i = 0; i < vals.length; i += 3) v.push(hipT.x, hipT.y + (vals[i + 1] - (c.hipY || 100)) * k, hipT.z);
      tracks.push(new THREE.VectorKeyframeTrack(N('Hips') + '.position', times, v));
    }
  }
  return new THREE.AnimationClip(name, c.d, tracks);
}
export async function loadHumanAssets() {
  try {
    const [man, a, b, sa] = await Promise.all([parse(manGlb), parse(animA), parse(animB), parse(soldierAnims).catch(() => null)]);
    A.sa = sa;
    A.man = man.scene;
    A.man.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    const box = new THREE.Box3().setFromObject(A.man); A.height = box.max.y - box.min.y;
    A.rest = {}; A.restPos = {}; A.man.traverse(o => { if (o.isBone) { A.rest[o.name] = o.quaternion.clone(); A.restPos[o.name] = o.position.clone(); } });
    // measure the skull in the head bone's space (for fitting hair)
    A.man.updateMatrixWorld(true);
    let headMesh = null, headBone = null; A.man.traverse(o => { if (o.isMesh && /Wolf3D_Head/.test(o.name)) headMesh = o; if (o.isBone && o.name === 'Head') headBone = o; });
    if (headMesh && headBone) {
      headMesh.geometry.computeBoundingBox(); const bb = headMesh.geometry.boundingBox.clone().applyMatrix4(headMesh.matrixWorld);
      const inv = headBone.matrixWorld.clone().invert(), c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
      const topW = new THREE.Vector3(c.x, bb.max.y, c.z);
      A.skull = { center: c.clone().applyMatrix4(inv), top: topW.applyMatrix4(inv), radius: Math.max(size.x, size.z) * 0.5, height: size.y, scale: headBone.getWorldScale(new THREE.Vector3()).x };
    }
    const get = (g, n) => g.animations.find(x => x.name === n); A.src = { a, b, get };
    A.clips = {
      idle: retarget(get(b, 'idle'), 'idle', b.scene), walk: retarget(get(b, 'walk'), 'walk', b.scene), run: retarget(get(b, 'run'), 'run', b.scene), idleA: retarget(get(a, 'Idle'), 'idleA', a.scene),
      sneak: retarget(get(b, 'sneak_pose'), 'sneak', b.scene), agree: retarget(get(b, 'agree'), 'agree', b.scene), shake: retarget(get(b, 'headShake'), 'shake', b.scene), idle2: retarget(get(b, 'idle'), 'idle2', b.scene),
    };
    try { for (const [k, c] of Object.entries(MX.clips)) A.clips['mx_' + k] = retargetMx('mx_' + k, c); } catch (e) { console.warn('[realhuman] mixamo clips', e); }
    A.kind = 'rpm'; BASES.rpm = A;
    A.ready = true;
    // realistic people: parsed in parallel; each failure only drops that one model
    await Promise.all(Object.entries(HF).map(async ([k, u8]) => { try { BASES[k] = makeBase((await parse(u8)).scene, k); } catch (e) { console.warn('[realhuman] model', k, e); } }));
  } catch (e) { console.warn('[realhuman] assets failed, using procedural humans', e); }
  return A.ready;
}
export const realHumansReady = () => A.ready;
export const hasModel = (k) => !!BASES[k];
// world rest rotations of every bone (and of each bone's parent node), by stripped bone name
function worldRests(root) {
  root.updateMatrixWorld(true); const W = {}, P = {}, q = new THREE.Quaternion();
  root.traverse(o => { if (!o.isBone && !(o.name && !o.isMesh && o.children.length)) return; const n = STRIP(o.name); W[n] = o.getWorldQuaternion(new THREE.Quaternion()); P[n] = o.parent ? o.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion(); });
  return { W, P };
}
// source world rests for the compact Mixamo clips, chained along the target's bone hierarchy
function mxWorldRests(B) {
  const W = {}, P = {};
  const walk = (o, pw) => { for (const c of o.children) { if (c.isBone) { const n = STRIP(c.name), r = MX.rest[n] ? new THREE.Quaternion().fromArray(MX.rest[n]) : c.quaternion.clone(); P[n] = pw.clone(); W[n] = pw.clone().multiply(r); walk(c, W[n]); } else walk(c, pw); } };
  walk(B.scene, new THREE.Quaternion()); return { W, P };
}
// q_target = inv(C_parent) * q_source * C_bone, with C = inv(sourceWorldRest) * targetWorldRest
function retargetW(tracksIn, name, dur, S, B, hipY, TW) {
  const T = { W: TW || B.wr.W, P: B.wr.P }, tracks = [], q = new THREE.Quaternion(), Cb = new THREE.Quaternion(), Cp = new THREE.Quaternion();
  const hipT = B.restPos.Hips, k = hipT && hipY ? hipT.y / hipY : 0;
  for (const [bone, prop, times, vals] of tracksIn) {
    if (!T.W[bone] || !S.W[bone]) continue;
    if (prop === 'q') {
      const pn = B.parentOf[bone]; Cb.copy(S.W[bone]).invert().multiply(T.W[bone]); if (pn && T.W[pn] && S.W[pn]) Cp.copy(S.W[pn]).invert().multiply(T.W[pn]).invert(); else Cp.copy(S.P[bone]).invert().multiply(T.P[bone]).invert();
      const v = new Float32Array(vals.length); for (let i = 0; i < vals.length; i += 4) { q.fromArray(vals, i); q.premultiply(Cp).multiply(Cb).normalize(); q.toArray(v, i); }
      tracks.push(new THREE.QuaternionKeyframeTrack(B.nameOf[bone] + '.quaternion', times, v));
    } else if (bone === 'Hips' && k) { const v = []; for (let i = 0; i < vals.length; i += 3) v.push(hipT.x, hipT.y + (vals[i + 1] - hipY) * k, hipT.z); tracks.push(new THREE.VectorKeyframeTrack(B.nameOf.Hips + '.position', times, v)); }
  }
  return new THREE.AnimationClip(name, dur, tracks);
}
// The new people are bound in an A-pose, the animations in a T-pose. Turn each target bone (top-down)
// so it points the same way as the source rest pose, and use that as the target rest for retargeting.
function alignedRests(B, S, srcScene) {
  const bones = []; B.scene.traverse(o => { if (o.isBone) bones.push(o); });
  const saved = bones.map(b => b.quaternion.clone()); B.scene.updateMatrixWorld(true);
  const Ps = {}, out = {}, v = new THREE.Vector3(), a = new THREE.Vector3(), c2 = new THREE.Vector3(), q = new THREE.Quaternion(), wp = new THREE.Quaternion();
  // T-pose joint positions from the animation rig (same Mixamo bone names)
  const src = srcScene || A.src.b.scene; src.userData.pos ||= (() => { const o = {}; src.updateMatrixWorld(true); src.traverse(x => { if (x.name) o[STRIP(x.name)] = x.getWorldPosition(new THREE.Vector3()); }); return o; })();
  for (const b of bones) { const n = STRIP(b.name); Ps[n] = src.userData.pos[n] ? src.userData.pos[n].clone() : null; }
  for (const b of bones) {
    const n = STRIP(b.name), child = b.children.find(c => c.isBone);
    if (child && S.W[n] && !/Hand|Foot|Toe|Head|Neck|Spine|Hips|Shoulder/.test(n) || (child && /Shoulder/.test(n) && S.W[n])) {
      const cn = STRIP(child.name); b.updateWorldMatrix(true, true);
      b.getWorldPosition(a); child.getWorldPosition(c2); const dt = c2.sub(a).normalize(), ds = (Ps[cn] && Ps[n]) ? Ps[cn].clone().sub(Ps[n]).normalize() : dt.clone();
      if (!Ps[cn] || !Ps[n]) { out[n] = b.getWorldQuaternion(new THREE.Quaternion()); continue; }
      if (dt.lengthSq() > 0.5) { q.setFromUnitVectors(dt, ds); b.getWorldQuaternion(wp); const nw = q.multiply(wp); b.parent.getWorldQuaternion(wp); b.quaternion.copy(wp.invert().multiply(nw)); b.updateWorldMatrix(false, true); }
    }
    out[n] = b.getWorldQuaternion(new THREE.Quaternion());
  }
  bones.forEach((b, i) => b.quaternion.copy(saved[i])); B.scene.updateMatrixWorld(true);
  return out;
}
// The hips' up/down motion (knees bend → body drops) in world space, scaled by hip height and
// turned into the target's hips position track. Without it the feet float during walk/run cycles.
function hipTrack(clip, srcScene, B) {
  const tr = clip.tracks.find(t => /Hips\.position$/.test(t.name)); if (!tr) return null;
  srcScene.updateMatrixWorld(true); B.scene.updateMatrixWorld(true);
  let sh = null, th = null; srcScene.traverse(o => { if (!sh && /Hips$/.test(o.name)) sh = o; }); B.scene.traverse(o => { if (!th && o.isBone && /Hips$/.test(o.name)) th = o; });
  if (!sh || !th) return null;
  const Ms = sh.parent.matrixWorld, Mt = th.parent.matrixWorld, iMt = Mt.clone().invert();
  const sRest = sh.getWorldPosition(new THREE.Vector3()), tRest = th.getWorldPosition(new THREE.Vector3());
  const k = tRest.y / Math.max(1e-3, sRest.y); // both rigs stand on y = 0
  const v = new THREE.Vector3(), out = new Float32Array(tr.values.length);
  for (let i = 0; i < tr.values.length; i += 3) { v.set(tr.values[i], tr.values[i + 1], tr.values[i + 2]).applyMatrix4(Ms); const dy = (v.y - sRest.y) * k; v.set(tRest.x, tRest.y + dy, tRest.z).applyMatrix4(iMt); out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z; }
  return new THREE.VectorKeyframeTrack(B.nameOf.Hips + '.position', tr.times, out);
}
const withHips = (clip, src, srcScene, B) => { try { const h = hipTrack(src, srcScene, B); if (h) clip.tracks.push(h); clip.resetDuration?.(); clip.duration = src.duration; } catch (e) { console.warn('[realhuman] hips', e); } return clip; };
const clipToTracks = (clip) => clip.tracks.filter(t => t.name.endsWith('.quaternion')).map(t => [STRIP(t.name.split('.')[0]), 'q', t.times, t.values]);
function makeBase(scene, kind) {
  const B = { scene, kind, hf: true, flip: kind === 'soldier' ? Math.PI : 0, rest: {}, restPos: {}, nameOf: {} };
  scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } if (o.isBone) { const n = STRIP(o.name); B.rest[n] = o.quaternion.clone(); B.restPos[n] = o.position.clone(); B.nameOf[n] = o.name; } });
  const box = new THREE.Box3().setFromObject(scene); B.height = box.max.y - box.min.y;
  const { b, get } = A.src;
  B.wr = worldRests(scene); A.srcW ||= worldRests(b.scene); const MW = mxWorldRests(B);
  B.parentOf = {}; scene.traverse(o => { if (o.isBone && o.parent?.isBone) B.parentOf[STRIP(o.name)] = STRIP(o.parent.name); });
  const TX1 = alignedRests(B, A.srcW), TX2 = alignedRests(B, MW);
  const X = (n, nm) => { const c = get(b, n); return withHips(retargetW(clipToTracks(c), nm, c.duration, A.srcW, B, 0, TX1), c, b.scene, B); };
  B.clips = { idle: X('idle', 'idle'), walk: X('walk', 'walk'), run: X('run', 'run'), sneak: X('sneak_pose', 'sneak'), agree: X('agree', 'agree') };
  B.clips.xb_idle = B.clips.idle; B.clips.xb_walk = B.clips.walk; B.clips.xb_run = B.clips.run; // Xbot versions kept for comparison
  // real motion capture (Mixamo, via three.js Soldier) for standing, walking and running
  if (A.sa) try {
    A.saW ||= worldRests(A.sa.scene); const TX3 = alignedRests(B, A.saW, A.sa.scene);
    for (const [src, nm] of [['Idle', 'idle'], ['Walk', 'walk'], ['Run', 'run']]) { const c = A.sa.animations.find(x => x.name === src); if (c) B.clips['sa_' + nm] = withHips(retargetW(clipToTracks(c), 'sa_' + nm, c.duration, A.saW, B, 0, TX3), c, A.sa.scene, B); }
    // NOTE: the Soldier rig faces the other way, so its clips bend the knees backwards once copied.
    // Idle, walk and run all come from the Xbot clips (knees bend the right way); sa_* stay only for reference.
    B.mocap = true; B.walkSpd = 1.15; B.runSpd = 3.6; // measured from the clips' strides; runs cycle a bit faster than their natural jog
  } catch (e) { console.warn('[realhuman] soldier clips', e); }
  for (const [k, c] of Object.entries(MX.clips)) B.clips['mx_' + k] = retargetW(c.tracks.map(([bn, pr, ti, va]) => [bn, pr, new Float32Array(ti), new Float32Array(va)]), 'mx_' + k, c.d, MW, B, c.hipY || 100, TX2);
  return B;
}

const tint = (hex) => new THREE.Color(hex);
const Q = new THREE.Quaternion(), E = new THREE.Euler();

export class RealHuman {
  // look: { meters, skin, coatColor, shirt, pants, shoes, beard, muscle, fat, build, hair }
  constructor(look) {
    this.root = new THREE.Group(); this.phase = 0; this.t = 0;
    const B = (look.model && BASES[look.model]) || A; this.B = B;
    if (B !== A) return this.initHF(look, B);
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
    if (look.headgear && this.hair) { // police cap / army helmet / beanie
      const g = this.hair, R = g.children[0].geometry.parameters.radius, hm = new THREE.MeshStandardMaterial({ color: look.hat || '#222', roughness: look.headgear === 'helmet' ? 0.6 : 0.85 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R * (look.headgear === 'helmet' ? 1.22 : 1.1), 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hm); dome.position.y = -R * 0.08; dome.castShadow = true; g.add(dome);
      if (look.headgear === 'cap') { const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.75, R * 0.75, R * 0.06, 16, 1, false, -Math.PI / 2, Math.PI), hm); brim.position.set(0, -R * 0.05, R * 0.55); brim.scale.set(1, 1, 1.3); g.add(brim); }
      if (look.headgear === 'helmet') { const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.2, R * 0.08, 6, 20), hm); rim.rotation.x = Math.PI / 2; rim.position.y = -R * 0.08; g.add(rim); }
    }
    this.head = new THREE.Object3D(); // NPC code rotates head.rotation.y: forwarded to the Head bone
    this.mixer = new THREE.AnimationMixer(m); this.actions = {};
    for (const [k, c] of Object.entries(A.clips)) { const a = this.mixer.clipAction(c); a.enabled = true; this.actions[k] = a; }
    this.cur = null; this.play('idle');
    // tea cup in the right hand
    this.cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.3 }));
    this.cup.visible = false; this.root.add(this.cup);
  }
  // realistic MakeHuman / Soldier based person
  initHF(look, B) {
    const m = skClone(B.scene); this.model = m; this.root.add(m); this.flip = B.flip;
    const s = (look.meters || B.height) / B.height; m.scale.setScalar(s);
    this.bones = {}; m.traverse(o => { if (o.isBone) this.bones[STRIP(o.name)] = o; });
    this.headMeshes = []; const meshes = []; m.updateMatrixWorld(true);
    m.traverse(o => { if (!o.isMesh) return; o.material = o.material.clone(); o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; meshes.push({ o, h: bb.max.y - bb.min.y, cy: (bb.max.y + bb.min.y) / 2, blend: o.material.transparent }); });
    const H = B.height;
    // outfit = the tallest mesh after the body; hair = the biggest see-through mesh up at the head
    const body = meshes.slice().sort((x, y) => y.o.geometry.attributes.position.count - x.o.geometry.attributes.position.count)[0]; const outfit = meshes.filter(x => x !== body && !x.blend && x.h > H * 0.35).sort((x, y) => y.h - x.h)[0];
    if (look.tint && outfit) outfit.o.material.color = new THREE.Color(look.tint);
    if (look.tint2) for (const x of meshes) if (x !== body && x !== outfit && !x.blend && x.cy < H * 0.12) x.o.material.color = new THREE.Color(look.tint2); // shoes
    for (const x of meshes) if (x !== body && x !== outfit && x.cy > H * 0.8) this.headMeshes.push(x.o);
    const hairMesh = meshes.filter(x => x.blend && x.cy > H * 0.8).sort((x, y) => y.h - x.h)[0];
    if (look.hairColor && hairMesh && B.kind !== 'soldier') hairMesh.o.material.color = new THREE.Color(look.hairColor);
    if (look.outfit && B.kind !== 'soldier') { try { applyOutfit(this, look, { body, outfit, meshes, hairMesh }); } catch (e) { console.warn('[outfit]', e); } }
    this.rest = {}; for (const [n, bn] of Object.entries(this.bones)) this.rest[n] = bn.quaternion.clone();
    // headgear on the head bone (police cap, helmet, beanie)
    const hb = this.bones.Head, top = this.bones.HeadTop_End;
    if (look.headgear && hb && top && B.kind !== 'soldier') {
      const L = top.position.length(), up = top.position.clone().normalize(), g = new THREE.Group(); hb.add(g); this.hair = g;
      g.position.copy(up).multiplyScalar(L * 0.42); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      const R = L * 0.52, hm = new THREE.MeshStandardMaterial({ color: look.hat || '#222', roughness: 0.8 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R * (look.headgear === 'helmet' ? 1.18 : 1.06), 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hm); dome.castShadow = true; g.add(dome);
      if (look.headgear === 'cap') { const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.75, R * 0.75, R * 0.06, 16, 1, false, -Math.PI / 2, Math.PI), hm); brim.position.set(0, 0, R * 0.55); brim.scale.set(1, 1, 1.3); g.add(brim); }
      if (look.headgear === 'helmet' && hairMesh) hairMesh.o.visible = false;
      this.headMeshes.push(dome);
    }
    this.head = new THREE.Object3D();
    this.mixer = new THREE.AnimationMixer(m); this.actions = {};
    for (const [k, c] of Object.entries(B.clips)) { const a = this.mixer.clipAction(c); a.enabled = true; this.actions[k] = a; }
    this.cur = null; this.play('idle');
    this.cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.3 }));
    this.cup.visible = false; this.root.add(this.cup);
  }
  // 1D blend space: idle (0 m/s) — walk (B.walkSpd) — run (B.runSpd). Walk and run share one phase so
  // their footfalls line up while blending; the phase advances by distance travelled / stride length.
  locomotion(dt, v, on) {
    const A = this.actions, B = this.B; if (!B?.hf || !A.walk || !A.run || !A.idle) return;
    const W = B.walkSpd || 1.15, R = B.runSpd || 3.6;
    let wi = 0, ww = 0, wr = 0;
    if (v < 0.12) wi = 1; else if (v < W) { ww = Math.min(1, v / W); wi = 1 - ww; } else if (v < R) { wr = (v - W) / (R - W); ww = 1 - wr; } else wr = 1;
    const L = this.loco ||= { wi: 1, ww: 0, wr: 0, phase: 0, master: 0 };
    const k = Math.min(1, dt * 9); L.wi += (wi - L.wi) * k; L.ww += (ww - L.ww) * k; L.wr += (wr - L.wr) * k;
    L.master += ((on ? 1 : 0) - L.master) * Math.min(1, dt * 7);
    if (L.master < 0.01 && !on) { for (const n of ['idle', 'walk', 'run']) if (A[n].isRunning() && this.cur !== n) A[n].setEffectiveWeight(0); return; }
    const dW = A.walk.getClip().duration, dR = A.run.getClip().duration;
    const cycW = W * dW, cycR = R * dR;                                         // metres covered per gait cycle
    const ws = L.ww + L.wr || 1, cyc = (L.ww * cycW + L.wr * cycR) / ws;
    let rate = v / Math.max(0.2, cyc); rate = Math.min(rate, (L.wr > 0.5 ? 1.8 / dR : 1.6 / dW));  // cycles per second (capped: no cartoon legs)
    L.phase = (L.phase + rate * dt) % 1;
    for (const [n, w] of [['idle', L.wi], ['walk', L.ww], ['run', L.wr]]) {
      const a = A[n]; if (!a.isRunning()) { a.reset(); a.setLoop(2201, Infinity); a.play(); }
      a.enabled = true; a.setEffectiveWeight(Math.max(0, w * L.master));
      if (n === 'idle') a.timeScale = 1; else { a.timeScale = 0; a.time = L.phase * a.getClip().duration; }
    }
  }
  // Foot IK: plants each foot on the terrain under it (slopes, kerbs of the height field), lowers the
  // pelvis for the lower foot, and keeps the foot's own orientation. Skipped on flat ground.
  footIK(heightAt) {
    if (!this.B?.hf || !heightAt) return;
    const b = this.bones, root = this.root; if (!b.LeftFoot || !b.LeftUpLeg) return;
    root.updateMatrixWorld(true);
    const rx = root.position.x, rz = root.position.z, g0 = heightAt(rx, rz);
    const side = (s) => { const f = b[s + 'Foot'].getWorldPosition(_v1); return { s, x: f.x, z: f.z, y: f.y, g: heightAt(f.x, f.z) - g0 }; };
    const L = side('Left'), R = side('Right');
    if (Math.abs(L.g) < 0.02 && Math.abs(R.g) < 0.02) { this._ikDrop = (this._ikDrop || 0) * 0.8; this.model.position.y += this._ikDrop; return; }
    const ank = this._ankleH ??= 0.08 * (this.model.scale.y || 1);
    const drop = Math.max(-0.4, Math.min(0, L.g, R.g)); this._ikDrop = (this._ikDrop || 0) + (drop - (this._ikDrop || 0)) * 0.35;
    this.model.position.y += this._ikDrop; root.updateMatrixWorld(true);
    for (const F of [L, R]) {
      const up = b[F.s + 'UpLeg'], kn = b[F.s + 'Leg'], ft = b[F.s + 'Foot'];
      const a = up.getWorldPosition(new THREE.Vector3()), k = kn.getWorldPosition(new THREE.Vector3()), c = ft.getWorldPosition(new THREE.Vector3());
      const planted = Math.max(0, Math.min(1, 1 - (c.y - (root.position.y + this._ikDrop) - ank) / 0.18));
      const raise = (F.g - this._ikDrop) * planted;
      const footQ = ft.getWorldQuaternion(new THREE.Quaternion());
      // tilt the planted foot to the slope under it (normal from the height field), max ~30°
      if (planted > 0.05) { const e = 0.25, nx = heightAt(c.x - e, c.z) - heightAt(c.x + e, c.z), nz = heightAt(c.x, c.z - e) - heightAt(c.x, c.z + e); const n = new THREE.Vector3(nx, 2 * e, nz).normalize();
        if (n.y > 0.7) { const tilt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); const ang = Math.acos(Math.min(1, n.y)), lim = Math.min(1, 0.55 / Math.max(1e-3, ang)); footQ.premultiply(new THREE.Quaternion().slerp(tilt, planted * lim)); } }
      const t = c.clone(); t.y += raise;
      if (Math.abs(raise) >= 0.005) twoBoneIK(up, kn, a, k, c, t);
      // keep the foot's world orientation from the animation
      ft.parent.updateWorldMatrix(true, false); ft.quaternion.copy(ft.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(footQ)); ft.updateMatrixWorld(true);
    }
  }
  handWorld(out) { const h = this.bones.RightHand; if (!h) return out.copy(this.root.position).setY(this.root.position.y + 1.2); h.updateWorldMatrix(true, false); return h.getWorldPosition(out); }
  setHeadVisible(v) { for (const o of this.headMeshes) if (!o.userData.hidden) o.visible = v; if (this.hair) this.hair.visible = v; }
  play(k, fade = 0.25, ts = 1, once = false) {
    const a = this.actions[k]; if (!a) return false; a.timeScale = ts;
    if (this.cur === k) return true; const prev = this.actions[this.cur];
    if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
    a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (prev) prev.fadeOut(fade);
    this.cur = k; return true;
  }
  has(k) { return !!this.actions[k]; }
  // rotate a bone relative to its animated pose (degrees on local axes)
  rot(n, x = 0, y = 0, z = 0) { const b = this.bones[n]; if (!b) return; Q.setFromEuler(E.set(x, y, z)); b.quaternion.multiply(Q); }
  setPose(n, x = 0, y = 0, z = 0) { const b = this.bones[n]; if (!b) return; b.quaternion.copy(this.rest[n]); Q.setFromEuler(E.set(x, y, z)); b.quaternion.multiply(Q); }

  animate(dt, state, speed = 0, extra = {}) {
    this.t += dt; this.phase += dt * Math.max(1, speed) * 2;
    const seated = /^(sit|drive|drink|sitbench|eat)$/.test(state), posed = seated || /^(down|pray)$/.test(state);
    let k = 'idle', ts = 1;
    const mc = this.B?.mocap;
    if (state === 'walk') { k = 'walk'; ts = Math.max(0.6, speed / (this.B?.walkSpd || (mc ? 1.45 : 1.6))); }
    else if (state === 'run') { k = 'run'; ts = Math.min(1.6, Math.max(0.7, speed / (this.B?.runSpd || 5.2))); }
    else if (state === 'sprint') { k = 'run'; ts = Math.min(1.8, Math.max(1.1, speed / (this.B?.runSpd || 5.2))); }
    else if (state === 'crouch') { k = speed > 0.3 ? 'walk' : 'sneak'; ts = 0.6; }
    else if (state === 'air') { k = 'run'; ts = 0.05; }
    else if (state === 'talk' || state === 'chat' || extra.talk) k = this.B?.hf ? 'idle' : 'agree';
    if (posed) k = 'idle';
    // motion-captured clips (Mixamo) where we have them
    const X = (n) => this.has('mx_' + n) ? 'mx_' + n : null; let once = false, mx = null;
    const longGun = extra.gun && extra.gun !== 'pistol';
    if (state === 'down') { mx = X(extra.deathAlt ? 'death_back' : 'death'); once = true; }
    else if (state === 'drive') mx = X('drive');
    else if (state === 'sit' || state === 'sitbench' || state === 'drink' || state === 'eat') mx = (extra.talk || state === 'chat') ? X('talk') || X('sit') : X('sit'); // 'Talking' mocap is a seated clip
    else if (state === 'pray') mx = X('pray');
    else if (state === 'phone') mx = X('phone');
    else if (state === 'crouch') mx = X(speed > 0.3 ? 'crouch_walk' : 'crouch_idle');
    else if (state === 'air' && this.B?.hf) { mx = X('jump'); once = true; }
    else if (extra.gesture && speed < 0.6 && !seated) mx = X(extra.gesture);   // dialogue gestures (wave, taunt…)

    else if (extra.reload && !seated) mx = X('reload');
    else if (extra.melee > 0) { mx = X(extra.meleeAlt ? 'cross_punch' : 'punch'); }
    else if (extra.aim && longGun) mx = state === 'run' || state === 'sprint' ? X('rifle_run') : state === 'walk' ? X('rifle_walk') : X(extra.firing ? 'rifle_fire' : 'rifle_aim');
    else if (extra.aim && extra.gun === 'pistol' && state === 'idle') mx = X('pistol_fire');
    else if (extra.revive) mx = X('kneel');
    if (mx) { k = mx; ts = mx === 'mx_crouch_walk' ? Math.min(1.6, Math.max(0.5, speed / 0.8)) : mx === 'mx_pistol_fire' ? (extra.firing ? 1.4 : 0.0001) : mx === 'mx_rifle_walk' ? Math.min(1.6, Math.max(0.6, speed / 1.06)) : mx === 'mx_rifle_run' ? Math.min(1.6, Math.max(0.7, speed / 3.5)) : mx === 'mx_jump' ? 1.15 : 1; }
    const usingMx = !!mx;
    // real-human bases: idle / walk / run come from one speed-driven blend space with a shared phase,
    // so the legs always step at the pace the character actually moves (no skating, no moonwalk)
    const locoOn = !!this.B?.hf && !mx && !posed && /^(idle|walk|run|sprint|talk|chat|interact|browse|phone|surrender|stand|wait)$/.test(state);
    if (locoOn) { if (this.cur !== '__loco') { const prev = this.actions[this.cur]; if (prev) prev.fadeOut(0.2); this.cur = '__loco'; } }
    else this.play(k, mx === 'mx_jump' ? 0.12 : 0.2, ts, once);
    this.locomotion(dt, locoOn ? (state === 'idle' || !/^(walk|run|sprint)$/.test(state) ? 0 : speed) : 0, locoOn);
    this.mixer.update(dt);
    this.model.position.y = 0; this.model.rotation.set(0, this.flip || 0, 0);
    const hf = !!this.B?.hf;
    // procedural layers on top of the clip
    if (state === 'crouch' && speed > 0.3 && !usingMx) { this.rot('LeftUpLeg', -0.6); this.rot('RightUpLeg', -0.6); this.rot('LeftLeg', 0.9); this.rot('RightLeg', 0.9); this.rot('Spine', 0.35); this.model.position.y = -0.3; }
    if (seated && !usingMx && !hf) {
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
    if (state === 'down' && !usingMx) { this.model.rotation.x = -Math.PI / 2; this.model.position.y = 0.15; this.setPose('LeftArm', 0.6, 0, -0.9); this.setPose('RightArm', 0.6, 0, 0.9); this.setPose('RightUpLeg', -0.4); this.setPose('RightLeg', 0.7); }
    if (state === 'pray' && !usingMx && !hf) { this.setPose('LeftArm', 1.0, 0.6, -0.4); this.setPose('RightArm', 1.0, -0.6, 0.4); this.setPose('LeftForeArm', 0, -1.9, 0); this.setPose('RightForeArm', 0, 1.9, 0); this.rot('Head', 0.25); }
    if (!hf && ((state === 'phone' && !usingMx) || extra.fidget === 'phone')) { this.setPose('RightArm', 1.15, 0, 0.35); this.setPose('RightForeArm', 0, 1.9, 0); this.rot('Head', 0.35); }
    if (extra.fidget === 'arms' && !hf) { this.setPose('LeftArm', 1.1, 0.5, -0.5); this.setPose('RightArm', 1.1, -0.5, 0.5); this.setPose('LeftForeArm', 0, -1.9, 0); this.setPose('RightForeArm', 0, 1.9, 0); }
    if ((state === 'interact' || extra.photo) && !hf) { this.setPose('RightArm', extra.photo ? 0.3 : 0.6, 0, 0.9); this.setPose('RightForeArm', 0, extra.photo ? 1.6 : 0.3, 0); if (extra.photo) { this.setPose('LeftArm', 0.3, 0, -0.9); this.setPose('LeftForeArm', 0, -1.6, 0); } }
    if (state === 'browse') { this.rot('Spine1', 0.2); this.rot('Head', 0.3, Math.sin(this.t * 0.6) * 0.4); }
    if (extra.headPitch != null && !seated) this.rot('Neck', extra.headPitch * 0.4);
    if (this.head.rotation.y) { this.rot('Head', 0, this.head.rotation.y * 0.8, 0); this.head.rotation.y *= 0.9; }
    if (extra.slap > 0 && !usingMx && !hf) { const k = Math.sin(Math.min(1, extra.slap) * Math.PI); this.setPose('RightArm', 0.5 + k * 1.1, -k * 0.6, 0.6 - k * 0.2); this.setPose('RightForeArm', 0, 0.4 + k * 0.6, 0); this.rot('Spine1', 0, -k * 0.3, 0); }
    if (extra.hit > 0) { const k = Math.sin(Math.min(1, extra.hit) * Math.PI); this.rot('Head', k * 0.5, k * 0.3, 0); this.rot('Spine1', k * 0.15); }
    if (extra.aim && !seated && !hf && !(usingMx && /rifle|pistol/.test(k))) { // two-handed aim along the view, pitched up/down
      const pt = -(extra.aimPitch || 0);
      this.setPose('RightArm', 1.5 + pt * 0.9, -0.35, 0.15); this.setPose('RightForeArm', 0, 0.15, 0); this.setPose('RightHand', 0, 0, 0);
      this.setPose('LeftArm', 1.4 + pt * 0.9, 0.55, -0.35); this.setPose('LeftForeArm', 0, -0.9, 0);
      this.rot('Spine1', 0, -0.25, 0); this.rot('Neck', pt * 0.3, 0.2, 0);
    }
    if (extra.hands && !hf) { this.setPose('LeftArm', -0.2, 0, -2.6); this.setPose('RightArm', -0.2, 0, 2.6); this.setPose('LeftForeArm', 0, -0.6, 0); this.setPose('RightForeArm', 0, 0.6, 0); }
    if (extra.landK && !hf) this.model.position.y -= extra.landK * 0.1;
    if (extra.pose) for (const [n, x, y, z, w = 1] of extra.pose) this.rot(n, x * w, y * w, z * w); // additive acting poses (cutscenes)
    if (hf && extra.ground) this.footIK(extra.ground);
    if (this.hatSync) this.hatSync();
    // keep the cup in the right hand
    this.cup.visible = state === 'drink' || extra.gesture === 'drink';
    if (this.cup.visible) { const h = this.bones.RightHand; h.updateWorldMatrix(true, false); this.root.updateWorldMatrix(true, false); const p = new THREE.Vector3(); h.getWorldPosition(p); this.root.worldToLocal(p); this.cup.position.copy(p); }
  }
  armsForward(steer) { this.setPose('LeftArm', 1.2, 0.2, -0.3 + steer * 0.2); this.setPose('RightArm', 1.2, -0.2, 0.3 + steer * 0.2); this.setPose('LeftForeArm', 0, -0.7, 0); this.setPose('RightForeArm', 0, 0.7, 0); }
}

// map our skin colour to a multiplier for the avatar's skin texture
function skinMul(hex) { const c = new THREE.Color(hex || '#c69071'); const base = new THREE.Color('#c08a68'); return '#' + new THREE.Color(Math.min(1, c.r / base.r * 0.85), Math.min(1, c.g / base.g * 0.85), Math.min(1, c.b / base.b * 0.85)).getHexString(); }
