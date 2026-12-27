// Data-driven protagonist definitions.
export const CHARACTERS = [
  {
    id: 'krish', vehicle: { type: 'sedan', color: '#1a1f26', name: "Krish's car" }, aiWeapon: 'rifle', name: 'Krish Sapkota', short: 'Krish', role: 'The Boss', color: '#d8553a', home: 'home_krish',
    personality: 'Calm, calculated, fearless, a natural leader with a dry sense of humour.',
    bio: 'Grew up in Galli No. 7 watching the Bhairav Gang squeeze his neighbours dry. Tall, sharp and impossible to scare, he decides one night that the streets should belong to the people who live on them — starting with him and his three brothers in everything but blood.',
    gameplay: 'Leader: best fighter, tougher in gunfights, plans the jobs.',
    abilities: [
      { lvl: 1, name: 'Iron Fist', desc: 'Punches hit harder. Only Krish can slap his crew (G).' },
      { lvl: 3, name: 'Steady Aim', desc: 'Less weapon spread while aiming.' },
      { lvl: 5, name: 'Kingpin', desc: 'Extra cash from every job.' },
    ],
    look: { model: 'krish', outfit: 'daura', outfitCoat: '#2c2c33', tint: '#3a3a3e', meters: 1.75, skin: '#c69071', shirt: '#e8e6e0', pants: '#1e2228', shoes: '#151515', hair: '#121010', hairStyle: 'side', build: 1.05, muscle: 0.9, fat: 0.1, jaw: 1.12, stubble: true, coat: 'leather', coatColor: '#1c1f24' },
    barks: ['This city owes us. We are just collecting.', 'Stay sharp. Nobody gets left behind.', 'One street at a time, bhai.', 'I could use a plate of momo right now.', 'Chaar Bhai. Never forget it.'],
    idle: 'arms',
  },
  {
    id: 'aalok', vehicle: { type: 'suv', color: '#3a3f2a', name: "Aalok's old jeep" }, aiWeapon: 'shotgun', name: 'Aalok Shah', short: 'Aalok', role: 'The Insider', color: '#3a7ad8', home: 'home_aalok',
    personality: 'Street-smart, careful, has spent his whole life outrunning the police, loyal to the bone.',
    bio: 'A Galli No. 7 hustler who grew up dodging patrols and paying off crooked constables for the Bhairav boys. He knows every patrol route, every officer on the take and every back door in Mahanagar — and now he uses all of it for the crew.',
    gameplay: 'Insider: police lose track of the crew faster, best talker, steals cars.',
    abilities: [
      { lvl: 1, name: 'Police Scanner', desc: 'Listens in on a stolen police radio: the wanted level drops sooner.' },
      { lvl: 3, name: 'Smooth Talker', desc: 'Better prices at shops and dealers.' },
      { lvl: 5, name: 'Pursuit Driver', desc: 'Better handling in chases.' },
    ],
    look: { model: 'aalok', outfit: 'daura', outfitCoat: '#3d2a1e', meters: 1.75, skin: '#8d5a3b', shirt: '#d8d8d0', pants: '#2a3040', shoes: '#2a1a10', hair: '#151210', hairStyle: 'short', build: 1.0, muscle: 0.5, fat: 0.25, coat: 'leather', coatColor: '#5a3a24', stubble: true },
    barks: ['Patrol comes past here every ten minutes. Move.', 'I paid off half the cops in this city. The other half are slow.', 'Stay off the main road when it is hot.', 'Trust me, the police are slower than they look.', 'Keep your head down, bhai.'],
    idle: 'hips',
  },
  {
    id: 'kushal', vehicle: { type: 'scooter', color: '#3ab87a', name: "Kushal's scooter" }, aiWeapon: 'smg', name: 'Kushal Regmi', short: 'Kushal', role: 'The Brain', color: '#3ab87a', home: 'home_kushal',
    personality: 'Genius with computers, locks and explosives. Big heart, bigger appetite.',
    bio: 'Dropped out of engineering college to fix phones in Asan Tole, then quietly learned to open anything with a lock or a password. If a job needs a safe cracked, a camera blinded or a door blown, Kushal is already eating something next to it.',
    gameplay: 'Brain: hacks, cracks safes and plants charges 40% faster.',
    abilities: [
      { lvl: 1, name: 'Hacker', desc: 'Hacking and safe-cracking go 40% faster.' },
      { lvl: 3, name: 'Demolition', desc: 'Explosions do more damage to vehicles.' },
      { lvl: 5, name: 'Ghost Signal', desc: 'Cameras and alarms trigger later.' },
    ],
    look: { model: 'kushal', outfit: 'daura', outfitCoat: '#1f2a44', meters: 1.75, skin: '#ecc8ae', shirt: '#7a9ac8', pants: '#3a3a44', shoes: '#e8e8e8', hair: '#2a1e14', hairStyle: 'short', build: 1.15, muscle: 0.3, fat: 1.0, beard: true, coat: 'short', coatColor: '#5a6a7a', glasses: true },
    barks: ['Any lock is just a puzzle with an attitude.', 'Do not touch my laptop. Seriously.', 'Two cups of chiya and I could hack the moon.', 'After this, momo. I am not asking.', 'Firewall? More like fire-small.'],
    idle: 'look',
  },
  {
    id: 'niraj', vehicle: { type: 'sportbike', color: '#2f5a3a', name: "Niraj's sport bike" }, aiWeapon: 'smg', name: 'Niraj Sapkota', short: 'Niraj', role: 'The Wheelman', color: '#c8a030', home: 'home_niraj',
    personality: 'Relaxed, funny, charismatic; the best driver in the valley.',
    bio: "Krish's cousin, a delivery rider who knows every shortcut, every galli and every shopkeeper in Mahanagar. Always late, always joking — and nobody can lose a police car like Niraj.",
    gameplay: 'Wheelman: fastest driver, getaways and chases.',
    abilities: [
      { lvl: 1, name: 'Everyone Knows Niraj', desc: 'Shops give small discounts; people share rumours.' },
      { lvl: 3, name: 'Shortcut King', desc: 'Faster vehicles and quicker drive objectives.' },
      { lvl: 5, name: 'Smooth Talker', desc: 'Extra dialogue options in social missions.' },
    ],
    look: { model: 'niraj', outfit: 'daura', outfitCoat: '#1a1a1c', tint: '#7a9a7a', meters: 1.75, skin: '#f0d2be', shirt: '#3a6a3a', pants: '#2a2a3a', shoes: '#e8e8e8', hair: '#151210', hairStyle: 'messy', build: 0.8, muscle: 0.1, fat: 0.0, coat: 'short', coatColor: '#2f5a3a', hood: true, watch: true },
    barks: ['Oi, who is buying momo after this? Not me.', 'Relax, dai. Niraj is driving.', 'Police? Where? I lost them two streets ago.', 'I know a guy. I always know a guy.', 'My bike is faster than your car, I am just saying.'],
    idle: 'phone',
  },
];
export const CHAR = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));
// Wardrobe: index 0 is each founder's own starting look (daura suruwal + coat + dhaka topi).
// shop: 'nepali' = Asan Tole Market tailor, 'retro' = Sagarmatha Mall (American / British retro).
export const OUTFITS = [
  { name: 'Daura suruwal + coat (own)', price: 0, outfit: 'daura', shop: null },
  { name: 'Daura suruwal (no coat)', price: 900, outfit: 'daura_nc', shop: 'nepali' },
  { name: 'Festival kurta', price: 700, outfit: 'kurta', shop: 'nepali' },
  { name: 'Kurta + waistcoat', price: 1100, outfit: 'kurta_vest', shop: 'nepali' },
  { name: 'Daura + black coat', price: 1500, outfit: 'daura', coat: '#141416', shop: 'nepali' },
  { name: 'Daura + tweed coat', price: 1800, outfit: 'daura', coat: '#5a4a36', shop: 'nepali' },
  { name: 'Three-piece tweed + flat cap', price: 4500, outfit: 'peaky', shop: 'retro' },
  { name: 'Black gangster suit', price: 5200, outfit: 'gangster', shop: 'retro' },
  { name: 'Leather jacket + jeans', price: 3200, outfit: 'leather', shop: 'retro' },
  { name: 'Bomber jacket', price: 2600, outfit: 'bomber', shop: 'retro' },
];
export const levelFromXp = (xp) => 1 + Math.floor(Math.sqrt(xp / 100));
export const xpForLevel = (l) => (l - 1) * (l - 1) * 100;
