// The lay of the land: the road loop, the hills it runs over, the lake, and what grows where. Pure numbers, no graphics.
import { CatmullRomCurve3, Vector3 } from 'three';
import { fbm, ridged, vnoise, clamp, lerp, smooth } from './noise.js';

export const SIZE = 1440, CELL = 2, N = SIZE / CELL + 1, HALF = SIZE / 2;
export const WATER = 0;
export const LAKE = { x: -40, z: -330, rx: 178, rz: 128 };
export const CASTLE = new Vector3(-62, 92, -372);
export const MILLS = [{ x: 92, z: -52, turn: -2.35 }, { x: -262, z: -70, turn: 0.9 }, { x: 318, z: -300, turn: -1.9 }];
export const ROAD_HALF = 1.75;

// the way round, clockwise seen from above; the first point is where the ride begins, heading towards the lake (-z)
const WAY = [
  [0, 9, 96], [-3, 8.6, 30], [9, 9.4, -34], [30, 8.4, -92], [18, 5.6, -142], [16, 3.6, -184], [58, 3.2, -212], [122, 4.4, -232], [172, 7.4, -290], [172, 6, -372],
  [140, 3.2, -440], [60, 3.4, -486], [-40, 4.4, -500], [-140, 6, -486], [-226, 5, -432], [-258, 6.5, -346], [-262, 13, -258], [-238, 17, -166], [-196, 18.5, -92], [-206, 21, -14],
  [-176, 20, 66], [-112, 15, 128], [-52, 11.4, 168], [-8, 9.6, 150],
];
export const curve = new CatmullRomCurve3(WAY.map((p) => new Vector3(...p)), true, 'centripetal');
curve.arcLengthDivisions = 2400;
export const LENGTH = curve.getLength();
export const STEPS = Math.round(LENGTH);          // one sample per metre
export const road = { p: new Float32Array(STEPS * 3), t: new Float32Array(STEPS * 3) };
{
  const v = new Vector3();
  for (let i = 0; i < STEPS; i++) { curve.getPointAt(i / STEPS, v); v.toArray(road.p, i * 3); curve.getTangentAt(i / STEPS, v); v.toArray(road.t, i * 3); }
  for (let k = 0; k < 14; k++) { const y = Float32Array.from({ length: STEPS }, (_, i) => road.p[i * 3 + 1]); for (let i = 0; i < STEPS; i++) { let s = 0; for (let j = -8; j <= 8; j++) s += y[(i + j + STEPS) % STEPS]; road.p[i * 3 + 1] = s / 17; } }
}
/** position on the road, `side` metres to the right of its middle */
export function at(s, side, out) {
  const u = ((s % STEPS) + STEPS) % STEPS, i = Math.floor(u), f = u - i, a = i * 3, b = ((i + 1) % STEPS) * 3, P = road.p, T = road.t;
  const tx = lerp(T[a], T[b], f), tz = lerp(T[a + 2], T[b + 2], f), l = Math.hypot(tx, tz) || 1;
  out.set(lerp(P[a], P[b], f) - tz / l * side, lerp(P[a + 1], P[b + 1], f), lerp(P[a + 2], P[b + 2], f) + tx / l * side);
  out.heading = Math.atan2(-tx, -tz); out.slope = (P[b + 1] - P[a + 1]);
  return out;
}

