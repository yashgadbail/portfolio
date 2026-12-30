// The wolf and its pack. make: raw material by name (see sound-make.js); cues: things that happen once (see sound-cues.js).
import { sieve, room, line, peak } from './sound-make.js';
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
/** what throat, mouth and nose let through: the first two hollows are close together, which makes the call sound round and far away */
const mouth = (f, w) => Math.exp(-(((f - 500 * w) / 300) ** 2)) + 0.46 * Math.exp(-(((f - 1080 * w) / 330) ** 2)) + 0.17 * Math.exp(-(((f - 2050 * w) / 520) ** 2)) + 0.03;
/** one long call. f: hertz over time; loud over time; waver: how unsteady the breath is; w: size of the mouth */
function howl(R, { len, f, loud, waver = 1, w = 1, air = 1 }) {
  const o = room(R, len), N = 9, ph = Array.from({ length: N }, Math.random), g = new Float32Array(N), goal = new Float32Array(N), A = sieve(R), B = sieve(R); let p = 0, a = 0, b = 0, c = 0, q = Math.random() * 6, u = f(0), z = u; const s1 = Math.random() * 6, s2 = Math.random() * 6;
  for (let i = 0; i < o.length; i++) {
    const t = i / R, l = loud(t); a = a * 0.9995 + (Math.random() - 0.5) * 0.004; b = b * 0.99997 + (Math.random() - 0.5) * 0.0011; c = c * 0.98 + (Math.random() - 0.5) * 0.02;       // three kinds of unsteadiness: the breath, the tension, the folds
    q += TAU * (4.7 + 0.5 * Math.sin(t * 0.9 + s1)) / R; u += (f(t) - u) * 0.0006; z += (u - z) * 0.0006;      // the pitch glides, it has no corners
    const hz = z * (1 + waver * (0.0045 * Math.sin(q) * Math.min(1, t * 0.7) + 0.009 * Math.sin(t * 1.7 + s2) + a * 0.05 + b * 0.18) + c * 0.012); p += hz / R; if (p > 1e6) p -= 1e6;
    if (i % 48 === 0) { for (let h = 0; h < N; h++) { const x = hz * (h + 1); goal[h] = x > R * 0.45 ? 0 : mouth(x, w) / (h + 1) ** 0.75 * (h ? 0.55 + 0.75 * l : 1); } A.set(hz * 1.02, 5); B.set(1150 * w, 1.6); }
    let y = 0; for (let h = 0; h < N; h++) { g[h] += (goal[h] - g[h]) * 0.004; y += g[h] * Math.sin(TAU * ((h + 1) * p + ph[h] + 0.02 * a * h)); }
    const n = Math.random() * 2 - 1; o[i] = (y * (1 + a * 0.5) + (A.bp(n) * 0.10 + B.bp(n) * 0.055) * air) * l;
  } return peak(o, R, 0.8, 0.12);
}
// four throats: the first wolf, a lighter one, an old deep one, and one that is nearly at the pitch of the first, so that the two beat against each other
export const make = {
  howl0: (R) => howl(R, { len: 5.6, f: line([0, 262], [0.14, 330], [0.42, 452], [0.80, 474], [2.2, 468], [3.3, 460], [4.2, 436], [4.9, 372], [5.5, 296]), loud: line([0, 0], [0.09, 0.22], [0.50, 0.82], [1.4, 1], [3.2, 0.92], [4.3, 0.60], [5.0, 0.26], [5.55, 0]) }),
  howl1: (R) => howl(R, { len: 5.0, w: 1.12, waver: 1.3, f: line([0, 352], [0.20, 470], [0.44, 612], [0.62, 596], [1.7, 588], [2.9, 580], [3.7, 545], [4.4, 462], [4.95, 380]), loud: line([0, 0], [0.12, 0.3], [0.5, 0.95], [2.4, 0.9], [3.8, 0.55], [4.5, 0.22], [4.95, 0]) }),
  howl2: (R) => howl(R, { len: 6.0, w: 0.90, waver: 0.8, air: 1.3, f: line([0, 218], [0.30, 296], [0.80, 384], [1.6, 394], [3.6, 388], [4.8, 362], [5.9, 262]), loud: line([0, 0], [0.2, 0.25], [0.9, 0.9], [3.4, 1], [4.8, 0.5], [5.95, 0]) }),
  howl3: (R) => howl(R, { len: 4.7, w: 1.06, waver: 1.6, f: line([0, 300], [0.16, 398], [0.36, 540], [0.52, 498], [0.75, 482], [2.4, 478], [3.4, 466], [4.1, 420], [4.65, 330]), loud: line([0, 0], [0.1, 0.35], [0.45, 0.9], [2.2, 1], [3.5, 0.6], [4.2, 0.25], [4.65, 0]) }),
};
export const cues = {
  /** o.voice: which of the four; the call itself, the meadow around it, and twice the mountains */
  howl(S, o, t) {
    const [k, pan, d] = S.spot(o, 42), i = o.voice ?? 0, v = [0.44, 0.34, 0.36, 0.32][i] * Math.max(0.16, k) * (o.gain ?? 1) * (o.again ? 0.8 : 1), rate = (o.again ? 0.985 : 1) * rnd(0.992, 1.008), name = 'howl' + i, top = 900 + 6200 * Math.exp(-d / 60);
    S.play(name, { v, pan: pan * 0.7, rate, top }); S.play(name, { v: v * 0.42, pan: pan * 0.35, rate, top: 1700, at: 0.05, to: S.far });
    S.play(name, { v: v * 0.17, pan: -0.55 * Math.sign(pan || 1), rate: rate * 0.998, top: 950, at: 1.15, to: S.far }); S.play(name, { v: v * 0.09, pan: 0.6 * Math.sign(pan || 1), rate: rate * 1.002, top: 700, at: 2.3, to: S.far });
    S.quiet = Math.max(S.quiet, t + 6); for (let j = 0; j < 9; j++) S.later(t + j * 0.5, () => { S.duck = Math.max(S.duck, 0.45); });      // the music steps back a little while they call
  },
};
