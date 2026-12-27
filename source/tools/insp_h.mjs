import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of process.argv.slice(2)) {
  const d = await io.read(f); const r = d.getRoot();
  console.log('==', f, 'skins', r.listSkins().length, 'joints', r.listSkins()[0]?.listJoints().length);
  for (const n of r.listNodes()) { const m = n.getMesh(); if (!m) continue;
    for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'); const mn = a.getMin([]), mx = a.getMax([]);
      const mat = p.getMaterial(); console.log(n.getName().padEnd(28), 'verts', a.getCount(), 'y', mn[1].toFixed(2), mx[1].toFixed(2), 'blend', mat?.getAlphaMode(), mat?.getName(), mat?.getBaseColorTexture() ? 'tex' : ''); } }
}
