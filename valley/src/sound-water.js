// Water that is ridden through. make: raw material by name (see sound-make.js); cues: things that happen once (see sound-cues.js).
import { drop, sieve, burst, room, line, peak } from './sound-make.js';
const rnd = (a, b) => a + Math.random() * (b - a), nz = () => Math.random() * 2 - 1, any = (n) => Math.floor(Math.random() * n);
/** what makes water sound like water: small pockets of air that close with a short, rising tone. Big ones are low and slow */
const bubble = (o, R, at, f, v) => drop(o, R, at, f, f * rnd(1.15, 1.7), v, Math.min(0.16, 42 / f) * rnd(0.7, 1.3), false, 0.06);
/** torn water: noise through a moving hole, gusty. f: hertz over time, loud: over time, rough: how much it flutters */
function rush(o, R, f, q, loud, rough) { const A = sieve(R), B = sieve(R); let g = 0, s = 0; for (let i = 0; i < o.length; i++) { const t = i / R; if (i % 32 === 0) { A.set(f(t), q); B.set(f(t) * 2.3, q * 1.2); } g = g * 0.9965 + nz() * 0.075; s = s * 0.95 + nz() * 0.2; const n = nz(); o[i] += (A.bp(n) + B.bp(n) * 0.42) * loud(t) * Math.max(0.05, 1 + g * rough + s * rough * 0.35); } }
/** a wheel hits the water: the blow, the sheet that tears, the drops that come down again */
function splash(R, k) {
  const o = room(R, 1.9); rush(o, R, line([0, 700], [0.05, 1700 * k], [0.35, 2500 * k], [1.0, 3300 * k], [1.9, 3600]), 0.55, line([0, 0], [0.012, 0.9], [0.09, 1], [0.32, 0.50], [0.75, 0.17], [1.3, 0.05], [1.85, 0]), 0.75);
  rush(o, R, line([0, 150], [0.12, 260], [0.5, 190]), 0.9, line([0, 0], [0.01, 1.5], [0.12, 0.9], [0.38, 0.22], [0.8, 0]), 0.4);
  for (let i = 0; i < 26; i++) bubble(o, R, 0.03 + Math.random() ** 1.6 * 0.6, rnd(210, 720), rnd(0.10, 0.34) * (1 - i / 40)); for (let i = 0; i < 70; i++) { const t = 0.28 + Math.random() ** 1.3 * 1.3; bubble(o, R, t, rnd(700, 2700), rnd(0.02, 0.10) * (1.7 - t)); if (i % 3 === 0) burst(o, R, t, rnd(2600, 5200), 0.8, 0.10 * (1.7 - t), 0.012); } return peak(o, R, 0.8, 0.12);
}
/** a wheel or a leg going on through it */
function wade(R) { const o = room(R, 0.62), a = rnd(0.08, 0.16); rush(o, R, line([0, 420], [a, 1050], [0.3, 1500], [0.6, 900]), 0.6, line([0, 0], [a, 1], [0.24, 0.62], [0.42, 0.22], [0.60, 0]), 0.9); for (let i = 0; i < 13; i++) bubble(o, R, rnd(0.02, 0.46), rnd(260, 980), rnd(0.10, 0.36)); for (let i = 0; i < 9; i++) bubble(o, R, rnd(0.12, 0.52), rnd(1100, 2600), rnd(0.03, 0.10)); return peak(o, R, 0.8, 0.10); }
/** one drop from a leaf into a pool */
function plink(R) { const o = room(R, 0.34), f = rnd(760, 1500); burst(o, R, 0.004, 3400, 0.8, 0.16, 0.006); drop(o, R, 0.012, f, f * rnd(1.5, 2.0), 0.8, rnd(0.05, 0.09), false, 0.05); if (Math.random() < 0.6) drop(o, R, rnd(0.09, 0.14), f * 1.25, f * 2.1, 0.28, 0.05, false, 0.05); return peak(o, R, 0.7, 0.05); }
/** a small stream over stones; it swells and fades so that one piece flows into the next */
function brook(R) { const o = room(R, 3.3); rush(o, R, line([0, 620], [1.2, 760], [2.2, 560], [3.3, 680]), 0.5, () => 0.10, 0.5); for (let i = 0; i < 230; i++) { const t = rnd(0, 3.15), low = Math.random() < 0.35; bubble(o, R, t, low ? rnd(330, 620) : rnd(620, 1900), (low ? 0.34 : 0.17) * Math.random() ** 1.8); } const n = o.length, f = Math.floor(R * 1.0); for (let i = 0; i < f; i++) { const k = Math.sin(i / f * Math.PI / 2); o[i] *= k; o[n - 1 - i] *= k; } return peak(o, R, 0.8, 0.02); }
export const make = { splash0: (R) => splash(R, 1), splash1: (R) => splash(R, 0.84), wade0: wade, wade1: wade, wade2: wade, wade3: wade, plink0: plink, plink1: plink, plink2: plink, brook0: brook, brook1: brook };
let side = 1, n = 0;
export const cues = {
  /** gain: how fast, 0..1; deep: the stream, not a puddle */
  splash(S, o) { const [k, pan] = S.spot(o, 12), g = k * (o.gain ?? 1); side = -side; S.play('splash' + any(2), { v: (o.deep ? 0.52 : 0.26) * g, pan: pan * 0.5 + side * 0.18, rate: (o.deep ? 0.90 : 1.16) * rnd(0.95, 1.06), top: 1500 + 6000 * g }); if (o.deep) S.play('splash' + any(2), { v: 0.12 * g, pan: -pan * 0.5, rate: 0.8, top: 1500, at: 0.05, to: S.far }); },
  /** wheels on their way through; with a place: somebody else's feet */
  wade(S, o) { const [k, pan] = o.foot ? S.spot(o, 13) : [1, 0], g = k * (o.gain ?? 1); side = -side; S.play('wade' + (n = (n + 1) % 4), { v: (o.foot ? 0.30 : 0.23) * g, pan: o.foot ? pan : side * 0.32, rate: (o.foot ? 0.86 : 0.88 + 0.022 * Math.min(14, o.speed ?? 6)) * rnd(0.92, 1.09), top: 1300 + 5200 * g }); },
  plink(S, o) { const [k, pan] = S.spot(o, 9); S.play('plink' + any(3), { v: 0.055 * k * (o.gain ?? 1), pan, rate: rnd(0.82, 1.24), top: 5200 }); S.play('plink' + any(3), { v: 0.020 * k * (o.gain ?? 1), pan: -pan * 0.4, rate: rnd(0.8, 1), top: 2200, at: 0.03, to: S.far }); },
  brook(S, o) { const [k, pan] = S.spot(o, 16); S.play('brook' + (n & 1), { v: 0.13 * Math.max(k, 0.2) * (o.gain ?? 1), pan: pan * 0.6, rate: rnd(0.94, 1.05), top: 900 + 4600 * (o.gain ?? 1) }); n++; },
};
