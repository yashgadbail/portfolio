// node wolf_thin.mjs <folder>: thins the parts of the wolf that blender/wolf.py laid down there. Only corners are left out, none is moved, so the weights of the bones stay right
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as M } from '../node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js';
const D = process.argv[2]; await M.ready;
for (const j of JSON.parse(readFileSync(D + '/jobs.json'))) {
  const f = (n, T) => { const b = readFileSync(`${D}/${j.part}.${n}`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  const [out, err] = M.simplifyWithAttributes(f('i', Uint32Array), f('p', Float32Array), 3, f('a', Float32Array), 5, [0.35, 0.35, 0.35, 0.6, 0.6], null, j.tris * 3, 1, []);
  writeFileSync(`${D}/${j.part}.${j.out}`, Buffer.from(out.buffer, out.byteOffset, out.byteLength)); console.log(j.part, j.out, out.length / 3, err.toFixed(4));
}
