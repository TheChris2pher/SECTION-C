// MAHANAGAR — bootstrap, session management, network sync and main loop.
import * as THREE from 'three';
import { G, GAME_TITLE, local } from './core/ctx.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { loadAll, saveAll, newCampaign, hasCampaign } from './core/save.js';
import { Input } from './core/input.js';
import { Music } from './core/music.js';
import { Audio } from './core/audio.js';
import { clamp, lerp, angDiff, rng } from './core/util.js';
import { World, POI, LINES } from './world/world.js';
import { SkySystem } from './world/sky.js';
import { Actor, Player, Cam } from './actors/actor.js';
import { AI } from './actors/ai.js';
import { Population } from './actors/npc.js';
import { CHARACTERS, CHAR } from './actors/characters.js';
import { Vehicle, Traffic, VTYPES } from './vehicles/vehicles.js';
import { AirTraffic } from './vehicles/aircraft.js';
import { Interact } from './game/interaction.js';
import { Dialogue } from './game/dialogue.js';
import { Cutscene } from './game/cutscene.js';
import { StreetLife } from './game/streetlife.js';
import { MissionSystem, point } from './game/missions.js';
import { Route } from './game/route.js';
import { Realism } from './world/realism.js';
import { loadHumanAssets, BASES } from './actors/realhuman.js';
import { loadModels } from './world/models.js';
import { Net } from './net/net.js';
import { Combat, WEAPONS } from './game/combat.js';
import { Banter } from './game/banter.js';
import { UI } from './ui/ui.js';

window.MAHANAGAR = G;
import { MAIN, SIDE } from './game/story.js';
window.MAHANAGAR_DEBUG = { Dialogue: null, Interact: null, MAIN, SIDE }; // handy for debugging & automated tests
G.allVehicles = () => [...G.vehicles, ...(G.traffic?.cars || []), ...(G.missionVehicles || [])];
G.camShake = (k) => { Cam.shake = Math.min(0.6, k); };
G.Cam = Cam; G.POI = POI; G.RaycasterCtor = THREE.Raycaster;

// ------------------------------------------------------------------ boot
async function boot() {
  loadSettings(); loadAll();
  UI.init();
  UI.loading('Preparing renderer…', 0.05);
  await frame();
  const r = new THREE.WebGLRenderer({ antialias: G.settings.preset !== 'low', powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2) * G.settings.pixelRatio);
  r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = G.settings.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('game').appendChild(r.domElement); G.renderer = r;
  G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(G.settings.fov, innerWidth / innerHeight, 0.1, 6000);
  addEventListener('resize', () => { r.setSize(innerWidth, innerHeight); G.camera.aspect = innerWidth / innerHeight; G.camera.updateProjectionMatrix(); });
  Input.init(r.domElement);
  UI.loading('Building the city of Mahanagar…', 0.2); await frame();
  G.world = new World(1337).build(G.scene);
  UI.loading('Lighting the valley…', 0.6); await frame();
  G.sky = new SkySystem(G.scene); Route.init(G.scene); Combat.init(G.scene); G.combat = Combat; G.Dialogue = Dialogue; G.Cutscene = Cutscene; G.street = StreetLife; G.VehicleClass = Vehicle; Banter.init();
  UI.loading('Loading real-sky lighting and 3D people…', 0.7); await frame(); await Promise.all([loadHumanAssets(), loadModels()]); Realism.init(r, G.scene); G.Realism = Realism; G.sky.sun.shadow.mapSize.set(G.settings.shadowSize, G.settings.shadowSize);
  G.campaign = newCampaign(); G.campaign.time = 17 * 60 + 30; // menu backdrop at golden hour
  UI.loading('Starting traffic and people…', 0.8); await frame();
  G.traffic = new Traffic(G.settings.traffic); G.npcs = new Population(G.settings.npcs);
  G.events.on('settings', applySettings);
  setupNetHandlers();
  // served by the MAHANAGAR server (Render etc.)? then multiplayer uses that same server
  G.relayProbe = !location.protocol.startsWith('http') ? Promise.resolve() : fetch('mahanagar-info').then(r => r.ok ? r.json() : null).then(j => { if (j && j.peer) G.sameOriginPeer = true; if (j && j.relay) G.relay = true; }).catch(() => {});
  UI.loading('Ready', 1); await frame();
  UI.mainMenu();
  last = performance.now(); requestAnimationFrame(loop);
}
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

