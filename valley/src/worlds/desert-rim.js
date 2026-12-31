// The scanned rock faces are open shells made of many small patches: their upper edge is torn and thin as paper. Here the outer edge is smoothed and carried on backwards, so that they end in solid rock.
import * as THREE from 'three';

const BACK = [[0.7, 0.14], [1.9, 0.08], [4.2, -1.3]];      // how far back and how far up each step of the new top goes, in metres
/** things in space, found by their place */
class Near {
  constructor(c) { this.c = c; this.M = new Map(); }
  add(x, y, z, v) { const c = this.c, k = (Math.floor(x / c) + 512) * 1048576 + (Math.floor(y / c) + 512) * 1024 + Math.floor(z / c) + 512, L = this.M.get(k); if (L) L.push([x, y, z, v]); else this.M.set(k, [[x, y, z, v]]); }
  /** f(square of the distance, thing) for all within one cell */
  each(x, y, z, f) { const c = this.c, a = Math.floor(x / c) + 512, b = Math.floor(y / c) + 512, d = Math.floor(z / c) + 512; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const L = this.M.get((a + i) * 1048576 + (b + j) * 1024 + d + k); if (L) for (const q of L) f((q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2, q); } }
}
const SLICE = 4;                                                       // milliseconds of work between two pictures
/** [the face with a smooth outer edge, its new top]. The face looks along z. rest: called whenever a slice of work is over, so that the picture never waits for this */
export async function closed(geo, rest) {
  let end = performance.now() + SLICE; const over = () => performance.now() > end, pause = async () => { await rest?.(); end = performance.now() + SLICE; };
  const g = geo.clone(), P = g.attributes.position.array, N = g.attributes.normal.array, T = g.attributes.uv.array, I = g.index.array, n = P.length / 3, E = new Map(); let nz = 0; for (let i = 0; i < n; i += 7) nz += N[i * 3 + 2]; const back = nz > 0 ? -1 : 1;
  for (let i = 0; i < I.length; i += 3) { if (i % 1536 === 0 && over()) await pause(); for (let e = 0; e < 3; e++) { const a = I[i + e], b = I[i + (e + 1) % 3], k = a < b ? a * n + b : b * n + a, o = E.get(k); if (o) o.n++; else E.set(k, { a, b, c: I[i + (e + 2) % 3], n: 1 }); } }
  const gap = Math.max(0.42, 2.6 * Math.sqrt(140 / n)), S = new Near(gap); for (let i = 0; i < n; i++) { if (i % 512 === 0 && over()) await pause(); S.add(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], i); }
  // an edge lies outside when there is no rock a little further on
  const out = []; let c0 = 0; for (const o of E.values()) { if (++c0 % 64 === 0 && over()) await pause(); if (o.n > 1) continue; const [a, b, c] = [o.a * 3, o.b * 3, o.c * 3], m = [0, 1, 2].map((k) => (P[a + k] + P[b + k]) / 2); if (m[1] < 0.8) continue; const d = [0, 1, 2].map((k) => m[k] - P[c + k]), e = [0, 1, 2].map((k) => P[b + k] - P[a + k]), ee = e[0] ** 2 + e[1] ** 2 + e[2] ** 2 || 1, u = (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / ee; let l = 0; for (let k = 0; k < 3; k++) { d[k] -= e[k] * u; l += d[k] ** 2; } l = Math.sqrt(l) || 1;
    const q = m.map((v, k) => v + d[k] / l * gap), r2 = (gap * 0.8) ** 2; let free = true; S.each(...q, (D) => { if (D < r2) free = false; }); if (free) out.push(o); }
  // the edge without its teeth, and the rock beside it follows
  const V = [...new Set(out.flatMap((o) => [o.a, o.b]))], X = V.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), X0 = X.map((v) => [...v]), R = 1.3;
  for (let k = 0; k < 4; k++) { const Q = new Near(R); for (const v of X) Q.add(...v, 0); const Y = []; for (const v of X) { if (over()) await pause(); let w = 0, a = 0, b = 0, c = 0; Q.each(...v, (D, q) => { const f = Math.exp(-D * 2.2); w += f; a += f * q[0]; b += f * q[1]; c += f * q[2]; }); Y.push([a / w, b / w, c / w]); } Y.forEach((v, i) => { X[i] = v; }); }
  const Q = new Near(R); X0.forEach((v, i) => Q.add(...v, i)); for (let i = 0; i < n; i++) { if (i % 16 === 0 && over()) await pause(); const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let w = 0, a = 0, b = 0, c = 0, m = 1e9; Q.each(x, y, z, (D, q) => { if (D < m) m = D; const f = Math.exp(-D * 9) + 1e-7, j = q[3]; w += f; a += f * (X[j][0] - X0[j][0]); b += f * (X[j][1] - X0[j][1]); c += f * (X[j][2] - X0[j][2]); }); if (m >= R * R) continue; const s = (1 - Math.sqrt(m) / R) ** 1.5 / w; P[i * 3] += a * s; P[i * 3 + 1] += b * s; P[i * 3 + 2] += c * s; }
  // three strips backwards from the edge
  const p = [], q = [], t = [], ix = [], row = new Map(), strip = (i) => { let o = row.get(i); if (o) return o; o = []; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; [[0, 0], ...BACK].forEach(([d, h], k) => { const f = k ? 1 : 0; p.push(x + f * 0.3 * Math.sin(x * 2.1 + k), Math.max(-1.5, y + h + f * 0.2 * Math.sin(x * 1.3 + k * 2)), z + back * d); q.push(0, k < 3 ? 0.95 : 0.8, back * (k ? 0.3 : -0.3)); t.push(T[i * 2], T[i * 2 + 1]); o.push(p.length / 3 - 1); }); row.set(i, o); return o; };
  for (const o of out) { const A = strip(o.a), B = strip(o.b); for (let k = 0; k < BACK.length; k++) ix.push(B[k], A[k], A[k + 1], B[k], A[k + 1], B[k + 1], A[k], B[k], A[k + 1], A[k + 1], B[k], B[k + 1]); }
  const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); top.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); top.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); top.setIndex(ix); for (const o of [g, top]) { o.computeBoundingSphere(); o.computeBoundingBox(); } g.userData = { edge: out.length }; return [g, top];
}
