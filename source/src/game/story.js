// SECTION C — original storyline. 50 main missions in 9 chapters + 6 side cases.
// Clues to Niraj's true identity ("Saahu") are planted from Chapter 1 and
// paid off in Chapter 8. Criminal activity is fictional and non-graphic.

const CODES = { K: 'krish', A: 'aalok', U: 'kushal', N: 'niraj' };
const L = (s) => { const i = s.indexOf('|'); const k = s.slice(0, i); return [CODES[k] || k, s.slice(i + 1)]; };
const S = (...lines) => ({ t: 'scene', lines: lines.map(L) });
const Sx = (opts, ...lines) => ({ t: 'scene', lines: lines.map(L), ...opts });
const GO = (at, o = {}) => ({ t: 'goto', at, ...o });
const T = (npc, at, lines, o = {}) => ({ t: 'talk', npc, at, lines: lines.map(L), ...o });
const TW = (who, at, lines, o = {}) => ({ t: 'talk', with: who, at, lines: lines.map(L), ...o });
const C = (at, items, o = {}) => ({ t: 'collect', at, items, ...o });
const LAB = (item, o = {}) => ({ t: 'lab', item, role: 'kushal', ...o });
const B = (q, opts, ans, hint, o = {}) => ({ t: 'board', q, opts, ans, hint, role: 'aalok', ...o });
const CH = (q, opts, o = {}) => ({ t: 'choice', q, opts, ...o });
const D = (to, o = {}) => ({ t: 'drive', to, ...o });
const CHASE = (from, to, o = {}) => ({ t: 'chase', from, to, ...o });
const TAIL = (npc, from, to, o = {}) => ({ t: 'tail', npc, from, to, ...o });
const O = (at, dur, o = {}) => ({ t: 'observe', at, dur, ...o });
const P = (at, label, o = {}) => ({ t: 'photo', at, label, ...o });
const SL = (at, time, o = {}) => ({ t: 'sleep', at, time, ...o });
const TEAM = (...tasks) => ({ t: 'team', tasks });
export const NPC_NAMES = { Didi: 'Kamala Didi' };
const npc = (id, name, look = {}) => { NPC_NAMES[id] = name; return { id, name, look }; };

export const EVIDENCE = {};
const E = (id, name, type, desc) => { EVIDENCE[id] = { id, name, type, desc }; };
E('ev_ledger_page', 'Torn ledger page', 'Document', 'A page of handwritten accounts with initials and amounts. One margin note: "H.B."');
E('ev_footprint', 'Boot print in grey dust', 'Forensic', 'Size 9 work boot. The dust is not from the bank floor.');
E('ev_guard_statement', "Guard Ram's statement", 'Statement', 'Ram says Suman left alone at 9:40 PM, "in a hurry, no bag".');
E('ev_cctv_time', 'Bank CCTV timestamp', 'Digital', 'The camera shows Suman leaving at 9:40 PM — carrying a black bag.');
E('ev_truck_photo', 'Photo: Trishul Cargo truck', 'Photograph', 'A cargo truck at midnight, plate BA 2 KHA 4417, loading boxes marked "Textiles".');
E('ev_dust_report', 'Lab report: cement & dye dust', 'Forensic', 'Kushal: industrial cement mixed with textile dye. Found in the Industrial District.');
E('ev_suman_id', "Suman's bank ID card", 'Object', 'Found behind crates inside Trishul Cargo.');
E('ev_burnt_receipt', 'Half-burnt receipt', 'Document', 'A fuel receipt from Trishuli Fuel Station, 11:52 PM, the night Suman vanished.');
E('ev_hb_code', 'Decoded margin: "H.B."', 'Forensic', 'The ink matches entries elsewhere. "H.B." appears next to the largest sums.');
E('ev_green_thread', 'Green cotton thread', 'Object', 'Snagged on the temple drop box. Dark green, hoodie-weight cotton.');
E('ev_note_hisab', 'Note: "Hisab barabar"', 'Document', 'A folded note left in the drop box: "Hisab barabar." — Accounts settled.');
E('ev_pickup_photo', 'Photo: the pickup man', 'Photograph', 'A man in a grey cap collecting an envelope at the temple.');
E('ev_room_key', 'Hotel key card — Room 307', 'Object', 'Hotel Himshikhar, Room 307. Booked under "H. Bahadur".');
E('ev_cargo_manifest', 'Cargo manifest', 'Document', 'Lists "textiles" shipped every Thursday. Weights are double what textiles should weigh.');
E('ev_cash_band', 'Bank cash band', 'Object', 'A Himal Bank cash band, dated the day Suman vanished.');
E('ev_seal_bag', 'Evidence bag with broken seal', 'Object', 'The seal was cut cleanly — not torn. Someone opened it on purpose.');
E('ev_club_tab', 'Club Neon bar tab', 'Document', 'A running tab under "N." — settled in cash every Thursday.');
E('ev_shell_companies', 'Shell company papers', 'Document', 'Five companies, one address: Trishul Cargo. Signatory: "H. Bahadur".');
E('ev_convoy_photo', 'Photo: night convoy', 'Photograph', 'Two trucks and a motorcycle escort leaving the fuel station.');
E('ev_tire_tread', 'Motorcycle tyre tread cast', 'Forensic', 'A distinctive tread — a worn sport tyre with a patched cut.');
E('ev_watch_receipt', 'Jeweller receipt', 'Document', 'Shrestha Jewellers: one gold watch, paid in cash. Name torn off.');
E('ev_cash_boxes', 'Empty cash boxes', 'Object', 'Dozens of empty boxes stamped "Textiles". Fresh dust outlines on the floor.');
E('ev_bridge_photo', 'Photo: bridge meeting', 'Photograph', 'A courier handing a ledger to a hooded figure under the bridge.');
E('ev_river_sample', 'River bank soil', 'Forensic', 'Soil with the same cement-dye mix as the bank boot print.');
E('ev_old_case', '2011 case file: "Saahu"', 'Document', "Aalok's father's file. A moneylender called Saahu, never caught. The case was closed in a day.");
E('ev_cctv_diyo', 'CCTV still: hooded figure', 'Digital', 'The hooded figure who left Diyo’s envelope at the police HQ. Face hidden. Left-handed.');
E('ev_bank_transfers', 'Bank transfer records', 'Digital', 'Money from the shell companies flows to an account opened by Bhim Malla.');
E('ev_deepak_photo', 'Photo: Deepak meets Bhim', 'Photograph', 'The accountant Deepak hands a folder to old Bhim Malla.');
E('ev_watch_strap', 'Burnt gold watch strap', 'Forensic', 'Recovered from the factory fire. A rare model — only three were ever sold in Deurali.');
E('ev_niraj_alibi', "Niraj's 'puncture'", 'Statement', 'Night one: Niraj said his bike had a puncture. The next morning the tyre had no patch.');
E('ev_second_phone', 'Second phone', 'Object', 'A cheap phone hidden in Niraj’s flat. Last message: "Thursday. Hisab barabar."');
E('ev_hb_keyring', 'Keyring: "H.B."', 'Object', 'A keyring engraved "H.B." — Hisab Barabar. Niraj’s spare keys hang from it.');
E('ev_master_ledger', 'The master ledger', 'Document', 'Fifteen years of accounts. The last pages are in Niraj’s handwriting.');
E('ev_lost_dog', 'Dog collar', 'Object', 'A red collar with a bell: "Bhote".');
E('ev_ghost_tape', 'Old cassette', 'Object', 'Factory ghost sounds… recorded by teenagers.');