function applySettings() {
  const s = G.settings, r = G.renderer;
  r.setPixelRatio(Math.min(devicePixelRatio, 2) * s.pixelRatio);
  if (r.shadowMap.enabled !== s.shadows) { r.shadowMap.enabled = s.shadows; G.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
  if (G.sky.sun.shadow.mapSize.x !== s.shadowSize) { G.sky.sun.shadow.mapSize.set(s.shadowSize, s.shadowSize); G.sky.sun.shadow.map?.dispose(); G.sky.sun.shadow.map = null; }
  G.camera.far = s.viewDist * 4; G.camera.updateProjectionMatrix();
  Cam.mode = s.cameraMode;
}

// ------------------------------------------------------------------ sessions
// assignments: { charId: 'local' | 'remote' | 'ai' }
export function startSession({ campaign, slot, assignments, names = {} }) {
  G.campaign = campaign; G.slot = slot;
  Interact.list.clear(); Interact.remote = []; for (const a of Object.values(G.actors)) a.activity = null;
  for (const v of G.vehicles) v.remove(); G.vehicles = [];
  G.npcs.clearNamed(); Combat.reset(); G.missionVehicles = [];
  for (const c of CHARACTERS) {
    if (!G.actors[c.id]) G.actors[c.id] = new Actor(c.id, G.scene);
    const a = G.actors[c.id]; a.buildModel(G.scene);
    a.control = assignments[c.id] || 'ai'; a.vehicle = null; a.seat = -1; a.task = null; a.netT = null; a.hp = 100; a.armor = 0; a.downT = 0; a.weapon = 'fists'; a.clip = {};
    if (a.control === 'local') G.localId = c.id;
    a.setTag(names[c.id] ? `${c.short || CHAR[c.id].short} · ${names[c.id]}` : CHAR[c.id].short + (a.control === 'ai' ? ' (AI)' : ''));
  }
  // spawn: saved position, otherwise next mission start, otherwise home
  const me = local();
  let sp = campaign.pos;
  if (!sp) { const m = G.missions?.nextMain?.(); sp = point(CHAR[G.localId].home); }
  me.place(sp.x, sp.z, 0);
  CHARACTERS.forEach((c, i) => { if (c.id !== G.localId) G.actors[c.id].place(sp.x + 2 + i, sp.z + 2, 0); });
  Cam.yaw = Math.PI; Cam.init = false; Cam.mode = G.settings.cameraMode;
  if (G.isHost) spawnVehicles();
  if (G.isHost) { // a 4-seat team car parked right next to the team
    const old = G.vehicles.find(v => v.id === 'teamcar'); if (old) { old.remove(); G.vehicles.splice(G.vehicles.indexOf(old), 1); }
    const spot = roadSpotNear(me.pos); G.vehicles.push(new Vehicle('suv', spot.x, spot.z, spot.yaw, { id: 'teamcar', color: '#2b3a4a' }));
    // the whole team waits on the pavement right beside the car
    const sx = Math.cos(spot.yaw), sz = -Math.sin(spot.yaw); // car's right side (towards the kerb)
    CHARACTERS.forEach((c, i) => { const a = G.actors[c.id], f = (i - 1.5) * 1.3; a.place(spot.x + sx * 2.6 + Math.sin(spot.yaw) * f, spot.z + sz * 2.6 + Math.cos(spot.yaw) * f, spot.yaw + Math.PI / 2); });
    Cam.yaw = spot.yaw - Math.PI / 2 + 0.4;
  }
  Combat.arms(); if (G.campaign.mission >= 3) { Combat.give('pistol', 0); } local().weapon = Combat.owned().includes('pistol') ? 'pistol' : 'fists';
  G.missions = new MissionSystem(); G.missions.refreshStarts();
  setupWorldInteractables();
  G.running = true; G.inMenu = false; G.paused = false;
  if (G.net) setTimeout(() => { const msg = { t: 'outfit', char: G.localId, o: G.profile.chars?.[G.localId]?.outfit || 0 }; if (G.isHost) G.net?.broadcast(msg); else G.net?.send(msg); }, 2500);
  G.profile.lastChar = G.localId;
  Audio.init(); Audio.resume();
  UI.startGame();
  if (G.isHost) saveAll();
}

function spawnVehicles() {
  // each protagonist's own vehicle, parked at their home
  G.vehicles.push(new Vehicle('plane', 3770, 200, Math.PI / 2, { id: 'airport_plane', color: '#1d4f8a' }));
  G.vehicles.push(new Vehicle('speedboat', -2612, 226, -Math.PI / 2, { id: 'boat_1', color: '#c82a2a' }), new Vehicle('speedboat', -2612, 276, -Math.PI / 2, { id: 'boat_2', color: '#1d4f8a' })); // anyone can fly it from the airport runway
  for (const c of CHARACTERS) { const h = POI[c.home], sp = roadSpotNear(h.entrance); G.vehicles.push(new Vehicle(c.vehicle.type, sp.x, sp.z, sp.yaw, { id: 'sig_' + c.id, owner: c.id, color: c.vehicle.color })); }
  // bought vehicles at the local player's home
  const homeP = POI[CHAR[G.localId].home];
  G.garage().slice(0, 2).forEach((g, i) => { const sp = roadSpotNear(homeP.entrance); G.vehicles.push(new Vehicle(g.type, sp.x, sp.z, sp.yaw, { id: 'own_' + G.localId + '_' + i, owner: G.localId, color: g.color || undefined })); });
  // free parked vehicles — anyone can drive these
  const kinds = ['sedan', 'classic', 'scooter', 'sedan', 'suv', 'van', 'naked', 'sedan', 'bike', 'truck', 'sportbike', 'adventure'];
  const colors = ['#c8c8c8', '#2a2a2a', '#e8e8e8', '#8a1a1a', '#1a3a6a', '#d8b02a', '#3a5a3a', '#6a6a7a', '#e86a2a', '#f0f0f0'];
  G.world.parking.forEach((p, i) => { const t = p.poi === 'police' ? 'police' : kinds[i % kinds.length]; G.vehicles.push(new Vehicle(t, p.x, p.z, p.yaw, { id: 'park_' + i, color: colors[i % colors.length] })); });
  // roadside parking in the town (deterministic positions)
  const r = rng(555), L = LINES.filter(v => Math.abs(v) <= 650); let n = 0, tries = 0;
  while (n < 30 && tries++ < 400) {
    const v = r.pick(L), p = -640 + r() * 1280, vertical = r() < 0.5, side = r() < 0.5 ? -1 : 1;
    if (L.some(l => Math.abs(l - p) < 14)) continue;
    const off = side * (6 - 1.3); const x = vertical ? v + off : p, z = vertical ? p : v + off;
    if (G.vehicles.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 7)) continue;
    const yaw = vertical ? (side < 0 ? Math.PI : 0) : (side < 0 ? Math.PI / 2 : -Math.PI / 2);
    G.vehicles.push(new Vehicle(kinds[n % kinds.length], x, z, yaw, { id: 'road_' + n, color: colors[(n * 3) % colors.length] })); n++;
  }
}
// team van appears near the players when a mission starts (host)
G.spawnTeamVan = () => {
  const me = local(); if (!me || me.vehicle) return;
  const old = G.vehicles.find(v => v.id === 'teamvan');
  if (G.vehicles.some(v => v.def.seats >= 4 && !v.mission && v.pos.distanceTo(me.pos) < 60)) return; // a 4-seater is already close
  if (old) { if (old.seats.some(Boolean)) return; old.remove(); G.vehicles.splice(G.vehicles.indexOf(old), 1); }
  const spot = roadSpotNear(me.pos);
  G.vehicles.push(new Vehicle('van', spot.x, spot.z, spot.yaw, { id: 'teamvan', color: '#2b2f36' }));
  G.events.emit('toast', 'Team van is parked next to you');
};
// nearest free parking spot on a road edge, facing along the road
function roadSpotNear(p, maxD = 400) {
  const N = G.world.nodes; let best = null, bd = 1e9;
  for (const [ia, ib] of G.world.edges) {
    const A = N[ia], B = N[ib]; if (A.mountain || B.mountain) continue;
    const dx = B.x - A.x, dz = B.z - A.z, L2 = dx * dx + dz * dz || 1, len = Math.sqrt(L2);
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux, half = (Math.abs(A.x) === 780 && Math.abs(B.x) === 780) || (Math.abs(A.z) === 780 && Math.abs(B.z) === 780) ? 8 : 6;
    let t = ((p.x - A.x) * dx + (p.z - A.z) * dz) / L2; t = Math.max(0.12, Math.min(0.88, t));
    for (const side of [1, -1]) for (const shift of [0, 8, -8, 16, -16, 24, -24]) {
      const tt = Math.max(0.1, Math.min(0.9, t + shift / len)), off = side * (half - 1.4);
      const x = A.x + dx * tt + nx * off, z = A.z + dz * tt + nz * off, d = Math.hypot(x - p.x, z - p.z);
      if (d > maxD || d >= bd) continue;
      const hits = (cx, cz) => { for (const c of G.world.query(cx, cz, 3)) { const qx = Math.max(c.x0, Math.min(cx, c.x1)), qz = Math.max(c.z0, Math.min(cz, c.z1)); if (Math.hypot(cx - qx, cz - qz) < 1.3) return true; } return false; };
      if (hits(x, z) || hits(x + ux * 2.4, z + uz * 2.4) || hits(x - ux * 2.4, z - uz * 2.4) || G.allVehicles().some(v => Math.hypot(v.pos.x - x, v.pos.z - z) < 6)) continue;
      bd = d; best = { x, z, yaw: Math.atan2(ux, uz) + (side < 0 ? Math.PI : 0) };
    }
  }
  return best || { ...freeSpotNear(p, 6), yaw: 0 };
}
G.roadSpotNear = roadSpotNear;
G.resetVehicle = (a = local()) => { const v = a?.vehicle; if (!v) return G.events.emit('toast', 'Get in a vehicle first'); const sp = roadSpotNear(v.pos, 600); v.pos.set(sp.x, G.world.height(sp.x, sp.z), sp.z); v.yaw = sp.yaw; v.speed = 0; G.events.emit('toast', 'Vehicle moved back onto the road'); };
function freeSpotNear(p, start = 6) { for (let t = 0; t < 40; t++) { const ang = t * 0.7, rr = start + t * 0.5, x = p.x + Math.cos(ang) * rr, z = p.z + Math.sin(ang) * rr; if (!G.world.query(x, z, 3).size && !G.vehicles.some(v => v.pos.distanceTo(new THREE.Vector3(x, v.pos.y, z)) < 5)) return { x, z }; } return { x: p.x + 5, z: p.z + 5 }; }
G.events.on('missionStart', () => { if (G.isHost && G.running) G.spawnTeamVan(); });
G.events.on('respawned', (a) => { if (G.isHost && G.missions?.active && a.control !== 'ai') G.missions.failNow(`${a.def.short} was taken to hospital.`); });

