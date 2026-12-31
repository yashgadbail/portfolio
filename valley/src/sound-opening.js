// The music while he waits: from the first touch, through the loading film and the title, until he rides.
// It starts as one breath of low strings and a slow pulse and is whole after about a minute. What the horns play is the tune of the valley itself, in minor while the film is out in the dark, in major once the valley is there.
// Written bar by bar in the speed of the valley, so the valley can take over on any beat. After the first hundred seconds the parts come back in another order and in other hands each time.
import { bow, brass, drum, stroke } from './sound-band.js';
import { THEME } from './sound-music.js';
const BEAT = 60 / 74, BAR = BEAT * 4, rnd = (a, b) => a + Math.random() * (b - a), any = (L, not) => { const l = L.filter((x) => x !== not); return l[Math.floor(Math.random() * l.length)]; };
// ---------- eight chords: the lowest note, three in the middle, two above
const DARK = [[38, [57, 62, 65], [69, 76]], [34, [58, 62, 65], [69, 74]], [31, [58, 62, 67], [69, 74]], [33, [57, 60, 64], [67, 72]], [29, [57, 60, 65], [67, 72]], [31, [58, 62, 65], [70, 74]], [34, [58, 62, 67], [70, 74]], [33, [57, 62, 64], [69, 74]]];
const LIGHT = [[38, [57, 62, 66], [69, 76]], [35, [59, 62, 66], [69, 74]], [31, [59, 62, 66], [69, 74]], [33, [57, 62, 64], [69, 71]], [30, [57, 62, 66], [69, 74]], [31, [59, 62, 67], [71, 74]], [28, [59, 64, 67], [71, 78]], [33, [57, 61, 64], [69, 73]]];
const DUSK = [[[0, 65], [1.5, 69], [3, 72]], [[0, 74], [2.5, 72]], [[0, 70], [1.5, 74], [3, 69]], [[0, 69], [2, 64]], [[0, 65], [1.5, 72], [3, 70]], [[0, 70], [1, 69], [2.5, 67]], [[0, 67], [1.5, 70], [3, 74]], [[0, 74], [1.5, 73], [3, 69]]];
/** how strong each part is, from its first bar to its last */
const GROW = { breath: [0.95, 1.15], rise: [1.0, 1.55], theme: [1.45, 1.55], peak: [1.38, 1.48], bells: [1.05, 1.15], far: [1.1, 1.25], walk: [1.1, 1.55], cello: [1.15, 1.6], answer: [1.4, 1.5], dawn: [1.45, 1.5] };
const SPOKE = [0, 3, 6, 8, 11, 14];                                       // where the sixteenths lean: three, three, two

