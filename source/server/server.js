// SECTION C server: serves the game AND runs the multiplayer connection (PeerJS) server
// on the same address, e.g. on Render. Locally: `npm start`, then open http://localhost:9000
const http = require('http');
const path = require('path');
const express = require('express');
const { ExpressPeerServer } = require('peer');
const PORT = +(process.env.PORT || 9000), HOST = process.env.HOST || '0.0.0.0';
const STATIC = path.resolve(__dirname, process.env.STATIC_DIR || '../..');
const app = express();
app.get('/health', (_, res) => res.send('ok'));
const server = http.createServer(app);
app.use('/sectionc', ExpressPeerServer(server, { path: '/', allow_discovery: false, proxied: !!process.env.PROXIED }));
app.get('/sectionc-info', (_, res) => res.json({ peer: '/sectionc', game: 'SECTION C' }));
app.use(express.static(STATIC, { index: 'index.html', extensions: ['html'] }));
server.listen(PORT, HOST, () => console.log(`SECTION C on http://${HOST}:${PORT}  (game: ${STATIC}, multiplayer: /sectionc)`));
