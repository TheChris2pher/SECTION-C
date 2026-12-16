// Mission system: data-driven missions run as a state machine on the host.
// Each step type has a handler; role-tagged steps adapt automatically to
// Solo / Duo / Trio / Squad: human-controlled roles act, AI roles auto-perform.
import * as THREE from 'three';
import { G, local } from '../core/ctx.js';
import { POI } from '../world/world.js';
import { Interact } from './interaction.js';
import { Dialogue } from './dialogue.js';
import { CHAR, levelFromXp } from '../actors/characters.js';
import { Vehicle } from '../vehicles/vehicles.js';
import { Audio } from '../core/audio.js';
import { saveAll } from '../core/save.js';
import { MAIN, SIDE, EVIDENCE } from './story.js';

export const ALL = [...MAIN, ...SIDE];
const BYID = Object.fromEntries(ALL.map(m => [m.id, m]));

export function point(at, inside = false) {
  if (typeof at === 'object') return at;
  const [pid, st] = at.split(':'); const p = POI[pid];
  if (!p) { console.warn('unknown POI', at); return { x: 0, z: 0 }; }
  if (st) { const s = p.stations?.find(s => s.id === st); if (s) return { x: s.x, z: s.z, y: p.y }; }
  const q = inside && p.type === 'int' ? { x: p.x, z: p.z } : p.entrance;
  return { x: q.x, z: q.z, y: p.y };
}
const humans = () => Object.values(G.actors).filter(a => a.control !== 'ai');
const actorAI = (id) => G.actors[id] && G.actors[id].control === 'ai';
const near = (a, p, r) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < r;
const roleTxt = (role) => role ? `[${CHAR[role].short}] ` : '';

// BFS path over the road graph
function roadPath(fromP, toP) {
  const N = G.world.nodes, nearest = (p) => { let b = 0, bd = 1e9; N.forEach((n, i) => { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; b = i; } }); return b; };
  const s = nearest(fromP), e = nearest(toP), prev = new Map([[s, -1]]), q = [s];
  while (q.length) { const c = q.shift(); if (c === e) break; for (const n of N[c].n) if (!prev.has(n)) { prev.set(n, c); q.push(n); } }
  const path = []; let c = e; while (c !== -1 && c != null) { path.unshift(N[c]); c = prev.get(c); }
  return path;
}

// ---------------------------------------------------------------------------
const H = {}; // step handlers: start(step, ctx) -> handler {update(dt)->'done'|'fail'|null, cleanup(), text, progress, markers}

H.scene = (s) => { let fin = false; Dialogue.play(s.lines, () => fin = true, { cine: true }); return { text: 'Conversation', update: () => fin ? 'done' : null, cleanup() { if (!fin && Dialogue.cur) Dialogue.end(); } }; };

H.goto = (s) => {
  const p = point(s.at, s.inside), r = s.r || 6;
  if (s.role && actorAI(s.role)) {
    let fin = false; G.actors[s.role].task = { x: p.x, z: p.z, dur: 0.5, done: () => fin = true };
    return { text: `${CHAR[s.role].short} is heading to ${POI[s.at.split(':')[0]].name}`, markers: [p], update: () => fin ? 'done' : null, cleanup() { G.actors[s.role].task = null; } };
  }
  return {
    text: roleTxt(s.role) + (s.text || `Go to ${POI[s.at.split(':')[0]]?.name || 'the marker'}`), markers: [p],
    update() {
      const hs = humans().filter(h => !s.role || h.id === s.role);
      const ok = s.all ? hs.every(h => near(h, p, r)) : hs.some(h => near(h, p, r));
      if (ok) { if (s.time != null) G.sky.setTime(s.time); if (s.weather) G.sky.setWeather(s.weather, true); return 'done'; }
    },
  };
};

