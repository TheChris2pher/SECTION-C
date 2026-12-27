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
const FEMALE = new Set(['didi', 'rojina', 'journo', 'jalpari', 'meera']);
// English casting: every main character has a voice of their own (deep, calm, presence for the four founders);
// everyone else gets a stable pick from a pool, by name, so the same person always sounds the same.
const CAST_EN = {
  krish:  ['en-GB-RyanNeural', '-9Hz', '-7%'],        // the boss: low, measured British
  aalok:  ['en-US-ChristopherNeural', '-12Hz', '-8%'], // heavy, slow American
  kushal: ['en-IE-ConnorNeural', '-4Hz', '+0%'],       // hot-headed Irish
  niraj:  ['en-US-AndrewNeural', '-6Hz', '+3%'],       // sharp, quick, confident
  Kunwar: ['en-GB-ThomasNeural', '-16Hz', '-12%'],     // the big villain
  dhakal: ['en-US-RogerNeural', '-10Hz', '-6%'], gcap: ['en-US-SteffanNeural', '-8Hz', '-4%'], warden: ['en-US-EricNeural', '-12Hz', '-6%'],
  elder: ['en-IN-PrabhatNeural', '-8Hz', '-14%'], hari: ['en-IN-PrabhatNeural', '-4Hz', '-8%'], thapa: ['en-US-GuyNeural', '-6Hz', '-2%'],
  mrx: ['en-GB-ThomasNeural', '-6Hz', '-10%'], meera: ['en-GB-SoniaNeural', '-2Hz', '-4%'], didi: ['en-IN-NeerjaNeural', '+0Hz', '-2%'], rojina: ['en-US-AvaNeural', '-2Hz', '+0%'], journo: ['en-GB-SoniaNeural', '+0Hz', '+2%'], jalpari: ['en-US-EmmaNeural', '-3Hz', '-4%'],
};
const POOL_M = ['en-US-GuyNeural', 'en-US-EricNeural', 'en-US-RogerNeural', 'en-US-SteffanNeural', 'en-AU-WilliamNeural', 'en-IN-PrabhatNeural', 'en-US-BrianNeural', 'en-GB-ThomasNeural'];
const POOL_F = ['en-US-AriaNeural', 'en-US-JennyNeural', 'en-GB-LibbyNeural', 'en-IN-NeerjaNeural', 'en-US-MichelleNeural', 'en-IE-EmilyNeural'];
// Nepali has one male and one female neural voice: pitch / speed give everyone their own sound
const NE_M = 'ne-NP-SagarNeural', NE_F = 'ne-NP-HemkalaNeural';
const TUNE_NE = { krish: ['-10Hz', '-7%'], aalok: ['-17Hz', '-9%'], kushal: ['-3Hz', '+4%'], niraj: ['-1Hz', '+9%'], Kunwar: ['-20Hz', '-12%'], gcap: ['-10Hz', '-4%'], dhakal: ['-12Hz', '-6%'], warden: ['-16Hz', '-6%'], elder: ['-8Hz', '-15%'], enemy: ['-8Hz', '+6%'], npc: ['+0Hz', '+0%'] };
const hnum = (t) => parseInt(key(t), 36);
const pct = (v) => parseInt(v), fmt = (n, u) => (n >= 0 ? '+' : '') + Math.round(n) + u;
// emotion from the line itself: shouts are louder/faster/higher, questions lift, sad or menacing lines slow down
function emotion(text) {
  const t = String(text), low = t.toLowerCase();
  let p = 0, r = 0, v = 0;
  const bang = (t.match(/!/g) || []).length;
  if (bang) { p += 3 + bang; r += 5 + bang * 2; v += 12; }
  if (/\b[A-Z]{3,}\b/.test(t.replace(/\b(MAHANAGAR|SECTION|AK|CCTV|ATM|DSP|SP|IGP|VIP|TV|BBC|CEO|SUV)\b/g, ''))) { p += 3; r += 4; v += 15; }
  if (/\?$/.test(t.trim())) p += 3;
  if (/\.\.\.|…/.test(t)) { r -= 8; v -= 6; }
  if (/\b(sorry|died|dead|funeral|miss (him|her)|maaf|mareko|marnu|ro(yo|ina)|alone|never again|goodbye)\b/.test(low)) { p -= 4; r -= 10; v -= 10; }
  if (/\b(kill|blood|bury|last warning|you are dead|finish (him|them)|mar(chhu|idinchhu)|sakidinchhu)\b/.test(low)) { p -= 5; r -= 8; }
  if (/\b(haha|hehe|lol|yes!|let'?s go|jindabad)\b/.test(low)) { p += 4; r += 6; }
  return [Math.max(-8, Math.min(8, p)), Math.max(-15, Math.min(14, r)), Math.max(-15, Math.min(25, v))];
}
const out = new Map();
function add(lang, spk, shown, speakText) {
  const f = key(shown); const k = lang + '/' + f; if (out.has(k)) return;
  const ne = lang === 'ne' && speakText !== shown || (lang === 'ne' && /[\u0900-\u097F]/.test(speakText));
  // street chatter has no fixed speaker: alternate men / women by the line
  const female = FEMALE.has(spk) || (spk === 'npc' && hnum(shown) % 3 === 0);
  let voice, pitch, rate;
  if (ne) { voice = female ? NE_F : NE_M; [pitch, rate] = TUNE_NE[spk] || (female ? ['+0Hz', '+0%'] : ['-4Hz', '+0%']); }
  else if (CAST_EN[spk]) [voice, pitch, rate] = CAST_EN[spk];
  else { const pool = female ? POOL_F : POOL_M, h = hnum(spk === 'npc' || spk === 'enemy' ? shown : spk); voice = pool[h % pool.length]; pitch = fmt(-((h >>> 3) % 7) - (female ? 0 : 3), 'Hz'); rate = fmt(((h >>> 6) % 9) - 4, '%'); }
  const [ep, er, ev] = emotion(shown);
  pitch = fmt(pct(pitch) + ep, 'Hz'); rate = fmt(pct(rate) + er, '%');
  out.set(k, { lang, f, spk, voice, pitch, rate, volume: fmt(ev, '%'), text: speakText });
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
const byVoice = {}; for (const x of list) byVoice[x.voice] = (byVoice[x.voice] || 0) + 1; console.log(byVoice);
console.log('lines', list.length, 'en', list.filter(x => x.lang === 'en').length, 'ne', list.filter(x => x.lang === 'ne').length, 'ne-voice', list.filter(x => /ne-NP/.test(x.voice)).length);
