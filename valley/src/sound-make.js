// The raw material of every sound: rain, insects, engines, a throat the size of a house. Plain numbers, worked out once beside the main thread (sound.worker.js); nothing here was ever recorded.
import { lerp, smooth } from './noise.js';
import { make as wolf } from './sound-wolf.js';
import { make as water } from './sound-water.js';
import { make as band, rate as slower } from './sound-band.js';
import { make as film } from './sound-film.js';
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), nz = () => Math.random() * 2 - 1;

// ---------- tools
/** one struck, damped tone: at (seconds), hertz, loudness, seconds until it is gone. `wrap` lets it run over the end of a loop */
const ring = (o, R, at, f, v, d, wrap) => { const a = Math.floor(at * R), n = Math.min(Math.floor(d * R), wrap ? o.length : o.length - a), w = TAU * f / R, k = Math.exp(-6.2 / (d * R)); let e = v; for (let i = 0; i < n; i++) { o[(a + i) % o.length] += e * Math.sin(w * i) * (i < 6 ? i / 6 : 1); e *= k; } };
/** the same, but the tone climbs or falls to `f1` */
const drop = (o, R, at, f, f1, v, d, wrap, rise = 0.12) => { const a = Math.floor(at * R), n = Math.min(Math.floor(d * R), wrap ? o.length : o.length - a); let p = 0; for (let i = 0; i < n; i++) { const k = i / n; p += TAU * lerp(f, f1, k) / R; o[(a + i) % o.length] += v * Math.sin(p) * Math.min(1, k / rise) * (1 - k) ** 2; } };
/** a filter whose pitch may move while it works */
const sieve = (R) => { let a = 0, b = 0, g = 0, k = 1, c = 0; const F = { set(f, q = 0.7) { g = Math.tan(Math.PI * Math.min(f, R * 0.45) / R); k = 1 / q; c = 1 / (1 + g * (g + k)); return F; }, lp(x) { const v = c * (a + g * (x - b)), w = b + g * v; a = 2 * v - a; b = 2 * w - b; return w; }, bp(x) { const v = c * (a + g * (x - b)), w = b + g * v; a = 2 * v - a; b = 2 * w - b; return v * k; } }; return F; };
/** a short breath of noise around f */
const burst = (o, R, at, f, q, v, d, wrap) => { const a = Math.floor(at * R), n = Math.min(Math.floor(d * R), wrap ? o.length : o.length - a), F = sieve(R).set(f, q), k = Math.exp(-6.2 / (d * R)); let e = v; for (let i = 0; i < n; i++) { o[(a + i) % o.length] += F.bp(nz()) * e * (i < 10 ? i / 10 : 1) * 2; e *= k; } };
const strike = (o, R, at, modes, v) => { for (const [f, a, d] of modes) ring(o, R, at, f * rnd(0.995, 1.005), a * v, d); };
/** a line through points [second, value] */
const line = (...p) => (t) => { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) return lerp(p[i - 1][1], p[i][1], (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p.at(-1)[1]; };
/** makes a loop without a seam from something that never repeats */
const loop = (R, sec, make) => { const n = Math.floor(R * sec), f = Math.floor(R * 0.25), d = new Float32Array(n), s = make(n + f); for (let i = 0; i < n; i++) d[i] = s[i + f]; for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = s[n + i] * Math.cos(k * 1.5708) + s[i] * Math.sin(k * 1.5708); } return d; };
const pinkish = () => { let a = 0, b = 0, d = 0; return () => { const w = nz(); a = 0.99765 * a + w * 0.0990460; b = 0.96300 * b + w * 0.2965164; d = 0.57000 * d + w * 1.0526913; return (a + b + d + w * 0.1848) * 0.16; }; };
const level = (o, rms) => { let s = 0; for (const x of o) s += x * x; const k = rms / Math.sqrt(s / o.length || 1); for (let i = 0; i < o.length; i++) o[i] *= k; return o; };
const peak = (o, R, v = 0.8, out = 0.03) => { let m = 1e-6; for (const x of o) m = Math.max(m, Math.abs(x)); const k = v / m, n = Math.floor(out * R); for (let i = 0; i < o.length; i++) o[i] *= k; for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; return o; };
const room = (R, sec) => new Float32Array(Math.floor(R * sec));

/** thin sheet, thick sheet and heavy hollow iron: how they ring */
const TIN = [[1, 1, 0.16], [1.59, 0.7, 0.13], [2.14, 0.55, 0.10], [2.92, 0.35, 0.08], [4.1, 0.2, 0.05]], DRUM = [[86, 1, 0.38], [179, 0.75, 0.55], [296, 0.5, 0.62], [433, 0.34, 0.46], [612, 0.22, 0.34], [887, 0.13, 0.26], [1240, 0.07, 0.18]];

