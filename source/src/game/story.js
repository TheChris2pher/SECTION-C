// MAHANAGAR — "Chaar Bhai" storyline. 50 main missions in 5 chapters + 6 side jobs.
// Four friends from Galli No. 7 build a criminal empire: from a local gang fighting the
// Bhairav bullies, through the Kaalo Baagh turf war, bank heists, the Syndicate of Seth
// Jagat, all the way to the President of Mahanagar himself. Fictional city, fictional people.
// About half of the steps are SPLIT jobs (each character at a different place at the same
// time) and half are TOGETHER jobs (heists, robberies, battles, escapes).

const CODES = { K: 'krish', A: 'aalok', U: 'kushal', N: 'niraj' };
const L = (s) => { const i = s.indexOf('|'); const k = s.slice(0, i); return [CODES[k] || k, s.slice(i + 1)]; };
const S = (...lines) => ({ t: 'scene', lines: lines.map(L) });
const Sx = (o, ...lines) => ({ t: 'scene', lines: lines.map(L), ...o });
const R = (...lines) => ({ t: 'radio', lines: lines.map(L) });
const GO = (at, o = {}) => ({ t: 'goto', at, ...o });
const T = (npc, at, lines, o = {}) => ({ t: 'talk', npc, at, lines: lines.map(L), ...o });
const F = (at, faction, n, o = {}) => ({ t: 'fight', at, faction, n, ...o });
const DEF = (at, dur, faction, o = {}) => ({ t: 'defend', at, dur, faction, ...o });
const K = (at, name, faction, o = {}) => ({ t: 'kill', at, name, faction, ...o });
const HOLD = (at, label, dur, o = {}) => ({ t: 'hold', at, label, dur, ...o });
const LOOT = (at, n, money, o = {}) => ({ t: 'loot', at, n, money, ...o });
const DR = (to, o = {}) => ({ t: 'drive', to, ...o });
const ESC = (stars, o = {}) => ({ t: 'escape', stars, ...o });
const STEAL = (at, to, vtype, o = {}) => ({ t: 'steal', at, to, vtype, ...o });
const DES = (at, vtype, n, o = {}) => ({ t: 'destroy', at, vtype, n, ...o });
const CHASE = (from, to, o = {}) => ({ t: 'chase', from, to, ...o });
const TAIL = (npc, from, to, o = {}) => ({ t: 'tail', npc, from, to, ...o });
const CH = (q, opts, o = {}) => ({ t: 'choice', q, opts, ...o });
const SPLIT = (parts) => ({ t: 'split', parts });
const AMB = (to, faction, cars, o = {}) => ({ t: 'drive', to, ambush: { faction, cars, ...(o.amb || {}) }, ...o });
const ESCORT = (from, to, o = {}) => ({ t: 'escort', from, to, ...o });
const CARF = (faction, cars, o = {}) => ({ t: 'carfight', faction, cars, ...o });
export const NPC_NAMES = {};
export const EVIDENCE = {};
const npc = (id, name, look = {}) => { NPC_NAMES[id] = name; return { id, name, look }; };

// people of Mahanagar
const nDidi = npc('didi', 'Kamala Didi', { hairStyle: 'long', shirt: '#c8a030', height: 0.92 });
const nThapa = npc('thapa', 'Thapa Dai (arms dealer)', { shirt: '#4a3a2a', beard: true, build: 1.2 });
const nHari = npc('hari', 'Hari Kaka (shopkeeper)', { topi: '#3a3a8a', beard: true });
const nMech = npc('mech', 'Bijay (mechanic)', { shirt: '#5a5a5a', cap: '#2a2a2a' });
const nKale = npc('kale', 'Kale (informant)', { shirt: '#3a3a3a', hairStyle: 'messy' });
const nRojina = npc('rojina', 'Rojina (bartender)', { hairStyle: 'long', shirt: '#1a1a1a' });
const nDhakal = npc('dhakal', 'SP Dhakal', { shirt: '#2b3d6b', cap: '#1f2a44', build: 1.2 });
const nGuard = npc('gcap', 'Captain Rawal', { shirt: '#4a5a3a', cap: '#3a4a2a' });
const nAide = npc('aide', 'Mr. Pandey (President\'s aide)', { shirt: '#1c1c22', glasses: true });
const nClerk = npc('clerk', 'Shop clerk', { shirt: '#e8e8e8' });
const nBanker = npc('banker', 'Manager Joshi', { shirt: '#1a1a2a', glasses: true });
const nSmug = npc('smug', 'Gopal (smuggler)', { shirt: '#6a5a3a', topi: '#5a1a1a' });
const nJourno = npc('journo', 'Sunita (reporter)', { hairStyle: 'long', shirt: '#2a2a4a' });
const nRunner = npc('runner', 'Baagh runner', { shirt: '#141414', cap: '#8a1010' });
const nBikash = npc('bikash', 'Bikash', { shirt: '#3a3a3a', hairStyle: 'messy' });
const nCopKhadka = npc('khadka', 'Inspector Khadka', { shirt: '#2b3d6b', cap: '#1f2a44' });

const m = (id, ch, title, start, purpose, steps, o = {}) => ({ id, ch, title, start, purpose, steps, ...o });
export const CHAPTERS = ['', 'Galli No. 7', 'Turf War', 'Highway ka Raja', 'Bank ko Sapana', 'Seth ko Samrajya', 'Kalo Pani', 'Tal Nagar', 'Hawai Adda', 'Sahar Bandh', 'Mahanagar ko Raja'];

