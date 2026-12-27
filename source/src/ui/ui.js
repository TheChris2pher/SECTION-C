// MAHANAGAR — all menus, HUD, map, journal, empire board, settings,
// touch controls and gamepad menu navigation. Every button does something.
import { tr } from '../game/story_ne.js';
import { devOn, redeem } from '../game/dev.js';
import * as THREE from 'three';
import { G, GAME_TITLE, GAME_VERSION, local } from '../core/ctx.js';
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { Music, STATIONS } from '../core/music.js';
import { saveSettings, applyPreset, PRESETS, DEFAULT_BINDS, defaultSettings, recommendPreset } from '../core/settings.js';
import { newProfile } from '../core/save.js';
import { saveAll, newCampaign, hasCampaign, exportSave, importSave, deleteSlot, loadAll, SLOTS, slotName, activeSlot, setActiveSlot } from '../core/save.js';
import { esc, rng } from '../core/util.js';
import { CHARACTERS, CHAR, OUTFITS, xpForLevel } from '../actors/characters.js';
import { Human } from '../actors/human.js';
import { RealHuman, realHumansReady } from '../actors/realhuman.js';
import { VTYPES } from '../vehicles/vehicles.js';
import { POIS, POI, REGIONS, LINES, MOUNTAIN_ROAD, RIVER_Z, WORLD_SIZE } from '../world/world.js';
import { OUTER_POIS, DISTRICTS, GL, HALF, districtAt } from '../world/outer.js';
const ALLPOIS = [...POIS, ...OUTER_POIS];
import { Interact } from '../game/interaction.js';
import { Dialogue } from '../game/dialogue.js';
import { MAIN, SIDE, CHAPTERS } from '../game/story.js';
import { Combat, WEAPONS, WEAPON_ORDER } from '../game/combat.js';
import { Cam } from '../actors/actor.js';
import { Route } from '../game/route.js';

const $ = (sel, el = document) => el.querySelector(sel);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const keyName = (c) => (c || '').replace(/^Key/, '').replace(/^Digit/, '').replace('Left', ' L').replace('Right', ' R').replace('Escape', 'Esc').replace('Space', 'Space');
const startSession = (o) => G.startSession(o), endSession = (r) => G.endSession(r); // bound in main.js

const ENDINGS = { raja: ['MAHANAGAR KO RAJA', 'Four boys from Galli No. 7 now run the whole city. Chaar Bhai — forever.'] };
const TIPS = ['Tip: press V to switch between third-person and first-person.', 'Tip: AI teammates take over any character no human is playing.', 'Tip: press C (or use the board at the hideout) for the Empire Board — turf, rivals, crew and cash.', 'Tip: the case board is in the Police HQ — or press C.', 'Tip: press Tab for your phone: call your car, regroup the team.', 'Tip: Nepal drives on the left. So does Mahanagar.'];

