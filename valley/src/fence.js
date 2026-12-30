// The fence: two sawn boards and a post, weathered grey. One piece of 2.56 metres, repeated along the road, each a little different.
import * as THREE from 'three';
import { paint, tex } from './look.js';
import { rng } from './noise.js';

/** a board from a to b, `h` high and `d` thick, its edges worn round; u runs with the grain in metres/2.56, v across one strip of the picture */
function board(o, a, b, up, h, d, seg, seed, waste = 1) {
  const R = rng(seed), A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), len = D.length(), U = new THREE.Vector3(...up), S = new THREE.Vector3().crossVectors(D, U).normalize(), p = new THREE.Vector3(), n = new THREE.Vector3(), e = Math.min(h, d) * 0.16;
  const ring = [[-1, -1, 0], [-1, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, 0], [1, -1, 0], [1, -1, 1], [-1, -1, 1]], sides = [[0, 1, -1, 0], [2, 3, 0, 1], [4, 5, 1, 0], [6, 7, 0, -1]], wob = Array.from({ length: seg + 1 }, () => [R() - 0.5, R() - 0.5, R() - 0.5]);
  const u0 = R(), at = (q, t, i) => { const [s, k, m] = q, w = wob[i]; p.copy(A).addScaledVector(D, t).addScaledVector(S, s * (d / 2 - (m ? e : 0)) + w[0] * d * 0.10 * waste).addScaledVector(U, k * (h / 2 - (m ? 0 : e)) * (1 + w[1 + (k > 0)] * 0.10 * waste)); return p; };
  sides.forEach(([q0, q1, ns, nu], f) => {
    const base = o.p.length / 3; n.set(0, 0, 0).addScaledVector(S, ns).addScaledVector(U, nu);
    for (let i = 0; i <= seg; i++) { const t = i / seg; for (const [q, v] of [[q0, 0.08], [q1, 0.92]]) { at(ring[q], t, i); o.p.push(p.x, p.y, p.z); o.n.push(n.x, n.y, n.z); o.u.push(u0 + t * len / 2.56, ((v - 0.5) * (nu ? Math.min(1, d / h) : 1) + 0.5)); o.f.push(f + seed * 4); } }
    for (let i = 0; i < seg; i++) { const k = base + i * 2; o.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  // the worn edges between the faces, and both ends
  for (const [q0, q1] of [[1, 2], [3, 4], [5, 6], [7, 0]]) { const base = o.p.length / 3, s = Math.sign(ring[q0][0]), k = Math.sign(ring[q0][1]); n.set(0, 0, 0).addScaledVector(S, s).addScaledVector(U, k).normalize(); for (let i = 0; i <= seg; i++) for (const [q, v] of [[q0, 0.1], [q1, 0.2]]) { at(ring[q], i / seg, i); o.p.push(p.x, p.y, p.z); o.n.push(n.x, n.y, n.z); o.u.push(u0 + i / seg * len / 2.56, v); o.f.push(seed * 4 + 1); } for (let i = 0; i < seg; i++) { const k2 = base + i * 2; o.i.push(k2, k2 + 1, k2 + 2, k2 + 1, k2 + 3, k2 + 2); } }
  for (const [t, i, z] of [[0, 0, -1], [1, seg, 1]]) { const base = o.p.length / 3; n.copy(D).normalize().multiplyScalar(z); for (const q of ring) { at(q, t, i); o.p.push(p.x, p.y, p.z); o.n.push(n.x, n.y, n.z); o.u.push(u0 + q[0] * 0.012, 0.5 + q[1] * 0.4); o.f.push(seed * 4 + 2); } for (let k = 1; k < 7; k++) z > 0 ? o.i.push(base, base + k, base + k + 1) : o.i.push(base, base + k + 1, base + k); }
}
/** the lantern's post, its arm, and a brace under it */
export function postGeometry() {
  const o = { p: [], n: [], u: [], f: [], i: [] };
  board(o, [0, -0.5, 0], [0, 2.55, 0], [1, 0, 0], 0.13, 0.12, 8, 1, 0.5); board(o, [0, 2.38, 0.12], [0, 2.38, -0.72], [0, 1, 0], 0.09, 0.08, 4, 3, 0.5);
  return finish(o);
}
export function fenceGeometry() {
  const o = { p: [], n: [], u: [], f: [], i: [] };
  board(o, [0, -0.45, 0], [0, 1.16, 0], [1, 0, 0], 0.125, 0.115, 5, 1, 0.5);
  board(o, [-0.03, 0.96, 0.066], [2.59, 0.955, 0.066], [0, 1, 0], 0.135, 0.036, 9, 2); board(o, [-0.03, 0.50, 0.066], [2.59, 0.505, 0.066], [0, 1, 0], 0.135, 0.036, 9, 3);
  return finish(o);
}
function finish(o) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setAttribute('aF', new THREE.Float32BufferAttribute(o.f, 1)); g.setIndex(o.i);
  // whatever way round a face was laid, it looks outwards
  const I = g.index.array, P = g.attributes.position, N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]).sub(a); c.fromBufferAttribute(P, I[i + 2]).sub(a); b.cross(c); q.fromBufferAttribute(N, I[i]); if (b.dot(q) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
  return g;
}
export function fenceMaterial() {
  return paint(new THREE.MeshStandardMaterial({ map: tex('fence'), normalMap: tex('fence_n'), roughness: 0.88 }), {
    key: 'fence', vertexPars: 'attribute float aF; varying float vH; varying vec3 vP;',
    transform: `{ vec2 k = instanceMatrix[3].xz; float r = fract(sin(dot(floor(k*8.0), vec2(12.9898,78.233)))*43758.5453); vP = position; vH = r;
      if (abs(position.z) > 0.03 && position.y > 0.3 && normal.x*normal.x < 0.5 || aF > 7.5){ transformed.y += (r-0.5)*0.035 + (fract(r*17.0)-0.5)*0.045*(position.x/2.56-0.5); }
      float strip = floor(fract(r*7.13+aF*0.377)*8.0); vMapUv = vec2(uv.x+r*3.0, (strip+clamp(uv.y,0.04,0.96))/8.0); vNormalMapUv = vMapUv; }`,
    fragPars: 'varying float vH; varying vec3 vP;',
    color: `{ float l = dot(diffuseColor.rgb, vec3(0.30,0.55,0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l)*vec3(1.05,1.0,0.90), 0.35); diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.80))*(1.45+0.4*vH); float moss = smoothstep(0.42, 0.0, vP.y)*0.55; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16,0.20,0.06)*(0.5+3.0*l), moss*(0.4+0.6*vH)); }`,
  });
}
