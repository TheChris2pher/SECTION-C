// AI teammate controller (runs on the host). Follows humans, rides in their
// vehicles, walks through doors, performs mission role tasks, recovers when stuck,
// and keeps each character's personality through idle barks and fidgets.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { POI } from '../world/world.js';
import { Cam } from './actor.js';

const DIFF = { casual: { speed: 0.9, task: 1.6, react: 1.2 }, normal: { speed: 1, task: 1, react: 0.6 }, advanced: { speed: 1.1, task: 0.6, react: 0.25 } };
const ORDER = ['krish', 'aalok', 'kushal', 'niraj'];

function humans() { return Object.values(G.actors).filter(a => a.control !== 'ai'); }
function visibleToLocal(p) {
  const cam = G.camera; if (!cam) return false;
  const v = new THREE.Vector3(p.x, p.y + 1, p.z).project(cam);
  return v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && cam.position.distanceTo(p) < 120;
}

// door-aware waypoint: route through the entrance when crossing an interior boundary
function waypoint(a, tx, tz) {
  const w = G.world, ia = w.interiorAt(a.pos.x, a.pos.z), ib = w.interiorAt(tx, tz);
  if (ia === ib) return [tx, tz];
  const inter = ia || ib, p = POI[inter.poi], door = w.doors.find(d => d.poi === inter.poi);
  if (!door) return [tx, tz];
  const ox = p.entrance.x - door.x, oz = p.entrance.z - door.z, l = Math.hypot(ox, oz) || 1;
  const outer = [door.x + ox / l * 2.5, door.z + oz / l * 2.5], inner = [door.x - ox / l * 2.2, door.z - oz / l * 2.2];
  const inside = !!ia; const first = inside ? inner : outer, second = inside ? outer : inner;
  if (Math.hypot(a.pos.x - first[0], a.pos.z - first[1]) > 1.2 && !a._passedFirst) return first;
  a._passedFirst = true; if (Math.hypot(a.pos.x - second[0], a.pos.z - second[1]) < 1.0) a._passedFirst = false;
  return second;
}