G.vehicleEnter = (a, v, seat) => {
  if (a.vehicle || v.wrecked || a.downT > 0) return; if (seat == null) seat = v.freeSeat(0); if (seat < 0 || v.seats[seat] != null) return;
  v.seats[seat] = a.id; a.vehicle = v; a.seat = seat; a.speed = 0;
  if (a.control === 'local' && !G._radioHint && Music.available) { G._radioHint = true; G.events.emit('toast', `📻 ${Music.station().name} — press ${G.settings.binds.radio === 'KeyN' ? 'N' : 'the radio key'} (D-pad ←) to change station`); }
  if (seat === 0 && a.control === 'local') { Audio.setEngine(true, 0); if (G.canKeep?.(v) && !v._keepHint) { v._keepHint = true; G.events.emit('toast', `Like this ${VTYPES[v.type].name}? Press K (D-pad →) to keep it in your garage`); } }
};
G.vehicleExit = (a) => {
  const v = a.vehicle; if (!v) return;
  v.seats[a.seat] = null; const side = (a.seat % 2 === 0 ? -1 : 1) * (v.def.wid / 2 + 0.8);
  const x = v.pos.x + Math.cos(v.yaw) * side, z = v.pos.z - Math.sin(v.yaw) * side;
  a.vehicle = null; a.seat = -1; a.place(x, z, v.yaw);
  if (a.control === 'local') Audio.setEngine(false);
  if (seatEmpty(v) && Math.abs(v.speed) < 2) v.speed = 0;
};
const seatEmpty = (v) => v.seats.every(s => s == null);
G.events.on('enterNearestVehicle', (a) => { const v = nearestVehicle(a); if (!v || v.pos.distanceTo(a.pos) > v.def.len / 2 + 2.5 || v.freeSeat(0) < 0) return; if (G.isHost) G.vehicleEnter(a, v, v.freeSeat(0)); else G.net.send({ t: 'enterVeh', id: v.id }); });
// Krish's playful slap (comedy, nobody gets hurt). Only Krish can do it; the host decides.
const SLAP_LINES = { aalok: ['Oi! Krish! Hands to yourself!', 'Do that again and you walk home.', 'Haha… ow. Okay, I deserved that.'], kushal: ['Aaiya! My glasses!', 'Scientifically, that was unnecessary.', 'Krish dai! Ke gareko?!'], niraj: ['Oi dai! Hahaha, feri?', 'Ow! Okay okay, momo is on me.', 'Revenge will be served cold, dai.'] };
G.doSlap = (fromId) => {
  const a = G.actors[fromId]; if (!a || a.id !== 'krish' || a.vehicle || a.slapT > 0) return;
  let tgt = null, bd = 2.0; for (const o of Object.values(G.actors)) { if (o === a || o.vehicle) continue; const d = o.pos.distanceTo(a.pos); if (d < bd) { bd = d; tgt = o; } }
  a.slapT = 0.45; if (tgt) { a.yaw = Math.atan2(tgt.pos.x - a.pos.x, tgt.pos.z - a.pos.z); }
  G.net?.broadcast({ t: 'slapfx', from: a.id, to: tgt?.id || null });
  G.slapFx(a.id, tgt?.id);
};
G.slapFx = (from, to) => { const a = G.actors[from]; if (a) a.slapT = 0.45; if (!to) return; setTimeout(() => { const t = G.actors[to]; if (!t) return; t.hitT = 0.5; Audio.slap?.(); const L = SLAP_LINES[to]; if (L) G.events.emit('bark', to, L[Math.floor(Math.random() * L.length)]); }, 220); };
G.events.on('slap', (id) => { if (G.isHost) G.doSlap(id); else G.net?.send({ t: 'slap' }); });
G.events.on('exitVehicle', (a) => { if (G.isHost) G.vehicleExit(a); else G.net.send({ t: 'exitVeh' }); });