const nGita = npc('gita', 'Chief Inspector Gita Rana', { shirt: '#3a4a6a', pants: '#2a3040', hairStyle: 'long', height: 0.96 });
const nRam = npc('ram', 'Ram (bank guard)', { shirt: '#4a5a3a', topi: '#8a3a3a' });
const nMaya = npc('maya', 'Maya Thapa', { hairStyle: 'long', shirt: '#a03a5a' });
const nSuman = npc('suman', 'Suman Thapa', { shirt: '#e8e0d0' });
const nBikash = npc('bikash', 'Bikash', { shirt: '#3a3a3a', hairStyle: 'messy' });
const nDidi = npc('didi', 'Kamala Didi', { hairStyle: 'long', shirt: '#c8a030', height: 0.92 });
const nShop = npc('shop', 'Hari Kaka (shopkeeper)', { topi: '#3a3a8a', beard: true });
const nPickup = npc('pickup', 'Man in grey cap', { cap: '#6a6a6a', shirt: '#5a5a5a' });
const nSunita = npc('sunita', 'Sunita (receptionist)', { hairStyle: 'long', shirt: '#2a2a4a' });
const nRojina = npc('rojina', 'Rojina (bartender)', { hairStyle: 'long', shirt: '#1a1a1a' });
const nPrakash = npc('prakash', 'Prakash (lab tech)', { glasses: true, shirt: '#e8e8e8' });
const nHari = npc('hari', 'Hari Basnet (cargo manager)', { shirt: '#6a5a3a', build: 1.2 });
const nElder = npc('elder', 'Ba (village elder)', { topi: '#8a6a3a', beard: true, height: 0.94 });
const nFather = npc('father', 'Retd. Inspector Mohan Shah', { topi: '#3a3a3a', beard: true, height: 0.95 });
const nArchivist = npc('archivist', 'Bimala (archivist)', { hairStyle: 'long', glasses: true });
const nAama = npc('aama', 'Old Aama', { hairStyle: 'long', shirt: '#8a2a2a', height: 0.9 });
const nManager = npc('bankmgr', 'Bank Manager Joshi', { shirt: '#1a1a2a', glasses: true });
const nDeepak = npc('deepak', 'Deepak (accountant)', { shirt: '#8a8a8a', glasses: true });
const nBhim = npc('bhim', 'Bhim Malla', { topi: '#5a1a1a', beard: true, build: 1.25 });
const nJeweller = npc('jeweller', 'Mr. Shrestha (jeweller)', { shirt: '#6a1a1a', glasses: true });
const nSanjay = npc('sanjay', 'Sanjay (courier)', { cap: '#2a4a2a', shirt: '#2a4a2a' });

const m = (id, ch, title, start, purpose, steps, o = {}) => ({ id, ch, title, start, purpose, steps, ...o });

