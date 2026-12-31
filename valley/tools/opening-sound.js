// The three pieces of sound for the opening that are made beforehand, played by the ride's own orchestra (src/sound-band.js) and a few trumpets that only exist here.
//   fanfare  far too grand for a text nobody reads: the tune of the valley, 100 beats a minute. It climbs to a last great chord, and just before that the cursor clicks (src/crawl.js)
//   away     the click, the rest of the text flying off, the camera sinking onto the glass
//   title    the letters light up, the flight goes between them into the star, white
// Runs in a browser on the dev page: (await import('/tools/opening-sound.js')).render('fanfare')  ->  { rate, L, R }
import { Sound } from '/src/sound.js'; import { bow, brass, drum, stroke } from '/src/sound-band.js'; import { THEME } from '/src/sound-music.js';   // sound.js first: the others lean on it
const TAU = Math.PI * 2, RATE = 44100, rnd = (a, b) => a + Math.random() * (b - a), nz = () => Math.random() * 2 - 1, hz = (n) => 440 * 2 ** ((n - 69) / 12), hill = (f, c, w) => Math.exp(-((Math.log2(f / c) / w) ** 2));
/** the next note of the chord that lies at least a third below */
const under = (n, chord) => Math.max(...chord.flatMap((q) => [q - 12, q, q + 12]).filter((q) => q <= n - 3));
export const HIT = 2.6, BEAT = 0.6, BAR = 4 * BEAT;                        // the first great chord; the click comes 11.6 s after it, 0.4 s before the last one
/** four trumpets on one long D: bright, hardly any vibrato, a little apart */
function trumpets(R) { const f = hz(74), n = Math.floor(R * 3.2), fade = Math.floor(R * 0.4), d = new Float32Array(n), s = new Float32Array(n + fade); for (let p = 0; p < 4; p++) { const N = 2048, T = new Float32Array(N + 1); for (let h = 1; h * f < 11000; h++) { const x = h * f, a = (0.30 + 0.9 * hill(x, 1250, 0.75) + 0.75 * hill(x, 2500, 0.6)) / h ** 0.35 / (1 + (x / 5200) ** 3) * rnd(0.75, 1.25), ph = Math.random() * TAU; for (let i = 0; i <= N; i++) T[i] += a * Math.sin(TAU * h * i / N + ph); }
  const c = 1 + rnd(-5, 5) / 1200 * Math.LN2, r = rnd(4.8, 5.6), o = Math.random() * 6; let x = Math.random() * N; for (let i = 0; i < s.length; i++) { const t = i / R; x += f * c * (1 + 0.0016 * Math.sin(TAU * r * t + o)) * N / R; if (x >= N) x -= N; const j = x | 0; s[i] += T[j] + (T[j + 1] - T[j]) * (x - j); } }
  for (let i = 0; i < n; i++) d[i] = s[i + fade]; for (let i = 0; i < fade; i++) { const k = i / fade * Math.PI / 2; d[n - fade + i] = s[n + i] * Math.cos(k) + s[i] * Math.sin(k); } let e = 0; for (const x of d) e += x * x; const k = 0.2 / Math.sqrt(e / n); return d.map((x) => x * k); }
