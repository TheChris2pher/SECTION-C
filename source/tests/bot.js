// Test bot: plays the active mission step as the local human, using only things a player can do
// (move/teleport near the objective, press USE, shoot enemies, drive). AI roles are NOT helped.
window.BOT = (() => {
  const G = window.MAHANAGAR, D = window.MAHANAGAR_DEBUG;
  const me = () => G.actors[G.localId];
  const tp = (p, off = 1.2) => { const a = me(); if (a.vehicle) { const v = a.vehicle; v.pos.set(p.x + off, G.world.height(p.x, p.z), p.z + off); v.speed = 0; } else a.place(p.x + off, p.z + off, a.yaw); };
  const use = () => { const I = D.Interact; I.update(); if (I.current) I.activate(I.current, me()); return !!I.current; };
  const kill = (e) => G.Combat.damageEnemy(e, 999, me());
  let lastStep = null, stepT = 0;
  function handlerFor(h) { if (h && h.branches) { const b = h.branches.find(b => b.role === G.localId); return b ? b.h : null; } return h; }
  function stepOf(h) { const M = G.missions; const s = M.active?.steps[M.stepIdx]; if (s && s.t === 'split') { const b = M.h.branches?.find(b => b.role === G.localId); if (!b || !b.h) return null; return { ...b.steps[b.i], role: G.localId }; } return s; }
  function tick() {
    const M = G.missions; if (!M.active) return 'idle';
    if (G.Cutscene?.cur) { G.Cutscene.skip(); return 'cut'; }
    if (D.Dialogue.cur || G.dialogueActive) { D.Dialogue.skip(); return 'dlg'; }
    const s = stepOf(M.h), h = handlerFor(M.h); const a = me();
    if (a.downT > 0) { G.Combat.revive(a); }
    a.hp = Math.max(a.hp, 80);
    if (!s || !h) return 'wait-others';
    const mk = (h.live ? h.live() : h.markers) || [];
    const key = M.active.id + M.stepIdx + s.t; if (key !== lastStep) { lastStep = key; stepT = 0; } stepT++;
    if (a.vehicle && !['drive', 'steal', 'chase', 'escort', 'escape'].includes(s.t)) G.vehicleExit(a);
    switch (s.t) {
      case 'goto': case 'drive': {
        if (s.t === 'drive' && !a.vehicle && !s.onFoot) { const v = G.vehicles.find(v => !v.mission && !v.wrecked && v.freeSeat(0) === 0); if (v) { v.pos.set(a.pos.x + 3, a.pos.y, a.pos.z); G.vehicleEnter(a, v, 0); } }
        if (G.Combat.wanted && s.clean) G.Combat.lostT = 999;
        if (s.ambush && stepT < 30) { if (stepT % 3 === 0) { const e = G.Combat.enemies.find(e => !e.dead); if (e) kill(e); } break; }
        if (mk[0]) tp(mk[0], 0.5);
        if (s.all) for (const o of Object.values(G.actors)) if (o.control !== 'ai' && o !== a) o.place(mk[0].x, mk[0].z);
        break; }
      case 'talk': if (mk[0]) { tp(mk[0], 1.2); use(); } break;
      case 'hold': if (mk[0]) { tp(mk[0], 0.4); if (stepT % 5 === 1) use(); } for (const e of G.Combat.enemies) if (!e.dead && e.pos.distanceTo(a.pos) < 60 && Math.random() < 0.2) kill(e); break;
      case 'loot': if (mk[0]) { tp({ x: mk[0].x + 0.6, z: mk[0].z + 0.6 }, 0); use(); } break;
      case 'fight': case 'kill': case 'defend': {
        const list = G.Combat.enemies.filter(e => !e.dead && e.hostile !== undefined && e.pos.distanceTo(new THREE_V(mk[0] || a.pos)) < 400);
        if (s.t === 'defend' && mk[0]) tp(mk[0], 2);
        else if (mk[0]) tp(mk[0], 6);
        if (stepT % 3 === 0) { const e = G.Combat.enemies.find(e => !e.dead && e.pos.distanceTo(a.pos) < 80); if (e) kill(e); }
        if (s.t === 'kill') { const car = G.missionVehicles.find(v => v.target === undefined && v.pos.distanceTo(a.pos) < 300 && !v.wrecked && v.ai); if (car && stepT % 6 === 0) G.Combat.damageVehicle(car, 40, a); }
        break; }
      case 'escape': { if (stepT > 20) G.Combat.lostT = 999; if (stepT > 25 && stepT % 8 === 0) { const sp = G.roadSpotNear({ x: a.pos.x + 160, z: a.pos.z + 60 }, 200); if (sp) { if (a.vehicle) { a.vehicle.pos.set(sp.x, G.world.height(sp.x, sp.z), sp.z); } else a.place(sp.x, sp.z); } } break; } // drives away down the road
      case 'steal': { const v = [...G.vehicles].reverse().find(v => v.id.startsWith('msteal') && !v.wrecked); if (!v) break; if (a.vehicle !== v) { if (a.vehicle) G.vehicleExit(a); tp(v.pos, 2); G.vehicleEnter(a, v, 0); } else if (mk[0]) { G.Combat.lostT = 999; v.pos.set(mk[0].x, G.world.height(mk[0].x, mk[0].z), mk[0].z); v.speed = 0; } if (stepT % 4 === 0) { const e = G.Combat.enemies.find(e => !e.dead && e.pos.distanceTo(a.pos) < 50); if (e) kill(e); } break; }
      case 'destroy': { if (mk[0]) tp(mk[0], 10); const v = G.missionVehicles.find(v => !v.wrecked && v.pos.distanceTo(a.pos) < 60); if (v && stepT % 3 === 0) G.Combat.damageVehicle(v, 50, a); if (stepT % 4 === 0) { const e = G.Combat.enemies.find(e => !e.dead && e.pos.distanceTo(a.pos) < 60); if (e) kill(e); } break; }
      case 'chase': { if (mk[0]) { tp(mk[0], 14); const v = G.missionVehicles.find(v => v.tag === 'target' && !v.wrecked); if (v && stepT % 3 === 0) G.Combat.damageVehicle(v, 25, a); } break; }
      case 'escort': { const v = G.missionVehicles.find(v => v.escort && !v.wrecked); if (v) { tp(v.pos, 8); v.health = Math.max(v.health, 60); } if (stepT % 2 === 0) { const e = G.Combat.enemies.find(e => !e.dead && e.pos.distanceTo(a.pos) < 120); if (e) kill(e); } for (const c of G.Combat.cars || []) if (!c.wrecked && c.pos.distanceTo(a.pos) < 150 && stepT % 5 === 0) G.Combat.damageVehicle(c, 60, a); break; }
      case 'carfight': { if (stepT % 2 === 0) { const e = G.Combat.enemies.find(e => !e.dead); if (e) { tp(e.pos, 10); kill(e); } } break; }
      case 'tail': if (mk[0]) { const ang = Math.random() * 6.28; tp({ x: mk[0].x + Math.cos(ang) * 14, z: mk[0].z + Math.sin(ang) * 14 }, 0); } break;
      case 'choice': { const b = document.querySelector('[data-c]'); b?.click(); break; }
    }
    return s.t;
  }
  function THREE_V(p) { return { x: p.x, y: 0, z: p.z, distanceTo() { return 0; } }; }
  return { tick };
})();
