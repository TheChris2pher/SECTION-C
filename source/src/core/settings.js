import { G } from './ctx.js';
import { store } from './util.js';

export const DEFAULT_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', crouch: 'ControlLeft',
  jump: 'Space', interact: 'KeyE', vehicle: 'KeyF', flashlight: 'KeyL', action: 'KeyG', reload: 'KeyR', nextWeapon: 'KeyQ', prevWeapon: 'KeyZ', fire: 'NumpadEnter', aim: 'NumpadAdd', shop: 'KeyB', camera: 'KeyV', map: 'KeyM',
  inventory: 'KeyI', phone: 'Tab', pause: 'Escape', journal: 'KeyJ', empire: 'KeyC', handbrake: 'Space', horn: 'KeyH', garage: 'KeyK', walk: 'AltLeft', radio: 'KeyN',
};

export const PRESETS = {
  low:    { shadows: false, shadowSize: 1024, pixelRatio: 0.6, viewDist: 450, npcs: 24, traffic: 14, trees: 0.4, post: false, ao: false },
  medium: { shadows: true,  shadowSize: 1024, pixelRatio: 0.85, viewDist: 700, npcs: 46, traffic: 24, trees: 0.7, post: true, ao: false },
  high:   { shadows: true,  shadowSize: 2048, pixelRatio: 1.0, viewDist: 1000, npcs: 70, traffic: 34, trees: 1, post: true, ao: false },
  ultra:  { shadows: true,  shadowSize: 4096, pixelRatio: 1.25, viewDist: 1500, npcs: 95, traffic: 44, trees: 1, post: true, ao: true },
};

export function recommendPreset() {
  // Pick a preset from what the browser reports; low-end and phones get Low.
  try {
    const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2');
    let gpu = '';
    if (gl) { const ext = gl.getExtension('WEBGL_debug_renderer_info'); if (ext) gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || ''; }
    const soft = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
    const mobile = /android|iphone|ipad/i.test(navigator.userAgent);
    if (soft || mobile || mem <= 2 || cores <= 2) return 'low';
    if (/rtx|radeon rx|apple m[1-9]|arc/i.test(gpu) && mem >= 8) return 'high';
    return 'medium';
  } catch { return 'medium'; }
}

export function defaultSettings() {
  const preset = recommendPreset();
  return {
    preset, ...PRESETS[preset], fpsLimit: 60, fov: 55,
    master: 0.8, music: 0.45, radio: 0, sfx: 0.8, dialogue: 1.0, voicesOn: true, npcVoices: true,
    mouseSens: 1.0, padSens: 1.0, invertY: false, cameraMode: 'third', camDist: 3.8,
    subtitleSize: 18, subtitleBg: true, uiScale: 1.0, colorblind: false, reduceMotion: false,
    aiDifficulty: 'normal', touchMode: 'auto', gpsRoute: true, aimAssist: 'auto', lang: 'en', binds: { ...DEFAULT_BINDS }, playerName: 'Player' + Math.floor(Math.random() * 900 + 100),
    peerHost: '', peerPort: '', peerPath: '/', peerSecure: true, turnUrl: '', turnUser: '', turnPass: '',
  };
}

export function loadSettings() {
  const s = { ...defaultSettings(), ...(store.get('mahanagar_settings') || {}) };
  s.binds = { ...DEFAULT_BINDS, ...(s.binds || {}) }; delete s.binds.caseboard; delete s.clueMarkers;
  if (!s.camV2) { if (s.fov === 70) s.fov = 55; if (s.camDist === 5.5) s.camDist = 3.8; s.camV2 = true; }   // GTA-style close camera
  G.settings = s; return s;
}
export function saveSettings() { store.set('mahanagar_settings', G.settings); G.events.emit('settings'); }
export function applyPreset(name) { Object.assign(G.settings, PRESETS[name], { preset: name }); saveSettings(); }
