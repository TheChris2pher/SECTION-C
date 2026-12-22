// Save system: versioned, validated, with backup recovery and separate slots.
// - profile: per-player progression (xp, money, inventory, vehicles, cosmetics)
// - campaigns.private / campaigns.public / campaigns.joined: shared story state
import { G, SAVE_VERSION } from './ctx.js';
import { store } from './util.js';

const KEY = 'mahanagar_save', BACKUP = 'mahanagar_save_backup';

export function newCampaign() {
  return { mission: 0, step: 0, completed: [], side: [], flags: {}, evidence: [], choices: {}, log: [], time: 8 * 60, day: 1, unlocked: ['central', 'residential'], seed: 1337, ending: null };
}
export function newProfile() {
  const ch = {}; for (const id of ['krish', 'aalok', 'kushal', 'niraj']) ch[id] = { xp: 0, level: 1, outfit: 0, missions: 0 };
  return { chars: ch, money: 500, items: ['phone', 'camera', 'flashlight'], vehicles: [], collectibles: [], photos: [], playMinutes: 0, lastChar: 'krish' };
}

function validCampaign(c) { return c && typeof c.mission === 'number' && Array.isArray(c.completed) && typeof c.flags === 'object'; }
function validProfile(p) { return p && p.chars && typeof p.money === 'number' && Array.isArray(p.items); }

function migrate(d) {
  if (!d || typeof d !== 'object') return null;
  if (!d.version) d.version = 1;
  // future: if (d.version < 2) {...}
  return d;
}

export function loadAll() {
  let d = migrate(store.get(KEY));
  if (!d || !validProfile(d.profile)) {
    const b = migrate(store.get(BACKUP));
    if (b && validProfile(b.profile)) { d = b; console.warn('[save] main save invalid, recovered from backup'); }
  }
  if (!d) d = { version: SAVE_VERSION, profile: newProfile(), campaigns: {} };
  if (!validProfile(d.profile)) d.profile = newProfile();
  for (const k of Object.keys(d.campaigns || {})) if (!validCampaign(d.campaigns[k])) delete d.campaigns[k];
  d.campaigns ||= {};
  G.saveData = d; G.profile = d.profile; useProfile(activeSlot());
  return d;
}

// solo save slots: 'private' is Save 1 (kept for old saves), then slot2…slot5.
// Each slot has its own story AND its own money / levels, so a new game never touches an old one.
export const SLOTS = ['private', 'slot2', 'slot3', 'slot4', 'slot5'];
export const slotName = (s) => 'Save ' + (SLOTS.indexOf(s) + 1);
export function activeSlot() { const s = G.saveData?.cur; return SLOTS.includes(s) ? s : 'private'; }
export function setActiveSlot(s) { G.saveData.cur = s; useProfile(s); }
export function useProfile(slot) {
  const d = G.saveData; d.profiles ||= {};
  if (!SLOTS.includes(slot) || slot === 'private') { G.profile = d.profile; return; }
  if (!validProfile(d.profiles[slot])) d.profiles[slot] = newProfile();
  G.profile = d.profiles[slot];
}
export function hasCampaign(slot = activeSlot()) { return !!(G.saveData && G.saveData.campaigns[slot]); }

export function saveAll(reason = '') {
  const d = G.saveData; if (!d) return false;
  if (G.campaign && G.slot) d.campaigns[G.slot] = G.campaign;
  const ps = SLOTS.includes(G.slot) ? G.slot : activeSlot();
  if (ps !== 'private') { d.profiles ||= {}; d.profiles[ps] = G.profile; } else d.profile = G.profile;
  d.version = SAVE_VERSION; d.savedAt = Date.now();
  const prev = store.get(KEY); if (prev) store.set(BACKUP, prev);
  const ok = store.set(KEY, d);
  if (ok && reason) G.events.emit('toast', 'Game saved' + (reason ? ' — ' + reason : ''));
  return ok;
}

export function exportSave() {
  saveAll();
  const blob = new Blob([JSON.stringify(G.saveData, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'MAHANAGAR_save.json'; a.click();
}
export function importSave(file, done) {
  const r = new FileReader();
  r.onload = () => { try { const d = migrate(JSON.parse(r.result)); if (!validProfile(d.profile)) throw new Error('bad'); G.saveData = d; G.profile = d.profile; store.set(KEY, d); done(true); } catch { done(false); } };
  r.readAsText(file);
}
export function deleteSlot(slot) { // from the menus only (no session running)
  const d = G.saveData; delete d.campaigns[slot];
  if (slot === 'private') d.profile = newProfile(); else if (d.profiles) delete d.profiles[slot];
  useProfile(activeSlot()); const keep = G.slot; G.slot = '-'; saveAll(); G.slot = keep;
}
