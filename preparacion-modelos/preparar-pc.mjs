import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress, getBounds, transformPrimitive, joinPrimitives } from '@gltf-transform/functions';
import sharp from 'sharp';
import { mat4, vec3 } from 'gl-matrix';
import fs from 'fs';

const [entrada, salida, salidaJson] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ sharp });
const doc = await io.read(entrada);
const root = doc.getRoot();

root.listAnimations().forEach(a => a.dispose());
for (const n of root.listNodes()) {
  const nombre = n.getName();
  if (/^imagePlane|^directionalLight/.test(nombre)) n.dispose();
}
const lights = doc.getRoot().listExtensionsUsed().find(e => e.extensionName === 'KHR_lights_punctual');
if (lights) lights.dispose();

const rootNode = root.listNodes().find(n => n.getName() === 'RootNode');
const piezas = rootNode.listChildren();
console.log('Piezas:', piezas.map(p => p.getName()).join(', '));

function clonarPrimitiva(prim) {
  const nueva = prim.clone();
  for (const sem of prim.listSemantics()) nueva.setAttribute(sem, prim.getAttribute(sem).clone());
  if (prim.getIndices()) nueva.setIndices(prim.getIndices().clone());
  if (!nueva.getIndices()) {
    const n = nueva.getAttribute('POSITION').getCount();
    const arr = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
    for (let i = 0; i < n; i++) arr[i] = i;
    nueva.setIndices(doc.createAccessor().setType('SCALAR').setArray(arr).setBuffer(root.listBuffers()[0]));
  }
  return nueva;
}

for (const pieza of piezas) {
  const inv = mat4.invert(mat4.create(), pieza.getWorldMatrix());
  const grupos = new Map();
  const nodosConMalla = [];
  pieza.traverse(n => { if (n.getMesh()) nodosConMalla.push(n); });
  for (const n of nodosConMalla) {
    const m = mat4.multiply(mat4.create(), inv, n.getWorldMatrix());
    for (const prim of n.getMesh().listPrimitives()) {
      if (prim.getMode() !== 4) continue;
      const p = clonarPrimitiva(prim);
      transformPrimitive(p, m);
      const firma = [
        p.getMaterial()?.getName() ?? 'sin-material',
        root.listMaterials().indexOf(p.getMaterial()),
        p.listSemantics().sort().map(s => s + ':' + p.getAttribute(s).getComponentType() + ':' + p.getAttribute(s).getNormalized()).join(','),
        p.getIndices().getComponentType(),
      ].join('|');
      if (!grupos.has(firma)) grupos.set(firma, []);
      grupos.get(firma).push(p);
    }
  }
  const malla = doc.createMesh(pieza.getName());
  for (const lista of grupos.values()) {
    const unida = lista.length === 1 ? lista[0] : joinPrimitives(lista);
    if (lista.length > 1) lista.forEach(p => p.dispose());
    malla.addPrimitive(unida);
  }
  for (const hijo of pieza.listChildren()) {
    hijo.traverse(h => h.getMesh() && h.setMesh(null));
    hijo.dispose();
  }
  pieza.setMesh(malla);
}

const DESPIECE = {
  GlassFront:   { escala: true, t: [0.0, 0.35] },
  GlassTop:     { escala: true, t: [0.0, 0.35] },
  GlassSide:    { escala: true, t: [0.0, 0.35] },
  RTX2080ti:    { d: [0, -1.2, 7.5], t: [0.15, 1.15] },
  WaterCooling: { d: [0, 0, 6.5],    t: [0.3, 1.3] },
  Corsair_Fan:  { d: [5.5, 0, 3.0],  t: [0.3, 1.3] },
  Corsair_Fan1: { d: [5.5, 0, 3.0],  t: [0.35, 1.35] },
  Corsair_Fan2: { d: [5.5, 0, 3.0],  t: [0.4, 1.4] },
  Radiator:     { d: [3.0, 0, 1.5],  t: [0.35, 1.35] },
  PSU:          { d: [-1.5, -2.5, 3.0], t: [0.4, 1.4] },
  RAM:          { d: [0, 0.8, 4.0],  t: [0.5, 1.4] },
  RAM1:         { d: [0, 0.8, 4.0],  t: [0.54, 1.44] },
  RAM2:         { d: [0, 0.8, 4.0],  t: [0.58, 1.48] },
  RAM3:         { d: [0, 0.8, 4.0],  t: [0.62, 1.52] },
  CPU:          { d: [0, 0.4, 3.2],  t: [0.55, 1.5] },
  M2:           { d: [-1.0, 0.6, 3.4], t: [0.6, 1.55] },
  SSD:          { d: [2.5, 0.5, 2.8], t: [0.6, 1.55] },
  Case:         { d: [0, 0, -5.0],   t: [0.2, 1.4] },
};
const PASOS = 12;
const suave = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const buffer = root.listBuffers()[0];
const anim = doc.createAnimation('Despiece');
const invRoot = mat4.invert(mat4.create(), rootNode.getWorldMatrix());
const desplazamientoLocal = {};