H.talk = (s) => {
  const p = point(s.at, s.inside ?? true); let fin = false, started = false;
  const npc = s.npc ? G.npcs.addNamed(s.npc.id, s.npc.name, p.x + 1.2, p.z + 1.2, s.npc.look, s.npc.yaw || 0) : null;
  const talkTo = npc ? npc.name : (CHAR[s.with]?.short || 'them');
  const target = () => npc ? npc.pos : G.actors[s.with]?.pos || p;
  const begin = (actor) => { if (started) return; started = true; if (npc) npc.yaw = Math.atan2(actor.pos.x - npc.pos.x, actor.pos.z - npc.pos.z); Dialogue.play(s.lines, () => fin = true); };
  let id = null;
  if (s.role && actorAI(s.role)) { const t = target(); G.actors[s.role].task = { x: t.x + 1.5, z: t.z, dur: 0.3, done: () => begin(G.actors[s.role]) }; }
  else id = Interact.add({ owner: 'mission', pos: target, r: 3, label: `Talk to ${talkTo}`, role: s.role, act: begin });
  return { text: roleTxt(s.role) + (s.text || `Talk to ${talkTo}`), markers: [target()], live: () => [target()], update: () => fin ? 'done' : null, cleanup() { id && Interact.remove(id); if (s.role && G.actors[s.role]) G.actors[s.role].task = null; if (s.npc && !s.keep) setTimeout(() => G.npcs.removeNamed(s.npc.id), 20000); } };
};

H.collect = (s) => {
  const base = point(s.at, s.inside ?? true), left = new Set(s.items), ids = [], props = [];
  const n = s.items.length;
  s.items.forEach((ev, i) => {
    const a = (i / n) * Math.PI * 2 + 0.6, rr = s.spread ?? 4, x = base.x + Math.cos(a) * rr, z = base.z + Math.sin(a) * rr, y = (base.y || 0);
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), new THREE.MeshBasicMaterial({ color: s.hidden ? 0xffaa33 : 0xffdd55, transparent: true, opacity: s.hidden ? 0.0 : 0.9 }));
    m.position.set(x, y + 0.4, z); G.scene.add(m); props.push(m);
    const collect = (actor) => { if (!left.has(ev)) return; left.delete(ev); G.missions.addEvidence(ev, actor); G.scene.remove(m); Interact.remove(ids[i]); };
    if (s.role && actorAI(s.role)) return;
    ids.push(Interact.add({ owner: 'mission', x, z, y: y || undefined, r: (a2) => s.hidden ? (a2.id === 'krish' ? 4.5 : 2.2) : 2.4, label: `Examine: ${EVIDENCE[ev]?.name || ev}`, role: s.role, act: collect }));
  });
  if (s.role && actorAI(s.role)) {
    let k = 0; const next = () => { if (k >= s.items.length) return; const ev = s.items[k], m = props[k]; k++; G.actors[s.role].task = { x: m.position.x, z: m.position.z, dur: 2.5, done: () => { left.delete(ev); G.missions.addEvidence(ev, G.actors[s.role]); G.scene.remove(m); next(); } }; };
    next();
  }
  return {
    // hidden clues are shown on the map/minimap too (setting "Show hidden clues on the map", on by default)
    text: roleTxt(s.role) + (s.text || (s.hidden ? 'Search the area for clues' : 'Collect the evidence')) + (s.hidden && G.settings.clueMarkers !== false ? ' (marked on your map)' : ''),
    get markers() { const left = props.filter(m => m.parent).map(m => m.position); return s.hidden && G.settings.clueMarkers === false ? [base] : left; },
    get progress() { return 1 - left.size / n; },
    update(dt) {
      for (const m of props) { m.rotation.y += dt * 2; const me = local(); if (s.hidden && me) { const d = me.pos.distanceTo(m.position); m.material.opacity = d < (me.id === 'krish' ? 6 : 3.5) ? 0.9 : 0; } }
      return left.size === 0 ? 'done' : null;
    },
    cleanup() { props.forEach(m => G.scene.remove(m)); ids.forEach(i => Interact.remove(i)); if (s.role && G.actors[s.role]) G.actors[s.role].task = null; },
  };
};

