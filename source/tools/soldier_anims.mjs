// keep only the skeleton + animations (Idle/Walk/Run) of three.js Soldier.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read('/home/claude/dlm/Soldier.glb'); const root = doc.getRoot();
for (const n of root.listNodes()) { if (n.getMesh()) n.setMesh(null); n.setSkin(null); }
for (const m of root.listMeshes()) m.dispose(); for (const t of root.listTextures()) t.dispose(); for (const s of root.listSkins()) s.dispose();
for (const a of root.listAnimations()) { console.log(a.getName()); if (/TPose/i.test(a.getName())) a.dispose(); }
await doc.transform(prune({ keepLeaves: true }));
await io.write('assets/opt/soldier_anims.glb', doc); console.log(fs.statSync('assets/opt/soldier_anims.glb').size);
