// Houses, shops, cars and lamps of the city: every kind is drawn once, with a list of places that is written anew for each picture.
import * as THREE from 'three';
import { fold, pad } from './city-mat.js';
import { bite } from '../breath.js';

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), K = new THREE.Vector3(), c = new THREE.Vector3(), ball = new THREE.Sphere();
async function weld(g, pause) {
  const n = g.attributes.position.count, A = Object.entries(g.attributes).filter(([, a]) => !a.isInstancedBufferAttribute), ix = g.index; if (!ix || n < 60 || A.some(([, a]) => a.isInterleavedBufferAttribute || a.array.BYTES_PER_ELEMENT * a.itemSize % 4 || a.array.byteOffset % 4)) return;
  const W = A.map(([, a]) => [new Uint32Array(a.array.buffer, a.array.byteOffset, n * a.itemSize * a.array.BYTES_PER_ELEMENT / 4), a.itemSize * a.array.BYTES_PER_ELEMENT / 4]), size = 2 ** Math.ceil(Math.log2(n * 2)), T = new Int32Array(size).fill(-1), to = new Uint32Array(n), first = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) { if (!(i & 2047)) await pause(); let h = 0; for (const [w, k] of W) for (let j = i * k, e = j + k; j < e; j++) h = Math.imul(h ^ w[j], 0x9E3779B1) ^ h >>> 15; h = (h ^ h >>> 13) & size - 1;
    for (;;) { const q = T[h]; if (q < 0) { T[h] = m; first[m] = i; to[i] = m++; break; } const o = first[q]; let same = true; for (const [w, k] of W) { for (let j = 0; same && j < k; j++) same = w[i * k + j] === w[o * k + j]; if (!same) break; } if (same) { to[i] = q; break; } h = h + 1 & size - 1; } }
  if (m > n * 0.95) return; for (const [k, a] of A) { await pause(); const s = a.itemSize, F = new a.array.constructor(m * s); for (let i = 0; i < m; i++) for (let j = 0, o = first[i] * s; j < s; j++) F[i * s + j] = a.array[o + j]; g.setAttribute(k, new THREE.BufferAttribute(F, s, a.normalized)); }
  const I = new (m < 65536 ? Uint16Array : Uint32Array)(ix.count); for (let i = 0; i < I.length; i++) I[i] = to[ix.getX(i)]; g.setIndex(new THREE.BufferAttribute(I, 1));
}
export class Flock {
  /** kinds come from loaded models: a node called name_0 is seen close by, name_1 far away */
  constructor(root, S) { this.bare = 0; this.root = root; this.kinds = {}; this.S = S; this.list = []; }
  async take(models) { const S = this.S;
    for (const M of models) { M.updateMatrixWorld(true); for (const node of [...M.children]) { const [, name, lod] = /^(.*)_(\d)$/.exec(node.name) ?? []; if (!name) continue; const k = (this.kinds[name] ??= { name, lods: [], items: [], r: 1, top: 1 }), parts = (k.lods[+lod] = []);
      const L = []; node.traverse((m) => { if (m.isMesh) L.push(m); }); for (const m of L) { await bite(); const g = m.geometry.clone().applyMatrix4(m.matrixWorld); if (!g.attributes.uv1) g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(0), 2)); g.computeBoundingSphere(); g.computeBoundingBox(); k.r = Math.max(k.r, g.boundingSphere.center.length() + g.boundingSphere.radius); k.top = Math.max(k.top, g.boundingBox.max.y); parts.push({ g, mat: S[m.material.name.replace(/\.\d+$/, '')] ?? S.paint, name: m.material.name.replace(/\.\d+$/, '') }); } } }
    return this;
  }
  /** darkness under a kind of car */
  ground(name, w, l) { const g = pad(w, l); g.computeBoundingBox(); for (const a of this.kinds[name].lods) a.push({ g, mat: this.S.under, name: 'under' }); }
  /** one thing. road: [side, metre, turn against the road]; tint: colour and a random number; more: four values the surfaces know */
  add(kind, x, z, rot, road, { y = 0, tint = [1, 1, 1, Math.random()], more = [0, 0, 0, 0], far = 1e9, k = 1, tilt = 0, deep = 0 } = {}) { const T = this.kinds[kind]; if (!T) throw new Error('no ' + kind); const o = { kind, x, y, z, rot, side: road[0], s: road[1], sn: Math.sin(road[2]), cs: Math.cos(road[2]), tint, more, far, k, tilt, r: T.r * k, on: true, deep }; o.m = new THREE.Matrix4(); this.set(o); T.items.push(o); this.list.push(o); return o; }
  set(o) { o.m.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, o.rot, o.tilt, 'YXZ')), K.setScalar(o.k)); }
  /** makes the meshes once all places are known. opts per kind: near (metres of the fine model), shadow, room (spare places) */
  async seal(opts) {
    for (const n in this.kinds) { await bite(); const T = this.kinds[n], N = T.items.length + (opts[n]?.room ?? 0); T.o = opts[n] ?? opts._; T.sets = []; if (!N) continue;
      T.lods.forEach((parts, l) => { const a = { m: new THREE.InstancedBufferAttribute(new Float32Array(N * 16), 16), road: new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), tint: new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), more: new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), n: 0, meshes: [] }; for (const q of ['m', 'road', 'tint', 'more']) a[q].setUsage(THREE.DynamicDrawUsage);
        for (const { g, mat, name } of parts) { const h = name === 'under' ? g.clone() : g; h.setAttribute('iRoad', a.road); h.setAttribute('iTint', a.tint); h.setAttribute('iMore', a.more); const m = new THREE.InstancedMesh(h, mat, N); m.instanceMatrix = a.m; m.frustumCulled = false; m.receiveShadow = name !== 'pane' && name !== 'under'; m.castShadow = !!T.o.shadow && l === 0 && name !== 'under' && name !== 'pane' && name !== 'glass'; m.customDepthMaterial = this.S.shade; m.name = n + l + name; if (name === 'pane') m.renderOrder = 3; if (name === 'under') m.renderOrder = 1; m.layers.enable(1); m.count = 0; m.visible = false; this.root.add(m); a.meshes.push(m); } T.sets[l] = a; }); }
  }
  /** The models come with three corners of their own for every triangle, although neighbours nearly always share theirs. Here each corner is kept once: the same picture to the last point, with a third of the work for the graphics chip and half the memory. rest(): a breath in between */
  async weld(rest) { const L = new Set(); for (const n in this.kinds) for (const parts of this.kinds[n].lods) for (const { g, name } of parts ?? []) if (name !== 'under') L.add(g); let t = performance.now(); const pause = async () => { if (performance.now() - t > 6) { await rest(); t = performance.now(); } }; for (const g of L) await weld(g, pause); }
  /** a house in a row behind can only be seen through the gap of a cross street; eye: { s, side, gaps, near, far } where the front houses begin and end */
  seen(o) {
    const e = this.eye, side = Math.abs(o.deep), k = Math.sign(o.deep) * e.side, m = o.s - 5000, w = o.r + 9; if (k > e.near - 1) return true;
    const a = (e.near - k) / (side + 6 - k), b = (e.far - k) / (side + 6 - k); for (const g of e.gaps) { const A = (g - 17 - e.s * (1 - a)) / a, B = (g + 17 - e.s * (1 - a)) / a, C = (g - 17 - e.s * (1 - b)) / b, D = (g + 17 - e.s * (1 - b)) / b; if (Math.max(A, C, m - w) < Math.min(B, D, m + w)) return true; } return false;
  }
  /** writes the places of everything that can be seen, also in the mirror of the street. eye.lim: the metres between which the bends of the street let him see it */
  fill(cam, fr, y0, lod, all, mirror) {
    const bare = this.bare ?? 0, cx = cam.position.x, cz = cam.position.z, cy = cam.position.y, lim = all ? null : this.eye?.lim; let shown = 0;
    for (const n in this.kinds) { const T = this.kinds[n]; if (!T.sets?.length) continue; for (const a of T.sets) if (a) a.n = 0; const near = (T.o.near ?? 40) * lod, mid = (T.o.mid ?? 90) * lod;
      for (const o of T.items) { if (!o.on || (o.deep && this.eye && !this.seen(o)) || (lim && !o.deep && o.s < 4000 && (o.s + o.r < lim[0] || o.s - o.r > lim[1]))) continue; c.set(o.x, y0 + o.y + Math.min(T.top * 0.5, o.r), o.z); fold(c); const d = Math.hypot(c.x - cx, c.y - cy, c.z - cz); if (bare > 0 && d + o.r < bare) continue; if (!all) { if (d - o.r > (mirror ? Math.min(o.far, T.o.mir ?? 1e9) : o.far)) continue; ball.center.copy(c); ball.radius = o.r; if (mirror) { ball.center.set(o.x, y0 - o.y - Math.min(T.top * 0.5, o.r), o.z); fold(ball.center); } if (!fr.intersectsSphere(ball)) continue; }
        const a = (d > mid && T.sets[2]) || (d > near && T.sets[1]) || T.sets[0] || T.sets[1], i = a.n++; o.m.toArray(a.m.array, i * 16); const R = a.road.array, t = a.tint.array, q = a.more.array, j = i * 4; R[j] = o.side; R[j + 1] = o.s; R[j + 2] = o.sn; R[j + 3] = o.cs; t[j] = o.tint[0]; t[j + 1] = o.tint[1]; t[j + 2] = o.tint[2]; t[j + 3] = o.tint[3]; q[j] = o.more[0]; q[j + 1] = o.more[1]; q[j + 2] = o.more[2]; q[j + 3] = o.more[3]; shown++; }
      for (const a of T.sets) if (a) { const v = a.n > 0; for (const m of a.meshes) { m.count = a.n; m.visible = v; } if (v) for (const q of ['m', 'road', 'tint', 'more']) { const b = a[q]; b.clearUpdateRanges(); b.addUpdateRange(0, a.n * b.itemSize); b.needsUpdate = true; } } }
    return shown;
  }
}
