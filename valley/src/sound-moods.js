// Music for the film scenes: hush, dread, chase, awe, calm. It takes the key and the speed of the world he is in, and it knows how long every part of the scene lasts, in slow motion too:
// the beats are spread so that they come out even at the end. A chase climbs to the note that leans hardest into the next world and stops a breath before he goes through the hole; the chord of the next world falls into the silence it leaves.
import { clamp, lerp } from './noise.js';
import * as band from './sound-band.js';
import { book } from './sound-music.js';
import { cues as FILM } from './sound-film.js';
// notes wait on the stand of the ride's own music until just before they sound, so that no single picture has to build a whole orchestra
const note = (play) => (S, n, t, ...a) => S.score.at(t, () => play(S, n, t, ...a)), bow = note(band.bow), brass = note(band.brass), stroke = note(band.stroke), drum = (S, t, ...a) => S.score.at(t, () => band.drum(S, t, ...a));
/** the home note of each world, and one beat of its music in seconds */
const KEY = { valley: [38, 60 / 74], ocean: [33, 0.90], desert: [38, 1.0], jungle: [40, 60 / 68], scrap: [33, 60 / 76], city: [35, 60 / 63], cinema: [38, 60 / 66] };
/** where the chord that carries him over stands (OVER in sound-music.js) */
const TO = { valley: 38, ocean: 33, desert: 38, jungle: 40, scrap: 33, city: 35, cinema: 43 }, CLIMB = [0, 3, 5, 7, 8, 10, 12, 15];
/** how much is left of the world around him and of his engine */
const LEFT = { hush: [0.10, 0.34], dread: [0.45, 0.85], chase: [0.50, 0.95], awe: [0.60, 0.70], calm: [0.95, 1] }, LEAN = [0, 3, 6];

