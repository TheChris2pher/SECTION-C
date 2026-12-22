// MAHANAGAR — shared game context. Every system reads/writes through G so that
// gameplay, networking, presentation and persistence stay loosely coupled.
export const GAME_TITLE = 'MAHANAGAR';
export const GAME_VERSION = '1.0.0';
export const SAVE_VERSION = 1;

class Emitter {
  constructor() { this.h = {}; }
  on(e, f) { (this.h[e] ||= []).push(f); return () => this.off(e, f); }
  off(e, f) { this.h[e] = (this.h[e] || []).filter(x => x !== f); }
  emit(e, ...a) { (this.h[e] || []).slice().forEach(f => { try { f(...a); } catch (err) { console.error('[event]', e, err); } }); }
}

export const G = {
  events: new Emitter(),
  scene: null, camera: null, renderer: null,
  world: null, sky: null,
  actors: {},          // protagonists by id: krish, aalok, kushal, niraj
  localId: null,       // id of character controlled on this machine
  vehicles: [],        // drivable vehicles (parked/owned/mission)
  traffic: null, npcs: null,
  interactables: [],
  missions: null,
  net: null,           // multiplayer session (null in pure solo)
  isHost: true,
  running: false, paused: false,
  inMenu: true,
  t: 0, dt: 0,
  settings: null, profile: null, campaign: null,
  slot: 'private',     // which campaign slot is active: private | public | joined
};

export const local = () => G.actors[G.localId];
export const isAI = (id) => G.actors[id] && G.actors[id].control === 'ai';