// lab / board / choice open UI for one specific human; the result comes back via resolve()
function uiStep(kind, s, stationAt, label) {
  let fin = false, id = null; const p = point(stationAt);
  const role = s.role;
  const open = (actor) => G.missions.openUI(actor, kind, s, (ok) => { if (ok) fin = true; });
  if (role && actorAI(role)) G.actors[role].task = { x: p.x, z: p.z, dur: kind === 'lab' ? 7 : 5, done: () => { fin = true; if (kind === 'choice') G.missions.applyChoice(s, 0); G.events.emit('toast', `${CHAR[role].short} finished: ${label}`); } };
  else id = Interact.add({ owner: 'mission', x: p.x, z: p.z, y: p.y || undefined, r: 2.2, label, role, act: open });
  return { text: roleTxt(role) + (s.text || label), markers: [p], update: () => fin ? 'done' : null, cleanup() { id && Interact.remove(id); if (role && G.actors[role]) G.actors[role].task = null; } };
}
H.lab = (s) => uiStep('lab', s, s.at || 'lab:analysis', `Analyze ${EVIDENCE[s.item]?.name || 'evidence'}`);
H.board = (s) => uiStep('board', s, s.at || 'police:caseboard', 'Work the case board');
H.choice = (s) => {
  // choices are made by the role's player, or the host when the role is AI / unset
  let fin = false; const role = s.role, who = role && !actorAI(role) ? G.actors[role] : local();
  setTimeout(() => G.missions.openUI(who, 'choice', s, () => fin = true), 300);
  return { text: 'Make a decision', update: () => fin ? 'done' : null };
};

H.drive = (s) => {
  const p = point(s.to), r = s.r || 12; let t = s.time || 0;
  return {
    text: roleTxt(s.role) + (s.text || `Drive to ${POI[s.to.split(':')[0]].name}`) + (s.time ? '' : ''), markers: [p],
    get timer() { return s.time ? t : null; },
    update(dt) {
      if (s.time) { t -= dt; if (t <= 0) return 'fail'; }
      const ok = humans().some(h => (!s.role || h.id === s.role || actorAI(s.role)) && h.vehicle && near(h, p, r));
      return ok ? 'done' : null;
    },
    failText: 'You ran out of time.',
  };
};

H.chase = (s) => {
  const from = point(s.from), to = point(s.to), path = roadPath(from, to);
  const v = new Vehicle(s.vtype || 'suv', path[0].x, path[0].z, 0, { color: s.color || '#202020', persist: false, tag: 'target' }); v.ai = true; v.mission = true;
  G.missionVehicles.push(v); let i = 1, caught = 0, lost = 0, started = false;
  return {
    text: s.text || 'Chase the suspect vehicle', markers: [v.pos], live: () => [v.pos],
    get progress() { return caught / 3; },
    update(dt) {
      const hs = humans(); const dmin = Math.min(...hs.map(h => h.pos.distanceTo(v.pos)));
      if (!started) { if (dmin < 60) started = true; else return null; }
      const tgt = path[i]; if (!tgt) { return dmin < 70 ? 'done' : 'fail'; }
      const dx = tgt.x - v.pos.x, dz = tgt.z - v.pos.z, d = Math.hypot(dx, dz);
      if (d < 6) i++;
      const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw));
      const rubber = dmin > 80 ? 0.55 : dmin < 20 ? 1.0 : 0.85;
      v.input = { thr: Math.abs(diff) > 1.2 ? 0.2 : rubber, st: -Math.max(-1, Math.min(1, diff * 2)) * -1, hb: false };
      v.input.st = Math.max(-1, Math.min(1, diff * 2.2));
      if (dmin < 11 && hs.some(h => h.vehicle)) { caught += dt; if (caught > 3) return 'done'; } else caught = Math.max(0, caught - dt * 0.3);
      if (dmin > 230) { lost += dt; if (lost > 6) return 'fail'; } else lost = 0;
    },
    failText: 'The suspect got away.',
    cleanup() { v.remove(); G.missionVehicles.splice(G.missionVehicles.indexOf(v), 1); },
  };
};