const OLD = [
  // ───────────── CHAPTER 1 — GALLI NO. 7 ─────────────
  m('m01', 1, 'Chaar Bhai', 'teashop', 'The four friends stand up to the Bhairav Gang.', [
    Sx({ time: 17 * 60, weather: 'clear' }, 'K|Same galli, same chiya, same problem.', 'N|Bhairav Gang again? They took Hari Kaka\'s whole week of earnings yesterday.', 'U|And they broke my phone repair stall. I am still angry. Also hungry.', 'A|I have run from their patrols my whole life. Now Bhairav owns the police too.', 'didi|Babu haru… they are coming. Go home, please.', 'K|No, Didi. Today we stay.'),
    F('teashop', 'street', 3, { text: 'Beat up the Bhairav collectors', label: 'Bhairav collectors', weapon: 'fists', radius: 7 }),
    S('didi|Hey Bhagwan… you actually did it.', 'N|They ran like goats, dai!', 'A|They will come back. With more people.', 'K|Then we need more people too. And money. And something better than our fists.', 'U|So we are a gang now? We need a name.', 'N|Chaar Bhai. Four brothers. Simple.', 'K|Chaar Bhai it is.'),
  ], { money: 300 }),
  m('m02', 1, 'Paisa Chahiyo', 'home_krish', 'Each of the four earns the first money — on their own.', [
    S('K|Rule one: a gang without money is just friends with bruises.', 'K|We split up. Everyone brings back something tonight.', 'A|I know a rich kid who leaves his car outside the mall. Easy.', 'U|There is an old ATM at Rastriya Bank with a lazy firewall.', 'N|I have a delivery job across town. Big tip, no questions.', 'K|And I collect what Bhairav\'s men owe the market. Go.'),
    SPLIT({
      krish: [T(nHari, 'market', ['hari|Krish babu? They took everything, the Bhairav boys.', 'K|Who has it now?', 'hari|Two of them drink at the corner every evening. Be careful.']), F('market:2', 'street', 2, { text: 'Take the money back from two Bhairav boys', weapon: 'fists' })],
      aalok: [STEAL('mall', 'home_krish', 'sports', { color: '#e8e8e8', text: 'Steal the white sports car at the mall', label: 'white sports car' })],
      kushal: [GO('bank', { text: 'Go to the ATM at Rastriya Bank' }), HOLD('bank', 'Hack the old ATM', 8, { prop: 'laptop', money: 400, done: 'ATM hacked: +Rs 400' })],
      niraj: [GO('buspark', { text: 'Pick up the package at the bus park' }), DR('dhaba', { text: 'Deliver it to the Highway Dhaba (on time!)', time: 150 })],
    }),
    GO('home_krish', { text: 'Meet back at the hideout', all: true, r: 14 }),
    S('N|Delivered. Big tip. I did not ask what was in the box.', 'U|ATM gave us four hundred. Small, but it is a start.', 'A|Nice car. Do not ask whose.', 'K|Good. Tomorrow we buy something real.'),
  ], { money: 500 }),
  m('m03', 1, 'Pahilo Banduk', 'lab', 'Buy the first guns — and use them right away.', [
    T(nThapa, 'lab', ['thapa|Krish. Your father bought his first gun from my father. Now you?', 'K|Four pistols. And ammo.', 'thapa|Bhairav will hear about this before you reach the door, you know.', 'K|Good. Let them hear.'], { inside: false }),
    S('thapa|…Hey. Too late. Look outside.', 'N|Ah. Bhairav heard.'),
    F('lab', 'bhairav', 5, { text: 'Fight off the Bhairav ambush', label: 'Bhairav gunmen', radius: 14 }),
    S('thapa|Hah! Not bad for beginners. From now on, my shop is open for Chaar Bhai.', 'K|Aim with right-click or LT. Shoot with left-click or RT. And never leave a brother behind.'),
  ], { give: { pistol: 48 }, unlock: 'pistol' }),
  m('m04', 1, 'Hafta Wapas', 'market', 'Take the market back, corner by corner.', [
    S('K|Bhairav collects "hafta" — protection money — from four places. Tonight they collect nothing.'),
    SPLIT({
      krish: [F('market:1', 'bhairav', 3, { text: 'Clear the Bhairav collectors at Asan Tole' })],
      aalok: [F('temple', 'bhairav', 3, { text: 'Clear the collectors at Bhairab Temple' })],
      kushal: [GO('bar', { text: 'Sneak into the Midnight Tongba Bar' }), HOLD('bar', 'Steal Bhairav\'s collection ledger', 6, { prop: 'laptop' })],
      niraj: [CHASE('buspark', 'fuel', { vtype: 'bike', color: '#7a1a1a', text: 'Stop the Bhairav money courier (ram or shoot his bike)', hp: 60 })],
    }),
    GO('teashop', { text: 'Regroup at Didi ko Chiya Pasal', all: true, r: 14 }),
    S('U|The ledger says Bhairav keeps everything at the old Pashmina factory.', 'K|Then that is where we finish this.'),
  ]),
  m('m05', 1, 'Bhairav ko Adda', 'teashop', 'Raid the Bhairav Gang\'s den and end them.', [
    AMB('factory', 'street', 2, { text: 'Drive to the Old Pashmina Factory with the crew' }),
    F('factory', 'bhairav', 4, { waves: [4, 5], boss: 'Bhairav Lama', text: 'Storm the factory', label: 'Bhairav Gang', radius: 12 }),
    S('K|It is over, Bhairav. The market is ours now.', 'A|Police will be here soon. Somebody heard all that.'),
    ESC(1),
    S('N|Galli No. 7 belongs to Chaar Bhai!', 'K|Asan Tole pays us now. And we protect it. That is the deal.'),
  ], { turf: 'market', unlock: 'lathi' }),
  m('m06', 1, 'Naya Naam', 'home_krish', 'Build the gang: a garage, a mechanic, a name on the walls.', [
    SPLIT({
      krish: [T(nDidi, 'teashop', ['didi|So now you are the big don of Galli No. 7, Krish babu?', 'K|Just your neighbour, Didi. If anyone troubles you, you tell me first.', 'didi|Hmph. Then your chiya is free. Forever.'])],
      aalok: [HOLD('buspark', 'Spray the Chaar Bhai tag', 4, { prop: 'box' }), HOLD('square', 'Spray the Chaar Bhai tag', 4, { prop: 'box' })],
      kushal: [HOLD('home_krish', 'Set up cameras at the hideout', 7, { prop: 'laptop' })],
      niraj: [T(nMech, 'workshop', ['mech|Niraj! You still owe me for that bike.', 'N|Better offer: work for us. Steady money.', 'mech|…Fine. But I get the good tools.']), STEAL('motors', 'workshop', 'van', { color: '#2b2f36', text: 'Steal a van for the crew from Ringroad Motors', label: 'black van' })],
    }),
    S('N|Everyone is talking about Chaar Bhai, dai. Even the police.'),
  ]),
  m('m07', 1, 'Pahilo Robbery', 'workshop', 'Rob the jewellery counter at Sagarmatha Mall.', [
    S('K|Mall jewellery counter. In, grab, out. Nobody gets hurt.', 'U|The alarm goes off after about ten seconds. I can slow it.', 'N|And I will have the van running.'),
    AMB('mall', 'baagh', 2, { text: 'Drive to Sagarmatha Mall' }),
    HOLD('mall', 'Empty the jewellery counter', 7, { prop: 'cash', alarm: { wanted: 2, faction: 'guard', n: 3, text: 'Alarm! Guards incoming!' }, alarmAt: 0.4 }),
    LOOT('mall', 3, 1500, { label: 'Grab the jewellery bags', spread: 4 }),
    ESC(2),
    DR('workshop', { text: 'Take the loot to the Chop Shop', clean: true }),
    S('N|Smooth like butter!', 'K|Fifteen hundred. Next time, more.'),
  ], { money: 800 }),
  m('m08', 1, 'Police ko Nazar', 'home_krish', 'The police start looking at Chaar Bhai. Cover the tracks.', [
    S('A|Inspector Khadka is asking about the mall. He is good. Too good.', 'K|Then we make him look somewhere else.'),
    SPLIT({
      krish: [TAIL(nCopKhadka, 'police', 'park', { text: 'Follow Inspector Khadka without being seen' })],
      aalok: [T(nKale, 'police', ['kale|Aalok sir… I mean, Aalok. What do you need?', 'A|Tell Khadka you saw Bhairav\'s leftovers at the mall. Nothing about us.', 'kale|For a price.', 'A|Always for a price.'])],
      kushal: [GO('news', { text: 'Get into the Mahanagar TV Station' }), HOLD('news', 'Delete the mall CCTV copy', 8, { prop: 'laptop', alarm: { faction: 'guard', n: 2, text: 'A guard spotted you!' }, alarmAt: 0.5 })],
      niraj: [DR('workshop', { text: 'Repaint the van at the Chop Shop', onFoot: false }), HOLD('workshop', 'Repaint the van', 6, { prop: 'box' })],
    }),
    S('N|Khadka went to the park and sat there feeding pigeons for an hour. He has nothing.'),
  ]),
  m('m09', 1, 'Kaalo Baagh ko Chetawani', 'teashop', 'The Kaalo Baagh gang notices — and attacks.', [
    Sx({ time: 21 * 60 }, 'didi|Babu… those black jackets came again. Not Bhairav. Worse.', 'K|Kaalo Baagh. Sher Bahadur\'s people.', 'N|They are coming. Lots of them!'),
    DEF('teashop', 60, 'baagh', { text: 'Protect Didi\'s tea shop', n: 3, every: 10, r: 22 }),
    S('A|They tested us. Next time they will not test.', 'K|Next time we go to them.'),
  ]),
  m('m10', 1, 'Galli ko Raja', 'teashop', 'Hit back: take out Chhepe, Kaalo Baagh\'s lieutenant.', [
    S('U|Chhepe runs Baagh\'s business at the bus park. Collects every evening.', 'K|Then this evening he collects us.'),
    AMB('buspark', 'baagh', 2, { text: 'Drive to the Central Bus Park' }),
    K('buspark', 'Chhepe', 'baagh', { guards: 4, flee: 'sedan', bossWeapon: 'smg', text: 'Take out Chhepe' }),
    ESC(2),
    S('K|The bus park is ours. Chapter one, done.', 'N|Chaar Bhai — the kings of the galli!', 'A|Kings of a galli. Sher Bahadur rules a whole district.', 'K|Then we take the district.'),
  ], { turf: 'buspark', money: 1200 }),

  // ───────────── CHAPTER 2 — TURF WAR ─────────────
  m('m11', 2, 'Teen Thau', 'home_krish', 'Hit Kaalo Baagh at four places at once.', [
    S('K|Sher Bahadur has eyes everywhere. So we hit everywhere — at the same time.'),
    SPLIT({
      krish: [F('temple', 'baagh', 4, { text: 'Take the Baagh corner at the temple' })],
      aalok: [F('square', 'baagh', 4, { text: 'Take the Baagh corner at Durbar Chowk' })],
      kushal: [HOLD('cargo', 'Plant a charge on the Baagh weapons crate', 7, { prop: 'bomb', alarm: { faction: 'baagh', n: 3 }, alarmAt: 0.6 })],
      niraj: [DES('fuel', 'bike', 3, { text: 'Destroy the Baagh bikes at the fuel depot', label: 'Baagh bikes' })],
    }),
    S('N|Sher Bahadur is on the phone screaming at everyone. Good sign.'),
  ], { turf: 'temple' }),
  m('m12', 2, 'Hathiyar ko Truck', 'home_krish', 'Hijack a Kaalo Baagh weapons truck.', [
    S('A|A Baagh truck full of guns leaves the fuel depot tonight.', 'K|Stop it, empty it, keep it.'),
    CHASE('fuel', 'motors', { vtype: 'truck', color: '#3a3a3a', text: 'Stop the weapons truck', hp: 140 }),
    F('motors:1', 'baagh', 5, { text: 'Fight the truck escort' }),
    LOOT('motors:1', 4, 600, { label: 'Take the gun crates', prop: 'box' }),
    S('U|SMGs. Real ones.', 'K|Now it is a war.'),
  ], { unlock: 'smg', give: { smg: 90 } }),
  m('m13', 2, 'Sutra', 'teashop', 'Find out where Sher Bahadur keeps his money.', [
    SPLIT({
      krish: [T(nKale, 'park', ['kale|Sher keeps cash at Club Neon. Upstairs safe.', 'K|Guards?', 'kale|Many. And Rojina, the bartender, hates him.'])],
      aalok: [T(nRojina, 'club', ['rojina|You are the Chaar Bhai boys? Sher owes me three months of pay.', 'A|Help us and you get six.', 'rojina|Back door is open after midnight.'])],
      kushal: [HOLD('club', 'Clone the club\'s alarm signal', 6, { prop: 'laptop' })],
      niraj: [F('village', 'baagh', 3, { text: 'Rescue Kale\'s brother from Baagh thugs at the village' })],
    }),
    GO('teashop', { text: 'Regroup at the tea shop', all: true, r: 16 }),
  ]),
  m('m14', 2, 'Club Neon', 'teashop', 'Rob Sher Bahadur\'s club safe.', [
    Sx({ time: 0 }, 'K|Midnight. Rojina left the back door open.'),
    AMB('club', 'baagh', 2, { text: 'Drive to Club Neon' }),
    GO('club', { text: 'Go into the club', inside: true, r: 8 }),
    HOLD('club', 'Crack Sher\'s safe', 10, { inside: true, prop: 'safe', alarm: { faction: 'baagh', n: 5, text: 'Sher\'s men! Fight!' }, alarmAt: 0.5 }),
    F('club', 'baagh', 4, { text: 'Fight your way out', inside: false }),
    ESC(2),
    DR('home_krish', { text: 'Bring the money to the hideout', clean: true }),
  ], { money: 3000 }),
  m('m15', 2, 'Badla', 'home_krish', 'Kaalo Baagh strikes back at everyone\'s home at once.', [
    S('N|Dai! There are black jackets outside my flat!', 'U|Mine too!', 'A|Mine as well. They planned this.', 'K|Everyone defend your own place. Then we meet.'),
    SPLIT({
      krish: [DEF('home_krish', 40, 'baagh', { text: 'Defend the hideout', n: 2, every: 9, max: 4 })],
      aalok: [DEF('home_aalok', 40, 'baagh', { text: 'Defend your flat', n: 2, every: 9, max: 4 })],
      kushal: [DEF('home_kushal', 40, 'baagh', { text: 'Defend your den', n: 2, every: 9, max: 4 })],
      niraj: [DEF('home_niraj', 40, 'baagh', { text: 'Defend your garage flat', n: 2, every: 9, max: 4 })],
    }),
    S('N|Everyone alive? Good. Sher made his last mistake.'),
  ]),
  m('m16', 2, 'Highway Dakaiti', 'workshop', 'Rob a cash van on the highway.', [
    S('U|A cash van drives from the bank to the dhaba every Friday. Armoured but slow.', 'N|Slow is my favourite speed to chase.'),
    CHASE('bank', 'dhaba', { vtype: 'van', color: '#c8c8c0', text: 'Stop the cash van', hp: 160 }),
    F('dhaba:1', 'guard', 3, { text: 'Deal with the guards', radius: 8 }),
    LOOT('dhaba:1', 4, 4000, { label: 'Grab the cash bags', prop: 'bag' }),
    ESC(3),
  ], { money: 1500 }),
  m('m17', 2, 'Paisa Dhune', 'home_krish', 'Launder the money so the police can\'t follow it.', [
    SPLIT({
      krish: [AMB('dhaba', 'baagh', 2, { text: 'Drive the cash to the Highway Dhaba' }), T(nSmug, 'dhaba', ['smug|Clean money for dirty money, ten percent.', 'K|Five.', 'smug|…Seven. Final.'])],
      aalok: [T(nDhakal, 'police', ['dhakal|Aalok Shah. The kid who used to run from my patrols. Now a gangster.', 'A|You were always one, SP sahib. I just stopped running.', 'dhakal|Envelope on my desk every month and I see nothing.'])],
      kushal: [HOLD('bank', 'Hack the bank records', 8, { prop: 'laptop' })],
      niraj: [T(nHari, 'mall', ['hari|A shop in the mall, in my name? For Chaar Bhai, anything.', 'N|Clean business, Kaka. Momo shop.'])],
    }),
  ], { money: 2000 }),
  m('m18', 2, 'Baagh ko Ghar', 'home_krish', 'Assault Kaalo Baagh\'s warehouse at the docks.', [
    AMB('cargo', 'baagh', 2, { text: 'Drive to Trishul Cargo Docks' }),
    F('cargo', 'baagh', 5, { waves: [5, 6], text: 'Take the docks', label: 'Kaalo Baagh', radius: 16 }),
    DES('cargo:1', 'truck', 2, { text: 'Destroy Baagh\'s supply trucks', label: 'trucks' }),
    ESC(2),
  ], { turf: 'cargo' }),
  m('m19', 2, 'Sher ko Jaal', 'teashop', 'Set the trap for Sher Bahadur.', [
    SPLIT({
      krish: [GO('bridge', { text: 'Scout the Kaligandaki Bridge' }), F('bridge', 'baagh', 3, { text: 'Clear Sher\'s lookouts at the bridge' })],
      aalok: [STEAL('club', 'workshop', 'suv', { color: '#101010', text: 'Steal Sher\'s black SUV', label: 'black SUV', guards: 2 })],
      kushal: [HOLD('hotel', 'Plant a tracker in Sher\'s hotel room', 6, { prop: 'laptop' })],
      niraj: [TAIL(nRunner, 'club', 'square', { text: 'Follow Sher\'s runner' })],
    }),
    S('U|Tracker is live. Sher thinks he is meeting Bhairav\'s old boys at the club.', 'K|He will meet us instead.'),
  ]),
  m('m20', 2, 'Sher Bahadur', 'teashop', 'End Kaalo Baagh: take out Sher Bahadur.', [
    AMB('club', 'baagh', 2, { text: 'Drive to Club Neon' }),
    F('club:1', 'baagh', 5, { text: 'Break through Sher\'s guards' }),
    K('club', 'Sher Bahadur', 'baagh', { guards: 3, flee: 'sports', bossWeapon: 'shotgun', hp: 160, text: 'Take out Sher Bahadur' }),
    ESC(3),
    S('K|Kaalo Baagh is finished. The east side is ours.', 'A|Now the big players will notice us. The police chief. The bankers.', 'N|Good. I want to meet a banker. Up close. With a bag.'),
  ], { turf: 'club', unlock: 'shotgun', give: { shotgun: 24 }, money: 4000 }),

  // ───────────── CHAPTER 3 — BANK KO SAPANA ─────────────
  m('m21', 3, 'SP Dhakal', 'police', 'The police chief wants his share.', [
    T(nDhakal, 'police', ['dhakal|Chaar Bhai. You cleaned out Bhairav and Baagh. Impressive.', 'K|What do you want, SP sahib?', 'dhakal|Thirty percent. Of everything. Or my boys start shooting.', 'K|We will think about it.', 'dhakal|Think fast. Here is a little reminder.'], { inside: false }),
    ESC(2, { text: 'Lose Dhakal\'s "reminder"' }),
    S('A|He sent his own patrols after us. On his own word.', 'K|Then he needs to be on our leash. Not the other way round.'),
  ]),
  m('m22', 3, 'Heist Prep: Naksa', 'home_krish', 'Plan the Rastriya Bank heist.', [
    S('U|Rastriya Bank. Vault in the basement. Thirty crore on a Friday.', 'K|Then we prepare like it is a wedding.'),
    SPLIT({
      krish: [T(nBanker, 'hotel', ['banker|Who— what do you want?', 'K|The vault plans, Manager-ji. And your silence.', 'banker|In… in my briefcase. Take it!']), LOOT('hotel', 1, 0, { label: 'Take the vault blueprints', prop: 'bag', text: 'Grab the blueprints' })],
      aalok: [LOOT('mall', 3, 0, { label: 'Take a guard uniform', prop: 'bag', text: 'Steal security uniforms at the mall' })],
      kushal: [T(nMech, 'workshop', ['mech|A thermal drill? You want to drill a mountain?', 'U|A vault. Same thing.']), HOLD('workshop', 'Build the thermal drill', 8, { prop: 'box' })],
      niraj: [STEAL('motors', 'home_krish', 'sports', { color: '#1a1a1a', text: 'Steal a fast getaway car', label: 'black sports car' })],
    }),
  ]),
  m('m23', 3, 'Heist Prep: Hathiyar', 'home_krish', 'Rifles, a van and a way in.', [
    SPLIT({
      krish: [F('factory', 'street', 5, { text: 'Clear the factory squatters for the new safehouse' })],
      aalok: [STEAL('police', 'home_krish', 'van', { color: '#e8e8e8', text: 'Steal an armoured police van', label: 'police van', guards: 2, faction: 'police' })],
      kushal: [HOLD('news', 'Plant a power-cut virus at the TV station', 8, { prop: 'laptop' })],
      niraj: [T(nSmug, 'dhaba', ['smug|Rifles. Thirty. Military grade.', 'N|Put it on Krish dai\'s tab.']), LOOT('dhaba', 3, 0, { label: 'Load the rifle crates', prop: 'box' })],
    }),
    S('K|Everything is ready. Tomorrow, the bank.'),
  ], { unlock: 'rifle', give: { rifle: 90 } }),
  m('m24', 3, 'Rastriya Bank Heist', 'home_krish', 'The big one: rob the Rastriya Bank vault.', [
    Sx({ time: 10 * 60 }, 'K|Masks on. Nobody shoots a civilian. Kushal drills, we hold the floor, Niraj drives.', 'N|I was born for this.'),
    AMB('bank', 'police', 2, { text: 'Drive to Rastriya Bank' }),
    HOLD('bank', 'Drill the vault (stay close!)', 14, { prop: 'safe', alarm: { wanted: 3, faction: 'guard', n: 4, text: 'Silent alarm tripped! Police on the way!' }, alarmAt: 0.25 }),
    LOOT('bank', 6, 12000, { label: 'Fill the bags', prop: 'bag', spread: 5 }),
    F('bank:1', 'swat', 4, { waves: [4, 5], text: 'Fight off the armed police', label: 'armed police' }),
    ESC(4, { text: 'Escape the city-wide manhunt' }),
    DR('farm', { text: 'Hide the money at Basnet Farm', clean: true }),
    S('U|Twelve thousand on us, crores in the bags. I need to sit down.', 'K|Chaar Bhai just robbed the biggest bank in Mahanagar.'),
  ], { money: 6000 }),
  m('m25', 3, 'Bhaagnu', 'farm', 'After the heist: everybody covers a different track.', [
    SPLIT({
      krish: [AMB('cabin', 'police', 2, { text: 'Drive the money up to the hills' }), HOLD('cabin', 'Hide the money', 5, { prop: 'bag' })],
      aalok: [T(nKale, 'police', ['kale|The police think it was a foreign crew. Your rumour worked.', 'A|Keep it that way.'])],
      kushal: [HOLD('news', 'Wipe the city cameras', 8, { prop: 'laptop', alarm: { faction: 'guard', n: 2 }, alarmAt: 0.5 })],
      niraj: [DES('bridge', 'sports', 1, { text: 'Burn the getaway car under the bridge', label: 'getaway car' })],
    }),
  ]),
  m('m26', 3, 'Casino Raat', 'home_krish', 'Rob the Royal Casino\'s vault.', [
    Sx({ time: 22 * 60 }, 'K|Royal Casino. Owned by somebody called Seth Jagat. Nobody knows his face.', 'A|Everybody knows his money though.'),
    AMB('hotel', 'police', 2, { text: 'Drive to the Royal Casino Hotel' }),
    GO('hotel', { inside: true, text: 'Go into the casino', r: 8 }),
    HOLD('hotel', 'Crack the casino vault', 10, { inside: true, prop: 'safe', alarm: { faction: 'seth', n: 5, text: 'Syndicate guards!' }, alarmAt: 0.4 }),
    LOOT('hotel', 4, 5000, { inside: true, label: 'Grab the chips and cash', prop: 'cash' }),
    F('hotel', 'seth', 4, { text: 'Shoot your way out' }),
    ESC(3),
  ], { money: 3000 }),
  m('m27', 3, 'Syndicate ko Sandesh', 'teashop', 'Seth Jagat\'s Syndicate answers — everywhere.', [
    SPLIT({
      krish: [DEF('market', 45, 'seth', { text: 'Defend Asan Tole market', n: 2, every: 9, max: 5 })],
      aalok: [DEF('teashop', 45, 'seth', { text: 'Defend Didi\'s tea shop', n: 2, every: 9, max: 5 })],
      kushal: [F('buspark', 'seth', 5, { text: 'Push the Syndicate out of the bus park' })],
      niraj: [CHASE('square', 'hospital', { vtype: 'suv', color: '#101010', text: 'Chase down the Syndicate car', hp: 110 })],
    }),
    S('N|They wore suits, dai. Suits! Who robs a market in a suit?', 'N|Seth Jagat\'s men do.'),
  ]),
  m('m28', 3, 'Armoured Convoy', 'home_krish', 'Hit Seth\'s armoured convoy.', [
    DES('fuel', 'suv', 2, { text: 'Destroy the convoy escorts', guards: 4, faction: 'seth', label: 'escort SUVs' }),
    STEAL('fuel:1', 'farm', 'van', { color: '#4a4a52', text: 'Steal the armoured van', label: 'armoured van' }),
  ], { money: 4000 }),
  m('m29', 3, 'Dhakal ko Daag', 'home_krish', 'Collect dirt on SP Dhakal.', [
    SPLIT({
      krish: [HOLD('hotel', 'Record Dhakal\'s meeting with Seth\'s men', 8, { prop: 'laptop' })],
      aalok: [HOLD('police', 'Steal Dhakal\'s private file', 7, { prop: 'box', alarm: { faction: 'police', n: 3, text: 'Officers! Get out!' }, alarmAt: 0.6 }), ESC(1)],
      kushal: [HOLD('news', 'Hack Dhakal\'s phone', 7, { prop: 'laptop' })],
      niraj: [TAIL(nKale, 'police', 'bar', { text: 'Follow Dhakal\'s bag-man' })],
    }),
    S('U|Dhakal works for Seth Jagat. And Seth… works for someone even higher.', 'K|Higher than Seth?', 'U|The money ends at Nagar Bhawan. The President\'s office.'),
  ]),
  m('m30', 3, 'Dhakal ko Anta', 'teashop', 'Dhakal betrays the crew. End him.', [
    S('A|Dhakal found out. He is coming with everything he has.'),
    DEF('teashop', 50, 'police', { text: 'Survive Dhakal\'s raid', n: 3, every: 9, max: 6 }),
    K('farm', 'SP Dhakal', 'police', { guards: 4, flee: 'police', bossWeapon: 'smg', hp: 150, text: 'Take out SP Dhakal at the farm' }),
    ESC(3),
    S('K|No more crooked chief. The police are leaderless.', 'A|For now. The President will send someone worse.'),
  ], { money: 3000 }),

  // ───────────── CHAPTER 4 — SETH KO SAMRAJYA ─────────────
  m('m31', 4, 'Chaar Disha', 'home_krish', 'Hit Seth Jagat\'s four business fronts at once.', [
    SPLIT({
      krish: [F('hotel', 'seth', 5, { text: 'Take the Royal Casino Hotel' })],
      aalok: [F('mall', 'seth', 5, { text: 'Take Seth\'s shops at the mall' })],
      kushal: [HOLD('cargo', 'Plant charges on Seth\'s shipping office', 8, { prop: 'bomb', alarm: { faction: 'seth', n: 3 }, alarmAt: 0.5 })],
      niraj: [DES('fuel', 'truck', 2, { text: 'Blow up Seth\'s fuel tankers', label: 'tankers' })],
    }),
  ], { turf: ['hotel', 'mall'] }),
  m('m32', 4, 'Seth ko Bhanja', 'home_krish', 'Grab Seth\'s nephew and make Seth come out.', [
    AMB('club', 'seth', 2, { text: 'Drive to Club Neon' }),
    F('club', 'seth', 5, { text: 'Take out the nephew\'s bodyguards' }),
    T(nBikash, 'club', ['bikash|Wait, wait! I am just the nephew\'s friend! Bikash!', 'K|Then you are coming too.', 'bikash|I can help! I know Seth\'s places!'], { keep: true }),
    ESC(2),
    DR('farm', { text: 'Bring them to Basnet Farm', clean: true }),
  ]),
  m('m33', 4, 'Media War', 'home_krish', 'Take over the TV station and tell the city the truth.', [
    SPLIT({
      krish: [F('news', 'seth', 5, { text: 'Clear Seth\'s men from the TV station' })],
      aalok: [HOLD('news:1', 'Patch into the broadcast', 7, { prop: 'laptop' })],
      kushal: [STEAL('news:2', 'home_krish', 'van', { color: '#e8e8e8', text: 'Steal the outside-broadcast van', label: 'TV van' })],
      niraj: [LOOT('buspark', 4, 0, { label: 'Drop leaflets', prop: 'box', text: 'Drop the "Seth is a thief" leaflets' })],
    }),
    T(nJourno, 'news', ['journo|You are criminals. But what you showed tonight… it is all true.', 'K|Then print it, Sunita-ji.']),
  ]),
  m('m34', 4, 'Kalo Dhan ko Godam', 'home_krish', 'Burn Seth\'s black-money warehouse.', [
    AMB('factory', 'seth', 2, { text: 'Drive to the old factory' }),
    F('factory', 'seth', 5, { waves: [5, 5], text: 'Take the warehouse' }),
    HOLD('factory', 'Set the black money on fire', 6, { prop: 'bag' }),
    ESC(3),
  ], { money: 2000 }),
  m('m35', 4, 'Gaddar', 'teashop', 'Bikash was a spy. Niraj is taken — everyone acts at once.', [
    S('U|Niraj is not answering. His bike is at the bus park, but no Niraj.', 'K|Bikash. Bikash was Seth\'s man.', 'A|He took Niraj to the farm. Hurry!'),
    SPLIT({
      krish: [F('dhaba', 'seth', 5, { text: 'Beat the farm location out of Seth\'s men at the dhaba' })],
      aalok: [T(nRojina, 'bar', ['rojina|Bikash drinks here. He said "the old barn, by the river".', 'A|Thank you, Rojina.'])],
      kushal: [HOLD('hotel', 'Track Bikash\'s phone', 7, { prop: 'laptop' })],
      niraj: [DEF('farm', 45, 'seth', { text: 'Break free and hold out in the barn!', n: 2, every: 10, max: 4, r: 30 })],
    }),
  ]),
  m('m36', 4, 'Niraj lai Bachau', 'farm', 'Get Niraj out and get away.', [
    F('farm', 'seth', 5, { waves: [5, 5], text: 'Clear the farm', boss: 'Bikash' }),
    S('N|Took you long enough, dai.', 'K|You are alive. That is all that matters.', 'N|And hungry. Very, very hungry.'),
    ESC(3),
    DR('home_krish', { text: 'Bring Niraj home', clean: true }),
  ]),
  m('m37', 4, 'Seth ko Paisa', 'home_krish', 'Drain Seth Jagat dry from four directions.', [
    SPLIT({
      krish: [HOLD('hotel', 'Empty Seth\'s private safe', 9, { prop: 'safe', alarm: { faction: 'seth', n: 4 }, alarmAt: 0.4 }), F('hotel', 'seth', 2, { text: 'Deal with the last guards' })],
      aalok: [STEAL('motors', 'workshop', 'truck', { color: '#c8a030', text: 'Steal Seth\'s gold truck', label: 'gold truck', guards: 3, faction: 'seth' })],
      kushal: [HOLD('bank', 'Transfer Seth\'s accounts', 10, { prop: 'laptop' })],
      niraj: [DES('motors:2', 'sports', 3, { text: 'Wreck Seth\'s car collection', label: 'sports cars' })],
    }),
  ], { money: 8000 }),
  m('m38', 4, 'Pahad ko Ambush', 'home_krish', 'Ambush Seth\'s convoy on the mountain road.', [
    DR('viewpoint', { text: 'Get to the mountain road above the city' }),
    DES('viewpoint', 'suv', 3, { guards: 5, faction: 'seth', text: 'Destroy Seth\'s convoy', label: 'convoy SUVs' }),
    F('viewpoint', 'seth', 4, { text: 'Finish the survivors' }),
  ], { unlock: 'sniper', give: { sniper: 20 } }),
  m('m39', 4, 'Antim Chetawani', 'home_krish', 'The President\'s men send a warning. The crew prepares.', [
    SPLIT({
      krish: [T(nAide, 'hall', ['aide|The President is a patient man, Mr. Sapkota. Leave Seth alone and you may keep your little galli.', 'K|Tell the President the galli is getting bigger.'])],
      aalok: [LOOT('police', 3, 0, { label: 'Take City Guard uniforms', prop: 'bag', text: 'Steal City Guard uniforms' })],
      kushal: [HOLD('hotel', 'Copy the Nagar Bhawan access cards', 8, { prop: 'laptop' })],
      niraj: [STEAL('hall:1', 'workshop', 'truck', { color: '#4a5a3a', text: 'Steal a City Guard truck', label: 'City Guard truck', guards: 3, faction: 'army' })],
    }),
  ]),
  m('m40', 4, 'Seth Jagat', 'home_krish', 'Take out Seth Jagat at his hill villa.', [
    DR('cabin', { text: 'Drive up to Seth\'s hill villa' }),
    F('cabin:1', 'seth', 5, { waves: [5, 4], text: 'Break through the villa guards' }),
    K('cabin', 'Seth Jagat', 'seth', { guards: 3, flee: 'suv', bossWeapon: 'rifle', hp: 200, text: 'Take out Seth Jagat' }),
    S('K|The Syndicate is gone. Their money, their hotels, their shops — ours.', 'A|One man is left above us.', 'U|The President. Rudra Pratap Kunwar.'),
  ], { turf: ['hotel', 'factory'], money: 10000 }),

  // ───────────── CHAPTER 5 — MAHANAGAR KO RAJA ─────────────
  m('m41', 5, 'Rastrapati ko Sandesh', 'home_krish', 'President Kunwar declares war on Chaar Bhai.', [
    S('N|Dai, the TV… the President is talking about us.', 'K|What does he say?', 'N|"Chaar Bhai are terrorists. The City Guard will end them by tomorrow."', 'A|He is sending the army into the streets.', 'K|Then the streets will fight back.'),
    ESC(3, { text: 'Escape the City Guard sweep' }),
  ]),
  m('m42', 5, 'Sahar Bandh', 'home_krish', 'Prepare the whole city for the uprising.', [
    SPLIT({
      krish: [T(nKale, 'buspark', ['kale|Every gang left in the city wants in, Krish dai. They hate Kunwar more than they fear you.', 'K|Then tonight, everyone fights together.'])],
      aalok: [T(nGuard, 'police', ['gcap|You want me to turn my men around? Against the President?', 'A|He has not paid you in four months, Captain.', 'gcap|…Half my company will stand down. Half.'])],
      kushal: [HOLD('news', 'Hack the city traffic lights', 8, { prop: 'laptop', alarm: { faction: 'army', n: 3 }, alarmAt: 0.6 })],
      niraj: [STEAL('motors', 'home_krish', 'suv', { color: '#20242a', text: 'Steal an armoured SUV', label: 'armoured SUV' })],
    }),
  ]),
  m('m43', 5, 'Police HQ Kabja', 'home_krish', 'Capture the Police Headquarters.', [
    AMB('police', 'army', 2, { text: 'Drive to the Police HQ' }),
    F('police', 'swat', 5, { waves: [5, 5, 6], boss: 'Commander Thakuri', text: 'Capture the Police HQ', label: 'armed police' }),
    S('A|I used to work in that building. Now we own it.'),
  ], { turf: 'police', money: 5000 }),
  m('m44', 5, 'Sanchar', 'home_krish', 'Cut the President\'s communications.', [
    SPLIT({
      krish: [F('news', 'army', 5, { text: 'Take the TV station from the City Guard' })],
      aalok: [F('buspark', 'army', 5, { text: 'Hold the bus park against the City Guard' })],
      kushal: [HOLD('hospital', 'Cut the city radio relay', 9, { prop: 'laptop', alarm: { faction: 'army', n: 3 }, alarmAt: 0.5 })],
      niraj: [DES('fuel', 'truck', 3, { text: 'Destroy the City Guard fuel trucks', label: 'fuel trucks' })],
    }),
  ], { turf: 'news' }),
  m('m45', 5, 'Sarkari Khajana', 'home_krish', 'Rob the City Treasury to pay for the war.', [
    AMB('bank', 'army', 2, { text: 'Drive to the Treasury vault at Rastriya Bank' }),
    HOLD('bank', 'Blow the treasury vault', 12, { prop: 'safe', alarm: { wanted: 4, faction: 'army', n: 5, text: 'City Guard incoming!' }, alarmAt: 0.3 }),
    LOOT('bank', 6, 20000, { label: 'Take the treasury gold', prop: 'bag' }),
    DEF('bank', 45, 'army', { text: 'Hold the bank until the gold is loaded', n: 3, every: 8, max: 7 }),
    ESC(4),
  ], { money: 15000, turf: 'bank' }),
  m('m46', 5, 'Turf Bachau', 'home_krish', 'The City Guard counter-attacks everything at once.', [
    SPLIT({
      krish: [DEF('market', 50, 'army', { text: 'Defend Asan Tole', n: 2, every: 8, max: 5 })],
      aalok: [DEF('police', 50, 'army', { text: 'Defend the Police HQ', n: 2, every: 8, max: 5 })],
      kushal: [DEF('club', 50, 'army', { text: 'Defend Club Neon', n: 2, every: 8, max: 5 })],
      niraj: [DEF('cargo', 50, 'army', { text: 'Defend the docks', n: 2, every: 8, max: 5 })],
    }),
  ]),
  m('m47', 5, 'Pul ko Ladai', 'home_krish', 'Battle for the Kaligandaki Bridge.', [
    AMB('bridge', 'army', 2, { text: 'Drive to the Kaligandaki Bridge' }),
    F('bridge', 'army', 6, { waves: [6, 6], text: 'Take the bridge', radius: 14 }),
    DES('bridge:1', 'truck', 2, { text: 'Destroy the armoured trucks', label: 'armoured trucks' }),
  ], { turf: 'bridge' }),
  m('m48', 5, 'Antim Tayari', 'home_krish', 'Final preparations for the palace assault.', [
    SPLIT({
      krish: [F('hall:2', 'army', 4, { text: 'Take out the palace watch post' })],
      aalok: [HOLD('hotel', 'Steal the President\'s schedule', 7, { prop: 'laptop' })],
      kushal: [HOLD('hall:1', 'Plant charges on the palace gate', 8, { prop: 'bomb', alarm: { faction: 'army', n: 4 }, alarmAt: 0.5 })],
      niraj: [STEAL('police', 'square', 'truck', { color: '#4a5a3a', text: 'Bring an armoured truck to Durbar Chowk', label: 'armoured truck' })],
    }),
    S('K|Tomorrow, Nagar Bhawan.', 'N|Tomorrow, momo at the palace.', 'U|Finally someone said something smart.'),
  ]),
  m('m49', 5, 'Nagar Bhawan Assault', 'square', 'Storm the President\'s palace.', [
    Sx({ time: 5 * 60 + 30, weather: 'clear' }, 'K|Ten years ago we were four boys drinking chiya in Galli No. 7.', 'K|Today, we finish what Bhairav, Sher and Seth started. The city goes back to its people.'),
    AMB('hall', 'army', 2, { text: 'Drive to Nagar Bhawan' }),
    F('hall', 'army', 6, { waves: [6, 6, 7], text: 'Break into the palace grounds', radius: 16 }),
    DEF('hall', 45, 'army', { text: 'Hold the gate while Kushal opens it', n: 3, every: 7, max: 7 }),
  ]),
  m('m50', 5, 'Mahanagar ko Raja', 'hall', 'Face President Kunwar.', [
    K('hall', 'President Kunwar', 'army', { guards: 6, flee: 'suv', bossWeapon: 'rifle', hp: 320, text: 'Take out President Rudra Pratap Kunwar' }),
    ESC(3, { text: 'Lose the last of the City Guard' }),
    GO('square', { text: 'Meet the crew at Durbar Chowk', all: true, r: 18 }),
    Sx({ time: 7 * 60 }, 'U|It is quiet. The whole city is… quiet.', 'A|The Guard captain says his men will follow whoever pays them. That is us now.', 'N|So what are we now, dai? Gangsters? Kings?', 'K|We are Chaar Bhai. Same as in Galli No. 7.', 'K|But now, nobody takes from Didi. Nobody takes from Hari Kaka. Nobody takes from this city again.', 'N|…And momo? Who is buying the momo?', 'K|Today, Niraj. Today, I am buying.'),
  ], { turf: 'hall', money: 25000, ending: () => 'raja' }),
];

