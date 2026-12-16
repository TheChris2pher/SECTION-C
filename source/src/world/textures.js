// Procedural canvas textures (original, generated at runtime).
import * as THREE from 'three';
import { rng } from '../core/util.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep = true, srgb = true) {
  const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function speckle(g, w, h, n, a, r) { for (let i = 0; i < n; i++) { const v = Math.floor(r() * 255); g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }

// 4x4 atlas of windows. Wall area is near-white so vertex colour tints it.
// Also produces roughness/metalness (glass is smooth and reflective) and a
// height-derived normal map (recessed windows, raised frames, brick courses).
export function windowAtlas(kind = 'modern') {
  const r = rng(kind === 'modern' ? 11 : 23), S = 256, T = 64;
  const [c, g] = canvas(S, S), [ce, ge] = canvas(S, S), [cr, gr] = canvas(S, S), [ch, gh] = canvas(S, S);
  g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, S, S); speckle(g, S, S, 4000, 0.1, r);
  gh.fillStyle = 'rgb(128,128,128)'; gh.fillRect(0, 0, S, S); for (let i = 0; i < 1500; i++) { const v = 124 + Math.floor(r() * 8); gh.fillStyle = `rgb(${v},${v},${v})`; gh.fillRect(r() * S, r() * S, 1, 1); } // fine plaster grain
  gh.globalCompositeOperation = 'source-over';
  gr.fillStyle = 'rgb(0,235,0)'; gr.fillRect(0, 0, S, S); // walls: rough, not metal
  ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
  const rect = (ctx, col, x, y, w, h) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
  // weathering: darker streaks under windows
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * T, y = j * T;
    if (kind === 'brick') {
      for (let k = 0; k < 16; k++) { rect(g, '#d9c2b4', x, y + k * 4, T, 1); rect(gh, 'rgb(70,70,70)', x, y + k * 4, T, 1); for (let m = 0; m < 6; m++) { const bx = x + ((m * 11 + (k % 2) * 5) % T); rect(g, '#dcc6b8', bx, y + k * 4, 1, 4); rect(gh, 'rgb(80,80,80)', bx, y + k * 4, 1, 4); } }
      rect(g, '#4a2c1a', x + 18, y + 14, 28, 34); rect(gh, 'rgb(40,40,40)', x + 18, y + 14, 28, 34);
      for (let k = 0; k < 5; k++) { rect(g, '#2a1a10', x + 21 + k * 5, y + 17, 2, 28); rect(gh, 'rgb(170,170,170)', x + 21 + k * 5, y + 17, 2, 28); }
      rect(g, '#6b4226', x + 15, y + 11, 34, 4); rect(g, '#6b4226', x + 15, y + 48, 34, 4);
      rect(gh, 'rgb(220,220,220)', x + 15, y + 11, 34, 4); rect(gh, 'rgb(220,220,220)', x + 15, y + 48, 34, 4);
      rect(gr, 'rgb(0,150,0)', x + 15, y + 11, 34, 41);
      if (r() < 0.35) { ge.fillStyle = '#d9a54a'; ge.fillRect(x + 20, y + 16, 24, 30); }
    } else {
      rect(g, '#8a969f', x + 10, y + 12, 44, 36); rect(gh, 'rgb(215,215,215)', x + 10, y + 12, 44, 36); // frame
      const grd = g.createLinearGradient(x, y + 14, x + 40, y + 46); grd.addColorStop(0, '#5a7088'); grd.addColorStop(1, '#2a3846');
      g.fillStyle = grd; g.fillRect(x + 12, y + 14, 40, 32); rect(gh, 'rgb(45,45,45)', x + 12, y + 14, 40, 32); // recessed glass
      rect(g, 'rgba(255,255,255,0.15)', x + 12, y + 14, 16, 32);
      rect(g, '#8a969f', x + 31, y + 14, 2, 32); rect(gh, 'rgb(200,200,200)', x + 31, y + 14, 2, 32);
      rect(g, '#d8d4cc', x + 6, y + 48, 52, 3); rect(gh, 'rgb(240,240,240)', x + 6, y + 48, 52, 3); // sill
      rect(gr, 'rgb(0,25,170)', x + 12, y + 14, 40, 32); // glass: smooth + reflective
      rect(gr, 'rgb(0,110,220)', x + 31, y + 14, 2, 32);
      g.fillStyle = 'rgba(60,50,40,0.12)'; g.fillRect(x + 12, y + 51, 40, 10); // drip stain
      if (r() < 0.45) { ge.fillStyle = r() < 0.5 ? '#ffd890' : '#cfe4ff'; ge.fillRect(x + 12, y + 14, 40, 32); }
      if (r() < 0.25) { rect(g, r() < 0.5 ? '#e8e0c8' : '#c8d0d8', x + 13, y + 15, r() < 0.5 ? 18 : 38, 30); } // curtains
    }
  }
  const rm = tex(cr, true, false), nm = (() => { const t = new THREE.CanvasTexture(heightToNormalCanvas(ch, 1.4)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  return { map: tex(c), emissive: tex(ce), rm, normal: nm };
}
function heightToNormalCanvas(canvas, strength) {
  const w = canvas.width, h = canvas.height, src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const [out, og] = (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; })(); const img = og.createImageData(w, h), d = img.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255; }
  og.putImageData(img, 0, 0); return out;
}

export function asphalt() {
  const r = rng(5), [c, g] = canvas(256, 256);
  g.fillStyle = '#4a4a4c'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 9000, 0.12, r);
  for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(20,20,20,0.25)'; g.beginPath(); g.moveTo(r() * 256, r() * 256); g.lineTo(r() * 256, r() * 256); g.stroke(); }
  return tex(c);
}
export function ground() {
  const r = rng(9), [c, g] = canvas(256, 256);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14000; i++) { const v = 170 + Math.floor(r() * 85); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 256, r() * 256, 1, 2 + r() * 3); }
  return tex(c);
}
export function paving() {
  const r = rng(3), [c, g] = canvas(128, 128);
  g.fillStyle = '#d9d3c7'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(80,70,60,0.35)'; for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  speckle(g, 128, 128, 1500, 0.1, r); return tex(c);
}

const signCache = new Map();
export function signTexture(text, bg = '#7a1f1f', fg = '#fff4d6') {
  const k = text + bg + fg; if (signCache.has(k)) return signCache.get(k);
  const [c, g] = canvas(512, 128);
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = fg; g.font = 'bold 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 46; while (g.measureText(text).width > 470 && size > 18) { size -= 2; g.font = `bold ${size}px Georgia, serif`; }
  g.fillText(text, 256, 66);
  const t = tex(c, false); signCache.set(k, t); return t;
}
export function labelSprite(text, color = '#ffffff', scale = 1) {
  const [c, g] = canvas(256, 64);
  g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,0.55)'; const w = Math.min(250, g.measureText(text).width + 24); g.fillRect(128 - w / 2, 10, w, 44);
  g.fillStyle = color; g.fillText(text, 128, 33);
  const m = new THREE.SpriteMaterial({ map: tex(c, false), depthWrite: false, transparent: true });
  const s = new THREE.Sprite(m); s.scale.set(2.4 * scale, 0.6 * scale, 1); return s;
}
