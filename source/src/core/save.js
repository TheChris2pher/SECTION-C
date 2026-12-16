// Save system: versioned, validated, with backup recovery and separate slots.
// - profile: per-player progression (xp, money, inventory, vehicles, cosmetics)
// - campaigns.private / campaigns.public / campaigns.joined: shared story state
import { G, SAVE_VERSION } from './ctx.js';
import { store } from './util.js';

const KEY = 'sectionc_save', BACKUP = 'sectionc_save_backup';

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
  G.saveData = d; G.profile = d.profile;
  return d;
}

export function hasCampaign(slot = 'private') { return !!(G.saveData && G.saveData.campaigns[slot]); }

export function saveAll(reason = '') {
  const d = G.saveData; if (!d) return false;
  if (G.campaign && G.slot) d.campaigns[G.slot] = G.campaign;
  d.profile = G.profile; d.version = SAVE_VERSION; d.savedAt = Date.now();
  const prev = store.get(KEY); if (prev) store.set(BACKUP, prev);
  const ok = store.set(KEY, d);
  if (ok && reason) G.events.emit('toast', 'Game saved' + (reason ? ' — ' + reason : ''));
  return ok;
}

export function exportSave() {
  saveAll();
  const blob = new Blob([JSON.stringify(G.saveData, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'SECTION_C_save.json'; a.click();
}
export function importSave(file, done) {
  const r = new FileReader();
  r.onload = () => { try { const d = migrate(JSON.parse(r.result)); if (!validProfile(d.profile)) throw new Error('bad'); G.saveData = d; G.profile = d.profile; store.set(KEY, d); done(true); } catch { done(false); } };
  r.readAsText(file);
}
export function deleteSlot(slot) { delete G.saveData.campaigns[slot]; saveAll(); }
