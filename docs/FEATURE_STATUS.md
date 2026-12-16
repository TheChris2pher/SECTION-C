# SECTION C — Feature Status

Status words: **Implemented**, **Tested** (an automated or manual check was actually run), **Partial** (it works, but not to the full brief), **Not done**.

| Area | Status | Notes |
|---|---|---|
| Engine and build | Tested | three.js + PeerJS bundled into one `index.html` that runs from `file://` |
| World: 8 regions, road grid, ring road, mountain road, river and bridges | Tested | About 2.6 × 2.6 km. **Partial** against the 15 × 15 km brief |
| 33 named locations, 17 enterable interiors with auto-opening doors | Tested | Furniture and interaction stations inside |
| Nepal-inspired details: pagodas, stupa, prayer flags, rooftop rebar, Newari windows, left-hand traffic | Implemented | |
| Day/night cycle, rain, fog, wet roads, lit windows at night | Tested | Shared through the host snapshot |
| Streaming and optimisation | Partial | Fog and view distance, instancing, merged geometry, spatial hash, NPCs and traffic only near the player. No region loading/unloading, because the world is small enough to keep loaded |
| 4 protagonists with distinct looks, personalities, abilities and progression | Tested | Selection tested for Krish, Kushal, Niraj (solo) and Aalok (multiplayer) |
| Animations: idle, walk, run, sprint, crouch, jump/land, sit, drive, interact, talk, photo, idle fidgets | Implemented | Procedural, not motion capture |
| Third-person and first-person camera, camera collision, vehicle camera, dialogue framing | Implemented | |
| AI teammates: follow, ride along, doors, role tasks, stuck recovery, barks, difficulty levels | Tested | Completed all role tasks in 3 full playthroughs |
| Solo / Duo / Trio / Squad mission adaptation | Tested | Solo (3 characters), Duo, Trio (1 AI) and Squad (0 AI) tested with 2–4 browsers through a local server |
| Private rooms (code), join by code, lobby, ready, host controls, kick, ping | Tested | 2 players through a local PeerJS server |
| TURN relay settings for strict networks | Implemented | Settings → Network; needs a TURN server from a provider |
| Public matchmaking | Implemented | Scans 8 public room ids. Not tested on the public internet (blocked in the test environment) |
| Sync: players, vehicles, NPCs, missions, dialogue, time, weather, flags, evidence | Tested | Movement, mission, dialogue and advance were tested online |
| Disconnect → AI takeover, reconnect → same character | Tested | 8 s in-game heartbeat; a player who comes back automatically gets control again; the lobby waits 30 s, so switching apps on a phone is fine |
| Host validation (movement, interactions, rewards, choices) | Implemented | Basic anti-cheat; no accounts or authentication (peer-to-peer) |
| Story: 50 main missions, 9 chapters, 6 side cases, 3 endings | Tested | Bot completed all 56 three times and reached all three endings (Justice, Shadow, Family) |
| Mission engine: 13 step types, checkpoint retry on failure | Tested | |
| Investigation: evidence (40 items), case board, forensic lab puzzle | Tested | |
| Vehicles: 8 types, seats/passengers, damage, repair, dealer, ownership, call to me | Implemented | Driving physics are arcade style |
| Traffic and pedestrians with behaviour profiles | Implemented | |
| Interaction framework (one system for everything) | Tested | |
| Inventory, money, outfits, collectibles (20 coins), photo spots | Implemented | |
| Save: autosave, manual save, backup recovery, versioning, private/public/joined slots, export/import | Tested | Private save stayed untouched after joining an online game |
| UI: every menu button works, HUD, minimap, map with GPS, journal, phone, settings (6 tabs) | Tested | Clicked through in tests; screenshots checked |
| Controls: keyboard (rebindable), controller, touch | Tested | Keyboard and touch tested; controller tested with an emulated standard gamepad (not yet on a physical controller) |
| Audio: procedural ambience, rain, engine, footsteps, music, optional voices | Implemented | No recorded voice acting |
| Accessibility: subtitle size and background, UI scale, colour-blind markers, reduced motion | Implemented | |
| Windows .exe | Not done | Runs in the browser instead (the `.bat` opens it) |
