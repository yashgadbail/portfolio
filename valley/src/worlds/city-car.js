// The driver's place in the car. The model's front cushion is too high for a grown man under this canopy, so the seat sinks into its frame and leans back; the yoke becomes a part of its own, grows to the size of a real one and turns with his hands.
import * as THREE from 'three';

const HUB = new THREE.Vector3(0, 0.892, 1.421);
const v = new THREE.Vector3();

export function cockpit(model) {
  if (model.userData.yoke) return model.userData.yoke; let yoke = null; model.updateMatrixWorld(true); const back = model.matrixWorld.clone().invert(), found = [];
  model.traverse((m) => { if (m.isMesh && /s_car/.test(m.material.name)) found.push(m); });
  for (const m of found) {
    const g = m.geometry, p = g.attributes.position, to = back.clone().multiply(m.matrixWorld), from = to.clone().invert(), mark = new Uint8Array(p.count); if (!g.index) continue;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(to); const x = Math.abs(v.x);
      if (x < 0.0955 && v.y > 0.843 && v.y < 0.983 && v.z > 1.4085 && v.z < 1.4325) { mark[i] = 1; continue; }
      if (x > 0.2555 || v.z < 0.664 || v.z > 1.285 || v.y < 0.392) continue;
      v.y = v.y < 0.62 ? 0.39 + (v.y - 0.39) * 0.38 : 0.4774 + (v.y - 0.62) * 1.245; v.z -= Math.max(v.y - 0.50, 0) * 0.24; v.applyMatrix4(from); p.setXYZ(i, v.x, v.y, v.z);
    }
    p.needsUpdate = true; const A = [], B = [], ix = g.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); (mark[a] && mark[b] && mark[c] ? B : A).push(a, b, c); }
    if (!B.length || yoke) continue;
    const map = new Map(), idx = [], h = new THREE.BufferGeometry(); for (const i of B) { if (!map.has(i)) map.set(i, map.size); idx.push(map.get(i)); }
    for (const k in g.attributes) { const s = g.attributes[k], d = new Float32Array(map.size * s.itemSize); for (const [a, b] of map) for (let c = 0; c < s.itemSize; c++) d[b * s.itemSize + c] = s.getComponent(a, c); h.setAttribute(k, new THREE.BufferAttribute(d, s.itemSize)); }
    h.setIndex(idx); h.applyMatrix4(to); const q = h.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), k = Math.min(1, Math.max(0, (y - 0.885) / 0.02)), c = 0.068 + (0.965 - y) * 0.25, d = Math.abs(x) - c; if (d < -0.035) continue; q.setX(i, Math.sign(x) * (c + d * (1 + k * (d < 0 ? 0.9 : 0.1)))); } h.translate(-HUB.x, -HUB.y, -HUB.z); h.scale(1.35, 1.35, 1.75); g.setIndex(A); yoke = new THREE.Mesh(h, m.material); yoke.name = 'yoke'; yoke.position.copy(HUB);
  }
  // the glass roof gets a little more height over his head; its frame stays where it is
  model.traverse((m) => {
    if (!m.isMesh || !/glass/.test(m.material.name)) return; const p = m.geometry.attributes.position, to = back.clone().multiply(m.matrixWorld), from = to.clone().invert(), N = 24, edge = new Float32Array(N + 1), bin = (z) => Math.min(N, Math.max(0, (z + 0.31) / 2.24 * N));
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(to); const b = Math.round(bin(v.z)); edge[b] = Math.max(edge[b], Math.abs(v.x)); }
    for (let k = 0; k < 2; k++) for (let i = 0; i <= N; i++) if (!edge[i]) edge[i] = Math.max(edge[i - 1] ?? 0, edge[i + 1] ?? 0);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(to); const b = bin(v.z), j = Math.min(N - 1, b | 0), e = edge[j] + (edge[j + 1] - edge[j]) * (b - j) || 1, s = Math.sin(Math.PI * Math.min(1, Math.max(0, (v.z + 0.31) / 2.24))), k = Math.min(1, Math.abs(v.x) / e); v.y += 0.17 * s * s * (1 - k * k * k); v.applyMatrix4(from); p.setXYZ(i, v.x, v.y, v.z); }
    p.needsUpdate = true; m.geometry.computeVertexNormals();
  });
  if (yoke) model.add(yoke); return (model.userData.yoke = yoke);
}