// side jobs: short, replayable-style work in the city

// people met out in Greater Mahanagar
const nElder = npc('elder', 'Ba (village elder)', { topi: '#8a6a3a', beard: true, height: 0.94 });
NPC_NAMES.Kunwar = 'President Kunwar';
NPC_NAMES.mrx = 'Mr. X (phone)'; NPC_NAMES.meera = 'Meera Thapa';
const nGanesh = npc('ganesh', 'Ganesh Rana (truck mafia)', { shirt: '#5a4a3a', beard: true, build: 1.3 });
const nTollman = npc('tollman', 'Toll clerk', { shirt: '#c8a030', cap: '#2a2a2a' });
const nRacer = npc('racer', 'Bullet Bikram (racer)', { shirt: '#c83a2a', hairStyle: 'messy' });
const nLawyer = npc('lawyer', 'Advocate Koirala', { shirt: '#1c1c22', glasses: true });
const nWarden = npc('warden', 'Jailer Bista', { shirt: '#4a4a52', cap: '#2a2a30', build: 1.2 });
const nInmate = npc('inmate', 'Old inmate Kancha', { shirt: '#c8a070', beard: true });
const nBoatman = npc('boatman', 'Machhindra (boatman)', { shirt: '#3a6a8a', topi: '#8a3a3a' });
const nJalpari = npc('jalpari', 'Rekha "Jalpari"', { hairStyle: 'long', shirt: '#1a4a5a' });
const nPilot = npc('pilot', 'Captain Shrestha (pilot)', { shirt: '#e8e8e8', cap: '#1a2a4a' });
const nCustoms = npc('customs', 'Customs officer Lama', { shirt: '#4a5a6a', cap: '#2a3a4a' });
const nGeneral = npc('general', 'General Adhikari', { shirt: '#4a5a3a', cap: '#3a4a2a', build: 1.2 });

