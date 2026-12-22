// MAHANAGAR soundtrack player: original music (made by tools/music, no third-party material).
// Picks the music from what is happening: menu theme, free-roam (day / night, with quiet gaps
// between pieces), mission tension, combat / chase, mission passed / failed stingers, and
// car radio stations while you drive (N or D-pad left to change station).
// Plays files from music/ next to index.html; if they are missing, the old generative music runs.
import { G } from './ctx.js';
import META from '../../music/tracks.json';

export const STATIONS = [
  { id: 'radio_lok', name: 'Lok Dohori FM 98.2' },
  { id: 'radio_lofi', name: 'Chill Kathmandu 91.6' },
  { id: 'radio_edm', name: 'Mahanagar Beats 104.4' },
  { id: null, name: 'Radio Off' },
];
const FADE = 1.6, T0 = Date.now() / 1000 - 4000; // radio stations "keep playing" while you are on foot
const STATION_OFF = { radio_lok: 0, radio_lofi: 37, radio_edm: 71 };

let ctx = null, bus = null, useGraph = false, pack = null, fallback = null, timer = null;
const decks = [];
const isTalking = () => { try { return !!(Music.talking?.() || (window.speechSynthesis && speechSynthesis.speaking)); } catch { return false; } };

function deck() {
  const el = new window.Audio(); el.preload = 'auto';
  const d = { el, v: 0, target: 0, rate: 1, track: null, gain: null, busy: false, kill: false };
  if (useGraph) { try { const src = ctx.createMediaElementSource(el); d.gain = ctx.createGain(); d.gain.gain.value = 0; src.connect(d.gain).connect(bus); } catch { d.gain = null; } }
  decks.push(d); return d;
}
function freeDeck() { return decks.find(d => !d.busy) || deck(); }
function startDeck(name, at = 0, vol = 1, fade = FADE) {
  const m = META[name]; if (!m) return null;
  const d = freeDeck(); d.busy = true; d.track = name; d.kill = false; d.looped = false; d.sting = false; d.loops = 0;
  d.el.loop = name.startsWith('radio_'); // a station's set repeats
  d.el.src = `music/${m.file}`; d.v = fade > 0 ? 0 : vol; d.target = vol; d.rate = fade > 0 ? vol / fade : 99;
  const go = () => { try { d.el.currentTime = at; } catch {} d.el.play().catch(() => {}); };
  if (at > 0) { d.el.addEventListener('loadedmetadata', go, { once: true }); d.el.load(); } else go();
  d.el.onended = () => { d.busy = false; d.track = null; d.v = 0; };
  return d;
}
function stopDeck(d, fade = FADE) { if (!d || !d.busy) return; d.target = 0; d.rate = Math.max(0.05, d.v) / Math.max(0.05, fade); d.kill = true; }

