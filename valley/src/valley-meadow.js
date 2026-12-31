// Room to move for the animals of the valley: where they can go, and how one of them finds its way there.
import { crop } from './land.js';
import { smooth, lerp, rng } from './noise.js';

const { sin, cos, abs, min, max, sqrt, floor } = Math, hypot = (x, y) => sqrt(x * x + y * y);
/** For every two metres of a meadow, how far it is to the next thing an animal keeps clear of: water, road, fence, tree, sunflowers, a steep bank */
export class Meadow {
  constructor(x0, z0, x1, z1, solids, road = 4.0, stones, extra = []) {
    const C = 2, n = (this.n = Math.ceil((x1 - x0) / C) + 1), m = (this.m = Math.ceil((z1 - z0) / C) + 1), D = (this.D = new Float32Array(n * m)); Object.assign(this, { x0, z0, C });
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = x0 + i * C, z = z0 + j * C, c = crop(x, z), edge = !i || !j || i === n - 1 || j === m - 1; D[j * n + i] = edge || (road && c.sun > 0.12) || c.sl > 0.42 || c.h < 0.8 ? 0 : road ? max(0, min(60, c.d - road)) : 60; }
    const near = (k, q, d) => { if (D[q] + d < D[k]) D[k] = D[q] + d; };
    for (let j = 1; j < m; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; near(k, k - 1, C); near(k, k - n, C); near(k, k - n - 1, C * 1.41); near(k, k - n + 1, C * 1.41); }
    for (let j = m - 2; j >= 0; j--) for (let i = n - 2; i > 0; i--) { const k = j * n + i; near(k, k + 1, C); near(k, k + n, C); near(k, k + n + 1, C * 1.41); near(k, k + n - 1, C * 1.41); }
    const hard = [...extra, ...(solids ? new Set([...solids.m.values()].flat()) : [])];
    for (const o of stones ?? []) { const g = o.m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); for (let i = 0; i < o.n; i++) { const A = o.all, k = i * 16, q = hypot(hypot(A[k], A[k + 1]), A[k + 2]) * g.boundingSphere.radius; if (q > 0.4) hard.push([A[k + 12], A[k + 14], q * 0.8]); } }
    this.hard = []; for (const o of hard) { const [x, z, q] = o; if (x < x0 - 9 || x > x1 + 9 || z < z0 - 9 || z > z1 + 9) continue; this.hard.push(o); const R = q + 9; for (let j = max(0, floor((z - R - z0) / C)); j <= min(m - 1, (z + R - z0) / C); j++) for (let i = max(0, floor((x - R - x0) / C)); i <= min(n - 1, (x + R - x0) / C); i++) { const k = j * n + i; D[k] = min(D[k], max(0, hypot(x0 + i * C - x, z0 + j * C - z) - q - 0.7)); } }
  }
  room(x, z) { const u = (x - this.x0) / this.C, v = (z - this.z0) / this.C, n = this.n; if (u < 0 || v < 0 || u >= n - 1 || v >= this.m - 1) return 0; const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i, D = this.D; return (D[k] * (1 - f) + D[k + 1] * f) * (1 - g) + (D[k + n] * (1 - f) + D[k + n + 1] * f) * g; }
}
export const R = rng(2024), rnd = (a, b) => a + (b - a) * R();
/** looks in nine directions and takes the best one: towards the wish (wx, wz), away from what is in the way */
export function steer(h, M, wx, wz, herd, r) {
  const v = h.v, wide = lerp(0.42, 0.20, smooth(2, 9, v)), far = 2.6 + v * 1.45; let best = 1e9, turn = 0, open = 0;
  for (let k = -4; k <= 4; k++) {
    const a = h.yaw + k * wide, dx = sin(a), dz = cos(a); let c = 1.2 * (1 - dx * wx - dz * wz) + 0.012 * k * k + 0.05 * abs(k * wide - h.want.om * 0.4), near = 9;
    for (let q = 1; q <= 4; q++) { const d = far * q / 4, m = M.room(h.x + dx * d, h.z + dz * d); near = min(near, m); c += (m < 1.4 ? (1.4 - m) * 3.2 : 0) * (1.25 - q / 4.4) + (m < 4 ? (4 - m) * 0.05 : 0); }
    for (const o of herd) { if (o === h) continue; const ox = o.x - h.x, oz = o.z - h.z; if (ox * ox + oz * oz > 500) continue; const ax = sin(o.yaw) * o.v - dx * v, az = cos(o.yaw) * o.v - dz * v; for (let T = 0.35; T < 1.7; T += 0.5) { const e = hypot(ox + ax * T, oz + az * T); if (e < 4.2) c += (4.2 - e) * 0.42; } const n = hypot(ox - dx * 1.6, oz - dz * 1.6); if (n < 3.0) c += (3.0 - n) * 0.9; }
    if (r) for (let q = 0.5; q < 1.8; q += 0.55) { const X = r.x + r.vx * q - h.x - dx * v * q, Z = r.z + r.vz * q - h.z - dz * v * q, e = hypot(X, Z); if (e < 6.5) c += (6.5 - e) * 0.55; }
    if (c < best) { best = c; turn = k * wide; open = near; }
  }
  h.want.om = turn * (v > 3 ? 1.9 : 1.5); h.open = open;
}
