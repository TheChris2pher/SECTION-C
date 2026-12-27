// Procedural audio (Web Audio): no copyrighted files. Ambience, footsteps,
// engine, rain, UI, and a generative music bed. Optional browser TTS voices.
import { G } from './ctx.js';
import { Music } from './music.js';

let ctx, master, musicG, sfxG, dlgG, ambNoise, ambGain, rainGain, engOsc, engGain, engFilt, musicTimer;
const VOICE = { krish: { pitch: 0.8, rate: 0.95, slot: 0 }, aalok: { pitch: 0.7, rate: 1.0, slot: 1 }, kushal: { pitch: 1.05, rate: 1.05, slot: 2 }, niraj: { pitch: 1.15, rate: 1.12, slot: 3 } };
let voiceList = [];
function loadVoices() { try { const all = speechSynthesis.getVoices(); // prefer South-Asian English, then any English
  const rank = (v) => (/en-IN|hi-IN|ne-NP/i.test(v.lang) ? 0 : /^en/i.test(v.lang) ? 1 : 2);
  voiceList = all.filter(v => rank(v) < 2).sort((a, b) => rank(a) - rank(b)); } catch {} }
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
const femaleRe = /female|woman|zira|samantha|victoria|karen|moira|tessa|veena|heera|swara|aria|jenny|sonia|neerja/i;
function pickVoice(slot, female) {
  const pool = voiceList.filter(v => female ? femaleRe.test(v.name) : !femaleRe.test(v.name));
  const list = pool.length ? pool : voiceList; return list.length ? list[slot % list.length] : null;
}

