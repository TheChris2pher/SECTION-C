import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp'; import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read('/home/claude/dlm/Soldier.glb');
for (const a of doc.getRoot().listAnimations()) a.dispose();
await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 72 }));
await io.write('assets/humans_opt/soldier.glb', doc); console.log(fs.statSync('assets/humans_opt/soldier.glb').size);