H.tail = (s) => {
  const from = point(s.from), to = point(s.to), path = roadPath(from, to);
  const npc = G.npcs.addNamed(s.npc.id, s.npc.name, from.x, from.z, s.npc.look); let i = 0, warn = 0, lost = 0;
  const minD = () => humans().some(h => h.id === 'krish' && (G.profile.chars.krish.level >= 3)) ? 3.5 : 6;
  npc.update = (dt) => {
    const tgt = path[i]; if (!tgt) { npc.state = 'idle'; npc.speed = 0; return; }
    const off = 7.5, nx = path[i + 1] || tgt; const dx = nx.x - tgt.x, dz = nx.z - tgt.z, l = Math.hypot(dx, dz) || 1;
    const tx = tgt.x + (-dz / l) * off, tz = tgt.z + (dx / l) * off;
    if (npc.moveTo(dt, tx, tz, 1.7)) i++;
  };
  return {
    text: s.text || `Tail ${s.npc.name} without being seen`, markers: [npc.pos], live: () => [npc.pos],
    get warn() { return warn; },
    update(dt) {
      const hs = humans(); const dmin = Math.min(...hs.map(h => h.pos.distanceTo(npc.pos)));
      if (dmin < minD()) { warn += dt; if (warn > 2.5) return 'fail'; G.events.emit('hint', 'Too close! Back off.'); } else warn = Math.max(0, warn - dt);
      if (dmin > 60) { lost += dt; G.events.emit('hint', 'You are losing them!'); if (lost > 7) return 'fail'; } else lost = 0;
      if (i >= path.length && dmin < 60) return 'done';
    },
    failText: 'Your target noticed you or slipped away.',
    cleanup() { npc.update = null; setTimeout(() => G.npcs.removeNamed(s.npc.id), 15000); },
  };
};

H.observe = (s) => {
  const p = point(s.at, s.inside), r = s.r || 8, dur = s.dur || 8; let t = 0;
  if (s.role && actorAI(s.role)) { let fin = false; G.actors[s.role].task = { x: p.x, z: p.z, dur, done: () => fin = true }; return { text: `${CHAR[s.role].short} is keeping watch`, markers: [p], update: () => fin ? 'done' : null, cleanup() { G.actors[s.role].task = null; } }; }
  return {
    text: roleTxt(s.role) + (s.text || 'Stay in the area and observe'), markers: [p], get progress() { return t / dur; },
    update(dt) { const ok = humans().some(h => (!s.role || h.id === s.role) && near(h, p, r)); t = ok ? t + dt : Math.max(0, t - dt * 0.5); if (t >= dur) return 'done'; },
  };
};

H.photo = (s) => {
  const p = point(s.at, s.inside); let fin = false;
  const id = Interact.add({ owner: 'mission', x: p.x, z: p.z, r: s.r || 18, label: `Photograph ${s.label}`, role: s.role && !actorAI(s.role) ? s.role : null, act: (a) => { fin = true; a.photo = true; setTimeout(() => a.photo = false, 900); G.events.emit('flash'); Audio.beep(1200, 0.05); if (s.ev) G.missions.addEvidence(s.ev, a); } });
  return { text: roleTxt(s.role) + `Photograph ${s.label}`, markers: [p], update: () => fin ? 'done' : null, cleanup() { Interact.remove(id); } };
};