// ---- recorded voice pack (voices/<lang>/<hash>.mp3, made by make_voices) -------------
// If the pack is next to index.html, every line is played from its MP3 (natural neural voices);
// otherwise the browser's own speech voice is used, as before.
export const voiceKey = (t) => { let h = 2166136261 >>> 0; for (const ch of String(t)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
let pack = null, lineAudio = null, barkAudio = null; // pack: null = unknown, true / false
function probePack() { if (pack !== null || probePack.busy) return; probePack.busy = true; try { const a = new window.Audio(); a.preload = 'auto'; a.oncanplaythrough = () => { pack = true; }; a.onerror = () => { pack = false; }; a.src = 'voices/probe.mp3'; setTimeout(() => { if (pack === null) pack = false; }, 6000); } catch { pack = false; } }
probePack();
function playPack(text, bark, vol, charId, opts) {
  if (pack !== true) return false;
  const lang = G.settings.lang === 'ne' ? 'ne' : 'en', a = new window.Audio(`voices/${lang}/${voiceKey(text)}.mp3?v=2`);
  a.volume = Math.max(0, Math.min(1, vol));
  if (bark) { if (barkAudio && !barkAudio.paused && !barkAudio.ended) return true; barkAudio = a; }
  else { try { lineAudio?.pause(); } catch {} lineAudio = a; }
  a.onerror = () => fallbackSpeak(charId, text, opts);
  a.play().catch(() => {}); return true;
}
let fallbackSpeak = () => {};

function noiseBuf() { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }

export const Audio = {
  init() {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ctx.createGain(); master.connect(ctx.destination);
    musicG = ctx.createGain(); musicG.connect(master);
    sfxG = ctx.createGain(); sfxG.connect(master);
    dlgG = ctx.createGain(); dlgG.connect(master);
    const nb = noiseBuf();
    // wind / city ambience
    ambNoise = ctx.createBufferSource(); ambNoise.buffer = nb; ambNoise.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
    ambGain = ctx.createGain(); ambGain.gain.value = 0.05; ambNoise.connect(lp).connect(ambGain).connect(sfxG); ambNoise.start();
    // rain
    const rn = ctx.createBufferSource(); rn.buffer = nb; rn.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
    rainGain = ctx.createGain(); rainGain.gain.value = 0; rn.connect(hp).connect(rainGain).connect(sfxG); rn.start();
    // engine
    engOsc = ctx.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 40;
    engFilt = ctx.createBiquadFilter(); engFilt.type = 'lowpass'; engFilt.frequency.value = 300;
    engGain = ctx.createGain(); engGain.gain.value = 0; engOsc.connect(engFilt).connect(engGain).connect(sfxG); engOsc.start();
    this.applyVolumes();
    // original soundtrack files (music/); the generative score below is the fallback when they are missing
    Music.talking = () => !!(lineAudio && !lineAudio.paused && !lineAudio.ended);
    Music.attach(ctx, musicG, () => this.startMusic(), () => this.applyVolumes());
    G.events.on('settings', () => this.applyVolumes());
    G.events.on('radioTune', () => this.tune());
  },
  resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
  applyVolumes() {
    if (!ctx) return; const s = G.settings;
    master.gain.value = s.master; musicG.gain.value = s.music * (Music.available ? 0.6 : 0.35); sfxG.gain.value = s.sfx; dlgG.gain.value = s.dialogue;
  },
  beep(f = 660, d = 0.08, type = 'sine', vol = 0.15) {
    if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d);
    o.connect(g).connect(sfxG); o.start(); o.stop(ctx.currentTime + d + 0.02);
  },
  ui() { this.beep(880, 0.05, 'triangle', 0.08); },
  // radio tuning: a short burst of static
  tune() { if (!ctx) return; const n = Math.floor(ctx.sampleRate * 0.28), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.7; g.gain.value = 0.12; s.connect(f).connect(g).connect(sfxG); s.start(); },
  success() { this.beep(660, 0.12); setTimeout(() => this.beep(990, 0.18), 110); },
  fail() { this.beep(220, 0.3, 'sawtooth', 0.08); },
  step(surface = 0) { if (!ctx) return; this.beep(90 + Math.random() * 40, 0.05, 'triangle', 0.05 + surface * 0.02); },
  slap() { if (!ctx) return; const b = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; g.gain.value = 0.5; s.buffer = b; s.connect(f).connect(g).connect(sfxG); s.start(); },
  // gunshot: filtered noise burst + low thump; vol falls off with distance
  shot(kind = 'pistol', dist = 0) {
    if (!ctx) return; const t = ctx.currentTime, k = { pistol: [1800, 0.16, 0.45], smg: [2400, 0.09, 0.32], rifle: [1500, 0.2, 0.55], shotgun: [900, 0.3, 0.7], sniper: [1200, 0.35, 0.7] }[kind] || [1800, 0.16, 0.45];
    const vol = k[2] * Math.max(0.04, 1 - dist / 220); const len = k[1];
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = ctx.createBufferSource(); src.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = k[0] * (1 - Math.min(0.7, dist / 300));
    const g = ctx.createGain(); g.gain.value = vol; src.connect(f).connect(g).connect(sfxG); src.start(t);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); og.gain.setValueAtTime(vol * 0.8, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(og).connect(sfxG); o.start(t); o.stop(t + 0.2);
  },
  punch() { if (!ctx) return; this.beep(120, 0.08, 'triangle', 0.25); this.beep(70, 0.1, 'sine', 0.2); },
  click() { this.beep(2400, 0.02, 'square', 0.05); },
  boom(dist = 0) {
    if (!ctx) return; const t = ctx.currentTime, vol = 0.9 * Math.max(0.05, 1 - dist / 400);
    const b = ctx.createBuffer(1, ctx.sampleRate * 1.4, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const src = ctx.createBufferSource(); src.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = ctx.createGain(); g.gain.value = vol; src.connect(f).connect(g).connect(sfxG); src.start(t);
  },
  siren(on) {
    if (!ctx) return;
    if (on && !this._sir) { const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 700; l.frequency.value = 0.8; lg.gain.value = 250; l.connect(lg).connect(o.frequency); g.gain.value = 0.025; o.connect(g).connect(sfxG); o.start(); l.start(); this._sir = { o, l, g }; }
    if (!on && this._sir) { this._sir.o.stop(); this._sir.l.stop(); this._sir = null; }
  },
  sirenVol(v) { if (this._sir) this._sir.g.gain.setTargetAtTime(0.03 * v, ctx.currentTime, 0.3); },
  horn() { this.beep(415, 0.35, 'square', 0.08); this.beep(523, 0.35, 'square', 0.05); },
  setEngine(on, rpm = 0, type = 1) {
    if (!ctx) return; const t = ctx.currentTime;
    engGain.gain.setTargetAtTime(on ? 0.05 : 0, t, 0.1);
    engOsc.frequency.setTargetAtTime((type === 2 ? 55 : 32) + rpm * (type === 2 ? 140 : 90), t, 0.08);
    engFilt.frequency.setTargetAtTime(250 + rpm * 900, t, 0.1);
  },
  setWeather(rain, wind = 0.05) { if (!ctx) return; rainGain.gain.setTargetAtTime(rain * 0.045 * (G.settings?.rainVol ?? 1), ctx.currentTime, 1.5); ambGain.gain.setTargetAtTime(wind, ctx.currentTime, 1); },
  startMusic() {
    // generative score in a Nepali-flavoured minor pentatonic with a madal-style drum
    const scale = [0, 3, 5, 7, 10], beat = 0.42; let step = 0;
    const note = (f, t, d, type, vol, cut = 1200) => { const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(fl).connect(g).connect(musicG); o.start(t); o.stop(t + d + 0.05); };
    const drum = (t, f, vol) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.15); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g).connect(musicG); o.start(t); o.stop(t + 0.3); };
    const tick = () => {
      if (!ctx || G.settings.music <= 0) return;
      const t = ctx.currentTime + 0.05, tense = !!G.missions?.active, root = [110, 98, 123.5, 92.5][Math.floor(step / 16) % 4];
      if (step % 8 === 0) { note(root / 2, t, beat * 7, 'triangle', 0.09, 400); note(root * 1.5, t, beat * 7, 'sine', 0.025, 900); } // bass + drone
      const pat = tense ? [1, 0, 1, 1, 0, 1, 0, 1] : [1, 0, 0, 1, 0, 0, 1, 0];
      if (pat[step % 8]) drum(t, step % 4 === 0 ? 90 : 160, step % 4 === 0 ? 0.12 : 0.06); // madal: low "dhin" + high "ta"
      if (Math.random() < (tense ? 0.45 : 0.3)) { const iv = scale[Math.floor(Math.random() * scale.length)] + (Math.random() < 0.3 ? 12 : 0); note(root * 2 * Math.pow(2, iv / 12), t, beat * (1 + Math.random() * 2), 'triangle', 0.04, 2200); } // bansuri-like melody
      step++;
    };
    musicTimer = setInterval(tick, beat * 1000);
  },
  speak(charId, text, opts = {}) {
    if (!G.settings.voicesOn) return;
    if (playPack(text, !!opts.bark, G.settings.dialogue * G.settings.master * (opts.vol ?? 1), charId, opts)) return;
    this.tts(charId, text, opts);
  },
  stopVoice() { try { lineAudio?.pause(); barkAudio?.pause(); } catch {} },
  tts(charId, text, opts = {}) {
    if (!window.speechSynthesis) return;
    try {
      if (!opts.bark) speechSynthesis.cancel(); else if (speechSynthesis.speaking) return;
      const u = new SpeechSynthesisUtterance(text.replace(/\(.*?\)/g, '')); const v = VOICE[charId] || { pitch: opts.pitch ?? 1, rate: opts.rate ?? 1, slot: opts.slot ?? 4 };
      const voice = pickVoice(v.slot, !!opts.female); if (voice) { u.voice = voice; u.lang = voice.lang; }
      u.pitch = v.pitch; u.rate = v.rate; u.volume = Math.min(1, G.settings.dialogue * G.settings.master * (opts.vol ?? 1));
      speechSynthesis.speak(u);
    } catch {}
  },
  stopSpeech() { try { speechSynthesis.cancel(); } catch {} this.stopVoice(); },
};
fallbackSpeak = (id, text, opts) => Audio.tts(id, text, opts || {});
