// Realism layer: image-based lighting from real HDRI photos (CC0, @pmndrs/assets),
// PBR detail normal maps, and post-processing (bloom, AO, colour grading)
// scaled by the graphics preset so weak devices stay fast.
import * as THREE from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LUTPass } from 'three/examples/jsm/postprocessing/LUTPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { G } from '../core/ctx.js';
import hdrCity from '@pmndrs/assets/hdri/city.exr.js';
import hdrSunset from '@pmndrs/assets/hdri/sunset.exr.js';
import hdrNight from '@pmndrs/assets/hdri/night.exr.js';
import hdrSunrise from '@pmndrs/assets/hdri/sunrise.exr.js';
import nAsphalt from '@pmndrs/assets/normals/0020.webp.js';
import nPaving from '@pmndrs/assets/normals/0025.webp.js';
import nGround from '@pmndrs/assets/normals/0024.webp.js';
import nPlaster from '@pmndrs/assets/normals/0006.webp.js';

const HDR = { city: hdrCity, sunset: hdrSunset, night: hdrNight, sunrise: hdrSunrise };

function b64ToBuffer(dataUrl) { const b = atob(dataUrl.split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
export function normalTex(name, repeat = 1) {
  const src = { asphalt: nAsphalt, paving: nPaving, ground: nGround, plaster: nPlaster }[name];
  const t = new THREE.TextureLoader().load(src); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4; return t;
}

// Height map (canvas) -> tangent-space normal map
export function heightToNormal(canvas, strength = 2) {
  const w = canvas.width, h = canvas.height, src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h; const og = out.getContext('2d'); const img = og.createImageData(w, h); const d = img.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  og.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------------------------------------------------------------- colour grading (3D LUT)
const GRADES = {   // display-space grades: gain, lift, split-tone shadows/highlights, saturation, contrast
  day:    { gain: [1.02, 1.0, 0.96], lift: [0.0, 0.004, 0.012], sh: [-0.02, 0.0, 0.025], hi: [0.03, 0.012, -0.03], sat: 1.12, con: 1.08 },
  golden: { gain: [1.07, 0.99, 0.86], lift: [0.012, 0.0, 0.02], sh: [0.0, -0.01, 0.035], hi: [0.06, 0.02, -0.05], sat: 1.18, con: 1.1 },
  night:  { gain: [0.94, 0.98, 1.08], lift: [0.0, 0.01, 0.03], sh: [-0.03, 0.0, 0.06], hi: [0.05, 0.025, -0.02], sat: 0.92, con: 1.14 },
};
function mixGrade(a, b, t) { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t; return o; }
function buildLUT(g, size = 32, tex = null) {
  const data = tex ? tex.image.data : new Uint8Array(size * size * size * 4);
  for (let b = 0; b < size; b++) for (let gg = 0; gg < size; gg++) for (let r = 0; r < size; r++) {
    let c = [r / (size - 1), gg / (size - 1), b / (size - 1)];
    c = c.map((v, i) => v * g.gain[i] + g.lift[i] * (1 - v));
    const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    c = c.map((v, i) => v + g.sh[i] * (1 - l) * (1 - l) + g.hi[i] * l * l);
    const l2 = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    c = c.map(v => l2 + (v - l2) * g.sat);
    c = c.map(v => { const x = 0.5 + (v - 0.5) * g.con; const s = x * x * (3 - 2 * x); return Math.min(1, Math.max(0, x * 0.7 + s * 0.3)); });
    const i = (r + gg * size + b * size * size) * 4; data[i] = c[0] * 255; data[i + 1] = c[1] * 255; data[i + 2] = c[2] * 255; data[i + 3] = 255;
  }
  if (tex) { tex.needsUpdate = true; return tex; }
  const t = new THREE.Data3DTexture(data, size, size, size); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// ---------------------------------------------------------------- screen-space god rays from the sun
const GodRays = {
  uniforms: { tDiffuse: { value: null }, sunUv: { value: new THREE.Vector2(0.5, 0.5) }, strength: { value: 0 }, tint: { value: new THREE.Color(1, 0.9, 0.75) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 sunUv; uniform float strength; uniform vec3 tint; varying vec2 vUv;
    void main(){ vec4 base = texture2D(tDiffuse, vUv); if (strength <= 0.001) { gl_FragColor = base; return; }
      vec2 d = (vUv - sunUv) / 36.0 * 0.9; vec2 p = vUv; float decay = 1.0, acc = 0.0;
      for (int i = 0; i < 36; i++) { p -= d; vec3 s = texture2D(tDiffuse, clamp(p, 0.001, 0.999)).rgb; float l = dot(s, vec3(0.2126,0.7152,0.0722));
        acc += max(0.0, l - 2.2) * decay; decay *= 0.94; }
      float fall = smoothstep(1.2, 0.0, distance(vUv, sunUv));
      gl_FragColor = vec4(base.rgb + tint * min(acc * strength * 0.035 * fall, 0.6), base.a); }`,
};

export const Realism = {
  envs: {}, current: null, composer: null,
  init(renderer, scene) {
    this.r = renderer; this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    const loader = new EXRLoader();
    for (const [k, url] of Object.entries(HDR)) {
      try { const tex = loader.parse(b64ToBuffer(url)); const dt = new THREE.DataTexture(tex.data, tex.width, tex.height, tex.format, tex.type); dt.mapping = THREE.EquirectangularReflectionMapping; dt.needsUpdate = true; this.envs[k] = this.pmrem.fromEquirectangular(dt).texture; dt.dispose(); }
      catch (e) { console.warn('[realism] HDRI failed', k, e); }
    }
    this.buildComposer();
    G.events.on('settings', () => this.buildComposer());
    addEventListener('resize', () => this.resize());
  },
  // pick the HDRI that matches the time of day; intensity follows daylight
  update(minutes, day, cloud) {
    const h = minutes / 60;
    const k = h < 5.3 || h > 19.6 ? 'night' : h < 8 ? 'sunrise' : h > 16.8 ? 'sunset' : 'city';
    if (k !== this.current && this.envs[k]) { this.scene.environment = this.envs[k]; this.current = k; }
    this.scene.environmentIntensity = (k === 'night' ? 0.9 : 0.35 + 0.5 * day) * (1 - cloud * 0.25);
    if (this.grade) { this.grade.uniforms.night.value = 1 - day; }
    // grade: day -> golden hour -> night, rebuilt only when it changes noticeably
    if (this.lut) {
      const gold = Math.max(0, 1 - Math.abs(h - 17.6) / 1.6) + Math.max(0, 1 - Math.abs(h - 6.4) / 1.2) * 0.7, night = 1 - day;
      const key = Math.round(gold * 25) * 100 + Math.round(night * 25);
      if (key !== this.lutKey) { this.lutKey = key; const g = mixGrade(mixGrade(GRADES.day, GRADES.golden, Math.min(1, gold)), GRADES.night, night); buildLUT(g, 32, this.lut.lut); }
    }
    if (this.bloom) {   // daylight: only truly bright things bloom (no milky haze); night: lamps, windows, neon glow
      const n = 1 - day; this.bloom.threshold = 1.6 - 0.75 * n; this.bloom.strength = 0.22 + n * (G.settings.preset === 'high' || G.settings.preset === 'ultra' ? 0.45 : 0.2); this.bloom.radius = 0.45; }
    if (this.bokeh) {   // depth of field on the speaker during dialogue scenes
      const t = G.dofTarget; this.bokeh.enabled = !!t;
      if (t) { const head = t.pos.clone(); head.y += 1.55; this.bokeh.uniforms.focus.value = G.camera.position.distanceTo(head); }
    }
    if (this.rays) {   // sun shafts only when the sun is up and on screen
      const sv = G.sky?.sunVec, cam = G.camera; let k = 0;
      if (sv && day > 0.2 && sv.y > 0.02) {
        const p = cam.position.clone().addScaledVector(sv, 2000).project(cam);
        if (p.z < 1 && Math.abs(p.x) < 1.6 && Math.abs(p.y) < 1.6) { this.rays.uniforms.sunUv.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); k = Math.min(1, (day - 0.2) * 2) * (1 - cloud * 0.7); }
      }
      this.rays.uniforms.strength.value = k;
    }
  },
  buildComposer() {
    const s = G.settings, r = this.r; this.composer?.dispose?.(); this.composer = null;
    if (s.post === false || (s.preset === 'low' && !s.post)) return;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: s.preset === 'medium' ? 2 : 4 });
    const c = new EffectComposer(r, rt);
    c.addPass(new RenderPass(this.scene, G.camera));
    if (s.ao) { const ao = new GTAOPass(this.scene, G.camera, size.x, size.y); ao.output = GTAOPass.OUTPUT.Default; ao.blendIntensity = 0.8; c.addPass(ao); }
    const hi = s.preset === 'high' || s.preset === 'ultra';
    if (hi) { this.rays = new ShaderPass(GodRays); c.addPass(this.rays); } else this.rays = null;
    if (hi) { this.bokeh = new BokehPass(this.scene, G.camera, { focus: 3, aperture: 0.0035, maxblur: 0.009 }); this.bokeh.enabled = false; c.addPass(this.bokeh); } else this.bokeh = null;
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.5, 0.85); c.addPass(bloom); this.bloom = bloom;
    c.addPass(new OutputPass());
    this.lut = new LUTPass({ lut: buildLUT(GRADES.day), intensity: 1 }); this.lutKey = -1; c.addPass(this.lut);
    // colour grade + vignette after tone mapping
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, night: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float night; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
          float l = dot(col, vec3(0.299,0.587,0.114));
          float v = smoothstep(0.95, 0.35, distance(vUv, vec2(0.5)));
          col *= mix(0.78, 1.0, v);                                // vignette
          gl_FragColor = vec4(col, c.a); }` });
    c.addPass(this.grade);
    this.composer = c; this.resize();
  },
  resize() { if (!this.composer) return; const size = this.r.getDrawingBufferSize(new THREE.Vector2()); this.composer.setSize(innerWidth, innerHeight); this.composer.setPixelRatio(this.r.getPixelRatio()); },
  render() { if (this.composer && !G.inMenuLow) this.composer.render(); else this.r.render(this.scene, G.camera); },
};