// activities: drinking tea, sitting on a bench (AI teammates join in)
G.startActivity = (a, act) => { if (a.vehicle) return; a.activity = { ...act }; a.speed = 0; a.pos.set(act.x, act.y ?? G.world.height(act.x, act.z), act.z); a.yaw = act.yaw; };
G.endActivity = (a) => { const t = a.activity; if (!t) return; a.activity = null; a.place(t.x + Math.sin(t.yaw) * -0.9, t.z + Math.cos(t.yaw) * -0.9, t.yaw); };
function freeSeats(list, near, r = 18) { return list.filter(s => Math.hypot(s.x - near.x, s.z - near.z) < r && !Object.values(G.actors).some(a => a.activity && a.activity.x === s.x && a.activity.z === s.z) && !G.npcs.ambient.some(n => n.home.x === s.x && n.home.z === s.z && n.activity)); }
G.freeSeats = freeSeats;
G.poiSeats = () => Object.values(POI).flatMap(p => p.seats || []);
// ---- garage: cars you bought or stole and kept. Call any of them to you from anywhere (K / D-pad right).
G.garage = () => { const P = G.profile; P.vehicles = (P.vehicles || []).map(x => typeof x === 'string' ? { type: x } : x).filter(x => VTYPES[x.type]); return P.vehicles; };
G.canKeep = (v) => !!v && !v.mission && !v.target && !v.escort && !v.tailCar && !v.wrecked && !String(v.id).startsWith('sig_') && !String(v.id).startsWith('own_') && v.type !== 'police' && VTYPES[v.type];
G.keepVehicle = (v) => {
  const list = G.garage(); if (!G.canKeep(v)) return G.events.emit('toast', "This one can't go in your garage");
  if (list.length >= 12) return G.events.emit('toast', 'Garage full (12) — sell one from the garage menu first');
  list.push({ type: v.type, color: v.color || null }); if (G.isHost) { v.owner = G.localId; v.id = 'own_' + G.localId + '_' + (list.length - 1); }
  saveAll(); Audio.success(); G.events.emit('toast', `${VTYPES[v.type].name} saved to your garage — call it any time with K`);
};
G.spawnOwnedVehicle = (type, forId = G.localId, sig = false, color = null, slot = null) => {
  if (!G.isHost) return G.net.send({ t: 'callVeh', type, sig, c: color, slot });
  const a = G.actors[forId], id = sig ? 'sig_' + forId : 'own_' + forId + '_' + (slot ?? type); if (!sig && !color && slot == null) color = undefined;
  if (sig) { type = CHAR[forId].vehicle.type; color = CHAR[forId].vehicle.color; }
  const old = G.vehicles.find(v => v.id === id);
  if (old) { if (old.seats.some(s => s)) return G.events.emit('toast', 'Someone is using it right now'); old.remove(); G.vehicles.splice(G.vehicles.indexOf(old), 1); }
  const sp = roadSpotNear(a.pos);
  G.vehicles.push(new Vehicle(type, sp.x, sp.z, sp.yaw, { id, owner: forId, color: color || undefined }));
  G.events.emit('toast', `${sig ? CHAR[forId].vehicle.name : VTYPES[type].name} delivered nearby`);
};

function setupWorldInteractables() {
  Interact.clear('world');
  // vehicles (host-authoritative)
  Interact.add({ id: 'veh', owner: 'world', shared: false, x: 0, z: 0, r: 99999,
    pos: () => { const a = local(); return nearestVehicle(a)?.pos || { x: 1e9, z: 1e9 }; },
    can: (a) => { const v = nearestVehicle(a); return v && v.pos.distanceTo(a.pos) < v.def.len / 2 + 2 && v.freeSeat(0) >= 0; },
    get label() { const v = nearestVehicle(local()); return v ? `${v.driver ? 'Ride in' : 'Drive'} ${v.def.name}` : 'Enter vehicle'; },
    local: true, inVehicle: false,
    act: (a) => { const v = nearestVehicle(a); if (!v) return; if (G.isHost) G.vehicleEnter(a, v, v.freeSeat(0)); else G.net.send({ t: 'enterVeh', id: v.id }); } });
  Interact.add({ owner: 'world', x: POI.lab.entrance.x, z: POI.lab.entrance.z, r: 3.5, label: 'Gun shop: buy weapons, ammo & armour', local: true, act: () => UI.open('gunshop') });
  // food: eat to heal (and a small boost); every place has its own menu
  for (const [k, food, price, hp] of [['teashop', 'Chiya + sel roti', 40, 25], ['cafe', 'Momo plate', 120, 50], ['dhaba', 'Dal bhat tarkari', 180, 100], ['bazaar', 'Chatpate + lassi', 80, 35], ['market', 'Samosa + jeri', 60, 30], ['bar', 'Sekuwa + tongba', 220, 70]]) {
    const e = POI[k]?.entrance || POI[k]; if (!e) continue;
    Interact.add({ owner: 'world', x: e.x - 2.5, z: e.z, r: 3, label: `Eat ${food} (Rs ${price}, +${hp} HP)`, local: true, act: (a) => { const me = local(); if (G.profile.money < price) return G.events.emit('toast', 'Not enough money'); G.profile.money -= price; Combat.ensure(me); me.hp = Math.min(100, (me.hp ?? 100) + hp); me.gesture = 'drink'; me.gestureT = 2.5; Audio.success(); G.events.emit('toast', `Ate ${food}. +${hp} HP`); } }); }
  for (const [k, shop, label] of [['market', 'nepali', 'Dhaka & Daura Bhandar: Nepali clothes'], ['mall', 'retro', 'Old City Tailors: American & British retro']]) {
    const e = POI[k].entrance || POI[k]; Interact.add({ owner: 'world', x: e.x + 2.5, z: e.z, r: 3.2, label, local: true, act: () => UI.open('tailor_' + shop) }); }
  Interact.add({ owner: 'world', x: POI.hospital.entrance.x, z: POI.hospital.entrance.z, r: 3, label: 'Hospital: heal (Rs 100)', local: true, act: (a) => { if (G.profile.money < 100) return UI.toast('Not enough money'); G.profile.money -= 100; a.hp = 100; if (!G.isHost) G.net?.send({ t: 'buyMed' }); UI.toast('Healed'); } });
  // stations inside POIs
  for (const p of Object.values(POI)) for (const s of p.stations || []) {
    const fn = STATION[s.id]; if (!fn) continue;
    Interact.add({ owner: 'world', x: s.x, z: s.z, y: p.y || undefined, r: 2, label: s.label, local: true, act: (a) => fn(a, p) });
  }
  // collectibles & photo spots (per-player profile)
  for (const c of G.world.collectibles) {
    if (G.profile.collectibles.includes(c.id)) continue;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2, emissive: 0x332200 }));
    m.rotation.x = Math.PI / 2; m.position.set(c.x, G.world.height(c.x, c.z) + 0.8, c.z); G.scene.add(m); c.mesh = m;
    Interact.add({ id: 'col_' + c.id, owner: 'world', x: c.x, z: c.z, r: 1.8, label: 'Pick up old coin', local: true, act: () => { G.profile.collectibles.push(c.id); G.scene.remove(m); Interact.remove('col_' + c.id); G.profile.money += 50; Audio.success(); G.events.emit('toast', `Old Mahanagar coin ${G.profile.collectibles.length}/20 (+Rs 50)`); } });
  }
  // talk to townspeople & sit on benches (dynamic targets)
  Interact.add({ id: 'npctalk', owner: 'world', x: 0, z: 0, r: 99999, local: true, inVehicle: false,
    pos: () => { const p = G.npcs.nearestTalkable(local().pos); return p ? p.pos : { x: 1e9, z: 1e9 }; },
    can: (a) => !!G.npcs.nearestTalkable(a.pos) && !a.activity, label: 'Talk to passer-by', act: (a) => { const p = G.npcs.nearestTalkable(a.pos); if (p) G.npcs.talk(p); } });
  Interact.add({ id: 'bench', owner: 'world', x: 0, z: 0, r: 99999, local: true, inVehicle: false,
    pos: () => { const b = freeSeats(G.world.benches, local().pos, 2.2)[0]; return b || { x: 1e9, z: 1e9 }; },
    can: (a) => !a.activity && freeSeats(G.world.benches, a.pos, 2.2).length > 0, label: 'Sit on the bench', act: (a) => { const b = freeSeats(G.world.benches, a.pos, 2.2)[0]; if (b) G.startActivity(a, { type: 'sitbench', ...b }); } });
  G.world.photoSpots.forEach((s, i) => {
    if (G.profile.photos.includes(s.name)) return;
    Interact.add({ id: 'photo_' + i, owner: 'world', x: s.x, z: s.z, r: 4, label: `Photograph: ${s.name}`, local: true, act: (a) => { a.photo = true; setTimeout(() => a.photo = false, 900); G.events.emit('flash'); G.profile.photos.push(s.name); G.profile.money += 100; Interact.remove('photo_' + i); G.events.emit('toast', `Photo saved: ${s.name} (+Rs 100) — ${G.profile.photos.length}/${G.world.photoSpots.length}`); } });
  });
}
function nearestVehicle(a) { if (!a) return null; let b = null, bd = 1e9; for (const v of G.vehicles) { if (v.mission) continue; const d = v.pos.distanceTo(a.pos); if (d < bd) { bd = d; b = v; } } return bd < 8 ? b : null; }