// ───────────── CHAPTER 3 — HIGHWAY KA RAJA ─────────────
const HW = [
  m('h01', 3, 'Highway Bazaar', 'home_krish', 'The crew looks beyond the city: the highways.', [
    S('N|Dai, every truck that enters Mahanagar pays Ganesh Rana at the Highway Bazaar. Every single one.', 'K|Then the highway is the next street we take.', 'U|Ganesh has forty trucks and a hundred drivers. And guns.', 'A|And a toll plaza that is not even legal.'),
    AMB('bazaar', 'street', 2, { text: 'Drive out to the Highway Bazaar', amb: { label: 'Ganesh\'s bikers are on you!' } }),
    T(nGanesh, 'bazaar', ['ganesh|City boys on my highway. You know what happens to city boys here?', 'K|They take over?', 'ganesh|They disappear. Boys — show them the highway.']),
    F('bazaar', 'street', 6, { text: 'Fight Ganesh\'s drivers', radius: 14 }),
    CARF('street', 2, { text: 'Ganesh sends cars after you — take them out' }),
  ], { money: 2500 }),
  m('h02', 3, 'Toll ko Paisa', 'workshop', 'Rob Ganesh\'s illegal toll plaza.', [
    SPLIT({
      krish: [AMB('toll', 'street', 1, { text: 'Drive to the toll plaza' }), F('toll', 'street', 4, { text: 'Clear the toll booth guards' })],
      aalok: [T(nTollman, 'toll', ['tollman|Sir, I only collect! The money goes to Ganesh every night!', 'A|Tonight it goes somewhere else. Open the box.']), LOOT('toll', 3, 1800, { label: 'Take the toll cash', prop: 'bag' })],
      kushal: [HOLD('toll:1', 'Cut the toll camera feed', 6, { prop: 'laptop' })],
      niraj: [DES('fuel', 'truck', 2, { text: 'Burn Ganesh\'s fuel trucks at the depot', label: 'fuel trucks' })],
    }),
    ESC(2),
  ], { money: 2000 }),
  m('h03', 3, 'Bullet Bikram', 'buspark', 'Win a street race to recruit the best biker in the valley.', [
    T(nRacer, 'buspark', ['racer|You want my riders? Beat me to the airport road. Lose, and you buy my bikes new tyres.', 'N|Deal. Dai, hold my momo.']),
    DR('airport', { text: 'RACE! Beat Bikram to the airport road', time: 170, r: 25 }),
    S('racer|…Hah! Nobody has beaten me in three years. My riders are yours, Chaar Bhai.', 'N|Told you. Shortcuts.'),
  ], { money: 1500 }),
  m('h04', 3, 'Truck Hijack', 'workshop', 'Steal Ganesh\'s cargo trucks on the move.', [
    CHASE('bazaar', 'warehouse2', { vtype: 'truck', color: '#d88a2a', text: 'Stop Ganesh\'s cargo truck on the highway', hp: 150 }),
    F('warehouse2', 'street', 5, { text: 'Fight the truck escort at the freight yard' }),
    STEAL('warehouse2:1', 'workshop', 'truck', { color: '#d88a2a', text: 'Drive a stolen truck to the Chop Shop', label: 'cargo truck', clean: true }),
  ], { money: 3000 }),
  m('h05', 3, 'Freight Yard', 'home_krish', 'Hit Ganesh\'s freight yard from four sides.', [
    SPLIT({
      krish: [F('warehouse2', 'street', 5, { text: 'Storm the yard office' })],
      aalok: [STEAL('warehouse2:1', 'home_krish', 'van', { color: '#e8e8e0', text: 'Steal the yard\'s cash van', label: 'cash van', guards: 2, faction: 'street' })],
      kushal: [HOLD('warehouse2:2', 'Wipe Ganesh\'s shipping records', 8, { prop: 'laptop', alarm: { faction: 'street', n: 3 }, alarmAt: 0.5 })],
      niraj: [DES('warehouse2:3', 'truck', 2, { text: 'Wreck the trucks at the loading bay', label: 'trucks' })],
    }),
  ], { turf: 'warehouse2', money: 2500 }),
  m('h06', 3, 'Highway Ambush', 'workshop', 'Ganesh strikes back on the ring highway.', [
    AMB('bazaar', 'street', 3, { text: 'Drive the crew to the bazaar for "peace talks"', amb: { label: 'It\'s a trap! Cars behind you!', alert: 'AMBUSH! Ganesh\'s cars are behind you!' } }),
    F('bazaar:1', 'street', 6, { text: 'Fight your way out of the trap' }),
    S('A|Peace talks. Of course.', 'K|Then no more talks.'),
  ]),
  m('h07', 3, 'Escort Bikram', 'buspark', 'Protect Bikram\'s bike convoy delivering guns.', [
    ESCORT('buspark', 'bazaar', { vtype: 'van', label: 'gun van', faction: 'street', cars: 3, text: 'Protect Bikram\'s gun van to the Highway Bazaar' }),
    S('racer|Delivered! Ganesh\'s men will be holding sticks against rifles now.'),
  ], { money: 2000, unlock: 'smg' }),
  m('h08', 3, 'Ganesh ko Ghar', 'home_krish', 'Find Ganesh\'s farmhouse.', [
    SPLIT({
      krish: [TAIL(nRunner, 'bazaar', 'farmhouse', { text: 'Follow Ganesh\'s accountant from the bazaar' })],
      aalok: [T(nKale, 'suburbs', ['kale|Ganesh sleeps at the Thapa farmhouse, south. Ten guards.', 'A|Only ten?'])],
      kushal: [HOLD('news', 'Track Ganesh\'s phone', 7, { prop: 'laptop' })],
      niraj: [STEAL('bazaar:1', 'workshop', 'suv', { color: '#5a4a3a', text: 'Steal Ganesh\'s SUV to get through his gate', label: 'Ganesh\'s SUV' })],
    }),
  ]),
  m('h09', 3, 'Farmhouse Raid', 'workshop', 'Storm Ganesh Rana\'s farmhouse.', [
    AMB('farmhouse', 'street', 2, { text: 'Drive to the Thapa farmhouse' }),
    F('farmhouse', 'street', 5, { waves: [5, 5], text: 'Take the farmhouse' }),
    K('farmhouse', 'Ganesh Rana', 'street', { guards: 3, flee: 'suv', bossWeapon: 'shotgun', hp: 170, text: 'Take out Ganesh Rana' }),
  ], { money: 5000 }),
  m('h10', 3, 'Highway ka Raja', 'farmhouse', 'The highways belong to Chaar Bhai.', [
    ESC(3, { text: 'Lose the police on the highway' }),
    GO('bazaar', { text: 'Meet the truck drivers at the bazaar', all: true, r: 20 }),
    S('racer|Every driver says the same thing: no more Ganesh tax. They pay you half and keep the rest.', 'K|Half is fair. And nobody gets hurt on our roads.', 'N|Highway ka Raja, dai. Sounds good, no?'),
  ], { turf: ['bazaar', 'toll'], money: 4000 }),
];

