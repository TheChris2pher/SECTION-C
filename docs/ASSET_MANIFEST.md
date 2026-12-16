# SECTION C — Asset Manifest

No external art, audio or model files are used. Everything visual and audible is generated in code at runtime.

| Asset | Source | License | Notes / replacement |
|---|---|---|---|
| Terrain, roads, buildings, interiors, temples, stupa, prayer flags, trees | Procedural (`src/world/world.js`) | Project-original | Can be replaced with glTF models through a `GLTFLoader` |
| Window, brick, asphalt, ground, paving and sign textures | Procedural canvas (`src/world/textures.js`) | Project-original | |
| Human characters and NPCs | Procedural jointed models (`src/actors/human.js`) | Project-original | **Temporary-quality.** Replace with rigged glTF characters and Mixamo-style animations for higher fidelity |
| Vehicles | Procedural (`src/vehicles/vehicles.js`) | Project-original | **Temporary-quality** models |
| Sky | three.js `Sky` example shader | MIT | |
| Music, ambience, SFX | Procedural Web Audio (`src/core/audio.js`) | Project-original | |
| Voices | Browser `speechSynthesis` (optional) | Uses the device's own voices | Replace with recorded voice actors |
| Story, characters, dialogue, missions | Written for this project (`src/game/story.js`) | Project-original | |
| three.js r170 | npm `three` | MIT | |
| PeerJS 1.5.4 | npm `peerjs` | MIT | |
| PeerJS server (optional) | npm `peer` | MIT | |
| esbuild (build only) | npm `esbuild` | MIT | |

No GTA, TV-series or other proprietary assets are used. Shop and place names are invented.

## Added in round 3
| Asset | Source | License | Notes |
|---|---|---|---|
| HDRI skies (city, sunset, sunrise, night) and detail normal maps | npm `@pmndrs/assets` (from Poly Haven / ambientCG) | CC0 | |
| Realistic male avatar (`assets/opt/man.glb`) | three.js repository example `readyplayer.me.glb` | © Ready Player Me — redistributed in the three.js examples; **check Ready Player Me's terms before any commercial release, or replace** | Re-shaped, re-coloured, hat removed, hair added in code |
| Walk / run / idle / sneak / agree animations (`anim_a.glb`, `anim_b.glb`) | three.js repository examples `Soldier.glb`, `Xbot.glb` (Mixamo animations) | Mixamo (Adobe) animations — free to use in projects; meshes removed, animation data only | Retargeted to the avatar at runtime |
| Optimisation | `@gltf-transform` (MIT), `sharp`, `meshoptimizer` (MIT) | build tools only | 512 px WebP textures |
