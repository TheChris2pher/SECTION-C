import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, quantize } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync('assets/humans_opt', { recursive: true });
for (const f of fs.readdirSync('assets/humans')) {
  if (!f.endsWith('.glb') || f === 'test.glb') continue;
  const doc = await io.read('assets/humans/' + f);
  // drop facial blendshapes (not used in game) – they are most of the size
  for (const m of doc.getRoot().listMeshes()) { for (const p of m.listPrimitives()) for (const t of p.listTargets()) { p.removeTarget(t); t.dispose(); } m.setWeights([]); }
  const main = ['krish', 'aalok', 'kushal', 'niraj'].includes(f.replace('.glb', ''));
  await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: main ? [1024, 1024] : [512, 512], quality: 72 }));
  await io.write('assets/humans_opt/' + f, doc);
  console.log(f, (fs.statSync('assets/humans/' + f).size / 1e6).toFixed(2), '->', (fs.statSync('assets/humans_opt/' + f).size / 1e6).toFixed(2), 'MB');
}
