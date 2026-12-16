// Relay transport: same interface as the parts of PeerJS the game uses, but every
// message travels through the SECTION C server over a WebSocket. Works behind any
// home router / NAT / mobile network, because players never connect to each other directly.
class Emitter {
  constructor() { this.h = {}; }
  on(e, f) { (this.h[e] ||= []).push(f); return this; }
  emit(e, ...a) { for (const f of this.h[e] || []) try { f(...a); } catch (err) { console.error('[relay]', e, err); } }
}

class RelayConn extends Emitter {
  constructor(peer, remoteId) { super(); this.peerObj = peer; this.peer = remoteId; this.open = false; }
  send(data) { if (!this.open) return; this.peerObj._send({ op: 'to', to: this.peer, data }); }
  close() { if (!this.open) return; this.open = false; if (this.peerObj.isHost) this.peerObj._send({ op: 'kick', to: this.peer }); else this.peerObj.destroy(); this.emit('close'); }
}

export class RelayPeer extends Emitter {
  // id given -> host a room with that id; no id -> a client that will connect()
  constructor(id) {
    super(); this.wantId = id || null; this.isHost = !!id; this.conns = new Map(); this.destroyed = false;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${proto}//${location.host}/relay`);
    this.ws.onmessage = (ev) => this._recv(JSON.parse(ev.data));
    this.ws.onerror = () => this.emit('error', { type: 'network' });
    this.ws.onclose = () => { if (this.destroyed) return; for (const c of [...this.conns.values(), this.client].filter(Boolean)) if (c.open) { c.open = false; c.emit('close'); } this.emit('disconnected'); };
  }
  _send(m) { try { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); } catch {} }
  _recv(m) {
    switch (m.op) {
      case 'id': this.id = m.id; if (this.isHost) this._send({ op: 'host', code: this.wantId }); else this.emit('open', this.id); break;
      case 'hosted': this.id = this.wantId; this.emit('open', this.id); break;
      case 'error': this.emit('error', { type: m.type }); break;
      case 'peer-join': { const c = new RelayConn(this, m.id); this.conns.set(m.id, c); this.emit('connection', c); setTimeout(() => { c.open = true; c.emit('open'); }, 0); break; }
      case 'peer-leave': { const c = this.conns.get(m.id); if (c && c.open) { c.open = false; c.emit('close'); } this.conns.delete(m.id); break; }
      case 'joined': { const c = this.client; if (c) { c.open = true; c.emit('open'); } break; }
      case 'host-left': { const c = this.client; if (c && c.open) { c.open = false; c.emit('close'); } break; }
      case 'data': { const c = this.isHost ? this.conns.get(m.from) : this.client; if (c) c.emit('data', m.data); break; }
    }
  }
  connect(hostId) { const c = new RelayConn(this, 'host'); this.client = c; this._send({ op: 'join', code: hostId }); return c; }
  reconnect() {}
  destroy() { this.destroyed = true; try { this.ws.close(); } catch {} }
}