export const AI = {
  barkT: {},
  diff() { return DIFF[G.settings.aiDifficulty] || DIFF.normal; },
  update(dt, a) {
    const D = this.diff(), H = humans();
    if (!H.length) return a.move(dt, 0, 0);
    // pick leader: nearest human
    let leader = H[0], best = 1e9; for (const h of H) { const d = h.pos.distanceTo(a.pos); if (d < best) { best = d; leader = h; } }
    a.leader = leader.id;

    if (a.task) return this.doTask(dt, a, D, leader);

    // join the leader's activity (sit and drink tea together, share a bench)
    if (leader.activity && !leader.vehicle) {
      if (a.activity) return;
      const list = leader.activity.type === 'drink' ? (G.poiSeats?.() || []) : G.world.benches;
      const seat = G.freeSeats(list, leader.activity, 12).sort((x, y) => Math.hypot(x.x - a.pos.x, x.z - a.pos.z) - Math.hypot(y.x - a.pos.x, y.z - a.pos.z))[0];
      if (seat) { if (Math.hypot(seat.x - a.pos.x, seat.z - a.pos.z) < 1.2) G.startActivity(a, { type: leader.activity.type, ...seat }); else return this.goto(dt, a, seat.x, seat.z, D, 'walk'); return; }
    } else if (a.activity) { G.endActivity(a); return; }

    // ride along when the leader drives
    if (leader.vehicle) {
      const v = leader.vehicle;
      if (a.vehicle === v) return;
      if (a.vehicle) G.vehicleExit(a, true);
      const seat = v.freeSeat(1);
      if (seat > 0) {
        const d = a.pos.distanceTo(v.pos);
        if (d < 4 || (!visibleToLocal(a.pos) && d > 25) || Math.abs(v.speed) > 6) { G.vehicleEnter(a, v, seat); return; }
        return this.goto(dt, a, v.pos.x, v.pos.z, D, 'run');
      }
    } else if (a.vehicle) { G.vehicleExit(a, true); return; }

    // follow in formation behind the leader
    const idx = ORDER.indexOf(a.id), slot = idx % 3, ang = leader.yaw + Math.PI + (slot - 1) * 0.6;
    const tx = leader.pos.x + Math.sin(ang) * (2.6 + slot * 0.7), tz = leader.pos.z + Math.cos(ang) * (2.6 + slot * 0.7);
    const d = Math.hypot(tx - a.pos.x, tz - a.pos.z);
    if (best > 150 && !visibleToLocal(a.pos)) { a.place(tx, tz, leader.yaw); return; }
    if (d > 1.6) this.goto(dt, a, tx, tz, D, d > 12 ? 'sprint' : d > 5 ? 'run' : 'walk');
    else { a.move(dt, 0, 0); a.yaw += (Math.atan2(leader.pos.x - a.pos.x, leader.pos.z - a.pos.z) - a.yaw) * 0.0; this.idle(dt, a, leader); }
  },
  goto(dt, a, tx, tz, D, mode = 'run') {
    const [wx, wz] = waypoint(a, tx, tz);
    const dx = wx - a.pos.x, dz = wz - a.pos.z;
    const before = a.pos.clone();
    // sidestep when stuck
    if (a.sidestep > 0) { a.sidestep -= dt; a.move(dt, -dz + dx * 0.2, dx + dz * 0.2, mode); }
    else a.move(dt, dx, dz, mode);
    a.speed *= D.speed;
    const moved = before.distanceTo(a.pos);
    a.stuck = moved < 0.3 * dt * (mode === 'walk' ? 2 : 4) ? (a.stuck || 0) + dt : 0;
    if (a.stuck > 1.2 && !a.sidestep) a.sidestep = 0.9;
    if (a.stuck > 5) { // recovery: teleport closer when not watched
      if (!visibleToLocal(a.pos)) { a.place(wx + (Math.random() - 0.5) * 2, wz + (Math.random() - 0.5) * 2); a.stuck = 0; a._passedFirst = false; }
    }
  },
  idle(dt, a, leader) {
    this.barkT[a.id] = (this.barkT[a.id] ?? 20 + Math.random() * 30) - dt;
    if (this.barkT[a.id] < 0 && !G.dialogueActive && leader.pos.distanceTo(a.pos) < 10 && !leader.vehicle) {
      this.barkT[a.id] = 45 + Math.random() * 60;
      const lines = a.def.barks; G.events.emit('bark', a.id, lines[Math.floor(Math.random() * lines.length)]);
    }
  },
  // task: { x, z, dur, label, done(), anim }
  doTask(dt, a, D, leader) {
    const t = a.task; if (a.activity) G.endActivity(a);
    const d = Math.hypot(t.x - a.pos.x, t.z - a.pos.z);
    const humanNear = Object.values(G.actors).some(h => h.control !== 'ai' && Math.hypot(h.pos.x - t.x, h.pos.z - t.z) < 45);
    // long trip and the leader is driving: ride along, get out near the target
    if (leader?.vehicle && d > 60) {
      const v = leader.vehicle; if (a.vehicle === v) return;
      const seat = v.freeSeat(1); if (seat > 0) { if (a.pos.distanceTo(v.pos) < 5 || Math.abs(v.speed) > 6) G.vehicleEnter(a, v, seat); else this.goto(dt, a, v.pos.x, v.pos.z, D, 'run'); return; }
    }
    if (a.vehicle) { if (Math.abs(a.vehicle.speed) < 3 || d < 60) G.vehicleExit(a, true); return; }
    if (!t.arrived) {
      if (d > 1.5) {
        // last resort only: a teammate stuck far away and unseen catches up (never straight to the target)
        if (d > 450 && !visibleToLocal(a.pos) && leader && !leader.vehicle) { a.place(leader.pos.x + 2, leader.pos.z + 2); return; }
        return this.goto(dt, a, t.x, t.z, D, d > 25 ? 'sprint' : 'run');
      }
      t.arrived = true; t.left = Math.max(4, (t.dur || 6) * 1.6) * D.task;
    }
    a.move(dt, 0, 0); a.interacting = 0.2;
    if (!humanNear) { t.waiting = true; if (!t.toldWait) { t.toldWait = true; G.events.emit('toast', `${a.def.short} is waiting for you at the location`); } return; }
    t.waiting = false; t.left -= dt; t.progress = 1 - t.left / (Math.max(4, (t.dur || 6) * 1.6) * D.task);
    if (t.left <= 0) { const cb = t.done; a.task = null; cb && cb(); }
  },
};
