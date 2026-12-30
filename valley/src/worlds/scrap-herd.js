// Many heavy things of the same kind: each one is drawn as finely as its own distance asks for, only when it is in the picture, and its shadow always comes from the light version.
import * as THREE from 'three';
const M = new THREE.Matrix4(), q = new THREE.Vector3(), k = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), F = new THREE.Frustum(), S = new THREE.Sphere();
/** the same parts with far fewer triangles, for a long way off; the corner points are shared, only the list of triangles is new */
export async function lighter(parts, want, slack = 0.06) {
  const { MeshoptSimplifier: Z } = await import('three/addons/libs/meshopt_simplifier.module.js'); await Z.ready; const all = parts.reduce((a, p) => a + p.geo.index.count, 0) / 3;
  return parts.map((p) => { const g = p.geo, n = g.index.count, to = Math.max(12, Math.floor(n * Math.min(1, want / all) / 3) * 3), src = Uint32Array.from(g.index.array), pos = g.attributes.position.array; let [ix] = Z.simplify(src, pos, 3, to, slack); if (ix.length > to * 1.6) [ix] = Z.simplifySloppy(src, pos, 3, null, to, slack * 2.5); if (!ix.length) ix = src; const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(new THREE.BufferAttribute(g.attributes.position.count < 65536 ? Uint16Array.from(ix) : ix, 1)); h.boundingBox = g.boundingBox; h.boundingSphere = g.boundingSphere; return { ...p, geo: h }; }).filter((p) => all < 40 || p.geo.index.count > 0);
}
export class Herd {
  /** lods: [{ parts, to }] from fine to light, `to` metres each; list: [x,y,z,size,turn,tiltX,tiltZ,stretch]; shade: how far away things still throw a shadow */
  constructor(w, name, lods, list, { shade = 62 } = {}) {
    const n = (this.n = list.length); this.shade = shade; this.A = new Float32Array(n * 16); this.C = new Float32Array(n * 4); const b = new THREE.Box3(); for (const p of lods[0].parts) b.union(p.geo.boundingBox); const c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    list.forEach((a, i) => { M.compose(q.set(a[0], a[1], a[2]), Q.setFromEuler(E.set(a[5] ?? 0, a[4] ?? 0, a[6] ?? 0, 'YXZ')), k.set(a[3], a[3] * (a[7] ?? 1), a[3])); M.toArray(this.A, i * 16); q.copy(c).applyMatrix4(M).toArray(this.C, i * 4); this.C[i * 4 + 3] = r * a[3] * Math.max(1, a[7] ?? 1); });
    const attr = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); a.setUsage(THREE.DynamicDrawUsage); return a; }, mesh = (geo, mat, a) => { const m = new THREE.InstancedMesh(geo, mat, 1); m.instanceMatrix = a; m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.name = name; w.root.add(m); return m; };
    this.L = lods.map(({ parts, to }) => { const a = attr(); return { a, to, n: 0, m: parts.map((p) => mesh(p.geo, p.mat, a)) }; });
    // the shadows: meshes that are there only while the shadow picture is drawn. Near ones from the light version, the others from the lightest
    const cut = Math.min(11, shade), last = lods.length - 1; this.D = [[Math.min(1, last), cut], [last, shade]].map(([k, to]) => { const a = attr(), D = { a, to, n: 0 }; D.m = lods[k].parts.filter((p) => !p.mat.transparent && (p.geo.index?.count ?? 0) > 200).map((p) => { const m = mesh(p.geo, p.mat, a); m.castShadow = true; m.onBeforeShadow = () => { m.count = D.n; }; m.onAfterShadow = () => { m.count = 0; }; return m; }); return D; });
  }
  sift(cam, y, lod = 1, all = false) {
    F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const L = this.L, D = this.D, P = cam.position, C = this.C; for (const l of L) l.n = 0; for (const l of D) l.n = 0;
    const put = (l, i) => { const s = i * 16, t = l.n++ * 16, A = l.a.array, B = this.A; for (let j = 0; j < 16; j++) A[t + j] = B[s + j]; };
    for (let i = 0; i < this.n; i++) { const o = i * 4, x = C[o], h = C[o + 1] + y, z = C[o + 2], r = C[o + 3], d = Math.max(0, Math.hypot(x - P.x, h - P.y, z - P.z) - r * 0.5); for (const l of D) if (d < l.to * lod) { put(l, i); break; } S.center.set(x, h, z); S.radius = r + 1; if (!all && !F.intersectsSphere(S)) continue; for (const l of L) if (d < l.to * lod || (all && l === L[L.length - 1])) { put(l, i); break; } }
    for (const l of L.concat(D)) { l.a.clearUpdateRanges(); if (l.n) { l.a.addUpdateRange(0, l.n * 16); l.a.needsUpdate = true; } if (!D.includes(l)) for (const m of l.m) { m.count = l.n; m.visible = l.n > 0; } else for (const m of l.m) m.visible = l.n > 0; }
  }
}