// ───────────── CHAPTER 6 — KALO PANI ─────────────
const JAIL = [
  m('j01', 6, 'Phasaayo', 'home_krish', 'Aalok is framed and taken to Kalo Pani Jail.', [
    S('U|Dai! Police took Aalok from his flat! Thirty of them!', 'K|For what?', 'U|For Seth Jagat. They say Aalok did it alone.', 'N|Somebody high up wants one of us inside.'),
    CHASE('police', 'jail', { vtype: 'van', color: '#2b3d6b', text: 'Catch the prison van before it reaches the jail!', hp: 200 }),
    S('K|Too late. The gate is shut.', 'U|Kalo Pani. Nobody comes out of Kalo Pani.', 'K|Then we will be the first.'),
  ]),
  m('j02', 6, 'Advocate', 'home_krish', 'Legal help — and illegal help.', [
    SPLIT({
      krish: [T(nLawyer, 'hall', ['lawyer|The President\'s office signed the arrest. No court will help you.', 'K|Then tell me which guards take money.', 'lawyer|…I never said this. Jailer Bista.'])],
      aalok: [DEF('jail', 40, 'police', { text: 'Survive your first night in the jail yard', n: 2, every: 10, max: 3, r: 120 })],
      kushal: [HOLD('news', 'Download the jail blueprints', 8, { prop: 'laptop' })],
      niraj: [STEAL('police', 'workshop', 'police', { text: 'Steal a police car for later', label: 'police car', guards: 2, faction: 'police' })],
    }),
  ]),
  m('j03', 6, 'Jailer Bista', 'home_krish', 'Squeeze the jailer.', [
    TAIL(nWarden, 'jail', 'bar', { text: 'Follow Jailer Bista after his shift' }),
    T(nWarden, 'bar', ['warden|You know who I am? I can lock you up for life.', 'K|And I can tell the President you took Seth\'s money for ten years.', 'warden|…What do you want?', 'K|The gate open on Saturday night. Five minutes.']),
    F('bar', 'police', 4, { text: 'Bista\'s bodyguards draw their guns!' }),
  ]),
  m('j04', 6, 'Andar ko Kaam', 'home_krish', 'Aalok prepares inside while the crew prepares outside.', [
    SPLIT({
      krish: [LOOT('quarry', 3, 0, { label: 'Pick up the explosives', prop: 'box', text: 'Collect explosives at the old quarry' }), F('quarry:1', 'street', 4, { text: 'The quarry guards want them back' })],
      aalok: [T(nInmate, 'jail', ['inmate|You are the one they framed. I hear things here, babu.', 'A|Then tell me where the cameras cannot see.', 'inmate|The laundry. Saturday. And take me with you.']), HOLD('jail:1', 'Hide a phone in the laundry', 6, { prop: 'box' })],
      kushal: [HOLD('hospital', 'Fake a medical transfer order', 7, { prop: 'laptop' })],
      niraj: [DR('forest', { text: 'Find an escape trail through the forest', time: 200 }), HOLD('forest', 'Hide the getaway bikes', 5, { prop: 'box' })],
    }),
  ]),
  m('j05', 6, 'Kalo Pani Jailbreak', 'workshop', 'Break Aalok out of Kalo Pani Jail.', [
    Sx({ time: 23 * 60 }, 'K|Saturday. Bista opens the gate for five minutes. Then all hell.', 'U|Charges are on the east wall. Backup plan.'),
    AMB('jail', 'police', 2, { text: 'Drive to Kalo Pani Jail' }),
    HOLD('jail', 'Blow the east wall', 8, { prop: 'bomb', alarm: { wanted: 4, faction: 'police', n: 6, text: 'Sirens! The whole jail is awake!' }, alarmAt: 0.3 }),
    F('jail', 'police', 6, { waves: [6, 6], text: 'Fight through the yard to Aalok' }),
    S('A|You came.', 'K|Chaar Bhai. Never leave a brother behind.'),
    ESC(4, { text: 'Escape through the forest' }),
  ], { money: 3000 }),
  m('j06', 6, 'Jungle ko Bato', 'forest', 'Lose the manhunt in the forest.', [
    DEF('forest', 60, 'swat', { text: 'Hold out in the forest until the bikes are ready', n: 3, every: 9, max: 6, r: 60 }),
    AMB('farm', 'police', 2, { text: 'Ride to Basnet Farm', amb: { label: 'police cars on your tail!' } }),
  ]),
  m('j07', 6, 'Naam Safa', 'farm', 'Clear Aalok\'s name by exposing who framed him.', [
    SPLIT({
      krish: [F('hall:2', 'seth', 4, { text: 'Grab the President\'s secretary at the palace gate' })],
      aalok: [HOLD('police', 'Steal your own case file', 7, { prop: 'box', alarm: { faction: 'police', n: 4 }, alarmAt: 0.5 }), ESC(1)],
      kushal: [HOLD('news', 'Broadcast the fake arrest order', 8, { prop: 'laptop' })],
      niraj: [ESCORT('hospital', 'news', { label: 'reporter\'s car', vtype: 'sedan', faction: 'police', cars: 2, text: 'Protect Sunita\'s car to the TV station' })],
    }),
  ]),
  m('j08', 6, 'Kancha ko Badla', 'home_krish', 'Help old Kancha settle an account.', [
    T(nInmate, 'village', ['inmate|Bista beat me for twenty years. Tonight he is moving the jail payroll.', 'K|Then tonight the payroll moves to us.']),
    CHASE('jail', 'toll', { vtype: 'van', color: '#4a4a52', text: 'Stop the jail payroll van', hp: 170 }),
    LOOT('toll:1', 4, 3500, { label: 'Grab the payroll', prop: 'bag' }),
    CARF('police', 2, { text: 'Police cars arrive — take them out' }),
  ], { money: 2500 }),
  m('j09', 6, 'Jailer ko Anta', 'home_krish', 'End Jailer Bista.', [
    AMB('jail', 'police', 2, { text: 'Drive back to Kalo Pani' }),
    K('jail:1', 'Jailer Bista', 'police', { guards: 5, flee: 'police', bossWeapon: 'shotgun', hp: 180, text: 'Take out Jailer Bista' }),
    ESC(3),
  ]),
  m('j10', 6, 'Kalo Pani Khali', 'home_krish', 'Free the political prisoners the President locked away.', [
    SPLIT({
      krish: [F('jail', 'police', 6, { text: 'Hold the jail gate' })],
      aalok: [HOLD('jail:1', 'Open the cell blocks', 8, { prop: 'box' })],
      kushal: [HOLD('jail:2', 'Shut down the alarm system', 7, { prop: 'laptop' })],
      niraj: [ESCORT('jail', 'village', { label: 'prisoner bus', vtype: 'bus', faction: 'police', cars: 2, text: 'Protect the bus full of freed prisoners' })],
    }),
    S('inmate|Two hundred people walked out tonight. The whole valley will know your name, Chaar Bhai.', 'K|Let them. Kunwar should hear it too.'),
  ], { turf: 'jail', money: 4000 }),
];

