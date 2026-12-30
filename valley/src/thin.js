// For slow graphics chips: the same models with a third of the triangles, worked out on the spot. Outlines and seams stay where they are.
import * as THREE from 'three';
export async function thin(...roots) {
  const { MeshoptSimplifier: S } = await import('three/addons/libs/meshopt_simplifier.module.js'); await S.ready; const done = new Set(); let before = 0, after = 0, t0 = performance.now();
  const list = []; for (const root of roots) root.traverse((m) => { const g = m.geometry; if (!m.isMesh || !g.index || !g.attributes.normal || !g.attributes.position || done.has(g) || g.isInstancedBufferGeometry || m.isInstancedMesh || g.index.count < 3000 * 3 || g.attributes.position.isInterleavedBufferAttribute) return; done.add(g); let q = m, name = ''; while (q) { name += ' ' + q.name; q = q.parent; } list.push([m, g, name]); });
  for (const [m, g, name] of list) {
    if (performance.now() - t0 > 30) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); }
    const tile = m.userData.tile, close = /hiker|astronaut|roadster/i.test(name) || m.userData.close, keep = tile ? 0.22 : close ? 0.5 : 0.3, P = g.attributes.position, pos = P.array instanceof Float32Array && P.itemSize === 3 ? P.array : Float32Array.from({ length: P.count * 3 }, (_, i) => P.getComponent(Math.floor(i / 3), i % 3)), N = g.attributes.normal, nrm = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { nrm[i * 3] = N.getX(i); nrm[i * 3 + 1] = N.getY(i); nrm[i * 3 + 2] = N.getZ(i); }
    const parts = g.groups.length ? g.groups : [{ start: 0, count: g.index.count }], out = []; let n = 0; for (const q of parts) { const src = Uint32Array.from(g.index.array.subarray(q.start, q.start + q.count)), want = Math.max(3, Math.floor(q.count * keep / 3) * 3), [ix] = S.simplifyWithAttributes(src, pos, 3, nrm, 3, tile ? [0.6, 0.6, 0.6] : [0.35, 0.35, 0.35], null, want, tile ? 0.004 : close ? 0.004 : 0.012, tile ? ['LockBorder'] : []); out.push(ix); before += q.count; after += ix.length; if (g.groups.length) { q.start = n; q.count = ix.length; } n += ix.length; }
    const all = new (P.count < 65536 ? Uint16Array : Uint32Array)(n); n = 0; for (const ix of out) { all.set(ix, n); n += ix.length; } const old = g.index; g.setIndex(new THREE.BufferAttribute(all, 1)); void old;
  }
  return [Math.round(before / 3000), Math.round(after / 3000), list.length];
}
