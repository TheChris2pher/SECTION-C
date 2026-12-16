// Shrinks the human models for weak devices: 512px WebP textures, pruned data,
// and animation-only files (meshes stripped) for the motion clips.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, resample, weld } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function model(name, out, size = 512) {
  const doc = await io.read(`assets/src/${name}.glb`);
  await doc.transform(weld(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 80 }), prune());
  await io.write(`assets/opt/${out}.glb`, doc); console.log(out, (fs.statSync(`assets/opt/${out}.glb`).size / 1024).toFixed(0) + ' KB');
}
async function animsOnly(name, out, keep) {
  const doc = await io.read(`assets/src/${name}.glb`); const root = doc.getRoot();
  for (const a of root.listAnimations()) if (!keep.includes(a.getName())) a.dispose();
  for (const n of root.listNodes()) if (n.getMesh()) { n.getMesh().dispose(); n.setMesh(null); n.setSkin(null); }
  for (const t of root.listTextures()) t.dispose(); for (const m of root.listMaterials()) m.dispose();
  await doc.transform(resample(), prune({ keepLeaves: true }));
  await io.write(`assets/opt/${out}.glb`, doc); console.log(out, (fs.statSync(`assets/opt/${out}.glb`).size / 1024).toFixed(0) + ' KB');
}
await model('readyplayer.me', 'man'); await model('Michelle', 'woman');
await animsOnly('Soldier', 'anim_a', ['Idle', 'Walk', 'Run']);
await animsOnly('Xbot', 'anim_b', ['idle', 'walk', 'run', 'sneak_pose', 'agree', 'headShake', 'sad_pose']);
await animsOnly('Michelle', 'anim_c', ['SambaDance']);
