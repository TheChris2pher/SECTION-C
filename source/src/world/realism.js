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
  },
  buildComposer() {
    const s = G.settings, r = this.r; this.composer?.dispose?.(); this.composer = null;
    if (s.post === false || (s.preset === 'low' && !s.post)) return;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: s.preset === 'medium' ? 2 : 4 });
    const c = new EffectComposer(r, rt);
    c.addPass(new RenderPass(this.scene, G.camera));
    if (s.ao) { const ao = new GTAOPass(this.scene, G.camera, size.x, size.y); ao.output = GTAOPass.OUTPUT.Default; ao.blendIntensity = 0.8; c.addPass(ao); }
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.35, 0.5, 0.88); c.addPass(bloom); this.bloom = bloom;
    c.addPass(new OutputPass());
    // colour grade + vignette after tone mapping
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, night: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float night; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
          float l = dot(col, vec3(0.299,0.587,0.114));
          col = mix(vec3(l), col, 1.12 - night*0.25);            // saturation
          col = (col - 0.5) * 1.06 + 0.5;                         // contrast
          col *= mix(vec3(1.03,1.0,0.95), vec3(0.9,0.97,1.1), night); // warm day, cool night
          float v = smoothstep(0.95, 0.35, distance(vUv, vec2(0.5)));
          col *= mix(0.78, 1.0, v);                                // vignette
          gl_FragColor = vec4(col, c.a); }` });
    c.addPass(this.grade);
    this.composer = c; this.resize();
  },
  resize() { if (!this.composer) return; const size = this.r.getDrawingBufferSize(new THREE.Vector2()); this.composer.setSize(innerWidth, innerHeight); this.composer.setPixelRatio(this.r.getPixelRatio()); },
  render() { if (this.composer && !G.inMenuLow) this.composer.render(); else this.r.render(this.scene, G.camera); },
};
