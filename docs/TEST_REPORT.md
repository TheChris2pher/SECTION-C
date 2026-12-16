# SECTION C — Test Report

**Environment:** headless Google Chrome on Linux with software rendering (SwiftShader, no GPU), driven by Playwright. The test scripts are in `tests/`.

## Results

| Test | What it checks | Result |
|---|---|---|
| `smoke.py` | Boot, main menu, New Game, character select, in-game HUD, walking | ✅ Pass, 0 errors |
| `playthrough.py krish 0` | Bot completes **every** main mission and side case as Krish; final choice 1 | ✅ 50/50 main, 6/6 side, ending **Justice**, 33 evidence, 0 errors |
| `playthrough.py kushal 1` | Same as Kushal; AI performs Krish's role tasks; final choice 2 | ✅ 50/50, 6/6, ending **Shadow**, 0 errors |
| `playthrough.py niraj 2` | Same as Niraj; final choice 3 | ✅ 50/50, 6/6, ending **Family**, 0 errors |
| `multiplayer.py` | 2 browser profiles through a local PeerJS server: create room, join by code, lobby, ready/start, movement sync, mission start sync, dialogue shown on the client, client advancing dialogue, disconnect → AI takeover, reconnect → same character, client's private save untouched | ✅ All checks pass, 0 errors |
| `ui_click.py` | Every main-menu button, all 6 settings tabs, key rebinding, reset, 11 in-game screens, journal tabs, character switching, vehicle call, save and quit, Continue | ✅ Pass, 0 errors |
| `squad.py` | 4 players (Squad, 0 AI) and 3 players (Trio, 1 AI): lobby, unique characters, mode label, mission sync to every client, role task given only to the right player | ✅ Pass, 0 errors |
| `gamepad.py` | Emulated Xbox-layout controller: D-pad + A in menus, stick movement, L3 sprint released correctly, Y camera, Start pause, B back | ✅ Pass, 0 errors |
| `visual.py` | Screenshots: Old Town day, driving, night, rain, interior, mountain, phone layout with touch controls | ✅ Reviewed by eye; issues found were fixed (see DEVELOPMENT_LOG) |

## Bugs found by tests (all fixed)
1. Controller sprint stayed stuck on after releasing L3. Fixed.
2. A multiplayer client could get into the car being chased in a mission. Fixed.
3. The lobby kicked players after 6 s of silence (for example a phone switched to another app to share the code). Now 30 s in the lobby; in-game, AI takes over and the player gets the character back automatically.
4. Mission 2 soft-lock from overlapping conversations. Conversations now queue.
2. Slow disconnect detection. Added a heartbeat.
3. Peer server failing on IPv4-only machines. Now binds IPv4 explicitly.
4. Visual issues: invisible ceilings, dark nights, oversized name tags, the menu cut off on phones.

## Not tested (be aware)
- **Public internet multiplayer** (the free PeerJS cloud server and STUN). The test machine cannot reach the internet. The same code path was tested through a local server. The first real test should be two devices on different networks.
- **A physical controller.** It was tested with an emulated standard gamepad, which is the mapping Chrome and Edge use for Xbox and PlayStation pads.
- **Real phones.** Tested with Chrome's mobile emulation (touch, small viewport, automatic Low preset), not on a physical phone.
- **Frame rate on real hardware.** The test machine has no GPU, so FPS numbers there are meaningless. Presets are chosen automatically; lower them in Settings → Graphics if the game feels slow.
- The bot teleports between objectives, so it proves every mission *can* be completed, not how hard or fun each one feels in normal play.
