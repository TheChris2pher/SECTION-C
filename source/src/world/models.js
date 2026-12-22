// Ready-made 3D models (CC0, Quaternius via the shooter-asset-library on GitHub):
// realistic cars (sedan, SUV, sports, police, taxi) and guns. Embedded in the build and
// parsed once at start-up; everything falls back to the procedural models if missing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import cop from '../../assets/lib/q-cars-cop.glb';
import car1 from '../../assets/lib/q-cars-normalcar1.glb';
import car2 from '../../assets/lib/q-cars-normalcar2.glb';
import sport1 from '../../assets/lib/q-cars-sportscar.glb';
import sport2 from '../../assets/lib/q-cars-sportscar2.glb';
import suv from '../../assets/lib/q-cars-suv.glb';
import taxi from '../../assets/lib/q-cars-taxi.glb';
import gPistol from '../../assets/lib/q-guns50-pistol-1.glb';
import gSmg from '../../assets/lib/q-guns50-submachinegun-1.glb';
import gShot from '../../assets/lib/q-guns50-shotgun-1.glb';
import gRifle from '../../assets/lib/q-guns50-assaultrifle-1.glb';
import gSniper from '../../assets/lib/q-guns50-sniperrifle-1.glb';

const SRC = { cop, car1, car2, sport1, sport2, suv, taxi, pistol: gPistol, smg: gSmg, shotgun: gShot, rifle: gRifle, sniper: gSniper };
const PAINT_NAMES = /^(Blue|LightBlue|Orange|DarkOrange|White|Yellow|Material\.007)$/;
export const Models = { ready: false, s: {} };
const buf = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);

export async function loadModels() {
  const loader = new GLTFLoader();
  await Promise.all(Object.entries(SRC).map(async ([k, u8]) => {
    try { const g = await new Promise((res, rej) => loader.parse(buf(u8), '', res, rej)); Models.s[k] = g.scene; g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
    catch (e) { console.warn('[models]', k, e); }
  }));
  Models.ready = true;
}

const hash = (s) => [...String(s)].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);
// a car model fitted to the vehicle type's length; returns null to use the procedural one
export function carModel(type, def, color) {
  let key = null;
  if (type === 'police') key = 'cop';
  else if (type === 'suv') key = 'suv';
  else if (type === 'sports') key = hash(color) % 2 ? 'sport1' : 'sport2';
  else if (type === 'sedan') key = /^#(d8b02a|e8c020|f0c030)$/i.test(color) ? 'taxi' : hash(color) % 2 ? 'car1' : 'car2';
  const src = key && Models.s[key]; if (!src) return null;
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const m = src.clone(true); body.add(m);
  const paint = [], lights = [];
  m.traverse(o => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    if (key !== 'cop' && key !== 'taxi' && PAINT_NAMES.test(o.name)) { o.material.color = new THREE.Color(color); o.material.metalness = 0.5; o.material.roughness = 0.35; paint.push(o); }
    if (/Headlights/.test(o.name)) lights.push(o);
    if (/Windows/.test(o.name)) { o.material.color = new THREE.Color('#1a2430'); o.material.metalness = 0.9; o.material.roughness = 0.08; }
  });
  // face +Z (our forward) and fit the length
  const bb = new THREE.Box3().setFromObject(m), len = bb.max.z - bb.min.z;
  const hl = lights[0]; if (hl) { const hb = new THREE.Box3().setFromObject(hl); if ((hb.max.z + hb.min.z) / 2 < (bb.max.z + bb.min.z) / 2) m.rotation.y = Math.PI; }
  const s = def.len / len; m.scale.setScalar(s); m.position.y = -bb.min.y * s;
  return { g, body, wheels: [], lights, paint, glb: true };
}

const GUN_LEN = { pistol: 0.24, smg: 0.5, shotgun: 1.0, rifle: 0.9, sniper: 1.2 };
export function gunModel(id) {
  const src = Models.s[id]; if (!src) return null;
  const g = new THREE.Group(), m = src.clone(true);
  const bb = new THREE.Box3().setFromObject(m), len = bb.max.x - bb.min.x, s = GUN_LEN[id] / len;
  m.scale.setScalar(s); m.rotation.y = -Math.PI / 2; // barrel (+X) along +Z
  m.position.set(0, -0.02, -bb.min.x * s * 0.15);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  g.add(m); return g;
}
