// Things that make a noise once. The game calls them by name; whoever asks for a name that is not here hears nothing.
import { cues as wolf } from './sound-wolf.js';
import { cues as water } from './sound-water.js';
const rnd = (a, b) => a + Math.random() * (b - a), hz = (n) => 440 * 2 ** ((n - 69) / 12);
/** something that happens at a place: quieter, duller and further to one side the further away it is */
const there = (S, name, o, v, ref, p = {}) => { const [k, pan, d] = S.spot(o, ref); S.play(name, { v: v * k * (o.gain ?? 1), pan, top: Math.min(p.top ?? 9000, 700 + 9000 * Math.exp(-d / 48)), rate: rnd(0.975, 1.03), ...p.how }); return [k, pan]; };
export const CUES = {
  // ---------- everywhere
  spill(S) { S.play('spill', { v: 0.21, pan: -0.35, rate: 0.98, top: 5200 }); S.play('spill', { v: 0.15, pan: 0.4, rate: 1.06, top: 4400, at: 0.07 }); },
  roll(S) { S.play('roll', { v: 0.17, pan: 0.12, top: 4800 }); },
  /** the reel is his: tin, canvas, and three notes of the chord that is just sounding */
  reel(S, o, t) { S.play('latch', { v: 0.36, top: 5200 }); const [, ch] = S.score.chord; [ch[0] + 12, ch[2] + 12, ch[1] + 24].forEach((n, i) => S.score.felt(n, t + 0.24 + i * 0.15, 0.115 - i * 0.012, 3.6)); },
  bell(S, o, t) { for (const dt of [0, 0.16]) for (const [m, v, l] of [[1, 0.07, 1.5], [2.71, 0.045, 0.9], [5.15, 0.02, 0.45], [1.006, 0.05, 1.4]]) S.tone(2140 * m, t + dt, l, v * (dt ? 1 : 0.7), S.near, { attack: 0.002 }); },
  shutter(S, o) { S.play('shutter', { v: 0.36 * (o.gain ?? 1), top: 6500 }); },
  /** another world breaks through for a few pictures: a splice, and two torn notes of the chord that is just sounding */
  glitch(S, o, t) { const n = o.n ?? 0; S.play('splice', { v: 0.20 + 0.05 * n, top: 3600, rate: 1.45 - 0.2 * n, pan: n % 2 ? 0.3 : -0.3 }); const ch = S.score.chord?.[1] ?? [62, 69, 74]; [ch[0], ch[2] ?? ch[0] + 7].forEach((m, i) => S.tone(hz(m + 12), t + i * 0.055, 0.05 + 0.03 * n, 0.045 + 0.012 * n, S.near, { attack: 0.003, pan: i ? 0.4 : -0.4 })); },
  // ---------- desert
  scan(S, o, t) { const [, pan] = S.spot(o, 12); S.puff(t, 1.05, 0.13, 520, 1700, S.near, pan * 0.6, 1.6); for (const [b, n, v] of [[0, 62, 0.080], [0.18, 69, 0.066], [0.95, 74, 0.080]]) { S.tone(hz(n), t + b, 0.55, v, S.near, { attack: 0.02, pan: pan * 0.6 }); S.tone(hz(n) * 2, t + b, 0.3, v * 0.2, S.near, { attack: 0.02, pan: pan * 0.6 }); } },
  // ---------- jungle
  chirp(S, o, t) { if (S.here !== 'scrap') { there(S, 'bark', o, 0.46, 16, { top: 3200 }); return; } const [k, pan] = S.spot(o, 13), v = 0.135 * k * (o.gain ?? 1), a = [69, 72, 76][Math.floor(Math.random() * 3)]; for (const [b, n, l] of [[0, a, 0.13], [0.15, a + (a === 72 ? 4 : 3), 0.26]]) { S.tone(hz(n), t + b, l, v, S.near, { attack: 0.018, slide: hz(n) * 1.012, pan }); S.tone(hz(n) * 1.5, t + b, l * 0.7, v * 0.16, S.near, { attack: 0.018, pan }); } },
  lock(S, o) { S.play('tick', { v: 0.11 * (o.gain ?? 1), top: 3800 }); },
  /** how far away it is, is already in the gain */
  stomp(S, o, t) { const k = o.gain ?? 1; if (k < 0.015) return; const [, pan] = S.spot(o, 20); S.play('stomp', { v: 0.72 * k, pan: pan * 0.7, rate: rnd(0.90, 1.05), top: 500 + 3500 * k }); if (k > 0.05) S.quiet = Math.max(S.quiet, t + 4); },
  roar(S, o, t) { const [k, pan] = S.spot(o, 34); S.play('roar', { v: 0.98 * k * (o.gain ?? 1), pan: pan * 0.6, rate: rnd(0.96, 1.02) }); S.play('roar', { v: 0.30 * k, pan: -pan * 0.5, rate: 0.93, top: 500, at: 0.16, to: S.far }); S.quiet = Math.max(S.quiet, t + 9); S.hush = Math.max(S.hush, t + 3.4); },
  cry(S, o) { there(S, 'shriek', o, 0.46, 20, { top: 3000 }); },
  snort(S, o) { there(S, 'snort', o, 0.58, 15, { top: 3000 }); },
  // ---------- scrapyard
  horn(S, o) { S.play('horn', { v: 0.20 * (o.gain ?? 1), top: 3400 }); S.play('horn', { v: 0.13 * (o.gain ?? 1), top: 1300, at: 0.21, to: S.far, pan: 0.3 }); },
  wake(S, o) { there(S, 'wake', o, 0.30, 13, { top: 3000 }); },
  servo(S, o) { there(S, 'servo', o, 0.26, 13, { top: 3200, how: { rate: 1 } }); },
  clank(S, o) { there(S, 'clank', o, 0.68, 15, { top: 4200 }); },
  crane(S, o) { there(S, 'crane', o, 0.48, 48, { top: 2600, how: { rate: 1 } }); },
  // ---------- city
  gate(S, o) { there(S, 'roller', o, 0.68, 26, { top: 3400, how: { rate: 1 } }); },
  /** the coin falls, the cabinet thinks for a moment, then answers in the key of the rain */
  coin(S, o, t) { const [k, pan] = S.spot(o, 11); S.play('coin', { v: 0.44 * Math.max(0.35, k), pan, top: 5200, rate: 1 }); const T = t + 0.78, q = S.shot(S.near, { t: T, v: Math.max(0.35, k), pan }), l = q.filter('lowpass', 1900, 0.6, q.out); for (const [b, n, d] of [[0, 71, 0.10], [0.09, 74, 0.10], [0.18, 78, 0.10], [0.27, 74, 0.10], [0.36, 81, 0.16], [0.54, 78, 0.10], [0.63, 83, 0.42]]) { const g = q.gain(0, l); g.gain.setValueAtTime(0, T + b); g.gain.linearRampToValueAtTime(0.048, T + b + 0.006); g.gain.setTargetAtTime(0, T + b + d * 0.55, d * 0.16); q.osc('square', hz(n), b, d * 1.9, g); } q.done(); },
  // ---------- cinema
  count(S, o, t) { S.play('splice', { v: 0.20, top: 2600 }); S.tone(hz(74), t + 0.01, 0.12, 0.125, S.near, { attack: 0.008 }); },
  /** a new picture on the screen; or, when he jumps along the map, the film of the ride itself catches and runs on */
  cut(S) { if (S.g?.cross?.cut) S.play('stutter', { v: 0.42, top: 3400, rate: 1 }); else S.play('splice', { v: 0.42, top: 3000 }); },
};
Object.assign(CUES, wolf, water);
/** these only leave a note about how things stand, so they count even while the sound is off */
export const NOTES = {
  projector(S, o) { const L = S.sides.projector; if (o.x !== undefined) L.o = { x: o.x, y: o.y, z: o.z }; L.until = o.on ? Infinity : 0; },
  stage(S, o, t) { const L = S.sides.stage; if (Number.isFinite(o.distance ?? 0)) { L.o = { x: o.x, y: o.y, z: o.z, distance: o.distance }; L.until = t + 0.9; } else L.until = 0; },
  fire(S, o, t) { const L = S.sides.fire; if (Number.isFinite(o.distance ?? 0)) { L.o = { x: o.x, y: o.y, z: o.z, distance: o.distance }; L.until = t + 0.9; } else L.until = 0; },
  credits(S, o, t) { S.score.credits(t); },
};
