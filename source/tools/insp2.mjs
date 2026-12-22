import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const d = await io.read(process.argv[2]); const r = d.getRoot();
console.log('meshes', r.listMeshes().map(m => m.getName()).join(', '));
console.log('mats', r.listMaterials().map(m => m.getName() + ':' + m.getAlphaMode()).join(', '));
console.log('bones', r.listSkins()[0]?.listJoints().slice(0, 12).map(j => j.getName()).join(', '));
console.log('nodes0', r.listScenes()[0].listChildren().map(n => n.getName()).join(', '));
