// The large orchestra: bowed strings, horns and one big drum. Every section is several players who are never quite together; worked out once as a loop beside the main thread, then each note costs four nodes.
// make: raw material by name (see sound-make.js). bow, brass, drum: one note each. Used by the opening (sound-opening.js) and the film scenes (sound-moods.js).
import { sieve, room, peak, burst } from './sound-make.js';
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), nz = () => Math.random() * 2 - 1, hz = (n) => 440 * 2 ** ((n - 69) / 12), hill = (f, c, w) => Math.exp(-((Math.log2(f / c) / w) ** 2));
/** the wooden body: broad hollows that stay where they are, whatever note is played; soft above 3000 */
const WOOD = (f) => (0.35 + 0.9 * hill(f, 230, 0.7) + 0.8 * hill(f, 480, 0.6) + 0.55 * hill(f, 950, 0.7) + 0.42 * hill(f, 2000, 0.6)) / (1 + (f / 3500) ** 1.9);
const BELL = (f) => (0.25 + 0.7 * hill(f, 300, 0.8) + 1.0 * hill(f, 620, 0.7) + 0.6 * hill(f, 1250, 0.6)) / (1 + (f / 1900) ** 3);
/** players: each with an own sound, an own pitch that wanders, an own hand that trembles */
function section(R, sec, note, { players, body, slope, vib, drift, air }) {
  const f = hz(note), n = Math.floor(R * sec), fade = Math.floor(R * 0.4), M = n + fade, s = new Float32Array(M), N = 2048;
  for (let p = 0; p < players; p++) {
    const T = new Float32Array(N + 1); for (let h = 1; h * f < Math.min(R * 0.42, 8000); h++) { const a = body(h * f) / h ** slope * rnd(0.55, 1.45), ph = Math.random() * TAU; for (let i = 0; i <= N; i++) T[i] += a * Math.sin(TAU * h * i / N + ph); }
    const rate = rnd(4.7, 6.0), deep = vib * rnd(0.6, 1.3) / 1200 * Math.LN2, w1 = rnd(0.23, 0.6), w2 = rnd(0.7, 1.4), o1 = Math.random() * 6, o2 = Math.random() * 6, base = 1 + rnd(-drift, drift) / 1200 * Math.LN2, a1 = rnd(0.5, 1.1), o3 = Math.random() * 6; let x = Math.random() * N, m = 1, g = 1;
    for (let i = 0; i < M; i++) { if (i % 32 === 0) { const t = i / R; m = base * (1 + deep * Math.sin(TAU * rate * t + 0.8 * Math.sin(w1 * TAU * t + o2)) * (0.7 + 0.3 * Math.sin(w1 * TAU * t + o1)) + drift / 2400 * Math.LN2 * (Math.sin(w1 * TAU * t + o1) + 0.6 * Math.sin(w2 * TAU * t + o2))); g = 1 + 0.22 * Math.sin(a1 * TAU * t + o3) + 0.10 * Math.sin(w2 * 2.7 * TAU * t + o1); } x += f * m * N / R; if (x >= N) x -= N; const j = x | 0; s[i] += g * (T[j] + (T[j + 1] - T[j]) * (x - j)); }
  }
  if (air) { let q = 0; for (let i = 0; i < M; i++) q = Math.max(q, Math.abs(s[i])); const A = sieve(R).set(1150, 0.7), B = sieve(R).set(2100, 0.8); for (let i = 0; i < M; i++) { const w = nz(); s[i] += (A.bp(w) + 0.6 * B.bp(w)) * q * air; } }
  const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = s[i + fade]; for (let i = 0; i < fade; i++) { const k = i / fade * Math.PI / 2; d[n - fade + i] = s[n + i] * Math.cos(k) + s[i] * Math.sin(k); }
  let e = 0; for (const x of d) e += x * x; const k = 0.2 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] *= k; return d;
}
const STRINGS = { players: 7, body: WOOD, slope: 0.85, vib: 11, drift: 9, air: 0.022 }, HORNS = { players: 4, body: BELL, slope: 0.55, vib: 2.5, drift: 6, air: 0.008 };
export const rate = { bow38: 24000, bow50: 24000, horn38: 24000, horn50: 24000 };
export const make = {
  bow38: (R) => section(R, 6.1, 38, STRINGS), bow50: (R) => section(R, 5.3, 50, STRINGS), bow62: (R) => section(R, 4.7, 62, STRINGS), bow74: (R) => section(R, 4.3, 74, { ...STRINGS, players: 9, slope: 1.05, vib: 13 }),
  horn38: (R) => section(R, 4.9, 38, HORNS), horn50: (R) => section(R, 4.4, 50, HORNS), horn62: (R) => section(R, 3.9, 62, HORNS),
  /** a drum as wide as a man is tall: skin, air, and a room of wood under it */
  taiko: (R) => {
    const o = room(R, 2.4); let p = 0; const F = sieve(R).set(520, 0.6), G = sieve(R).set(1500, 0.6); for (let i = 0; i < o.length; i++) { const t = i / R; p += (61 + 34 * Math.exp(-t * 26)) / R; const n = nz(); o[i] = Math.tanh(2.1 * Math.sin(TAU * p) * Math.exp(-t * 4.2)) * 0.80 * Math.min(1, t * 900) + F.lp(n) * Math.exp(-t * 30) * 1.7 + G.bp(n) * Math.exp(-t * 85) * 0.8; }
    for (const [m, a, d] of [[1.59, 0.42, 0.55], [2.14, 0.34, 0.42], [2.65, 0.24, 0.34], [3.16, 0.17, 0.24], [4.06, 0.10, 0.16], [5.4, 0.05, 0.10]]) { const w = TAU * 63 * m, k = 6.2 / d, ph = rnd(0, 0.4); for (let i = 0; i < o.length; i++) { const t = i / R; if (t > d) break; o[i] += a * Math.sin(w * t * (1 + 0.05 * Math.exp(-t * 20)) + ph) * Math.exp(-t * k) * Math.min(1, t * 700); } }
    burst(o, R, 0.001, 900, 0.7, 0.35, 0.016); return peak(o, R, 0.9, 0.4);
  },
};
const near = (n, L) => L.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)), BOW = [38, 50, 62, 74], HORN = [38, 50, 62];
/** one note of a whole section. len: until it lets go; rise, fall: seconds; from, to: how far the sound is open at the start and at its loudest (hertz) */
function hold(S, name, z, n, t, len, v, out, { rise = 0.4, fall = 0.8, from = 400, to = 1400, end = from, pan, bend = 0 } = {}) {
  const k = S.shot(out, { t, pan, tune: true }), g = k.gain(0, k.out), l = k.filter('lowpass', from, 0.5, g), T = k.t, r = 2 ** ((n - z) / 12) * rnd(0.9985, 1.0015), top = Math.min(rise, len); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v * 0.35, T + top * 0.5); g.gain.linearRampToValueAtTime(v, T + top); g.gain.setValueAtTime(v, T + len); g.gain.setTargetAtTime(0, T + len, fall / 4.6);
  l.frequency.setValueAtTime(from, T); l.frequency.linearRampToValueAtTime(to, T + top); l.frequency.setValueAtTime(to, T + len); l.frequency.linearRampToValueAtTime(Math.max(80, end), T + len + fall); const s = k.noise(name + z, 0, len + fall * 1.5, l, { rate: r, loop: true, from: rnd(0, 3) }); if (bend) { s.playbackRate.setValueAtTime(r, T); s.playbackRate.exponentialRampToValueAtTime(r * 2 ** (bend / 12), T + len); } k.done(); return k;
}
/** a long bow */
export const bow = (S, n, t, len, v, out, o) => hold(S, 'bow', near(n, BOW), n, t, len, v, out, o);
/** horns: the louder, the brighter, so they open while they swell */
export const brass = (S, n, t, len, v, out, o) => hold(S, 'horn', near(n, HORN), n, t, len, v, out, { rise: 0.5, fall: 0.6, from: 260, to: 1100, ...o });
/** a short stroke near the bridge: it speaks at once and is gone */
export const stroke = (S, n, t, v, out, { len = 0.13, open = 1500, pan } = {}) => { const z = near(n, BOW), k = S.shot(out, { t, pan, tune: true }), g = k.gain(0, k.out), l = k.filter('lowpass', open, 0.7, g), T = k.t; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.014); g.gain.setTargetAtTime(v * 0.30, T + 0.03, len * 0.45); g.gain.setTargetAtTime(0, T + len, 0.055); l.frequency.setValueAtTime(open, T); l.frequency.exponentialRampToValueAtTime(Math.max(220, open * 0.32), T + len + 0.1); k.noise('bow' + z, 0, len + 0.40, l, { rate: 2 ** ((n - z) / 12), loop: true, from: rnd(0, 3.5) }); k.done(); return k; };
/** the drum. size 1: the largest; smaller ones are higher and shorter */
export const drum = (S, t, v, out, { size = 1, open = 2600, pan } = {}) => { const r = 1.9 - 0.95 * size, k = S.shot(out, { t, pan, v, tune: true }); k.noise('taiko', 0, 2.4 / r, k.filter('lowpass', open, 0.5, k.out), { rate: r * rnd(0.985, 1.015) }); k.done(); return k; };
