# SECTION C — Project Architecture

## 1. Engine selection

| Criterion | Unreal Engine 5 | Unity | Godot 4 | **three.js (WebGL, browser)** |
|---|---|---|---|---|
| Realistic graphics | Best | Very good | Good | Moderate (stylized realism) |
| Large open worlds | World Partition | Addressables | Manual | Manual (procedural, culling, fog) |
| Multiplayer | Built-in replication | Netcode/Mirror | High-level MP | WebRTC (PeerJS) |
| Could be built **and tested** in this environment | ✗ (no editor, no GPU, Linux CLI only) | ✗ | Partial (exports, no visual testing) | **✓ headless Chrome + Playwright** |
| "Extract and run" | Needs Windows build (~GBs) | Needs build | Needs export templates | **Single `index.html`, double-click** |
| Phone + controller + keyboard | Separate builds | Separate builds | Separate builds | **One build for all** |

**Decision: three.js in the browser.** The user asked for a ZIP that runs straight after extracting, on desktop and mobile, with keyboard, controller and touch, and online play between devices. The development environment has no GPU and no Unreal or Unity editor, so a UE5 or Unity project could not have been built or tested here. Delivering untested project files would break the brief's rule against claiming tests that were never run. three.js runs everywhere, could be tested automatically in headless Chrome, and keeps the project in one language (JavaScript).

The trade-offs are written down in the README: stylized visuals, a 2.6 km world instead of 15 km, and no recorded voice acting.

## 2. Layout

```
src/
  main.js               bootstrap, sessions, network glue, main loop
  core/                 ctx (shared state + events), input, settings, save, audio, util
  world/                world (terrain, roads, regions, POIs, interiors, colliders), sky (time/weather), textures
  actors/               human (model + animation), characters (data), actor (player/camera), ai (teammates), npc (population)
  vehicles/             vehicle types, physics, traffic
  game/                 interaction, dialogue, missions (engine), story (data: missions, evidence, NPCs)
  net/                  net (PeerJS rooms, matchmaking, host authority)
  ui/                   ui (all screens, HUD, map, touch), style.css
tools/build.mjs         bundles everything into dist/index.html
tests/                  smoke.py, playthrough.py (Playwright)
server/                 optional self-hosted PeerJS signalling server
```

## 3. Key design decisions

- **Shared context + events (`core/ctx.js`).** Systems talk through `G` and `G.events` instead of importing each other, which keeps gameplay, networking, presentation and persistence separate.
- **Deterministic world.** The town is generated from seed 1337, so every client builds the identical world locally and only moving things travel over the network.
- **Data-driven content.** Characters (`characters.js`), vehicles (`VTYPES`), missions, evidence and NPCs (`story.js`) are all plain data. The mission engine interprets 13 step types: `scene, goto, talk, collect, lab, board, choice, drive, chase, tail, observe, photo, sleep` and `team` (parallel role tasks).
- **Mission adaptation (Solo/Duo/Trio/Squad).** A step can carry a `role` (character id). If a human controls that character, only that player can complete it. If the AI controls it, the step becomes an AI task: the teammate travels there, works for a few seconds (scaled by AI difficulty), and completes it. This is how every mission works with 1 to 4 humans without separate versions.
- **One interaction framework.** Doors, vehicles, NPCs, evidence, lab stations, shops, collectibles and mission objects all register in `Interact`. It handles the nearest-target prompt, role permissions and remote requests (validated on the host).
- **Host-authoritative networking.**
  - The host simulates missions, AI, dialogue, time and weather, and broadcasts a snapshot about 12 times a second: actors, vehicles, named NPCs, mission view, interactables, clock, weather and story flags.
  - Clients send their own movement 15 times a second. The host rejects impossible jumps.
  - Interactions, dialogue advance, vehicle entry and UI results go to the host as requests.
  - Rewards are computed by the host and sent to each player.
  - Disconnected players are replaced by AI and get their character back when they reconnect with the same name.
- **Saves.** Saves are versioned with a backup copy, and campaign slots are separate: `private`, `public` and `joined`. Profile progression (XP, money, vehicles, outfits, collectibles) is per player and stored on that player's device.
- **Performance.** Buildings are merged into a few draw calls, trees and street lights are instanced, colliders use a spatial hash, traffic and pedestrians are simulated only near the player, shadows use a camera-following frustum, and quality presets and view-distance fog are adjustable. Presets are chosen automatically from the detected GPU and device.
