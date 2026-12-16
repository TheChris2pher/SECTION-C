# SECTION C

An original open-world crime thriller set in **Deurali**, a fictional town inspired by Nepal. You can play solo, or with 1 to 4 players online. Characters that no human picks are played by AI teammates.

---

## Chito suru garne (Quick start)

1. Extract `SECTION_C_COMPLETE_PROJECT.zip`.
2. Open the `SECTION_C` folder and **double-click `index.html`** (or `PLAY_SECTION_C.bat` on Windows).
3. The game opens in your browser. Nothing needs to be installed.

**Best browsers:** Google Chrome or Microsoft Edge (latest). Firefox also works. On a phone, use Chrome (Android) or Safari (iPhone).

> Make sure the screen stays focused. Click the game once so the mouse can control the camera. Press **Esc** to pause.

---

## Controls

All three control styles work at the same time. The on-screen prompts change to match the device you're using.

| Action | Keyboard + mouse | Controller | Touch (phone/tablet) |
|---|---|---|---|
| Move / steer | W A S D | Left stick | Left-side joystick |
| Look | Mouse | Right stick | Drag on the right side |
| Run / sprint | Shift | L3 (click left stick) | RUN button (or push the stick fully) |
| Jump | Space | A | JUMP |
| Crouch | Ctrl | B | CROUCH |
| Interact / talk / next line | E | X | USE |
| Get in / out of a vehicle | F (or E) | Y | USE |
| Krish's playful slap (Krish only) | R | RB | — |
| Accelerate / brake | W / S | RT / LT | Joystick up / down |
| Handbrake / horn | Space / H | — | BRAKE / HORN |
| Camera (3rd ↔ 1st person) | V | R3 (click right stick) | CAM |
| Flashlight | L | — | — |
| Map / Inventory / Journal / Case board | M / I / J / C | Back = Map | MENU → … |
| Phone (call car, regroup team) | Tab | — | PHONE |
| Pause | Esc | Start | MENU |

In menus, use the D-pad to move between buttons, **A** to select and **B** to go back.

**Settings → Controls** lets you change every keyboard key (click the action, then press the new key), adjust mouse, controller and touch sensitivity, invert the Y axis, and show or hide the touch buttons.

**Settings → Graphics** has one-tap presets: Low / Medium / High / Ultra. The ★ marks the one recommended for your device, which the game picks automatically the first time.

---

## Multiplayer (1 to 4 players, different devices, over the internet)

- **Host:** Main menu → **Private Room**. You get a 5-letter code such as `K7QPM`. Send it to your friends.
- **Friends:** Main menu → **Multiplayer → Join with room code** → type the code.
- Everyone picks a different character in the lobby and presses **Ready**. Then the host presses **Start session**.
- **Public Matchmaking** joins an open public room, or creates one if none is open.

| Players | Mode | AI teammates |
|---|---|---|
| 1 | Solo | 3 |
| 2 | Duo | 2 |
| 3 | Trio | 1 |
| 4 | Squad | 0 |

**How it works:** players connect directly to each other (WebRTC). A free public PeerJS server only introduces them. The host's game is the authority: it runs the missions, AI, time and weather, and checks every player's movement, actions and rewards.

**Things to know**
- Everyone needs an internet connection. If the **host** closes the game, the session ends.
- If a player disconnects, AI takes over their character right away. If they rejoin with **the same player name** and code, they get their character back.
- Players can join a session that has already started if a character is free.
- Some strict networks (office WiFi, some mobile data, school networks) block direct peer-to-peer connections. Home WiFi usually works. If joining fails, try a different network or a phone hotspot, or add a TURN relay in **Settings → Network** (every player enters the same TURN details from a TURN provider).
- If a player's connection drops for a moment (for example a phone switched to another app), AI covers their character and they get it back automatically when the connection returns.
- Your private story is never overwritten. Public rooms use a separate "public" campaign slot, and joining someone else's game saves a separate "joined" copy on your device.

