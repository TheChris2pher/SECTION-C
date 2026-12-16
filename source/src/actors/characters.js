// Data-driven protagonist definitions.
export const CHARACTERS = [
  {
    id: 'krish', vehicle: { type: 'sedan', color: '#1a1f26', name: "Krish's car" }, name: 'Krish Sapkota', short: 'Krish', role: 'Secret Vigilante', color: '#d8553a', home: 'home_krish',
    personality: 'Intelligent, observant, calculated, quiet, secretive, occasionally humorous.',
    bio: 'A freelance translator with a quiet life in the Residential District. At night he is "Diyo" — an anonymous figure who exposes criminals the courts let walk, leaving evidence on police doorsteps. He never hurts anyone, but every secret he keeps costs him a friend.',
    gameplay: 'Observation, stealth tailing, evidence interpretation, hidden-clue detection.',
    abilities: [
      { lvl: 1, name: 'Keen Eye', desc: 'Hidden evidence glows from further away.' },
      { lvl: 3, name: 'Shadow Step', desc: 'Tail targets from closer without being spotted.' },
      { lvl: 5, name: 'Read the Room', desc: 'Dialogue reveals extra hints during interviews.' },
    ],
    look: { meters: 1.85, skin: '#c69071', shirt: '#e8e6e0', pants: '#1e2228', shoes: '#151515', hair: '#121010', hairStyle: 'side', build: 1.05, muscle: 0.9, fat: 0.1, jaw: 1.12, stubble: true, coat: 'leather', coatColor: '#1c1f24' },
    barks: ['Same streets, different faces.', 'Something about this place feels off.', 'Stay sharp. People talk when they think nobody listens.', 'I could use a plate of momo right now.', 'Diyo would have… never mind.'],
    idle: 'arms',
  },
  {
    id: 'aalok', vehicle: { type: 'police', color: '#1a3a8a', name: "Aalok's police jeep" }, name: 'Aalok Shah', short: 'Aalok', role: 'Detective', color: '#3a7ad8', home: 'home_aalok',
    personality: 'Intelligent, persistent, professional, curious, analytical, occasionally suspicious.',
    bio: 'Inspector at Deurali Police HQ with the best case-closure record in the valley — and one obsession he cannot close: the vigilante who calls himself Diyo. Loyal to his friends, but the badge comes first.',
    gameplay: 'Crime scenes, witness interviews, suspect identification, case management.',
    abilities: [
      { lvl: 1, name: 'Badge', desc: 'Witnesses open up faster; interview hints on the case board.' },
      { lvl: 3, name: 'Pattern Sense', desc: 'Case board highlights one wrong option.' },
      { lvl: 5, name: 'Pursuit Driver', desc: 'Better handling in chases.' },
    ],
    look: { meters: 1.65, skin: '#8d5a3b', shirt: '#d8d8d0', pants: '#2a3040', shoes: '#2a1a10', hair: '#151210', hairStyle: 'short', build: 1.0, muscle: 0.5, fat: 0.25, coat: 'leather', coatColor: '#5a3a24', stubble: true },
    barks: ['Every case has a loose thread. Pull it.', 'Mero chai kahile sakinchha, yo report?', 'If Diyo is watching… I hope he is taking notes.', 'Witnesses lie. Evidence does not.', 'Stay close. This is police business.'],
    idle: 'hips',
  },
  {
    id: 'kushal', vehicle: { type: 'scooter', color: '#3ab87a', name: "Kushal's scooter" }, name: 'Kushal Regmi', short: 'Kushal', role: 'Forensic Specialist', color: '#3ab87a', home: 'home_kushal',
    personality: 'Analytical, detail-oriented, practical, loyal, occasionally humorous.',
    bio: 'Runs the Central Forensic Laboratory on too little sleep and too much milk tea. Can read a scene like a book. Grew up in Old Town with Krish and Niraj; trusts them both completely.',
    gameplay: 'Laboratory analysis, evidence examination, scientific puzzles, case reconstruction.',
    abilities: [
      { lvl: 1, name: 'Lab Rat', desc: 'Lab puzzles show fewer wrong samples.' },
      { lvl: 3, name: 'Field Kit', desc: 'Collected evidence gets a free preliminary note.' },
      { lvl: 5, name: 'Reconstruction', desc: 'Case board shows connection hints.' },
    ],
    look: { meters: 1.75, skin: '#ecc8ae', shirt: '#7a9ac8', pants: '#3a3a44', shoes: '#e8e8e8', hair: '#2a1e14', hairStyle: 'short', build: 1.15, muscle: 0.3, fat: 1.0, beard: true, coat: 'long', coatColor: '#eeeeea', glasses: true },
    barks: ['Did you know dust settles at about a millimetre a day? Useful. Sometimes.', 'Do not touch anything. Seriously.', 'Two cups of chiya and I could solve anything.', 'The lab misses me already.', 'Science never lies, only people do.'],
    idle: 'look',
  },
  {
    id: 'niraj', vehicle: { type: 'bike', color: '#2f5a3a', name: "Niraj's sport bike" }, name: 'Niraj Sapkota', short: 'Niraj', role: 'Teammate', color: '#c8a030', home: 'home_niraj',
    personality: 'Relaxed, funny, charismatic, social, apparently loyal.',
    bio: "Krish's cousin and best friend, a delivery business owner who knows every shortcut and every shopkeeper in Deurali. Always late, always joking, always there when it matters.",
    gameplay: 'Coordination, social access, driving, finding people.',
    abilities: [
      { lvl: 1, name: 'Everyone Knows Niraj', desc: 'Shops give small discounts; NPCs share rumours.' },
      { lvl: 3, name: 'Shortcut King', desc: 'Faster vehicles and quicker drive objectives.' },
      { lvl: 5, name: 'Smooth Talker', desc: 'Extra dialogue options in social missions.' },
    ],
    look: { meters: 1.68, skin: '#f0d2be', shirt: '#3a6a3a', pants: '#2a2a3a', shoes: '#e8e8e8', hair: '#151210', hairStyle: 'messy', build: 0.8, muscle: 0.1, fat: 0.0, coat: 'short', coatColor: '#2f5a3a', hood: true, watch: true },
    barks: ['Oi, who is buying momo after this? Not me.', 'Relax, dai. Niraj is here.', 'Hisab barabar, ani sabai khusi.', 'I know a guy. I always know a guy.', 'My bike is faster than your car, I am just saying.'],
    idle: 'phone',
  },
];
export const CHAR = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));
export const OUTFITS = [
  { name: 'Default', price: 0 },
  { name: 'Monsoon Jacket', price: 400, coatColor: '#2a4a6a' },
  { name: 'Festival Kurta', price: 600, coatColor: '#a83a2a' },
  { name: 'Night Black', price: 800, coatColor: '#111111', shirt: '#1a1a1a' },
  { name: 'Mountain Fleece', price: 700, coatColor: '#6a7a3a' },
];
export const levelFromXp = (xp) => 1 + Math.floor(Math.sqrt(xp / 100));
export const xpForLevel = (l) => (l - 1) * (l - 1) * 100;