// ---------- a voice: two folds that slap together, breath between them, and a mouth
/** o: len, f0 (line), rough [hertz, how much], shake (how unsteady), breath, loud (line), mouth: [[line of hertz, sharpness, loudness]...], drive, top */
function throat(R, o) {
  const d = room(R, o.len), M = o.mouth.map(() => sieve(R)), T = sieve(R).set(o.top, 0.6), T2 = sieve(R).set(o.top, 0.6), pk = pinkish(); let p = 0, h = 0, w = 0, w2 = 0, r = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / R; if (i % 64 === 0) o.mouth.forEach(([f, q], j) => M[j].set(f(t), q)); w = w * 0.996 + nz() * 0.05; w2 = w2 * 0.9994 + nz() * 0.012; const f = o.f0(t) * (1 + w * o.shake + w2 * o.shake * 0.8);
    p += f / R; h += f * 0.4985 / R; r += o.rough[0] * (1 + w2 * 0.6) / R; const g = (x) => { const u = x - Math.floor(x); return u < 0.62 ? Math.sin(u / 0.62 * Math.PI) ** 2 * (1 - u) * 2.2 - 0.62 : -0.62 - 0.6 * Math.exp(-(u - 0.62) * 26); };
    const fold = g(p) + 0.6 * g(h), air = pk() * o.breath * (0.5 + 0.5 * Math.max(0, fold)), am = 1 - o.rough[1] * (0.5 + 0.5 * Math.sin(r * TAU)) ** 2, x = Math.tanh((fold * 0.55 + air * 2.2) * o.drive) * am; let y = 0; o.mouth.forEach((m, j) => { y += M[j].bp(x) * m[2]; }); d[i] = T2.lp(T.lp(y)) * o.loud(t);
  } return d;
}
/** a combustion engine, turned a few times over: at these parts of a cycle it fires */
function motor(R, { cycle, turns, fire, f, d, tick }) {
  const n = Math.round(cycle * R) * turns, o = new Float32Array(n), C = n / turns / R;
  for (let k = 0; k < turns; k++) fire.forEach(([at, v], j) => { const t = (k + at + rnd(-0.004, 0.004)) * C + C, a = v * rnd(0.90, 1.08); f.forEach((h, m) => ring(o, R, t % (C * turns), h * (1 + 0.03 * j), a * [1, 0.55, 0.28][m], d[m], true)); burst(o, R, t % (C * turns), 420, 0.7, a * 0.16, 0.012, true); if (tick) { burst(o, R, (t + C * 0.09) % (C * turns), 2300, 1.6, tick * rnd(0.6, 1), 0.004, true); } }); return level(o, 0.1);
}