// ───────────── CHAPTER 7 — TAL NAGAR ─────────────
const LAKE = [
  m('l01', 7, 'Jalpari', 'home_krish', 'A boat gang controls the lake.', [
    S('U|Kunwar\'s gold does not travel by road. It crosses Tal Nagar lake at night.', 'N|And the lake belongs to Rekha "Jalpari". She sinks people who ask questions.'),
    AMB('harbour', 'seth', 2, { text: 'Drive to Tal Nagar Harbour' }),
    T(nJalpari, 'harbour', ['jalpari|Chaar Bhai. The jailbreakers. You came to my lake to swim?', 'K|To talk business. Kunwar\'s gold crosses your water.', 'jalpari|And Kunwar pays me. Unless someone pays me more.']),
    S('K|We do not pay. We take. Then we share.', 'jalpari|…Interesting. Prove it.'),
  ]),
  m('l02', 7, 'Harbour Shootout', 'harbour', 'Kunwar\'s men test Jalpari\'s new friends.', [
    DEF('harbour', 60, 'seth', { text: 'Defend the harbour sheds', n: 3, every: 8, max: 6, r: 50 }),
    CARF('seth', 2, { text: 'Their reinforcements arrive by road' }),
  ], { money: 2000 }),
  m('l03', 7, 'Nauka Chori', 'harbour', 'Every side of the lake, at the same time.', [
    SPLIT({
      krish: [F('harbour:1', 'seth', 5, { text: 'Clear the north docks' })],
      aalok: [T(nBoatman, 'harbour', ['boatman|The gold boat leaves at midnight. Customs officer Lama counts it.', 'A|Then Lama will count for us.'])],
      kushal: [HOLD('harbour:2', 'Hack the lake patrol radio', 7, { prop: 'laptop' })],
      niraj: [STEAL('suburbs', 'harbour', 'suv', { color: '#20242a', text: 'Steal a fast SUV for the lake road', label: 'black SUV' })],
    }),
  ]),
  m('l04', 7, 'Customs', 'harbour', 'Turn customs officer Lama.', [
    TAIL(nCustoms, 'harbour', 'suburbs', { text: 'Follow customs officer Lama home' }),
    T(nCustoms, 'suburbs', ['customs|I have a daughter. Please.', 'K|Then you have a reason to help us. Midnight. The boat count is short by ten crates.', 'customs|…Ten crates. Yes.']),
    F('suburbs', 'seth', 4, { text: 'Lama\'s "protection" arrives' }),
  ]),
  m('l05', 7, 'Sun ko Dunga', 'harbour', 'Steal the gold crates at the harbour.', [
    Sx({ time: 0 }, 'jalpari|Midnight. My boats are in place. The rest is your show.'),
    F('harbour', 'seth', 5, { waves: [5, 5], text: 'Take the harbour during the transfer' }),
    LOOT('harbour', 6, 9000, { label: 'Load a gold crate', prop: 'box', spread: 6 }),
    ESCORT('harbour', 'farm', { label: 'gold truck', vtype: 'truck', faction: 'seth', cars: 3, text: 'Protect the gold truck to Basnet Farm' }),
  ], { money: 6000 }),
  m('l06', 7, 'Jalpari ko Dhoka', 'farm', 'Jalpari sells the crew out.', [
    S('N|Dai… the boats are gone. The gold truck tracker is off. And Jalpari is not answering.', 'K|She sold us.', 'A|And she sold us to Kunwar. Look.'),
    CARF('army', 3, { text: 'City Guard hit squads — survive!' }),
    ESC(3),
  ]),
  m('l07', 7, 'Lake ko Badla', 'home_krish', 'Hunt Jalpari\'s people all around the lake.', [
    SPLIT({
      krish: [F('harbour', 'seth', 5, { text: 'Burn Jalpari\'s harbour office' })],
      aalok: [K('suburbs', 'Jalpari\'s brother', 'seth', { guards: 3, flee: 'sedan', text: 'Take out Jalpari\'s brother in Uttar Nagar' })],
      kushal: [HOLD('bank', 'Freeze Jalpari\'s bank accounts', 8, { prop: 'laptop' })],
      niraj: [DES('harbour:2', 'sports', 2, { text: 'Wreck Jalpari\'s getaway cars', label: 'cars' })],
    }),
  ]),
  m('l08', 7, 'Jalpari', 'home_krish', 'End Jalpari.', [
    AMB('forest', 'seth', 2, { text: 'Drive to Jalpari\'s forest hideout' }),
    F('forest', 'seth', 6, { text: 'Clear her guards' }),
    K('forest', 'Rekha Jalpari', 'seth', { guards: 3, flee: 'sports', bossWeapon: 'smg', hp: 190, text: 'Take out Jalpari' }),
  ], { money: 4000 }),
  m('l09', 7, 'Sun Firta', 'home_krish', 'Get the gold back from the City Guard.', [
    CHASE('farm', 'armybase', { vtype: 'truck', color: '#4a5a3a', text: 'Stop the army truck carrying your gold', hp: 220 }),
    F('armybase:1', 'army', 5, { text: 'Fight the truck escort' }),
    STEAL('armybase:1', 'workshop', 'truck', { color: '#4a5a3a', text: 'Drive the gold truck to the Chop Shop', label: 'gold truck', clean: true }),
  ], { money: 8000 }),
  m('l10', 7, 'Tal Nagar Hamro', 'harbour', 'The lake is Chaar Bhai\'s.', [
    GO('harbour', { text: 'Meet the boatmen at the harbour', all: true, r: 25 }),
    S('boatman|No more Jalpari. No more Kunwar boats. The lake is yours, Chaar Bhai.', 'K|The lake belongs to the people who fish in it. We just keep the sharks away.', 'U|Now we have gold. Now we can buy the one thing Kunwar cannot stop.', 'K|What?', 'U|The President\'s own plane schedule.'),
  ], { turf: ['harbour', 'forest'], money: 3000 }),
];

// ───────────── CHAPTER 8 — HAWAI ADDA ─────────────
const AIR = [
  m('a01', 8, 'Udaan', 'home_krish', 'The President flies his fortune out every month.', [
    S('U|Kunwar sends gold abroad on a private plane every month. Airport hangar three.', 'A|Guarded by the City Guard.', 'K|Then we need a pilot, uniforms and a very good plan.'),
    SPLIT({
      krish: [T(nPilot, 'hotel', ['pilot|You want to know about the President\'s flights? I fly them. I also have debts.', 'K|We pay debts.', 'pilot|Then I will tell you everything.'])],
      aalok: [DR('airport', { text: 'Scout the airport perimeter', time: 260 })],
      kushal: [HOLD('airport:1', 'Hack the airport fence cameras', 7, { prop: 'laptop' })],
      niraj: [STEAL('motors', 'home_krish', 'van', { color: '#e8e8e8', text: 'Steal an airport catering van', label: 'catering van' })],
    }),
  ]),
  m('a02', 8, 'Uniform', 'home_krish', 'Get City Guard uniforms and passes.', [
    CHASE('armybase', 'police', { vtype: 'van', color: '#4a5a3a', text: 'Stop the army laundry van', hp: 120 }),
    LOOT('police:1', 4, 0, { label: 'Take the uniforms', prop: 'bag' }),
    CARF('army', 2, { text: 'The van had an escort!' }),
  ]),
  m('a03', 8, 'Hangar Teen', 'home_krish', 'Recon of hangar three — at the same time as a distraction.', [
    SPLIT({
      krish: [F('airport:2', 'army', 4, { text: 'Silence the guard post' })],
      aalok: [HOLD('airport', 'Copy the hangar access codes', 8, { prop: 'laptop' })],
      kushal: [HOLD('airport:1', 'Plant a tracker on the gold plane', 7, { prop: 'box' })],
      niraj: [DR('toll', { text: 'Start a decoy chase on the ring highway', wanted: 2 }), ESC(2)],
    }),
  ]),
  m('a04', 8, 'General Adhikari', 'home_krish', 'The army general guarding the gold.', [
    TAIL(nGeneral, 'armybase', 'hall', { text: 'Follow General Adhikari to Nagar Bhawan' }),
    T(nAide, 'hall', ['aide|The general reports the airport is "impossible". The President laughs.', 'K|Tell him we said thank you for the schedule.']),
    AMB('home_krish', 'army', 2, { text: 'Get back to the hideout' }),
  ]),
  m('a05', 8, 'Hawai Adda Heist', 'home_krish', 'Rob the President\'s gold plane at the airport.', [
    Sx({ time: 4 * 60 + 30 }, 'K|Uniforms on. Kushal, cameras. Niraj, the van. Aalok, with me. Nobody stops until the van is full.', 'N|Last time I say it: momo after this.'),
    AMB('airport', 'army', 2, { text: 'Drive the catering van into the airport' }),
    F('airport:2', 'army', 5, { text: 'Take out the hangar guards' }),
    HOLD('airport', 'Open the plane\'s cargo hold', 10, { prop: 'safe', alarm: { wanted: 4, faction: 'army', n: 6, text: 'The whole City Guard is coming!' }, alarmAt: 0.3 }),
    LOOT('airport', 6, 15000, { label: 'Load the gold bars', prop: 'box', spread: 8 }),
    CARF('army', 3, { text: 'Army trucks block the runway — fight!' }),
    ESC(4, { text: 'Escape the airport' }),
  ], { money: 12000, unlock: 'sniper', give: { sniper: 20 } }),
  m('a06', 8, 'Runway Chase', 'farm', 'General Adhikari comes for the gold himself.', [
    ESCORT('farm', 'cabin', { label: 'gold truck', vtype: 'truck', faction: 'army', cars: 4, every: 12, text: 'Protect the gold truck up to the hills' }),
  ], { money: 3000 }),
  m('a07', 8, 'Pahad Ma Lukaune', 'cabin', 'Hide the gold all over the valley.', [
    SPLIT({
      krish: [DR('quarry', { text: 'Bury a share at the old quarry' }), HOLD('quarry', 'Hide the gold', 5, { prop: 'box' })],
      aalok: [DR('village', { text: 'Give a share to Gaunbesi village' }), T(nElder, 'village', ['elder|Gold? For our school roof? …Chaar Bhai, you are strange gangsters.', 'A|We are from a galli too, Ba.'])],
      kushal: [HOLD('bank', 'Launder a share through the bank', 8, { prop: 'laptop' })],
      niraj: [DR('harbour', { text: 'Send a share across the lake' }), T(nBoatman, 'harbour', ['boatman|It is safe with us. The lake keeps secrets.'])],
    }),
  ]),
  m('a08', 8, 'Adhikari', 'home_krish', 'Take out General Adhikari.', [
    AMB('armybase', 'army', 2, { text: 'Drive to the army base' }),
    F('armybase', 'army', 6, { text: 'Break through the gate' }),
    K('armybase', 'General Adhikari', 'army', { guards: 5, flee: 'suv', bossWeapon: 'rifle', hp: 240, text: 'Take out General Adhikari' }),
    ESC(4),
  ], { money: 5000 }),
  m('a09', 8, 'Army ko Hathiyar', 'home_krish', 'Empty the City Guard armoury.', [
    SPLIT({
      krish: [F('armybase:1', 'army', 6, { text: 'Hold the armoury door' })],
      aalok: [LOOT('armybase:2', 4, 0, { label: 'Take rifle crates', prop: 'box' })],
      kushal: [HOLD('armybase', 'Disable the base radio', 8, { prop: 'laptop' })],
      niraj: [STEAL('armybase:2', 'workshop', 'truck', { color: '#4a5a3a', text: 'Drive out an armoured truck', label: 'army truck' })],
    }),
    ESC(3),
  ], { give: { rifle: 120 } }),
  m('a10', 8, 'Kunwar ko Chetawani', 'home_krish', 'The President speaks to Chaar Bhai directly.', [
    T(nAide, 'hall', ['aide|The President will see you now. Alone.'], { role: 'krish' }),
    S('K|…So. The great Rudra Pratap Kunwar.', 'Kunwar|You stole my gold, my jail, my lake and my roads. Impressive, for a boy from Galli No. 7.', 'K|We took back what you stole first.', 'Kunwar|Tomorrow the army goes into every galli in this city. Every one. Unless you leave Mahanagar tonight.', 'K|Then we will see you tomorrow, Mr. President.'),
    CARF('army', 3, { text: 'Kunwar\'s guards attack as you leave!' }),
  ]),
];