export const MAIN = [
  // ───────────── CHAPTER 1 — DEURALI ─────────────
  m('m01', 1, 'Dawn in Deurali', 'square', 'Meet the four friends and the town.', [
    Sx({ time: 6 * 60 + 30, weather: 'clear' }, 'K|Six-thirty. Deurali still smells like incense and diesel.', 'U|And milk tea. Do not forget the milk tea.', 'A|Some of us start work at seven, gentlemen.', 'K|Some of us translate insurance forms for a living, Aalok. Let me have this.', 'U|Where is Niraj? He said six.', 'K|Niraj said six. Niraj means nine.'),
    GO('cafe', { text: 'Walk with the team to Chiya Ghar Cafe', all: true }),
    S('Didi|Four chiya? Or three and one for the boy who is always late?', 'N|Four! I am here, I am here. Bike had a puncture on the ring road.', 'A|At six in the morning?', 'N|Punctures do not check the time, Inspector. Who is buying?', 'U|You lost at cards on Saturday. You are buying.', 'N|Fine, fine. Hisab barabar — accounts settled. Didi, put it on my tab.', 'K|(He always says that. Hisab barabar. Like a little prayer.)'),
    { t: 'scene', lines: [L('A|My phone. It is the Chief. …Yes, ma\'am. On my way.'), L('A|A bank clerk did not come home last night. I have to go.'), L('N|Go catch your bad guys, hero. We will finish your tea.')], set: { niraj_late1: true } },
  ], { focus: 'all' }),
  m('m02', 1, 'The Missing Clerk', 'police', 'Open the first case: Suman Thapa has vanished.', [
    T(nGita, 'police', ['gita|Inspector Shah. Suman Thapa, Himal Bank, senior clerk. Left work at 9:40, never reached home.', 'A|Any ransom call?', 'gita|Nothing. His wife Maya is at the bank now. Take Regmi from the lab with you.', 'A|Kushal is going to complain about the sunlight.', 'gita|Kushal always complains. Go.'], { role: 'aalok' }),
    D('bank', { text: 'Drive to Himal Bank' }),
    TEAM(
      T(nMaya, 'bank', ['maya|He calls me every night at ten. Every night. Last night, nothing.', 'A|Did he mention any trouble at work?', 'maya|He said he found "mistakes in the old accounts". He was scared, Inspector.'], { role: 'aalok', inside: false }),
      C('bank', ['ev_ledger_page', 'ev_footprint'], { role: 'kushal', inside: false, spread: 5, text: 'Examine the bank entrance' }),
      T(nRam, 'bank', ['ram|I saw him leave at 9:40, sir. Alone. In a hurry. No bag, nothing.', 'K|No bag? He was carrying a bag in the morning.', 'ram|Ehh… maybe I did not see properly.'], { role: 'krish', inside: false, npcOff: 1 }),
    ),
    S('U|Boot print in grey dust, size nine. That dust is not from a bank.', 'A|And a torn page of accounts. Someone tore it from a ledger in a hurry.', 'K|The guard lied about the bag. Or someone told him to.'),
  ]),
  m('m03', 1, 'Lab Night', 'lab', 'Introduce forensic analysis and Kushal\'s lab.', [
    GO('lab', { inside: true, text: 'Enter the Forensic Laboratory', time: 19 * 60 }),
    LAB('ev_footprint', { q: 'Match the dust in the boot print against the reference samples.' }),
    { t: 'scene', lines: [L('U|Cement mixed with textile dye. You only find this combination in the Industrial District.'), L('N|Delivery for the hardest-working man in Deurali! Buff momo, extra achar.'), L('U|Niraj, this is a laboratory. Food is contamination.'), L('N|Then I will contaminate my own stomach. More for me.'), L('K|Industrial District. Warehouses, factories, workshops…'), L('N|Half my deliveries go there. Rough area at night, dai. Leave it to the police.')], set: { clue_niraj_warn: true } },
    { t: 'scene', lines: [L('U|Report filed. Aalok gets it tomorrow.')] },
  ], { post: 'ev_dust_report' }),
  m('m04', 1, "Diyo's Lantern", 'home_krish', 'Krish\'s secret life as the vigilante Diyo.', [
    GO('home_krish', { inside: true, text: 'Go home', role: 'krish' }),
    Sx({ time: 22 * 60 }, 'K|Officially, Krish Sapkota translates manuals. Unofficially…', 'K|…Diyo lights a lamp where the police cannot see. No violence. Just the truth, left on their doorstep.', 'K|The dust leads to the Industrial District. Let us look.'),
    O('cargo', 10, { role: 'krish', text: 'Watch Trishul Cargo from the shadows', r: 30 }),
    P('cargo', 'the night truck', { role: 'krish', ev: 'ev_truck_photo', r: 30 }),
    GO('police', { role: 'krish', text: 'Leave the envelope at Police HQ — unseen', r: 5 }),
    { t: 'scene', lines: [L('K|Envelope on the step. A small paper lamp drawn on the front. Goodnight, Inspector.')], set: { diyo_m4: true } },
  ]),
  m('m05', 1, 'Anonymous Tip', 'police', 'Aalok\'s obsession with Diyo; connect the clues.', [
    Sx({ time: 8 * 60 }, 'A|Again. A paper lamp. Diyo.', 'gita|Your ghost has good taste in evidence, Inspector.', 'A|My ghost is a criminal who thinks he is above the law. …But the photo is real.'),
    B('What links the missing clerk to Trishul Cargo?', ['ev_truck_photo', 'ev_dust_report', 'ev_guard_statement', 'ev_ledger_page'], ['ev_truck_photo', 'ev_dust_report'], 'The dust came from somewhere specific. Who was there that night?'),
    S('A|Cement and dye dust — and a cargo truck loading "textiles" at midnight in the same district.', 'K|You will need a warrant.', 'A|I will need a reason to stop thinking about Diyo. The warrant is easier.'),
  ]),
  m('m06', 1, 'Warehouse Raid', 'cargo', 'First major connected case: rescue Suman.', [
    D('cargo', { text: 'Drive to Trishul Cargo with the team' }),
    GO('cargo', { inside: true, text: 'Enter the warehouse', time: 21 * 60 }),
    C('cargo', ['ev_suman_id', 'ev_burnt_receipt'], { hidden: true, spread: 9, text: 'Search the warehouse' }),
    T(nSuman, 'cargo:office', ['suman|P-please… they locked me in here two days.', 'A|You are safe now. Who did this?', 'suman|I found the second set of accounts. A man came — I never saw his face. He laughed the whole time.', 'suman|A van… the driver just left, out the back!'], { inside: true }),
    CHASE('cargo', 'fuel', { vtype: 'van', color: '#e8e8e0', text: 'Chase the van!' }),
    S('A|Out of the van. Hands where I can see them.', 'bikash|I just drive! I drive for Saahu, that is all, I swear!', 'N|(on the phone) Everyone okay? I heard sirens on the ring road.', 'K|We are fine. How did you hear about it so fast?', 'N|Dai, I hear everything. Delivery boys are the real police.'),
  ]),
  // ───────────── CHAPTER 2 — FIRST CONNECTED CASES ─────────────
  m('m07', 2, 'Saahu', 'police', 'The name "Saahu" enters the story.', [
    T(nBikash, 'police', ['A|Who is Saahu?', 'bikash|Nobody sees Saahu. Messages come. Money comes. You do the job.', 'A|And if you do not?', 'bikash|Then your hisab is not barabar, sir. Your accounts are not settled.'], { role: 'aalok' }),
    CH('How should Aalok handle Bikash?', [{ t: 'Press him hard — he knows more.', set: { bikash_pressed: true } }, { t: 'Offer protection for information.', set: { bikash_deal: true } }], { role: 'aalok' }),
    { t: 'scene', lines: [L('A|"Hisab barabar". The thugs say it like a password.'), L('K|Niraj says it all the time.'), L('A|So does half of Deurali. It is an old saying, Krish.'), L('K|…Right. Of course.')] },
  ]),
  m('m08', 2, 'The Ledger Page', 'lab', 'Decode the torn ledger page.', [
    GO('lab', { inside: true }),
    LAB('ev_ledger_page', { q: 'Compare the ink of the margin note with the ink of the accounts.' }),
    { t: 'scene', lines: [L('U|Same pen, same hand. The "H.B." appears beside every big amount.'), L('N|H.B. — Happy Birthday? Someone is very generous.'), L('U|Or someone is signing off on payments.'), L('K|Initials. A person — or a phrase.')], set: { got_hb: true } },
    { t: 'scene', lines: [L('U|Logging it as "ev_hb_code". Do not touch my centrifuge, Niraj.')] },
  ], { post: 'ev_hb_code' }),
  m('m09', 2, 'Market Whispers', 'market', 'Niraj\'s social network; tail the pickup man.', [
    T(nShop, 'market', ['N|Hari Kaka! Your best customer has arrived.', 'shop|My worst customer. What do you want, Niraj?', 'N|Rumours. Who picks up envelopes at the temple?', 'shop|A man in a grey cap. Every Thursday. Today is Thursday.'], { role: 'niraj' }),
    TAIL(nPickup, 'market', 'temple', { text: 'Tail the man in the grey cap to the temple' }),
    O('temple', 6, { text: 'Watch the drop at the temple', r: 25 }),
    P('temple', 'the pickup', { ev: 'ev_pickup_photo', r: 30 }),
  ]),
  m('m10', 2, 'Temple Drop', 'temple', 'Find the drop box; first physical clue toward Niraj.', [
    C('temple', ['ev_green_thread', 'ev_note_hisab'], { hidden: true, spread: 7, text: 'Search around the temple' }),
    { t: 'scene', lines: [L('K|Green thread. Hoodie cotton.'), L('N|Ha! Half the valley wears green, dai. I own six of them.'), L('U|And a note. "Hisab barabar."'), L('N|See? Even the criminals steal my lines. I should charge royalty.'), L('K|(He laughed first. A half-second before anyone else.)')], set: { clue_thread: true } },
  ]),
  m('m11', 2, 'Hotel Himshikhar', 'hotel', 'Follow the money to the hotel.', [
    D('hotel'),
    T(nSunita, 'hotel', ['A|Inspector Shah. Who books rooms and pays in bank-banded cash?', 'sunita|Only one guest, sir. Room 307. "H. Bahadur". Thursdays only.', 'A|What does he look like?', 'sunita|Never the same person. Different men collect the key.'], { role: 'aalok' }),
    C('hotel', ['ev_room_key'], { text: 'Take the spare key card from reception', spread: 2 }),
    O('hotel', 8, { inside: true, text: 'Watch the lobby', r: 14, time: 20 * 60 }),
  ]),
  m('m12', 2, 'Room 307', 'hotel', 'The room tells the story; a courier flees.', [
    GO('hotel', { inside: true, text: 'Enter the hotel' }),
    C('hotel', ['ev_cargo_manifest', 'ev_cash_band'], { hidden: true, spread: 6, text: 'Search Room 307' }),
    S('U|Bank cash band, dated the day Suman vanished.', 'A|And a manifest. "Textiles" every Thursday. Double weight.', 'K|Someone outside. A bike — he saw us!'),
    CHASE('hotel', 'buspark', { vtype: 'bike', color: '#1a1a1a', text: 'Chase the motorbike courier' }),
    S('A|He dumped the bike and ran into the bus park crowd.', 'K|The bike has a patched sport tyre. Remember that.'),
  ]),
  // ───────────── CHAPTER 3 — EXPANDING INVESTIGATIONS ─────────────
  m('m13', 3, 'Night at Club Neon', 'club', 'Undercover at the club.', [
    Sx({ time: 23 * 60 }, 'N|Club Neon! You owe me this, dai. A night out for once.', 'K|We are working, Niraj.', 'N|You are working. I am dancing.'),
    GO('club', { inside: true, text: 'Enter Club Neon' }),
    T(nRojina, 'club:bar', ['rojina|Niraj-ji! Back again? Your usual?', 'N|Haha — she says that to everyone. First time here!', 'rojina|…Sure. First time.', 'K|(Rojina looked at him for a long second.)'], { set: { clue_club: true } }),
    O('club', 8, { inside: true, text: 'Watch the VIP corner', r: 14 }),
  ]),
  m('m14', 3, 'The Bartender', 'club', 'A witness who knows more.', [
    T(nRojina, 'club:bar', ['K|The tab under "N." — who is it?', 'rojina|A regular. Pays cash every Thursday. Same day the cargo trucks run.', 'K|What does he look like?', 'rojina|Funny guy. Everyone likes him. That is all I am saying.'], { role: 'krish' }),
    C('club', ['ev_club_tab'], { inside: true, spread: 3, text: 'Take the bar tab' }),
    B('Which evidence ties Thursdays together?', ['ev_club_tab', 'ev_cargo_manifest', 'ev_footprint', 'ev_room_key'], ['ev_club_tab', 'ev_cargo_manifest'], 'Look for the same day of the week.'),
  ]),
  m('m15', 3, 'Evidence Run', 'police', 'Niraj volunteers to transport evidence.', [
    S('A|I need the green thread at the lab tonight. Our van is broken.', 'N|My bike is faster than any van. Give it. Twenty minutes.', 'A|Chain of custody, Niraj—', 'N|I am a citizen helping the police. Put it in your report.'),
    D('lab', { role: 'niraj', time: 150, text: 'Deliver the evidence bag to the lab (2:30)' }),
    { t: 'scene', lines: [L('U|Niraj. The seal is cut.'), L('N|Cut? There was a pothole near the bus park — it bounced. Maybe it tore?'), L('U|Tears are jagged. This is clean.'), L('N|Then it was like that before! Ask Aalok\'s office.')], set: { clue_seal: true } },
  ], { post: 'ev_seal_bag' }),
  m('m16', 3, 'Broken Seal', 'lab', 'Kushal examines the tampering.', [
    LAB('ev_seal_bag', { q: 'Compare the cut edge against known tools.' }),
    S('U|Thin blade. A box cutter. And the thread inside… it is a different shade of green than the one I logged.', 'K|Someone swapped it.', 'U|Someone in the chain. Police office, lab staff… or the courier.', 'A|Prakash signed for it at the lab door. Start there.'),
  ]),
  m('m17', 3, 'Prakash', 'teashop', 'A wrongly suspected lab tech.', [
    T(nPrakash, 'teashop', ['A|You signed for the bag at 10:12.', 'prakash|I signed — but it was already sealed! Niraj-dai gave it to me with a smile and left.', 'A|Did you open it?', 'prakash|Never. Sir, I have worked with Kushal-sir for six years.'], { role: 'aalok' }),
    CH('Does Aalok believe Prakash?', [{ t: 'Believe him.', set: { believe_prakash: true } }, { t: 'Suspend him pending review.', set: { suspend_prakash: true } }], { role: 'aalok' }),
  ]),
  m('m18', 3, "Krish's Double Life", 'home_krish', 'The cost of secrets.', [
    GO('home_krish', { inside: true, role: 'krish', time: 21 * 60 }),
    S('A|Krish. You were not answering. You look tired.', 'K|Deadline. Japanese machine manuals.', 'A|At 2 AM? Neighbours say your light is off and your shoes are gone.', 'K|…I walk. Clears my head.'),
    CH('What does Krish tell Aalok?', [{ t: 'Lie: "Just insomnia."', set: { lied_aalok: true } }, { t: 'Half-truth: "I have been looking into Suman\'s case on my own."', set: { half_truth: true } }], { role: 'krish' }),
    SL('home_krish:bed', 7 * 60, { text: 'Sleep', label: 'Sleep until morning' }),
  ]),
  // ───────────── CHAPTER 4 — THE NETWORK ─────────────
  m('m19', 4, 'Trishul Cargo Books', 'cargo', 'Paper trail to shell companies.', [
    T(nHari, 'cargo', ['A|Your "textiles" weigh like bricks, Mr. Basnet.', 'hari|I just sign forms, Inspector! The owner is H. Bahadur. Nobody has met him.', 'K|Who gives the orders then?', 'hari|Bhim Malla, they say. But Bhim takes orders too. From… the young Saahu. "Saano Saahu."'], { role: 'aalok', inside: false }),
    C('cargo', ['ev_shell_companies'], { inside: true, spread: 4, text: 'Search the cargo office' }),
    S('U|Five companies, one address. A laundry for money.', 'K|Young Saahu. Not the old moneylender — someone new.'),
  ]),
  m('m20', 4, 'Highway Convoy', 'fuel', 'A night convoy on the ring road.', [
    O('fuel', 10, { r: 30, text: 'Stake out the fuel station', time: 23 * 60 + 30 }),
    P('fuel', 'the convoy', { ev: 'ev_convoy_photo', r: 30 }),
    CHASE('fuel', 'motors', { vtype: 'truck', color: '#d88a2a', text: 'Follow the lead truck' }),
    S('K|A motorcycle escort. Sport bike. Patched tyre again.', 'N|(on the phone) Dai, where are you? Midnight on the ring road? You will catch a cold.'),
  ]),
  m('m21', 4, 'Mountain Handover', 'viewpoint', 'Into the hills.', [
    D('viewpoint', { text: 'Drive up the mountain road to the viewpoint' }),
    O('viewpoint', 8, { r: 25, text: 'Observe the handover' }),
    C('viewpoint', ['ev_tire_tread'], { spread: 6, text: 'Take a cast of the tyre tracks' }),
    S('U|A tread cast. Worn sport tyre, patched cut. Same as the courier bike.', 'K|Same bike, three places. Hotel, convoy, mountain.'),
  ]),
  m('m22', 4, 'The Cabin', 'cabin', 'A hideout in the forest.', [
    GO('cabin', { inside: true, text: 'Enter the Hilltop Cabin' }),
    C('cabin', ['ev_watch_receipt'], { hidden: true, inside: true, spread: 4, text: 'Search the cabin' }),
    S('A|A jeweller\'s receipt. One gold watch, cash. Name torn off.', 'N|Gold watch? Rich criminals. Not like us poor delivery boys.', 'K|(Niraj tapped his own gold watch while he said it.)'),
  ]),
  m('m23', 4, 'Old Factory', 'factory', 'Where the money was stored.', [
    GO('factory', { inside: true, text: 'Enter the abandoned factory', time: 18 * 60 }),
    C('factory', ['ev_cash_boxes'], { inside: true, spread: 8, text: 'Search the factory floor' }),
    S('K|Lookout! On a bike, heading for the river!'),
    CHASE('factory', 'bridge', { vtype: 'bike', text: 'Chase the lookout to the river' }),
  ]),
  m('m24', 4, 'Bridge Meeting', 'bridge', 'A meeting under the bridge.', [
    TEAM(
      { t: 'photo', at: 'bridge', label: 'the meeting', ev: 'ev_bridge_photo', role: 'krish', r: 30 },
      T(nElder, 'village', ['A|Ba, have you seen strangers at the bridge?', 'elder|Every Thursday, babu. A young man with a laugh like a bell. Gives sweets to the children.'], { role: 'aalok' }),
      C('bridge', ['ev_river_sample'], { role: 'kushal', spread: 6 }),
    ),
    S('U|River soil — same cement-dye mix as the bank boot print.', 'A|Everything flows to this river. And to Thursday.', 'N|Thursdays I do momo night. You are all invited, as always.'),
  ]),
  // ───────────── CHAPTER 5 — PERSONAL SECRETS ─────────────
  m('m25', 5, "Kushal's Birthday", 'home_kushal', 'Friendship — and a phone that rings.', [
    Sx({ time: 19 * 60 }, 'N|Happy birthday, scientist! I got you… a centrifuge-shaped cake.', 'U|That is the worst cake I have ever seen. I love it.', 'A|Thirty-one. Getting old, Regmi.', 'K|Remember when we were ten, the three of us stole mangoes from the temple?', 'N|And Krish took the blame. Always the hero, our Krish.'),
    { t: 'scene', lines: [L('N|One sec — my phone. …Not that one. This one. Girlfriend.'), L('U|Since when do you have a girlfriend AND two phones?'), L('N|Since I became irresistible. Back in a minute.')], set: { clue_phone: true } },
    O('home_kushal', 6, { role: 'krish', r: 4, text: 'Listen by the door' }),
    S('K|(Through the door: "…Thursday. The ledger moves to the hills. Hisab barabar.")', 'N|Who wants more cake?'),
  ]),
  m('m26', 5, "Aalok's Father", 'home_aalok', 'An old case returns.', [
    T(nFather, 'home_aalok', ['father|Saahu. I have not heard that name in fifteen years.', 'A|You worked the case, Ba?', 'father|For one day. Then the file was taken from my desk and the case was "closed". Someone in our own house.', 'father|Saahu always had a boy with him. A clever boy who ran his errands.'], { role: 'aalok' }),
    C('home_aalok', ['ev_old_case'], { inside: true, spread: 2, text: "Take your father's old file" }),
  ]),
  m('m27', 5, 'The Old Case', 'news', 'Archive research connects past and present.', [
    T(nArchivist, 'news', ['archivist|2011? Saahu? Ah — the moneylender. Vanished after a fire at his house. Family gone, except a nephew they never named.'], { inside: true }),
    B('Which two documents prove the old Saahu network and the new one are the same?', ['ev_old_case', 'ev_ledger_page', 'ev_bank_transfers', 'ev_convoy_photo'], ['ev_old_case', 'ev_ledger_page'], 'Old accounts, new accounts — the same handwriting habits.', { at: 'news:archive' }),
    S('A|The same "H.B." notation in a 2011 ledger.', 'U|Fifteen years. The business never stopped. It changed hands.'),
  ]),
  m('m28', 5, "Niraj's Delivery Day", 'home_niraj', 'A day in Niraj\'s life.', [
    Sx({ time: 10 * 60 }, 'N|Today you work for Niraj Delivery Services. Uniform optional. Speed required.', 'K|What are we delivering?', 'N|Medicine, momo, and gossip. Let us go!'),
    D('market', { time: 120, text: 'Deliver to Asan Tole Market (2:00)' }),
    D('buspark', { time: 120, text: 'Deliver to the Bus Park (2:00)' }),
    D('village', { time: 200, text: 'Deliver to Gaunbesi Village (3:20)' }),
    T(nAama, 'village', ['aama|Niraj babu! You paid my son\'s debt to those men. God bless you.', 'N|Shh, Aama, it was nothing. Hisab barabar.', 'K|Debt to which men, Aama?', 'aama|The Thursday men. But Niraj babu made them go away.'], { with: null }),
  ]),
  m('m29', 5, 'Diyo Exposed?', 'police', 'Aalok closes in on Diyo.', [
    S('A|CCTV from the night Diyo left the truck photo. Hooded. Left-handed.', 'K|(I am left-handed.)', 'A|Height around 175. I will find him.'),
    B('Which evidence describes Diyo?', ['ev_cctv_diyo', 'ev_truck_photo', 'ev_club_tab', 'ev_green_thread'], ['ev_cctv_diyo', 'ev_truck_photo'], 'What was left that night — and who left it?'),
    CH('Krish sees the CCTV still on Aalok\'s desk. What does he do?', [{ t: 'Quietly delete the file.', set: { deleted_cctv: true } }, { t: 'Leave it. Aalok deserves the truth eventually.', set: { left_cctv: true } }], { role: 'krish' }),
  ], { pre: (c) => { if (!c.evidence.includes('ev_cctv_diyo')) c.evidence.push('ev_cctv_diyo'); } }),
  m('m30', 5, 'Viewpoint at Night', 'viewpoint', 'Niraj reveals he knows Krish\'s secret.', [
    D('viewpoint', { text: 'Drive Niraj up to the viewpoint', time: null }),
    Sx({ time: 22 * 60 + 30, weather: 'clear' }, 'N|Remember when we used to come here and plan how to leave Deurali?', 'K|You were going to be a pilot.', 'N|And you were going to be a detective. Funny. You sort of are.', 'K|What do you mean?', 'N|I know, dai. Diyo. The paper lamps. I have known for a year.', 'K|…Niraj.', 'N|Relax. Your secret is safe with me. Always. Family keeps family\'s accounts.', 'K|(He meant it kindly. So why did it feel like a debt?)'),
  ], { pre: (c) => { c.flags.niraj_knows = true; } }),
  // ───────────── CHAPTER 6 — MAJOR DISCOVERIES ─────────────
  m('m31', 6, 'Shell Game', 'bank', 'Follow the money.', [
    T(nManager, 'bank', ['bankmgr|The transfers? All into an account opened by… Bhim Malla.', 'A|Bhim Malla. The old cargo boss.', 'bankmgr|Signed by his accountant. A man called Deepak.'], { role: 'aalok', inside: false }),
    C('bank', ['ev_bank_transfers'], { spread: 3, text: 'Collect the transfer printouts' }),
  ]),
  m('m32', 6, 'The Accountant', 'buspark', 'Tail Deepak.', [
    TAIL(nDeepak, 'buspark', 'hotel', { text: 'Tail Deepak the accountant' }),
    P('hotel', 'Deepak meeting Bhim', { ev: 'ev_deepak_photo', r: 30 }),
  ]),
  m('m33', 6, "Deepak's Confession", 'police', 'The front man is not the boss.', [
    T(npc('deepak2', 'Deepak (in custody)', { shirt: '#8a8a8a', glasses: true }), 'police', ['deepak2|Bhim Malla is an old man who likes money and fears prison. He is not Saahu.', 'A|Then who?', 'deepak2|I have heard his voice only. Young. Always joking. He says "hisab barabar" when he hangs up.', 'A|Half of Deurali says that.', 'deepak2|Not like him, sir. Like it is a joke only he understands.'], { role: 'aalok' }),
  ]),
  m('m34', 6, 'Bhim Malla', 'hotel', 'Confronting the front man.', [
    T(nBhim, 'hotel', ['bhim|Inspector. You have no warrant and no manners.', 'A|I have your account number and your accountant.', 'bhim|Then you have nothing. I am an old man with a signature. The boy… the boy has everything.', 'bhim|Excuse me. I have a car waiting.'], { role: 'aalok' }),
    CHASE('hotel', 'viewpoint', { vtype: 'sports', color: '#1a1a1a', text: 'Chase Bhim Malla\'s car' }),
    S('bhim|Fine! Fine. The ledger. Every account for fifteen years. The boy keeps it. I do not know where.'),
  ]),
  m('m35', 6, 'The Fire', 'factory', 'Evidence destroyed — but not all of it.', [
    Sx({ time: 5 * 60 + 30 }, 'gita|The old factory burned last night. Fire brigade says it was set deliberately.', 'U|Someone is cleaning up.'),
    GO('factory', { inside: true }),
    C('factory', ['ev_watch_strap'], { hidden: true, inside: true, spread: 7, text: 'Search the burnt factory' }),
  ]),
  m('m36', 6, 'Watch Strap', 'lab', 'A rare watch.', [
    LAB('ev_watch_strap', { q: 'Match the strap pattern to the jeweller catalogue.' }),
    T(nJeweller, 'market', ['jeweller|That model? Only three sold. One to Bhim Malla. One to a councillor who left for Australia.', 'A|And the third?', 'jeweller|Cash. A young man. Funny. He bargained me down and made me laugh while doing it.', 'K|(Niraj\'s gold watch. A birthday gift to himself, he said.)'], { role: 'aalok' }),
  ]),
  // ───────────── CHAPTER 7 — TRUST AND SUSPICION ─────────────
  m('m37', 7, 'Inconsistencies', 'police', 'Krish lays the clues out.', [
    S('K|Night one, a "puncture". No patch on his tyre next morning.', 'K|Green thread at the temple. The broken seal on his run. Club Neon greeted him by name.'),
    B('Which two clues do not fit the official story?', ['ev_niraj_alibi', 'ev_seal_bag', 'ev_shell_companies', 'ev_convoy_photo'], ['ev_niraj_alibi', 'ev_seal_bag'], 'Which clues involve someone close to the team?', { role: 'krish' }),
    S('A|You are building a case against your own cousin, Krish?', 'K|I am building a case against no one. I am asking questions.'),
  ], { pre: (c) => { if (!c.evidence.includes('ev_niraj_alibi')) c.evidence.push('ev_niraj_alibi'); } }),
  m('m38', 7, 'Tyre Tracks', 'lab', 'Kushal faces a hard result.', [
    LAB('ev_tire_tread', { q: 'Compare the tread cast with registered bikes.' }),
    S('U|The patched cut. I know this tyre. I helped patch it.', 'K|Kushal…', 'U|It is Niraj\'s bike, Krish. Two years ago, in my courtyard. I held the torch.', 'U|I need… I need to check it again.'),
  ]),
  m('m39', 7, 'The Courier', 'home_niraj', 'Tail Niraj\'s courier.', [
    TAIL(nSanjay, 'home_niraj', 'cargo', { text: 'Tail Sanjay the courier' }),
    O('cargo', 8, { r: 30, text: 'Watch the handover at Trishul Cargo' }),
    S('K|Sanjay works for Niraj Delivery. And he just handed an envelope to Hari Basnet.'),
  ]),
  m('m40', 7, 'The Second Phone', 'home_niraj', 'Searching a friend\'s home.', [
    GO('home_niraj', { inside: true, role: 'krish', text: 'Search Niraj\'s flat while he is out' }),
    C('home_niraj', ['ev_second_phone', 'ev_hb_keyring'], { hidden: true, inside: true, role: 'krish', spread: 4 }),
    S('K|"Thursday. Hisab barabar." And a keyring: H.B.', 'K|Not a person\'s initials. A phrase. His phrase.'),
  ]),
  m('m41', 7, 'Confrontation in the Rain', 'square', 'Krish asks Niraj directly.', [
    Sx({ weather: 'rain', time: 21 * 60 }, 'K|Where were you on the night Suman disappeared?', 'N|Puncture, dai. You were there when I said it.', 'K|And the second phone? The keyring?', 'N|You went to my flat? …Wow. Okay. The phone is for my bookie. I bet on cricket. You caught me. Shameful.', 'K|And the bike tyre at the mountain?', 'N|Do you know how many sport bikes are in Deurali? Krish. It is me. Your brother.'),
    CH('What does Krish do?', [{ t: 'Tell Aalok everything.', set: { told_aalok: true } }, { t: 'Say nothing — not yet.', set: { kept_quiet: true } }], { role: 'krish' }),
  ]),
  m('m42', 7, 'Aalok Knows', 'police', 'The cost of secrets lands.', [
    { t: 'scene', flagIf: { told_aalok: true }, lines: [L('A|You suspected Niraj for weeks and you said nothing?'), L('K|I was not sure.'), L('A|You were protecting him. Or yourself. Which is it, Krish?'), L('K|…Both.')] },
    { t: 'scene', flagIf: { kept_quiet: true }, lines: [L('A|I checked the CCTV again. The hooded man. Left-handed. Your build.'), L('K|Aalok—'), L('A|Not now. We will talk when this is over. Now we stop whoever moves that ledger.')] },
    S('U|Bhim said the ledger moves Thursday. Tomorrow is Thursday.', 'N|(text message) Momo night tomorrow? Everyone? 😊'),
  ]),
  // ───────────── CHAPTER 8 — THE REVELATION ─────────────
  m('m43', 8, 'The Ledger Moves', 'cargo', 'Thursday night.', [
    TEAM(
      O('cargo', 8, { r: 30, role: 'aalok', text: 'Watch the warehouse doors', time: 23 * 60 }),
      O('fuel', 8, { r: 30, role: 'kushal', text: 'Watch the fuel station road' }),
    ),
    S('A|Truck moving. One escort bike.', 'K|Patched tyre.'),
    CHASE('cargo', 'viewpoint', { vtype: 'truck', color: '#d88a2a', text: 'Follow the truck into the hills' }),
  ]),
  m('m44', 8, 'Hisab Barabar', 'viewpoint', 'The truth about Niraj.', [
    Sx({ time: 23 * 60 + 40, weather: 'fog' }, 'K|Step out of the truck.', 'N|…Hi, dai.', 'U|No. No, no, no.', 'N|Hisab barabar, Kushal. Accounts settled. Did you really never guess?', 'A|You are Saahu.', 'N|My uncle was Saahu. When his house burned, I was twelve. I kept his books. I kept everything.'),
    S('N|The puncture? I was at the bank picking up Suman. The thread? My hoodie, at the drop. The seal? I swapped the thread on my "evidence run".', 'N|Club Neon knows me. The watch was mine. The tyre was mine. I left you so many lamps, Krish. Like Diyo.', 'K|Why stay with us? Why help?', 'N|Because I love you idiots. That was never a lie. Hisab and family are different books.', 'N|And Krish — if I go down, Diyo goes down with me. Aalok, ask your friend where he goes at night.', 'N|Goodbye for now. The fog is lovely tonight.'),
  ], { pre: (c) => { c.flags.revealed = true; } }),
  m('m45', 8, 'Aftershock', 'lab', 'The team falls apart — and regroups.', [
    GO('lab', { inside: true }),
    S('U|Fifteen years. He sat in this lab and ate momo next to the evidence.', 'A|Krish. Is it true? Diyo?', 'K|Yes.', 'A|…I will deal with that later. Right now he is still out there, and he has the ledger.'),
    B('Which two clues prove "H.B." was Niraj all along?', ['ev_hb_keyring', 'ev_note_hisab', 'ev_room_key', 'ev_convoy_photo'], ['ev_hb_keyring', 'ev_note_hisab'], 'H.B. was never initials.', { at: 'police:caseboard' }),
  ]),
  m('m46', 8, 'The Master Ledger', 'cabin', 'Find what Niraj left behind.', [
    D('cabin', { text: 'Drive to the Hilltop Cabin' }),
    GO('cabin', { inside: true }),
    C('cabin', ['ev_master_ledger'], { hidden: true, inside: true, spread: 3, text: 'Search the cabin floorboards' }),
    S('U|The master ledger. Fifteen years of names. Police, councillors… and a page about Diyo.', 'K|He wrote down every lamp I ever left.'),
  ]),
  // ───────────── CHAPTER 9 — FINAL CONSEQUENCES ─────────────
  m('m47', 9, 'Old Town Lockdown', 'temple', 'Niraj runs.', [
    S('gita|Roadblocks on the ring road. He is somewhere in Old Town.', 'A|He grew up here. He knows every courtyard.'),
    O('temple', 8, { r: 25, text: 'Watch the temple square', time: 6 * 60 }),
    CHASE('temple', 'bridge', { vtype: 'bike', color: '#2f5a3a', text: 'Chase Niraj!' }),
  ]),
  m('m48', 9, 'The Bridge', 'bridge', 'Last conversation.', [
    Sx({ time: 6 * 60 + 30, weather: 'clear' }, 'N|The river. We used to throw stones from here. Remember?', 'K|I remember everything, Niraj. That is the problem.', 'N|Then remember this: everyone in that ledger hurt people. I just… kept the books.', 'U|Suman was locked in a warehouse for two days.', 'N|And he went home. Nobody died, Kushal. I made sure. That was my rule.', 'A|Rules do not make you innocent.'),
  ]),
  m('m49', 9, 'Last Choice', 'bridge', 'The decision that ends the story.', [
    CH('Krish holds the ledger. Niraj waits. Aalok watches. What does Krish do?', [
      { t: 'Hand the ledger to Aalok — and confess he is Diyo.', set: { end: 'justice' } },
      { t: 'Hand it in anonymously as Diyo — keep his secret.', set: { end: 'shadow' } },
      { t: 'Let Niraj walk away across the river.', set: { end: 'family' } },
    ], { role: 'krish' }),
    { t: 'scene', flagIf: { end: 'justice' }, lines: [L('K|Take it, Aalok. All of it. And take me too.'), L('A|…Krish Sapkota, you are under arrest. I am sorry.'), L('N|Ha. Always the hero, our Krish.')] },
    { t: 'scene', flagIf: { end: 'shadow' }, lines: [L('K|There will be an envelope on your step tonight, Inspector.'), L('A|With a paper lamp on it, I suppose.'), L('N|And me in handcuffs. Fair. Hisab barabar.')] },
    { t: 'scene', flagIf: { end: 'family' }, lines: [L('K|Go. Before I change my mind.'), L('A|Krish! No!'), L('N|Thank you, dai. I will not come back.'), L('U|You just let him go…')] },
  ]),
  m('m50', 9, 'Epilogue: Deurali', 'square', 'Consequences.', [
    { t: 'scene', flagIf: { end: 'justice' }, time: 7 * 60, lines: [L('U|Six months. Krish got two years, suspended. The ledger brought down fourteen officials.'), L('A|Diyo is retired. Officially.'), L('K|Unofficially I translate manuals. And visit Niraj on Saturdays.'), L('U|Four chiya, Didi. One for the boy who is always late. He is just… very late now.')] },
    { t: 'scene', flagIf: { end: 'shadow' }, time: 7 * 60, lines: [L('A|The ledger arrived with a paper lamp. Niraj got twelve years. Diyo was never found.'), L('A|(to Krish) Never found. Officially.'), L('K|Chiya?'), L('A|You are paying. You owe me a lot more than tea.')] },
    { t: 'scene', flagIf: { end: 'family' }, time: 7 * 60, lines: [L('U|We have not spoken in weeks, Krish.'), L('A|The ledger burned in the evidence room. Nobody knows how.'), L('K|A postcard came today. Pokhara. Just two words.'), L('U|"Hisab barabar."'), L('K|Accounts settled. Except ours.')] },
    S('K|Deurali still smells like incense and diesel.', 'K|Some accounts never settle. You just learn to carry them.'),
  ], { ending: (f) => f.end || 'shadow' }),
];

