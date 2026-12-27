#!/bin/bash
# Builds the release folder + ZIP: /home/claude/pkg/MAHANAGAR and MAHANAGAR_GAME.zip
set -e
cd /home/claude/mahanagar
node tools/build.mjs
OUT=/home/claude/pkg/MAHANAGAR
rm -rf "$OUT" && mkdir -p "$OUT/source"
cp dist/index.html "$OUT/index.html"
cp README.md "$OUT/README.md"
printf '@echo off\r\nstart "" "%%~dp0index.html"\r\n' > "$OUT/PLAY_MAHANAGAR.bat"
cat > "$OUT/render.yaml" <<'Y'
# Render Blueprint: one free web service that serves the game AND the multiplayer relay.
# Render -> New -> Blueprint -> pick this repository.
services:
  - type: web
    name: section-c
    runtime: node
    plan: free
    rootDir: source/server
    buildCommand: npm install
    startCommand: node server.js
    healthCheckPath: /health
    envVars:
      - key: STATIC_DIR
        value: ../..
      - key: PROXIED
        value: "true"
Y
touch "$OUT/.nojekyll"
node tools/voices/collect.mjs 2>/dev/null
mkdir -p "$OUT/voices"; cp voices/lines.json "$OUT/voices/"; [ -d voices/en ] && cp -r voices/en voices/ne voices/probe.mp3 "$OUT/voices/" 2>/dev/null || true
mkdir -p "$OUT/music"; cp music/*.mp3 music/tracks.json music/README.txt "$OUT/music/"
mkdir -p "$OUT/assets/tex"; cp assets/tex/*.jpg assets/tex/CREDITS.txt "$OUT/assets/tex/"
mkdir -p "$OUT/.github/workflows"; cp tools/gh/voices.yml "$OUT/.github/workflows/voices.yml"; cp tools/voices/make_voices.py "$OUT/make_voices.py"; cp MAKE_VOICES.bat "$OUT/MAKE_VOICES.bat"
for d in src tests tools; do cp -r $d "$OUT/source/"; done
mkdir -p "$OUT/source/assets"; cp -r assets/opt assets/lib assets/humans_opt assets/mixamo_anims.json "$OUT/source/assets/"
mkdir -p "$OUT/source/server"; cp server/server.js server/package.json server/README.md "$OUT/source/server/" 2>/dev/null || true
cp package.json "$OUT/source/"
cd /home/claude/pkg && rm -f MAHANAGAR_GAME.zip && zip -qr MAHANAGAR_GAME.zip MAHANAGAR && ls -la MAHANAGAR_GAME.zip