// ───────────── extra missions for chapters 9 and 10 ─────────────
const CH9X = [
  m('x01', 9, 'Tower ko Aankha', 'home_krish', 'Spy on Kunwar Tower in the CBD.', [
    SPLIT({
      krish: [DR('cbdtower', { text: 'Scout Kunwar Tower' }), F('cbdtower:1', 'seth', 4, { text: 'Deal with the tower\'s street guards' })],
      aalok: [T(nLawyer, 'cbdtower', ['lawyer|Kunwar keeps the city\'s secret accounts on the top floor server. Everyone knows. Nobody dares.'])],
      kushal: [HOLD('cbdtower:2', 'Tap the tower\'s fibre line', 8, { prop: 'laptop' })],
      niraj: [STEAL('cbdtower:1', 'workshop', 'sports', { color: '#c8c8c8', text: 'Steal a guard\'s sports car', label: 'silver sports car' })],
    }),
  ]),
  m('x02', 9, 'Kunwar Tower', 'workshop', 'Raid Kunwar Tower for the President\'s secret accounts.', [
    AMB('cbdtower', 'seth', 2, { text: 'Drive into the CBD' }),
    F('cbdtower', 'seth', 6, { waves: [6, 6], text: 'Take the tower lobby' }),
    HOLD('cbdtower', 'Download the secret accounts', 12, { prop: 'laptop', alarm: { wanted: 4, faction: 'swat', n: 5 }, alarmAt: 0.3 }),
    CARF('swat', 3, { text: 'Armed police surround the tower!' }),
    ESC(4),
  ], { turf: 'cbdtower', money: 6000 }),
];
const CH10X = [
  m('y01', 10, 'Galli Galli', 'home_krish', 'The army enters the gallis. The gallis fight back.', [
    SPLIT({
      krish: [DEF('teashop', 50, 'army', { text: 'Defend Galli No. 7', n: 3, every: 8, max: 6 })],
      aalok: [DEF('market', 50, 'army', { text: 'Defend Asan Tole', n: 3, every: 8, max: 6 })],
      kushal: [DEF('suburbs', 50, 'army', { text: 'Defend Uttar Nagar Chowk', n: 3, every: 8, max: 6 })],
      niraj: [DEF('bazaar', 50, 'army', { text: 'Defend the Highway Bazaar', n: 3, every: 8, max: 6 })],
    }),
  ]),
  m('y02', 10, 'Quarry Ambush', 'home_krish', 'Ambush the army column at the old quarry.', [
    AMB('quarry', 'army', 2, { text: 'Drive to the old quarry' }),
    DES('quarry', 'truck', 3, { guards: 6, faction: 'army', text: 'Destroy the army column', label: 'army trucks' }),
    F('quarry:1', 'army', 5, { text: 'Finish the column' }),
  ], { turf: 'quarry' }),
  m('y03', 10, 'Army Base', 'home_krish', 'Capture the City Guard army base.', [
    AMB('armybase', 'army', 3, { text: 'Lead the crew to the army base' }),
    F('armybase', 'army', 6, { waves: [6, 7, 7], boss: 'Colonel Thapa', text: 'Capture the army base' }),
    DEF('armybase', 45, 'army', { text: 'Hold the base against the counter-attack', n: 3, every: 7, max: 7, r: 120 }),
  ], { turf: 'armybase', money: 8000 }),
  m('y04', 10, 'Hawai Adda Kabja', 'armybase', 'Close the airport so Kunwar cannot flee.', [
    SPLIT({
      krish: [F('airport', 'army', 6, { text: 'Take the terminal' })],
      aalok: [HOLD('airport:1', 'Block the runway with trucks', 7, { prop: 'box' })],
      kushal: [HOLD('airport:2', 'Take over the control tower', 8, { prop: 'laptop' })],
      niraj: [DES('airport', 'suv', 3, { text: 'Destroy Kunwar\'s escape cars', label: 'escape cars', guards: 3, faction: 'army' })],
    }),
  ], { turf: 'airport' }),
  m('y05', 10, 'Toll Bandh', 'home_krish', 'Seal the highways out of the city.', [
    SPLIT({
      krish: [F('toll', 'army', 5, { text: 'Seal the toll plaza' })],
      aalok: [F('bazaar', 'army', 5, { text: 'Seal the Highway Bazaar road' })],
      kushal: [HOLD('warehouse2', 'Block the freight yard gates', 7, { prop: 'box' })],
      niraj: [CHASE('toll', 'bazaar', { vtype: 'suv', color: '#1c1c22', text: 'Stop Kunwar\'s minister fleeing the city', hp: 150 })],
    }),
  ]),
  m('y06', 10, 'Last Night', 'home_krish', 'The night before the end.', [
    Sx({ time: 22 * 60 }, 'U|Tomorrow, either we are kings or we are in the river.', 'N|I vote kings. Kings eat better.', 'A|Whatever happens… thank you. For Kalo Pani.', 'K|Chaar Bhai. Always.'),
    GO('teashop', { text: 'Drink one last chiya at Didi\'s', all: true, r: 14 }),
    S('didi|Four chiya. On the house. Come back tomorrow, babu haru. All four.'),
  ]),
  m('y07', 10, 'Mantri Mandal', 'home_krish', 'Take out Kunwar\'s cabinet before they can run.', [
    SPLIT({
      krish: [K('cbdtower', 'Home Minister Karki', 'seth', { guards: 5, flee: 'suv', bossWeapon: 'smg', hp: 170, text: 'Take out Home Minister Karki at Kunwar Tower' })],
      aalok: [K('hotel', 'Police Chief Gurung', 'swat', { guards: 4, bossWeapon: 'rifle', hp: 170, text: 'Take out the new police chief at the casino' })],
      kushal: [HOLD('news', 'Broadcast Kunwar\'s secret accounts to the whole city', 10, { prop: 'laptop', alarm: { faction: 'swat', n: 4 }, alarmAt: 0.4 })],
      niraj: [CHASE('airport', 'toll', { vtype: 'sports', color: '#c8c8c8', text: 'Stop the finance minister racing for the border', hp: 130 })],
    }),
    S('N|The whole city saw the accounts on TV. People are on the streets!', 'K|Then tomorrow they will see the end of Kunwar.'),
  ]),
  m('y08', 10, 'Sahar Uthyo', 'square', 'The city rises with Chaar Bhai.', [
    SPLIT({
      krish: [DEF('square', 50, 'army', { text: 'Protect the crowd at Durbar Chowk', n: 3, every: 8, max: 7 })],
      aalok: [ESCORT('police', 'square', { label: 'Guard captain\'s truck', vtype: 'truck', faction: 'army', cars: 3, text: 'Bring Captain Rawal\'s soldiers to the square' })],
      kushal: [HOLD('hospital', 'Keep the city power on for the hospital', 8, { prop: 'box' })],
      niraj: [CARF('army', 3, { text: 'Take out the army cars heading for the crowd' })],
    }),
    S('gcap|My men stand with the people now. Kunwar has only his palace guard left.', 'K|Then we go to the palace.'),
  ]),
];

const ch = (list, c) => list.map(x => ({ ...x, ch: c }));
export const MAIN = [
  ...ch(OLD.slice(0, 10), 1), ...ch(OLD.slice(10, 20), 2), ...ch(HW, 3), ...ch(OLD.slice(20, 30), 4), ...ch(OLD.slice(30, 40), 5),
  ...ch(JAIL, 6), ...ch(LAKE, 7), ...ch(AIR, 8), ...ch([...OLD.slice(40, 48), ...CH9X], 9), ...ch([...CH10X, ...OLD.slice(48, 50)], 10),
];
MAIN.forEach((x, i) => { x.id = 'm' + String(i + 1).padStart(3, '0'); });

