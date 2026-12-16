// Optional self-hosted connection (signalling) server for SECTION C.
// Usage: npm start   (PORT and HOST environment variables are optional)
const http = require('http');
const express = require('express');
const { ExpressPeerServer } = require('peer');
const PORT = +(process.env.PORT || 9000), HOST = process.env.HOST || '0.0.0.0';
const app = express();
app.get('/', (_, res) => res.send('SECTION C connection server is running.'));
const server = http.createServer(app);
app.use('/sectionc', ExpressPeerServer(server, { path: '/', allow_discovery: false, proxied: !!process.env.PROXIED }));
server.listen(PORT, HOST, () => console.log(`SECTION C connection server on http://${HOST}:${PORT}/sectionc`));