export const UI = {
  stack: [], portraits: {}, hudT: 0, toastQ: [],
  init() {
    const root = h('<div id="ui"></div>'); document.body.appendChild(root); this.root = root;
    document.documentElement.style.setProperty('--ui', G.settings.uiScale);
    root.appendChild(h(`<div id="hud" class="hidden">
      <div class="tl"><div class="badge" id="hBadge"></div><div class="mission" id="hMission"></div></div>
      <canvas id="minimap" width="190" height="190"></canvas><div id="clock"></div>
      <div id="prompt" class="hidden"></div><div id="hint"></div><div id="bark"></div>
      <div id="speedo" class="hidden"></div><div id="mp" class="hidden"></div>
      <div id="subs" class="hidden"></div><div id="toasts"></div>
      <div id="xhair"><i></i><b id="hitm"></b></div><div id="vitals"><div class="bar hp"><i id="hpB"></i></div><div class="bar ar"><i id="arB"></i></div></div>
      <div id="weap"></div><div id="wanted"></div><div id="crew"></div><div id="downed" class="hidden"><h2>BEHOSH</h2><p id="downT"></p></div><div id="hurt"></div></div>`));
    root.appendChild(h('<div id="flash"></div>')); root.appendChild(h('<div id="fade"></div>'));
    this.hud = $('#hud'); this.mini = $('#minimap').getContext('2d');
    $('#subs').addEventListener('click', (e) => { if (e.target.closest('.skip')) Dialogue.skip(); else Dialogue.advance(); });
    G.events.on('toast', (t) => this.toast(t));
    G.events.on('hint', (t) => { $('#hint').textContent = t; clearTimeout(this._hint); this._hint = setTimeout(() => $('#hint').textContent = '', 1200); });
    G.events.on('bark', (id, t) => { t = tr(t); const c = CHAR[id]; this.bark(`${c ? c.short : Dialogue.speakerName(id)}: "${t}"`, c ? c.color : '#ffe9b0'); Audio.speak(c ? id : 'npc', t, { bark: true }); });
    G.events.on('npcSay', (n, t) => { const me = local(); if (!me || n.pos.distanceTo(me.pos) > 18) return; this.bark(`Passer-by: "${t}"`, '#cfc8b8'); if (G.settings.npcVoices) Audio.speak('npc', t, { ...n.voice, bark: true, slot: 4 + (n.voice.pitch * 10 | 0) }); });
    G.events.on('enemySay', (name, t) => { this.bark(`${name}: "${t}"`, '#ff8a7a'); if (G.settings.npcVoices) Audio.speak('npc', t, { pitch: 0.8, rate: 1.1, bark: true, slot: 9 }); });
    G.events.on('npcTalk', (n, lines) => this.localTalk('Passer-by', lines, n));
    G.events.on('chatter', (t) => this.bark(`Passer-by: "${t}"`, '#cfc8b8'));
    G.events.on('dialogue', (line) => this.subtitle(line));
    // movie letterbox during dialogue scenes
    { const mk = (top) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;left:0;right:0;${top ? 'top' : 'bottom'}:0;height:0;background:#000;z-index:2;pointer-events:none;transition:height .45s ease`; document.body.appendChild(d); return d; };
      const t = mk(true), b = mk(false);
      const st = document.createElement('style'); st.textContent = 'body.cinema #hud > * { opacity: 0; transition: opacity .4s; pointer-events: none; } #cinesub { position: fixed; left: 0; right: 0; bottom: 0; height: 11vh; display: flex; align-items: center; justify-content: center; z-index: 3; color: #f2f2f2; font: 600 clamp(14px, 2.2vh, 22px)/1.35 system-ui, sans-serif; text-align: center; padding: 0 6vw; opacity: 0; transition: opacity .3s; cursor: pointer; } body.cinema #cinesub { opacity: 1; } #cinesub b { margin-right: .45em; }';
      const cs = document.createElement('div'); cs.id = 'cinesub'; document.body.appendChild(cs);
      cs.addEventListener('click', () => Dialogue.advance());
      G.events.on('dialogue', (line) => { cs.innerHTML = line ? `<span><b style="color:${line.color}">${esc(line.name)}:</b>${esc(line.text)}</span>` : ''; }); document.head.appendChild(st);
      G.events.on('letterbox', (on) => { t.style.height = b.style.height = on ? '11vh' : '0'; document.body.classList.toggle('cinema', !!on); }); }
    // cutscene skip button + GTA-style mission title card
    { const st = document.createElement('style'); st.textContent = '#cskip { position: fixed; right: 2.2vw; top: calc(11vh + 1.2vh); z-index: 4; background: rgba(0,0,0,.55); color: #eee; border: 1px solid rgba(255,255,255,.35); border-radius: 4px; font: 600 13px system-ui, sans-serif; letter-spacing: .08em; padding: 7px 14px; cursor: pointer; opacity: 0; pointer-events: none; transition: opacity .4s; } body.cutscene #cskip { opacity: .85; pointer-events: auto; } #cskip:hover { opacity: 1; } #mtitle { position: fixed; left: 0; right: 0; top: 38vh; z-index: 4; text-align: center; pointer-events: none; opacity: 0; transition: opacity .8s; color: #fff; text-shadow: 0 3px 14px rgba(0,0,0,.8); } #mtitle .s { font: 700 clamp(11px, 1.6vh, 16px) system-ui, sans-serif; letter-spacing: .45em; color: #e8c170; } #mtitle .t { font: 400 clamp(34px, 7vh, 76px)/1.1 Georgia, \'Times New Roman\', serif; letter-spacing: .06em; margin-top: .25em; } #mtitle .l { width: 0; height: 2px; background: #e8c170; margin: .5em auto 0; transition: width 1.2s ease; } #mtitle.on .l { width: min(380px, 40vw); }';
      document.head.appendChild(st);
      const sk = document.createElement('button'); sk.id = 'cskip'; sk.textContent = 'SKIP ▶▶'; sk.title = 'Skip cutscene (Enter)'; document.body.appendChild(sk);
      sk.addEventListener('click', (e) => { e.stopPropagation(); G.Cutscene?.requestSkip(); });
      G.events.on('cutscene', (on) => document.body.classList.toggle('cutscene', !!on));
      const mt = document.createElement('div'); mt.id = 'mtitle'; document.body.appendChild(mt); let mtT = 0;
      G.events.on('missionTitle', ({ title, sub }) => { mt.innerHTML = `<div class="s">${esc(sub || '')}</div><div class="t">${esc(title)}</div><div class="l"></div>`; mt.style.opacity = 1; requestAnimationFrame(() => mt.classList.add('on')); clearTimeout(mtT); mtT = setTimeout(() => { mt.style.opacity = 0; mt.classList.remove('on'); }, 3800); if (G.isHost) G.net?.broadcast?.({ t: 'mtitle', title, sub }); }); }
    G.events.on('missionComplete', (m, r) => { this.toast(`✔ ${m.title} — +${r.xp} XP, +Rs ${r.money}`, true); if (G.campaign.ending && (m.id === MAIN[MAIN.length - 1].id)) setTimeout(() => this.open('ending'), 2500); });
    G.events.on('missionFail', (t) => this.toast('✖ ' + t + ' Retrying…', true));
    G.events.on('flash', () => { const f = $('#flash'); f.style.opacity = 0.8; setTimeout(() => f.style.opacity = 0, 120); });
    G.events.on('fade', (s) => { const f = $('#fade'); f.style.opacity = 1; setTimeout(() => f.style.opacity = 0, s * 1000); });
    G.events.on('openUI', (kind, s, cb) => this.open(kind, { s, cb }));
    G.events.on('settings', () => document.documentElement.style.setProperty('--ui', G.settings.uiScale));
    G.events.on('hitmark', (kill) => { const m = $('#hitm'); m.className = kill ? 'kill' : 'hit'; clearTimeout(this._hm); this._hm = setTimeout(() => m.className = '', 160); });
    G.events.on('hurt', () => { const h = $('#hurt'); h.style.opacity = 0.55; clearTimeout(this._hu); this._hu = setTimeout(() => h.style.opacity = 0, 180); });
    G.events.on('wanted', (n, up) => { if (up) this.toast(n === 1 ? '★ The police are after you' : `${'★'.repeat(n)} Wanted level ${n}`); });
    G.events.on('respawned', () => {});
    this.buildTouch();
    addEventListener('pointerdown', () => { Audio.init(); Audio.resume(); }, { once: false });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.running && !this.stack.length && Input.lastDevice === 'keyboard') this.open('pause'); });
  },
  loading(text, p) {
    let l = $('.loading');
    if (!l) { l = h(`<div class="loading"><div class="title" style="font-size:3.2em">MAHA<b>NAGAR</b></div><div class="bar"><i></i></div><div class="dim small" id="ltext"></div><div class="dim small" style="position:absolute;bottom:24px">${TIPS[Math.floor(Math.random() * TIPS.length)]}</div></div>`); this.root.appendChild(l); }
    $('#ltext').textContent = text; $('.bar > i', l).style.width = (p * 100) + '%';
    if (p >= 1) setTimeout(() => l.remove(), 300);
  },
  fatal(e) { this.root.appendChild(h(`<div class="screen"><div class="panel"><h2>Something went wrong</h2><p>${esc(e.message || e)}</p><p class="dim">Your browser may not support WebGL 2. Try the latest Chrome, Edge or Firefox, and update your graphics driver.</p><button onclick="location.reload()">Reload</button></div></div>`)); },

  // ----------------------------------------------------------- screens
  clearScreens() { for (const s of this.stack) s.el.remove(); this.stack = []; $('.mm')?.remove(); G.uiBlocking = false; },
  push(el, onBack, name) { this.root.appendChild(el); this.stack.push({ el, onBack, name }); G.uiBlocking = true; Input.release(); this.focusFirst(el); return el; },
  pop() { const s = this.stack.pop(); if (s) s.el.remove(); G.uiBlocking = this.stack.length > 0; if (!this.stack.length && G.running) G.paused = false; const top = this.stack[this.stack.length - 1]; if (top) this.focusFirst(top.el); else if ($('.mm')) this.focusFirst($('.mm')); },
  back() { const s = this.stack[this.stack.length - 1]; if (!s) return; if (s.onBack === false) return; Audio.ui(); s.onBack ? s.onBack() : this.pop(); },
  focusFirst(el) { if (Input.lastDevice === 'pad') { const b = el.querySelector('button:not([disabled])'); b && b.focus(); } },
  screen(inner, cls = '') { return h(`<div class="screen"><div class="panel ${cls}">${inner}</div></div>`); },

  mainMenu() {
    this.clearScreens(); this.hud.classList.add('hidden'); this.showTouch(false); G.inMenu = true;
    const has = hasCampaign(), c = G.saveData.campaigns[activeSlot()];
    const el = h(`<div class="screen mm" style="justify-content:flex-start;padding-left:8vw;background:linear-gradient(90deg,rgba(0,0,0,0.85),rgba(0,0,0,0.1))">
      <div class="menu"><div class="title" style="font-size:3.4em;margin-bottom:0.1em">MAHA<b>NAGAR</b></div>
      <div class="dim small" style="margin-bottom:1.2em;letter-spacing:0.2em">CHAAR BHAI · A CRIME EMPIRE STORY · v${GAME_VERSION}</div>
      ${has ? `<button data-a="continue" class="primary">Continue <span class="dim small">· ${slotName(activeSlot())} · Chapter ${MAIN[Math.min(c.mission, MAIN.length - 1)].ch}, mission ${Math.min(c.mission + 1, MAIN.length)}/${MAIN.length}</span></button>` : ''}
      <button data-a="new">New Game</button>${SLOTS.some(x => hasCampaign(x)) ? '<button data-a="load">Load Game</button>' : ''}<button data-a="story">Story Mode</button>${devOn() ? '<button data-a="dev">★ Mission Select</button>' : ''}<button data-a="mp">Multiplayer</button>
      <button data-a="private">Private Room</button><button data-a="public">Public Matchmaking</button>
      <button data-a="chars">Character Selection</button><button data-a="settings">Settings</button><button data-a="credits">Credits</button><button data-a="exit">Exit</button></div></div>`);
    this.root.appendChild(el);
    el.addEventListener('click', (e) => { const a = e.target.closest('button')?.dataset.a; if (!a) return; Audio.init(); Audio.ui(); this.menuAction(a); });
    this.focusFirst(el);
  },
  menuAction(a) {
    const has = hasCampaign();
    if (a === 'load') return this.slotPicker('load');
    if (a === 'dev') return this.missionSelect();
    if (a === 'continue') return this.charSelect({ title: 'Continue — choose your character', onPick: (ch) => this.soloStart(ch, false) });
    if (a === 'new') return this.slotPicker('new');
    if (a === 'story') return this.storyMode();
    if (a === 'mp') return this.mpMenu();
    if (a === 'private') return this.privateRoom();
    if (a === 'public') return this.publicMatch();
    if (a === 'chars') return this.charSelect({ title: 'Character Selection — your default protagonist', onPick: (ch) => { G.profile.lastChar = ch; saveAll(); this.pop(); this.toast(`${CHAR[ch].name} selected`); } });
    if (a === 'settings') return this.open('settings');
    if (a === 'credits') return this.open('credits');
    if (a === 'exit') { this.push(this.screen(`<h2>Thanks for playing MAHANAGAR</h2><p class="dim">Your progress is saved. You can close this browser tab now.</p><button data-b>Back to menu</button>`)); $('[data-b]', this.stack.at(-1).el).onclick = () => this.pop(); try { window.close(); } catch {} }
  },
  // ★ owner-only: play any mission. From the menu it starts the active save at that mission;
  // in a game (host) it jumps the whole crew there, friends included.
  missionSelect(inGame = false) {
    if (!devOn()) return;
    const c = G.saveData.campaigns[activeSlot()], cur = inGame ? G.campaign?.mission : c?.mission;
    const rows = CHAPTERS.slice(1).map((name, i) => { const ch = i + 1, ms = MAIN.filter(m => m.ch === ch), ss = SIDE.filter(m => m.ch === ch);
      return `<h3 style="margin:0.8em 0 0.3em">Chapter ${ch}: ${esc(name)}</h3><div class="msel">${ms.map(m => `<button data-m="${m.id}" ${MAIN.indexOf(m) === cur ? 'class="primary"' : ''}>${MAIN.indexOf(m) + 1}. ${esc(m.title)}</button>`).join('')}${ss.map(m => `<button data-m="${m.id}" class="side">Side: ${esc(m.title)}</button>`).join('')}</div>`; }).join('');
    const el = this.push(this.screen(`<h2>★ Mission Select <span class="small dim">(only on this device)</span></h2>
      <p class="small dim">${inGame ? 'Jumps the whole crew to the mission start. Earlier missions count as done.' : `Starts ${slotName(activeSlot())} at the mission you pick. Earlier missions count as done.`}</p>
      <div style="max-height:60vh;overflow:auto">${rows}</div><button data-a="back">Back</button>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Audio.ui();
      if (b.dataset.a === 'back') return this.pop();
      const id = b.dataset.m; if (!id) return;
      if (inGame) { G.missions.jumpTo(id); this.clearScreens(); return; }
      this.charSelect({ title: 'Mission Select — choose your character', onPick: (ch) => { this.soloStart(ch, !hasCampaign()); setTimeout(() => G.missions?.jumpTo(id), 600); } });
    });
  },
  slotInfo(x) {
    const c = G.saveData.campaigns[x]; if (!c) return '<span class="dim">Empty</span>';
    const p = x === 'private' ? G.saveData.profile : G.saveData.profiles?.[x];
    return `Chapter ${MAIN[Math.min(c.mission, MAIN.length - 1)].ch} · mission ${Math.min(c.mission + 1, MAIN.length)}/${MAIN.length} · ${c.side.length}/${SIDE.length} side${p ? ` · Rs ${p.money.toLocaleString()}` : ''}${c.ending ? ' · finished' : ''}`;
  },
  // New Game / Load Game: five separate saves. A new game never erases another slot.
  slotPicker(mode) {
    const list = mode === 'load' ? SLOTS.filter(x => hasCampaign(x)) : SLOTS;
    const el = this.push(this.screen(`<h2>${mode === 'load' ? 'Load Game' : 'New Game — choose a save slot'}</h2>
      <p class="dim small">${mode === 'load' ? 'Each save has its own story, money and levels.' : 'Pick an empty slot to keep your other games. Picking a used slot replaces that save only.'}</p>
      <div class="menu">${list.map(x => `<div class="row"><button data-s="${x}" ${x === activeSlot() ? 'class="primary"' : ''} style="flex:1;text-align:left"><b>${slotName(x)}</b> <span class="small">— ${this.slotInfo(x)}</span></button>${mode === 'load' ? `<button data-d="${x}" title="Delete">🗑</button>` : ''}</div>`).join('')}
      <button data-a="back">Back</button></div>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Audio.ui();
      if (b.dataset.a === 'back') return this.pop();
      if (b.dataset.d) return this.confirm(`Delete ${slotName(b.dataset.d)} permanently?`, () => { deleteSlot(b.dataset.d); this.pop(); this.mainMenu(); });
      const x = b.dataset.s; if (!x) return;
      const go = () => { setActiveSlot(x); saveAll(); this.charSelect({ title: `${mode === 'load' ? 'Load' : 'New Game'} · ${slotName(x)} — choose your character`, onPick: (ch) => this.soloStart(ch, mode === 'new') }); };
      if (mode === 'new' && hasCampaign(x)) this.confirm(`${slotName(x)} already has a game. Replace it? (Your other saves are not touched.)`, go); else go();
    });
  },
  storyMode() {
    const c = G.saveData.campaigns[activeSlot()];
    const el = this.push(this.screen(`<h2>Story Mode</h2>
      ${c ? `<p>${slotName(activeSlot())}: Chapter <b>${MAIN[Math.min(c.mission, MAIN.length - 1)].ch}</b> · ${c.completed.length}/${MAIN.length} main missions · ${c.side.length}/${SIDE.length} side joses${c.ending ? ` · Ending: <b>${ENDINGS[c.ending]?.[0]}</b>` : ''}</p>` : '<p class="dim">No story started yet.</p>'}
      <div class="menu">${c ? '<button data-a="continue" class="primary">Continue story (solo)</button>' : ''}<button data-a="new">${c ? 'Restart story' : 'Begin story'} (solo)</button>
      <button data-a="export">Export save file</button><label class="row"><button data-a="import">Import save file</button><input type="file" accept=".json" class="hidden" id="imp"></label>
      ${c ? '<button data-a="del">Delete private campaign</button>' : ''}<button data-a="back">Back</button></div>`));
    el.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return; Audio.ui();
      if (a === 'back') this.pop();
      if (a === 'continue' || a === 'new') { this.pop(); this.menuAction(a); }
      if (a === 'export') exportSave();
      if (a === 'import') $('#imp', el).click();
      if (a === 'del') this.confirm(`Delete ${slotName(activeSlot())} permanently?`, () => { deleteSlot(activeSlot()); this.pop(); this.mainMenu(); });
    });
    $('#imp', el).onchange = (e) => { const f = e.target.files[0]; if (f) importSave(f, (ok) => { this.toast(ok ? 'Save imported' : 'Invalid save file'); if (ok) this.mainMenu(); }); };
  },
  confirm(text, yes) {
    const el = this.push(this.screen(`<p>${esc(text)}</p><div class="row"><button data-y class="primary">Yes</button><button data-n>No</button></div>`));
    $('[data-y]', el).onclick = () => { this.pop(); yes(); }; $('[data-n]', el).onclick = () => this.pop();
  },
  soloStart(ch, fresh) {
    this.clearScreens();
    G.isHost = true; G.net = null;
    const slot = activeSlot(); setActiveSlot(slot);
    if (fresh) { G.saveData.profiles ||= {}; if (slot === 'private') G.saveData.profile = newProfile(); else G.saveData.profiles[slot] = newProfile(); setActiveSlot(slot); }
    let c = fresh || !hasCampaign(slot) ? newCampaign() : G.saveData.campaigns[slot];
    if (fresh) { c.time = 6 * 60 + 15; c.pos = null; }
    G.saveData.campaigns[slot] = c;
    const asg = {}; for (const x of CHARACTERS) asg[x.id] = x.id === ch ? 'local' : 'ai';
    startSession({ campaign: c, slot, assignments: asg });
    if (fresh) setTimeout(() => this.toast('Go to the yellow marker on the map to start the first mission. Your crew follows you.', true), 1500);
  },

  // ---- portraits rendered once with an offscreen renderer
  portrait(id) {
    if (this.portraits[id]) return this.portraits[id];
    try {
      const r = this._pr ||= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(256, 256); r.outputColorSpace = THREE.SRGBColorSpace;
      let cam0 = null; const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x444455, 1.6)); const dl = new THREE.DirectionalLight(0xffeedd, 2.5); dl.position.set(1, 2, 3); sc.add(dl);
      const real = realHumansReady() && G.settings.realChars !== false;
      const hm = real ? new RealHuman(CHAR[id].look) : new Human(CHAR[id].look, 'high'); hm.animate(0.5, 'idle', 0, { look: 0, fidget: CHAR[id].idle === 'look' ? null : CHAR[id].idle }); sc.add(hm.root); hm.root.rotation.y = 0.35;
      if (real) { const h = CHAR[id].look.meters || 1.75; cam0 = [0.35, h * 0.86, 1.6, h * 0.8]; }
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); if (cam0) { cam.position.set(cam0[0], cam0[1], cam0[2]); cam.lookAt(0, cam0[3], 0); } else { cam.position.set(0.3, 1.5, 2.9); cam.lookAt(0, 1.3, 0); }
      r.render(sc, cam); this.portraits[id] = r.domElement.toDataURL();
    } catch { this.portraits[id] = ''; }
    return this.portraits[id];
  },
  charSelect({ title, onPick, taken = {}, current = null, onBack }) {
    const cards = CHARACTERS.map(c => `<div class="card ${taken[c.id] ? 'taken' : ''} ${current === c.id ? 'sel' : ''}" data-c="${c.id}" tabindex="0">
      ${taken[c.id] ? `<span class="tag who">${esc(taken[c.id])}</span>` : ''}<img src="${this.portrait(c.id)}" alt="">
      <h3 style="margin:0.5em 0 0.1em;color:${c.color}">${c.name}</h3><div class="tag">${c.role}</div>
      <p class="small">${c.personality}</p><p class="small dim">${c.gameplay}</p>
      <div class="small"><b>Abilities:</b> ${c.abilities.map(a => `${a.name} (Lv ${a.lvl})`).join(' · ')}</div>
      <p class="small dim">${c.bio}</p><button data-pick="${c.id}" ${taken[c.id] ? 'disabled' : ''}>${taken[c.id] ? 'Taken' : current === c.id ? 'Selected' : 'Select'}</button></div>`).join('');
    const el = this.push(this.screen(`<h2>${esc(title)}</h2><p class="dim small">Characters you don't pick are played by AI teammates.</p><div class="grid chars">${cards}</div><div class="row" style="margin-top:1em"><button data-back>Back</button></div>`), onBack);
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b && !b.disabled) { Audio.ui(); onPick(b.dataset.pick); } if (e.target.closest('[data-back]')) onBack ? onBack() : this.pop(); });
    return el;
  },

  // ----------------------------------------------------------- multiplayer
  mpMenu() {
    const el = this.push(this.screen(`<h2>Multiplayer</h2><p class="dim small">Play the story with 1–4 friends on different devices over the internet. Missing characters are played by AI.</p>
      <div class="set"><span>Your name</span><input id="pname" maxlength="20" value="${esc(G.settings.playerName)}"></div><br>
      <div class="menu"><button data-a="private" class="primary">Create private room</button><button data-a="join">Join with room code</button><button data-a="public">Public matchmaking</button><button data-a="back">Back</button></div>`));
    $('#pname', el).onchange = (e) => { G.settings.playerName = e.target.value.trim() || G.settings.playerName; saveSettings(); };
    el.addEventListener('click', (e) => { const a = e.target.closest('button')?.dataset.a; if (!a) return; Audio.ui(); G.settings.playerName = $('#pname', el).value.trim() || G.settings.playerName; saveSettings(); if (a === 'back') this.pop(); if (a === 'private') this.privateRoom(); if (a === 'join') this.joinRoom(); if (a === 'public') this.publicMatch(); });
  },
  busy(text) { const el = this.push(this.screen(`<h3 id="busyT">${esc(text)}</h3><p class="dim small">Connecting peer-to-peer. This needs an internet connection.</p><button data-x>Cancel</button>`)); $('[data-x]', el).onclick = () => { G.net?.close(); G.net = null; this.pop(); }; return (t) => { const b = $('#busyT', el); if (b) b.textContent = t; }; },
  async privateRoom() {
    const n = G.makeNet(); this.busy('Creating private room…');
    try { await n.host(); this.pop(); this.lobby(); } catch (e) { this.pop(); this.toast(e.message); G.net = null; }
  },
  joinRoom() {
    const el = this.push(this.screen(`<h2>Join with room code</h2><input id="code" maxlength="8" placeholder="e.g. K7QPM" style="font-size:1.6em;letter-spacing:0.3em;text-transform:uppercase;width:10em"><div class="row" style="margin-top:1em"><button data-j class="primary">Join</button><button data-b>Back</button></div>`));
    const inp = $('#code', el); setTimeout(() => inp.focus(), 50);
    const go = async () => { const code = inp.value.trim(); if (!code) return; const n = G.makeNet(); this.busy('Joining room ' + code.toUpperCase() + '…'); try { await n.join(code, G.profile.lastChar); this.pop(); this.pop(); this.lobby(); } catch (e) { this.pop(); this.toast(e.message); G.net = null; } };
    $('[data-j]', el).onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); }; $('[data-b]', el).onclick = () => this.pop();
  },
  async publicMatch() {
    const n = G.makeNet(); const st = this.busy('Searching public rooms…');
    try { await n.quickMatch(G.profile.lastChar, st); this.pop(); this.lobby(); } catch (e) { this.pop(); this.toast(e.message); G.net = null; }
  },
  lobby() {
    const n = G.net; let myReady = false;
    const el = this.push(this.screen('<div id="lob"></div>'), () => this.confirm('Leave the room?', () => { n.close(); G.net = null; this.pop(); }));
    const render = (L) => {
      const box = $('#lob', el); if (!box) return;
      const mine = n.isHost ? L.players[0] : L.players.find(p => p.pid === n.myPeer);
      const humans = L.players.filter(p => p.connected), mode = ['', 'Solo', 'Duo', 'Trio', 'Squad'][humans.length];
      const byChar = Object.fromEntries(L.players.filter(p => p.connected).map(p => [p.char, p]));
      box.innerHTML = `<h2>${L.isPublic ? 'Public room' : 'Private room'} <span class="tag">${mode} · ${humans.length}/4 players</span></h2>
        <div class="row"><span class="dim">Room code</span><b style="font-size:2em;letter-spacing:0.3em;color:var(--acc2)">${esc(L.code)}</b><button data-copy>Copy</button><span class="dim small">Share this code with friends. They open MAHANAGAR → Multiplayer → Join with code.</span></div>
        <div class="grid chars" style="margin-top:1em">${CHARACTERS.map(c => { const p = byChar[c.id]; return `<div class="card ${mine?.char === c.id ? 'sel' : ''}" data-c="${c.id}"><img src="${this.portrait(c.id)}"><h3 style="color:${c.color};margin:0.4em 0 0">${c.short}</h3><div class="small dim">${c.role}</div>
          <div class="small" style="margin-top:0.4em">${p ? `👤 ${esc(p.name)}${p.host ? ' (host)' : ''} · ${p.ready ? '<b style="color:#6c6">Ready</b>' : '<span class="dim">Not ready</span>'} · ${p.host ? '' : (p.ping || '—') + ' ms'}` : '🤖 AI teammate'}</div>
          ${!p ? `<button data-pick="${c.id}" class="small">Play as ${c.short}</button>` : ''}${n.isHost && p && !p.host ? `<button data-kick="${p.pid}" class="small">Remove</button>` : ''}</div>`; }).join('')}</div>
        <div class="set" style="margin-top:1em"><span>AI teammate difficulty</span>${n.isHost ? `<select id="aid">${['casual', 'normal', 'advanced'].map(d => `<option ${G.settings.aiDifficulty === d ? 'selected' : ''}>${d}</option>`).join('')}</select>` : `<span>${L.aiDifficulty}</span>`}
          <span>Campaign</span><span>${n.isHost ? (L.isPublic ? 'Public campaign slot (separate from your private story)' : (hasCampaign() ? `${slotName(activeSlot())} continues` : `New game in ${slotName(activeSlot())}`)) : "Host's campaign (saved separately on your device)"}</span></div>
        <div class="row" style="margin-top:1em">${n.isHost ? `<button data-start class="primary" ${n.canStart() ? '' : 'disabled'}>Start session</button><span class="dim small">${n.canStart() ? '' : 'Waiting for everyone to be ready…'}</span>` : `<button data-ready class="primary">${mine?.ready ? 'Not ready' : 'Ready'}</button><span class="dim small">The host starts the game when everyone is ready.</span>`}<button data-leave>Leave room</button></div>`;
    };
    n.onLobby = render; render(n.lobby);
    n.onStart = (d) => { this.clearScreens(); const asg = {}, names = {}; for (const c of CHARACTERS) asg[c.id] = 'remote'; asg[d.you] = 'local'; for (const p of d.lobby.players) if (p.connected) names[p.char] = p.name; G.saveData.campaigns.joined = d.campaign; startSession({ campaign: d.campaign, slot: 'joined', assignments: asg, names }); };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; Audio.ui();
      if (b.dataset.copy != null) { navigator.clipboard?.writeText(n.code).then(() => this.toast('Room code copied')).catch(() => this.toast('Code: ' + n.code)); }
      if (b.dataset.pick) { if (n.isHost) n.setMyChar(b.dataset.pick); else n.pick(b.dataset.pick); G.profile.lastChar = b.dataset.pick; }
      if (b.dataset.kick) n.kick(b.dataset.kick);
      if (b.dataset.ready != null) { myReady = !(n.lobby.players.find(p => p.pid === n.myPeer)?.ready); n.ready(myReady); }
      if (b.dataset.leave != null) { n.close(); G.net = null; this.pop(); }
      if (b.dataset.start != null && n.canStart()) {
        const slot = n.isPublic ? 'public' : activeSlot();
        const c = hasCampaign(slot) ? G.saveData.campaigns[slot] : newCampaign(); G.saveData.campaigns[slot] = c;
        const asg = {}, names = {}; for (const ch of CHARACTERS) asg[ch.id] = 'ai';
        for (const p of n.lobby.players) if (p.connected) { asg[p.char] = p.host ? 'local' : 'remote'; names[p.char] = p.name; }
        n.startGame(c); this.clearScreens(); startSession({ campaign: c, slot, assignments: asg, names });
      }
    });
    el.addEventListener('change', (e) => { if (e.target.id === 'aid') { G.settings.aiDifficulty = e.target.value; saveSettings(); n.pushLobby(); } });
  },

  // ----------------------------------------------------------- in-game
  startGame() { this.clearScreens(); this.hud.classList.remove('hidden'); this.showTouch(true); this.buildMapBase(); },
  open(name, data = {}) {
    if (this.stack.some(s => s.name === name)) return;
    const f = this['scr_' + name]; if (!f) return;
    if (name === 'pause' && !G.net) G.paused = true;
    f.call(this, data);
    if (this.stack.length) this.stack[this.stack.length - 1].name = name;
  },
  scr_pause() {
    const el = this.push(this.screen(`<h2 class="title" style="letter-spacing:0.25em">PAUSED</h2><div class="menu">
      <button data-a="resume" class="primary">Resume</button><button data-a="map">Map</button><button data-a="journal">Journal</button><button data-a="empire">Empire Board</button><button data-a="gunshop">Weapons (at gun shop)</button>
      <button data-a="inventory">Inventory</button><button data-a="characters">Characters</button><button data-a="phone">Phone</button><button data-a="settings">Settings</button>
      <button data-a="save">Save game</button>${G.missions?.canSkip?.() && G.isHost ? '<button data-a="skip">Skip mission (failed 3×)</button>' : ''}${G.missions?.active && G.isHost ? '<button data-a="abandon">Abandon mission</button>' : ''}${devOn() && G.isHost ? '<button data-a="dev">★ Mission Select</button>' : ''}<button data-a="quit">Quit to main menu</button></div>
      ${G.net ? '<p class="dim small">Multiplayer: the world keeps running while this menu is open.</p>' : ''}`));
    el.addEventListener('click', (e) => { const a = e.target.closest('button')?.dataset.a; if (!a) return; Audio.ui();
      if (a === 'resume') this.pop(); else if (a === 'save') { G.campaign.pos = { x: local().pos.x, z: local().pos.z }; this.toast(saveAll() ? 'Game saved' : 'Save failed (storage full?)'); }
      else if (a === 'abandon') { G.missions.abandon(); this.pop(); }
      else if (a === 'skip') this.confirm('Skip this mission? You get half the pay.', () => { G.missions.skip(); this.clearScreens(); })
      else if (a === 'dev') this.missionSelect(true); else if (a === 'quit') this.confirm('Quit to the main menu? Progress is saved at each completed mission.', () => endSession()); else this.open(a); });
  },
  scr_phone() {
    const el = this.push(this.screen(`<h2>📱 Phone</h2><div class="menu">
      <button data-a="garage" class="primary">🚗 My vehicles / garage (K)</button>
      ${G.isHost ? '<button data-a="regroup">Call the team to me</button>' : ''}${local()?.vehicle ? '<button data-a="unstuck">Vehicle stuck? Put it back on the road</button>' : ''}<button data-a="map">Map & GPS</button><button data-a="journal">Journal</button><button data-a="empire">Empire Board</button>${G.isHost ? '<button data-a="bounties">🎯 Bounties</button>' : ''}
      <button data-a="cam">Camera: ${Cam.mode === 'third' ? 'Third-person' : 'First-person'}</button><button data-a="back">Close</button></div>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Audio.ui();
      if (b.dataset.a === 'bounties') { this.pop(); return this.open('bounties'); }
      if (b.dataset.v) { G.spawnOwnedVehicle(b.dataset.v); this.pop(); }
      if (b.dataset.sig) { G.spawnOwnedVehicle(null, G.localId, true); this.pop(); }
      const a = b.dataset.a; if (a === 'back') this.pop();
      if (a === 'regroup') { const me = local(); for (const x of Object.values(G.actors)) if (x.control === 'ai' && !x.task) { if (x.vehicle) G.vehicleExit(x); x.place(me.pos.x + 2 + Math.random() * 2, me.pos.z + 2 + Math.random() * 2); } this.toast('Team is on the way'); this.pop(); }
      if (a === 'unstuck') { G.resetVehicle(); this.pop(); }
      if (a === 'cam') { Cam.mode = Cam.mode === 'third' ? 'first' : 'third'; G.settings.cameraMode = Cam.mode; saveSettings(); this.pop(); }
      if (['map', 'journal', 'garage'].includes(a)) this.open(a); });
  },
  // 🚗 garage: call any of your cars to you, keep the car you're in, or let one go
  scr_garage() {
    const list = G.garage(), me = local(), v = me?.vehicle, keep = v && G.canKeep(v) && v.seats[0] === me.id;
    const el = this.push(this.screen(`<h2>🚗 My Vehicles</h2><p class="dim small">Press <b>K</b> (controller: D-pad →) anywhere to open this. Steal a car, get in, and keep it here.</p>
      <div class="menu">${keep ? `<button data-keep="1" class="primary">⭐ Keep this ${esc(VTYPES[v.type].name)} (save to garage)</button>` : ''}
      <button data-sig="1">Call ${esc(CHAR[G.localId].vehicle.name)} <span class="dim small">(your own ride)</span></button>
      ${list.map((g, i) => `<div class="row"><button data-i="${i}" style="flex:1;text-align:left"><span style="display:inline-block;width:0.9em;height:0.9em;border-radius:3px;background:${g.color || '#888'};vertical-align:middle"></span> Call my ${esc(VTYPES[g.type].name)}</button><button data-del="${i}" title="Remove from garage">✖</button></div>`).join('') || '<p class="dim small">Garage empty. Steal a car and press K inside it to keep it, or buy one at Ringroad Motors.</p>'}
      <button data-a="back">Close</button></div>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Audio.ui();
      if (b.dataset.a === 'back') return this.pop();
      if (b.dataset.keep) { G.keepVehicle(v); this.pop(); return; }
      if (b.dataset.sig) { G.spawnOwnedVehicle(null, G.localId, true); this.clearScreens(); return; }
      if (b.dataset.i != null) { const g = list[+b.dataset.i]; G.spawnOwnedVehicle(g.type, G.localId, false, g.color, +b.dataset.i); this.clearScreens(); return; }
      if (b.dataset.del != null) this.confirm(`Remove this ${VTYPES[list[+b.dataset.del].type].name} from your garage?`, () => { list.splice(+b.dataset.del, 1); saveAll(); this.pop(); this.open('garage'); });
    });
  },
  scr_characters() {
    const P = G.profile.chars;
    const el = this.push(this.screen(`<h2>Characters</h2><div class="grid chars">${CHARACTERS.map(c => { const p = P[c.id], nx = xpForLevel(p.level + 1), cur = xpForLevel(p.level); const a = G.actors[c.id];
      return `<div class="card"><img src="${this.portrait(c.id)}"><h3 style="color:${c.color};margin:0.4em 0 0">${c.name}</h3><div class="small">${c.role} · Level ${p.level} · ${p.missions} missions</div>
      <div class="prog"><i style="width:${Math.min(100, (p.xp - cur) / (nx - cur) * 100)}%"></i></div><div class="small dim">${p.xp} / ${nx} XP</div>
      <ul class="small" style="padding-left:1.1em">${c.abilities.map(ab => `<li style="opacity:${p.level >= ab.lvl ? 1 : 0.45}"><b>${ab.name}</b> (Lv ${ab.lvl}) — ${ab.desc}</li>`).join('')}</ul>
      <div class="small dim">${a?.control === 'local' ? 'You' : a?.control === 'ai' ? 'AI teammate' : 'Another player'}</div>
      ${!G.net && a?.control === 'ai' ? `<button data-sw="${c.id}" ${G.dialogueActive ? 'disabled' : ''}>Switch to ${c.short}</button>` : ''}</div>`; }).join('')}</div><button data-b style="margin-top:1em">Back</button>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Audio.ui(); if (b.dataset.b != null) this.pop();
      if (b.dataset.sw) { if (G.missions.active && Dialogue.cur) return this.toast('Not during a conversation.'); const old = local(); old.control = 'ai'; old.setTag(old.def.short + ' (AI)'); const n = G.actors[b.dataset.sw]; n.control = 'local'; n.task = null; G.localId = n.id; n.setTag(n.def.short); Cam.init = false; G.profile.lastChar = n.id; this.clearScreens(); G.paused = false; this.toast(`Now playing as ${n.def.name}`); } });
  },
  scr_inventory() {
    const p = G.profile;
    const el = this.push(this.screen(`<h2>Inventory</h2><div class="set">
      <span>Money</span><b>Rs ${p.money.toLocaleString()}</b><span>Items</span><span>${p.items.map(i => `<span class="tag">${i}</span>`).join(' ')}</span>
      <span>Vehicles owned</span><span>${p.vehicles.map(v => `<span class="tag">${VTYPES[v].name}</span>`).join(' ')}</span>
      <span>Old Mahanagar coins</span><span>${p.collectibles.length} / 20</span><span>Photos</span><span>${p.photos.length} / ${G.world.photoSpots.length} ${p.photos.map(x => `<span class="tag">${esc(x)}</span>`).join(' ')}</span>
      <span>Weapons</span><span>${Combat.owned().map(w => `<span class="tag">${WEAPONS[w].name}${WEAPONS[w].mag ? ' ' + (Combat.arms().ammo[w] || 0) : ''}</span>`).join(' ')}</span><span>Turf</span><span>${(G.campaign.turf || []).length} areas</span><span>Outfits</span><span>Change at the wardrobe in any home</span><span>Play time</span><span>${Math.floor(p.playMinutes / 60)}h ${p.playMinutes % 60}m</span></div><button data-b style="margin-top:1em">Back</button>`));
    $('[data-b]', el).onclick = () => this.pop();
  },
  scr_bounties() {
    const S = G.street, list = S.boardList(), cur = S.activeBounty;
    const el = this.push(this.screen(`<h2>🎯 Bounties</h2><p class="dim small">Wanted people around Mahanagar. Find them at the last-seen spot and take them down (no wanted level for this).</p>
      ${cur ? `<p>Current: <b>${cur.name}</b> — ${cur.crime}. Reward Rs ${cur.reward}. <button data-x>Drop it</button></p>` : ''}
      <div class="menu">${list.map((b, i) => `<button data-i="${i}" ${cur ? 'disabled' : ''}><b>${b.name}</b> — ${b.crime}<br><span class="dim small">Last seen: ${G.POI?.[b.spot]?.name || b.spot} · ${b.armed ? 'armed (' + b.armed + ')' : b.runner ? 'runs fast' : 'unarmed'} · Rs ${b.reward}</span></button>`).join('') || '<p>No bounties right now. Check back later.</p>'}<button data-b>Back</button></div>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b != null) return this.pop();
      if (b.dataset.x != null) { S.activeBounty = null; this.pop(); return this.open('bounties'); }
      if (b.dataset.i != null) { S.takeBounty(list[+b.dataset.i]); this.pop(); } });
  },
  scr_wardrobe() { return this.scr_tailor(null); },
  scr_tailor_nepali() { return this.scr_tailor('nepali'); },
  scr_tailor_retro() { return this.scr_tailor('retro'); },
  // a clothes shop (shop = 'nepali' | 'retro') or the home wardrobe (shop = null: everything you own)
  scr_tailor(shop) {
    const id = G.localId, pc = G.profile.chars[id]; G.profile.outfits ||= [];
    const own = (i) => i === 0 || G.profile.outfits.includes(id + ':' + i);
    const list = OUTFITS.map((o, i) => ({ o, i })).filter(({ o, i }) => shop ? o.shop === shop || i === 0 : own(i));
    const title = shop === 'nepali' ? 'Dhaka & Daura Bhandar — Nepali clothes' : shop === 'retro' ? 'Old City Tailors — American & British retro' : `Wardrobe — ${CHAR[id].short}`;
    const el = this.push(this.screen(`<h2>${title}</h2><p style="opacity:.75;margin:-4px 0 10px">${shop ? 'Buy it once, wear it any time (home wardrobe too). Your crew sees what you wear.' : 'Change into anything you own.'}</p><div class="menu">${list.map(({ o, i }) => `<button data-o="${i}">${o.name} ${pc.outfit === i ? '✔ wearing' : own(i) ? '' : `— Rs ${o.price}`}</button>`).join('')}<button data-b>Back</button></div>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b != null) return this.pop(); const i = +b.dataset.o, o = OUTFITS[i], key = id + ':' + i;
      if (!own(i)) { if (G.profile.money < o.price) return this.toast('Not enough money'); G.profile.money -= o.price; G.profile.outfits.push(key); this.toast(`Bought: ${o.name}`); }
      pc.outfit = i; const me = local(); me.outfitIdx = i; me.buildModel(G.scene);
      const msg = { t: 'outfit', char: id, o: i }; if (G.isHost) G.net?.broadcast(msg); else G.net?.send(msg);
      saveAll(); Audio.success(); this.pop(); this.open(shop ? 'tailor_' + shop : 'wardrobe'); });
  },

  scr_dealer() {
    const el = this.push(this.screen(`<h2>Ringroad Motors</h2><p class="dim small">Bought vehicles can be called from your phone (Tab) anywhere.</p><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${Object.entries(VTYPES).filter(([, v]) => v.price >= 0).map(([k, v]) => { const own = G.garage().some(g => g.type === k); const price = Math.round(v.price * (G.localId === 'niraj' ? 0.9 : 1));
      return `<div class="card"><h3>${v.name}</h3><div class="small dim">Top speed ${Math.round(v.max * 3.6)} km/h · ${v.seats} seats · handling ${'★'.repeat(Math.round(v.turn * 1.8))}</div><button data-k="${k}" style="margin-top:0.5em">${own ? 'Owned — deliver to me' : `Buy — Rs ${price.toLocaleString()}`}</button></div>`; }).join('')}</div><p>Your money: <b>Rs ${G.profile.money.toLocaleString()}</b></p><button data-b>Back</button>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b != null) return this.pop(); const k = b.dataset.k, v = VTYPES[k], price = Math.round(v.price * (G.localId === 'niraj' ? 0.9 : 1));
      let slot = G.garage().findIndex(g => g.type === k); if (slot < 0) { if (G.profile.money < price) return this.toast('Not enough money'); if (G.garage().length >= 12) return this.toast('Garage full (12)'); G.profile.money -= price; G.garage().push({ type: k }); slot = G.garage().length - 1; saveAll(); Audio.success(); this.toast(`Bought ${v.name}!`); }
      G.spawnOwnedVehicle(k, G.localId, false, null, slot); this.clearScreens(); });
  },
  scr_credits() {
    const el = this.push(this.screen(`<div class="title" style="font-size:2em">MAHA<b>NAGAR</b></div><p class="dim">Chaar Bhai ko Samrajya — an original open-world crime game.</p>
      <p>Design, story, code, procedural world, characters, vehicles and audio: generated for this project.<br>Engine: three.js (MIT) · Networking: PeerJS (MIT) over WebRTC.</p>
      <p class="small dim">Mahanagar, its people and its crimes are fictional. Any resemblance to real persons or organisations is coincidental.</p><button data-b>Back</button>`));
    $('[data-b]', el).onclick = () => this.pop();
  },
  scr_ending() {
    const e = ENDINGS[G.campaign.ending] || ENDINGS.shadow;
    const el = this.push(this.screen(`<div class="dim small" style="letter-spacing:0.3em">ENDING</div><div class="title endbig">${e[0]}</div><p>${e[1]}</p>
      <p class="dim small">${G.campaign.completed.length} missions · Rs ${G.profile.money.toLocaleString()} in the stash · ${G.campaign.side.length} side jobs. The other endings come from a different choice in "Last Choice". Keep exploring Mahanagar, or start a new game to see another ending.</p><button data-b class="primary">Continue free roam</button>`));
    $('[data-b]', el).onclick = () => this.pop();
  },
  scr_journal() {
    const c = G.campaign, v = G.isHost ? G.missions.view() : (G.remoteMission || {});
    let tab = 'current';
    const el = this.push(this.screen(`<h2>Journal</h2><div class="tabs"><button data-t="current" class="on">Current</button><button data-t="story">Story so far</button><button data-t="side">Side jobs</button><button data-t="log">Dialogue log</button></div><div id="jb"></div><button data-b style="margin-top:1em">Back</button>`));
    const render = () => {
      el.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
      const jb = $('#jb', el);
      if (tab === 'current') jb.innerHTML = v.title ? `<h3>Chapter ${v.ch}: ${esc(v.title)}</h3><p style="white-space:pre-line">${esc(v.text)}</p><p class="dim small">Step ${v.step}/${v.steps}</p>` : `<p>${esc(v.text || '')}</p>`;
      if (tab === 'story') { let html = ''; let ch = 0; for (const m of MAIN) { if (!c.completed.includes(m.id)) continue; if (m.ch !== ch) { ch = m.ch; html += `<h3 style="margin-top:0.8em">Chapter ${ch}: ${CHAPTERS[ch] || ""}</h3>`; } html += `<div>✔ <b>${esc(m.title)}</b> <span class="dim small">— ${esc(m.purpose)}</span></div>`; } jb.innerHTML = html || '<p class="dim">Nothing yet. Your story starts at Ratna Square.</p>'; }
      if (tab === 'side') jb.innerHTML = SIDE.map(m => `<div>${c.side.includes(m.id) ? '✔' : c.mission >= 0 && (G.missions?.chapter?.() || 1) >= m.ch ? '•' : '🔒'} <b>${esc(m.title)}</b> <span class="dim small">— ${esc(m.purpose)} (${POI[m.start].name})</span></div>`).join('');
      if (tab === 'log') jb.innerHTML = c.log.slice(-120).reverse().map(([n, t]) => `<div class="small"><b>${esc(n)}:</b> ${esc(t)}</div>`).join('') || '<p class="dim">No conversations yet.</p>';
    };
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) { tab = b.dataset.t; render(); } if (b.dataset.b != null) this.pop(); });
    render();
  },
  // 👑 Empire Board: how far the Chaar Bhai have come — from one galli to the whole city
  scr_empire() {
    const c = G.campaign, done = (ch) => { let last = -1; MAIN.forEach((m, i) => { if (m.ch === ch) last = i; }); return last >= 0 && c.mission > last; };
    const chDone = CHAPTERS.slice(1).filter((_, i) => done(i + 1)).length;
    const RANKS = ['Galli ka Keta', 'Galli ko Gang', 'Turf Boss', 'Highway ka Raja', 'Heist Crew', 'Seth ka Dushman', 'Kalo Pani ko Malik', 'Tal Nagar ko Don', 'Hawai Adda Kingpin', 'Sahar ko Chhaya', 'Mahanagar ko Raja'];
    const RIVALS = [['Bhairav Gang', 1, 'Galli No. 7 bullies'], ['Kaalo Baagh', 2, 'Turf war over the old town'], ['Highway smugglers', 3, 'The ring road and the dhaba route'], ["Seth Jagat's Syndicate", 5, 'Banks, casinos and politicians'], ['The President & City Guard', 10, 'The last man above the Chaar Bhai']];
    const cars = (G.garage?.() || []).length, guns = (() => { try { return Combat.owned().filter(w => w !== 'fists').length; } catch { return 0; } })();
    const cur = MAIN[Math.min(c.mission, MAIN.length - 1)];
    const chip = (t, on, now) => `<span style="display:inline-block;margin:3px;padding:4px 9px;border-radius:12px;font-size:0.85em;background:${on ? '#7a2a1a' : now ? '#4a3a1a' : '#2a2a2e'};color:${on ? '#ffd8a0' : now ? '#ffd36b' : '#888'};border:1px solid ${on ? '#c0502a' : now ? '#a08030' : '#3a3a40'}">${on ? '👑 ' : now ? '⚔ ' : '🔒 '}${esc(t)}</span>`;
    const el = this.push(this.screen(`<h2 style="margin-bottom:0.2em">👑 Chaar Bhai Empire</h2>
      <p class="dim" style="margin-top:0">Rank: <b style="color:#ffd36b">${RANKS[Math.min(chDone, RANKS.length - 1)]}</b> · Chapter ${cur.ch}: ${esc(CHAPTERS[cur.ch] || '')}</p>
      <div class="grid" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0.6em 0">
        ${[['💰 Stash', 'Rs ' + G.profile.money.toLocaleString()], ['🎯 Jobs done', `${c.completed.length}/${MAIN.length}`], ['🤝 Side jobs', `${c.side.length}/${SIDE.length}`], ['🚗 Garage · 🔫 Guns', `${cars} · ${guns}`]].map(([k, v]) => `<div class="card" style="padding:0.6em"><div class="small dim">${k}</div><b style="font-size:1.15em">${v}</b></div>`).join('')}
      </div>
      <h3 style="margin:0.6em 0 0.2em">Turf</h3><div>${CHAPTERS.slice(1).map((t, i) => chip(t, done(i + 1), cur.ch === i + 1)).join('')}</div>
      <h3 style="margin:0.8em 0 0.2em">Rivals</h3><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px">${RIVALS.map(([n, ch, d]) => { const k = done(ch); return `<div class="card" style="padding:0.6em;${k ? 'opacity:0.65' : ''}"><b>${k ? '<s>' + esc(n) + '</s> ✖' : esc(n)}</b><div class="small dim">${esc(d)}</div><div class="small" style="color:${k ? '#7ad07a' : '#e07a5a'}">${k ? 'Finished — their turf is ours' : 'Still standing'}</div></div>`; }).join('')}</div>
      <h3 style="margin:0.8em 0 0.2em">Crew</h3><div class="grid" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">${CHARACTERS.map(ch => { const p = G.profile.chars[ch.id]; return `<div class="card" style="padding:0.6em;border-left:4px solid ${ch.color}"><b>${esc(ch.short)}</b> <span class="small dim">Lv ${p.level}</span><div class="small dim">${esc(ch.role)}</div></div>`; }).join('')}</div>
      <div class="row" style="margin-top:1em"><button data-b class="primary">Back</button></div>`));
    el.addEventListener('click', (e) => { if (e.target.closest('[data-b]')) this.pop(); });
  },
  scr_choice({ s, cb }) {
    const el = this.push(this.screen(`<h2>${esc(s.q)}</h2><div class="menu">${s.opts.map((o, i) => `<button data-i="${i}">${esc(o.t)}</button>`).join('')}</div>`), false);
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; Audio.ui(); this.pop(); cb(true, +b.dataset.i); });
  },

  // ----------------------------------------------------------- map
  // Google-Maps-style city map: land, parks, water, building footprints, streets with names
  buildMapBase() {
    if (this.mapBase) return;
    const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), W = G.world;
    const k = S / WORLD_SIZE, X = (x) => (x + WORLD_SIZE / 2) * k, Z = (z) => (z + WORLD_SIZE / 2) * k;
    g.fillStyle = '#c9d8b0'; g.fillRect(0, 0, S, S);                                   // hills
    g.fillStyle = '#eceae3'; g.fillRect(X(-860), Z(-860), 1720 * k, 1720 * k);         // town land
    g.fillStyle = '#dfe7c8'; g.fillRect(X(-650), Z(250), 900 * k, 400 * k);            // farmland
    g.fillStyle = '#e4e1da'; g.fillRect(X(250), Z(-250), 400 * k, 700 * k);            // industrial
    g.fillStyle = '#b7dca0'; const park = POI.park; g.fillRect(X(park.x - 60), Z(park.z - 60), 120 * k, 120 * k);
    g.fillStyle = '#aadaff'; g.fillRect(X(-850), Z(RIVER_Z - 17), 1600 * k, 34 * k);   // river
    // building footprints
    g.fillStyle = '#d6d2c8'; g.strokeStyle = '#c4bfb3'; g.lineWidth = 0.6;
    for (const b of W.colliders) { if (b.h < 3 || (b.x1 - b.x0) < 2.5 || b.tag === 'door') continue; g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); g.strokeRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); }
    // squares / plazas
    g.fillStyle = '#e8dcc4'; for (const p of POIS) if (p.type === 'open' && !['park', 'village', 'bridge', 'buspark'].includes(p.id)) g.fillRect(X(p.x - p.w / 2), Z(p.z - p.d / 2), p.w * k, p.d * k);
    // streets: casing then fill
    const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); };
    const streets = [];
    for (const v of LINES) { const w = Math.abs(v) === 780 ? 16 : 12; streets.push({ pts: [[v, -780], [v, 780]], w }, { pts: [[-780, v], [780, v]], w }); }
    for (const l of W.lanes || []) streets.push({ pts: [[l.x0, l.z0], [l.x1, l.z1]], w: l.w, lane: true });
    if (W.villageRoad) streets.push({ pts: W.villageRoad, w: 7, lane: true });
    streets.push({ pts: MOUNTAIN_ROAD, w: 10 });
    for (const st of streets) line(st.pts, st.w * k + 2.2, st.lane ? '#d8d4cc' : '#c9c3b6');
    for (const st of streets) line(st.pts, st.w * k, st.w >= 16 ? '#ffe59a' : '#ffffff');
    // street names
    const names = ['Ring Road', 'Bhairab Marg', 'Ratna Path', 'Mandala Sadak', 'Shanti Marg', 'Bagmati Marg', 'Lalpati Road', 'Kalika Marg', 'Sahid Path', 'Pipal Bot Road', 'Dhara Marg', 'Ring Road'];
    g.font = '600 11px sans-serif'; g.fillStyle = '#6d6a63'; g.textAlign = 'center'; g.textBaseline = 'middle';
    LINES.forEach((v, i) => { const n = names[i % names.length]; g.save(); g.translate(X(v), Z(i % 2 ? 120 : -120)); g.rotate(-Math.PI / 2); g.fillText(n, 0, 0); g.restore(); g.fillText(names[(i + 5) % names.length], X(i % 2 ? -120 : 120), Z(v)); });
    // landmarks
    g.font = '600 12px sans-serif';
    for (const p of POIS) { g.fillStyle = p.type === 'int' ? '#c0392b' : '#2e7d32'; g.beginPath(); g.arc(X(p.x), Z(p.z), 4, 0, 7); g.fill(); }
    this.mapBase = c; this.mapK = k; this.mapX = X; this.mapZ = Z;
    // the whole region (15.6 km): districts, lake, river, highways, sites
    const OS = 3072, oc = document.createElement('canvas'); oc.width = oc.height = OS; const o = oc.getContext('2d'), ok = OS / (HALF * 2), OX = (x) => (x + HALF) * ok;
    o.fillStyle = '#9cae7c'; o.fillRect(0, 0, OS, OS);
    const kc = { cbd: '#d9d6cf', suburb: '#e4e0d4', industrial: '#d6d3c8', airport: '#cfd8c0', farm: '#d8e2b0', village: '#e0dcc0', army: '#c9cba8', jail: '#cfcac0', quarry: '#e2d6c0', forest: '#a9c48c', lake: '#d4dfb8', mountain: '#9cae7c' };
    for (const d of [...DISTRICTS].reverse()) { o.fillStyle = kc[d.kind] || '#c9d8b0'; o.fillRect(OX(d.x0), OX(d.z0), (d.x1 - d.x0) * ok, (d.z1 - d.z0) * ok); }
    o.fillStyle = 'rgba(120,140,100,0.6)'; o.fillRect(0, 0, OS, OX(-5000)); o.fillRect(0, OX(5000), OS, OS); o.fillRect(0, 0, OX(-5000), OS); o.fillRect(OX(5000), 0, OS, OS);
    o.fillStyle = '#aadaff'; o.fillRect(OX(-3480), OX(-1380), 960 * ok, 2760 * ok); o.fillRect(OX(-4800), OX(543), 9600 * ok, Math.max(2, 34 * ok));
    o.strokeStyle = '#ffe59a'; o.lineWidth = Math.max(3, 14 * ok); for (const v of GL) { o.beginPath(); o.moveTo(OX(v), OX(-4800)); o.lineTo(OX(v), OX(4800)); o.stroke(); o.beginPath(); o.moveTo(OX(-4800), OX(v)); o.lineTo(OX(4800), OX(v)); o.stroke(); }
    o.fillStyle = '#eceae3'; o.fillRect(OX(-1300), OX(-1300), 2600 * ok, 2600 * ok);
    o.font = 'bold 22px sans-serif'; o.textAlign = 'center'; o.fillStyle = 'rgba(60,60,60,0.55)';
    for (const d of DISTRICTS) if (d.kind !== 'mountain') o.fillText(d.name.toUpperCase(), OX((d.x0 + d.x1) / 2), OX((d.z0 + d.z1) / 2));
    for (const p of OUTER_POIS) { o.fillStyle = '#c0392b'; o.beginPath(); o.arc(OX(p.x), OX(p.z), 2.5, 0, 7); o.fill(); }
    this.mapOuter = oc; this.mapOK = ok;
  },
  scr_map() {
    let mode3d = false;
    const el = this.push(this.screen(`<div id="map3dLayer" class="hidden"></div><div style="position:relative;z-index:1"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Map of Mahanagar</h2><div class="row"><button data-3d>3D view</button><button data-z="1">+</button><button data-z="-1">−</button><span class="row hidden" id="m3b"><button data-rot="-1">⟲</button><button data-rot="1">⟳</button><button data-tilt="1">Tilt</button></span><button data-c>Clear waypoint</button><button data-b>Close</button></div></div><canvas id="mapc" width="900" height="900"></canvas><div class="small dim" id="mhelp">Click / tap to set a GPS waypoint · drag to pan · wheel to zoom · <span style="color:#ffd84a">◆</span> mission · <span style="color:#4ab0ff">◆</span> side case · <span style="color:#ff5ad8">●</span> waypoint · coloured dots = players</div></div>`), () => close());
    const screenEl = el; const cv = $('#mapc', el), g = cv.getContext('2d'), layer = $('#map3dLayer', el);
    let zoom = 1, cx = local().pos.x, cz = local().pos.z, drag = null, moved = false;
    const close = () => { G.mapCam = null; Cam.init = false; this.mapLayer = null; this.pop(); };
    const toScreen = (x, z) => { const s = cv.width / WORLD_SIZE * zoom * 1.6; return [(x - cx) * s + cv.width / 2, (z - cz) * s + cv.height / 2]; };
    const toWorld = (sx, sy) => { const s = cv.width / WORLD_SIZE * zoom * 1.6; return [(sx - cv.width / 2) / s + cx, (sy - cv.height / 2) / s + cz]; };
    const draw = () => {
      if (mode3d) return;
      const s = cv.width / WORLD_SIZE * zoom * 1.6; g.fillStyle = '#2a3a2a'; g.fillRect(0, 0, cv.width, cv.height);
      { const [qx, qy] = toScreen(-HALF, -HALF); g.drawImage(this.mapOuter, qx, qy, HALF * 2 * s, HALF * 2 * s); }
      const [ox, oy] = toScreen(-WORLD_SIZE / 2, -WORLD_SIZE / 2); g.drawImage(this.mapBase, ox, oy, WORLD_SIZE * s, WORLD_SIZE * s);
      g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(60,60,60,0.45)';
      for (const r of [...REGIONS.slice(0, 6), { name: 'Mountain Region', x0: -100, x1: 100, z0: 1050, z1: 1150 }, { name: 'Highway', x0: 760, x1: 840, z0: -840, z1: -760 }]) { const [x, y] = toScreen((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); g.fillText(r.name.toUpperCase(), x, y - 30); }
      g.font = `${Math.max(10, 11 * zoom)}px sans-serif`;
      for (const p of ALLPOIS) { const [x, y] = toScreen(p.x, p.z); if (zoom > 1.2 || p.type === 'int' || p.outer) { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; g.strokeText(p.name, x, y - 8); g.fillStyle = p.type === 'int' ? '#a0302a' : '#2e6b30'; g.fillText(p.name, x, y - 8); } }
      Route.compute(); Route.draw(g, toScreen, 4);
      const v = G.isHost ? G.missions.view() : G.remoteMission || { markers: [] };
      for (const m of v.markers || []) { const [x, y] = toScreen(m.x, m.z); this.diamond(g, x, y, 9, m.side ? '#4ab0ff' : (G.settings.colorblind ? '#ffffff' : '#ffd84a')); }
      if (G.waypoint) { const [x, y] = toScreen(G.waypoint.x, G.waypoint.z); g.strokeStyle = '#ff5ad8'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke(); }
      for (const a of Object.values(G.actors)) { const [x, y] = toScreen(a.pos.x, a.pos.z); g.fillStyle = a.def.color; g.beginPath(); g.arc(x, y, a.id === G.localId ? 7 : 5, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); }
    };
    const setWaypoint = (x, z) => { G.waypoint = { x, z }; Route.compute(); Audio.ui(); draw(); };
    cv.onpointerdown = (e) => { drag = [e.offsetX, e.offsetY, cx, cz]; moved = false; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!drag) return; const s = cv.width / WORLD_SIZE * zoom * 1.6 * (cv.clientWidth / cv.width); const dx = e.offsetX - drag[0], dy = e.offsetY - drag[1]; if (Math.abs(dx) + Math.abs(dy) > 5) moved = true; cx = drag[2] - dx / s; cz = drag[3] - dy / s; draw(); };
    cv.onpointerup = (e) => { if (!moved) { const sc = cv.width / cv.clientWidth; const [x, z] = toWorld(e.offsetX * sc, e.offsetY * sc); setWaypoint(x, z); } drag = null; };
    cv.onwheel = (e) => { zoom = Math.max(0.12, Math.min(6, zoom * (e.deltaY < 0 ? 1.2 : 0.83))); draw(); };
    // ---- 3D view: the real world seen from above, with labels, route ribbon and beams
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let d3 = null;
    layer.onpointerdown = (e) => { d3 = [e.clientX, e.clientY, G.mapCam.tx, G.mapCam.tz, false]; layer.setPointerCapture(e.pointerId); };
    layer.onpointermove = (e) => { if (!d3) return; const m = G.mapCam, dx = e.clientX - d3[0], dy = e.clientY - d3[1]; if (Math.abs(dx) + Math.abs(dy) > 5) d3[4] = true; const k = m.dist / 700; const c = Math.cos(m.yaw), s = Math.sin(m.yaw); m.tx = d3[2] - (dx * c + dy * s) * k; m.tz = d3[3] - (-dx * s + dy * c) * k; };
    layer.onpointerup = (e) => { if (d3 && !d3[4]) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, G.camera); const hit = ray.intersectObject(G.world.terrain)[0]; if (hit) setWaypoint(hit.point.x, hit.point.z); } d3 = null; };
    layer.onwheel = (e) => { G.mapCam.dist = Math.max(120, Math.min(6000, G.mapCam.dist * (e.deltaY < 0 ? 0.85 : 1.18))); };
    const set3d = (on) => {
      mode3d = on; screenEl.classList.toggle('map3d', on); cv.classList.toggle('hidden', on); layer.classList.toggle('hidden', !on); $('#m3b', el).classList.toggle('hidden', !on); $('[data-3d]', el).textContent = on ? '2D view' : '3D view';
      $('#mhelp', el).textContent = on ? 'Drag to move · wheel or +/− to zoom · ⟲ ⟳ rotate · tap the ground to set a GPS waypoint' : 'Click / tap to set a GPS waypoint · drag to pan · wheel to zoom';
      if (on) { G.mapCam = { tx: local().pos.x, tz: local().pos.z, yaw: Cam.yaw, pitch: 0.95, dist: 520 }; this.mapLayer = layer; this.buildMapLabels(layer); } else { G.mapCam = null; this.mapLayer = null; Cam.init = false; draw(); }
    };
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset['3d'] != null) set3d(!mode3d);
      if (b.dataset.z) { if (mode3d) G.mapCam.dist = Math.max(120, Math.min(6000, G.mapCam.dist * (b.dataset.z > 0 ? 0.75 : 1.33))); else { zoom = Math.max(0.12, Math.min(6, zoom * (b.dataset.z > 0 ? 1.3 : 0.77))); draw(); } }
      if (b.dataset.rot) G.mapCam.yaw += +b.dataset.rot * Math.PI / 8;
      if (b.dataset.tilt != null) G.mapCam.pitch = G.mapCam.pitch > 1.2 ? 0.55 : G.mapCam.pitch + 0.35;
      if (b.dataset.c != null) { G.waypoint = null; Route.compute(); draw(); }
      if (b.dataset.b != null) close(); });
    draw();
  },
  buildMapLabels(layer) {
    layer.innerHTML = '';
    this.mapLabels = [
      ...ALLPOIS.map(p => ({ x: p.x, z: p.z, el: h(`<div class="ml">${esc(p.name)}</div>`) })),
      ...Object.values(G.actors).map(a => ({ actor: a, el: h(`<div class="ml dot" style="--c:${a.def.color}">${esc(a.def.short)}</div>`) })),
      { wp: true, el: h('<div class="ml wp">📍 Waypoint</div>') },
    ];
    for (const l of this.mapLabels) layer.appendChild(l.el);
  },
  updateMapLabels() {
    if (!this.mapLayer || !G.mapCam) return;
    const v = new THREE.Vector3();
    for (const l of this.mapLabels) {
      let x, z; if (l.actor) { x = l.actor.pos.x; z = l.actor.pos.z; } else if (l.wp) { if (!G.waypoint) { l.el.style.display = 'none'; continue; } x = G.waypoint.x; z = G.waypoint.z; } else { x = l.x; z = l.z; }
      v.set(x, G.world.height(x, z) + 8, z).project(G.camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      l.el.style.display = vis ? 'block' : 'none';
      if (vis) { l.el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; l.el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; }
    }
  },
  diamond(g, x, y, r, col) { g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.stroke(); },
  drawMinimap() {
    const g = this.mini, me = local(); if (!me || !this.mapBase) return;
    const W = 190, sc = 1.3; g.save(); g.clearRect(0, 0, W, W); g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, 7); g.clip();
    g.fillStyle = '#c9d8b0'; g.fillRect(0, 0, W, W);
    g.translate(W / 2, W / 2); g.rotate(Cam.yaw); // map rotates with the camera
    { const ko = this.mapOK * (this.mapK * sc) / this.mapK; const q = this.mapK * sc / this.mapOK; g.drawImage(this.mapOuter, -(me.pos.x + HALF) * this.mapK * sc, -(me.pos.z + HALF) * this.mapK * sc, this.mapOuter.width * q, this.mapOuter.height * q); }
    const k = this.mapK * sc; g.drawImage(this.mapBase, -(me.pos.x + WORLD_SIZE / 2) * k, -(me.pos.z + WORLD_SIZE / 2) * k, this.mapBase.width * sc, this.mapBase.height * sc);
    const P = (x, z) => [(x - me.pos.x) * this.mapK * sc * 1.0, (z - me.pos.z) * this.mapK * sc];
    Route.draw(g, P, 4);
    const v = G.isHost ? G.missions.view() : G.remoteMission || { markers: [] };
    const clampR = (x, y) => { const d = Math.hypot(x, y), m = W / 2 - 10; return d > m ? [x / d * m, y / d * m] : [x, y]; };
    for (const m of v.markers || []) { let [x, y] = clampR(...P(m.x, m.z)); g.save(); g.translate(x, y); g.rotate(-Cam.yaw); this.diamond(g, 0, 0, 7, m.side ? '#4ab0ff' : (G.settings.colorblind ? '#fff' : '#ffd84a')); g.restore(); }
    if (G.waypoint) { const [x, y] = clampR(...P(G.waypoint.x, G.waypoint.z)); g.strokeStyle = '#ff5ad8'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 6, 0, 7); g.stroke(); }
    for (const a of Object.values(G.actors)) { if (a.id === G.localId) continue; const [x, y] = clampR(...P(a.pos.x, a.pos.z)); g.fillStyle = a.def.color; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    g.restore();
    // player arrow (camera-relative, always up)
    const ay = (me.vehicle ? me.vehicle.yaw : me.yaw) - Cam.yaw - Math.PI;
    g.save(); g.translate(W / 2, W / 2); g.rotate(-ay); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center';
    const nx = Math.sin(Cam.yaw) * (W / 2 - 10), ny = -Math.cos(Cam.yaw) * (W / 2 - 10); g.fillText('N', W / 2 - nx, W / 2 + ny);
  },

  // ----------------------------------------------------------- settings
  scr_settings() {
    let tab = 'graphics'; const s = G.settings;
    const el = this.push(this.screen(`<h2>Settings</h2><div class="tabs">${['graphics', 'audio', 'controls', 'gameplay', 'accessibility', 'network'].map(t => `<button data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div><div id="sb" style="min-width:min(640px,86vw)"></div><div class="row" style="margin-top:1em"><button data-b class="primary">Done</button><button data-reset>Reset all to default</button></div>`));
    const sl = (key, label, min, max, step) => `<span>${label}</span><div class="row"><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}" style="flex:1"><span class="small dim" style="width:3em">${s[key]}</span></div>`;
    const tg = (key, label) => `<span>${label}</span><div><button data-tg="${key}">${s[key] ? 'On' : 'Off'}</button></div>`;
    const sel = (key, label, opts) => `<span>${label}</span><select data-k="${key}">${opts.map(o => `<option value="${o[0]}" ${String(s[key]) === String(o[0]) ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
    const render = () => {
      el.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
      const sb = $('#sb', el), rec = recommendPreset();
      if (tab === 'graphics') sb.innerHTML = `<p class="small">Pick a preset — <b>${rec[0].toUpperCase() + rec.slice(1)}</b> is recommended for this device.</p><div class="row">${Object.keys(PRESETS).map(p => `<button data-p="${p}" class="${s.preset === p ? 'primary' : ''}">${p[0].toUpperCase() + p.slice(1)}${p === rec ? ' ★' : ''}</button>`).join('')}</div><br><div class="set">
        ${tg('shadows', 'Shadows')}${tg('post', 'Cinematic effects (bloom, colour grading)')}${tg('ao', 'Ambient occlusion (soft contact shadows — heavy)')}${sel('shadowSize', 'Shadow quality', [[1024, 'Low'], [2048, 'High'], [4096, 'Ultra']])}${sl('pixelRatio', 'Resolution scale', 0.5, 1.5, 0.05)}${sl('viewDist', 'View distance (m)', 300, 1500, 50)}
        ${sl('npcs', 'Pedestrians', 0, 60, 2)}${sel('fpsLimit', 'Frame-rate limit', [[30, '30 FPS'], [60, '60 FPS'], [120, '120 FPS'], [240, 'Unlimited (V-Sync)']])}${sl('fov', 'Field of view', 55, 100, 1)}
        <span>Display</span><div class="row"><button data-fs>${document.fullscreenElement ? 'Windowed' : 'Fullscreen'}</button><span class="small dim">Traffic & trees apply after restarting the game.</span></div></div>`;
      if (tab === 'audio') sb.innerHTML = `<div class="set">${sl('master', 'Master volume', 0, 1, 0.05)}${sl('music', 'Music', 0, 1, 0.05)}${sl('sfx', 'Sound effects', 0, 1, 0.05)}${sl('dialogue', 'Dialogue', 0, 1, 0.05)}${tg('voicesOn', 'Character voices (spoken dialogue)')}${tg('npcVoices', 'Townspeople voices')}${sel('radio', 'Car radio station (N / D-pad ← in a car)', STATIONS.map((st, i) => [i, st.name]))}</div>`;
      if (tab === 'controls') sb.innerHTML = `<p class="small">Active input: <b>${{ keyboard: 'Keyboard & mouse', pad: 'Controller', touch: 'Touch screen' }[Input.lastDevice]}</b>. All three work at the same time — just use the one you like.</p>
        <div class="set">${sl('mouseSens', 'Mouse sensitivity', 0.2, 3, 0.05)}${sl('padSens', 'Controller / touch look sensitivity', 0.2, 3, 0.05)}${tg('invertY', 'Invert look up/down')}${sel('touchMode', 'On-screen touch controls', [['auto', 'Automatic'], ['on', 'Always show'], ['off', 'Hide']])}</div>
        <h3 style="margin-top:1em">Keyboard — click an action, then press a key</h3><div class="set">${Object.keys(DEFAULT_BINDS).map(a => `<span>${a}</span><button data-bind="${a}">${keyName(s.binds[a])}</button>`).join('')}</div>
        <h3 style="margin-top:1em">Controller</h3><p class="small dim">Left stick: move / steer · Right stick: look · A: jump · X: interact / enter car · Y: camera · B: crouch / back · RT/LT: accelerate / brake · L3: sprint · Start: pause · Back: map · D-pad & A: menus</p>
        <h3>Touch</h3><p class="small dim">Left side: joystick · Right side: drag to look · Buttons: Jump, Run, Use, Crouch, Cam, Phone, Menu</p>`;
      if (tab === 'gameplay') sb.innerHTML = `<div class="set">${sel('lang', 'Language / Bhasha', [['en', 'English'], ['ne', 'Nepali (romanized)']])}${sel('aimAssist', 'Aim assist', [['auto', 'Auto (controller & touch)'], ['on', 'Always'], ['off', 'Off']])}${sel('cameraMode', 'Camera', [['third', 'Third-person'], ['first', 'First-person']])}${sl('camDist', 'Camera distance', 2.5, 12, 0.5)}${tg('gpsRoute', 'GPS route arrows on the road')}${sel('aiDifficulty', 'AI teammate difficulty', [['casual', 'Casual — slower, more help from you'], ['normal', 'Normal'], ['advanced', 'Advanced — fast and sharp']])}<span>Player name</span><input data-k="playerName" value="${esc(s.playerName)}" maxlength="20"><span>Redeem code</span><span class="row"><input id="rcode" maxlength="40" autocomplete="off" style="flex:1"><button data-rc>OK</button></span></div>${devOn() ? '<p class="small" style="color:#ffd36b">★ Mission select is unlocked on this device (main menu and pause menu).</p>' : ''}`;
      if (tab === 'accessibility') sb.innerHTML = `<div class="set">${sl('subtitleSize', 'Subtitle size', 12, 32, 1)}${tg('subtitleBg', 'Subtitle background')}${sl('uiScale', 'Interface scale', 0.75, 1.5, 0.05)}${tg('colorblind', 'Colour-blind friendly markers')}${tg('reduceMotion', 'Reduce camera motion (no shake / head-bob)')}</div>`;
      if (tab === 'network') sb.innerHTML = `<p class="small dim">Leave empty to use the free public PeerJS server. To use your own server (see README), enter it here. All players must use the same server.</p><div class="set"><span>Server host</span><input data-k="peerHost" value="${esc(s.peerHost)}" placeholder="e.g. my-server.example.com"><span>Port</span><input data-k="peerPort" value="${esc(s.peerPort)}" placeholder="443"><span>Path</span><input data-k="peerPath" value="${esc(s.peerPath)}">${tg('peerSecure', 'Use HTTPS/WSS')}</div>
        <h3 style="margin-top:1em">TURN relay (optional)</h3><p class="small dim">If joining fails on office/school/mobile networks, a TURN relay passes the traffic through a server. Get one from a TURN provider (or run coturn) and every player enters the same details.</p>
        <div class="set"><span>TURN URL(s)</span><input data-k="turnUrl" value="${esc(s.turnUrl)}" placeholder="turn:turn.example.com:3478"><span>Username</span><input data-k="turnUser" value="${esc(s.turnUser)}"><span>Password</span><input data-k="turnPass" type="password" value="${esc(s.turnPass)}"></div>`;
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; Audio.ui();
      if (b.dataset.t) { tab = b.dataset.t; render(); }
      if (b.dataset.rc != null) { const ok = redeem($('#rcode', el)?.value); this.toast(ok ? '★ Code accepted — Mission Select unlocked on this device' : 'Invalid code'); render(); }
      if (b.dataset.p) { applyPreset(b.dataset.p); render(); }
      if (b.dataset.tg) { s[b.dataset.tg] = !s[b.dataset.tg]; saveSettings(); render(); }
      if (b.dataset.fs != null) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); setTimeout(render, 300); }
      if (b.dataset.bind) { b.textContent = 'Press a key…'; Input.rebind((code) => { const a = b.dataset.bind; const clash = Object.entries(s.binds).find(([k, v]) => v === code && k !== a && !(k === 'handbrake' && a === 'jump') && !(a === 'handbrake' && k === 'jump')); if (clash) s.binds[clash[0]] = s.binds[a]; s.binds[a] = code; saveSettings(); render(); if (clash) this.toast(`Swapped with "${clash[0]}"`); }); }
      if (b.dataset.b != null) this.pop();
      if (b.dataset.reset != null) this.confirm('Reset every setting to default?', () => { const n = defaultSettings(); n.playerName = s.playerName; Object.assign(s, n); saveSettings(); render(); });
    });
    el.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; const v = e.target.type === 'range' ? +e.target.value : e.target.tagName === 'SELECT' && !isNaN(+e.target.value) ? +e.target.value : e.target.value; s[k] = v; if (e.target.type === 'range') e.target.nextElementSibling.textContent = v; if (['shadows', 'pixelRatio', 'viewDist', 'npcs', 'shadowSize'].includes(k)) s.preset = 'custom'; if (k === 'cameraMode') Cam.mode = v; if (k === 'camDist') Cam.dist = v; saveSettings(); if (k === 'touchMode') this.showTouch(G.running); });
    render();
  },

  // ----------------------------------------------------------- HUD & feedback
  toast(t, big = false) {
    const box = $('#toasts'); if (!box) return; const el = h(`<div class="toast ${big ? 'big' : ''}">${esc(t)}</div>`);
    if (!G.running) { el.style.position = 'fixed'; el.style.top = '20px'; el.style.left = '50%'; el.style.transform = 'translateX(-50%)'; el.style.zIndex = 60; this.root.appendChild(el); }
    else box.appendChild(el);
    setTimeout(() => el.remove(), big ? 4200 : 3000);
    while (box.children.length > 5) box.firstChild.remove();
  },
  // a short local conversation with a townsperson (not synced; just flavour)
  localTalk(name, lines, n) {
    let i = 0; const next = () => {
      if (i >= lines.length) { this.subtitle(null); return; }
      const text = lines[i++]; this.subtitle({ name, color: '#ffe9b0', text, local: true });
      if (G.settings.npcVoices) Audio.speak('npc', text, { ...n.voice, slot: 4 + (n.voice.pitch * 10 | 0) });
      clearTimeout(this._lt); this._lt = setTimeout(next, 2200 + text.length * 55);
    }; next();
  },
  bark(t, col) { const b = $('#bark'); b.textContent = t; b.style.color = col; clearTimeout(this._bk); this._bk = setTimeout(() => b.textContent = '', 4500); },
  subtitle(line) {
    const s = $('#subs');
    if (!line) { s.classList.add('hidden'); return; }
    s.classList.remove('hidden');
    s.innerHTML = `<span class="line ${G.settings.subtitleBg ? 'bg' : ''}" style="font-size:${G.settings.subtitleSize}px"><span class="name" style="color:${line.color}">${esc(line.name)}:</span>${esc(line.text)}<button class="skip">Skip ▸▸</button></span>`;
  },
  update(dt) {
    this.padNav();
    // global shortcuts
    if (Input.pressed('pause')) { if (this.stack.length) this.back(); else if (G.running) this.open('pause'); }
    if (G.running && !this.stack.length && !G.dialogueActive) {
      if (Input.pressed('map')) this.open('map'); else if (Input.pressed('inventory')) this.open('inventory'); else if (Input.pressed('phone')) this.open('phone'); else if (Input.pressed('garage')) this.open('garage');
      else if (Input.pressed('journal')) this.open('journal'); else if (Input.pressed('empire')) this.open('empire');
      if (local()?.vehicle && (Input.pressed('radio') || (Input.pad && Input.padPressed.has(14)))) { Music.nextStation(); saveSettings(); }
    }
    if (!G.running) return;
    this.updateMapLabels();
    this.hudT -= dt; this.drawMinimap(); this.updateTouch();
    // prompt every frame
    const pr = $('#prompt'), cur = Interact.current;
    if (cur && !G.uiBlocking) { const key = Input.lastDevice === 'pad' ? 'X' : Input.lastDevice === 'touch' ? 'USE' : keyName(G.settings.binds.interact); pr.innerHTML = `<kbd>${key}</kbd>${esc(typeof cur.label === 'string' ? cur.label : cur.label)}`; pr.classList.remove('hidden'); } else pr.classList.add('hidden');
    if (this.hudT > 0) return; this.hudT = 0.1;
    const me = local(), p = G.profile.chars[me.id];
    $('#hBadge').innerHTML = `<b style="color:${me.def.color}">${me.def.name}</b><span class="small dim">Lv ${p.level}</span><span class="small">Rs ${G.profile.money.toLocaleString()}</span>`;
    let v = G.isHost ? G.missions.view() : (G.remoteMission || { text: 'Connecting…' });
    if (v.split) { const mine = v.split.find(b => b.role === G.localId); v = { ...v, text: [(mine ? (mine.text === 'done' ? '✔ Your part is done — help the others or wait' : mine.text) : ''), ...v.split.filter(b => b !== mine).map(b => `${CHAR[b.role].short}: ${b.text === 'done' ? '✔ done' : b.text}`)].join('\n'), progress: mine?.progress ?? null, timer: mine?.timer ?? null }; }
    const fmt = (d) => d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m';
    let wp = '', near = '';
    if (G.waypoint) { const d = Math.hypot(G.waypoint.x - me.pos.x, G.waypoint.z - me.pos.z); wp = `\n📍 GPS waypoint: ${fmt(Route.target?.kind === 'wp' ? Route.length : d)} by road`; if (d < 15) { G.waypoint = null; this.toast('You have arrived'); } }
    else if (v.markers?.length && Route.target) { near = Route.length > 10 ? ` (${fmt(Route.length)})` : ''; }
    this.combatHud(me);
    $('#hMission').innerHTML = (v.title ? `<div class="mt">Chapter ${v.ch} · ${esc(v.title)}</div>` : `<div class="mt">Mahanagar${G.campaign.turf?.length ? ` · Turf ${G.campaign.turf.length}` : ''}</div>`) + esc(v.text) + near + esc(wp) + (v.progress != null ? `<div class="prog"><i style="width:${Math.round(v.progress * 100)}%"></i></div>` : '') + (v.timer != null ? `<div>⏱ ${Math.ceil(v.timer)}s</div>` : '');
    const w = { clear: '☀', cloudy: '☁', rain: '🌧', fog: '🌫' }[G.sky.weather];
    const od = districtAt(me.pos.x, me.pos.z);
    const region = od ? od.name : POIS.length ? (() => { const r = REGIONS.find(r => me.pos.x >= r.x0 && me.pos.x < r.x1 && me.pos.z >= r.z0 && me.pos.z < r.z1 && !(r.id === 'highway' && Math.abs(me.pos.x) < 650 && Math.abs(me.pos.z) < 650)); return r ? r.name : 'Mountain Region'; })() : '';
    { const se = G.sky.season?.(); $('#clock').innerHTML = `${G.sky.clockString()} ${w} · Day ${G.campaign.day}<br><span class="small dim">${G.sky.dayName?.() || ''} · ${se ? se.icon + ' ' + se.name : ''}</span><br><span class="small dim">${region}</span>`; }
    const sp = $('#speedo'); if (me.vehicle) { sp.classList.remove('hidden'); sp.innerHTML = `<b>${Math.round(Math.abs(me.vehicle.speed) * 3.6)}</b> km/h<br><span class="small">${me.vehicle.def.name}${me.vehicle.health < 50 ? ' · <span style="color:#f66">damaged</span>' : ''}</span>`; } else sp.classList.add('hidden');
    const mp = $('#mp'); if (G.net) { mp.classList.remove('hidden'); const L = G.net.lobby; mp.innerHTML = `🌐 Room <b>${esc(G.net.code)}</b> · ${['', 'Solo', 'Duo', 'Trio', 'Squad'][L.players.filter(p => p.connected).length]}<br>` + L.players.map(p => `${p.connected ? '🟢' : '🔴'} ${esc(p.name)} (${CHAR[p.char]?.short})${p.host ? ' host' : p.ping ? ' ' + p.ping + 'ms' : ''}`).join('<br>'); } else mp.classList.add('hidden');
  },

  combatHud(me) {
    Combat.ensure(me); const w = WEAPONS[me.weapon] || WEAPONS.fists, A = Combat.arms();
    $('#hpB').style.width = Math.max(0, me.hp) + '%'; $('#arB').style.width = (me.armor || 0) + '%'; $('#hpB').style.background = me.hp < 30 ? '#e04040' : '#4cc060';
    const clip = me.clip?.[me.weapon]; $('#weap').innerHTML = `<b>${w.name}</b>${w.mag ? `<span>${clip ?? 0} / ${A.ammo[me.weapon] || 0}</span>` : ''}${Combat.reloading ? '<span class="small">reloading…</span>' : ''}`;
    $('#wanted').innerHTML = Combat.wanted ? `<span class="${Combat.lostT > 2 ? 'blink' : ''}">${'★'.repeat(Combat.wanted)}<i>${'★'.repeat(5 - Combat.wanted)}</i></span>` : '';
    $('#xhair').style.display = (!me.vehicle || me.seat > 0) && !w.melee && !G.uiBlocking && Cam.mode === 'third' ? 'block' : 'none'; $('#xhair').classList.toggle('aim', !!Combat.aiming);
    const dn = $('#downed'); if (me.downT > 0) { dn.classList.remove('hidden'); $('#downT').textContent = `A teammate can revive you (stand next to you). Otherwise hospital in ${Math.ceil(me.downT)}s`; } else dn.classList.add('hidden');
    $('#crew').innerHTML = Object.values(G.actors).filter(a => a !== me).map(a => `<div><span style="color:${a.def.color}">${a.def.short}</span>${a.downT > 0 ? ' <b style="color:#f55">DOWN</b>' : ''}<div class="bar hp"><i style="width:${Math.max(0, a.hp ?? 100)}%"></i></div></div>`).join('');
  },
  scr_gunshop() {
    const A = Combat.arms(), disc = G.localId === 'aalok' ? 0.85 : 1; const P = (n) => Math.round(n * disc);
    const items = WEAPON_ORDER.filter(w => WEAPONS[w].price).map(w => { const W = WEAPONS[w], own = A.owned.includes(w);
      return `<div class="card"><h3>${W.name}</h3><div class="small dim">Damage ${W.dmg}${W.pellets ? '×' + W.pellets : ''} · ${W.mag ? `Magazine ${W.mag} · ` : ''}Range ${W.range || 2} m${W.auto ? ' · automatic' : ''}</div>
      ${own ? (W.mag ? `<button data-ammo="${w}">Ammo ×${W.ammoPack} — Rs ${P(W.ammoPrice)}</button><div class="small">Have: ${A.ammo[w] || 0}</div>` : '<div class="small">Owned</div>') : `<button data-buy="${w}">Buy — Rs ${P(W.price).toLocaleString()}</button>`}</div>`; }).join('');
    const el = this.push(this.screen(`<h2>🔫 Thapa Arms</h2><p class="dim small">Weapons are shared by your whole crew. Switch with Q / Z, number keys, LB / RB or the touch WEAPON button.</p>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${items}
      <div class="card"><h3>Body armour</h3><div class="small dim">Absorbs most damage</div><button data-armor>Buy — Rs ${P(500)}</button></div>
      <div class="card"><h3>First-aid kit</h3><div class="small dim">Full health</div><button data-med>Buy — Rs ${P(150)}</button></div></div>
      <p>Your money: <b>Rs ${G.profile.money.toLocaleString()}</b></p><button data-b>Back</button>`));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b != null) return this.pop();
      const pay = (n) => { if (G.profile.money < n) { this.toast('Not enough money'); return false; } G.profile.money -= n; Audio.success(); return true; };
      const me = local();
      if (b.dataset.buy) { const w = b.dataset.buy; if (!pay(P(WEAPONS[w].price))) return; Combat.give(w); me.weapon = w; this.toast(`Bought ${WEAPONS[w].name}`); }
      if (b.dataset.ammo) { const w = b.dataset.ammo; if (!pay(P(WEAPONS[w].ammoPrice))) return; A.ammo[w] = (A.ammo[w] || 0) + WEAPONS[w].ammoPack; }
      if (b.dataset.armor != null) { if (!pay(P(500))) return; me.armor = 100; if (!G.isHost) G.net?.send({ t: 'buyArmor' }); }
      if (b.dataset.med != null) { if (!pay(P(150))) return; me.hp = 100; if (!G.isHost) G.net?.send({ t: 'buyMed' }); }
      saveAll(); this.pop(); this.open('gunshop'); });
  },
  // gamepad navigation for every menu
  padNav() {
    const pp = Input.padPressed; if (!pp.size) return;
    const top = this.stack.length ? this.stack[this.stack.length - 1].el : $('.mm'); if (!top) return;
    const btns = [...top.querySelectorAll('button:not([disabled]), .evc, canvas')].filter(b => b.offsetParent);
    let i = btns.indexOf(document.activeElement);
    if (pp.has(12) || pp.has(14)) { i = i <= 0 ? btns.length - 1 : i - 1; btns[i]?.focus(); }
    if (pp.has(13) || pp.has(15)) { i = (i + 1) % btns.length; btns[i]?.focus(); }
    if (pp.has(0) && document.activeElement && btns.includes(document.activeElement)) document.activeElement.click();
    if (pp.has(1) && this.stack.length) this.back();
  },

  // ----------------------------------------------------------- touch controls
  buildTouch() {
    const t = h(`<div id="touch" class="hidden"><div class="zone" id="stick"></div><div class="zone" id="look"></div><div id="stickBase"><div id="stickKnob"></div></div>
      <button class="tbtn big" data-k="interact" style="right:28px;bottom:120px">USE</button><button class="tbtn" data-k="jump" style="right:128px;bottom:40px">JUMP</button>
      <button class="tbtn" data-h="run" style="right:40px;bottom:30px">RUN</button><button class="tbtn" data-k="crouch" style="right:210px;bottom:30px">CROUCH</button>
      <button class="tbtn" data-k="camera" style="right:28px;top:250px">CAM</button><button class="tbtn" data-k="phone" style="right:100px;top:250px">PHONE</button><button class="tbtn" data-k="pause" style="left:16px;top:50%">MENU</button>
      <button class="tbtn big fire" data-h="fire" style="right:150px;bottom:150px" id="tFire">FIRE</button><button class="tbtn" data-t="aim" style="right:240px;bottom:120px" id="tAim">AIM</button>
      <button class="tbtn" data-k="nextWeapon" style="right:28px;top:330px" id="tWep">WEAPON</button><button class="tbtn" data-k="reload" style="right:100px;top:330px" id="tRel">RELOAD</button>
      <button class="tbtn" data-h="handbrake" style="right:128px;bottom:40px;display:none" id="tHB">BRAKE</button><button class="tbtn" data-k="horn" style="right:210px;bottom:30px;display:none" id="tHorn">HORN</button><button class="tbtn" data-k="radio" style="right:210px;bottom:110px;display:none" id="tRadio">📻</button></div>`);
    this.root.appendChild(t); this.touchEl = t;
    const base = $('#stickBase', t), knob = $('#stickKnob', t); let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0;
    $('#stick', t).addEventListener('touchstart', (e) => { const p = e.changedTouches[0]; sid = p.identifier; sx = p.clientX; sy = p.clientY; base.style.left = (sx - 65) + 'px'; base.style.bottom = (innerHeight - sy - 65) + 'px'; e.preventDefault(); }, { passive: false });
    $('#look', t).addEventListener('touchstart', (e) => { const p = e.changedTouches[0]; lid = p.identifier; lx = p.clientX; ly = p.clientY; e.preventDefault(); }, { passive: false });
    t.addEventListener('touchmove', (e) => { for (const p of e.changedTouches) {
      if (p.identifier === sid) { let dx = p.clientX - sx, dy = p.clientY - sy; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx = dx / d * m; dy = dy / d * m; } knob.style.left = (37 + dx) + 'px'; knob.style.top = (37 + dy) + 'px'; Input.setStick(dx / m, -dy / m); if (d > 46) Input.vKey('run', true); else Input.vKey('run', false); }
      if (p.identifier === lid) { Input.look((p.clientX - lx) * 1.6 * G.settings.padSens, (p.clientY - ly) * 1.6 * G.settings.padSens); lx = p.clientX; ly = p.clientY; }
    } e.preventDefault(); }, { passive: false });
    const end = (e) => { for (const p of e.changedTouches) { if (p.identifier === sid) { sid = null; Input.setStick(0, 0); Input.vKey('run', false); knob.style.left = '37px'; knob.style.top = '37px'; } if (p.identifier === lid) lid = null; } };
    t.addEventListener('touchend', end); t.addEventListener('touchcancel', end);
    t.querySelectorAll('[data-k]').forEach(b => b.addEventListener('pointerdown', (e) => { e.preventDefault(); Input.vTap(b.dataset.k); if (b.dataset.k === 'interact' && G.dialogueActive) Dialogue.advance(); }));
    t.querySelectorAll('[data-t]').forEach(b => b.addEventListener('pointerdown', (e) => { e.preventDefault(); const on = !b.classList.contains('on'); b.classList.toggle('on', on); Input.vKey(b.dataset.t, on); }));
    t.querySelectorAll('[data-h]').forEach(b => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); Input.vKey(b.dataset.h, true); }); const up = () => Input.vKey(b.dataset.h, false); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up); });
  },
  showTouch(on) { const m = G.settings.touchMode || 'auto'; const show = on && (m === 'on' || (m === 'auto' && Input.isTouch)); this.touchEl.classList.toggle('hidden', !show); },
  updateTouch() {
    if (this.touchEl.classList.contains('hidden')) return;
    const inV = !!local()?.vehicle; $('#tHB').style.display = inV ? 'flex' : 'none'; $('#tHorn').style.display = inV ? 'flex' : 'none'; $('#tRadio').style.display = inV && Music.available ? 'flex' : 'none';
    this.touchEl.querySelector('[data-k="jump"]').style.display = inV ? 'none' : 'flex'; this.touchEl.querySelector('[data-k="crouch"]').style.display = inV ? 'none' : 'flex';
    const me = local(), melee = WEAPONS[me?.weapon]?.melee; $('#tFire').textContent = melee ? 'HIT' : 'FIRE'; $('#tFire').style.display = inV && me.seat === 0 ? 'none' : 'flex'; $('#tAim').style.display = inV && me.seat === 0 || melee ? 'none' : 'flex';
    this.touchEl.querySelector('[data-k="interact"]').textContent = inV ? 'EXIT' : G.dialogueActive ? 'NEXT' : 'USE';
    this.touchEl.style.visibility = this.stack.length ? 'hidden' : 'visible';
  },
};