export const SIDE = [
  m('s01', 1, 'Chop Shop Order', 'workshop', 'Bijay needs a car.', [STEAL('mall', 'workshop', 'sedan', { color: '#8a1a1a', text: 'Steal the red sedan for Bijay', label: 'red sedan' })], { side: true, money: 600 }),
  m('s02', 1, 'Hafta Collection', 'market', 'Collect from a shop that won\'t pay.', [F('market:3', 'street', 4, { text: 'Teach the troublemakers a lesson' })], { side: true, money: 500 }),
  m('s03', 1, 'Momo Run', 'teashop', 'Didi\'s momo order across town — hot!', [DR('hospital', { text: 'Deliver the momo to the hospital before it gets cold', time: 90 })], { side: true, money: 400 }),
  m('s04', 2, 'Hathiyar Delivery', 'lab', 'Deliver guns for Thapa Dai — fast.', [DR('dhaba', { text: 'Deliver Thapa\'s guns to the dhaba', time: 140 })], { side: true, money: 900 }),
  m('s05', 2, 'Biker Gang', 'buspark', 'A rival biker gang is causing trouble.', [DES('square', 'bike', 3, { guards: 3, faction: 'street', text: 'Wreck the biker gang\'s bikes', label: 'bikes' })], { side: true, money: 900 }),
  m('s06', 2, 'Street Race: Ring Road', 'motors', 'Race the ring road.', [DR('fuel', { text: 'Race to the fuel depot', time: 75, r: 20 }), DR('dhaba', { text: 'Race to the dhaba', time: 95, r: 20 })], { side: true, money: 1200 }),
  m('s07', 3, 'Casino ko Rin', 'hotel', 'A gambler owes the crew money.', [K('bar', 'Lucky Raju', 'street', { guards: 2, flee: 'sedan', text: 'Make Lucky Raju pay' })], { side: true, money: 1500 }),
  m('s08', 3, 'Highway Robbers', 'bazaar', 'Robbers hit trucks on the south highway.', [CARF('street', 3, { text: 'Hunt the robber cars' })], { side: true, money: 2000 }),
  m('s09', 3, 'Truck Delivery', 'warehouse2', 'Deliver a truck to the airport — under fire.', [AMB('airport', 'street', 2, { text: 'Drive the truck to the airport' })], { side: true, money: 1800 }),
  m('s10', 4, 'Hit List: Enforcer', 'teashop', 'Remove a Syndicate enforcer.', [K('temple', 'Enforcer Gurung', 'seth', { guards: 4, bossWeapon: 'shotgun', text: 'Take out Enforcer Gurung' })], { side: true, money: 2500 }),
  m('s11', 4, 'ATM Spree', 'bank', 'Hack ATMs across the city before the police notice.', [HOLD('bank', 'Hack the ATM', 5, { prop: 'laptop', money: 600 }), HOLD('mall', 'Hack the ATM', 5, { prop: 'laptop', money: 600 }), HOLD('buspark', 'Hack the ATM', 5, { prop: 'laptop', money: 600, alarm: { wanted: 2 } }), ESC(2)], { side: true, money: 800 }),
  m('s12', 4, 'Rampage: Docks', 'cargo', 'Clear the docks of Syndicate thugs.', [F('cargo', 'seth', 5, { waves: [5, 6, 6], text: 'Rampage! Clear the docks' })], { side: true, money: 2200 }),
  m('s13', 5, 'Armoured Van', 'bank', 'Hit a bank van between branches.', [CHASE('bank', 'suburbs', { vtype: 'van', color: '#c8c8c0', text: 'Stop the armoured van', hp: 180 }), LOOT('suburbs:1', 4, 4000, { label: 'Grab the cash', prop: 'bag' }), ESC(3)], { side: true, money: 1500 }),
  m('s14', 5, 'Protection', 'mall', 'Guard Hari Kaka\'s new mall shop.', [DEF('mall', 60, 'seth', { text: 'Protect the shop', n: 2, every: 9, max: 5 })], { side: true, money: 2000 }),
  m('s15', 5, 'Bounty: Pickpocket', 'park', 'Catch the man who robbed Kale.', [K('suburbs', 'Pickpocket Suraj', 'street', { guards: 1, flee: 'bike', text: 'Catch Pickpocket Suraj' })], { side: true, money: 1500 }),
  m('s16', 6, 'Prison Transport', 'police', 'Free a friend from a prison bus.', [CHASE('police', 'jail', { vtype: 'bus', color: '#2b3d6b', text: 'Stop the prison bus', hp: 220 }), F('jail:2', 'police', 4, { text: 'Deal with the guards' }), ESC(3)], { side: true, money: 2500 }),
  m('s17', 6, 'Forest Hunters', 'forest', 'Poachers are shooting at villagers.', [F('forest', 'street', 6, { text: 'Drive the poachers out of the forest' })], { side: true, money: 2000 }),
  m('s18', 7, 'Lake Smugglers', 'harbour', 'Smugglers use the lake road.', [CARF('seth', 3, { text: 'Stop the smuggler cars' })], { side: true, money: 2500 }),
  m('s19', 7, 'Escort: Fish Market', 'harbour', 'Bring the boatmen\'s catch to the city.', [ESCORT('harbour', 'market', { label: 'fish truck', vtype: 'truck', faction: 'seth', cars: 2, text: 'Protect the fish truck to Asan Tole' })], { side: true, money: 2200 }),
  m('s20', 8, 'Airport Cargo', 'airport', 'Steal electronics from airport cargo.', [STEAL('airport:1', 'workshop', 'van', { color: '#e8e8e8', text: 'Steal the cargo van', label: 'cargo van', guards: 3, faction: 'guard', clean: true })], { side: true, money: 3000 }),
  m('s21', 8, 'Street Race: Highway', 'toll', 'The big highway race.', [DR('airport', { text: 'Race to the airport', time: 150, r: 25 }), DR('quarry', { text: 'Race to the quarry', time: 230, r: 25 })], { side: true, money: 3500 }),
  m('s22', 9, 'Rampage: CBD', 'cbdtower', 'Kunwar\'s private security in the CBD.', [F('cbdtower:1', 'seth', 6, { waves: [6, 6], text: 'Rampage! Clear Kunwar\'s security' }), ESC(3)], { side: true, money: 3000 }),
  m('s23', 9, 'Hit List: Minister', 'hall', 'Kunwar\'s finance minister.', [K('hotel', 'Minister Basnet', 'seth', { guards: 5, flee: 'suv', bossWeapon: 'smg', hp: 160, text: 'Take out Minister Basnet' }), ESC(3)], { side: true, money: 4000 }),
  m('s24', 10, 'Army Patrols', 'square', 'Clear army patrols from the old city.', [CARF('army', 3, { text: 'Take out the army patrol cars' })], { side: true, money: 3500 }),
  m('s25', 10, 'Galli ko Utsav', 'teashop', 'Throw a festival for Galli No. 7.', [LOOT('square', 4, 0, { label: 'Set up festival stalls', prop: 'box', text: 'Set up the festival in Durbar Chowk' }), DEF('square', 45, 'army', { text: 'Keep the festival safe', n: 2, every: 10, max: 4 })], { side: true, money: 2000 }),
  // ───────────── THRILLER CONTRACTS — a voice on the phone, a city full of lies ─────────────
  m('x01', 2, 'Contract: Rooftop', 'hotel', 'A stranger calls with a job and a rifle.', [
    S('mrx|Krish Sapkota. Don\'t ask my name. Call me Mr. X.', 'K|People who hide their names usually hide other things too.', 'mrx|A loan shark at the Midnight Tongba Bar breaks fingers for Kunwar\'s men. Tonight he meets his two collectors. Here is the plan: you take the hotel corner, they never see you.', 'A|And the rifle?', 'mrx|Already in the alley. Rs 4000 when it\'s done.'),
    { t: 'snipe', at: 'hotel', target: 'bar', n: 3, faction: 'seth', name: 'Loan shark Bista', time: 110, goText: 'Get to the corner by the Royal Casino Hotel', text: 'Take out Bista and his collectors' },
    ESC(2, { text: 'Lose the police' }),
    S('mrx|Clean work. The money is under the bench at Shanti Park.', 'K|And what do you get, Mr. X?', 'mrx|Quiet. For now.'),
  ], { side: true, money: 4000 }),
  m('x02', 3, 'Contract: Double Cross', 'park', 'Mr. X wants a briefcase picked up at the docks.', [
    S('mrx|A briefcase at Trishul Cargo Docks. Pick it up, bring it to me. Easy money.', 'U|Nothing is easy money. Easy money is a trap with a smile.', 'K|Then we walk in smiling too.'),
    AMB('cargo', 'seth', 2, { text: 'Drive to the docks' }),
    LOOT('cargo', 1, 0, { label: 'Grab the briefcase', prop: 'bag' }),
    S('N|It\'s empty. It\'s… a phone. It\'s ringing.', 'mrx|Sorry, boys. Kunwar pays better. Goodbye.', 'K|Everybody down! Now!'),
    F('cargo:1', 'seth', 7, { text: 'Survive the ambush' }),
    CARF('seth', 2, { text: 'More of them on the road!' }),
    S('A|He sold us.', 'K|No. He tested us. And now we know what he looks like when he lies.'),
  ], { side: true, money: 2500 }),
  m('x03', 4, 'Night Shift', 'home_krish', 'The bank\'s night vault — in and out in five minutes.', [
    Sx({ time: 1 * 60 + 40 }, 'K|Here is the plan. Look at the map. Guards change shift at two. Kushal, the cameras. Aalok, the vault. Niraj, engine running at the back.', 'U|Cameras give me ninety seconds. Not one more.', 'N|Then I\'ll be there in eighty.', 'A|Take this. Keys from the cleaner. Back door.'),
    SPLIT({
      krish: [F('bank:1', 'guard', 4, { text: 'Silence the night guards' })],
      aalok: [HOLD('bank', 'Crack the night vault', 9, { prop: 'safe' })],
      kushal: [HOLD('news', 'Loop the bank cameras from the TV station roof', 7, { prop: 'laptop' })],
      niraj: [DR('bank', { text: 'Bring the van to the back door', time: 120 })],
    }),
    LOOT('bank', 5, 9000, { label: 'Fill the bags', prop: 'bag', spread: 6 }),
    ESC(3, { text: 'Get away clean' }),
  ], { side: true, money: 6000 }),
  m('x04', 5, 'Sky Drop', 'airport', 'Fly a crate of medicine past the blockade.', [
    T(nPilot, 'airport', ['pilot|Kunwar\'s checkpoints stopped the medicine trucks to the hill villages. The plane is fuelled.', 'K|I\'ve never flown.', 'pilot|W for throttle, Shift to climb, bank with A and D. Stay above the rings and you\'ll be fine. Probably.']),
    { t: 'fly', rings: [[4500, 200, 30], [4700, -200, 90], [4200, -700, 140], [3300, -900, 150], [2400, -600, 120], [1500, -200, 90]], drop: true, time: 260, text: 'Fly the medicine run through the rings' },
    DR('farm', { text: 'Reach the drop zone before Kunwar\'s men' }),
    F('farm', 'seth', 5, { text: 'Kunwar\'s men found the crate — take them out' }),
    LOOT('farm', 1, 0, { label: 'Hand the medicine to the villagers', prop: 'box' }),
  ], { side: true, money: 3500 }),
  m('x05', 5, 'The Witness', 'police', 'A woman saw Kunwar\'s men kill a judge.', [
    T(nLawyer, 'police', ['lawyer|Meera Thapa saw everything. If she reaches Nagar Bhawan alive, the case is real.', 'meera|They have my photo on every gang phone in the city.', 'K|Then you ride with us. Head down, seatbelt on.']),
    ESCORT('police', 'hall', { label: 'Meera\'s car', vtype: 'sedan', faction: 'seth', cars: 3, every: 14, text: 'Get Meera to Nagar Bhawan alive' }),
    S('meera|You didn\'t have to do this.', 'K|Somebody did. Today it was us.'),
  ], { side: true, money: 4500 }),
  m('x06', 6, 'Highway Hijack', 'toll', 'An armoured van carries Kunwar\'s election cash.', [
    S('N|Armoured van, two escorts, ring highway, five minutes.', 'K|The cash buys votes. Let\'s buy them back for the people.'),
    CHASE('toll', 'bazaar', { vtype: 'van', color: '#3a3a3a', text: 'Stop the armoured van', hp: 260 }),
    CARF('seth', 2, { text: 'The escorts are on you!' }),
    LOOT('bazaar', 4, 12000, { label: 'Crack the van and take the cash', prop: 'bag' }),
    ESC(3),
  ], { side: true, money: 5000 }),
  m('x07', 7, 'Contract: Mr. X', 'news', 'Mr. X calls again. This time, you set the trap.', [
    S('mrx|I hear you\'re angry. I have a job that pays enough to forgive me.', 'K|Where?', 'mrx|Rastriya Bank roof. A courier.', 'U|I traced his call. He will be watching from the TV station roof himself. Here is the plan: we let him think we came for the courier.'),
    { t: 'snipe', at: 'bank', target: 'news', n: 2, faction: 'seth', name: 'Mr. X', time: 100, goText: 'Take position at Rastriya Bank', text: 'Mr. X is on the TV station roof — take him down' },
    ESC(3),
    S('A|Who was he?', 'K|Nobody. That was the point of him.'),
  ], { side: true, money: 7000 }),
  m('sea1', 4, 'Lake Pirates', 'harbour', 'A smugglers\' ship crosses Tal Nagar Lake every night with Kunwar\'s cargo.', [
    T(nBoatman, 'harbour', ['boatman|Every night that big ship goes round the lake. Kunwar\'s cargo, Kunwar\'s guns.', 'K|Who sails it?', 'boatman|A captain who sinks fishing boats for fun. Take my speedboat. Come up on the side, they never watch the side.', 'N|I drive. Nobody argue.']),
    { t: 'ship', n: 6, faction: 'seth', boss: 'Captain Thakuri', money: 6000, time: 320 },
    S('boatman|You came back! And the ship?', 'K|Drifting. Empty. Like the captain\'s promises.', 'U|We should name the speedboat.', 'N|Jalpari Two.', 'A|No.'),
  ], { side: true, money: 2500 }),
  m('x08', 8, 'Night Flight', 'airport', 'Fly a sick child to the city hospital at night — under the radar.', [
    Sx({ time: 23 * 60 }, 'pilot|The road is blocked by the army. The child won\'t last the drive.', 'K|Then we go over them. Low and fast.'),
    { t: 'fly', rings: [[4400, 200, 25], [3600, 300, 60], [2600, 200, 70], [1600, 0, 70], [800, -100, 60]], land: false, time: 200, text: 'Fly low under the radar through the rings' },
    DR('hospital', { text: 'Get the child into City Hospital' }),
  ], { side: true, money: 3000 }),
];
