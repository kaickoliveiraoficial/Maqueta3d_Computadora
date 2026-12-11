import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress, getBounds } from '@gltf-transform/functions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ sharp });
const piezas = {
  placa: 'motherboard_msi_z790_low_poly', gpu: 'geforce_rtx_4080_aero_low-poly', ram: 'kingston_fury_ddr5_low_poly',
  cpu: 'chip', psu: 'power_unit_phanteks_revolt_pro_low-poly', m2: 'ssd_samsung_980_pro_1tb',
};
for (const [id, carpeta] of Object.entries(piezas)) {
  const doc = await io.read(`originales/${carpeta}/scene.gltf`);
  doc.getRoot().listAnimations().forEach(a => a.dispose());
  await doc.transform(dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 90 }));
  await io.write(`../modelos/${id}.glb`, doc);
  const b = getBounds(doc.getRoot().listScenes()[0]);
  console.log(id, b.min.map(v=>v.toFixed(2)).join(','), '→', b.max.map(v=>v.toFixed(2)).join(','));
}