// ---------- what can be made. Loops first, then things that happen once
export const RATE = { white: 48000, pink: 48000, brown: 48000, pebbles: 48000, ticks: 48000, gate: 48000, ...slower };
export const MAKE = {
  white: (R) => loop(R, 5, (n) => Float32Array.from({ length: n }, nz)),
  pink: (R) => loop(R, 7, (n) => { const f = pinkish(); return Float32Array.from({ length: n }, f); }),
  brown: (R) => loop(R, 9, (n) => { const o = new Float32Array(n); let a = 0; for (let i = 0; i < n; i++) { a = a * 0.996 + nz() * 0.055; o[i] = a * 1.6; } return o; }),
  // little stones under a tyre: thousands of tiny knocks, each with its own pitch
  pebbles: (R) => loop(R, 4, (n) => { const o = new Float32Array(n), m = n / R * 210; for (let k = 0; k < m; k++) { const at = Math.floor(Math.random() * (n - 1200)), f = rnd(700, 3600), l = rnd(0.0015, 0.007) * R, v = Math.random() ** 3 * 0.55; for (let i = 0; i < l * 5 && at + i < n; i++) o[at + i] += v * Math.sin(i / R * f * TAU) * Math.exp(-i / l); } return o; }),
  ticks: (R) => loop(R, 1, (n) => { const o = new Float32Array(n); for (let k = 0; k * R / 22 < n; k++) { const at = Math.floor(k * R / 22); for (let i = 0; i < 260 && at + i < n; i++) o[at + i] += 0.5 * Math.sin(i / R * 4300 * TAU) * Math.exp(-i / 34); } return o; }),
  gate: (R) => loop(R, 1, (n) => { const o = new Float32Array(n); for (let k = 0; k * R / 24 < n; k++) for (const [off, v, f] of [[0, 0.7, 950], [0.016, 0.4, 1500]]) { const at = Math.floor((k / 24 + off) * R); for (let i = 0; i < 700 && at + i < n; i++) o[at + i] += v * (Math.random() * 0.7 + 0.5 * Math.sin(i / R * f * TAU)) * Math.exp(-i / 90) * (i < 20 ? i / 20 : 1); } for (let i = 0; i < n; i++) o[i] += 0.05 * Math.sin(i / R * 96 * TAU); return o; }),
  // a wheel in loose sand: grains, close together and dull
  sand: (R) => { const o = loop(R, 4, (n) => { const F = sieve(R).set(1500, 0.5), G = sieve(R).set(1.7, 0.7); return Float32Array.from({ length: n }, () => F.bp(nz()) * (0.5 + 7 * Math.abs(G.lp(nz())))); }); for (let k = 0; k < 2600; k++) ring(o, R, Math.random() * 4, rnd(900, 3000), Math.random() ** 3 * 0.5, rnd(0.002, 0.005), true); return level(o, 0.1); },
  // wet earth: it gives way, holds on and lets go
  mud: (R) => { const o = loop(R, 5, (n) => { const F = sieve(R).set(520, 0.5); return Float32Array.from({ length: n }, () => F.bp(nz()) * 0.35); }); for (let k = 0; k < 330; k++) { const f = rnd(150, 430); drop(o, R, Math.random() * 5, f, f * rnd(1.5, 2.6), Math.random() ** 2 * 0.9, rnd(0.018, 0.055), true); } for (let k = 0; k < 90; k++) burst(o, R, Math.random() * 5, rnd(700, 1500), 0.8, Math.random() ** 2 * 0.5, rnd(0.01, 0.04), true); return level(o, 0.1); },
  // steady rain on a street, every drop by itself on top of the many
  rain: (R) => { const o = loop(R, 7, (n) => { const F = sieve(R).set(2600, 0.35), f = pinkish(); return Float32Array.from({ length: n }, () => F.bp(nz() * 0.5 + f() * 2)); }); for (let k = 0; k < 3400; k++) { const f = rnd(1100, 4200); drop(o, R, Math.random() * 7, f, f * rnd(0.8, 1.25), Math.random() ** 5 * 1.1, rnd(0.003, 0.011), true, 0.06); } return level(o, 0.1); },
  // the same rain on the roof and the glass right behind him
  roof: (R) => { const o = room(R, 6); for (let k = 0; k < 300; k++) { const at = Math.random() * 6, v = Math.random() ** 3, f = rnd(260, 760); ring(o, R, at, f, v, rnd(0.02, 0.05), true); ring(o, R, at, f * 2.3, v * 0.35, 0.014, true); burst(o, R, at, 1900, 0.8, v * 0.22, 0.005, true); } return level(o, 0.1); },
  // thousands of insects in warm wet air. Three choirs that breathe at their own pace
  insects: (R) => {
    const L = 9, F = sieve(R).set(3900, 4.5), G = sieve(R).set(2870, 26), far = loop(R, L, (n) => Float32Array.from({ length: n }, () => G.bp(nz()))), o = loop(R, L, (n) => Float32Array.from({ length: n }, () => F.bp(nz()))), w = (k, i) => Math.sin(TAU * k * i / o.length);
    for (let i = 0; i < o.length; i++) { const cic = o[i] * (0.35 + 0.65 * Math.max(0, w(71 * L, i))) * (0.35 + 0.65 * (0.5 + 0.5 * w(2, i)) ** 2), trill = far[i] * Math.max(0, w(37 * L, i)) ** 2 * (0.5 + 0.5 * w(3, i + 9000)) * 1.5, low = far[i] * w(660 * L, i) * Math.max(0, w(24 * L, i)) ** 3 * Math.max(0, w(8, i)) ** 2 * 1.6; o[i] = cic * 1.4 + trill + low; } return level(o, 0.1);
  },
  // crickets in a meadow: the near one, some further off, and the whole field behind them
  night: (R) => {
    const L = 10, o = room(R, L), n = o.length; for (const [f, c, v, m] of [[4120, 17, 1, 3], [4390, 21, 0.5, 4], [3870, 14, 0.42, 3], [4530, 19, 0.24, 4], [4010, 23, 0.20, 3], [4250, 13, 0.16, 5]]) { const s = Math.random(); for (let k = 0; k < c; k++) { if (Math.random() < 0.12) continue; const at = (k + s + rnd(-0.03, 0.03) + 1) * L / c, a = v * rnd(0.75, 1); for (let j = 0; j < m; j++) { const b = Math.floor((at + j * 0.031) * R), l = Math.floor(0.017 * R); for (let i = 0; i < l; i++) o[(b + i) % n] += a * Math.sin(TAU * f * i / R) * Math.sin(Math.PI * i / l) ** 2 * (0.7 + 0.3 * j / m); } } }
    const F = sieve(R).set(3050, 9), far = loop(R, L, (m) => Float32Array.from({ length: m }, () => F.bp(nz()))); for (let i = 0; i < n; i++) o[i] += far[i] * (0.5 + 0.5 * Math.sin(TAU * 29 * i / R)) ** 2 * (0.6 + 0.4 * Math.sin(TAU * 2 * i / n)) * 0.45; return level(o, 0.1);
  },
  frogs: (R) => {
    const L = 13, o = room(R, L); for (let k = 0; k < 15; k++) { const at = Math.random() * L, v = Math.random() ** 1.6 * 0.8 + 0.08, kind = Math.random(); if (kind < 0.5) { const f = rnd(420, 820), m = 7 + Math.floor(Math.random() * 9), p = rnd(0.026, 0.040); for (let j = 0; j < m; j++) { ring(o, R, at + j * p, f * (1 + 0.012 * j), v * Math.sin(Math.PI * (j + 1) / (m + 1)), 0.032, true); ring(o, R, at + j * p, f * 2.02, v * 0.3, 0.018, true); } } else if (kind < 0.8) { const f = rnd(1250, 1700); for (let j = 0; j < 1 + (k % 3); j++) drop(o, R, at + j * rnd(0.42, 0.5), f, f * 1.16, v * 0.35, 0.13, true, 0.4); } else { const f = rnd(170, 240); for (let j = 0; j < 2; j++) { ring(o, R, at + j * 0.34, f, v * 0.9, 0.22, true); ring(o, R, at + j * 0.34, f * 2.9, v * 0.2, 0.09, true); } } } return level(o, 0.1);
  },
  drips: (R) => { const o = room(R, 8); for (let k = 0; k < 19; k++) { const at = Math.random() * 8, v = Math.random() ** 2 * 0.9 + 0.05, f = rnd(620, 1250); drop(o, R, at, f, f * rnd(1.5, 2.1), v, rnd(0.05, 0.10), true, 0.05); burst(o, R, at, 1700, 0.8, v * 0.14, 0.006, true); if (Math.random() < 0.4) drop(o, R, at + 0.09, f * 1.3, f * 2.2, v * 0.35, 0.05, true, 0.05); } return level(o, 0.1); },
  fire: (R) => { const o = loop(R, 7, (n) => { const f = pinkish(), F = sieve(R).set(230, 0.6), G = sieve(R).set(5, 0.7); return Float32Array.from({ length: n }, () => F.lp(f()) * (0.4 + 6 * Math.abs(G.lp(nz())))); }); for (let k = 0; k < 74; k++) { const at = Math.random() * 7, v = Math.random() ** 3 * 1.1; burst(o, R, at, rnd(900, 2900), 1.1, v, rnd(0.004, 0.014), true); ring(o, R, at, rnd(300, 900), v * 0.4, 0.012, true); } return level(o, 0.1); },
  // a rocket: air that tears
  blast: (R) => { const o = loop(R, 6, (n) => { const f = pinkish(), F = sieve(R).set(260, 0.5), G = sieve(R).set(8, 0.7); return Float32Array.from({ length: n }, () => F.lp(f()) * (0.7 + 7 * Math.abs(G.lp(nz())))); }); for (let k = 0; k < 520; k++) { const at = Math.floor(Math.random() * o.length), l = rnd(0.002, 0.009) * R, v = Math.random() ** 3 * 0.8; for (let i = 0; i < l * 4; i++) o[(at + i) % o.length] += v * (i < 5 ? i / 5 : 1) * (1 - i / l * 0.9) * Math.exp(-i / l); } return level(o, 0.1); },
  /** the jeep, at 1500 turns a minute */
  four: (R) => motor(R, { cycle: 0.08, turns: 26, fire: [[0, 1], [0.25, 0.88], [0.5, 0.97], [0.75, 0.84]], f: [96, 188, 410], d: [0.026, 0.014, 0.007], tick: 0.10 }),
  /** the motorcycle, at 2400: two cylinders that do not fire evenly */
  twin: (R) => motor(R, { cycle: 0.05, turns: 40, fire: [[0, 1], [0.375, 0.92]], f: [104, 212, 505], d: [0.024, 0.013, 0.006], tick: 0.13 }),

  // ---- once
  /** six tin cans go over, then roll away on gravel */
  spill: (R) => { const o = room(R, 3.6), F = sieve(R).set(1250, 0.7); [0.02, 0.17, 0.26, 0.41, 0.58, 0.74].forEach((t, i) => { const f = rnd(430, 720); [[0, 1], [0.17, 0.55], [0.29, 0.34], [0.36, 0.2], [0.41, 0.12]].forEach(([b, v]) => { strike(o, R, t + b * rnd(0.9, 1.15), TIN.map(([m, a, d]) => [f * m, a, d]), v * (1 - i * 0.07)); burst(o, R, t + b, 1500, 0.8, v * 0.5, 0.012); }); }); const e = line([0, 0], [0.5, 0.2], [1.3, 0.62], [3.5, 0]); for (let i = 0; i < o.length; i++) { const t = i / R; o[i] += F.bp(nz()) * e(t) * (0.45 + 0.35 * Math.sin(t * 21) + 0.2 * Math.sin(t * 33.7)) * 1.2; } return peak(o, R); },
  /** one reel, coming out of the grass and along the road */
  roll: (R) => { const o = room(R, 3.4), F = sieve(R).set(980, 0.8), e = line([0, 0], [0.5, 0.8], [1.6, 0.7], [3.3, 0]); for (let i = 0; i < o.length; i++) { const t = i / R; o[i] = F.bp(nz()) * e(t) * (0.5 + 0.38 * Math.sin(TAU * 2.6 * t) + 0.12 * Math.sin(TAU * 7.9 * t)); } for (let k = 0; k < 90; k++) { const t = Math.random() * 3; ring(o, R, t, rnd(900, 2600), Math.random() ** 3 * 0.6 * e(t), 0.012); if (k % 7 === 0) strike(o, R, t, TIN.map(([m, a, d]) => [610 * m, a, d * 1.4]), 0.12 * e(t)); } return peak(o, R); },
  /** caught: tin against a buckle, then into canvas */
  latch: (R) => { const o = room(R, 0.6); strike(o, R, 0.01, TIN.map(([m, a, d]) => [640 * m, a, d * 1.3]), 0.7); burst(o, R, 0.01, 1700, 0.8, 0.8, 0.012); burst(o, R, 0.12, 480, 0.6, 1, 0.09); ring(o, R, 0.12, 130, 0.9, 0.10); burst(o, R, 0.27, 2100, 1.2, 0.35, 0.010); ring(o, R, 0.27, 1480, 0.18, 0.03); return peak(o, R); },
  shutter: (R) => { const o = room(R, 0.34); burst(o, R, 0.005, 1500, 0.8, 0.8, 0.014); ring(o, R, 0.005, 310, 0.7, 0.035); burst(o, R, 0.052, 2500, 1, 0.65, 0.009); ring(o, R, 0.052, 880, 0.25, 0.02); burst(o, R, 0.150, 1900, 0.9, 0.55, 0.012); ring(o, R, 0.150, 250, 0.5, 0.04); return peak(o, R); },
  splice: (R) => { const o = room(R, 0.3); burst(o, R, 0.004, 900, 0.7, 0.9, 0.012); ring(o, R, 0.004, 170, 0.8, 0.06); for (let k = 1; k < 5; k++) burst(o, R, 0.02 + k * 0.0417, 1250, 1, 0.22 / k, 0.006); return peak(o, R); },
  /** the film catches in the gate, jumps a few hundred pictures ahead and runs on */
  stutter: (R) => { const o = room(R, 1.0); let t = 0.01, k = 0; for (const d of [0.042, 0.050, 0.068, 0.095, 0.105, 0.060, 0.050, 0.044, 0.042, 0.042, 0.042, 0.042, 0.042, 0.042]) { const v = 0.75 * Math.sin(Math.PI * (k + 1.5) / 16) ** 0.6; burst(o, R, t, 950, 0.8, v, 0.016); burst(o, R, t + 0.016, 1500, 0.9, v * 0.45, 0.010); ring(o, R, t, 180, v * 0.35, 0.03); t += d; k++; } burst(o, R, 0.33, 800, 0.6, 0.9, 0.02); ring(o, R, 0.33, 120, 0.9, 0.10); return peak(o, R); },
  tick: (R) => { const o = room(R, 0.12); ring(o, R, 0.002, 1320, 0.8, 0.012); burst(o, R, 0.002, 2300, 1, 0.3, 0.004); ring(o, R, 0.060, 1760, 0.6, 0.012); return peak(o, R); },
  /** a barrel is set down on hard ground */
  clank: (R) => { const o = room(R, 1.6); strike(o, R, 0.01, DRUM, 1); burst(o, R, 0.01, 700, 0.6, 0.8, 0.03); strike(o, R, 0.135, DRUM.map(([f, a, d]) => [f * 1.02, a, d * 0.8]), 0.38); burst(o, R, 0.135, 900, 0.6, 0.3, 0.02); burst(o, R, 0.05, 1500, 0.5, 0.10, 0.30); return peak(o, R); },
  /** a steel shutter goes up: 1.7 seconds from the first slat to the stop */
  roller: (R) => {
    const o = room(R, 2.6), F = sieve(R).set(3100, 0.6), hum = line([0, 0], [0.12, 1], [1.62, 1], [1.74, 0]); let t = 0.05, k = 0; while (t < 1.68) { const v = rnd(0.55, 1) * (0.75 + 0.25 * Math.sin(k * 0.9)); burst(o, R, t, rnd(850, 1350), 0.9, v, 0.018); ring(o, R, t, 312 + 9 * (k % 3), v * 0.5, 0.06); ring(o, R, t, 588 + 14 * (k % 4), v * 0.28, 0.045); if (k % 5 === 0) ring(o, R, t + 0.01, 1130, 0.12, 0.09); t += lerp(0.078, 0.047, smooth(0, 0.8, t)) * rnd(0.93, 1.07); k++; }
    let p = 0; for (let i = 0; i < o.length; i++) { const s = i / R; p += lerp(38, 52, smooth(0, 0.5, s)) / R; o[i] += hum(s) * (0.30 * Math.sin(TAU * p) + 0.22 * Math.sin(TAU * 2 * p + 0.4) + 0.10 * Math.sin(TAU * 5 * p)); } burst(o, R, 1.72, 520, 0.6, 1.3, 0.07); ring(o, R, 1.72, 74, 1.5, 0.30); strike(o, R, 1.72, [[312, 0.5, 0.4], [588, 0.3, 0.3], [905, 0.15, 0.22]], 1); for (let i = 0; i < o.length; i++) o[i] = F.lp(o[i]); return peak(o, R);
  },
  /** a coin finds its way down into the box */
  coin: (R) => { const o = room(R, 1.0); for (const [t, v, f] of [[0.01, 0.5, 1], [0.13, 0.42, 1.06], [0.20, 0.36, 0.97], [0.255, 0.3, 1.03], [0.42, 0.75, 0.9]]) { ring(o, R, t, 2380 * f, v * 0.55, 0.09); ring(o, R, t, 3790 * f, v * 0.22, 0.06); burst(o, R, t, 1500, 0.8, v * 0.6, 0.008); } ring(o, R, 0.42, 430, 0.6, 0.09); burst(o, R, 0.66, 700, 0.7, 0.9, 0.016); ring(o, R, 0.66, 165, 0.8, 0.06); return peak(o, R); },
  /** seven tonnes on one foot */
  stomp: (R) => { const o = room(R, 1.9); let p = 0; const F = sieve(R).set(150, 0.6), G = sieve(R).set(420, 0.6), e = line([0, 0], [0.012, 1], [0.12, 0.62], [0.75, 0.05], [1.2, 0]), b = line([0, 0], [0.01, 1], [0.10, 0.3], [0.5, 0]); for (let i = 0; i < o.length; i++) { const t = i / R; p += lerp(56, 25, smooth(0, 0.45, t)) / R; o[i] = Math.tanh(1.5 * Math.sin(TAU * p)) * e(t) * 0.9 + F.lp(nz()) * b(t) * 3.4 + G.bp(nz()) * b(t) * 0.7; } for (let k = 0; k < 70; k++) { const t = 0.06 + Math.random() ** 1.7 * 1.5; burst(o, R, t, rnd(500, 1700), 0.9, Math.random() ** 2 * 0.10 * (1.7 - t), 0.02); } return peak(o, R, 0.9, 0.2); },
  /** the big one, three seconds and a breath */
  roar: (R) => {
    const o = throat(R, { len: 4.3, f0: line([0, 40], [0.30, 62], [0.75, 84], [1.5, 76], [2.4, 58], [3.2, 34], [4.3, 25]), rough: [27, 0.62], shake: 0.30, breath: 0.85, drive: 2.3, top: 1500, loud: line([0, 0], [0.10, 0.22], [0.42, 0.9], [0.8, 1], [2.1, 0.86], [2.9, 0.42], [3.5, 0.14], [4.3, 0]), mouth: [[line([0, 120], [0.6, 235], [2.2, 210], [3.4, 110]), 2.2, 1.0], [line([0, 330], [0.6, 620], [2.0, 540], [3.4, 280]), 3.0, 0.62], [line([0, 900], [0.6, 1350], [2.4, 1150], [3.6, 700]), 3.0, 0.20]] });
    let p = 0; const e = line([0, 0], [0.45, 0.8], [2.0, 0.75], [3.4, 0]), G = sieve(R).set(26, 0.8); for (let i = 0; i < o.length; i++) { const t = i / R; p += line([0, 30], [0.8, 44], [3.4, 23])(t) / R; o[i] = o[i] * 1.0 + Math.sin(TAU * p) * e(t) * (0.35 + 6 * Math.abs(G.lp(nz()))) * 0.34; } return peak(o, R, 0.9, 0.3);
  },
  /** something with twelve metres of wing, high up */
  shriek: (R) => peak(throat(R, { len: 1.7, f0: line([0, 300], [0.10, 455], [0.34, 420], [0.58, 270], [0.70, 330], [0.82, 500], [1.12, 440], [1.6, 215]), rough: [58, 0.55], shake: 0.10, breath: 0.6, drive: 1.6, top: 2300, loud: line([0, 0], [0.07, 0.75], [0.34, 0.6], [0.56, 0.03], [0.68, 0.06], [0.82, 1], [1.15, 0.62], [1.62, 0]), mouth: [[line([0, 700], [0.15, 1020], [0.6, 740], [0.85, 1120], [1.6, 640]), 2.6, 1], [line([0, 1700], [0.9, 2050], [1.6, 1500]), 3.5, 0.32], [line([0, 420], [1.6, 380]), 2, 0.5]] }), R),
  /** the raptors call each other: short, hoarse, from the back of the throat */
  bark: (R) => { const o = room(R, 1.25), one = (at, f, len, v) => { const a = throat(R, { len, f0: line([0, f * 0.8], [len * 0.22, f * 1.25], [len, f * 0.55]), rough: [47, 0.6], shake: 0.12, breath: 0.55, drive: 1.8, top: 2100, loud: line([0, 0], [len * 0.12, 1], [len * 0.5, 0.7], [len, 0]), mouth: [[line([0, 520], [len * 0.3, 900], [len, 480]), 2.4, 1], [line([0, 1300], [len, 1500]), 3, 0.35]] }), s = Math.floor(at * R); for (let i = 0; i < a.length && s + i < o.length; i++) o[s + i] += a[i] * v; }; one(0.01, 250, 0.17, 0.8); one(0.24, 270, 0.15, 0.7); one(0.52, 235, 0.34, 1); one(0.93, 280, 0.13, 0.35); return peak(o, R); },
  /** a wet nose the width of a door, and a grumble behind it */
  snort: (R) => { const o = throat(R, { len: 1.6, f0: line([0, 62], [0.5, 50], [0.7, 70], [1.5, 40]), rough: [19, 0.5], shake: 0.16, breath: 0.5, drive: 1.6, top: 800, loud: line([0, 0], [0.12, 0.3], [0.5, 0.12], [0.72, 0.8], [1.05, 0.5], [1.55, 0]), mouth: [[line([0, 170], [1.6, 140]), 2, 1], [line([0, 420], [1.6, 340]), 3, 0.4]] }), F = sieve(R).set(560, 0.8), pk = pinkish(), e = line([0, 0], [0.04, 1], [0.20, 0.7], [0.36, 0], [0.58, 0], [0.64, 0.75], [0.90, 0.4], [1.15, 0]); let r = 0; for (let i = 0; i < o.length; i++) { const t = i / R; r += lerp(27, 17, t) / R; o[i] += F.bp(pk()) * e(t) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(r * TAU)) ** 2) * 2.6; } return peak(o, R); },
  /** the factory arm: up, across, down, and the brakes in between. It follows the movement in scrap-robots.js */
  servo: (R) => {
    const o = room(R, 4.2), F = sieve(R), go = (a, b, f0, f1, v) => { let p = 0; const s = Math.floor(a * R), n = Math.floor((b - a) * R); for (let i = 0; i < n && s + i < o.length; i++) { const k = i / n, q = Math.sin(Math.PI * k) ** 0.7, f = lerp(f0, f1, q); p += f / R; if (i % 64 === 0) F.set(500 + f * 3, 1.4); o[s + i] += v * q * (0.5 * Math.sin(TAU * p) + 0.26 * Math.sin(TAU * 2 * p + 1) + 0.12 * Math.sin(TAU * 3.01 * p) + 0.05 * Math.sin(TAU * 7 * p) + F.bp(nz()) * 0.42); } for (const [t, w] of [[a, 0.35], [b, 0.5]]) { burst(o, R, t, 900, 0.8, v * w, 0.014); ring(o, R, t, 210, v * w * 0.6, 0.05); } };
    burst(o, R, 0.02, 1100, 0.8, 0.5, 0.012); go(0.22, 0.98, 46, 58, 0.45); go(0.75, 1.85, 74, 172, 0.85); go(1.25, 3.05, 58, 128, 0.8); go(2.75, 3.75, 82, 150, 0.7); go(3.85, 4.15, 120, 190, 0.35); return peak(o, R);
  },
  /** current returns to a machine that has been dark for years */
  wake: (R) => { const o = room(R, 2.6), F = sieve(R), e = line([0, 0], [0.5, 0.55], [1.1, 0.42], [2.5, 0]); burst(o, R, 0.02, 1200, 0.8, 0.55, 0.010); ring(o, R, 0.02, 190, 0.5, 0.05); burst(o, R, 0.19, 1500, 0.8, 0.35, 0.008); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / R; p += lerp(41, 98, smooth(0.05, 1.3, t)) / R; o[i] += e(t) * (0.5 * Math.sin(TAU * p) + 0.3 * Math.sin(TAU * 2 * p) + 0.13 * Math.sin(TAU * 3 * p + 0.6)); } for (const [a, b, f0, f1, v] of [[0.85, 1.25, 110, 215, 0.30], [1.35, 1.95, 130, 260, 0.34], [2.0, 2.25, 120, 180, 0.2]]) { let q = 0; const s = Math.floor(a * R), n = Math.floor((b - a) * R); for (let i = 0; i < n; i++) { const k = Math.sin(Math.PI * i / n) ** 0.8; q += lerp(f0, f1, k) / R; if (i % 64 === 0) F.set(700 + k * 500, 1.5); o[s + i] += v * k * (Math.sin(TAU * q) * 0.6 + Math.sin(TAU * 2 * q) * 0.25 + F.bp(nz()) * 0.45); } } return peak(o, R); },
  /** the contactors of a tower crane, its big slow motor, and rope that takes the load */
  crane: (R) => { const o = room(R, 5.2), F = sieve(R).set(240, 0.8), e = line([0, 0], [0.35, 0], [1.4, 0.8], [3.4, 0.7], [5.1, 0]); for (const [t, v] of [[0.02, 1], [0.27, 0.7]]) { burst(o, R, t, 520, 0.6, v, 0.05); ring(o, R, t, 82, v, 0.24); strike(o, R, t, DRUM, v * 0.3); } let p = 0; for (let i = 0; i < o.length; i++) { const t = i / R; p += lerp(24, 47, smooth(0.35, 1.9, t)) / R; o[i] += e(t) * (0.42 * Math.sin(TAU * p) + 0.32 * Math.sin(TAU * 2 * p) + 0.16 * Math.sin(TAU * 4 * p) + 0.06 * Math.sin(TAU * 9 * p) + F.bp(nz()) * 0.8); } groan(o, R, 1.0, 1.9, 0.5, [208, 337, 512]); return peak(o, R); },
  creakA: (R) => { const o = room(R, 2.6); groan(o, R, 0.05, 1.9, 1, [243, 391, 655, 1010]); return peak(o, R); },
  creakB: (R) => { const o = room(R, 2.2); groan(o, R, 0.05, 0.8, 0.8, [318, 520, 874]); groan(o, R, 1.05, 0.7, 0.5, [296, 498, 830]); return peak(o, R); },
  /** two horns behind the lamp of an old motorcycle */
  horn: (R) => { const o = room(R, 0.95), F = sieve(R).set(1100, 0.9), G = sieve(R).set(1900, 0.6), e = line([0, 0], [0.018, 1], [0.50, 0.92], [0.60, 0], [0.95, 0]); let a = 0, b = 0; for (let i = 0; i < o.length; i++) { const t = i / R, s = 1 - 0.03 * Math.exp(-t * 40); a += 349 * s / R; b += 415 * s / R; const w = (p) => { const u = p - Math.floor(p); return Math.tanh(3 * Math.sin(TAU * u)) * 0.7 + Math.sin(TAU * 3 * u) * 0.2; }, x = (w(a) + w(b)) * e(t); o[i] = G.lp(x * 0.45 + F.bp(x) * 0.7); } return peak(o, R); },
};
/** metal under strain lets go in small steps: slowly, faster, slowly */
function groan(o, R, at, len, v, modes) { let t = 0; while (t < len) { const k = t / len, a = v * Math.sin(Math.PI * k) ** 0.8 * rnd(0.6, 1); modes.forEach((f, j) => ring(o, R, at + t, f * (1 + 0.10 * Math.sin(Math.PI * k)), a / (1 + j * 0.9), 0.10)); burst(o, R, at + t, modes[1], 1, a * 0.25, 0.012); t += 1 / lerp(17, 74, Math.sin(Math.PI * k) ** 1.5) * rnd(0.85, 1.15); } }
/** an echo with no particular place: it must be as fast as the device plays */
export function echo(R) { const n = Math.floor(R * 3.6), o = [0, 1].map(() => { const x = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++) { const k = i / n, a = lerp(0.35, 0.86, k); l = l * a + nz() * (1 - a); x[i] = l * (1 - k) ** 3 * Math.min(1, i / 300); } return x; }); return o; }
Object.assign(MAKE, wolf, water, band, film);
export { ring, drop, sieve, burst, room, line, peak, throat, strike };
export const make = (name) => { const R = RATE[name] ?? 32000; return { R, d: MAKE[name](R) }; };
