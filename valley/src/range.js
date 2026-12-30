// Real mountains around a world. Their shape is measured (NASA and European elevation data), their light was worked out ahead of time for that world's sun.
import * as THREE from 'three';
import { paint, tex } from './look.js';
export async function loadRange(name, small) {
  const q = small ? '_s' : '', [bin, map] = await Promise.all([fetch(`tex/${name}${q}.bin`).then((r) => { if (!r.ok) throw new Error('no ' + name); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(`tex/${name}${q}.webp`)]);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 12; map.flipY = false; return { ...unfold(bin), map };
}
/** The file holds one yes or no for every triangle: cut in two, or good as it is. Playing the cuts again gives the mesh, then every corner gets its height. */
function unfold(bin) {
  const [cuts, n, G] = new Uint32Array(bin, 0, 4), B = new Uint8Array(bin, 16, Math.ceil(cuts / 8)), at = 16 + Math.ceil(B.length / 4) * 4, h = new Uint16Array(bin, at, n), v = new Uint16Array(bin, at + n * 2, n), N = G - 1, X = new Uint16Array(n), Y = new Uint16Array(n), I = []; X.set([0, N, N, 0]); Y.set([0, N, 0, N]);
  let T = [0, 1, 2, 1, 0, 3], bit = 0, id = 4;
  while (T.length) {
    const next = [], seen = new Map();
    for (let i = 0; i < T.length; i += 3) {
      const a = T[i], b = T[i + 1], c = T[i + 2]; if (Math.max(Math.abs(X[a] - X[b]), Math.abs(Y[a] - Y[b])) > 1) { const k = bit++; if (B[k >> 3] >> (k & 7) & 1) { const x = (X[a] + X[b]) >> 1, y = (Y[a] + Y[b]) >> 1, key = y * G + x; let m = seen.get(key); if (m === undefined) { m = id++; seen.set(key, m); X[m] = x; Y[m] = y; } next.push(c, a, m, b, c, m); continue; } }
      I.push(a, b, c);
    }
    T = next;
  }
  return { X, Y, N, I, h, v };
}
/** o: r0, r1 (as baked), x, z (the middle), green (grass grows here), shape(height, distance) */
export function buildRange(scene, R, o) {
  const mat = paint(new THREE.MeshBasicMaterial({ map: R.map }), { key: 'range', uniforms: { tRock: { value: tex('cliff') } }, vertexPars: 'varying vec3 vW; varying vec3 vN; varying vec2 vR;', transform: 'vW = position; vN = normal; vR = normalize(position.xz);',
    fragPars: `#define HAZE_K ${(o.haze ?? 1).toFixed(3)}\nvarying vec3 vW; varying vec3 vN; varying vec2 vR; uniform sampler2D tRock;`,
    // the photographed cliff gives the steep faces the cracks no satellite can see; grass and wood stay as they are
    color: `{ diffuseColor.rgb *= 1.6; float st = smoothstep(0.90, 0.66, normalize(vN).y)*${(o.rock ?? 1).toFixed(2)}${o.green ? '*smoothstep(0.36, 0.54, diffuseColor.b/max(diffuseColor.g, 1e-3))' : ''}; if (st > 0.01){ vec2 q = vec2(dot(vW.xz, vec2(-vR.y, vR.x)), vW.y); float a = texture2D(tRock, q*vec2(0.0100,0.0068)).g, b = texture2D(tRock, q.yx*vec2(0.0036,0.0029)+0.3).g; diffuseColor.rgb *= mix(1.0, (0.28+2.3*a)*(0.40+1.9*b), st*0.85); } }` }), group = new THREE.Group(), PARTS = 12, { X, Y, N, I, h } = R, n = X.length, P = [], Q = [];
  for (let i = 0; i < n; i++) { const x = (X[i] / N * 2 - 1) * o.r1, z = (Y[i] / N * 2 - 1) * o.r1, r = Math.hypot(x, z), y = h[i] / 65535 * 3000 - 400; P.push(x, o.shape ? o.shape(y, r) : y, z); Q.push(((Math.atan2(x, -z) / (Math.PI * 2)) + 1) % 1, R.v[i] / 65535); }
  const parts = Array.from({ length: PARTS }, () => []), twin = new Map(), far = (i) => Math.hypot(P[i * 3], P[i * 3 + 2]);
  for (let i = 0; i < I.length; i += 3) {
    let t = [I[i], I[i + 1], I[i + 2]]; const d = t.map(far); if (Math.max(...d) < o.r0 || Math.min(...d) > o.r1) continue; const u = t.map((k) => Q[k * 2]);
    if (Math.max(...u) - Math.min(...u) > 0.5) t = t.map((k, j) => { if (u[j] > 0.5) return k; let m = twin.get(k); if (m === undefined) { m = P.length / 3; twin.set(k, m); P.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); Q.push(Q[k * 2] + 1, Q[k * 2 + 1]); } return m; });     // where the panorama meets its own beginning
    parts[Math.floor(((Q[t[0] * 2] + Q[t[1] * 2] + Q[t[2] * 2]) / 3 % 1) * PARTS)].push(...t);
  }
  const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); all.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); all.setIndex(parts.flat()); all.computeVertexNormals();
  { const C = all.attributes.normal; for (const [a, b] of twin) { const x = C.getX(a) + C.getX(b), y = C.getY(a) + C.getY(b), z = C.getZ(a) + C.getZ(b), l = Math.hypot(x, y, z) || 1; for (const k of [a, b]) C.setXYZ(k, x / l, y / l, z / l); } }
  for (const L of parts) { if (!L.length) continue; const g = new THREE.BufferGeometry(); for (const k in all.attributes) g.setAttribute(k, all.attributes[k]); g.setIndex(L); const box = new THREE.Box3(), p = new THREE.Vector3(); for (const i of L) box.expandByPoint(p.fromArray(P, i * 3)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, mat); m.userData.tile = true; m.layers.enable(1); m.renderOrder = -5; group.add(m); }
  group.position.set(o.x ?? 0, 0, o.z ?? 0); scene.add(group); return group;
}
