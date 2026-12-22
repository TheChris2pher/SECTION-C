// Online multiplayer over WebRTC (PeerJS). Host-authoritative:
// the host runs missions, AI, time/weather and validates player movement,
// actions, mission completion and rewards. Rooms are joined with a 5-letter
// code; public matchmaking scans a set of well-known public room ids.
import Peer from 'peerjs';
import { RelayPeer } from './relay.js';
// on the MAHANAGAR server (Render etc.) use the WebSocket relay; elsewhere direct WebRTC
const makePeer = (id) => G.relay ? new RelayPeer(id) : (id ? new Peer(id, peerOptions()) : new Peer(peerOptions()));
import { G, GAME_VERSION } from '../core/ctx.js';
import { makeCode } from '../core/util.js';
import { CHARACTERS } from '../actors/characters.js';

const PREFIX = 'mahanagar-v1-';
const PUBLIC_ROOMS = 8;

function peerOptions() {
  const s = G.settings, o = { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
  if (s.turnUrl) o.config.iceServers.push({ urls: s.turnUrl.split(',').map(x => x.trim()), username: s.turnUser, credential: s.turnPass });
  // when the game is served by the MAHANAGAR server (e.g. on Render), use its own connection server
  if (!s.peerHost && G.sameOriginPeer) { o.host = location.hostname; o.port = location.port ? +location.port : (location.protocol === 'https:' ? 443 : 80); o.path = '/mahanagar'; o.secure = location.protocol === 'https:'; return o; }
  if (s.peerHost) { o.host = s.peerHost; if (s.peerPort) o.port = +s.peerPort; o.path = s.peerPath || '/'; o.secure = !!s.peerSecure; }
  return o;
}
const timeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

export class Net {
  constructor() {
    this.peer = null; this.isHost = false; this.code = null; this.isPublic = false; this.started = false;
    this.conns = new Map();   // host: peerId -> { conn, name, char, ready, ping, connected }
    this.hostConn = null; this.myPeer = null; this.lobby = null; this.onLobby = () => {}; this.onStart = () => {}; this.onEnd = () => {};
    this.handlers = {}; this.lastState = 0; this.lastSnap = 0; this.pingT = 0; this.myName = G.settings.playerName;
  }
  on(t, f) { this.handlers[t] = f; }

  // ---------------- HOST ----------------
  async host(code = makeCode(), isPublic = false) {
    await G.relayProbe; // wait until we know whether the MAHANAGAR relay server is available
    return timeout(new Promise((res, rej) => {
      const p = makePeer(PREFIX + code);
      p.on('open', () => { this.peer = p; this.isHost = true; this.code = code; this.isPublic = isPublic; G.isHost = true; this.initLobby(); res(code); });
      p.on('error', (e) => { if (!this.peer) { p.destroy(); rej(new Error(e.type === 'unavailable-id' ? 'Room code already in use' : 'Network error: ' + e.type)); } else console.warn('[net]', e.type); });
      p.on('connection', (c) => this.accept(c));
      p.on('disconnected', () => { try { p.reconnect(); } catch {} });
    }), 12000, 'Could not reach the matchmaking server. Check your internet connection.');
  }
  initLobby() {
    const mine = G.profile.lastChar || 'krish';
    this.lobby = { code: this.code, isPublic: this.isPublic, aiDifficulty: G.settings.aiDifficulty, players: [{ pid: 'host', name: this.myName, char: mine, ready: true, host: true, ping: 0, connected: true }] };
    this.pushLobby();
  }
  accept(c) {
    c.on('data', (d) => this.hostRecv(c, d));
    c.on('close', () => this.dropped(c.peer));
    c.on('error', () => this.dropped(c.peer));
  }
  freeChar(pref) {
    const taken = new Set(this.lobby.players.filter(p => p.char).map(p => p.char));
    if (pref && !taken.has(pref)) return pref;
    return CHARACTERS.map(c => c.id).find(id => !taken.has(id)) || null;
  }
  hostRecv(c, d) {
    if (!d || typeof d !== 'object') return;
    const pid = c.peer, slot = this.lobby.players.find(p => p.pid === pid);
    if (slot) {
      slot.seen = performance.now();
      // a player who went quiet (e.g. phone app in background) comes back: give the character back
      if (!slot.connected && this.started && this.conns.get(pid) === c) { slot.connected = true; this.handlers.playerBack?.(slot); G.events.emit('toast', `${slot.name} is back`); this.pushLobby(); }
    }
    switch (d.t) {
      case 'hello': {
        if (d.ver !== GAME_VERSION) { c.send({ t: 'reject', reason: `Version mismatch (host ${GAME_VERSION}, you ${d.ver})` }); return setTimeout(() => c.close(), 500); }
        const name = String(d.name || 'Player').slice(0, 20);
        // reconnect: same name, disconnected slot
        let p = this.lobby.players.find(x => !x.connected && x.name === name);
        if (p) { const old = this.conns.get(p.pid); if (old && old !== c) { this.conns.delete(p.pid); try { old.close(); } catch {} } p.pid = pid; p.connected = true; }
        else {
          const humans = this.lobby.players.filter(x => x.connected).length;
          if (humans >= 4) { c.send({ t: 'reject', reason: 'Room is full (4/4)' }); return setTimeout(() => c.close(), 500); }
          const ch = this.freeChar(d.pref);
          if (!ch) { c.send({ t: 'reject', reason: 'No free character' }); return; }
          p = { pid, name, char: ch, ready: false, ping: 0, connected: true }; this.lobby.players.push(p);
        }
        p.seen = performance.now();
        this.conns.set(pid, c);
        c.send({ t: 'welcome', pid, lobby: this.lobby, started: this.started });
        if (this.started) { this.handlers.lateJoin?.(p); }
        this.pushLobby(); G.events.emit('toast', `${name} joined`);
        break;
      }
      case 'pick': if (slot && !this.started && CHARACTERS.some(x => x.id === d.char) && !this.lobby.players.some(x => x.char === d.char && x !== slot)) { slot.char = d.char; slot.ready = false; this.pushLobby(); } break;
      case 'ready': if (slot) { slot.ready = !!d.v; this.pushLobby(); } break;
      case 'pong': if (slot) slot.ping = Math.round(performance.now() - d.ts); break;
      default: if (slot && this.handlers[d.t]) { try { this.handlers[d.t](d, slot); } catch (e) { console.error('[net handler]', d.t, e); } }
    }
  }
  dropped(pid) {
    const p = this.lobby?.players.find(x => x.pid === pid && x.connected !== false); const c = this.conns.get(pid); this.conns.delete(pid);
    if (!p) return; try { c?.close(); } catch {}
    if (this.started) { p.connected = false; this.handlers.playerLeft?.(p); G.events.emit('toast', `${p.name} disconnected — AI takes over ${p.char}`); }
    else this.lobby.players.splice(this.lobby.players.indexOf(p), 1);
    this.pushLobby();
  }
  setMyChar(ch) { const me = this.lobby.players[0]; if (!this.lobby.players.some(x => x !== me && x.char === ch)) { me.char = ch; this.pushLobby(); } }
  kick(pid) { const c = this.conns.get(pid); if (c) { c.send({ t: 'reject', reason: 'Removed by host' }); setTimeout(() => c.close(), 300); } }
  pushLobby() { this.lobby.aiDifficulty = G.settings.aiDifficulty; this.broadcast({ t: 'lobby', lobby: this.lobby }); this.onLobby(this.lobby); }
  canStart() { return this.lobby.players.filter(p => p.connected).every(p => p.ready); }
  startGame(campaign) {
    this.started = true;
    for (const p of this.lobby.players) { const c = this.conns.get(p.pid); if (c) c.send({ t: 'start', campaign, lobby: this.lobby, you: p.char }); }
  }
  broadcast(msg) { if (!this.isHost) return; for (const c of this.conns.values()) if (c.open) try { c.send(msg); } catch {} }
  sendTo(charId, msg) { const p = this.lobby.players.find(x => x.char === charId && x.connected); const c = p && this.conns.get(p.pid); if (c?.open) c.send(msg); }
  sendRewards(fn) { for (const p of this.lobby.players) if (p.pid !== 'host' && p.connected) this.sendTo(p.char, { t: 'reward', r: fn(p.char) }); }
  humansChars() { return this.lobby.players.filter(p => p.connected).map(p => p.char); }

  // ---------------- CLIENT ----------------
  async join(code, pref) {
    await G.relayProbe;
    code = String(code || '').trim().toUpperCase();
    return timeout(new Promise((res, rej) => {
      const p = makePeer(); let done = false;
      const fail = (m) => { if (done) return; done = true; try { p.destroy(); } catch {} rej(new Error(m)); };
      p.on('error', (e) => fail(e.type === 'peer-unavailable' ? 'Room not found. Check the code.' : 'Network error: ' + e.type));
      p.on('open', () => {
        const c = p.connect(PREFIX + code, { reliable: true });
        c.on('open', () => c.send({ t: 'hello', name: this.myName, ver: GAME_VERSION, pref }));
        c.on('data', (d) => {
          if (d.t === 'welcome' && !done) { done = true; this.peer = p; this.hostConn = c; this.isHost = false; G.isHost = false; this.code = code; this.myPeer = d.pid; this.lobby = d.lobby; this.onLobby(d.lobby); res(d); }
          else if (d.t === 'reject') { if (!done) fail(d.reason); else { this.onEnd(d.reason); } }
          else this.clientRecv(d);
        });
        c.on('close', () => { if (done) this.onEnd('Host left the session.'); else fail('Connection closed'); });
      });
    }), 15000, 'Timed out. The room may not exist or your network blocks peer-to-peer connections.');
  }
  clientRecv(d) {
    this.lastHost = performance.now();
    if (d.t === 'lobby') { this.lobby = d.lobby; this.onLobby(d.lobby); return; }
    if (d.t === 'ping') { this.send({ t: 'pong', ts: d.ts }); return; }
    if (d.t === 'start') { this.started = true; this.onStart(d); return; }
    if (this.handlers[d.t]) { try { this.handlers[d.t](d); } catch (e) { console.error('[net client]', d.t, e); } }
  }
  send(msg) { if (this.hostConn?.open) try { this.hostConn.send(msg); } catch {} }
  pick(ch) { this.send({ t: 'pick', char: ch }); }
  ready(v) { this.send({ t: 'ready', v }); }

  // public matchmaking: join an open public room, or host one if none
  async quickMatch(pref, status = () => {}) {
    for (let i = 1; i <= PUBLIC_ROOMS; i++) {
      const code = 'PUB' + i; status(`Searching public rooms… (${i}/${PUBLIC_ROOMS})`);
      try { const r = await timeout(this.join(code, pref), 7000, 'timeout'); return { joined: true, code, r }; }
      catch (e) {
        if (/not found/i.test(e.message)) { status('No open room found — creating a public room…'); await this.host(code, true); return { joined: false, code }; }
      }
    }
    status('All public rooms busy — creating a new public room…');
    const code = await this.host('PUB' + makeCode(3), true); return { joined: false, code };
  }

  // heartbeat: pings every 2 s; a player silent for 6 s is treated as disconnected (AI takes over)
  tick(dt) {
    const now = performance.now();
    if (!this.isHost) { if (this.started && this.lastHost && now - this.lastHost > 20000) { this.lastHost = 0; this.onEnd('Lost connection to the host.'); } return; }
    if (!this.lobby) return;
    this.pingT -= dt; if (this.pingT <= 0) { this.pingT = 2; this.broadcast({ t: 'ping', ts: now }); }
    for (const p of this.lobby.players) {
      if (p.pid === 'host' || !p.connected || !p.seen) continue;
      const quiet = now - p.seen;
      if (this.started && quiet > 8000) { p.connected = false; this.handlers.playerLeft?.(p); G.events.emit('toast', `${p.name} lost connection — AI takes over ${p.char}`); this.pushLobby(); }
      else if (!this.started && quiet > 30000) this.dropped(p.pid);
    }
  }
  close() { try { this.peer?.destroy(); } catch {} this.peer = null; this.conns.clear(); this.hostConn = null; G.isHost = true; }
}
