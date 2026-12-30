// Small, seeded noise used to lay out the land. Everything is deterministic, so the valley is the same for everybody.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vnoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, y, n = 4) { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * vnoise(x, y); const t = x * 1.62 - y * 1.21 + 7.3; y = x * 1.21 + y * 1.62 + 3.1; x = t; a *= 0.5; } return s; }
export function ridged(x, y, n = 5) { let s = 0, a = 0.5, w = 1; for (let i = 0; i < n; i++) { let v = 1 - Math.abs(vnoise(x, y)); v *= v * w; w = Math.min(1, v * 1.8); s += a * v; const t = x * 1.7 - y * 1.1 + 3.7; y = x * 1.1 + y * 1.7 + 9.2; x = t; a *= 0.5; } return s; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
