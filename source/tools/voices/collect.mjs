// Collects every spoken line (story, crew banter, enemy shouts, street chatter) in English and
// Nepali, with the neural voice each speaker should use, into voices/lines.json.
// make_voices.py then turns that list into MP3s (voices/en/*.mp3, voices/ne/*.mp3).
import fs from 'fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const story = await import(ROOT + 'src/game/story.js');
const neSrc = fs.readFileSync(ROOT + 'src/game/story_ne.js', 'utf8').replace(/import \{ G \} from '..\/core\/ctx.js';/, 'const G = {};');
fs.writeFileSync('/tmp/_story_ne.mjs', neSrc); const { NE } = await import('/tmp/_story_ne.mjs');
const { BANTER_DATA } = await import(ROOT + 'src/game/banter.js');
const npcSrc = fs.readFileSync(ROOT + 'src/actors/npc.js', 'utf8');
const CHATTER = eval(npcSrc.match(/const CHATTER = (\[[^\]]*\])/)[1]);

// romanized Nepali -> Devanagari (hand-written, so the Nepali voice pronounces it properly)
const roman = JSON.parse(fs.readFileSync(ROOT + 'tools/voices/roman.json', 'utf8'));
const dev = ['a', 'b', 'c'].flatMap(k => JSON.parse(fs.readFileSync(ROOT + `tools/voices/dev_${k}.json`, 'utf8')));
const DEV = Object.fromEntries(roman.map((r, i) => [r, dev[i]]));

const key = (t) => { let h = 2166136261 >>> 0; for (const ch of String(t)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
const FEMALE = new Set(['didi', 'rojina', 'journo', 'jalpari']);
// one neural voice per language and sex; pitch / speed give every character their own sound
const V = {
  en: { m: 'en-IN-PrabhatNeural', f: 'en-IN-NeerjaNeural' },
  ne: { m: 'ne-NP-SagarNeural', f: 'ne-NP-HemkalaNeural' },
};
const TUNE = { krish: ['-6Hz', '-4%'], aalok: ['-14Hz', '-8%'], kushal: ['+10Hz', '+8%'], niraj: ['+4Hz', '+14%'], Kunwar: ['-18Hz', '-12%'], gcap: ['-10Hz', '-4%'], dhakal: ['-12Hz', '-6%'], warden: ['-16Hz', '-6%'], elder: ['-8Hz', '-15%'], enemy: ['-8Hz', '+6%'], npc: ['+0Hz', '+0%'] };
const out = new Map();
function add(lang, spk, shown, speakText) {
  const f = key(shown); const k = lang + '/' + f; if (out.has(k)) return;
  const female = FEMALE.has(spk), ne = lang === 'ne' && speakText !== shown || (lang === 'ne' && /[\u0900-\u097F]/.test(speakText));
  const [pitch, rate] = TUNE[spk] || (female ? ['+0Hz', '+0%'] : ['-4Hz', '+0%']);
  out.set(k, { lang, f, spk, voice: (ne ? V.ne : V.en)[female ? 'f' : 'm'], pitch, rate, text: speakText });
}
function both(spk, en, neRoman) {
  add('en', spk, en, en);
  if (neRoman) add('ne', spk, neRoman, DEV[neRoman] || neRoman); else add('ne', spk, en, en);
}
// story
const walk = (st) => { if (!st || typeof st !== 'object') return;
  if (Array.isArray(st.lines)) for (const l of st.lines) { const [spk, text] = Array.isArray(l) ? l : [l.spk, l.text]; both(spk, text, NE[text]); }
  for (const k of ['parts', 'tasks', 'steps']) { const v = st[k]; if (v) for (const p of Object.values(v)) (Array.isArray(p) ? p : [p]).forEach(walk); } };
for (const m of [...story.MAIN, ...story.SIDE]) m.steps.forEach(walk);
// crew banter: English and Nepali pools are picked by the host's language
for (const [who, kinds] of Object.entries(BANTER_DATA.L)) for (const arr of Object.values(kinds)) for (const t of arr) add('en', who, t, t);
for (const [who, kinds] of Object.entries(BANTER_DATA.NE)) for (const arr of Object.values(kinds)) for (const t of arr) add('ne', who, t, DEV[t] || t);
for (const arr of Object.values(BANTER_DATA.ENEMY)) for (const t of arr) add('en', 'enemy', t, t);
for (const arr of Object.values(BANTER_DATA.ENEMY_NE)) for (const t of arr) add('ne', 'enemy', t, DEV[t] || t);
for (const t of CHATTER) { add('en', 'npc', t, t); add('ne', 'npc', t, t); }
const list = [...out.values()];
fs.mkdirSync(ROOT + 'voices', { recursive: true });
fs.writeFileSync(ROOT + 'voices/lines.json', JSON.stringify(list, null, 0));
console.log('lines', list.length, 'en', list.filter(x => x.lang === 'en').length, 'ne', list.filter(x => x.lang === 'ne').length, 'ne-voice', list.filter(x => /ne-NP/.test(x.voice)).length);
