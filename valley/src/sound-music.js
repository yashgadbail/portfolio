// The small piece of music that rides along. A felt piano, bowed and blown chords; every world has its own harmony, but it is always the same few hands playing. Written bar by bar, so it never repeats itself.
import { clamp, lerp, smooth } from './noise.js';
const hz = (n) => 440 * 2 ** ((n - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
const BOW = Object.assign([[1, 0.5, -6], [1, 0.5, 5]], { saw: true }), SWELL = Object.assign([[1, 0.45, -8], [1, 0.45, 7], [2, 0.2, 3]], { saw: true }), PIPE = [[0.5, 0.35, 0], [1, 0.5, -2], [2, 0.32, 2], [3, 0.12, 0], [4, 0.10, 3]];
// ---------- chords: the lowest note, and what lies above it
const VALLEY = [[38, [57, 62, 64, 66, 69]], [35, [54, 59, 62, 66, 69]], [31, [55, 59, 62, 66, 71]], [33, [57, 59, 62, 64, 69]], [30, [54, 57, 62, 64, 69]], [31, [55, 59, 62, 64, 71]], [28, [55, 59, 62, 64, 67]], [33, [52, 57, 61, 64, 69]]], TUNE = [62, 64, 66, 69, 71, 74, 76, 78, 81];
const OCEAN = [[33, [57, 60, 64]], [31, [55, 59, 64]], [29, [57, 60, 65]], [26, [57, 62, 65]], [33, [60, 64, 69]], [28, [59, 64, 67]], [29, [60, 65, 69]], [31, [59, 62, 67]]];
const DESERT = [[38, [57, 62, 64]], [36, [55, 62, 64]], [34, [57, 62, 65]], [31, [58, 62, 65]], [38, [57, 60, 65]], [29, [57, 60, 64]], [34, [53, 60, 62]], [33, [52, 57, 62]]];
const JUNGLE = [[28, [52, 55, 59, 66]], [28, [52, 57, 61, 64]], [31, [50, 55, 59, 66]], [33, [52, 57, 60, 64]], [28, [52, 55, 62, 67]], [36, [52, 55, 59, 64]], [30, [52, 57, 61, 64]], [35, [50, 54, 59, 64]]];
const SCRAP = [[33, [57, 60, 64, 71]], [29, [57, 60, 64, 69]], [36, [55, 60, 64, 67]], [31, [55, 59, 62, 69]], [26, [53, 57, 60, 64]], [29, [57, 60, 65, 67]], [33, [55, 60, 64, 69]], [31, [55, 60, 62, 67]]];
const CITY = [[35, [54, 57, 61, 62]], [31, [54, 57, 59, 62]], [28, [55, 59, 62, 66]], [30, [52, 57, 59, 64]], [35, [54, 57, 62, 66]], [26, [54, 57, 61, 64]], [31, [54, 59, 62, 69]], [30, [52, 58, 61, 64]]];
/** the tune itself, over the eight chords of the valley: [beat, note]. Whole only at the very end; before that he hears pieces of it */
export const THEME = [[[0, 66], [1.5, 69], [3, 71]], [[0, 74], [2.5, 73]], [[0, 71], [1.5, 74], [3, 69]], [[0, 69], [2, 64]], [[0, 66], [1.5, 73], [3, 71]], [[0, 71], [1, 69], [2.5, 67]], [[0, 67], [1.5, 71], [3, 76]], [[0, 74], [1.5, 73], [3, 69]]], UNDER = [[62, 61], [59, 62], [62, 66], [61, 59], [57, 61], [62, 59], [59, 64], [64, 61]];
/** the chord that carries him through the hole in the road, by the world on the other side */
const OVER = { valley: [38, 50, 57, 62, 66], ocean: [45, 52, 57, 64], desert: [38, 45, 57, 62, 64], jungle: [40, 47, 55, 59, 66], scrap: [33, 45, 57, 60, 64], city: [35, 47, 54, 61, 62], cinema: [43, 50, 59, 62, 69] };
/** how loud the piece is in each world */
const LOUD = { valley: 0.94, ocean: 0.85, desert: 0.92, jungle: 0.80, scrap: 0.92, city: 0.92, cinema: 1.0 };

/** the eight chords of a world */
export const book = (world) => ({ ocean: OCEAN, desert: DESERT, jungle: JUNGLE, scrap: SCRAP, city: CITY })[world] ?? VALLEY;

export class Score {
  constructor(S) { this.S = S; this.i = 0; this.next = 0; this.q = []; this.chord = VALLEY[0]; this.world = 'valley'; this.end = false; }
  // ---------- the players
  /** a felt piano: soft hammer, few overtones. Two strings that are not quite in tune with each other; the filter takes the overtones away first */
  felt(n, t, v, len = 3.2, to) {
    const f = hz(n), k = this.S.shot(to ?? this.S.music, { t }), g = k.gain(0, k.out), l = k.filter('lowpass', Math.min(3800, f * 5), 0.7, g); t = k.t; l.frequency.setValueAtTime(Math.min(3800, f * 5), t); l.frequency.exponentialRampToValueAtTime(Math.min(1500, f * 1.8), t + len * 0.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.009); g.gain.exponentialRampToValueAtTime(Math.max(1e-5, v * 0.0015), t + len);
    const c = this.S.c, W = (this.wood ??= [[0, 1, 0.05, 0.08], [0, 0.4, 0.23, 0.01]].map((a) => c.createPeriodicWave(new Float32Array(4), Float32Array.from(a), { disableNormalization: true }))); W.forEach((w, i) => { k.osc('sine', f * (i ? 1.0014 : 1), 0, len + 0.02, l).setPeriodicWave(w); }); k.done(); return k;
  }
  /** bowed or blown, depending on `stops` (which overtones, how loud) */
  pad(ns, t, len, v, stops, bright = 900, rise = 0.35) { const k = this.S.shot(this.S.music, { t }), l = k.filter('lowpass', bright), g = k.gain(0, k.out); t = k.t; l.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * rise); g.gain.setValueAtTime(v, t + len * 0.72); g.gain.linearRampToValueAtTime(0, t + len * 1.22); const by = {}; for (const n of ns) for (const [m, a, d] of stops) { const o = k.osc(stops.saw ? 'sawtooth' : 'sine', hz(n) * m, 0, len * 1.25, (by[a] ??= k.gain(a, l))); o.detune.value = d; } k.done(); }
  /** a string that is plucked far away, on the stage in the sunflowers */
  pluck(n, t, v, len, to) { const f = hz(n), k = this.S.shot(to, { t }), l = k.filter('lowpass', f * 6, 1.2), g = k.gain(0, k.out); t = k.t; l.connect(g); l.frequency.setValueAtTime(Math.min(3200, f * 6), t); l.frequency.exponentialRampToValueAtTime(f * 1.6, t + len * 0.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(v * 0.002, t + len); k.osc('sawtooth', f, 0, len + 0.02, k.gain(0.5, l)); k.osc('triangle', f * 1.002, 0, len + 0.02, k.gain(0.7, l)); k.done(); }
  // ---------- the page: notes wait here until just before they sound, so that no single picture has to pay for a whole bar
  at(t, f) { const q = this.q; let i = q.length; while (i && q[i - 1][0] > t) i--; q.splice(i, 0, [t, f]); }
  note(n, t, v, len, to) { this.at(t, () => this.felt(n, t, v, len, to)); }
  hold(ns, t, len, v, stops, bright, rise) { this.at(t, () => this.pad(ns, t, len, v, stops, bright, rise)); }
  /** he rides into another world: what was still to come is torn off, one chord carries him over */
  cross(to, t) { this.q.length = 0; this.pad(OVER[to] ?? OVER.valley, t + 0.3, 3.4, 0.10, SWELL, 1700, 0.68); this.next = t + 4.2; this.fresh(to); }
  fresh(to) { this.world = to; this.i = 0; this.end = false; this.at_ = 4; }
  /** he is suddenly somewhere else */
  jump(to, t) { this.q.length = 0; this.next = t + 1.2; this.fresh(to); }
  /** once for every picture of a film scene */
  film(q, t) { if (this.S.c) this.S.moods.at(t); }
  credits(t) { if (this.end) return; this.end = true; this.i = 0; this.q.length = 0; this.next = t + 0.7; }
  update(g, t) {
    const n = g.cross.now, S = this.S; S.to(S.music.gain, LOUD[this.world] * (1 - 0.6 * S.duck) * (S.talk ? 0.42 : 1), S.talk ? 0.15 : 0.5);
    if (S.opening?.on || S.scene && !S.moods.calm) { /* somebody else is playing */ } else if (!n || n.t > 5) { if (this.next < t - 0.1) this.next = t + 0.1; while (this.next < t + 0.6) { const w = this[this.world] ? this.world : 'valley'; this.next += this[w](g, this.next, this.i++); } }
    for (let k = 0; k < 6 && this.q.length && this.q[0][0] < t + (k ? 0.12 : 0.45); k++) this.q.shift()[1]();      // one a picture, more only if it is getting late
  }
  // ---------- the worlds. Each writes one bar at T and says how long it is
  valley(g, T, i) {
    const S = 60 / 74, [root, ch] = (this.chord = VALLEY[i % 8]), part = Math.floor(i / 8) % 3, len = S * 4, j = (d = 0.018) => rnd(0, d); if (i % 8 === 0) this.sings = Math.random() < 0.6; this.stage(g, T, S, root, ch);
    if (part < 2) this.hold([root, root + 12, ch[1], ch[3]], T, len, 0.021, BOW, 640); else if (i % 2 === 0) this.hold([root + 12, ch[2]], T, len * 2, 0.017, BOW, 560); if (part === 2 && i % 2) return len;
    this.note(root + 12, T + j(), 0.085, 4.2); const order = pick([[0, 2, 1, 3, 2, 4], [0, 1, 2, 4, 3, 1], [1, 3, 2, 4, 3, 2]]), at = [0.5, 1, 1.5, 2, 2.5, 3.25]; order.forEach((k, a) => { if (part !== 1 && a > 3 && Math.random() < 0.5) return; this.note(ch[k] + (part === 1 ? 12 : 0) * (k > 2), T + at[a] * S + j(), rnd(0.030, 0.052), 2.6); });
    if (part === 1 && this.sings) for (const [b, n] of THEME[i % 8]) this.note(n + 12 * (n < 66), T + b * S + j(), rnd(0.060, 0.080), 3.6); else if (part === 1 || Math.random() < 0.3) this.wander(TUNE, T, S, pick([[0, 1.5, 3], [0, 2], [0.5, 2, 3], [1, 2.5]]), 0.055, 0.080); return len;
  }
  /** a line that finds its own way through a scale */
  wander(scale, T, S, beats, v0, v1, len = 3.6) { let m = clamp(this.at_ ?? 4, 0, scale.length - 1); for (const b of beats) { m = clamp(m + pick([-2, -1, -1, 1, 1, 2]), 0, scale.length - 1); this.note(scale[m], T + b * S + rnd(0, 0.018), rnd(v0, v1), len); } this.at_ = m; }
  /** sound check on the open stage: the same chords, played by a band that is not there yet */
  stage(g, T, S, root, ch) { const L = this.S.sides?.stage; if (!L?.on) return; const to = L.in, B = (b, f) => this.at(T + b * S, () => f(T + b * S)); for (const b of [0, 2.5]) B(b, (t) => { this.S.tone(64, t, 0.20, 0.55, to, { slide: 41 }); }); B(2, (t) => this.S.puff(t, 0.16, 0.20, 1900, 1500, to, 0, 0.6)); for (const b of [0, 1.5, 3]) B(b, (t) => this.pluck(root + (b === 3 ? 19 : 12), t, 0.26, 1.1, to)); for (const [b, k] of [[0.5, 1], [1, 2], [1.75, 3], [2.5, 2], [3.25, 4]]) if (Math.random() < 0.85) B(b, (t) => this.pluck(ch[k], t, 0.12, 1.5, to)); }
  ocean(g, T, i) {
    const heat = clamp(g.ocean?.k ?? 0, 0, 1), [root, ch] = (this.chord = OCEAN[i % 8]), len = lerp(5.2, 3.6, heat); this.hold([root, root + 12, ...ch], T, len, 0.034 + 0.030 * heat, PIPE, 700 + 1500 * heat, 0.4); if (heat > 0.55) this.hold(ch.map((n) => n + 12), T, len, 0.022 * smooth(0.5, 1, heat), PIPE, 2600, 0.45);
    const n = Math.round(lerp(4, 8, heat)); for (let k = 0; k < n; k++) { if (heat < 0.2 && k % 2) continue; const p = ch[[0, 1, 2, 1][k % 4]] + 12 * (heat > 0.5 && k % 4 === 2 ? 2 : 1); this.note(p, T + k * len / n + rnd(0, 0.015), lerp(0.036, 0.070, heat) * (k ? 0.8 : 1), 2.8); } return len;
  }
  /** the red desert: much air between few notes. While the rocket climbs, the chords open */
  desert(g, T, i) {
    const up = g.cross.worlds?.desert?.lift ?? 0, big = smooth(1, 6, up) * smooth(34, 20, up), S = 1.0, len = 6.4, [root, ch] = (this.chord = DESERT[i % 8]); this.hold([root, root + 7, root + 12], T, len, 0.030 + 0.012 * big, PIPE, 520 + 700 * big, 0.45); if (i % 2 || big > 0.2) this.hold(ch.slice(1), T + 0.8, len - 0.8, 0.013 + 0.016 * big, BOW, 720 + 700 * big, 0.5);
    this.note(root + 12, T, 0.060, 5.2); if (i % 4 === 1) [[1, 62], [2.5, 65], [4, 67], [5.2, 69]].forEach(([b, n]) => this.note(n, T + b * S + rnd(0, 0.03), rnd(0.050, 0.066), 5)); else this.wander([62, 64, 65, 69, 72, 74, 76, 77], T, S, pick([[1.5, 4], [2], [1, 3.5, 5]]), 0.040, 0.058, 5); return len;
  }
  /** the jungle: five slow beats, low down, somebody walking carefully. When something heavy is near, only the lowest are left */
  jungle(g, T, i) {
    const S = 60 / 68, len = S * 5, [root, ch] = (this.chord = JUNGLE[i % 8]), still = this.S.quiet > T; this.hold([root + 12, ch[1], ch[2]], T, len, still ? 0.012 : 0.022, BOW, still ? 300 : 470, 0.45); for (const [b, v] of [[0, 0.080], [1.5, 0.046], [3, 0.062]]) this.note(root + 12, T + b * S + rnd(0, 0.015), v, 2.4); if (still) return len;
    for (const [b, k] of pick([[[2, 1], [2.5, 2], [4, 3]], [[0.5, 2], [2, 3], [3.5, 1]], [[2, 2], [4, 1]]])) this.note(ch[k] + (k === 3 ? 12 : 0), T + b * S + rnd(0, 0.02), rnd(0.032, 0.046), 3); if (i % 8 === 2 || i % 8 === 5) [[1, 67], [2.5, 71], [4, 69]].forEach(([b, n]) => this.note(n, T + b * S, rnd(0.040, 0.052), 4)); return len;
  }
  /** the yard: a small clockwork of piano notes, and with every robot that wakes one more hand */
  scrap(g, T, i) {
    const w = g.cross.worlds?.scrap, k = clamp(Math.max((w?.count ?? 0) / 8, (w?.up ?? 0) > 1 ? 1 : 0), 0, 1), S = 60 / 76, len = S * 4, [root, ch] = (this.chord = SCRAP[i % 8]); this.hold(k > 0.45 ? [root, root + 12, ch[1], ch[2]] : [root + 12, ch[1]], T, len, 0.017 + 0.011 * k, BOW, 480 + 520 * k); if (k > 0.8) this.hold([ch[2] + 12, ch[1] + 12], T, len, 0.010, BOW, 1100, 0.5);
    this.note(root + 12, T, 0.066 + 0.018 * k, 3.6); const n = 8, O = [0, 2, 1, 2, 0, 2, 1, 3]; for (let b = 0; b < n; b++) if (b % 2 === 0 || Math.random() < 0.25 + 0.7 * k) this.note(ch[O[b]] + (b === 7 ? 12 : 0), T + b * S / 2, (b % 4 ? 0.026 : 0.036) * (1 + 0.35 * k), 1.5); if (k > 0.3 && i % 2 === 0 || i % 4 === 3) this.wander([64, 67, 69, 71, 72, 74, 76], T, S, pick([[0, 2.5], [1, 3], [0, 1.5, 3]]), 0.045 + 0.02 * k, 0.062 + 0.02 * k, 3.4); return len;
  }
  /** the wet city at night: chords a little behind the beat, a low bow, more of it the higher the street rises */
  city(g, T, i) {
    const b0 = smooth(0.3, 2.9, g.cross.worlds?.city?.bend ?? 0), S = 60 / 63, len = S * 4, [root, ch] = (this.chord = CITY[i % 8]); this.hold([root, root + 12, ch[0]], T, len, 0.020 + 0.012 * b0, BOW, 420 + 800 * b0); if (b0 > 0.15) this.hold([ch[1] + 12, ch[3] + 12], T, len, 0.015 * b0, BOW, 1300, 0.6);
    this.note(root + 12, T, 0.070, 3.8); this.note(root + 19, T + 2.5 * S, 0.036, 2.6); for (const k of [1, 2, 3]) this.note(ch[k], T + 1.04 * S + k * 0.022, 0.034, 3.2); if (Math.random() < 0.6) for (const k of [0, 2]) this.note(ch[k], T + 3.05 * S + k * 0.02, 0.024, 2.4); if (i % 2) this.wander([66, 69, 71, 73, 74, 78], T, S, pick([[0.5, 2], [2.5, 3.5], [1.5]]), 0.040, 0.058, 4.2); return len;
  }
  /** the last evening. First only a few notes under the crickets; with the credits the whole tune, twice, and then it goes home */
  cinema(g, T, i) {
    const S = 60 / 66, len = S * 4, k = i % 8, [root, ch] = (this.chord = VALLEY[k]), j = () => rnd(0, 0.016), pass = this.end ? Math.floor(i / 8) : -1;
    if (pass < 0 || pass > 2) { if (i % 2 === 0) this.hold([root + 12, ch[1], ch[2]], T, len * 2, 0.018, BOW, 560); this.note(root + 12, T, 0.056, 4.4); for (const [b, q] of pick([[[1, 1], [2, 3]], [[1.5, 2], [2.5, 4]], [[2, 2]]])) this.note(ch[q], T + b * S + j(), rnd(0.030, 0.042), 3.4); if (i % 4 < 2) for (const [b, n] of THEME[k]) if (b < 3) this.note(n, T + b * S + j(), 0.046, 4); return len; }
    const full = pass === 1 ? 1 : pass === 2 ? 0.45 : 0.35; this.hold([root, root + 12, ch[1], ch[3]], T, len, 0.022 + 0.011 * full, BOW, 680 + 620 * full); this.note(root + 12, T, 0.085, 4.6); if (full > 0.4) this.note(root, T, 0.050, 4.8);
    [0, 2, 1, 3, 2, 4, 3].forEach((q, a) => { if (pass === 0 && a % 2 || pass === 2 && a > 3) return; this.note(ch[q], T + (0.5 + a * 0.5) * S + j(), rnd(0.032, 0.046), 2.8); }); for (const [b, n] of THEME[k]) { this.note(n, T + b * S + j(), 0.080 + 0.012 * full, 4.2); if (pass === 1) this.note(n + 12, T + b * S + j(), 0.034, 3.2); }
    if (pass === 1) UNDER[k].forEach((n, a) => this.hold([n], T + a * len / 2, len / 2, 0.026, BOW, 1250, 0.4)); if (pass === 1) this.hold(ch.slice(2, 4).map((n) => n + 12), T, len, 0.011, SWELL, 1900, 0.5); return len;
  }
}