export class Opening {
  constructor(S) { this.S = S; this.on = true; this.bar = 0; this.light = false; this.q = []; this.L = []; this.k = 1; this.kind = null; this.bus = S.gain(1, S.under); this.bus.tune = true; this.next = S.c.currentTime + 0.12; this.zero = this.next; this.form = ['breath', 'rise', 'theme', 'peak']; }
  at(t, f) { const q = this.q; let i = q.length; while (i && q[i - 1][0] > t) i--; q.splice(i, 0, [t, f]); }
  keep(k) { if (k) this.L.push(k); }
  // ---------- the players
  bow(n, t, len, v, o) { v *= this.k; this.at(t, () => this.keep(bow(this.S, n, t + rnd(0, 0.02), len, v, this.bus, o))); }
  horn(n, t, len, v, o) { v *= this.k; this.at(t, () => this.keep(brass(this.S, n, t + rnd(0, 0.02), len, v, this.bus, o))); }
  tick(n, t, v, o) { v *= this.k; this.at(t, () => this.keep(stroke(this.S, n, t + rnd(0, 0.008), v, this.bus, o))); }
  hit(t, v, o) { v *= this.k; this.at(t, () => this.keep(drum(this.S, t, v, this.bus, o))); }
  felt(n, t, v, len = 4) { v *= Math.min(1.15, this.k); this.at(t, () => this.keep(this.S.score.felt(n, t + rnd(0, 0.02), v, len, this.bus))); }
  // ---------- once in a while: whatever has to sound before `now + far`. While the ride is loading the page can stand still for seconds, so there it looks far ahead
  run(now, far) {
    if (!this.on) { if (now > this.gone) { this.bus.disconnect(); this.S.opening = null; } return; } if (this.next < now - 0.2) { this.next = now + 0.1; this.zero = this.next; }
    while (this.next < now + far) { this.write(this.next, this.bar++); this.next += BAR; } for (let k = 0; k < 40 && this.q.length && this.q[0][0] < now + (k > 2 && far < 4 ? 0.5 : far); k++) this.q.shift()[1](); if (this.L.length > 80) this.L = this.L.filter((k) => !k.over);
  }
  /** the film has flown into the light, the valley lies there */
  land() { if (this.light || !this.on) return; this.light = true; if (this.bar > 11) { this.form = ['dawn', 'theme']; this.bar = 64; this.kind = null; } }
  /** which part comes next: after a big one it breathes, after that it climbs again, and never twice the same way in a row */
  part() { const n = this.form.shift(); if (n) return n; const L = this.last ??= {}, p = { rest: ['bells', 'far'], lift: ['walk', 'cello'], full: ['theme', 'peak', 'answer'] }, a = (L.rest = any(p.rest, L.rest)), b = (L.lift = any(p.lift, L.lift)), c = any(p.full, L.full), d = (L.full = any(p.full, c)); this.form = [b, c, d]; return a; }
  write(T, b) {
    const i = b % 8; if (i === 0 || !this.kind) this.kind = this.part(); const [root, mid, top] = (this.light ? LIGHT : DARK)[i], tune = (this.light ? THEME : DUSK)[i], k = i / 7; this.k = GROW[this.kind][0] + (GROW[this.kind][1] - GROW[this.kind][0]) * k; this.S.score.chord = [root, [...mid, ...top]];
    const low = (v, to = 520, n = root) => { this.bow(n, T, BAR, v, { rise: 0.9, fall: 1.4, from: 180, to }); this.bow(n + 12, T, BAR, v * 0.62, { rise: 1.1, fall: 1.4, from: 240, to: to * 1.5, pan: 0.2 }); };
    const pad = (v, to = 900) => mid.forEach((n, j) => this.bow(n, T, BAR, v, { rise: 1.3, fall: 1.5, from: 320, to, pan: [-0.45, 0.1, 0.4][j] })), high = (v, to = 1900) => top.forEach((n, j) => this.bow(n, T, BAR, v, { rise: 1.7, fall: 1.6, from: 600, to, pan: j ? -0.4 : 0.35 }));
    const sing = (who, v, up = 0, o = {}) => tune.forEach(([s, n], j) => { const e = tune[j + 1]?.[0] ?? 4; this[who](n + up, T + s * BEAT, (e - s) * BEAT * 0.96, v, who === 'horn' ? { rise: 0.22, fall: 0.55, from: 300, to: 1150, ...o } : { rise: 0.30, fall: 0.7, from: 500, to: 2000, ...o }); });
    const eight = (v) => [0, 7, 12, 7, 0, 7, 12, 7].forEach((s, j) => this.tick(root + 12 + s, T + j * BEAT / 2, v * (j % 4 ? 0.62 : 1), { len: 0.20, open: 1300 + 900 * k, pan: j % 2 ? 0.25 : -0.2 }));
    const sixteen = (v) => { for (let j = 0; j < 16; j++) { const s = SPOKE.indexOf(j), up = s < 0 ? 0 : [0, 7, 12, 0, 12, 7][s]; this.tick(root + 12 + up, T + j * BEAT / 4, v * (s < 0 ? 0.42 : 1), { len: 0.11, open: s < 0 ? 1500 : 3800, pan: s < 0 ? 0.22 : -0.15 }); } };
    const pulse = (v) => { this.hit(T, v, { size: 1, open: 700 }); this.hit(T + 2 * BEAT, v * 0.6, { size: 0.9, open: 560 }); }, drums = (v, more) => { for (const [s, a, z] of [[0, 1, 1], [1.5, 0.50, 0.72], [2.5, 0.62, 0.86], ...(more ? [[0.75, 0.30, 0.45], [2, 0.42, 0.72], [3.25, 0.34, 0.45], [3.5, 0.46, 0.6]] : [])]) this.hit(T + s * BEAT, v * a, { size: z, open: 3200, pan: z < 0.6 ? 0.3 : z < 0.8 ? -0.25 : 0 }); if (i === 7) for (let j = 0; j < 6; j++) this.hit(T + (2.5 + j / 4) * BEAT, v * (0.22 + j * 0.10), { size: 0.7 - j * 0.03, open: 1800, pan: j % 2 ? 0.3 : -0.3 }); };
    const dots = (v) => { this.felt(top[i % 2], T + BEAT * [0.5, 2, 1, 2.5][i % 4], v); if (i % 2) this.felt(mid[2] + 12, T + BEAT * 3, v * 0.7); }, call = (v, up = 0) => [[0, root + 19], [1, root + 24], [2, root + 26]].forEach(([s, n]) => { while (n < 55) n += 12; this.horn(n + up, T + s * BEAT, (s === 2 ? 1.9 : 0.95) * BEAT, v, { rise: 0.25, fall: 1.0, from: 280, to: 1400 }); });
    const P = {
      // almost nothing. The strings breathe twice on one note, then there is a heart, then the first chords over a bass that does not move
      breath: () => {
        if (i === 0 || i === 2) { const v = i ? 0.090 : 0.050; this.bow(38, T, BAR * 1.7, v, { rise: BAR * 1.15, fall: 2.4, from: 90, to: i ? 640 : 460 }); this.bow(26, T, BAR * 1.7, v * 0.8, { rise: BAR * 1.15, fall: 2.4, from: 80, to: 300 }); this.bow(45, T + 0.6, BAR * 1.55, v * 0.55, { rise: BAR, fall: 2.4, from: 120, to: i ? 900 : 620, pan: 0.25 }); }
        if (i === 1) this.hit(T + 2 * BEAT, 0.07, { size: 1, open: 420 }); if (i > 1) pulse(0.06 + 0.024 * i); if (i > 3) { low(0.050 + 0.006 * i, 600, 38); mid.forEach((n, j) => this.bow(n, T, BAR, 0.016 + 0.004 * i, { rise: 1.6, fall: 1.6, from: 300, to: 900 + 90 * i, pan: [-0.45, 0.1, 0.4][j] })); this.felt(top[0], T + BEAT * [2, 1][i % 2], 0.060); }
      },
      rise: () => { low(0.088 + 0.02 * k, 700); pad(0.030 + 0.016 * k, 1500 + 500 * k); eight(0.070 + 0.065 * k); pulse(0.26); if (i < 4) dots(0.055); else sing('horn', 0.080 + 0.012 * (i - 4), 0, { to: 1100 }); if (i > 5) this.hit(T + 3.5 * BEAT, 0.16, { size: 0.7, open: 1400 }); },
      theme: () => { low(0.108, 900); pad(0.054, 2300); sixteen(0.125 + 0.025 * k); drums(0.40 + 0.08 * k, i > 3); sing('horn', 0.145, 0, { to: 1700 }); if (i > 3) { sing('bow', 0.055, 0, { to: 3000, pan: -0.3 }); high(0.020, 2900); } },
      peak: () => { low(0.115, 1000); pad(0.064, 2900); sixteen(0.160); drums(0.56, true); sing('bow', 0.100, tune[0][1] < 72 ? 12 : 0, { to: 5400, pan: -0.25 }); sing('bow', 0.070, 0, { to: 4400, pan: 0.3 }); [mid[0], mid[2]].forEach((n, j) => this.horn(n, T + j * 2 * BEAT, 1.95 * BEAT, 0.130, { rise: 0.7, to: 2000 })); high(0.022, 3200); },
      // after a big part. The first of them is his piano, the second somebody far off
      bells: () => { low(0.070, 520); if (i % 2 === 0) pulse(0.20); if (i > 1) for (const [s, n] of tune) this.felt(n + (n < 66 ? 12 : 0), T + s * BEAT, 0.085, 4.4); mid.slice(0, 2).forEach((n, j) => this.bow(n, T, BAR, 0.024, { rise: 1.6, fall: 1.6, from: 300, to: 1100, pan: j ? 0.4 : -0.4 })); if (i === 7) this.hit(T + 3 * BEAT, 0.20, { size: 0.9, open: 900 }); },
      far: () => { if (i % 2 === 0) { this.bow(38, T, BAR * 1.8, 0.075, { rise: BAR, fall: 2, from: 110, to: 560 }); call(0.070 + 0.010 * i); } high(0.024, 2300); dots(0.060); pulse(0.15); },
      // on the way up
      walk: () => { low(0.095, 700); eight(0.095 + 0.055 * k); pulse(0.27); const O = [0, 2, 1, 2, 0, 2, 1, 2]; for (let j = 0; j < 8; j++) if (j % 2 === 0 || i > 3) this.felt((O[j] === 0 ? mid[0] : O[j] === 1 ? top[0] : mid[2]) + (i > 5 ? 12 : 0), T + j * BEAT / 2, 0.048 - 0.012 * (j % 2), 2.4); pad(0.032 + 0.018 * k, 1500 + 600 * k); if (i > 5) call(0.095); },
      cello: () => { low(0.090, 620); sing('bow', 0.125, -12, { rise: 0.35, from: 350, to: 1700, pan: 0.2 }); sixteen(0.055 + 0.065 * k); pad(0.024 + 0.022 * k, 1400 + 600 * k); pulse(0.28); if (i > 3) high(0.014 + 0.004 * (i - 4), 2400); },
      // horns ask, strings answer
      answer: () => { low(0.110, 950); sixteen(0.140); drums(0.48, i % 2 === 1); pad(0.050, 2200); if (i % 2 === 0) call(0.145); else { sing('bow', 0.095, tune[0][1] < 70 ? 12 : 0, { to: 5000, pan: -0.25 }); sing('bow', 0.070, 0, { to: 4000, pan: 0.3 }); } if (i > 5) high(0.022, 3000); },
      // the white clears: the same tune, in the light
      dawn: () => { if (i === 0) this.hit(T, 0.42, { size: 1, open: 1500 }); low(0.125, 850); pad(0.056, 2300); high(0.024 + 0.006 * k, 3000); sing('horn', 0.135, 0, { to: 1700 }); if (i > 1) eight(0.080 + 0.070 * k); if (i > 1) pulse(0.24); if (i > 3) sing('bow', 0.060, 0, { to: 3000, pan: -0.3 }); },
    }; P[this.kind]();
  }
  /** he rides. On the next beat but one the waiting is over: one chord leans forward, and the valley's own piece begins with its first note where that chord comes home */
  leave() {
    if (!this.on) return; this.on = false; const S = this.S, t = S.c.currentTime, much = Math.min(1, (t - this.zero) / 24), g = this.bus.gain, M = S.score; this.q.length = 0; if (much < 0.12) { g.setTargetAtTime(0, t, 0.25); this.gone = t + 3; this.stop(t + 0.1); M.next = t + 0.6; M.fresh('valley'); return; }
    const T = this.zero + Math.ceil((t + 0.95 - this.zero) / BEAT) * BEAT, L = T - t, w = 0.45 + 0.55 * much, on = S.gain(0.9, S.under); on.tune = true; this.stop(T - 0.03); g.setTargetAtTime(0, T - 0.04, 0.5); this.gone = T + 7;
    [[33, 0.10], [45, 0.085], [57, 0.055], [62, 0.052], [64, 0.045]].forEach(([n, v], j) => bow(S, n, t + 0.02, L - 0.04, v * w, on, { rise: L * 0.9, fall: 0.45, from: 260, to: 1300, pan: (j - 2) * 0.2 })); for (const n of [57, 64]) brass(S, n, t + 0.05, L - 0.08, 0.070 * w, on, { rise: L * 0.9, fall: 0.4, to: 1200 });
    [[38, 0.125], [50, 0.080], [57, 0.052], [62, 0.052], [66, 0.050], [69, 0.034]].forEach(([n, v], j) => bow(S, n, T, 2.2, v * w, on, { rise: 0.16, fall: 4.2, from: 700, to: 1250, end: 260, pan: (j - 2.5) * 0.18 })); for (const n of [50, 57, 66]) brass(S, n, T, 1.5, 0.065 * w, on, { rise: 0.14, fall: 3.2, from: 500, to: 950, end: 220 }); drum(S, T, 0.34 * w, on, { size: 1, open: 1200 });
    M.fresh('valley'); M.next = T;
  }
  /** what was laid out for later is taken back */
  stop(t) { for (const k of this.L) if (!k.over && k.t > t) k.kill(); this.L.length = 0; }
}
