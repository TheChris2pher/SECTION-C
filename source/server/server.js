// MAHANAGAR server: serves the game AND relays multiplayer traffic (WebSocket)
// on the same address, e.g. on Render. Locally: `npm start`, then open http://localhost:9000
const http = require('http');
const path = require('path');
const express = require('express');
const { WebSocketServer } = require('ws');
const PORT = +(process.env.PORT || 9000), HOST = process.env.HOST || '0.0.0.0';
const STATIC = path.resolve(__dirname, process.env.STATIC_DIR || '../..');
const app = express();
app.get('/health', (_, res) => res.send('ok'));
const server = http.createServer(app);
app.use(express.static(STATIC, { index: 'index.html', extensions: ['html'] }));
// --- game relay: all multiplayer traffic goes through this server over WebSockets,
// so home routers / NAT can never block players from reaching each other.
const rooms = new Map(); // code -> { host: ws, peers: Map(id -> ws) }
let NEXT = 1;
const wss = new WebSocketServer({ server, path: '/relay', maxPayload: 512 * 1024 });
const send = (ws, m) => { try { if (ws.readyState === 1) ws.send(JSON.stringify(m)); } catch {} };
wss.on('connection', (ws) => {
  ws.id = 'p' + (NEXT++) + Math.random().toString(36).slice(2, 7); ws.isAlive = true;
  ws.on('pong', () => ws.isAlive = true);
  send(ws, { op: 'id', id: ws.id });
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.op === 'host') { if (rooms.has(m.code)) return send(ws, { op: 'error', type: 'unavailable-id' }); rooms.set(m.code, { host: ws, peers: new Map() }); ws.room = m.code; ws.isHost = true; return send(ws, { op: 'hosted' }); }
    if (m.op === 'join') { const r = rooms.get(m.code); if (!r) return send(ws, { op: 'error', type: 'peer-unavailable' }); if (r.peers.size >= 8) return send(ws, { op: 'error', type: 'room-full' }); r.peers.set(ws.id, ws); ws.room = m.code; send(r.host, { op: 'peer-join', id: ws.id }); return send(ws, { op: 'joined' }); }
    const r = rooms.get(ws.room); if (!r) return;
    if (m.op === 'to') { if (ws.isHost) { const t = r.peers.get(m.to); if (t) send(t, { op: 'data', data: m.data }); } else send(r.host, { op: 'data', from: ws.id, data: m.data }); }
    if (m.op === 'kick' && ws.isHost) { const t = r.peers.get(m.to); if (t) t.close(); }
  });
  ws.on('close', () => {
    const r = rooms.get(ws.room); if (!r) return;
    if (ws.isHost) { for (const p of r.peers.values()) { send(p, { op: 'host-left' }); p.close(); } rooms.delete(ws.room); }
    else { r.peers.delete(ws.id); send(r.host, { op: 'peer-leave', id: ws.id }); }
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; try { ws.ping(); } catch {} } }, 20000);
app.get('/mahanagar-info', (_, res) => res.json({ relay: '/relay', game: 'MAHANAGAR' }));

server.listen(PORT, HOST, () => console.log(`MAHANAGAR on http://${HOST}:${PORT}  (game: ${STATIC}, multiplayer relay: /relay)`));
