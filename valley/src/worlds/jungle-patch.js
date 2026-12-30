// Plants by the thousand: one drawing call per kind, holding only those that can be seen right now.
import * as THREE from 'three';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), K = new THREE.Vector3(), q = new THREE.Vector3(), PV = new THREE.Matrix4(), F = new THREE.Frustum(); let turn = 0;
export class Patch {
  /** list: [x, y, z, size, turn, tiltX, tiltZ, tall]; near and far in metres from the eye; pad: how far a shadow may reach into the picture */
  constructor(w, parts, list, { name = '', near = 0, far = 100, cast = false, pad = 0 } = {}) {
    const n = (this.n = list.length); this.name = name; this.near = near; this.far = far; this.beat = turn++ % 3; this.meshes = []; this.count = -1; if (!n) return;
    this.S = new Float32Array(n * 16); this.C = new Float32Array(n * 4); let R = 0; const c = new THREE.Vector3(); for (const { geo } of parts) { if (!geo.boundingSphere) geo.computeBoundingSphere(); const b = geo.boundingSphere; if (b.radius > R) { R = b.radius + Math.hypot(b.center.x, b.center.z); c.copy(b.center); } }
    list.forEach((a, i) => { const t = a[7] ?? 1; M.compose(q.set(a[0], a[1], a[2]), Q.setFromEuler(E.set(a[5] ?? 0, a[4] ?? 0, a[6] ?? 0, 'YXZ')), K.set(a[3], a[3] * t, a[3])).toArray(this.S, i * 16); this.C.set([a[0], a[1] + c.y * a[3] * t, a[2], R * a[3] * Math.max(1, t) + pad], i * 4); });
    for (const { geo, mat } of parts) { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.name = name; m.count = 0; w.root.add(m); this.meshes.push(m); }
  }
  sift(cam, y, lod, all, tick) {
    if (!this.n) return; if (all) { for (const m of this.meshes) { m.instanceMatrix.array.set(this.S.subarray(0, Math.min(this.n, 24) * 16)); m.instanceMatrix.needsUpdate = true; m.count = Math.min(this.n, 24); m.visible = true; } this.count = -1; return; }
    if (this.count >= 0 && tick % 3 !== this.beat && !jump) return;
    const { S, C, n, meshes } = this, A = meshes[0].instanceMatrix.array, cx = cam.position.x, cy = cam.position.y - y, cz = cam.position.z, f1 = this.far * lod + 1.5, n0 = Math.max(0, this.near * lod * 0.84 - 1.5), f2 = f1 * f1, n2 = n0 * n0; let k = 0;
    each: for (let i = 0; i < n; i++) { const j = i * 4, o = i * 16, dx = S[o + 12] - cx, dy = S[o + 13] - cy, dz = S[o + 14] - cz, d = dx * dx + dy * dy + dz * dz; if (d > f2 || d < n2) continue; const x = C[j], yy = C[j + 1] + y, z = C[j + 2], r = -C[j + 3] - 1.2; for (let p = 0; p < 5; p++) { const P = planes[p]; if (P.normal.x * x + P.normal.y * yy + P.normal.z * z + P.constant < r) continue each; } const t = k * 16; for (let e = 0; e < 16; e++) A[t + e] = S[o + e]; k++; }
    this.count = k; for (const m of meshes) { if (m !== meshes[0]) m.instanceMatrix.array.set(A.subarray(0, k * 16)); m.count = k; m.visible = k > 0; if (k) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, k * 16); m.instanceMatrix.needsUpdate = true; } }
  }
}
const planes = F.planes, was = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(), old = new THREE.Vector3(); let jump = true, tick = 0;
export function siftAll(list, cam, y, lod, all) { cam.updateMatrixWorld(); F.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth); cam.getWorldDirection(dir); jump = was.distanceToSquared(cam.position) > 2.2 || dir.dot(old) < 0.9995; was.copy(cam.position); old.copy(dir); tick++; for (const p of list) p.sift(cam, y, lod, all, tick); }
