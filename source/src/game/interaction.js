// One reusable interaction framework for doors, vehicles, NPCs, evidence,
// lab stations, shops, collectibles and mission objects.
import { G, local } from '../core/ctx.js';
import { Input } from '../core/input.js';

let NEXT = 1;
export const Interact = {
  list: new Map(), remote: [], current: null,
  add(o) { o.id ||= 'i' + (NEXT++); o.r ||= 2.2; this.list.set(o.id, o); return o.id; },
  remove(id) { this.list.delete(id); },
  clear(owner) { for (const [k, v] of this.list) if (v.owner === owner) this.list.delete(k); },
  // remote = mission interactables mirrored from host snapshots: {id,x,z,r,label,role}
  candidates() { return G.isHost ? [...this.list.values()] : [...[...this.list.values()].filter(o => o.local), ...this.remote]; },
  update() {
    const a = local(); if (!a || G.uiBlocking || G.dialogueActive) { this.current = null; return; }
    let best = null, bd = 1e9;
    for (const o of this.candidates()) {
      if (o.inVehicle === false && a.vehicle) continue;
      if (o.inVehicle === true && !a.vehicle) continue;
      if (a.vehicle && !o.vehicleOk) continue;
      const p = o.pos ? o.pos() : o;
      const d = Math.hypot(p.x - a.pos.x, p.z - a.pos.z);
      if (d > (typeof o.r === 'function' ? o.r(a) : o.r)) continue;
      if (o.y != null && Math.abs(o.y - a.pos.y) > 3) continue;
      if (o.can && !o.can(a)) continue;
      if (o.role && o.role !== a.id) continue;
      const score = d - (o.owner === 'mission' || o.owner === 'mstart' ? 4 : 0) + (o.id === 'veh' ? 1.5 : 0); // mission objects win over getting into a car
      if (score < bd) { bd = score; best = o; }
    }
    this.current = best;
    // E / controller X / touch USE — and a mouse click also works when a prompt is showing
    if (best && (Input.pressed('interact') || (Input.clickL() && document.pointerLockElement))) this.activate(best, a);
  },
  activate(o, a) {
    a.interacting = 0.5;
    if (G.isHost || o.local) { try { o.act(a); } catch (e) { console.error('[interact]', e); } }
    else G.net?.send({ t: 'act', id: o.id });
  },
  // host: action requested by a remote player
  remoteAct(id, actor) { const o = this.list.get(id); if (!o) return; if (o.role && o.role !== actor.id) return; if (o.can && !o.can(actor)) return; const p = o.pos ? o.pos() : o; if (Math.hypot(p.x - actor.pos.x, p.z - actor.pos.z) > (typeof o.r === 'function' ? 8 : o.r + 3)) return; o.act(actor); },
  snapshot() { const out = []; for (const o of this.list.values()) if (o.owner === 'mission' || o.shared) { const p = o.pos ? o.pos() : o; out.push({ id: o.id, x: +p.x.toFixed(1), z: +p.z.toFixed(1), y: o.y, r: typeof o.r === 'function' ? 3 : o.r, label: o.label, role: o.role || null, vehicleOk: o.vehicleOk, inVehicle: o.inVehicle }); } return out; },
};
