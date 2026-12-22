import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
for (const f of process.argv.slice(2)) {
  const d = await io.read(f); const r = d.getRoot();
  const names = r.listNodes().map(n => n.getName() + (n.getMesh() ? '*' : '')).join(', ');
  const mats = r.listMaterials().map(m => m.getName() + (m.getBaseColorTexture() ? '[tex]' : '')).join(', ');
  // bbox of first mesh positions
  let mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
  for (const m of r.listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'); const b0=a.getMin([]), b1=a.getMax([]); for (let i=0;i<3;i++){mn[i]=Math.min(mn[i],b0[i]);mx[i]=Math.max(mx[i],b1[i]);} }
  console.log(f.split('/').pop(), '| nodes:', names.slice(0,300), '| mats:', mats, '| bbox', mn.map(v=>v.toFixed(2)), mx.map(v=>v.toFixed(2)));
}
