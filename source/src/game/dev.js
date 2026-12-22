// Owner-only tools (mission select). Hidden until the secret code is entered on a device
// (Settings → Gameplay → Redeem code). The unlock lives in that browser's storage only,
// so friends never see it. In multiplayer only the host's pick matters: clients follow.
const KEY = 'mahanagar_dev', H = '2q4bh8';
const fnv = (s) => { let h = 2166136261 >>> 0; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
export function devOn() { try { return localStorage.getItem(KEY) === fnv(H + 'on'); } catch { return false; } }
export function redeem(code) {
  const ok = fnv(String(code || '').trim().toLowerCase()) === H;
  if (ok) try { localStorage.setItem(KEY, fnv(H + 'on')); } catch {}
  return ok;
}
export function devOff() { try { localStorage.removeItem(KEY); } catch {} }