### Optional: your own connection server
If the free public server is unavailable, you can run your own (needs [Node.js](https://nodejs.org)):

```
cd server
npm install
npm start          # PeerJS server on port 9000
```
Then, in **Settings → Network**, every player enters the same host, port, path `/sectionc` and HTTPS setting. To reach players across the internet, the server must be reachable publicly, for example on a small cloud VM with HTTPS.

---

## The game

- **World:** about 2.6 × 2.6 km of procedurally built terrain with eight regions: Central Town, Old Town (pagodas, stupa, Asan Tole market, prayer flags), Residential, Industrial, Entertainment, Highway ring road, Rural village with river and bridges, and a Mountain road up to a viewpoint. It has 33 named places, 17 of them with enterable interiors and doors.
- **Characters:** Krish Sapkota (secret vigilante "Diyo"), Aalok Shah (detective), Kushal Regmi (forensic specialist), Niraj Sapkota (the friend everyone trusts). Each has their own look, personality lines, abilities that unlock at levels 1, 3 and 5, and their own progression.
- **Story:** 50 main missions in 9 chapters, 6 side cases and 3 endings.
- **Investigation:** collect evidence, solve forensic lab matching puzzles, and connect clues on the case board.
- **Vehicles:** sedan, SUV, sports car, motorcycle, van, truck, bus and police jeep. Each has different handling, seats and damage. Traffic drives on the left.
- **Open world:** day/night cycle (24 real minutes = 1 day), rain and fog, pedestrians, 20 hidden old coins, photo spots, outfits, a vehicle dealer and a phone.
- **Saving:** the game saves automatically after every mission and every 2 minutes. Your progress is stored in the browser on this device. Use **Story Mode → Export save file** to back it up or move it to another computer.

---

## For developers

| Need | Command |
|---|---|
| Install | `npm install` (Node.js 18 or newer) |
| Build `dist/index.html` | `npm run build` |
| Automated tests (needs Python + Playwright + Chrome) | `python3 tests/smoke.py` and `python3 tests/playthrough.py krish 0` |

- Source code is in `src/`. The architecture is described in `docs/PROJECT_ARCHITECTURE.md`.
- Missions and story are plain data in `src/game/story.js`. Add a mission by adding an entry; the mission engine does the rest.
- Characters are defined in `src/actors/characters.js`, and vehicles in `VTYPES` in `src/vehicles/vehicles.js`.

See `docs/FEATURE_STATUS.md` for what's done, `docs/TEST_REPORT.md` for what was tested, and the **Known limitations** below.

## What's new in this version
- Realistic 3D people (real avatar + motion-captured walk/run/idle) tailored per character: Krish 6'1" muscular, Aalok 5'5" brown skin, Kushal 5'9" fair, heavier, bearded, Niraj 5'6" fair and slim
- The team starts together with a 4-seat SUV; AI teammates travel with you and wait for you instead of finishing objectives on their own
- More townspeople doing things (tea, benches, temple, market, bus park); you can talk to them; they look at you, greet you, get angry if bumped and are knocked over (non-graphic) by cars
- Order chiya at a tea shop and the whole team sits down to drink with you; sit on park benches
- Character and townspeople voices (browser speech), new madal/bansuri-style music, separate volume sliders
- Real-sky (HDRI) lighting, reflective glass, glossy car paint, detail textures, electricity poles and wires
- Side streets, old-town gallis, T-junctions and a winding village road; a Google-Maps-style map with street names; GPS route arrows on the road, a 3D map view
- Each character's own vehicle (call it from the phone), 30+ free parked cars and bikes, a team van for missions; driverless vehicles now stop

## Known limitations (honest list)

- It is a **browser game with stylized low-poly 3D**, not a 15 × 15 km photorealistic Unreal Engine game. The world is about 2.6 × 2.6 km.
- The four heroes share one realistic avatar base (re-shaped, re-coloured and re-sized per character). Their hair is a simple fitted cap, and townspeople are still the simpler built-in models. Sitting, driving and drinking are posed in code; walk, run and idle are motion-captured. Voices are browser text-to-speech, not recorded actors.
- The download is now about 4 MB because it includes the 3D people and lighting.
- Multiplayer needs the host to stay online (no host migration). Strict networks need a TURN relay that you provide yourself, and public matchmaking only finds the 8 well-known public rooms.
- Saves are stored per browser. Clearing browser data deletes them unless you exported a save file.
- Cutscenes use in-engine camera framing and subtitles, not pre-rendered cinematics.
- The main story takes roughly **3–5 hours**, plus free roam. It is not the 10+ hours originally hoped for.
- No Windows `.exe` is included; the game runs in the browser instead.
