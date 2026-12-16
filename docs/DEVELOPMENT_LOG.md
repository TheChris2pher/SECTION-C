# SECTION C — Development Log

**2026-12-16**

1. **Environment check.** Linux, 2 CPU cores, 7 GB RAM, no GPU, Node 22, Chrome with Playwright available. There is no Unreal or Unity editor, so only a browser engine could actually be built and tested here (see PROJECT_ARCHITECTURE.md).
2. **User decisions.** Browser 3D game; online play across devices for 1 to 4 players; about 50 missions; graphics adapted to the device; keyboard, controller and touch.
3. **Core.** Shared context and events, input manager (rebinding, gamepad, touch), settings with automatic presets, versioned saves with backup, procedural audio.
4. **World.** Seeded town generator: 8 regions, 33 named locations, 17 interiors, terrain with a mountain road, river, trees, street lights, collisions. Then the sky system: clock, sun and moon, weather, rain particles.
5. **Actors.** Procedural humans with an animation state machine; player controller and camera rig; AI teammates (follow, ride along, doors, role tasks, recovery, barks); pedestrians.
6. **Vehicles.** 8 data-driven types, arcade physics, seats, damage; traffic on the road graph, driving on the left.
7. **Gameplay.** Interaction framework, host-driven dialogue, mission engine (13 step types, role adaptation, checkpoints), story data (50 + 6 missions, 40 evidence items, 3 endings).
8. **Multiplayer.** PeerJS rooms, quick match, lobby, host-authoritative snapshots, validation, rewards, late join, reconnect.
9. **UI.** All menus and HUD, map, journal, case board, lab, settings, touch overlay, gamepad menu navigation.
10. **Build.** Single-file `dist/index.html`.

**Bugs found by testing and fixed**
- The scene was too dark and foggy. Raised exposure and ambient light.
- **Mission 2 soft-lock.** Two simultaneous conversations (an AI teammate's and the player's) overwrote each other's completion callback. Conversations now queue.
- **Slow disconnect detection.** WebRTC can take 30+ seconds to notice a closed peer, so AI takeover was late. Added a 6-second heartbeat on the host and a 10-second host-lost check on clients.
- The bundled PeerJS server failed on IPv6-less machines. `server/server.js` now binds IPv4 explicitly.
- Ceilings were invisible from inside rooms (missing underside faces). Night was too dark. Name tags were too large. The menu was cut off on phone screens. The minimap labels were drawn upside down.

**Fix round 2**
- Controller: L3 sprint and LB/RB handbrake now release properly (they had been added to the key set permanently).
- Multiplayer: clients can no longer enter mission target vehicles. The lobby waits 30 s before dropping a quiet player. In-game, a quiet player is soft-dropped (AI takes over) and gets control back automatically when messages resume. Clients wait 20 s before deciding the host is gone.
- Added optional TURN relay settings (Settings → Network) for strict networks.
- New tests: `squad.py` (3 and 4 players) and `gamepad.py` (emulated controller). All pass.

**Round 3 (user feedback)**
- **Vehicles.** Fixed the bug where you couldn't get out of a vehicle (the exit press re-entered it in the same frame). Y / F toggles vehicles. Driverless vehicles brake to a stop, bikes rest on a side-stand, and traffic honks when bumped.
- **Team.** The team starts together with a 4-seat SUV. AI role tasks no longer teleport: teammates ride along or walk, and only work while a human is within 45 m.
- **Townspeople.** NPCs: more of them, activity spots, talk, awareness, bumping, and non-graphic knock-downs by vehicles. Tea and bench activities that the AI joins.
- **Sound.** Voices for characters and townspeople, and new music.
- **Graphics.** HDRI lighting, PBR detail, post-processing, electricity poles and wires.
- **Map.** City streets (lanes, gallis, T-junctions, winding road) and a Google-style map.
- **Characters.** Realistic avatar characters with retargeted motion capture, body shaping, and a Krish-only playful slap.
- **Tests.** All re-run and passing: 56-mission bot, multiplayer, menus, controller, round-3 features, slap.
