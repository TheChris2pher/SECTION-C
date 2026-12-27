// Host-driven dialogue: lines are broadcast so every player sees the same scene.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { CHAR } from '../actors/characters.js';
import { Audio } from '../core/audio.js';
import { Cam } from '../actors/actor.js';
import { NPC_NAMES } from './story.js';
import { tr } from './story_ne.js';

export const Dialogue = {
  queue: [], cur: null, timer: 0, done: null, pending: [],
  // lines: [[speaker, text], ...]; speaker = char id, npc id, or display name
  play(lines, done, opts = {}) {
    // never overwrite a running conversation: queue it (parallel team tasks can overlap)
    if (this.cur || this.queue.length) { this.pending.push([lines, done, opts]); return; }
    this.queue = lines.map(l => Array.isArray(l) ? { spk: l[0], text: l[1] } : l);
    this.done = done; this.cine = opts.cine !== false; G.dialogueActive = true; this.next();
  },
  speakerName(spk) { if (CHAR[spk]) return CHAR[spk].short; const n = G.npcs?.named.get(spk); return n ? n.name : (NPC_NAMES[spk] || spk); },
  speakerColor(spk) { return CHAR[spk]?.color || '#ffe9b0'; },
  next() {
    if (this.cur) this.setTalking(this.cur.spk, false);
    this.cur = this.queue.shift();
    if (!this.cur) return this.end();
    // personalise: in some lines "{you}" is replaced with the speaking player's name
    const line = { spk: this.cur.spk, name: this.speakerName(this.cur.spk), color: this.speakerColor(this.cur.spk), text: this.cur.text };
    this.timer = 2.2 + line.text.length * 0.055;
    G.campaign?.log.push([line.name, line.text]); if (G.campaign?.log.length > 400) G.campaign.log.shift();
    this.show(line); G.net?.broadcast({ t: 'dlg', line });
    this.setTalking(this.cur.spk, true); this.frame(this.cur.spk);
    const sa = G.actors[this.cur.spk] || G.npcs?.named.get(this.cur.spk);
    if (sa) { const t = this.cur.text; if (!G.cutscene && /^(namaste|hello|hey|oi|hi)\b/i.test(t)) { sa.gesture = 'wave'; sa.gestureT = 2.2; } else if (/!/.test(t) && /(come on|let's go|jau|hit|kill|maar|now!|yes!)/i.test(t)) { sa.gesture = 'taunt'; sa.gestureT = 2.0; } }
  },
  show(line) { line = { ...line, text: tr(line.text) }; G.events.emit('dialogue', line); const n = G.npcs?.named.get(line.spk); Audio.speak(CHAR[line.spk] ? line.spk : 'npc', line.text, n ? { ...n.voice, slot: 4 + (n.voice.pitch * 10 | 0) } : { pitch: 0.9, slot: 5 }); G.dialogueActive = true; },
  setTalking(spk, v) { const a = G.actors[spk] || G.npcs?.named.get(spk); if (a) a.talking = v; },
  // ---- cinematic director: establishing two-shot, then shot / reverse-shot over the listener's shoulder,
  // close-ups on strong lines; hard cuts with a slow dolly, one side of the line (180° rule), letterbox + DOF
  frame(spk) {
    if (!this.cine) { Cam.cine = null; this.cinema(false); return; }
    const a = G.actors[spk] || G.npcs?.named.get(spk);
    const me = G.actors[G.localId];
    if (!a || !me || a.pos.distanceTo(me.pos) > 25 || me.vehicle) { Cam.cine = null; this.cinema(false); return; }
    // listener: the last other speaker nearby, else the nearest person, else the player
    let b = null; const prev = this.lastSpk && this.lastSpk !== spk ? (G.actors[this.lastSpk] || G.npcs?.named.get(this.lastSpk)) : null;
    if (prev && prev.pos.distanceTo(a.pos) < 7) b = prev;
    if (!b) { let bd = 7; for (const o of [...Object.values(G.actors), ...(G.npcs?.named?.values?.() || [])]) { if (o === a || !o.pos) continue; const d = o.pos.distanceTo(a.pos); if (d < bd) { bd = d; b = o; } } }
    if (!b && me !== a) b = me;
    this.lastSpk = spk; this.pair = [a, b];
    const headA = a.pos.clone(); headA.y += 1.58;
    if (!b) { const yaw = a.yaw ?? 0, f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); this.shot({ pos: headA.clone().addScaledVector(f, 1.8).add(new THREE.Vector3(0, -0.05, 0)), look: headA, fov: 38, drift: f.clone().multiplyScalar(-0.06) }, a); return; }
    const headB = b.pos.clone(); headB.y += 1.58;
    const dir = headB.clone().sub(headA); dir.y = 0; const dist = Math.max(0.6, dir.length()); dir.normalize();
    const perp = new THREE.Vector3(dir.z, 0, -dir.x);
    if (this.sideSign == null) this.sideSign = G.world.raycast(headA.clone().lerp(headB, 0.5), perp, 4) > 3.5 ? 1 : -1;
    const sd = this.sideSign, mid = headA.clone().lerp(headB, 0.5), n = this.shotN = (this.shotN || 0) + 1;
    const strong = /[!]/.test(this.cur?.text || '') || (this.cur?.text || '').length > 90;
    let type = n === 1 ? 'establish' : strong && n % 2 === 0 ? 'close' : n % 5 === 0 ? 'two' : 'ots';
    const S = {
      establish: () => ({ pos: mid.clone().addScaledVector(perp, sd * (4.5 + dist)).add(new THREE.Vector3(0, 0.9, 0)), look: mid, fov: 44, drift: perp.clone().multiplyScalar(-sd * 0.25) }),
      two: () => ({ pos: mid.clone().addScaledVector(perp, sd * (2.6 + dist * 0.8)).add(new THREE.Vector3(0, 0.1, 0)), look: mid, fov: 42, drift: dir.clone().multiplyScalar(0.12) }),
      ots: () => ({ pos: headB.clone().addScaledVector(dir, 0.85).addScaledVector(perp, sd * 0.42).add(new THREE.Vector3(0, 0.06, 0)), look: headA.clone().add(new THREE.Vector3(0, -0.04, 0)), fov: 40, drift: dir.clone().multiplyScalar(-0.05) }),
      close: () => ({ pos: headA.clone().addScaledVector(dir, Math.min(1.45, dist * 0.8)).addScaledVector(perp, sd * 0.55).add(new THREE.Vector3(0, -0.04, 0)), look: headA.clone().add(new THREE.Vector3(0, -0.06, 0)), fov: 30, drift: dir.clone().multiplyScalar(-0.07) }),
    };
    let sh = S[type]();
    // keep the camera out of walls: fall back to a wider shot from the open side
    const from = type === 'ots' ? headB : type === 'close' ? headA : mid, to = sh.pos.clone().sub(from), L = to.length();
    if (G.world.raycast(from, to.normalize(), L) < L - 0.2) { this.sideSign = -sd; sh = (type === 'close' ? S.two : S.two)(); sh.pos = mid.clone().addScaledVector(perp, -sd * (2.6 + dist * 0.8)).add(new THREE.Vector3(0, 0.1, 0)); }
    // someone standing in the way of the lens? cut to a close-up of the speaker instead
    const blocked = (shot) => { const seg = shot.look.clone().sub(shot.pos), L2 = seg.lengthSq();
      for (const o of [...Object.values(G.actors), ...(G.npcs?.named?.values?.() || [])]) { if (!o?.pos || o === a || o.pos.distanceTo(a.pos) > 8) continue;
        const hp = o.pos.clone(); hp.y += 1.45; const t = Math.max(0, Math.min(1, hp.clone().sub(shot.pos).dot(seg) / L2)); if (t > 0.05 && t < 0.9 && shot.pos.clone().addScaledVector(seg, t).distanceTo(hp) < 0.38 && o !== b) return true; }
      return false; };
    if (blocked(sh)) { const alt = S.close(); if (!blocked(alt)) sh = alt; else { const w = S.establish(); if (!blocked(w)) sh = w; } }
    this.shot(sh, a);
  },
  shot(sh, a) {
    if (G.cutscene?.walk?.on) return;   // walk-and-talk keeps its tracking camera
    Cam.cine = { ...sh, cut: true, t: 0 };
    G.dofTarget = a; this.cinema(true);
  },
  cinema(on) { if (this.cinemaOn !== on) { this.cinemaOn = on; if (!G.cutscene) G.cinematic = on; G.events.emit('letterbox', on || !!G.cutscene); } if (!on) { G.dofTarget = null; this.sideSign = null; this.shotN = 0; this.lastSpk = null; this.pair = null; } },
  // speaker and listener turn to face each other; small gestures on greetings / strong lines
  face(dt) {
    if (G.cutscene || !this.pair || !this.pair[1]) return;   // in cutscenes the director handles facing
    const [a, b] = this.pair;
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!x || x.vehicle || (x.speed || 0) > 0.6 || x === G.actors[G.localId] && !this.cine) continue;
      const want = Math.atan2(y.pos.x - x.pos.x, y.pos.z - x.pos.z), d = Math.atan2(Math.sin(want - x.yaw), Math.cos(want - x.yaw));
      x.yaw += d * Math.min(1, dt * 5);
    }
  },
  update(dt) { if (this.cur) this.face(dt); if (!this.cur || !G.isHost) return; this.timer -= dt; if (this.timer <= 0) this.next(); },
  advance() { if (G.isHost) { if (this.cur) this.next(); } else G.net?.send({ t: 'dlgNext' }); },
  skip() { if (!G.isHost) return G.net?.send({ t: 'dlgSkip' }); for (const l of this.queue) G.campaign?.log.push([this.speakerName(l.spk), l.text]); this.queue = []; this.next(); },
  end() {
    this.cur = null; G.dialogueActive = false; Cam.cine = null; this.cinema(false); G.events.emit('dialogue', null); G.net?.broadcast({ t: 'dlg', line: null });
    const d = this.done; this.done = null; d && d();
    if (!this.cur && this.pending.length) { const [l, dn, o] = this.pending.shift(); this.play(l, dn, o); }
  },
  reset() { this.pending = []; this.queue = []; if (this.cur) this.end(); },
};
