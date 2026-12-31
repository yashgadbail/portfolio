// Real mountains around a world. Their shape is measured (NASA and European elevation data), their light was worked out ahead of time for that world's sun.
import * as THREE from 'three';
import { paint, tex, SUN } from './look.js';
import { fbm, ridged, rng, smooth } from './noise.js';
import { bite } from './breath.js';
export async function loadRange(name, small) {
  const q = small ? '_s' : '', [bin, map] = await Promise.all([fetch(`tex/${name}${q}.bin`).then((r) => { if (!r.ok) throw new Error('no ' + name); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(`tex/${name}${q}.webp`)]);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 12; map.flipY = false; return { ...(await unfold(bin)), map };
}
/** The file holds one yes or no for every triangle: cut in two, or good as it is. Playing the cuts again gives the mesh, then every corner gets its height. */
async function unfold(bin) {
  const [cuts, n, G] = new Uint32Array(bin, 0, 4), B = new Uint8Array(bin, 16, Math.ceil(cuts / 8)), at = 16 + Math.ceil(B.length / 4) * 4, h = new Uint16Array(bin, at, n), v = new Uint16Array(bin, at + n * 2, n), N = G - 1, X = new Uint16Array(n), Y = new Uint16Array(n), I = []; X.set([0, N, N, 0]); Y.set([0, N, 0, N]);
  let T = [0, 1, 2, 1, 0, 3], bit = 0, id = 4;
  while (T.length) {
    const next = [], seen = new Map();
    for (let i = 0; i < T.length; i += 3) {
      if (i % 6144 === 0) await bite();
      const a = T[i], b = T[i + 1], c = T[i + 2]; if (Math.max(Math.abs(X[a] - X[b]), Math.abs(Y[a] - Y[b])) > 1) { const k = bit++; if (B[k >> 3] >> (k & 7) & 1) { const x = (X[a] + X[b]) >> 1, y = (Y[a] + Y[b]) >> 1, key = y * G + x; let m = seen.get(key); if (m === undefined) { m = id++; seen.set(key, m); X[m] = x; Y[m] = y; } next.push(c, a, m, b, c, m); continue; } }
      I.push(a, b, c);
    }
    T = next;
  }
  return { X, Y, N, I, h, v };
}
const FINE = { value: 1 };
/** what the green range has on top: lit cracks in the rock, snow that lies between the ribs and not over them, meadows that are not one colour, a dark floor under the forest */
const GREEN = /* glsl */`
  vec3 N0 = normalize(vN), S0 = vec3(SUNV); vec2 tg = vec2(-vR.y, vR.x), w1 = vec2(dot(vW.xz, tg), vW.y); float lum = dot(diffuseColor.rgb, vec3(0.30,0.59,0.11));
  float s1 = texture2D(tRock, vW.xz*0.0062).g, s3 = 0.33; if (uFine > 0.5) s3 = texture2D(tRock, vW.zx*0.0017+0.2).g;
  float snow = smoothstep(0.62, 0.86, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))/max(lum, 1e-3))*smoothstep(0.34, 0.60, lum)*smoothstep(330.0, 430.0, vW.y), isRock = st*(1.0 - snow);
  if (uFine > 0.5 && isRock + snow > 0.02){ vec3 n1 = texture2D(tRockN, w1*vec2(0.0190,0.0140)).xyz*2.0-1.0, n2 = texture2D(tRockN, w1.yx*vec2(0.0062,0.0050)+0.37).xyz*2.0-1.0; vec2 nn = n1.xy + n2.xy*1.2;
  float relief = clamp(1.0 + 1.25*dot(nn, vec2(dot(S0.xz, tg), S0.y)), 0.30, 1.9);
  float wide = texture2D(tRock, w1*vec2(0.0042,0.0013)+0.15).g;
  diffuseColor.rgb *= mix(1.0, relief*(0.30 + 1.95*wide)*(1.0 + 0.55*smoothstep(0.22, 0.05, lum)), isRock*0.9); diffuseColor.rgb *= mix(1.0, (0.82 + 0.5*s1)*mix(1.0, relief, 0.25), snow*0.8); }
  float grass = (1.0 - smoothstep(0.0, 0.25, st))*(1.0 - snow); vec3 tone = mix(vec3(0.70,0.80,0.66), vec3(1.34,1.16,0.86), smoothstep(0.16, 0.52, s3)); 
  diffuseColor.rgb *= mix(vec3(1.0), tone*(0.60 + 1.15*s1), grass*0.85); if (uFine > 0.5){ float sh = texture2D(tRock, vW.xz*0.0131+0.6).g, sm = texture2D(tRock, vW.zx*0.031).g; diffuseColor.rgb *= mix(1.0, mix(0.42, 1.28, smoothstep(0.20, 0.36, sh*0.65+sm*0.35)), grass*0.75); }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20,0.27,0.13)*lum*(0.7+0.9*s1), grass*smoothstep(0.25, 0.85, vWood)*0.80);`.replace('SUNV', SUN.clone().normalize().toArray().map((v) => v.toFixed(4)).join(','));
/** how thick the spruces stand here, 0 to 1: in stands with clearings between them, thinner towards the tree line */
const stand = (x, z, y) => { const c = fbm(x / 210 + 3.1, z / 210 - 1.7, 4), top = 470 + 150 * fbm(x / 330, z / 330, 2); return Math.max(smooth(-0.40, -0.06, c + 0.10 * (1 - y / 300)), 0.16) * (1 - smooth(top - 190, top, y)) * smooth(4, 26, y); };
/** a spruce as it looks from half a kilometre: five hanging skirts, ragged at the rim */
function spruce() {
  const P = [], N = [], C = [], S = 7, T = [[0.10, 0.44, 0.215], [0.27, 0.60, 0.185], [0.44, 0.75, 0.145], [0.60, 0.89, 0.100], [0.76, 1.00, 0.056]];
  T.forEach(([lo, hi, r], t) => { for (let i = 0; i < S; i++) { const w = 6.2832 / S, a = i * w + t * 0.7, b = a + w, k = 0.80 + 0.34 * ((i * 5 + t * 3) % 4) / 3, l = 0.80 + 0.34 * (((i + 1) % S * 5 + t * 3) % 4) / 3, v = (q, m) => [Math.cos(q) * r * m, lo + (m - 0.97) * -0.10, Math.sin(q) * r * m], n = (q) => { const y = r / (hi - lo) + 0.35, d = Math.hypot(1, y); return [Math.cos(q) / d, y / d, Math.sin(q) / d]; }; P.push(0, hi, 0, ...v(b, l), ...v(a, k)); N.push(...n((a + b) / 2), ...n(b), ...n(a)); C.push(0.34, 1, 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aTip', new THREE.Float32BufferAttribute(C, 1)); return g;
}
/** the forest on the slopes. It stands on the triangles themselves and takes its light from the picture of the mountain under each tree */
async function forest(group, geo, R, o, parts) {
  const P = geo.attributes.position.array, Q = geo.attributes.uv.array, r = rng(41), base = spruce(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), trees = [];
  const mat = paint(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), { key: 'spruce', uniforms: { tLand: { value: R.map } }, vertexPars: 'attribute float aTip; attribute vec3 aAt; varying float vTip; varying vec3 vNo; varying vec3 vLit; uniform sampler2D tLand;',
    transform: 'vTip = aTip; vNo = normalize(mat3(instanceMatrix)*normal); vLit = textureLod(tLand, aAt.xy, 2.0).rgb*1.6; vLit = vec3(clamp(dot(vLit, vec3(0.30,0.59,0.11))/0.155, 0.22, 1.9), aAt.z, 0.0);',
    fragPars: `#define HAZE_K ${(o.haze ?? 1).toFixed(3)}\nvarying float vTip; varying vec3 vNo; varying vec3 vLit;`,
    color: `{ vec3 S = vec3(${SUN.clone().normalize().toArray().map((v) => v.toFixed(4)).join(',')}); float d = dot(normalize(vNo), S); vec3 c = mix(vec3(0.020,0.043,0.020), vec3(0.052,0.070,0.022), vLit.y); diffuseColor.rgb = c*(0.35+0.95*vTip)*(vec3(0.42,0.50,0.62)*0.75 + vec3(1.55,1.22,0.82)*smoothstep(-0.25,0.95,d)*min(vLit.x,1.4))*1.35; }` });
  let all = 0;
  for (const L of parts) {
    const T = [], W = []; let sum = 0;
    for (let i = 0; i < L.length; i += 3) { if (i % 6144 === 0) await bite(); a.fromArray(P, L[i] * 3); b.fromArray(P, L[i + 1] * 3); c.fromArray(P, L[i + 2] * 3); const d = Math.hypot(a.x + b.x + c.x, a.z + b.z + c.z) / 3; if (d < 640 || d > 2500) continue; n.crossVectors(at.copy(b).sub(a), sc.copy(c).sub(a)); const A = n.length() / 2; if (Math.abs(n.y) / (2 * A + 1e-6) < 0.57) continue; sum += A * Math.min(1, (1150 / d) ** 2); T.push(L[i], L[i + 1], L[i + 2]); W.push(sum); }
    const M = [], U3 = [], tries = Math.min(11000, Math.round(sum / 62));
    for (let k = 0; k < tries; k++) {
      if (!(k & 255)) await bite();
      const x = r() * sum; let lo = 0, hi = W.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (W[mid] < x) lo = mid + 1; else hi = mid; }
      let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const I = [T[lo * 3], T[lo * 3 + 1], T[lo * 3 + 2]], w = 1 - u - v, mix = (F, s, j) => F[I[0] * s + j] * w + F[I[1] * s + j] * u + F[I[2] * s + j] * v; at.set(mix(P, 3, 0), mix(P, 3, 1), mix(P, 3, 2)); if (r() > stand(at.x, at.z, at.y) ** 1.5 + 0.012) continue;
      const h = (10 + 9 * r() ** 1.4) * (1 - 0.42 * smooth(280, 560, at.y)), f = 0.85 + 0.4 * r(); at.y -= h * 0.06; M.push(m4.compose(at, q.setFromAxisAngle(Y, r() * 6.2832), sc.set(h * f, h, h * f)).toArray()); U3.push(mix(Q, 2, 0), mix(Q, 2, 1), r());
    }
    if (!M.length) continue; const g = base.clone(); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(U3), 3)); const mesh = new THREE.InstancedMesh(g, mat, M.length); M.forEach((e, i) => mesh.instanceMatrix.array.set(e, i * 16)); mesh.computeBoundingSphere(); mesh.renderOrder = 3; mesh.userData.full = M.length; group.add(mesh); trees.push(mesh); all += M.length;
  }
  group.userData.trees = all; group.thin = (k) => { FINE.value = +(k > 0.5); for (const t of trees) t.count = Math.round(t.userData.full * k); };
}
/** o: r0, r1 (as baked), x, z (the middle), green (grass grows here), shape(height, distance) */
export async function buildRange(scene, R, o) {
  const mat = paint(new THREE.MeshBasicMaterial({ map: R.map }), { key: 'range', uniforms: { tRock: { value: tex('cliff') }, tRockN: { value: tex('cliff_n') }, uFine: FINE }, vertexPars: `${o.green ? 'attribute float aWood; varying float vWood; ' : ''}varying vec3 vW; varying vec3 vN; varying vec2 vR;`, transform: `vW = position; vN = normal; vR = normalize(position.xz);${o.green ? ' vWood = aWood;' : ''}`,
    fragPars: `#define HAZE_K ${(o.haze ?? 1).toFixed(3)}\nvarying vec3 vW; varying vec3 vN; varying vec2 vR; uniform sampler2D tRock; uniform sampler2D tRockN; uniform float uFine;${o.green ? ' varying float vWood;' : ''}`,
    // the photographed cliff gives the steep faces the cracks no satellite can see; grass and wood stay as they are
    color: `{ diffuseColor.rgb *= 1.6; float st = smoothstep(0.90, 0.66, normalize(vN).y)*${(o.rock ?? 1).toFixed(2)}${o.green ? '*smoothstep(0.36, 0.54, diffuseColor.b/max(diffuseColor.g, 1e-3))' : ''}; if (st > 0.01){ vec2 q = vec2(dot(vW.xz, vec2(-vR.y, vR.x)), vW.y); float a = texture2D(tRock, q*vec2(0.0100,0.0068)).g, b = texture2D(tRock, q.yx*vec2(0.0036,0.0029)+0.3).g; diffuseColor.rgb *= mix(1.0, (0.28+2.3*a)*(0.40+1.9*b), st*0.85); }${o.green ? GREEN : ''} }` }), group = new THREE.Group(), PARTS = 12, { X, Y, N, I, h } = R, n = X.length, P = [], Q = [], wood = [];
  for (let i = 0; i < n; i++) { if (!(i & 511)) await bite(); const x = (X[i] / N * 2 - 1) * o.r1, z = (Y[i] / N * 2 - 1) * o.r1, r = Math.hypot(x, z), y = h[i] / 65535 * 3000 - 400; let X1 = x, Z1 = z, y1 = o.shape ? o.shape(y, r) : y; if (o.green) { wood.push(r < 3200 ? stand(x, z, y1) : 0); const k = smooth(190, 400, y1) * smooth(740, 960, r); if (k > 0) { const e = ridged(x / 190, z / 190, 5); y1 += (e - 0.52) * 62 * k; X1 += fbm(x / 70, z / 70 + 9, 3) * 17 * k; Z1 += fbm(x / 70 + 5, z / 70, 3) * 17 * k; } } P.push(X1, y1, Z1); Q.push(((Math.atan2(x, -z) / (Math.PI * 2)) + 1) % 1, R.v[i] / 65535); }
  const parts = Array.from({ length: PARTS }, () => []), twin = new Map(), far = (i) => Math.hypot(P[i * 3], P[i * 3 + 2]);
  for (let i = 0; i < I.length; i += 3) {
    if (i % 6144 === 0) await bite();
    let t = [I[i], I[i + 1], I[i + 2]]; const d = t.map(far); if (Math.max(...d) < o.r0 || Math.min(...d) > o.r1) continue; const u = t.map((k) => Q[k * 2]);
    if (Math.max(...u) - Math.min(...u) > 0.5) t = t.map((k, j) => { if (u[j] > 0.5) return k; let m = twin.get(k); if (m === undefined) { m = P.length / 3; twin.set(k, m); P.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); if (o.green) wood.push(wood[k]); Q.push(Q[k * 2] + 1, Q[k * 2 + 1]); } return m; });     // where the panorama meets its own beginning
    parts[Math.floor(((Q[t[0] * 2] + Q[t[1] * 2] + Q[t[2] * 2]) / 3 % 1) * PARTS)].push(...t);
  }
  const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); all.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); if (o.green) all.setAttribute('aWood', new THREE.Float32BufferAttribute(wood, 1)); all.setIndex(parts.flat()); await bite(); all.computeVertexNormals(); await bite();
  { const C = all.attributes.normal; for (const [a, b] of twin) { const x = C.getX(a) + C.getX(b), y = C.getY(a) + C.getY(b), z = C.getZ(a) + C.getZ(b), l = Math.hypot(x, y, z) || 1; for (const k of [a, b]) C.setXYZ(k, x / l, y / l, z / l); } }
  for (const L of parts) { if (!L.length) continue; await bite(); const g = new THREE.BufferGeometry(); for (const k in all.attributes) g.setAttribute(k, all.attributes[k]); g.setIndex(L); const box = new THREE.Box3(), p = new THREE.Vector3(); for (const i of L) box.expandByPoint(p.fromArray(P, i * 3)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, mat); m.userData.tile = true; m.layers.enable(1); m.renderOrder = o.green ? 4 : -5; group.add(m); }
  if (o.green) await forest(group, all, R, o, parts);
  group.position.set(o.x ?? 0, 0, o.z ?? 0); scene.add(group); return group;
}
