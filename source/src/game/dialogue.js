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
  },
  show(line) { line = { ...line, text: tr(line.text) }; G.events.emit('dialogue', line); const n = G.npcs?.named.get(line.spk); Audio.speak(CHAR[line.spk] ? line.spk : 'npc', line.text, n ? { ...n.voice, slot: 4 + (n.voice.pitch * 10 | 0) } : { pitch: 0.9, slot: 5 }); G.dialogueActive = true; },
  setTalking(spk, v) { const a = G.actors[spk] || G.npcs?.named.get(spk); if (a) a.talking = v; },
  frame(spk) {
    if (!this.cine) { Cam.cine = null; return; }
    const a = G.actors[spk] || G.npcs?.named.get(spk);
    const me = G.actors[G.localId];
    if (!a || !me || a.pos.distanceTo(me.pos) > 25 || me.vehicle) { Cam.cine = null; return; }
    const head = a.pos.clone(); head.y += 1.6;
    const yaw = a.yaw ?? 0, side = new THREE.Vector3(Math.sin(yaw + 0.7), 0, Math.cos(yaw + 0.7));
    const pos = head.clone().addScaledVector(side, 2.6); pos.y += 0.15;
    if (G.world.raycast(head, side, 2.6) < 2.5) pos.copy(head).addScaledVector(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 2.2);
    Cam.cine = { pos, look: head };
  },
  update(dt) { if (!this.cur || !G.isHost) return; this.timer -= dt; if (this.timer <= 0) this.next(); },
  advance() { if (G.isHost) { if (this.cur) this.next(); } else G.net?.send({ t: 'dlgNext' }); },
  skip() { if (!G.isHost) return G.net?.send({ t: 'dlgSkip' }); for (const l of this.queue) G.campaign?.log.push([this.speakerName(l.spk), l.text]); this.queue = []; this.next(); },
  end() {
    this.cur = null; G.dialogueActive = false; Cam.cine = null; G.events.emit('dialogue', null); G.net?.broadcast({ t: 'dlg', line: null });
    const d = this.done; this.done = null; d && d();
    if (!this.cur && this.pending.length) { const [l, dn, o] = this.pending.shift(); this.play(l, dn, o); }
  },
  reset() { this.pending = []; this.queue = []; if (this.cur) this.end(); },
};