H.sleep = (s) => {
  const p = point(s.at); let fin = false;
  const id = Interact.add({ owner: 'mission', x: p.x, z: p.z, r: 2.4, label: s.label || 'Sleep', act: () => { G.events.emit('fade', 1.6); setTimeout(() => { G.sky.setTime(s.time ?? 7 * 60); if (G.campaign) G.campaign.day++; fin = true; }, 800); } });
  return { text: s.text || 'Go home and rest', markers: [p], update: () => fin ? 'done' : null, cleanup() { Interact.remove(id); } };
};

H.team = (s) => {
  const subs = s.tasks.map(t => ({ t, h: H[t.t](t), done: false }));
  return {
    get text() { return subs.filter(x => !x.done).map(x => x.h.text).join('\n'); },
    get markers() { return subs.filter(x => !x.done).flatMap(x => x.h.live ? x.h.live() : (x.h.markers || [])); },
    update(dt) { for (const x of subs) if (!x.done) { const r = x.h.update(dt); if (r === 'done') { x.done = true; x.h.cleanup?.(); Audio.success(); } if (r === 'fail') return 'fail'; } return subs.every(x => x.done) ? 'done' : null; },
    cleanup() { subs.forEach(x => !x.done && x.h.cleanup?.()); },
  };
};

// ---------------------------------------------------------------------------
export class MissionSystem {
  constructor() { this.active = null; this.h = null; this.stepIdx = 0; this.startIds = []; this.ui = null; this.failT = 0; G.missionVehicles = []; }
  get c() { return G.campaign; }
  chapter() { const m = MAIN[Math.min(this.c.mission, MAIN.length - 1)]; return this.c.mission >= MAIN.length ? 10 : m.ch; }
  nextMain() { return this.c.mission < MAIN.length ? MAIN[this.c.mission] : null; }
  sides() { return SIDE.filter(m => !this.c.side.includes(m.id) && this.chapter() >= m.ch); }
  available() { return [this.nextMain(), ...this.sides()].filter(Boolean); }

