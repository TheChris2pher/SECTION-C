// AI teammate controller (runs on the host). Follows humans, rides in their
// vehicles, walks through doors, performs mission role tasks, recovers when stuck,
// and keeps each character's personality through idle barks and fidgets.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { POI } from '../world/world.js';
import { Cam } from './actor.js';
import { Combat } from '../game/combat.js';
import { Vehicle } from '../vehicles/vehicles.js';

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
    if (!H.length && G.allAI && G.actors[G.localId]) H.push(G.actors[G.localId]); // trailer hook: AI plays everyone, around the local character
    if (a.downT > 0) { if (a.vehicle) G.vehicleExit(a, true); a.speed = 0; return; }
    if (!H.length) return a.move(dt, 0, 0);
    a.inFight = Combat.aiFight(dt, a);
    // revive a downed teammate nearby (when not busy driving)
    const downed = Object.values(G.actors).find(o => o !== a && o.downT > 0 && !o.vehicle && o.pos.distanceTo(a.pos) < 90);
    if (downed && !(a.vehicle && a.seat === 0)) { if (a.vehicle) { G.vehicleExit(a, true); return; } if (a.activity) G.endActivity(a); if (a.pos.distanceTo(downed.pos) > 1.2) { a.reviving = false; return this.goto(dt, a, downed.pos.x, downed.pos.z, D, 'sprint'); } a.move(dt, 0, 0); a.reviving = true; return; }
    a.reviving = false;
    // pick leader: nearest human
    let leader = H[0], best = 1e9; for (const h of H) { const d = h.pos.distanceTo(a.pos); if (d < best) { best = d; leader = h; } }
    a.leader = leader.id;
    if (leader === a) { if (a.task) return this.doTask(dt, a, D, null); if (!a.inFight && !a.activity) a.move(dt, 0, 0); return; }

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
  // drive a car along the roads to a far solo job (takes real travel time)
  driveTo(dt, a, t, D, d) {
    if (!a.vehicle) {
      let car = t.car && !t.car.wrecked && t.car.seats.every(x => x == null || x === a.id) ? t.car : null;
      if (!car) { let bd = 45; for (const v of G.vehicles) { if (v.mission || v.wrecked || v.seats.some(Boolean) || v.def.kind === 'truck') continue; const dd = v.pos.distanceTo(a.pos); if (dd < bd) { bd = dd; car = v; } } }
      if (!car && !visibleToLocal(a.pos)) { const sp = G.roadSpotNear(a.pos); const c = a.def.vehicle; car = new Vehicle(c.type, sp.x, sp.z, sp.yaw, { id: 'aicar_' + a.id, color: c.color }); const old = G.vehicles.find(v => v.id === car.id); if (old && !old.seats.some(Boolean)) { old.remove(); G.vehicles.splice(G.vehicles.indexOf(old), 1); } G.vehicles.push(car); }
      if (!car) return false;
      t.car = car;
      if (car.pos.distanceTo(a.pos) > 3.5) { this.goto(dt, a, car.pos.x, car.pos.z, D, 'run'); return true; }
      G.vehicleEnter(a, car, 0); t.path = G.roadPath(a.pos, t); t.pi = 1; t.stuckT = 0; return true;
    }
    const v = a.vehicle; if (v.wrecked) { G.vehicleExit(a, true); t.car = null; return true; }
    if (!t.path) { t.path = G.roadPath(v.pos, t); t.pi = 1; }
    const end = d < 30 || t.pi >= t.path.length;
    if (end) { v.input = { thr: 0, st: 0, hb: true }; if (Math.abs(v.speed) < 1.5) { G.vehicleExit(a, true); t.path = null; } return true; }
    const n = t.path[t.pi], dx = n.x - v.pos.x, dz = n.z - v.pos.z, dn = Math.hypot(dx, dz);
    // nobody can see this car: glide along the road at highway speed (saves time and CPU, like GTA does off-screen)
    if (!Object.values(G.actors).some(h => h.control !== 'ai' && h.pos.distanceTo(v.pos) < 260)) {
      const step = Math.min(dn, 24 * dt); if (dn > 0.01) { v.pos.x += dx / dn * step; v.pos.z += dz / dn * step; v.pos.y = G.world.height(v.pos.x, v.pos.z); v.yaw = Math.atan2(dx, dz); v.speed = 0; } if (dn < 4) t.pi++;
      v.input = { thr: 0, st: 0, hb: false }; return true;
    }
    if (dn < 9) t.pi++;
    const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw));
    const near = t.pi >= t.path.length - 1 && d < 70;
    let thr = Math.abs(diff) > 1.0 ? 0.25 : near ? 0.35 : 0.95; if (Math.abs(v.speed) > (near ? 9 : Math.abs(diff) < 0.2 ? 24 : 16)) thr = 0;
    // don't run people over: brake for anything right in front
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    for (const o of [...G.allVehicles(), ...Object.values(G.actors)]) { if (o === v || o === a) continue; const ox = o.pos.x - v.pos.x, oz = o.pos.z - v.pos.z, al = ox * fx + oz * fz, sd = Math.abs(ox * fz - oz * fx); if (al > 0 && al < 9 && sd < 2.2) { thr = -0.6; break; } }
    t.stuckT = Math.abs(v.speed) < 1 && thr > 0 ? t.stuckT + dt : Math.max(0, t.stuckT - dt);
    if (t.reverse > 0) { t.reverse -= dt; v.input = { thr: -0.7, st: -Math.sign(diff), hb: false }; return true; }
    if (t.stuckT > 2.5) { t.reverse = 1.4; t.stuckT = 0; t.stuckN = (t.stuckN || 0) + 1; if (t.stuckN > 3 && !visibleToLocal(v.pos)) { v.pos.set(n.x, G.world.height(n.x, n.z), n.z); v.yaw = want; t.stuckN = 0; } }
    v.input = { thr, st: Math.max(-1, Math.min(1, diff * 2.2)), hb: false };
    return true;
  },
  // task: { x, z, dur, label, done(), anim }
  doTask(dt, a, D, leader) {
    const t = a.task; if (a.activity) G.endActivity(a);
    const d = Math.hypot(t.x - a.pos.x, t.z - a.pos.z);
    const humanNear = t.solo || Object.values(G.actors).some(h => h.control !== 'ai' && Math.hypot(h.pos.x - t.x, h.pos.z - t.z) < 45);
    // a separate (solo) job far away: drive there in a car
    if (t.solo && !t.arrived && (a.vehicle ? a.seat === 0 : d > 140) && !(leader?.vehicle && a.vehicle === leader.vehicle)) { if (this.driveTo(dt, a, t, D, d)) return; }
    // long trip and the leader is driving: ride along, get out near the target
    if (leader?.vehicle && d > 60 && !t.solo) {
      const v = leader.vehicle; if (a.vehicle === v) return;
      const seat = v.freeSeat(1); if (seat > 0) { if (a.pos.distanceTo(v.pos) < 5 || Math.abs(v.speed) > 6) G.vehicleEnter(a, v, seat); else this.goto(dt, a, v.pos.x, v.pos.z, D, 'run'); return; }
    }
    if (a.vehicle && !(t.solo && a.seat === 0)) { if (Math.abs(a.vehicle.speed) < 3 || d < 60) G.vehicleExit(a, true); return; }
    if (!t.arrived) {
      // stuck against a wall / counter / booth next to the target? close enough counts
      if (t.bestD == null || d < t.bestD - 0.3) { t.bestD = d; t.stuckT = 0; } else t.stuckT = (t.stuckT || 0) + dt;
      if (d > 1.5 && t.stuckT > 2.5 && d < 10) t.forceArrive = true;
      if (d > 1.5 && t.stuckT > 8 && d < 60 && !visibleToLocal(a.pos)) { const k = 1.2 / d; a.place(t.x + (a.pos.x - t.x) * k, t.z + (a.pos.z - t.z) * k); t.forceArrive = true; }
      if (d > 1.5 && !t.forceArrive) {
        // last resort only: a teammate stuck far away and unseen catches up (never straight to the target)
        if (d > 450 && !t.solo && !visibleToLocal(a.pos) && leader && !leader.vehicle) { a.place(leader.pos.x + 2, leader.pos.z + 2); return; }
        return this.goto(dt, a, t.x, t.z, D, d > 25 ? 'sprint' : 'run');
      }
      t.arrived = true; t.left = Math.max(4, (t.dur || 6) * 1.6) * D.task;
      t.arriveCb?.();
    }
    if (t.stay) { // hold the spot (fight / guard); the mission decides when it's done
      const d2 = Math.hypot(t.x - a.pos.x, t.z - a.pos.z); if (d2 > 6 && !a.inFight) return this.goto(dt, a, t.x, t.z, D, 'run');
      if (!a.inFight) { const e = Combat.enemies.find(e => e.hostile && e.pos.distanceTo(a.pos) < 60); if (e && e.pos.distanceTo(a.pos) > 18) return this.goto(dt, a, e.pos.x, e.pos.z, D, 'run'); }
      a.move(dt, 0, 0); return;
    }
    if (a.inFight) { a.move(dt, 0, 0); return; } // finish the fight before the job
    a.move(dt, 0, 0); a.interacting = 0.2;
    if (!humanNear) { t.waiting = true; if (!t.toldWait) { t.toldWait = true; G.events.emit('toast', `${a.def.short} is waiting for you at the location`); } return; }
    t.waiting = false; t.left -= dt; t.progress = 1 - t.left / (Math.max(4, (t.dur || 6) * 1.6) * D.task);
    if (t.left <= 0) { const cb = t.done; a.task = null; cb && cb(); }
  },
};