const STATION = {
  bed: (a) => { if (!G.isHost) return G.events.emit('toast', 'Only the host can skip time.'); if (G.missions.active) return G.events.emit('toast', 'Finish your mission first.'); G.events.emit('fade', 1.6); setTimeout(() => { const t = G.sky.time; G.sky.setTime(t < 7 * 60 || t > 19 * 60 ? 7 * 60 : 20 * 60); saveAll('rested'); }, 800); },
  wardrobe: (a) => UI.open('wardrobe'),
  laptop: () => UI.open('journal'),
  empire: () => UI.open('empire'),
  files: () => G.events.emit('toast', 'Police records… the Chaar Bhai file is getting thick. Better not hang around.'),
  counter: (a, p) => {
    if (G.profile.money < 30) return G.events.emit('toast', 'Not enough money');
    const seats = freeSeats(p.seats || [], a.pos, 30);
    if (!seats.length) return G.events.emit('toast', 'No free seat right now');
    G.profile.money -= 30; Audio.success(); G.events.emit('toast', 'Chiya ordered (-Rs 30). Move to stand up.');
    seats.sort((x, y) => Math.hypot(x.x - a.pos.x, x.z - a.pos.z) - Math.hypot(y.x - a.pos.x, y.z - a.pos.z));
    G.startActivity(a, { type: 'drink', ...seats[0] });
  },
  bar: () => G.events.emit('toast', 'Rojina: "Something soft? You look like you are working."'),
  reception: () => G.events.emit('toast', 'Reception: "Namaste! How can we help?"'),
  dealer: () => UI.open('dealer'),
  office: () => G.events.emit('toast', 'Dusty papers. Nothing useful right now.'),
  bench: () => { const v = nearestAnyVehicle(); if (v) { v.health = 100; G.events.emit('toast', 'Vehicle repaired.'); } else G.events.emit('toast', 'Bring a vehicle here to repair it.'); },
  archive: () => UI.open('journal'),
};
function nearestAnyVehicle() { const a = local(); let b = null, bd = 25; for (const v of G.vehicles) { const d = v.pos.distanceTo(a.pos); if (d < bd) { bd = d; b = v; } } return b; }

export function endSession(reason) {
  if (G.isHost && G.running && G.slot !== 'joined') { G.campaign.pos = { x: local().pos.x, z: local().pos.z }; saveAll(); }
  if (G.slot === 'joined') saveAll();
  G.slot = null; // menus never write the last game's slot again
  G.net?.close(); G.net = null; G.isHost = true;
  G.missions?.abandon?.(); G.running = false; G.inMenu = true;
  Interact.list.clear();
  for (const c of G.world.collectibles) if (c.mesh) { G.scene.remove(c.mesh); c.mesh = null; }
  UI.mainMenu(); if (reason) UI.toast(reason);
}

