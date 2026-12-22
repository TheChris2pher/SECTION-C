# MAHANAGAR — optional connection server

The game uses the free public PeerJS server by default. Run this one if you want your own.

    npm install
    npm start        # listens on port 9000, path /mahanagar

Then in the game: Settings → Network → Host = your server address, Port = 9000 (or 443 behind HTTPS), Path = /mahanagar.
All players must use the same settings. For internet play, put it behind HTTPS (e.g. Caddy or nginx) on a public machine.
This server only introduces players; game data flows directly between players (WebRTC).
