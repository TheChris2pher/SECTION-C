// Banter: short, punchy lines from the crew and their enemies during play — gunfights,
// kills, police chases, getting hurt, reviving, driving, mission start / end.
// Lines show as subtitles and are spoken by the browser voice (if voices are on).
// Host decides who speaks and broadcasts it, so everyone hears the same line.
import { G, local } from '../core/ctx.js';

const L = {
  krish: {
    kill: ['One down.', 'Stay down.', 'Next.', 'This city is ours.', 'Galli No. 7 sends regards.', 'Should have stayed home.'],
    fight: ['Spread out! Cover each other!', 'Nobody runs. Nobody hides. Push!', 'They picked the wrong galli.', 'Aim, breathe, shoot.'],
    hurt: ['I am hit — keep going!', 'Just a scratch.', 'Argh! Cover me!'],
    police: ['Police! Everyone in the car!', 'Lose them in the gallis.', 'Not today, officers.'],
    start: ['Chaar Bhai. Let us go.', 'Plan is simple: in, out, nobody gets left.', 'Masks on. Heads clear.'],
    done: ['Clean job. Momo on me.', 'That is how Chaar Bhai does it.', 'Another step up the ladder.'],
    revive: ['Up, bhai. Not dying on my watch.', 'Get up, we are not done.'],
    drive: ['Hold on to something.', 'Faster, faster…', 'Keep your heads down!'],
  },
  aalok: {
    kill: ['One less problem.', 'Down.', 'Stay down. This galli is ours.', 'Clear!'],
    fight: ['Flank left! I have right!', 'Contact! Two o\'clock!', 'Reloading — cover me!', 'Stay behind cover, idiots!'],
    hurt: ['I am hit!', 'Ah — that one stung.', 'Still standing!'],
    police: ['That is a full patrol, cut through the market!', 'I know their radio — they lose us at the river.', 'Same cops who chased me as a kid. Still slow.'],
    start: ['I hate this plan. Let us do it.', 'Remember the patrol timings.'],
    done: ['Nobody saw our faces. Good.', 'Clean job. Galli No. 7.'],
    revive: ['Breathe. Look at me. You are fine.', 'Up! On your feet!'],
    drive: ['Left, LEFT!', 'Use the side road!'],
  },
  kushal: {
    kill: ['Science!', 'Gravity wins again.', 'I did not even look. Respect.', 'Ha! Did you see that?'],
    fight: ['I am an engineer, not a soldier!', 'Shooting is just maths with noise.', 'Nobody touch my laptop!', 'Too many! Way too many!'],
    hurt: ['Aaiya! My glasses!', 'I am bleeding! …No, it is chutney. Okay.', 'Ow ow ow!'],
    police: ['Police! Why is it always police?', 'I can jam their radio… in five minutes.', 'Drive like Niraj drives!'],
    start: ['I brought snacks. For the stress.', 'Two minutes to hack, three to run.'],
    done: ['Easy. Momo time.', 'My heart rate is two hundred.'],
    revive: ['I learned this on YouTube. Probably works.', 'Wake up! I cannot carry you!'],
    drive: ['Seatbelt! Where is my seatbelt?', 'Please do not crash, please do not crash…'],
  },
  niraj: {
    kill: ['Boom! Niraj style.', 'Too easy, dai.', 'Sorry, not sorry.', 'Hisab barabar!'],
    fight: ['Party is here, dai!', 'Who invited these jokers?', 'Come on, come on!', 'Keep shooting, I am counting!'],
    hurt: ['Oi! That hurt!', 'My new jacket, yaar!', 'Still prettier than you!'],
    police: ['Police? Watch this.', 'Hold my momo — I am driving.', 'They will never catch Niraj.'],
    start: ['Engine is warm, dai.', 'Fast in, faster out.'],
    done: ['Smooth like butter.', 'Five stars, dai. Five stars.'],
    revive: ['Oi oi oi, wake up! You owe me money!', 'Up! Who else will buy momo?'],
    drive: ['Hahaha! Feel that speed!', 'Shortcut! Trust me!', 'Nobody drives like Niraj!'],
  },
};
const ENEMY = {
  street: ['Get them!', 'Whose galli is it now?', 'Hit them!'],
  bhairav: ['Bhairav rules here!', 'You will pay the hafta in blood!', 'Get the Chaar Bhai boys!'],
  baagh: ['Kaalo Baagh! Kill them!', 'Sher Bahadur wants their heads!', 'Surround them!', 'Nobody leaves!'],
  guard: ['Security! Stop right there!', 'Call for backup!', 'Hands up!'],
  seth: ['Seth-ji said no witnesses!', 'Professional work, boys!', 'Take them down quietly!'],
  police: ['Police! Drop your weapons!', 'Hands where I can see them!', 'All units, shots fired!', 'Stop! Police!'],
  swat: ['Armed police! On the ground!', 'Move in, move in!', 'Suppressing fire!'],
  army: ['City Guard! Engage!', 'For the President!', 'Flank them! Go go go!', 'Target in sight!'],
};