// ------------------------------------------------------------------ networking glue
function setupNetHandlers() {
  G.makeNet = () => {
    const n = new Net(); G.net = n;
    // host-side handlers (messages from clients)
    n.on('state', (d, p) => {
      const a = G.actors[p.char]; if (!a || a.control !== 'remote') return;
      const maxJump = (a.vehicle ? 80 : 14) * 0.25 + 4; const dist = Math.hypot(d.x - a.pos.x, d.z - a.pos.z);
      if (a.netT && dist > maxJump && !d.tp) { n.sendTo(p.char, { t: 'correct', x: a.pos.x, z: a.pos.z }); return; }
      a.netT = d; if (d.ak != null) a.aimK = d.ak;
      if (d.v && a.vehicle && a.seat === 0 && a.vehicle.id === d.v.id) { const v = a.vehicle; v.netT = d.v; }
    });
    n.on('act', (d, p) => { const a = G.actors[p.char]; if (a) Interact.remoteAct(d.id, a); });
    n.on('reqStart', (d, p) => { const M = G.missions; if (M.active) return; const m = M.available().find(x => x.id === d.id); if (m) { M.start(m.id); UI.toast(`${p.name || 'A friend'} started: ${m.title}`); } });
    n.on('exitVeh', (d, p) => { const a = G.actors[p.char]; if (a) G.vehicleExit(a); });
    n.on('enterVeh', (d, p) => { const a = G.actors[p.char], v = G.vehicles.find(x => x.id === d.id); if (a && v && v.pos.distanceTo(a.pos) < v.def.len / 2 + 4) G.vehicleEnter(a, v, v.freeSeat(0)); });
    n.on('dlgNext', () => Dialogue.advance());
    n.on('shoot', (d, p) => { const a = G.actors[p.char]; if (a) Combat.remoteShot(a, d); });
    n.on('melee', (d, p) => { const a = G.actors[p.char]; if (a) { a.slapT = 0.4; Combat.meleeHost(a); } });
    n.on('weapon', (d, p) => { const a = G.actors[p.char]; if (a && WEAPONS[d.w]) a.weapon = d.w; });
    n.on('buyArmor', (d, p) => { const a = G.actors[p.char]; if (a) a.armor = 100; });
    n.on('buyMed', (d, p) => { const a = G.actors[p.char]; if (a) a.hp = 100; });
    n.on('slap', (d, p) => G.doSlap(p.char));
    n.on('slapfx', (d) => G.slapFx(d.from, d.to));
    n.on('dlgSkip', () => Cutscene.cur ? Cutscene.skip() : Dialogue.skip());
    n.on('uiResult', (d, p) => G.missions.remoteUIResult(p.char, d.ok, d.idx));
    n.on('callVeh', (d, p) => { if (d.sig || VTYPES[d.type]) G.spawnOwnedVehicle(d.type, p.char, !!d.sig, d.c, d.slot); });
    n.on('lateJoin', () => {});
    n.handlers.lateJoin = (p) => { const a = G.actors[p.char]; a.control = 'remote'; a.setTag(`${a.def.short} · ${p.name}`); n.sendTo(p.char, { t: 'start', campaign: G.campaign, lobby: n.lobby, you: p.char }); };
    n.handlers.playerBack = (p) => { const a = G.actors[p.char]; if (a) { a.control = 'remote'; a.task = null; a.setTag(`${a.def.short} · ${p.name}`); } };
    n.handlers.playerLeft = (p) => { const a = G.actors[p.char]; if (a) { a.control = 'ai'; a.netT = null; a.setTag(a.def.short + ' (AI)'); } };
    // client-side handlers (messages from host)
    n.on('snap', (d) => applySnapshot(d));
    n.on('correct', (d) => { const a = local(); if (!a) return; const go = () => { a.place(d.x, d.z, a.yaw); a.tp = true; }; if (d.respawn != null || d.busted != null) { G.events.emit('fade', 1.4); setTimeout(go, 600); const loss = d.respawn ?? d.busted; G.profile.money = Math.max(0, G.profile.money - loss); UI.toast(d.busted != null ? `BUSTED! Fine paid: Rs ${loss}` : `You woke up at the hospital (-Rs ${loss})`); } else go(); });
    n.on('shotfx', (d) => Combat.shotFx(d));
    n.on('hitmark', (d) => G.events.emit('hitmark', d.k));
    n.on('boom', (d) => Combat.boomFx(d));
    n.on('give', (d) => Combat.giveRemote(d.p));
    n.on('giveW', (d) => Combat.give(d.w, d.n));
    // outfits: everyone sees what everyone wears (host relays a client's choice to the others)
    n.on('outfit', (d, p) => { const id = G.isHost ? p?.char : d.char; const a = G.actors[id]; if (!a || id === G.localId) return;
      if (a.outfitIdx !== d.o) { a.outfitIdx = d.o; a.buildModel(G.scene); }
      if (G.isHost) { G.net.broadcast({ t: 'outfit', char: id, o: d.o }); // and tell everyone what the rest of us wear (covers a fresh joiner)
        G.net.broadcast({ t: 'outfit', char: G.localId, o: G.profile.chars[G.localId]?.outfit || 0 });
        for (const b of Object.values(G.actors)) if (b.control === 'remote' && b.outfitIdx != null && b.id !== id) G.net.broadcast({ t: 'outfit', char: b.id, o: b.outfitIdx }); } });
    n.on('cash', (d) => { G.profile.money += d.n; UI.toast(`+Rs ${d.n}`); });
    n.on('bark', (d) => G.events.emit('bark', d.who, d.text));
    n.on('enemySay', (d) => G.events.emit('enemySay', d.name, d.text));
    n.on('dlg', (d) => { if (d.line) Dialogue.show(d.line); else { G.dialogueActive = false; Cam.cine = null; G.events.emit('dialogue', null); } });
    n.on('toast', (d) => UI.toast(d.text));
    n.on('mtitle', (d) => { if (!G.isHost) G.events.emit('missionTitle', d); });
    n.on('mstart', (d) => { const m = (G.missions && [...(G.missions.available?.() || [])].find(x => x.id === d.id)); G.events.emit('missionStart', m || { title: 'Mission', ch: '' }); });
    n.on('mdone', (d) => { if (d.unlock) for (const w of [].concat(d.unlock)) Combat.give(w); Object.assign(G.campaign, d.campaign); G.events.emit('missionComplete', { title: 'Mission complete', id: d.id }, { xp: d.xp, money: d.money }); saveAll(); });
    n.on('reward', (d) => { G.missions.applyReward(d.r); saveAll(); });
    n.on('openUI', (d) => G.events.emit('openUI', d.kind, d.s, (ok, idx) => n.send({ t: 'uiResult', ok, idx })));
    n.on('mabandon', () => UI.toast('Mission abandoned by host'));
    n.on('mjump', (d) => { Object.assign(G.campaign, d.campaign); const me = local(); if (me) { if (me.vehicle) G.vehicleExit(me, true); const f = G.world.freeSpot(d.x + 2 + Math.random() * 3, d.z + 2 + Math.random() * 3); me.place(f.x, f.z); } UI.toast('Host moved the crew to: ' + d.title); saveAll(); });
    n.onEnd = (reason) => endSession(reason || 'Disconnected');
    return n;
  };
}