export class Moods {
  constructor(S) { this.S = S; this.on = false; this.calm = false; }
  begin(q) {
    const S = this.S, E = (this.stop = q.turn === undefined ? q.len : Math.min(q.len, q.turn + 1.3)), n = Math.ceil(q.len * 60), R = (this.R = new Float32Array(n + 1)); for (let i = 0; i < n; i++) R[i + 1] = R[i] + 1 / 60 / clamp(q.slow?.((i + 0.5) / 60) ?? 1, 0.05, 1.5);
    const M = (q.music?.length ? q.music.map((m) => [m[0], KIND[m[1]] ? m[1] : 'awe']) : q.kind === 'escape' ? [[0, 'dread'], [E / 3, 'chase']] : [[0, 'awe']]).filter((m) => m[0] < E - 0.05).sort((a, b) => a[0] - b[0]); if (M[0][0] > 0.02) M.unshift([0, 'calm']); this.parts = M.map(([a, mood], i) => ({ a, b: M[i + 1]?.[0] ?? E, mood, then: M[i + 1]?.[1] }));
    this.q = q; this.on = true; this.calm = false; this.i = -1; this.t = 0; this.next = S.c.currentTime + 0.03; [this.root, this.beat] = KEY[S.here] ?? KEY.valley; this.goal = (TO[q.to] ?? this.root - 1) + 1; S.score.q.length = 0; S.epic.gain.cancelScheduledValues(S.c.currentTime); S.epic.gain.setValueAtTime(1, S.c.currentTime);
  }
  /** seconds of real time from the start of the scene to second t of the film */
  real(t) { const x = clamp(t, 0, this.q.len) * 60, i = Math.min(Math.floor(x), this.R.length - 2); return lerp(this.R[i], this.R[i + 1], x - i); }
  /** which second of the film will be on the screen `sec` seconds from now */
  film(sec) { const x = this.real(this.t) + sec, R = this.R; let a = 0, b = R.length - 1; while (a < b) { const m = (a + b) >> 1; R[m] < x ? (a = m + 1) : (b = m); } return a / 60; }
  /** for every picture of the scene */
  at(t) {
    if (!this.on) return; const S = this.S, now = S.c.currentTime, pace = (s) => clamp(this.q.slow?.(s) ?? 1, 0.05, 1); this.t = t; const slow = pace(t); S.slow(slow); S.to(S.veil.frequency, slow < 0.85 ? lerp(520, 9000, clamp((slow - 0.3) / 0.55, 0, 1)) : 16000, 0.12);
    for (let k = 0; k < 8 && this.next < now + 0.42; k++) {
      const p = this.parts[this.i], end = p ? now + this.real(p.b) - this.real(t) : this.next; if (!p || this.next > end - 0.06) { const n = this.parts[this.i + 1]; if (!n) return; this.i++; this.next = Math.max(this.i ? end : this.next, now + 0.005); this.enter(n, this.next, Math.max(0.1, now + this.real(n.b) - this.real(t) - this.next)); continue; }
      const left = Math.max(1, Math.round((end - this.next) / this.beat)), len = (end - this.next) / left; KIND[p.mood].beat?.(this, this.next, len, left, pace(this.film(this.next - now + 0.02)) < 0.72); this.next += len;
      if (left === 1 && this.q.kind === 'escape' && this.i === this.parts.length - 1) { const g = this.bus.gain, e = Math.max(now + 0.01, end - 0.22); g.setValueAtTime(1, e); g.linearRampToValueAtTime(0, e + 0.03); }      // the breath before the blow
    }
  }
  enter(p, T, L) { const S = this.S, old = this.bus; if (old) { old.gain.setTargetAtTime(0, T, { hush: 0.07, chase: 0.09, dread: 0.4, awe: 0.5, calm: 0.5 }[p.mood]); } this.bus = S.gain(1, S.epic); this.bus.tune = true; (this.all ??= []).push(this.bus); this.calm = p.mood === 'calm'; const [a, m] = LEFT[p.mood]; S.airs.gain.setTargetAtTime(a, T, p.mood === 'hush' ? 0.10 : 0.35); S.motor.gain.setTargetAtTime(m, T, 0.15); this.count = Math.max(1, Math.round(L / this.beat)); KIND[p.mood].enter(this, T, L, p); }
  /** the scene is over. cut: he skipped it */
  end(cut) {
    if (!this.on) return; this.on = false; const S = this.S, t = S.c.currentTime; const through = !cut && this.q.turn !== undefined; if (!this.calm && !through) S.score.q.length = 0; const g = S.epic.gain, last = this.parts[this.i]?.mood, dead = !cut && this.q.kind === 'escape'; for (const [p, k] of [[S.airs.gain, dead ? 1.1 : 0.5], [S.motor.gain, 0.3]]) { p.cancelScheduledValues(t); p.setTargetAtTime(1, t, k); } S.slow(1); S.to(S.veil.frequency, 16000, 0.05);
    const L = this.all ?? [], keep = !cut && !dead; this.all = null; this.bus = null; if (keep) { for (const b of L) b.gain.setTargetAtTime(0, t + 0.6, 0.9); } else { g.cancelScheduledValues(t); g.setValueAtTime(1, t); cut ? g.setTargetAtTime(0, t, 0.07) : g.linearRampToValueAtTime(0, t + 0.03); } this.off = [t + (keep ? 7 : 0.5), L, keep]; if (!this.calm && !through) S.score.next = t + (dead ? 3.2 : cut ? 0.7 : 0.12); this.calm = false;
  }
  /** takes away what nobody hears any more */
  sweep(t) { if (!this.off || t < this.off[0]) return; const [, L, keep] = this.off; this.off = null; for (const b of L) b.disconnect(); if (!keep && !this.on) { this.S.hushed(); this.S.epic.gain.setValueAtTime(1, t); } }
}

