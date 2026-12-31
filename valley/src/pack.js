// Meshes take half the room on the graphics card: directions, colours and texture places are stored as small whole numbers.
import * as THREE from 'three';
import { bite } from './breath.js';
export async function pack(...roots) {
  const done = new Map(), seen = new Set(); let before = 0, after = 0;
  const small = (a, how) => { let o = done.get(a); if (o) return o; const n = a.count, s = a.itemSize; if (how === 'dir') { const A = new Int16Array(n * 4); for (let i = 0; i < n; i++) { A[i * 4] = Math.round(a.getX(i) * 32767); A[i * 4 + 1] = Math.round(a.getY(i) * 32767); A[i * 4 + 2] = Math.round(a.getZ(i) * 32767); A[i * 4 + 3] = s > 3 ? Math.round(a.getW(i) * 32767) : 0; } o = new THREE.BufferAttribute(A, 4, true); } else { const A = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { A[i * 4] = Math.round(Math.min(1, a.getX(i)) * 255); A[i * 4 + 1] = Math.round(Math.min(1, a.getY(i)) * 255); A[i * 4 + 2] = Math.round(Math.min(1, a.getZ(i)) * 255); A[i * 4 + 3] = s > 3 ? Math.round(Math.min(1, a.getW(i)) * 255) : 255; } o = new THREE.BufferAttribute(A, 4, true); } done.set(a, o); before += a.array.byteLength; after += o.array.byteLength; return o; };
  const uv = (a) => { let o = done.get(a); if (o) return o; const A = new Uint16Array(a.count * 2); for (let i = 0; i < a.count; i++) { A[i * 2] = Math.round(a.getX(i) * 65535); A[i * 2 + 1] = Math.round(a.getY(i) * 65535); } o = new THREE.BufferAttribute(A, 2, true); done.set(a, o); before += a.array.byteLength; after += o.array.byteLength; return o; };
  const list = []; for (const root of roots) root.traverse((m) => { const g = m.geometry; if (!g?.attributes || seen.has(g)) return; seen.add(g); list.push(g); });
  for (const g of list) { await bite(); const A = g.attributes, wide = (a) => a && !a.isInterleavedBufferAttribute && !a.isInstancedBufferAttribute && a.usage === THREE.StaticDrawUsage && (a.array instanceof Float32Array);
    if (wide(A.normal)) g.setAttribute('normal', small(A.normal, 'dir')); await bite(); if (wide(A.tangent)) g.setAttribute('tangent', small(A.tangent, 'dir'));
    if (A.color && !A.color.isInstancedBufferAttribute && !(A.color.array instanceof Uint8Array)) g.setAttribute('color', small(A.color, 'tone'));
    if (wide(A.uv) && A.uv.itemSize === 2) { let lo = 0, hi = 0; for (const v of A.uv.array) { if (v < lo) lo = v; if (v > hi) hi = v; } if (lo >= 0 && hi <= 1) g.setAttribute('uv', uv(A.uv)); }      // only pictures that do not repeat
    const ix = g.index, n = A.position?.count ?? 0; if (ix && ix.array instanceof Uint32Array && n < 65536) { let o = done.get(ix); if (!o) { o = new THREE.BufferAttribute(new Uint16Array(ix.array), 1); done.set(ix, o); before += ix.array.byteLength; after += o.array.byteLength; } g.setIndex(o); } }
  return [Math.round(before / 1e6), Math.round(after / 1e6)];
}