/** bronze: a hundred tones that fit nowhere, and air */
function cymbal(R) { const n = Math.floor(R * 3.6), d = new Float32Array(n); for (let q = 0; q < 110; q++) { const f = 320 * 2 ** rnd(0, 4.9), a = rnd(0.3, 1) / Math.sqrt(f / 800), p = Math.random() * TAU, k = rnd(1.1, 2.0) + f / 5200; for (let i = 0; i < n; i++) d[i] += a * Math.sin(TAU * f * i / R + p) * Math.exp(-i / R * k); } let l = 0; for (let i = 0; i < n; i++) { const w = nz(); l += (w - l) * 0.35; d[i] = d[i] * 0.02 + (w - l) * 0.20 * Math.exp(-i / R * 2.6) * Math.min(1, i / R * 500); } for (let i = 0; i < R * 0.3; i++) d[n - 1 - i] *= i / (R * 0.3); return d; }
/** a small drum with wires underneath */
function snare(R) { const n = Math.floor(R * 0.32), d = new Float32Array(n); let l = 0, m = 0; for (let i = 0; i < n; i++) { const t = i / R, w = nz(); l += (w - l) * 0.55; m += (w - m) * 0.09; d[i] = (l - m) * 0.62 * Math.exp(-t * 19) + 0.5 * Math.sin(TAU * (188 * t + 1.6 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * 34); } return d; }
const kettle = (note) => (R) => { const n = Math.floor(R * 2.0), d = new Float32Array(n), f = hz(note); for (const [m, a, k] of [[1, 1, 2.3], [1.5, 0.62, 3.0], [1.98, 0.40, 3.8], [2.44, 0.24, 5], [2.9, 0.12, 7]]) for (let i = 0; i < n; i++) { const t = i / R; d[i] += a * Math.sin(TAU * f * m * (t + 0.0016 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * k); } for (let i = 0; i < R * 0.05; i++) d[i] += nz() * 0.5 * Math.exp(-i / R * 90); return d.map((x) => x * 0.42); };
const click = (R) => { const n = Math.floor(R * 0.2), d = new Float32Array(n); for (const [at, v, f] of [[0.002, 1, 2300], [0.088, 0.62, 2900]]) for (let i = Math.floor(at * R); i < n; i++) { const t = i / R - at; d[i] += v * (Math.sin(TAU * f * t) * Math.exp(-t * 620) * 0.7 + Math.sin(TAU * 410 * t) * Math.exp(-t * 210) * 0.55 + nz() * Math.exp(-t * 1500) * 0.6); } return d; };
const OWN = { trumpets, cymbal, snare, d2: kettle(38), a1: kettle(33), click };

function desk(sec) {
  const c = new OfflineAudioContext(2, Math.ceil(sec * RATE), RATE), S = new Sound(); S.on = true; S.start(c); S.score.update = () => {}; S.out.gain.cancelScheduledValues(0); S.out.gain.setValueAtTime(0.85, 0); for (const n in OWN) { const d = OWN[n](RATE), b = new AudioBuffer({ numberOfChannels: 1, length: d.length, sampleRate: RATE }); b.copyToChannel(Float32Array.from(d), 0); S.B[n] = b; }
  const bus = S.gain(1, S.under), dry = S.gain(1, S.out); bus.tune = dry.tune = true;
  const one = (name, t, v, { rate = 1, top = 16000, pan = 0, to = bus, len } = {}) => { const k = S.shot(to, { t, pan, v, tune: true }); k.noise(name, 0, len ?? S.B[name].duration / rate, k.filter('lowpass', top, 0.5, k.out), { rate }); k.done(); };
  /** the trumpets: tongue, a bright start, then a little less */
  const tpt = (n, t, len, v, pan = 0.1) => { const k = S.shot(bus, { t, pan, tune: true }), g = k.gain(0, k.out), l = k.filter('lowpass', 1500, 0.6, g), T = k.t; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.035); g.gain.linearRampToValueAtTime(v * 0.78, T + 0.16); g.gain.setValueAtTime(v * 0.78, T + Math.max(0.17, len - 0.03)); g.gain.setTargetAtTime(0, T + Math.max(0.17, len - 0.03), 0.055); l.frequency.setValueAtTime(1300, T); l.frequency.linearRampToValueAtTime(9000, T + 0.05); l.frequency.linearRampToValueAtTime(5600, T + 0.22); k.noise('trumpets', 0, len + 0.35, l, { rate: 2 ** ((n - 74) / 12), loop: true, from: rnd(0, 2.5) }); k.done(); };
  /** the cymbal, stroked louder and louder until t */
  const swell = (t, sec, v) => { for (let a = 0; a < 1; a += 0.085 / sec) one('cymbal', t - sec + a * sec, v * 0.30 * a ** 2.4, { top: 3000 + 9000 * a, len: Math.min(3.4, (1 - a) * sec + 0.7) }); };
  const roll = (name, t, sec, v, o) => { for (let a = 0; a < 1; a += 0.058 / sec) one(name, t - sec + a * sec + rnd(0, 0.006), v * (0.12 + 0.88 * a ** 2) * rnd(0.85, 1.1), o); };
  /** air that rushes by: from, over, to in hertz */
  const rush = (t, sec, v, f, { q = 0.8, pan = [0, 0], peak = 0.6, name = 'pink' } = {}) => { const k = S.shot(bus, { t }), p = k.add(c.createStereoPanner()), g = k.gain(0, p), l = k.filter('bandpass', f[0], q, g), T = k.t; p.connect(k.out); p.pan.setValueAtTime(pan[0], T); p.pan.linearRampToValueAtTime(pan[1], T + sec); g.gain.setValueAtTime(0, T); g.gain.setValueCurveAtTime(Float32Array.from({ length: 65 }, (_, i) => { const a = i / 64; return v * (a < peak ? (a / peak) ** 2.2 : ((1 - a) / (1 - peak)) ** 1.6); }), T, sec); l.frequency.setValueAtTime(f[0], T); l.frequency.exponentialRampToValueAtTime(f[1], T + sec * peak); l.frequency.exponentialRampToValueAtTime(f[2], T + sec); k.noise(name, 0, sec + 0.02, l, { loop: true, from: rnd(0, 5) }); k.done(); };
  return { c, S, bus, dry, one, tpt, swell, roll, rush };
}
const MADE = {
  fanfare() {
    const sec = HIT + 7 * BAR + 1.5, D = desk(sec), { S, bus, one, tpt, swell, roll } = D, at = (b, s = 0) => HIT + b * BAR + s * BEAT;
    // out of nothing: one low note, and everybody takes a breath
    for (const [n, v] of [[26, 0.070], [38, 0.095], [45, 0.050], [50, 0.030]]) bow(S, n, 0.02, HIT - 0.12, v, bus, { rise: HIT - 0.2, fall: 0.25, from: 90, to: n < 40 ? 420 : 900 }); swell(HIT, 1.1, 0.9); roll('d2', HIT, 0.75, 0.30, { top: 1800 });
    const ROOT = [38, 35, 31, 33, 33, 38, 31], MID = [[57, 62, 66], [59, 62, 66], [59, 62, 67], [57, 61, 64], [57, 61, 64], [57, 62, 66], [59, 62, 67]], TUNE = [THEME[0], THEME[1], THEME[2], [[0, 69], [1, 71], [2, 73], [3, 69]], null, [[0, 78], [2, 76], [3, 74]], THEME[6]];
    for (let b = 0; b < 7; b++) {
      const T = at(b), top = b === 5, last = b === 4, r = ROOT[b]; if (b === 0 || top) { one('cymbal', T, 0.80); drum(S, T, 0.62, bus, { size: 1, open: 3000 }); } else if (b === 2) one('cymbal', T, 0.42, { top: 12000 });
      for (const [n, v] of [[r, 0.115], [r + 12, 0.085]]) bow(S, n, T, BAR * 0.96, v, bus, { rise: 0.05, fall: 0.35, from: 500, to: 900 }); brass(S, r + 12, T, BAR * 0.94, 0.120, bus, { rise: 0.06, fall: 0.3, from: 500, to: 1500, pan: -0.2 }); MID[b].forEach((n, j) => { brass(S, n, T, BAR * 0.94, last ? 0.055 : 0.070, bus, { rise: last ? BAR * 0.8 : 0.07, fall: 0.3, from: 500, to: last ? 2400 : 1700, pan: [-0.4, -0.1, 0.25][j] }); bow(S, n + 12, T, BAR * 0.97, last ? 0.040 : 0.030, bus, { rise: last ? BAR * 0.9 : 0.1, fall: 0.4, from: 700, to: 3600, pan: [0.4, 0, -0.4][j] }); });
      if (TUNE[b]) for (const [i, [s, n]] of TUNE[b].entries()) { const len = ((TUNE[b][i + 1]?.[0] ?? 4) - s) * BEAT * 0.93; tpt(n, at(b, s), len, 0.235); tpt(under(n, MID[b]), at(b, s), len, 0.120, -0.25); brass(S, n - 12, at(b, s), len, 0.120, bus, { rise: 0.05, fall: 0.2, from: 700, to: 2300, pan: -0.15 }); bow(S, n + 12, at(b, s), len, 0.085, bus, { rise: 0.06, fall: 0.25, from: 1200, to: 5200, pan: 0.3 }); }
      // the last bar before the great chord: everybody on the note that leans, three to a beat, louder and louder, and the violins run upwards
      if (last) { for (let j = 0; j < 12; j++) { const a = j / 11; tpt([69, 69, 69, 69, 71, 71, 71, 71, 73, 73, 73, 76][j], at(b, j / 3), BEAT / 3 * 0.72, 0.110 + 0.130 * a); } [57, 59, 61, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83].forEach((n, j) => { stroke(S, n, at(b, j / 4), 0.060 + 0.006 * j, bus, { len: 0.14, open: 3000 + 160 * j, pan: 0.35 }); stroke(S, n + 12, at(b, j / 4), 0.030 + 0.003 * j, bus, { len: 0.12, open: 4200, pan: 0.2 }); }); roll('snare', T + BAR, BAR, 0.42, { top: 9000, pan: 0.15 }); roll('a1', T + BAR, BAR * 0.85, 0.42, { top: 2200 }); swell(T + BAR, 1.7, 1.1); continue; }
      // a parade: small drum, kettles left right left right, strings galloping
      for (const [s, v] of [[0, 1], [1, 0.62], [1.5, 0.45], [1.75, 0.45], [2, 0.85], [3, 0.62], [3.25, 0.38], [3.5, 0.5], [3.75, 0.55]]) one('snare', at(b, s), 0.27 * v, { pan: 0.15, top: 8500 }); for (const s of [0, 1, 2, 3]) one(s % 2 ? 'a1' : 'd2', at(b, s), (s ? 0.24 : 0.36), { top: 2400, pan: -0.1, rate: b === 1 || b === 2 ? (s % 2 ? 1 : 2 ** ((r - 38 + (r < 33 ? 12 : 0)) / 12)) : 1 });
      for (let j = 0; j < 8; j++) for (const q of j % 2 ? [0, 0.25] : [0]) stroke(S, MID[b][[0, 2, 1, 2][j % 4]], at(b, j / 2 + q), 0.075 * (j % 2 ? 0.7 : 1), bus, { len: 0.10, open: 2600, pan: -0.3 });
    }
    return D;
  },
  away() {
    const D = desk(8), { S, bus, dry, one, swell, rush } = D, G = 2.35; one('click', 0, 0.55, { to: dry }); rush(0.05, 1.15, 0.85, [260, 3600, 5200], { peak: 0.62, q: 0.7 }); rush(0.10, 1.0, 0.45, [900, 5200, 7000], { peak: 0.66, q: 1.1 });
    // the camera sinks: something very large goes by quite close
    rush(0.55, 2.7, 0.95, [90, 210, 110], { peak: 0.52, q: 0.6 }); rush(0.7, 2.3, 0.30, [300, 900, 380], { peak: 0.50, q: 0.8, pan: [0.3, -0.3] });
    drum(S, G - 0.02, 0.50, bus, { size: 1, open: 700 }); drum(S, G, 0.30, bus, { size: 1, open: 300 }); for (const [n, v] of [[26, 0.105], [38, 0.115], [45, 0.050], [50, 0.030]]) bow(S, n, G - 0.75, 3.0, v, bus, { rise: 0.95, fall: 2.6, from: 90, to: n < 40 ? 480 : 1100 }); brass(S, 38, G - 0.1, 1.7, 0.060, bus, { rise: 0.35, fall: 2.4, to: 620 });
    // glass
    for (const [n, t, v] of [[86, 0, 0.020], [93, 0.09, 0.015], [98, 0.21, 0.010], [100, 0.46, 0.006]]) for (const [m, a] of [[1, 1], [2.76, 0.22]]) S.tone(hz(n) * m, G + t, 4.4 / m, v * a, bus, { attack: 0.012, pan: rnd(-0.5, 0.5) });
    return D;
  },
  title() {
    const D = desk(10.5), { S, bus, one, swell, roll, rush } = D, W = 5.9, L = 1.0;      // white; the light on the letters
    rush(0.0, 1.7, 0.42, [120, 420, 160], { peak: 0.60, q: 0.6 }); swell(L + 0.25, 1.1, 0.40); drum(S, L, 0.62, bus, { size: 1, open: 1300 }); one('d2', L, 0.40, { top: 1500 });
    for (const [n, v] of [[26, 0.115], [38, 0.125], [45, 0.075], [50, 0.060]]) bow(S, n, L - 0.45, 2.7, v, bus, { rise: 0.75, fall: 1.4, from: 160, to: n < 40 ? 700 : 1700 }); for (const [n, v, p] of [[38, 0.100, 0], [50, 0.120, -0.2], [57, 0.105, 0.2], [62, 0.090, -0.1]]) brass(S, n, L - 0.12, 2.1, v, bus, { rise: 0.55, fall: 1.2, from: 260, to: 2100, pan: p }); for (const n of [86, 93, 98]) S.tone(hz(n), L + 0.1 + (n - 86) * 0.02, 3.6, 0.010, bus, { attack: 0.03, pan: (n - 92) / 14 });
    // the flight: the words go by on both sides, the star swallows everything
    rush(2.7, 1.9, 0.60, [170, 900, 260], { peak: 0.50, q: 0.7, pan: [-0.2, -0.95] }); rush(2.7, 1.9, 0.60, [170, 900, 260], { peak: 0.50, q: 0.7, pan: [0.2, 0.95] }); rush(3.5, 3.3, 0.85, [150, 2600, 900], { peak: 0.73, q: 0.5 });
    for (const [n, v, t] of [[38, 0.120, 2.8], [45, 0.080, 2.8], [57, 0.060, 3.2], [62, 0.060, 3.6], [69, 0.050, 4.0], [74, 0.045, 4.4], [81, 0.030, 4.8]]) bow(S, n, t, W - t, v, bus, { rise: W - t - 0.05, fall: 2.2, from: 260, to: n < 50 ? 900 : 4200, end: 500, pan: (n % 5 - 2) * 0.2 }); for (const [n, v] of [[50, 0.110], [57, 0.110], [62, 0.100], [69, 0.080]]) brass(S, n, 3.9, W - 3.9, v, bus, { rise: W - 3.95, fall: 1.5, from: 280, to: 2400, end: 300, pan: (n - 60) / 40 }); roll('d2', W, 2.1, 0.34, { top: 1500 }); swell(W, 1.9, 0.85);
    // white: only light is left, and it is the major chord
    drum(S, W, 0.34, bus, { size: 1, open: 900 }); for (const [n, v] of [[50, 0.060], [57, 0.045], [66, 0.040], [69, 0.030], [74, 0.026]]) bow(S, n, W, 1.5, v, bus, { rise: 0.12, fall: 3.2, from: 900, to: 1700, end: 260, pan: (n % 4 - 1.5) * 0.25 });
    return D;
  },
};
/** only to compare: what plays afterwards, src/sound-opening.js */
MADE.after = () => { const c = new OfflineAudioContext(2, 58 * RATE, RATE), S = new Sound(); S.on = true; S.stage = 'load'; S.start(c); clearInterval(S.clock); S.out.gain.cancelScheduledValues(0); S.out.gain.setValueAtTime(0.85, 0); const o = S.opening; o.write(o.next, o.bar++); for (let k = 0; k < 200 && (o.next < 57 || o.q.length); k++) { o.run(0, o.next < 57 ? 58 : 60); if (o.next > 57) { while (o.q.length) o.q.shift()[1](); } } return { c }; };
export const names = Object.keys(MADE);
export async function render(name) { const D = MADE[name](), o = await D.c.startRendering(); return { rate: RATE, L: o.getChannelData(0), R: o.getChannelData(1) }; }