const KIND = {
  /** everything falls away. One high note is held, so softly that it is noticed only when it stops */
  hush: { enter(m, T, L) { const S = m.S, r = m.root; let n = r + 43; while (n > 84) n -= 12; bow(S, n, T + 0.15, Math.max(0.3, L - 0.15), 0.030, m.bus, { rise: Math.max(0.3, L * 0.6), fall: 0.3, from: 900, to: 1700 }); bow(S, r + 24, T + 0.15, Math.max(0.3, L - 0.15), 0.016, m.bus, { rise: Math.max(0.3, L * 0.8), fall: 0.3, from: 300, to: 700 }); } },
  /** something is coming: the lowest strings swell, a half tone rubs above them, a slow drum */
  dread: {
    enter(m, T, L, p) {
      const S = m.S, r = m.root, b = m.bus, o = { rise: L * 0.92, fall: 0.35 }; bow(S, r, T, L, 0.17, b, { ...o, rise: Math.min(L * 0.6, 1.4), from: 150, to: 900 }); bow(S, r > 36 ? r - 12 : r + 12, T, L, r > 36 ? 0.11 : 0.09, b, { ...o, rise: Math.min(L * 0.5, 1.0), from: 120, to: 480 }); bow(S, r + 12, T + L * 0.15, L * 0.85, 0.105, b, { ...o, from: 260, to: 1500, pan: 0.3 }); bow(S, r + 13, T + L * 0.30, L * 0.70, 0.095, b, { ...o, from: 260, to: 1700, pan: -0.3 });
      for (const [n, v] of [[r, 0.11], [r + 6, 0.06]]) brass(S, n, T + L * 0.35, L * 0.65, v, b, { rise: L * 0.62, fall: 0.25, from: 150, to: 760 }); if (L > 1.4) for (const [n, k] of [[r + 36, -0.4], [r + 37, 0.4]]) bow(S, n > 78 ? n - 12 : n, T + L * 0.35, L * 0.65, 0.016, b, { ...o, from: 700, to: 1900, pan: k }); if (p.then === 'chase' && L > 1.2) FILM.riser(S, { len: Math.min(1.8, L * 0.6), gain: 0.55, to: b }, T + L - Math.min(1.8, L * 0.6));
    },
    beat(m, T, len, left, slow) { const k = 1 - (left - 1) / Math.max(1, m.count); drum(m.S, T, 0.24 + 0.20 * k, m.bus, { size: 1, open: 900 }); if (!slow) drum(m.S, T + len * 0.36, 0.13 + 0.10 * k, m.bus, { size: 0.94, open: 700 }); if (left === 1 && m.parts[m.i].then === 'chase') for (const s of [0.5, 0.75]) drum(m.S, T + len * s, 0.26 + 0.2 * s, m.bus, { size: 0.66, open: 1500, pan: s > 0.6 ? 0.3 : -0.3 }); },
  },
  /** a run on the low strings, twice as fast as the world's own music, drums where it leans, horns that swell and climb step by step */
  chase: {
    enter(m, T, L) { const r = m.root; drum(m.S, T, 0.80, m.bus, { size: 1, open: 3600 }); for (const n of [r, r + 12, r + 19]) brass(m.S, n, T, 0.32, 0.17, m.bus, { rise: 0.05, fall: 0.7, from: 900, to: 1500, end: 200 }); },
    beat(m, T, len, left, slow) {
      const S = m.S, b = m.bus, u = len / 4, all = Math.ceil(m.count / 2), back = Math.ceil(left / 2) - 1, i = Math.max(0, all - 1 - back), first = left % 2 === 0 || left === m.count, k = all > 1 ? i / (all - 1) : 1; let R = m.root + CLIMB[Math.min(i, CLIMB.length - 1)]; if (back === 0 && m.q.kind === 'escape') { const low = m.root + (all > 1 ? CLIMB[Math.min(i - 1, 7)] : 0); R = m.goal; while (R <= low) R += 12; while (R > low + 12) R -= 12; }
      const two = left > 1 && left % 2 === 0 ? 2 : 1; if (slow) { if (!m.held) { m.held = true; drum(S, T, 0.60, b, { size: 1 }); } else drum(S, T, 0.30, b, { size: 1, open: 600 }); bow(S, R, T, len, 0.13, b, { rise: 0.1, fall: 0.5, from: 300, to: 500 }); bow(S, R + 36 > 84 ? R + 24 : R + 36, T, len, 0.022, b, { rise: 0.2, fall: 0.4, from: 900, to: 1700 }); return; }
      if (m.held) { m.held = false; drum(S, T, 0.70, b, { size: 1 }); }
      const from = first ? 0 : 4; for (let j = 0; j < 4; j++) { const x = j + from, lean = LEAN.includes(x), n = R + 12 + (lean ? [0, 3, 7][LEAN.indexOf(x)] : 0); stroke(S, n, T + j * u, (lean ? 0.42 : 0.19) * (0.8 + 0.35 * k), b, { len: Math.min(0.11, u * 0.6), open: lean ? 3400 + 1400 * k : 1900, pan: lean ? -0.2 : 0.25 }); if (lean) { stroke(S, R, T + j * u, 0.20, b, { len: 0.12, open: 1500 }); drum(S, T + j * u, [0.56, 0.40, 0.48][LEAN.indexOf(x)] * (0.85 + 0.25 * k), b, { size: [0.94, 0.72, 0.82][LEAN.indexOf(x)], open: 3400, pan: [0, -0.25, 0.25][LEAN.indexOf(x)] }); } else if (back === 0) drum(S, T + j * u, 0.26 + 0.08 * j, b, { size: 0.55, open: 1700, pan: j % 2 ? 0.35 : -0.35 }); }
      if (first) { const L = len * two, last = back === 0; for (const [n, a] of last ? [[R, 0.6], [R + 12, 1], [R + 16, 0.9], [R + 19, 0.9]] : [[R, 0.6], [R + 12, 1], [R + 19, 0.95]]) brass(S, n, T + 0.02, L * 0.94, a * lerp(0.150, 0.235, k), b, { rise: L * 0.80, fall: 0.16, from: 220, to: lerp(1700, 3600, k) }); if (i > 0) { let n = R + 36; while (n > 82) n -= 12; bow(S, n, T, L, 0.050 + 0.035 * k, b, { rise: L * 0.5, fall: 0.25, from: 900, to: 3000, pan: -0.35 }); bow(S, n - 12, T, L, 0.075, b, { rise: L * 0.5, fall: 0.25, from: 700, to: 2600, pan: 0.35 }); } if (last && L > 0.5) FILM.riser(S, { len: L - 0.02, gain: 0.8, to: b }, T); }
    },
  },
  /** the next chords of the world's own song, played by everybody, slowly, and three wide steps of the horns above it */
  awe: {
    enter(m, T, L) {
      const S = m.S, M = S.score, B = book(M.world), n = Math.max(1, Math.round(L / (m.beat * 4.4))), len = L / n; for (let c = 0; c < n; c++) {
        const [root, ch] = (M.chord = B[M.i++ % B.length]), t = T + c * len, rise = Math.min(1.3, len * 0.42), o = { rise, fall: 2.6, end: 260 }; let h = root; while (h < 38) h += 12; [[root, 0.200, 800], [root + 12, 0.170, 1300]].forEach(([p, v, to]) => bow(S, p, t, len, v, m.bus, { ...o, rise: rise * 0.7, from: 200, to })); ch.slice(-4).forEach((p, j) => bow(S, p, t, len, 0.118, m.bus, { ...o, from: 420, to: 2700, pan: (j - 1.5) * 0.3 })); const e = ch.at(-1); bow(S, e + 12 > 84 ? e : e + 12, t + 0.3, len - 0.3, 0.050, m.bus, { ...o, from: 800, to: 3800 });
        if (c === 0) drum(S, t, 0.60, m.bus, { size: 1, open: 1800 }); const w = Math.min(m.beat, len / 3.4); [[0.02, h + 7, 1], [1, h + 12, 1], [2, h + 14, 1.35]].forEach(([s, p, l]) => brass(S, p, t + s * w, (s > 1 ? Math.max(0.4, len - 2 * w) : w * 0.96), 0.190 * l * (c ? 0.85 : 1), m.bus, { rise: s > 1 ? 0.5 : 0.22, fall: s > 1 ? 2.2 : 0.5, from: 320, to: 1900, end: 260 })); brass(S, h, t, len, 0.130, m.bus, { ...o, from: 220, to: 1000 });
      }
    },
  },
  calm: { enter(m, T) { m.S.score.next = T + 0.02; } },
};