const lakeD = (x, z) => { const a = Math.atan2(z - LAKE.z, x - LAKE.x), w = 1 + 0.13 * Math.sin(a * 3 + 0.7) + 0.07 * Math.sin(a * 5 - 1.1) + 0.05 * vnoise(x * 0.02, z * 0.02); return Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) / w; };
function wild(x, z) {
  let h = 10 + 9 * fbm(x * 0.0062 + 3, z * 0.0062 - 1, 4) + 1.1 * fbm(x * 0.045, z * 0.045, 3);
  const r = Math.hypot(x + 20, (z + 170) * 0.94), rim = smooth(300, 690, r);
  h += rim * (52 + 60 * ridged(x * 0.0042, z * 0.0042, 5));
  for (const m of MILLS) h += 9 * Math.exp(-((x - m.x) ** 2 + (z - m.z) ** 2) / 1500);
  const d = lakeD(x, z), shore = smooth(0.90, 1.55, d);
  return lerp(lerp(-7.5, 0.9, smooth(0.55, 1.04, d)), h, shore);
}
export const H = new Float32Array(N * N), D = new Float32Array(N * N).fill(99), S = new Float32Array(N * N), SIDE = new Float32Array(N * N);
{
  const Y = new Float32Array(N * N), W = new Float32Array(N * N), R = 26;
  for (let i = 0; i < STEPS; i++) {
    const x = road.p[i * 3], y = road.p[i * 3 + 1], z = road.p[i * 3 + 2], tx = road.t[i * 3], tz = road.t[i * 3 + 2];
    const ci = Math.round((x + HALF) / CELL), cj = Math.round((z + HALF) / CELL), k = R / CELL;
    for (let j = Math.max(0, cj - k); j <= Math.min(N - 1, cj + k); j++) for (let q = Math.max(0, ci - k); q <= Math.min(N - 1, ci + k); q++) {
      const n = j * N + q, dx = q * CELL - HALF - x, dz = j * CELL - HALF - z, d = Math.hypot(dx, dz);
      if (d < D[n]) { D[n] = d; S[n] = i; SIDE[n] = -dx * tz + dz * tx; }
      if (d < R) { const w = (1 - d / R) ** 6 / (0.4 + d); W[n] += w; Y[n] += w * y; }
    }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const n = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF; let h = wild(x, z);
    if (D[n] < R) { const y = Y[n] / W[n]; h = lerp(y - 0.05, h, smooth(3.4, R - 1, D[n])); }
    H[n] = h;
  }
}
const sample = (A, x, z) => { const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, n = j * N + i; return (A[n] * (1 - f) + A[n + 1] * f) * (1 - g) + (A[n + N] * (1 - f) + A[n + N + 1] * f) * g; };
export const height = (x, z) => sample(H, x, z);
export const roadDist = (x, z) => sample(D, x, z);
export const slopeAt = (x, z) => Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3;

/** how strongly each crop wants this spot, 0..1 */
function want(x, z) {
  const d = roadDist(x, z), h = height(x, z), sl = slopeAt(x, z), lake = lakeD(x, z);
  const dry = smooth(1.2, 2.6, h) * smooth(1.02, 1.12, lake), flat = 1 - smooth(0.28, 0.5, sl);
  const patch = vnoise(x * 0.011 + 5.2, z * 0.011 + 1.7) * 0.7 + vnoise(x * 0.035, z * 0.035 + 9) * 0.3;
  const far = Math.hypot(x + 20, z + 170);
  const start = Math.exp(-((x) ** 2 + (z - 20) ** 2) / 15000);
  let sun = smooth(-0.22, -0.10, patch + start * 1.3) * dry * flat * (1 - smooth(400, 470, far));
  const lavender = smooth(0.24, 0.34, vnoise(x * 0.009 - 3, z * 0.009 + 8) - start) * dry * flat * (1 - smooth(380, 450, far));
  for (const m of MILLS) { const r = Math.hypot(x - m.x, z - m.z); sun *= smooth(9, 13, r); }
  if (lavender > 0.4) sun = 0;
  return { sun, lavender, dry, flat, d, h, sl, lake, far };
}
export { lakeD };
// asked for millions of times while planting, so it is worked out once per grid point and then only read
const F = { sun: new Float32Array(N * N), lavender: new Float32Array(N * N), sl: new Float32Array(N * N), lake: new Float32Array(N * N) };
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const n = j * N + i, w = want(i * CELL - HALF, j * CELL - HALF); F.sun[n] = w.sun; F.lavender[n] = w.lavender; F.sl[n] = w.sl; F.lake[n] = w.lake; }
export function crop(x, z) {
  const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, n = j * N + i, a = (1 - f) * (1 - g), b = f * (1 - g), c = (1 - f) * g, e = f * g, get = (A) => A[n] * a + A[n + 1] * b + A[n + N] * c + A[n + N + 1] * e;
  const d = get(D), lavender = get(F.lavender) * smooth(3.4, 4.6, d);
  return { sun: get(F.sun) * smooth(3.3, 4.3, d), lavender, d, h: get(H), sl: get(F.sl), lake: get(F.lake), far: Math.hypot(x + 20, z + 170) };
}
/** how far the worn gravel stands above the middle line of the road */
export const crown = (s, side) => (0.035 - 0.035 * Math.exp(-((Math.abs(side) - 0.78) ** 2) / 0.05) + 0.012 * vnoise(s * 0.9, side * 2)) * (1 - smooth(ROAD_HALF - 0.1, 2.7, Math.abs(side)));