// host -> clients snapshot (~12 Hz)
function makeSnapshot() {
  const r = (v) => Math.round(v * 100) / 100;
  return {
    t: 'snap',
    a: Object.values(G.actors).map(a => ({ id: a.id, x: r(a.pos.x), y: r(a.pos.y), z: r(a.pos.z), yaw: r(a.yaw), st: a.state, sp: r(a.speed), v: a.vehicle?.id || null, s: a.seat, c: a.control === 'ai' ? 'ai' : 'h', tk: !!a.talking })),
    v: [...G.vehicles, ...(G.missionVehicles || [])].map(v => ({ id: v.id, ty: v.type, c: v.color, x: r(v.pos.x), y: r(v.pos.y), z: r(v.pos.z), yaw: r(v.yaw), sp: r(v.speed), st: r(v.steer), hp: Math.round(v.health), m: !!v.mission })),
    n: [...G.npcs.named.values()].map(n => ({ id: n.id, nm: n.name, x: r(n.pos.x), z: r(n.pos.z), yaw: r(n.yaw), st: n.state, sp: r(n.speed) })),
    time: Math.round(G.campaign.time * 10) / 10, day: G.campaign.day, w: G.sky.weather,
    m: G.missions.view(), i: Interact.snapshot(), mission: G.campaign.mission, flags: G.campaign.flags, cb: Combat.snapshot(), turf: G.campaign.turf || [],
  };
}
function applySnapshot(d) {
  G.campaign.time = d.time; G.campaign.day = d.day; G.campaign.mission = d.mission; G.campaign.flags = d.flags;
  if (G.sky.weather !== d.w) G.sky.setWeather(d.w, true);
  G.remoteMission = d.m; Interact.remote = d.i.map(o => ({ ...o, act: null })); Combat.applySnapshot(d.cb); G.campaign.turf = d.turf;
  for (const s of d.a) {
    const a = G.actors[s.id]; if (!a) continue;
    if (s.id === G.localId) { // host decides seats
      const v = s.v ? G.vehicles.find(x => x.id === s.v) : null;
      if (v && a.vehicle !== v) { a.vehicle = v; a.seat = s.s; v.seats[s.s] = a.id; }
      if (!v && a.vehicle) { const ov = a.vehicle; ov.seats[a.seat] = null; a.vehicle = null; a.seat = -1; a.place(ov.pos.x + 2, ov.pos.z, ov.yaw); Audio.setEngine(false); }
      continue;
    }
    a.netT = s; a.control = 'remote';
    a.talking = s.tk;
    const v = s.v ? G.vehicles.find(x => x.id === s.v) : null;
    if (v !== a.vehicle) { if (a.vehicle) a.vehicle.seats[a.seat] = null; a.vehicle = v; a.seat = v ? s.s : -1; if (v) v.seats[s.s] = a.id; }
  }
  const seen = new Set();
  for (const s of d.v) {
    seen.add(s.id); let v = G.vehicles.find(x => x.id === s.id);
    if (!v) { v = new Vehicle(s.ty, s.x, s.z, s.yaw, { id: s.id, color: s.c }); v.mission = s.m; G.vehicles.push(v); }
    if (v.driver !== G.localId) v.netT = s; v.health = s.hp;
  }
  for (let i = G.vehicles.length - 1; i >= 0; i--) if (!seen.has(G.vehicles[i].id)) { G.vehicles[i].remove(); G.vehicles.splice(i, 1); }
  const nseen = new Set();
  for (const s of d.n) { nseen.add(s.id); const n = G.npcs.addNamed(s.id, s.nm, s.x, s.z, null, s.yaw); n.netT = s; }
  for (const id of [...G.npcs.named.keys()]) if (!nseen.has(id)) G.npcs.removeNamed(id);
}

// ------------------------------------------------------------------ main loop
let last = 0, acc = 0, snapT = 0, stateT = 0, saveT = 0, minuteT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const minFrame = 1000 / (G.settings.fpsLimit || 60) - 1;
  if (now - last < minFrame) return;
  const dt = Math.min(0.05, (now - last) / 1000) * (G.timeScale || 1); last = now; G.dt = dt; G.t += dt; // timeScale is a test hook
  Input.pollPad();
  try { update(dt); } catch (e) { console.error('[loop]', e); }
  if (!window.MAHANAGAR_NORENDER || (G.frameN = (G.frameN || 0) + 1) % 30 === 0) Realism.render(); // tests can skip drawing to run the simulation fast
  Input.endFrame();
}