// Nepali (romanized) lines, used when Settings → Language is Nepali
const NE = {
  krish: {
    kill: ['Euta sakiyo.', 'Utthai nauthne.', 'Arko!', 'Yo sahar aba hamro ho.', 'Galli No. 7 ko salaam!', 'Ghar mai basnu parthyo, sathi.'],
    fight: ['Phaila! Ek arka lai cover gara!', 'Kohi bhagdaina, kohi lukdaina. Aghi badha!', 'Galat galli chhaneko ho tiniharu le.', 'Nishana, saas, goli.'],
    hurt: ['Lagyo — tara aghi badha!', 'Kehi bhayena, khali kharoch.', 'Aah! Cover gara malai!'],
    police: ['Police aayo! Sabai gadi ma!', 'Galli galli bhayera bhag!', 'Aaja hoina, hajur.'],
    start: ['Chaar Bhai. Hidau.', 'Plan simple chha: bhitra, bahira, kohi chhutdaina.', 'Mask lagau. Dimag shanta.'],
    done: ['Saphha kaam. Momo mero tira bata.', 'Chaar Bhai le yasari garchha.', 'Arko khudkilo mathi.'],
    revive: ['Uth bhai. Mero agadi marna paidaina.', 'Uth, kaam sakiyeko chhaina.'],
    drive: ['Samatera basa!', 'Chhito, aru chhito…', 'Tauko tala gara!'],
  },
  aalok: {
    kill: ['Euta tauko dukhai kam.', 'Dhalyo.', 'Bhuimai basi rah. Yo galli hamro ho.', 'Clear!'],
    fight: ['Baya bata ghera! Ma dayan herchhu!', 'Dushman! Dui baje tira!', 'Reload gardai — cover gara!', 'Cover pachhadi basa, murkha ho!'],
    hurt: ['Malai lagyo!', 'Aah — yo ta poleko jasto lagyo.', 'Ajhai ubhieko chhu!'],
    police: ['Pura patrol aayo, bazar bhayera kata!', 'Radio thaha chha — khola pari pugepachhi chhutchha.', 'Sano chhanda lakhetne tei police. Ajhai dhila.'],
    start: ['Yo plan man pardaina. Tara garau.', 'Patrol ko time yaad gara.'],
    done: ['Kasaile anuhar dekhena. Ramro.', 'Safa kaam. Galli No. 7.'],
    revive: ['Saas fera. Mero aankha ma hera. Thik chhau.', 'Uth! Khutta ma ubhi!'],
    drive: ['Baya, BAYA!', 'Bhitri bato lau!'],
  },
  kushal: {
    kill: ['Science!', 'Feri gravity le jityo.', 'Maile hereko pani thiina. Respect.', 'Ha! Dekhis?'],
    fight: ['Ma engineer ho, sipahi hoina!', 'Goli hannu bhaneko maths ho, awaj matra badhi.', 'Mero laptop kasaile nachhunu!', 'Dherai bhaye! Ekdam dherai!'],
    hurt: ['Aaiya! Mero chashma!', 'Ragat aayo! …Haina, achar raichha. Thik chha.', 'Aiya aiya aiya!'],
    police: ['Police! Sadhai police kina?', 'Radio jam garna sakchhu… paanch minute ma.', 'Niraj jasto chalau na!'],
    start: ['Khaja lyaeko chhu. Tension ko lagi.', 'Dui minute hack, teen minute bhag.'],
    done: ['Sajilo. Momo time.', 'Mero mutu dui saya ma dhadkirahechha.'],
    revive: ['YouTube ma sikeko ho. Sayad chalchha.', 'Uth! Ma bokna sakdina!'],
    drive: ['Seatbelt! Mero seatbelt kaha?', 'Please crash nagar, please crash nagar…'],
  },
  niraj: {
    kill: ['Dhamaka! Niraj style!', 'Ekdam sajilo, dai.', 'Sorry, tara sorry hoina.', 'Hisab barabar!'],
    fight: ['Party aayo, dai!', 'Yo joker haru lai kasle bolayo?', 'Aija, aija!', 'Hannu, ma gandaichhu!'],
    hurt: ['Oi! Dukhyo!', 'Mero naya jacket, yaar!', 'Tai bhanda ta ramro chhu ajhai!'],
    police: ['Police? Hera aba.', 'Mero momo samata, ma chalaunchhu!', 'Niraj lai kasaile samatna sakdaina.'],
    start: ['Engine taato chha, dai.', 'Chhito bhitra, jhan chhito bahira.'],
    done: ['Makhan jasto smooth.', 'Paanch star, dai. Paanch star.'],
    revive: ['Oi oi oi, uth! Malai paisa tirna baki chha!', 'Uth! Natra momo kasle kinchha?'],
    drive: ['Hahaha! Speed mahasus gar!', 'Shortcut! Bharosa gar!', 'Niraj jasto kasaile chalaudaina!'],
  },
};
const ENEMY_NE = {
  street: ['Samata tiniharu lai!', 'Aba kasko galli ho?', 'Han!'],
  bhairav: ['Yaha Bhairav ko raj chha!', 'Hafta ragat le tirchhas!', 'Chaar Bhai ka keta haru lai samata!'],
  baagh: ['Kaalo Baagh! Maar tiniharu lai!', 'Sher Bahadur lai tiniharu ko tauko chahiyo!', 'Ghera!', 'Kohi pani jandaina!'],
  guard: ['Security! Tyahi roki!', 'Backup bolau!', 'Haat mathi!'],
  seth: ['Seth-ji le gawah nachhodnu bhannu bhayo!', 'Professional kaam, keta ho!', 'Chupchap sakau!'],
  police: ['Police! Hathiyar phaal!', 'Haat dekhine gari rakha!', 'Sabai unit, goli chalyo!', 'Roki! Police!'],
  swat: ['Armed police! Bhuimai bas!', 'Aghi badha, aghi badha!', 'Firing jari rakha!'],
  army: ['City Guard! Firing suru gara!', 'Rashtrapati ko lagi!', 'Ghera! Jau jau jau!', 'Target dekhiyo!'],
};
const lang = () => G.settings?.lang === 'ne';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cool = {};
export const Banter = {
  say(who, kind, force = false) {
    if (!G.isHost || G.dialogueActive) return;
    const pool = (lang() ? NE : L)[who]?.[kind]; if (!pool) return;
    const now = G.t; if (!force && ((cool[who] || -99) > now - 7 || (cool._any || -99) > now - 2.5)) return;
    cool[who] = now; cool._any = now;
    const text = pick(pool); G.events.emit('bark', who, text); G.net?.broadcast({ t: 'bark', who, text });
  },
  enemy(e) {
    if (!G.isHost || G.dialogueActive || (cool._enemy || -99) > G.t - 6) return; cool._enemy = G.t;
    const E = lang() ? ENEMY_NE : ENEMY; const text = pick(E[e.faction] || E.street), name = e.name || e.F?.name || 'Enemy';
    G.events.emit('enemySay', name, text, e); G.net?.broadcast({ t: 'enemySay', name, text });
  },
  crew() { return Object.values(G.actors).filter(a => !(a.downT > 0)); },
  init() {
    G.events.on('enemyDown', (e, by) => { if (by && L[by.id] && Math.random() < 0.55) this.say(by.id, 'kill'); });
    G.events.on('downed', (a) => { const o = this.crew().filter(x => x !== a); if (o.length) setTimeout(() => this.say(o[Math.floor(Math.random() * o.length)].id, 'revive', true), 900); });
    G.events.on('wanted', (n, up) => { if (up && n >= 1) { const c = this.crew(); if (c.length) this.say(c[Math.floor(Math.random() * c.length)].id, 'police'); } });
    G.events.on('missionStart', () => setTimeout(() => this.say(['krish', 'aalok', 'kushal', 'niraj'][Math.floor(Math.random() * 4)], 'start', true), 6000));
    G.events.on('missionComplete', () => setTimeout(() => this.say(['krish', 'niraj', 'kushal', 'aalok'][Math.floor(Math.random() * 4)], 'done', true), 1500));
  },
  // called every frame on the host
  update(dt) {
    if (!G.isHost || !G.running) return;
    this.t = (this.t || 0) - dt; if (this.t > 0) return; this.t = 1;
    const enemies = G.Combat?.enemies?.filter(e => e.hostile) || [];
    if (enemies.length) {
      const near = enemies.find(e => Object.values(G.actors).some(a => a.pos.distanceTo(e.pos) < 45));
      if (near && Math.random() < 0.25) this.enemy(near);
      const c = this.crew().filter(a => a.combatTarget || a === local()); if (c.length && Math.random() < 0.18) this.say(c[Math.floor(Math.random() * c.length)].id, 'fight');
    }
    for (const a of this.crew()) if (a.lastHurt && G.t - a.lastHurt < 1 && a.hp < 70 && Math.random() < 0.3) this.say(a.id, 'hurt');
    const me = local(); if (me?.vehicle && Math.abs(me.vehicle.speed) > 22 && Math.random() < 0.06) { const pass = Object.values(G.actors).filter(a => a.vehicle === me.vehicle && a !== me); const s = pass[0] || me; this.say(s.id, 'drive'); }
  },
};
export const BANTER_DATA = { L, NE, ENEMY, ENEMY_NE };
