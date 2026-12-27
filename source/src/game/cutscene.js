// Story cutscenes, played in-engine like a short film before (and inside) missions:
//   drone establishing shot -> the crew walks in -> directed dialogue (shot / reverse-shot, close-ups,
//   gestures, people shifting around) -> crane pull-back with the mission title -> gameplay.
// Skippable at any time (Enter, the on-screen Skip button, or B on a pad). Host-driven.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { Dialogue } from './dialogue.js';
import { Cam } from '../actors/actor.js';
import { Input } from '../core/input.js';

let skipReq = false, hooked = false;
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (Cutscene.cur && (e.code === 'Enter' || e.code === 'Backspace' || e.code === 'NumpadEnter')) { skipReq = true; e.preventDefault(); } });

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t) => t * t * (3 - 2 * t);
const H = (x, z) => G.world.height(x, z);

export const Cutscene = {
  cur: null,
  get on() { return !!this.cur; },
  // spec: { lines, at: {x, z}, intro, title, sub, done }
  play(spec) {
    if (this.cur) this.finish(true);
    if (!hooked) { hooked = true; G.events.on('dialogue', (line) => { if (this.cur && line) this.beat(line); }); }
    const me = G.actors[G.localId];
    const speakers = [...new Set(spec.lines.map(l => (Array.isArray(l) ? l[0] : l.spk)))];
    const crew = Object.values(G.actors).filter(a => a.control === 'ai' || a === me);
    const npcs = speakers.map(s => G.npcs?.named.get(s)).filter(Boolean);
    // where the scene happens: the NPC we talk to, else the mission spot, else the crew
    let c = npcs[0] ? npcs[0].pos.clone() : spec.at ? V3(spec.at.x, 0, spec.at.z) : me.pos.clone();
    if (!spec.at && !npcs[0]) { c = V3(0, 0, 0); const near = crew.filter(a => a.pos.distanceTo(me.pos) < 25); for (const a of near) c.add(a.pos); c.multiplyScalar(1 / Math.max(1, near.length)); }
    const free = G.world.freeSpot(c.x, c.z, 1.2); c.set(free.x, H(free.x, free.z), free.z);
    // who is in the scene: everyone who speaks + the crew nearby (all of it for an intro)
    const cast = crew.filter(a => !a.vehicle && (spec.intro || speakers.includes(a.id) || a.pos.distanceTo(c) < 30));
    if (!cast.length && !npcs.length) { spec.done?.(); return; }
    // semicircle facing the centre (or facing the NPC)
    const n = cast.length, face = npcs[0] ? Math.atan2(me.pos.x - c.x, me.pos.z - c.z) : Math.random() * 6.28;
    const marks = cast.map((a, i) => {
      const ang = face + (n === 1 ? 0 : (i / (n - 1) - 0.5) * (npcs[0] ? 1.9 : 3.6)), r = npcs[0] ? 2.1 : 1.9;
      let x = c.x + Math.sin(ang) * r, z = c.z + Math.cos(ang) * r; const f = G.world.freeSpot(x, z, 0.5); return V3(f.x, H(f.x, f.z), f.z);
    });
    this.cur = { spec, cast, marks, npcs, c, phase: spec.intro ? 'drone' : 'talk', t: 0, lineN: 0, moveT: 3, pace: null };
    G.cutscene = this.cur; G.cinematic = true; Cam.cine = null;
    G.events.emit('letterbox', true); G.events.emit('cutscene', true);
    if (spec.intro) {   // the crew walks in together from one side, staggered, towards the camera
      const from = me.pos.clone().sub(c).setY(0); if (from.lengthSq() < 4) from.set(Math.sin(face + 3), 0, Math.cos(face + 3)); from.normalize();
      const side = V3(from.z, 0, -from.x);
      cast.forEach((a, i) => { const lat = (i - (n - 1) / 2) * 1.3, back = 8 + (i % 2) * 1.4;
        const f = G.world.freeSpot(c.x + from.x * back + side.x * lat, c.z + from.z * back + side.z * lat, 0.6); a.place(f.x, f.z, Math.atan2(-from.x, -from.z)); a.speed = 0; });
      this.cur.from = from;
      G.events.emit('fade', 0.6);
    } else {   // already on the spot: everyone takes their mark at once, facing the group (no wandering into place)
      cast.forEach((a, i) => { a.place(marks[i].x, marks[i].z, Math.atan2(c.x - marks[i].x, c.z - marks[i].z)); a.speed = 0; });
      this.startTalk();
    }
  },
  // ---- acting: what people DO while they talk (hand things over, plan over a map, drink, call, pace)
  beat(line) {
    const cur = this.cur; if (!cur || !line) return;
    const who = (id) => G.actors[id] || G.npcs?.named.get(id);
    const a = who(line.spk); if (!a) return;
    const t = String(line.text), low = t.toLowerCase();
    const others = [...cur.cast, ...cur.npcs].filter(x => x !== a);
    const lis = (Dialogue.pair && Dialogue.pair.find(x => x && x !== a)) || others[0];
    cur.spk = a; cur.act = null; cur.lineT = 0; cur.lineN = (cur.lineN || 0) + 1;
    if (!cur.tableObj && !cur.walkDone && cur.lineN === 2 && cur.spec.lines.length >= 4 && cur.cast.length >= 2 && !cur.npcs.length) this.startWalk();
    if (cur.walk?.on && cur.lineN >= cur.spec.lines.length) this.stopWalk();
    if (!cur.gaveN) cur.gaveN = 0;
    if (/\b(plan|map|route|target|guards?|vault|step one|entrance|escape route|naksa|yojana|timing|cameras?|layout|shift change)\b/i.test(t)) { this.table(); cur.act = { k: 'point', a, t: 0 }; return; }
    const GIVE = /\b(take (this|it|these)|here(,| you go| take)|here'?s (the|your|a)|for you|keys?|envelope|lau|liu|yo lau|samaa)\b/i;
    if (false && lis && GIVE.test(t) && cur.gaveN < 3) {
      const kind = /keys?|chabi/i.test(t) ? 'keys' : /gun|pistol|banduk|piece/i.test(t) ? 'pistol' : /cash|money|paisa|rs\b|rupees|lakh/i.test(t) ? 'cash' : /bag|jhola/i.test(t) ? 'bag' : 'envelope';
      cur.gaveN++; cur.act = { k: 'give', a, b: lis, prop: this.prop(kind), t: 0 }; return;
    }
    if (/\b(chiya|tea|coffee|drink|raksi|beer|whisk(e)?y|cheers)\b/i.test(low)) { const d = Math.random() < 0.5 ? a : (lis || a); d.gesture = 'drink'; d.gestureT = 3.2; }
    else if (/\b(call(ed)?|phone|ring|message|text (him|her|me)|fon)\b/i.test(low)) { a.gesture = 'phone'; a.gestureT = 3.0; }
    else if (/\b(guns?|weapons?|ammo|rifles?|load up|banduk|goli|armed|khukuri)\b/i.test(low) && lis) { const r = others[Math.floor(Math.random() * others.length)] || lis; r.gesture = 'reload'; r.gestureT = 2.4; }
  },
  prop(kind) {
    const M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    let o;
    if (kind === 'keys') { o = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 6, 16), M(0xc0c0c0, 0.3, 1)); const k = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.003), M(0xb8a060, 0.35, 1)); k.position.y = -0.03; o.add(ring, k); }
    else if (kind === 'pistol') { o = new THREE.Group(); const sl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.17), M(0x1a1a1c, 0.4, 0.8)); const gr = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.1, 0.04), M(0x222222, 0.7)); gr.position.set(0, -0.06, -0.05); gr.rotation.x = 0.25; o.add(sl, gr); }
    else if (kind === 'cash') { o = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.07), M(0x6f8f5a, 0.9)); const band = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.037, 0.072), M(0xe8e0c8, 0.8)); o.add(band); }
    else if (kind === 'bag') { o = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.12), M(0x4a3020, 0.8)); const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 12, Math.PI), M(0x2a1a10, 0.7)); h.position.y = 0.11; o.add(h); }
    else o = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.11), M(0xd8c9a0, 0.85));
    o.traverse(m => { if (m.isMesh) m.castShadow = true; }); o.visible = false; G.scene.add(o); (this.cur.props ||= []).push(o); return o;
  },
  table() {
    const cur = this.cur; if (cur.tableObj) return;
    const f = G.world.freeSpot(cur.c.x, cur.c.z, 0.9), y = H(f.x, f.z), g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3b24, roughness: 0.7 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.9), wood); top.position.y = 0.82; g.add(top);
    for (const [x, z] of [[-0.68, -0.38], [0.68, -0.38], [-0.68, 0.38], [0.68, 0.38]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), wood); l.position.set(x, 0.4, z); g.add(l); }
    // a hand-drawn street map with the target circled
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const x = cv.getContext('2d');
    x.fillStyle = '#e4d8b8'; x.fillRect(0, 0, 512, 320); x.strokeStyle = '#6a5a44'; x.lineWidth = 10;
    for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, 30 + i * 55 + Math.sin(i) * 10); x.lineTo(512, 40 + i * 52); x.stroke(); x.beginPath(); x.moveTo(40 + i * 90, 0); x.lineTo(30 + i * 92, 320); x.stroke(); }
    x.strokeStyle = '#b02020'; x.lineWidth = 5; x.beginPath(); x.arc(330, 150, 34, 0, 6.3); x.stroke(); x.setLineDash([12, 8]); x.beginPath(); x.moveTo(60, 280); x.bezierCurveTo(150, 250, 220, 200, 300, 165); x.stroke();
    x.fillStyle = '#1a1a1a'; x.font = 'bold 22px Georgia'; x.fillText('X', 322, 158);
    const map = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.66), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), roughness: 0.95 }));
    map.material.map.colorSpace = THREE.SRGBColorSpace; map.rotation.x = -Math.PI / 2; map.rotation.z = 0.08; map.position.y = 0.856; g.add(map);
    g.position.set(f.x, y, f.z); g.rotation.y = Math.round(Math.atan2(G.camera.position.x - f.x, G.camera.position.z - f.z) / (Math.PI / 2)) * (Math.PI / 2);
    { const ex = Math.abs(Math.cos(g.rotation.y)) > 0.5 ? 0.78 : 0.48, ez = ex > 0.6 ? 0.48 : 0.78; cur.tableCol = G.world.addCollider(f.x - ex, f.z - ez, f.x + ex, f.z + ez, 0.9, 'cutscene'); }
    g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); G.scene.add(g); cur.tableObj = g; (cur.props ||= []).push(g);
    // everyone gathers round it
    const n = cur.cast.length;
    cur.cast.forEach((a, i) => { const ang = g.rotation.y + Math.PI + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 2.6) + (n > 2 ? 0 : 0.6); const r = 1.15;
      const p = G.world.freeSpot(f.x + Math.sin(ang) * r, f.z + Math.cos(ang) * r, 0.4); cur.marks[i] = V3(p.x, H(p.x, p.z), p.z); });
    cur.c = V3(f.x, y, f.z);
    // high angle over the map
    Cam.cine = { pos: V3(f.x + Math.sin(g.rotation.y) * 2.2 + 0.6, y + 2.7, f.z + Math.cos(g.rotation.y) * 2.2), look: V3(f.x, y + 0.9, f.z), fov: 46, cut: true };
  },
  // per-frame acting: poses (additive on top of the mocap), hand-overs, pacing
  act(dt) {
    const cur = this.cur, A = cur.act, T = (cur.time = (cur.time || 0) + dt);
    cur.lineT = (cur.lineT || 0) + dt;
    const lean = cur.tableObj ? 0.22 : 0;
    for (const a of [...cur.cast, ...cur.npcs]) {
      const ph = (a.id || a.name || '').length;
      const pose = [];
      if (lean && a.speed < 0.3) pose.push(['Spine1', lean, 0, 0]);
      if (a === cur.spk && a.talking) pose.push(['Head', 0.05 * Math.sin(T * 2.3 + ph), 0.04 * Math.sin(T * 1.1 + ph), 0]);
      else if (a.speed < 0.3) pose.push(['Head', 0.04 * Math.max(0, Math.sin(T * 1.7 + ph)), 0, 0]); // listening nods
      a.pose = pose;
    }
    if (!A) return;
    A.t += dt;
    const near = (x, y, d) => Math.hypot(x.pos.x - y.pos.x, x.pos.z - y.pos.z) < d;
    if (A.k === 'give') {
      const { a, b, prop } = A; const hand = (p, h) => { (h.model.handWorld ? h.model.handWorld(p) : p.copy(h.pos).setY(h.pos.y + 1.1)); return p; };
      if (!A.arrived) {   // walk up to them
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, tb = cur.tableObj; const intoTable = tb && Math.hypot(a.pos.x + dx * 0.15 - tb.position.x, a.pos.z + dz * 0.15 - tb.position.z) < 0.95;
        if (!near(a, b, tb ? 1.7 : 0.95) && !intoTable && A.t < 4) { a.move?.(dt, dx, dz, 'walk'); }
        else { A.arrived = true; A.t = 0; a.yaw = Math.atan2(dx, dz); b.yaw = Math.atan2(-dx, -dz);
          const mid = a.pos.clone().add(b.pos).multiplyScalar(0.5), side = V3(dz, 0, -dx).normalize();
          Cam.cine = { pos: mid.clone().addScaledVector(side, 2.6).add(V3(0, 1.45, 0)), look: mid.clone().add(V3(0, 1.15, 0)), fov: 40, cut: true }; G.dofTarget = b; }
        return;
      }
      const offer = [['RightArm', 0.85, 0, 0], ['RightForeArm', 0.65, 0, 0]];
      if (A.t < 1.1) { a.pose = [...a.pose.filter(p => !/Right/.test(p[0])), ...offer]; prop.visible = true; hand(prop.position, a); prop.rotation.y = a.yaw; }
      else if (A.t < 2.3) { b.pose = [...b.pose.filter(p => !/Right/.test(p[0])), ...offer]; if (A.t < 1.5) a.pose = [...a.pose.filter(p => !/Right/.test(p[0])), ...offer]; hand(prop.position, b); prop.rotation.y = b.yaw; }
      else if (A.t < 3.2) { hand(prop.position, b); }
      else { prop.visible = false; cur.act = null; }
    } else if (A.k === 'point') {
      const a = A.a; if (A.t < 2.8) a.pose = [...a.pose.filter(p => !/Right|Spine1/.test(p[0])), ['Spine1', 0.38, 0, 0], ['RightArm', 1.25, 0, 0], ['RightForeArm', 0.15, 0, 0]]; else cur.act = null;
    } else if (A.k === 'pace') {   // a few heated steps away, then turn back
      const a = A.a, i = cur.cast.indexOf(a); if (i < 0) { cur.act = null; return; }
      if (!A.to) { const away = a.pos.clone().sub(cur.c).setY(0).normalize(), sd = V3(away.z, 0, -away.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1); const f = G.world.freeSpot(a.pos.x + sd.x * 1.6 + away.x * 0.6, a.pos.z + sd.z * 1.6 + away.z * 0.6, 0.4); A.to = V3(f.x, a.pos.y, f.z); A.back = cur.marks[i].clone(); }
      const tgt = A.t < 1.6 ? A.to : A.back, dx = tgt.x - a.pos.x, dz = tgt.z - a.pos.z;
      if (Cam.cine && !Cam.cine.exact) Cam.cine.look = a.pos.clone().add(V3(0, 1.45, 0));
      if (Math.hypot(dx, dz) > 0.2) a.move(dt, dx, dz, 'walk'); else if (A.t > 1.6) { a.gesture = 'taunt'; a.gestureT = 1.4; cur.act = null; }
      if (A.t > 5) cur.act = null;
    } else if (A.k === 'turn') {   // looks away for a moment
      const a = A.a, away = Math.atan2(a.pos.x - cur.c.x, a.pos.z - cur.c.z); if (A.t < 2.2) a.yaw += Math.atan2(Math.sin(away - a.yaw), Math.cos(away - a.yaw)) * Math.min(1, dt * 3); else cur.act = null;
    }
  },
  // walk and talk: the group strolls side by side along the street while the camera tracks backwards in front of them
  startWalk() {
    const cur = this.cur, c = cur.c, N = G.world.nodes; let best = null, bd = 1e9;
    for (const a of N) for (const j of a.n || []) { const b = N[j]; if (!b) continue; const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz; const t = Math.max(0, Math.min(1, ((c.x - a.x) * vx + (c.z - a.z) * vz) / L2)); const d = Math.hypot(a.x + vx * t - c.x, a.z + vz * t - c.z); if (d < bd) { bd = d; best = [vx, vz]; } }
    if (!best || bd > 40) return;
    const L = Math.hypot(best[0], best[1]);
    for (const sgn of [1, -1]) { const dir = V3(best[0] / L * sgn, 0, best[1] / L * sgn); let ok = true;
      for (let k = 2; k <= 22 && ok; k += 2) for (const off of [-1.2, 0, 1.2]) { const p = V3(c.x + dir.x * k + dir.z * off, c.y + 1, c.z + dir.z * k - dir.x * off); const q = p.clone(); if (G.world.collide(q, 0.4, c.y + 0.3)) ok = false; }
      if (ok) { cur.walk = { on: true, dir, side: V3(dir.z, 0, -dir.x), lead: V3(c.x, c.y, c.z), dist: 0 }; return; } }
  },
  stopWalk() {
    const cur = this.cur, w = cur.walk; if (!w) return; w.on = false; cur.walkDone = true;
    cur.c = w.lead.clone(); const n = cur.cast.length;   // gather again, facing each other
    cur.cast.forEach((a, i) => { const ang = Math.atan2(w.dir.x, w.dir.z) + Math.PI / 2 + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 2.6); const f = G.world.freeSpot(cur.c.x + Math.sin(ang) * 1.6, cur.c.z + Math.cos(ang) * 1.6, 0.5); cur.marks[i] = V3(f.x, H(f.x, f.z), f.z); });
    Cam.cine = null; cur.checked = null;
  },
  walkTalk(dt) {
    const cur = this.cur, w = cur.walk, n = cur.cast.length, sp = 1.25;
    w.lead.addScaledVector(w.dir, sp * dt); w.dist += sp * dt; w.lead.y = H(w.lead.x, w.lead.z);
    const mid = V3(0, 0, 0);
    cur.cast.forEach((a, i) => { const off = (i - (n - 1) / 2) * 0.95, slot = w.lead.clone().addScaledVector(w.side, off);
      const dx = slot.x - a.pos.x, dz = slot.z - a.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.15) a.move(dt, dx + w.dir.x * 0.6, dz + w.dir.z * 0.6, d > 1.2 ? 'run' : 'walk'); else a.move(dt, w.dir.x, w.dir.z, 'walk');
      mid.add(a.pos); });
    mid.multiplyScalar(1 / n);
    // reverse tracking shot, a little to the side, looking at whoever speaks
    const spk = cur.spk && cur.cast.includes(cur.spk) ? cur.spk : null;
    let want = mid.clone().addScaledVector(w.dir, 4.4).addScaledVector(w.side, w.camSide ?? 0.9).add(V3(0, 1.55, 0));
    { const q = want.clone(); if (G.world.collide(q, 0.5, want.y - 1) || G.world.raycast(mid.clone().add(V3(0, 1.5, 0)), want.clone().sub(mid).setY(0).normalize(), 4.6) < 4.4) { w.camSide = -(w.camSide ?? 0.9) * 0.5; want = mid.clone().addScaledVector(w.dir, 4.2).addScaledVector(w.side, w.camSide).add(V3(0, 1.55, 0)); } }
    cur.track = (cur.track && Cam.cine?.walking ? cur.track : want.clone()).lerp(want, Math.min(1, dt * 3));
    const lk = (spk ? spk.pos.clone() : mid.clone()).add(V3(0, 1.5, 0)); cur.lookW = (cur.lookW || lk.clone()).lerp(lk, Math.min(1, dt * 2.5));
    Cam.cine = { exact: true, walking: true, pos: cur.track.clone(), look: cur.lookW.clone(), fov: 40 }; G.dofTarget = spk || cur.cast[0];
    if (w.dist > 24) this.stopWalk();
  },
  clearShot() {
    const cur = this.cur, sh = Cam.cine; if (!sh || sh.exact || sh === cur.checked || !cur.spk) return; cur.checked = sh;
    const s = cur.spk, head = s.pos.clone().add(V3(0, 1.55, 0));
    const people = [...cur.cast, ...cur.npcs].filter(x => x !== s);
    const blocked = (cam) => { const d = head.clone().sub(cam), L = d.length(); d.normalize();
      for (const o of people) { const oh = o.pos.clone().add(V3(0, 1.4, 0)), v = oh.clone().sub(cam), t = v.dot(d); if (t > 0.3 && t < L - 0.3 && v.clone().addScaledVector(d, -t).length() < 0.32) return true; }
      const w = head.clone().sub(cam); const wl = w.length(); return G.world.raycast(cam, w.normalize(), wl) < wl - 0.2; };
    if (!blocked(sh.pos)) return;
    const yaw = s.yaw;
    for (const [da, r] of [[0.6, 2.3], [-0.6, 2.3], [1.0, 2.0], [-1.0, 2.0], [0.3, 2.9], [-0.3, 2.9], [1.4, 1.8], [-1.4, 1.8]]) {
      const a = yaw + da, p = V3(head.x + Math.sin(a) * r, head.y - 0.05, head.z + Math.cos(a) * r);
      if (!blocked(p)) { Cam.cine = { pos: p, look: head.clone().add(V3(0, -0.08, 0)), fov: 38, cut: true, drift: p.clone().sub(head).setY(0).normalize().multiplyScalar(-0.04) }; cur.checked = Cam.cine; return; }
    }
  },
  startTalk() {
    const cur = this.cur; cur.phase = 'talk'; cur.t = 0;
    Dialogue.play(cur.spec.lines, () => { if (this.cur === cur) { cur.phase = cur.spec.intro ? 'outro' : 'end'; cur.t = 0; } }, { cine: true });
  },
  update(dt) {
    const cur = this.cur; if (!cur) return;
    cur.t += dt;
    if (skipReq || Input.padPressed?.has(1) || Input.padPressed?.has(9)) { skipReq = false; return this.skip(); }
    const { c, cast, marks } = cur;
    // walk to a mark; if a wall stops progress, that spot becomes the mark (nobody circles around a point)
    const walkTo = (a, m) => { const dx = m.x - a.pos.x, dz = m.z - a.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.5) { const before = d; a.move(dt, dx, dz, 'walk'); const after = Math.hypot(m.x - a.pos.x, m.z - a.pos.z);
        a._csStall = after > before - 0.004 ? (a._csStall || 0) + dt : 0; if (a._csStall > 0.6) { m.x = a.pos.x; m.z = a.pos.z; a._csStall = 0; return true; } return false; }
      a.move(dt, 0, 0); return true; };
    // one owner of facing: the speaker looks at the listener, everyone else looks at the speaker
    const lookAt = (a, t, k = 3) => { if (!t || a.speed > 0.3) return; const want = Math.atan2(t.pos.x - a.pos.x, t.pos.z - a.pos.z); a.yaw += Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * Math.min(1, dt * k); };
    const faceC = (a, k = 4) => { const want = Math.atan2(c.x - a.pos.x, c.z - a.pos.z); a.yaw += Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * Math.min(1, dt * k); };
    if (cur.phase === 'drone') {   // establishing: high, slow, descending glide towards the spot
      const u = ease(Math.min(1, cur.t / 4.2)), ang = cur.spec.seed ?? 0.8;
      const from = V3(c.x + Math.sin(ang) * 70, c.y + 42, c.z + Math.cos(ang) * 70), to = V3(c.x + Math.sin(ang + 0.5) * 16, c.y + 7, c.z + Math.cos(ang + 0.5) * 16);
      Cam.cine = { exact: true, pos: from.lerp(to, u), look: V3(c.x, c.y + 1.5 - u, c.z), fov: 48 };
      cast.forEach(a => a.move(dt, 0, 0));
      if (cur.t > 4.2) { cur.phase = 'arrive'; cur.t = 0; }
    } else if (cur.phase === 'arrive') {   // the crew walks in; tracking shot
      let all = true; const mid = V3(0, 0, 0);
      cast.forEach((a, i) => { if (!walkTo(a, marks[i])) all = false; else faceC(a); mid.add(a.pos); });
      mid.multiplyScalar(1 / cast.length); mid.y += 1.3;
      // hero shot: low camera at the meeting spot, the crew walking towards it
      if (!cur.track) { const out = cur.from.clone();
        const side = V3(out.z, 0, -out.x); const f = G.world.freeSpot(c.x - out.x * 1.5 + side.x * 1.2, c.z - out.z * 1.5 + side.z * 1.2, 0.4);
        cur.track = V3(f.x, H(f.x, f.z) + 0.75, f.z); }
      cur.look = (cur.look || mid.clone()).lerp(mid, Math.min(1, dt * 3));
      Cam.cine = { exact: true, pos: cur.track.clone().add(V3(0, Math.min(cur.t, 6) * 0.08, 0)), look: cur.look.clone(), fov: 40 };
      if (all || cur.t > 5) { cast.forEach((a, i) => { a.pos.copy(marks[i]); faceC(a, 99); }); this.startTalk(); }
    } else if (cur.phase === 'talk') {
      const spk = cur.spk, lis = Dialogue.pair?.find(x => x && x !== spk) || cast.find(x => x !== spk);
      if (cur.walk && cur.walk.on) this.walkTalk(dt);
      else cast.forEach((a, i) => { walkTo(a, marks[i]); lookAt(a, a === spk ? lis : spk || null); });
      for (const n of cur.npcs) { n.speed = 0; lookAt(n, n === spk ? lis : spk); }
      this.act(dt); if (!(cur.walk && cur.walk.on)) this.clearShot();
    } else if (cur.phase === 'outro') {   // crane up and back, mission title
      if (cur.t < dt * 1.5) { G.events.emit('missionTitle', { title: cur.spec.title, sub: cur.spec.sub }); Dialogue.cinema(false); G.events.emit('letterbox', true); }
      const u = ease(Math.min(1, cur.t / 3.6)), ang = (cur.spec.seed ?? 0.8) + 2.4;
      const p = V3(c.x + Math.sin(ang) * (5 + 9 * u), c.y + 1.8 + 7 * u, c.z + Math.cos(ang) * (5 + 9 * u));
      Cam.cine = { exact: true, pos: p, look: V3(c.x, c.y + 1.2, c.z), fov: 46 };
      cast.forEach(a => a.move(dt, 0, 0));
      if (cur.t > 3.6) this.finish();
    } else if (cur.phase === 'end') this.finish();
  },
  requestSkip() { skipReq = true; },
  skip() {
    const cur = this.cur; if (!cur) return;
    if (!G.isHost) return G.net?.send({ t: 'dlgSkip' });
    if (Dialogue.cur || Dialogue.queue.length) { for (const l of Dialogue.queue) G.campaign?.log.push([Dialogue.speakerName(l.spk), l.text]); Dialogue.queue = []; if (Dialogue.cur) Dialogue.setTalking(Dialogue.cur.spk, false); Dialogue.done = null; Dialogue.cur = null; G.dialogueActive = false; G.events.emit('dialogue', null); }
    cur.cast.forEach((a, i) => { a.pos.copy(cur.marks[i]); a.speed = 0; });
    if (cur.spec.intro) G.events.emit('missionTitle', { title: cur.spec.title, sub: cur.spec.sub });
    this.finish();
  },
  finish(silent) {
    const cur = this.cur; if (!cur) return; this.cur = null; G.cutscene = null; G.cinematic = false;
    for (const a of [...cur.cast, ...cur.npcs]) a.pose = null;
    for (const o of cur.props || []) G.scene.remove(o);
    if (cur.tableCol) cur.tableCol.on = false;
    Cam.cine = null; Dialogue.cinema(false); G.events.emit('letterbox', false); G.events.emit('cutscene', false);
    if (!silent) { G.events.emit('fade', 0.35); cur.spec.done?.(); }
  },
};
