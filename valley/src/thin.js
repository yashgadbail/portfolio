// For slow graphics chips: the same models with a third of the triangles, worked out on the spot. Outlines and seams stay where they are.
import * as THREE from 'three';
import { bite } from './breath.js';
/** the triangles are chosen in a worker, so a large mesh does not hold up the ride; without one it is done here */
let hand = null, turn = 0; const waits = new Map();
function ask(job) {
  if (hand === null) try { hand = new Worker(new URL('./thin.worker.js', import.meta.url), { type: 'module' }); hand.onmessage = ({ data: { id, out, fail } }) => { const w = waits.get(id); waits.delete(id); if (out) w?.yes(out); else w?.no(new Error(fail)); }; hand.onerror = () => { hand = false; for (const w of waits.values()) w.no(new Error('no worker')); waits.clear(); }; } catch { hand = false; }
  if (!hand) return Promise.reject(new Error('no worker')); return new Promise((yes, no) => { const id = turn++; waits.set(id, { yes, no }); hand.postMessage({ id, ...job }, [job.pos.buffer, job.nrm.buffer, ...job.list.map((o) => o.src.buffer)]); });
}
async function choose(make) { try { return await ask(make()); } catch { const { MeshoptSimplifier: S } = await import('three/addons/libs/meshopt_simplifier.module.js'); await S.ready; const { pos, nrm, list } = make(), out = []; for (const { src, want, w, e, flags } of list) { await bite(); out.push(S.simplifyWithAttributes(src, pos, 3, nrm, 3, w, null, want, e, flags)[0]); } return out; } }
export async function thin(...roots) {
  const done = new Set(); let before = 0, after = 0;
  const list = []; for (const root of roots) root.traverse((m) => { const g = m.geometry; if (!m.isMesh || !g.index || !g.attributes.normal || !g.attributes.position || done.has(g) || g.isInstancedBufferGeometry || m.isInstancedMesh || g.index.count < 3000 * 3 || g.attributes.position.isInterleavedBufferAttribute) return; done.add(g); let q = m, name = ''; while (q) { name += ' ' + q.name; q = q.parent; } list.push([m, g, name]); });
  for (const [m, g, name] of list) {
    await bite();
    const tile = m.userData.tile, close = /hiker|astronaut|roadster/i.test(name) || m.userData.close, keep = tile ? 0.22 : close ? 0.5 : 0.3, P = g.attributes.position, N = g.attributes.normal, floats = (A) => { if (A.array instanceof Float32Array && A.itemSize === 3) return A.array.slice(0, A.count * 3); const o = new Float32Array(A.count * 3); for (let i = 0; i < A.count; i++) { o[i * 3] = A.getX(i); o[i * 3 + 1] = A.getY(i); o[i * 3 + 2] = A.getZ(i); } return o; };
    const parts = g.groups.length ? g.groups : [{ start: 0, count: g.index.count }], out = await choose(() => ({ pos: floats(P), nrm: floats(N), list: parts.map((q) => ({ src: Uint32Array.from(g.index.array.subarray(q.start, q.start + q.count)), want: Math.max(3, Math.floor(q.count * keep / 3) * 3), w: tile ? [0.6, 0.6, 0.6] : [0.35, 0.35, 0.35], e: tile ? 0.004 : close ? 0.004 : 0.012, flags: tile ? ['LockBorder'] : [] })) })); let n = 0; parts.forEach((q, i) => { const ix = out[i]; before += q.count; after += ix.length; if (g.groups.length) { q.start = n; q.count = ix.length; } n += ix.length; });
    const all = new (P.count < 65536 ? Uint16Array : Uint32Array)(n); n = 0; for (const ix of out) { all.set(ix, n); n += ix.length; } const old = g.index; g.setIndex(new THREE.BufferAttribute(all, 1)); void old;
  }
  return [Math.round(before / 3000), Math.round(after / 3000), list.length];
}