  refreshStarts() {
    Interact.clear('mstart'); this.startIds = [];
    if (this.active || !G.isHost) return;
    for (const m of this.available()) {
      const p = point(m.start, m.inside);
      this.startIds.push(Interact.add({ owner: 'mstart', shared: true, x: p.x, z: p.z, r: 4, label: `${m.side ? 'Side case' : 'Start'}: ${m.title}`, act: () => this.start(m.id) }));
    }
  }
  start(id) {
    if (this.active) return;
    const m = BYID[id]; if (!m) return;
    this.active = m; this.stepIdx = 0; Interact.clear('mstart');
    try { m.pre && m.pre(this.c); } catch (e) { console.error(e); }
    G.events.emit('missionStart', m); G.net?.broadcast({ t: 'mstart', id }); Audio.success();
    this.runStep();
  }
  runStep() {
    this.h?.cleanup?.(); this.h = null;
    const s = this.active.steps[this.stepIdx];
    if (!s) return this.complete();
    if (s.flagIf && !Object.entries(s.flagIf).every(([k, v]) => this.c.flags[k] === v)) { this.stepIdx++; return this.runStep(); }
    if (s.set) Object.assign(this.c.flags, s.set);
    if (s.time != null && s.t !== 'goto') G.sky.setTime(s.time);
    if (s.weather && s.t !== 'goto') G.sky.setWeather(s.weather, true);
    try { this.h = H[s.t](s); } catch (e) { console.error('[mission step]', s, e); this.stepIdx++; return this.runStep(); }
  }
  update(dt) {
    if (!G.isHost || !this.active || !this.h) return;
    if (this.failT > 0) { this.failT -= dt; if (this.failT <= 0) this.runStep(); return; }
    let r = null; try { r = this.h.update(dt); } catch (e) { console.error('[mission update]', e); r = 'done'; }
    if (r === 'done') { this.stepIdx++; Audio.ui(); this.runStep(); }
    if (r === 'fail') { const t = this.h.failText || 'Objective failed.'; this.h.cleanup?.(); this.h = { text: 'Retrying from checkpoint…', update: () => null }; this.failT = 3.5; Audio.fail(); G.events.emit('missionFail', t); G.net?.broadcast({ t: 'toast', text: 'Mission failed: ' + t }); }
  }
  complete() {
    const m = this.active; this.active = null; this.h = null; G.sky.lockWeather = false;
    if (m.post && !this.c.evidence.includes(m.post)) { this.c.evidence.push(m.post); G.events.emit('evidence', m.post); }
    if (m.side) this.c.side.push(m.id); else { this.c.completed.push(m.id); this.c.mission++; }
    if (m.ending) this.c.ending = m.ending(this.c.flags);
    const xp = 120 + m.ch * 25, money = 150 + m.ch * 60;
    const rewardFor = (charId) => ({ xp, money, char: charId, title: m.title });
    // reward every participant: local host player, and each remote player via net
    this.applyReward(rewardFor(G.localId));
    G.net?.sendRewards?.((cid) => rewardFor(cid));
    G.events.emit('missionComplete', m, { xp, money }); G.net?.broadcast({ t: 'mdone', id: m.id, xp, money, campaign: this.c });
    saveAll('mission complete'); this.refreshStarts();
  }
  applyReward(r) {
    const p = G.profile; p.money += r.money;
    for (const id of Object.keys(p.chars)) { const c = p.chars[id], g = id === r.char ? r.xp : Math.floor(r.xp * 0.4); const before = c.level; c.xp += g; c.level = levelFromXp(c.xp); if (id === r.char) c.missions++; if (c.level > before && id === r.char) G.events.emit('toast', `${CHAR[id].short} reached level ${c.level}!`); }
  }
  abandon() { if (!this.active) return; this.h?.cleanup?.(); Dialogue.reset(); this.active = null; this.h = null; G.sky.lockWeather = false; G.events.emit('toast', 'Mission abandoned'); G.net?.broadcast({ t: 'mabandon' }); this.refreshStarts(); }
  addEvidence(ev, actor) {
    if (!this.c.evidence.includes(ev)) this.c.evidence.push(ev);
    Audio.success(); G.events.emit('evidence', ev, actor?.id); G.net?.broadcast({ t: 'evidence', ev, by: actor?.id });
  }
  applyChoice(s, idx) { const o = s.opts[idx]; if (o?.set) Object.assign(this.c.flags, o.set); this.c.choices[s.q] = idx; }
  // UI requests: open locally, or ask that client to open it
  openUI(actor, kind, s, cb) {
    if (!actor) return cb(true);
    if (actor.id === G.localId) { G.events.emit('openUI', kind, s, (ok, idx) => { if (kind === 'choice') this.applyChoice(s, idx); cb(ok); }); }
    else { this.pendingUI = { kind, s, cb, who: actor.id }; G.net?.sendTo(actor.id, { t: 'openUI', kind, s }); }
  }
  remoteUIResult(fromId, ok, idx) { const p = this.pendingUI; if (!p || p.who !== fromId) return; if (p.kind === 'choice') this.applyChoice(p.s, idx); this.pendingUI = null; p.cb(ok); }
  // HUD / network view of current objective
  view() {
    if (!this.active) { const n = this.nextMain(); return { title: null, text: n ? `Next: ${n.title} — go to ${POI[n.start.split(':')[0]].name}` : (this.c.ending ? 'Story complete. Free roam & side cases.' : 'Free roam'), markers: this.available().map(m => ({ ...point(m.start, m.inside), side: !!m.side })) }; }
    const h = this.h || {};
    const live = h.live ? h.live() : h.markers || [];
    return { title: this.active.title, ch: this.active.ch, text: h.text || '', progress: h.progress ?? null, timer: h.timer ?? null, markers: live.map(p => ({ x: p.x, z: p.z })), step: this.stepIdx + 1, steps: this.active.steps.length };
  }
}