export const Music = G.music = {
  state: null, cur: null, nextRoamT: 0, actionT: -99, stingT: 0, duck: 1, talking: null,
  attach(audioCtx, musicGain, startFallback, onReady) {
    ctx = audioCtx; bus = musicGain; fallback = startFallback; this.onReady = onReady;
    useGraph = !!ctx && /^https?:/.test(location.protocol); // file:// pages cannot route media through Web Audio
    const probe = new window.Audio(); probe.preload = 'auto';
    probe.oncanplaythrough = () => { if (pack === null) { pack = true; this.start(); } };
    probe.onerror = () => { if (pack === null) { pack = false; fallback?.(); } };
    probe.src = `music/${META.win.file}`;
    setTimeout(() => { if (pack === null) { pack = false; fallback?.(); } }, 12000);
  },
  get available() { return pack === true; },
  start() { if (timer) return; this.onReady?.(); let last = performance.now(); timer = setInterval(() => { const n = performance.now(); this.update(Math.min(0.5, (n - last) / 1000)); last = n; }, 100);
    G.events.on('missionComplete', () => this.sting('win'));
    G.events.on('missionFail', () => this.sting('fail'));
  },
  station() { const i = Number(G.settings.radio) || 0; return STATIONS[((i % STATIONS.length) + STATIONS.length) % STATIONS.length]; },
  nextStation(dir = 1) {
    const s = G.settings; s.radio = (((Number(s.radio) || 0) + dir) % STATIONS.length + STATIONS.length) % STATIONS.length;
    G.events.emit('toast', `📻 ${this.station().name}`); G.events.emit('radioTune');
  },
  sting(name) { if (!pack || G.settings.music <= 0) return; this.stingT = (META[name]?.len || 4) - 1.5; const d = startDeck(name, 0, 1, 0); if (d) d.sting = true; },
  // what should be playing now
  want(now) {
    if (G.inMenu || !G.running) return 'theme';
    const me = G.actors?.[G.localId], cb = G.combat;
    if (me?.vehicle && this.station().id) return 'radio:' + this.station().id;
    const fight = cb && ((cb.wanted || 0) >= 2 || (me && cb.enemies?.some(e => e.hostile && e.pos.distanceToSquared(me.pos) < 3600 && (e.target || e._tgt))));
    if (fight) this.actionT = now;
    if (now - this.actionT < 8) return 'action';
    if (G.missions?.active) return 'mission';
    return 'roam';
  },
  update(dt) {
    const now = performance.now() / 1000, s = G.settings;
    if (s.music <= 0) { for (const d of decks) if (d.busy) { d.el.pause(); d.busy = false; } this.cur = null; this.state = null; return; }
    let w = this.want(now);
    if (w !== this.state) { // change of situation: crossfade
      const prev = this.state; this.state = w;
      for (const d of decks) if (d.busy && !d.sting) stopDeck(d, w.startsWith('radio') || (prev || '').startsWith('radio') ? 0.5 : FADE);
      this.cur = null;
      if (w.startsWith('radio:')) { const id = w.slice(6), m = META[id]; this.cur = startDeck(id, ((Date.now() / 1000 - T0) + STATION_OFF[id]) % m.len, 1, 0.4); G.events.emit('radioTune'); }
      else if (w === 'roam' || w === 'mission') this.nextRoamT = now + (w === 'mission' ? 0.5 : prev === null || prev === 'theme' ? 2 : 6);
      else this.cur = startDeck(w, 0, 1, prev ? FADE : 0.8);
    }
    // free roam and missions: a piece, then a quiet gap, then the next one
    if ((w === 'roam' || w === 'mission') && (!this.cur || !this.cur.busy || this.cur.kill) && now >= this.nextRoamT) {
      const t = G.sky?.time ?? 720, night = t < 6 * 60 || t > 19 * 60;
      const name = w === 'mission' ? 'mission' : night ? 'roam_night' : 'roam_day';
      this.cur = startDeck(name, 0, w === 'roam' ? 0.85 : 1, w === 'roam' ? 3 : 1.5);
      this.nextRoamT = now + (w === 'roam' ? (META[name].len + 25 + Math.random() * 35) : 0);
    }
    // seamless loops: start the next pass exactly at the loop point while the old tail rings out
    const c = this.cur;
    if (c && c.busy && !c.kill && !c.looped) {
      const m = META[c.track], left = m?.loop ? m.loop - c.el.currentTime : 99;
      if (left < 0.35 && c.el.currentTime > 1) {
        c.looped = true;
        if (c.track === 'mission' && c.loops >= 1) { this.cur = null; this.nextRoamT = now + left + 35 + Math.random() * 20; } // mission music: two passes, then breathe
        else setTimeout(() => { if (this.cur !== c) return; const n = startDeck(c.track, 0, c.target, 0); if (n) { n.loops = c.loops + 1; this.cur = n; } }, Math.max(0, left * 1000 - 12));
      }
    }
    // ducking: under dialogue and while a stinger plays
    this.stingT = Math.max(0, this.stingT - dt);
    const duck = (isTalking() ? 0.42 : 1) * (this.stingT > 0 ? 0.2 : 1);
    this.duck += (duck - this.duck) * Math.min(1, dt * 4);
    for (const d of decks) {
      if (!d.busy) continue;
      d.v += Math.sign(d.target - d.v) * Math.min(Math.abs(d.target - d.v), d.rate * dt);
      if (d.kill && d.v <= 0.001) { d.el.pause(); d.busy = false; d.track = null; d.sting = false; continue; }
      const k = d.sting ? 1 : this.duck, radio = d.track?.startsWith('radio_') ? 0.9 : 1;
      if (d.gain) d.gain.gain.setTargetAtTime(d.v * k * radio, ctx.currentTime, 0.05);
      else d.el.volume = Math.max(0, Math.min(1, d.v * k * radio * s.music * s.master * 0.6));
    }
  },
};