function update(dt) {
  UI.update(dt);
  if (G.inMenu) { // slow cinematic orbit over Old Town for the menus
    G.net?.tick(G.dt / (G.timeScale || 1));
    const t = G.t * 0.03; G.camera.position.set(330 + Math.cos(t) * 140, 70, -380 + Math.sin(t) * 140); G.camera.lookAt(350, 5, -380);
    G.sky.update(dt, new THREE.Vector3(350, 0, -380)); G.traffic.update(dt, new THREE.Vector3(350, 0, -380)); G.npcs.update(dt, new THREE.Vector3(350, 0, -380));
    return;
  }
  if (!G.running) return;
  const sim = !(G.paused && !G.net);
  const me = local();
  if (sim) {
    // local player
    const inCut = Cutscene.cur;
    if (!G.allAI && !inCut) Player.update(dt, me);
    for (const a of Object.values(G.actors)) {
      if (inCut && inCut.cast.includes(a)) continue; // the director moves the cast
      if (a === me && !G.allAI) { if (inCut) a.move(dt, 0, 0); continue; } // G.allAI: AI plays every character (trailer hook)
      if (a.control === 'ai' && G.isHost) AI.update(dt, a);
      else if (a.control === 'remote' && a.netT) interpActor(a, dt);
    }
    // vehicles
    for (const v of G.vehicles) {
      if (v.driver === G.localId || (G.isHost && (!v.driver || G.actors[v.driver]?.control === 'ai'))) v.physics(dt);
      else if (v.netT) { const s = v.netT, k = Math.min(1, dt * 10); v.pos.x = lerp(v.pos.x, s.x, k); v.pos.y = lerp(v.pos.y, s.y, k); v.pos.z = lerp(v.pos.z, s.z, k); v.yaw += angDiff(v.yaw, s.yaw) * k; v.speed = s.sp; v.steer = s.st; }
      v.sync(); v.setLights(G.sky.dayFactor() < 0.5); v.model.g.visible = v.pos.distanceTo(me.pos) < G.settings.viewDist * 0.7;
    }
    for (const v of G.missionVehicles || []) { if (G.isHost) v.physics(dt); v.sync(); }
    if (G.isHost) { Cutscene.update(dt); Dialogue.update(dt); G.missions.update(dt); StreetLife.update(dt); }
    if (!G.isHost) for (const n of G.npcs.named.values()) if (n.netT) { const k = Math.min(1, dt * 8); n.pos.x = lerp(n.pos.x, n.netT.x, k); n.pos.z = lerp(n.pos.z, n.netT.z, k); n.pos.y = G.world.height(n.pos.x, n.pos.z); n.yaw = n.netT.yaw; n.state = n.netT.st; n.speed = n.netT.sp; }
    G.world.outer?.update(Object.values(G.actors).map(a => a.pos));
    G.traffic.update(dt, me.pos); G.npcs.update(dt, me.pos); AirTraffic.update(dt, me.pos);
    { const pl = G.vehicles.find(v => v.id === 'airport_plane'); if (pl && pl.wrecked && !pl.driver && pl.pos.distanceTo(me.pos) > 300) { pl.wrecked = false; pl.health = 100; pl.pos.set(3770, G.world.height(3770, 200), 200); pl.yaw = Math.PI / 2; pl.speed = 0; pl.thrK = 0; pl.roll = 0; pl.flightPitch = 0; } }
    G.world.updateDoors(dt, [...Object.values(G.actors).map(a => a.pos), ...[...G.npcs.named.values()].map(n => n.pos)]);
  }
  for (const a of Object.values(G.actors)) a.syncModel(dt);
  Combat.update(sim ? dt : 0); if (sim) Banter.update(dt);
  if (G.cineCam) { // free camera for trailers / photo mode: { pos: [x,y,z], look: [x,y,z], fov }
    const c = G.cineCam, cam = G.camera; cam.position.set(...c.pos); cam.lookAt(...c.look); if (c.fov && cam.fov !== c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
  } else if (G.mapCam) { // 3D map view (from the map screen)
    const m = G.mapCam, cam = G.camera, gy = G.world.height(m.tx, m.tz);
    cam.position.set(m.tx + Math.sin(m.yaw) * Math.cos(m.pitch) * m.dist, gy + (m.ty || 0) + Math.sin(m.pitch) * m.dist, m.tz + Math.cos(m.yaw) * Math.cos(m.pitch) * m.dist);
    cam.lookAt(m.tx, gy + (m.ty || 0), m.tz);
  } else Cam.update(dt, me);
  Route.update(dt);
  if (Input.pressed('camera') && !G.uiBlocking) { Cam.mode = Cam.mode === 'third' ? 'first' : 'third'; G.settings.cameraMode = Cam.mode; saveSettings(); }
  // flashlight & interior light follow the player
  if (Input.pressed('flashlight') && !G.uiBlocking) me.flash = !me.flash;
  const f = G.sky.flash; f.intensity = me.flash ? 40 : 0; if (me.flash) { f.position.copy(G.camera.position); f.target.position.copy(G.camera.position).add(Cam.forward().setY(-0.15 - Math.sin(Cam.pitch) * 0.8).multiplyScalar(10)); }
  const inter = G.world.interiorAt(me.pos.x, me.pos.z); const il = G.sky.interiorLight;
  if (inter) { il.intensity = 25; il.color.setHex(inter.light); il.position.set((inter.x0 + inter.x1) / 2, inter.y + inter.h - 0.8, (inter.z0 + inter.z1) / 2); } else il.intensity = 0;
  G.sky.update(sim ? dt : 0, me.pos);
  G.world.hdUpdate?.(dt, G.camera.position);
  if (G.isHost) G.world.water && (G.world.water.position.y = 0.06 + Math.sin(G.t) * 0.02);
  Interact.update();
  if (G.dialogueActive && !G.uiBlocking && (Input.pressed('interact') || Input.pressed('jump'))) Dialogue.advance();
  // networking
  if (G.net) {
    G.net.tick(G.dt / (G.timeScale || 1));
    if (G.isHost) { snapT -= dt; if (snapT <= 0) { snapT = 1 / 12; G.net.broadcast(makeSnapshot()); } }
    else { stateT -= dt; if (stateT <= 0) { stateT = 1 / 15; const v = me.vehicle && me.seat === 0 ? { id: me.vehicle.id, x: me.vehicle.pos.x, y: me.vehicle.pos.y, z: me.vehicle.pos.z, yaw: me.vehicle.yaw, sp: me.vehicle.speed, st: me.vehicle.steer, hp: me.vehicle.health } : null; G.net.send({ t: 'state', x: me.pos.x, y: me.pos.y, z: me.pos.z, yaw: me.yaw, st: me.state, sp: me.speed, v, ak: +(me.aimK || 0).toFixed(2), tp: me.tp || undefined }); me.tp = false; } }
  }
  // remote drivers' vehicles on the host
  if (G.isHost) for (const v of G.vehicles) { const d = v.driver && G.actors[v.driver]; if (d && d.control === 'remote' && v.netT) { const s = v.netT, k = Math.min(1, dt * 10); v.pos.x = lerp(v.pos.x, s.x, k); v.pos.y = lerp(v.pos.y, s.y, k); v.pos.z = lerp(v.pos.z, s.z, k); v.yaw += angDiff(v.yaw, s.yaw) * k; v.speed = s.sp; v.steer = s.st; } }
  // autosave & play time
  saveT += dt; minuteT += dt;
  if (minuteT > 60) { minuteT = 0; G.profile.playMinutes++; }
  if (saveT > 120) { saveT = 0; if (G.slot) { G.campaign.pos = { x: me.pos.x, z: me.pos.z }; saveAll(); } }
  // world collectibles spin
  for (const c of G.world.collectibles) if (c.mesh) c.mesh.rotation.z += dt * 2;
}

function interpActor(a, dt) {
  const s = a.netT, k = Math.min(1, dt * 10);
  if (a.vehicle) return;
  a.pos.x = lerp(a.pos.x, s.x, k); a.pos.y = lerp(a.pos.y, s.y, k); a.pos.z = lerp(a.pos.z, s.z, k);
  a.yaw += angDiff(a.yaw, s.yaw) * k; a.speed = s.sp; a.state = s.st;
  if (Math.hypot(a.pos.x - s.x, a.pos.z - s.z) > 20) { a.pos.set(s.x, s.y, s.z); }
}

Object.assign(window.MAHANAGAR_DEBUG, { Dialogue, Interact, Cam, UI, Route, BASES, endSession });
G.startSession = startSession; G.endSession = endSession;
boot().catch(e => { console.error(e); UI.fatal(e); });