for (const pieza of piezas) {
  const cfg = DESPIECE[pieza.getName()];
  if (!cfg) continue;
  const tiempos = [];
  for (let i = 0; i <= PASOS; i++) tiempos.push(cfg.t[0] + (cfg.t[1] - cfg.t[0]) * (i / PASOS));
  if (cfg.t[0] > 0) tiempos.unshift(0);
  const prog = tiempos.map(t => suave(Math.min(1, Math.max(0, (t - cfg.t[0]) / (cfg.t[1] - cfg.t[0])))));
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(tiempos)).setBuffer(buffer);

  if (cfg.escala) {
    const s0 = pieza.getScale();
    const valores = [];
    prog.forEach(p => { const k = 1 - p * 0.9999; valores.push(s0[0] * k, s0[1] * k, s0[2] * k); });
    const out = doc.createAccessor().setType('VEC3').setArray(new Float32Array(valores)).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(out).setInterpolation('LINEAR');
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(pieza).setTargetPath('scale').setSampler(sampler));
  } else {
    const dLocal = vec3.transformMat4(vec3.create(), cfg.d, invRoot);
    const origenLocal = vec3.transformMat4(vec3.create(), [0, 0, 0], invRoot);
    vec3.subtract(dLocal, dLocal, origenLocal);
    desplazamientoLocal[pieza.getName()] = cfg.d;
    const t0 = pieza.getTranslation();
    const valores = [];
    prog.forEach(p => valores.push(t0[0] + dLocal[0] * p, t0[1] + dLocal[1] * p, t0[2] + dLocal[2] * p));
    const out = doc.createAccessor().setType('VEC3').setArray(new Float32Array(valores)).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(out).setInterpolation('LINEAR');
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(pieza).setTargetPath('translation').setSampler(sampler));
  }
}

await doc.transform(
  dedup(),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 90 }),
);
await io.write(salida, doc);

const doc2 = await io.read(salida);
const r2 = doc2.getRoot();
const mallas = r2.listMeshes();
const info = {};
const GRUPOS = {
  caja: ['Case'], placa: ['MotherBoard'], cpu: ['CPU'], refrigeracion: ['WaterCooling', 'Radiator'],
  ram: ['RAM', 'RAM1', 'RAM2', 'RAM3'], m2: ['M2'], ssd: ['SSD'], gpu: ['RTX2080ti'], psu: ['PSU'],
  ventiladores: ['Corsair_Fan', 'Corsair_Fan1', 'Corsair_Fan2'],
};
const OBJETIVO_HOTSPOT = {
  caja: 'Case', placa: 'MotherBoard', cpu: 'CPU', refrigeracion: 'WaterCooling', ram: 'RAM1',
  m2: 'M2', ssd: 'SSD', gpu: 'RTX2080ti', psu: 'PSU', ventiladores: 'Corsair_Fan1',
};
const PREFERIDO = { caja: [0.06, 0.93], placa: [0.25, 0.8], refrigeracion: [0.12, 0.62], psu: [0.5, 0.5], gpu: [0.5, 0.5] };

function centroCaja(b) { return b.min.map((v, k) => (v + b.max[k]) / 2); }
const fmt = v => v.map(x => x.toFixed(3) + 'm').join(' ');

for (const [id, nombres] of Object.entries(GRUPOS)) {
  const nodos = nombres.map(n => r2.listNodes().find(x => x.getName() === n));
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  nodos.forEach(n => { const b = getBounds(n); for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], b.min[k]); max[k] = Math.max(max[k], b.max[k]); } });
  const centro = centroCaja({ min, max });
  const desp = desplazamientoLocal[nombres[0]] ?? [0, 0, 0];
  const centroDesp = centro.map((v, k) => v + desp[k]);
  const tam = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);

  const nodo = r2.listNodes().find(x => x.getName() === OBJETIVO_HOTSPOT[id]);
  const b = getBounds(nodo);
  const pref = PREFERIDO[id] ?? [0.5, 0.5];
  const objetivo = [b.min[0] + (b.max[0] - b.min[0]) * pref[0], b.min[1] + (b.max[1] - b.min[1]) * pref[1], b.max[2]];
  const W = nodo.getWorldMatrix();
  const malla = nodo.getMesh();
  let mejor = null;
  malla.listPrimitives().forEach((prim, pi) => {
    const pos = prim.getAttribute('POSITION');
    const idx = prim.getIndices().getArray();
    const a = vec3.create(), bb = vec3.create(), c = vec3.create(), n = vec3.create(), e1 = vec3.create(), e2 = vec3.create();
    for (let i = 0; i < idx.length; i += 3) {
      vec3.transformMat4(a, pos.getElement(idx[i], []), W);
      vec3.transformMat4(bb, pos.getElement(idx[i + 1], []), W);
      vec3.transformMat4(c, pos.getElement(idx[i + 2], []), W);
      vec3.subtract(e1, bb, a); vec3.subtract(e2, c, a); vec3.cross(n, e1, e2);
      const area = vec3.length(n);
      if (area < 1e-6) continue;
      vec3.scale(n, n, 1 / area);
      if (n[2] < 0.7) continue;
      const cx = (a[0] + bb[0] + c[0]) / 3, cy = (a[1] + bb[1] + c[1]) / 3, cz = (a[2] + bb[2] + c[2]) / 3;
      const dist = Math.hypot(cx - objetivo[0], cy - objetivo[1], (cz - objetivo[2]) * 0.5);
      if (!mejor || dist < mejor.dist) mejor = { dist, texto: `${mallas.indexOf(malla)} ${pi} ${idx[i]} ${idx[i + 1]} ${idx[i + 2]} 0.333 0.333 0.334` };
    }
  });
  info[id] = { superficie: mejor?.texto, objetivo: fmt(centro), objetivoDespiece: fmt(centroDesp), tam: +tam.toFixed(2) };
}
const bEscena = getBounds(r2.listScenes()[0]);
info._escena = { min: bEscena.min, max: bEscena.max, centro: fmt(centroCaja(bEscena)) };
info._duracion = Math.max(...Object.values(DESPIECE).map(c => c.t[1]));
fs.writeFileSync(salidaJson, JSON.stringify(info, null, 2));
console.log(JSON.stringify(info, null, 2));
console.log('mallas', mallas.length, 'primitivas', mallas.reduce((s, m) => s + m.listPrimitives().length, 0));