// ───────────── SIDE CASES ─────────────
export const SIDE = [
  m('s01', 1, 'Where is Bhote?', 'park', 'Find a lost dog for a child.', [
    T(npc('kid', 'Little Aarav', { height: 0.7 }), 'park', ['kid|Bhote ran away! He is brown with one white ear!']),
    C('park', ['ev_lost_dog'], { hidden: true, spread: 30, text: 'Search Shanti Park for Bhote' }),
    S('kid|Bhote! Thank you thank you!'),
  ], { side: true }),
  m('s02', 2, 'Momo Rush', 'teashop', 'A timed delivery run.', [
    T(nDidi, 'teashop', ['Didi|Hotel needs forty plates of momo, hot! Go go go!']),
    D('hotel', { time: 140, text: 'Deliver momo to Hotel Himshikhar (2:20)' }),
  ], { side: true }),
  m('s03', 2, 'Photo Contest', 'news', 'Photograph Deurali landmarks.', [
    T(nArchivist, 'news', ['archivist|Our photo contest needs the temple, the bridge and the statue. Interested?']),
    P('temple', 'the pagoda', { r: 40 }), P('bridge', 'the river bridge', { r: 40 }), P('square', 'the statue', { r: 40 }),
  ], { side: true }),
  m('s04', 3, 'Factory Ghost', 'factory', 'Kids say the factory is haunted.', [
    O('factory', 8, { inside: true, r: 15, time: 23 * 60, text: 'Wait for the ghost' }),
    C('factory', ['ev_ghost_tape'], { hidden: true, inside: true, spread: 8, text: 'Find the source of the noise' }),
    S('U|A cassette player and a fan. Teenagers. Science wins again.'),
  ], { side: true }),
  m('s05', 4, 'Mountain Rescue', 'cabin', 'A hiker is stranded.', [
    T(npc('hiker', 'Tired hiker', { cap: '#c83030' }), 'cabin', ['hiker|My ankle! Can you drive me to the hospital?'], { inside: false }),
    D('hospital', { time: 300, text: 'Drive the hiker to Bir Memorial Hospital (5:00)' }),
  ], { side: true }),
  m('s06', 5, 'Tea Shop Gossip', 'teashop', 'Settle a neighbourhood argument.', [
    T(nDidi, 'teashop', ['Didi|Two neighbours fighting over a parking spot. Talk sense into them?']),
    CH('Who gets the spot?', [{ t: 'The nurse who works nights.', set: { side_nurse: true } }, { t: 'Split days: odd and even.', set: { side_split: true } }]),
    S('Didi|Wah! Free chiya for a week.'),
  ], { side: true }),
];
