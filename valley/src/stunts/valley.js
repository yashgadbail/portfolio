// The scenes of the sunflower valley: the wyvern that lives at the castle comes down on him, a look over the field, and two ways home.
import * as THREE from 'three';
import { U, SUN } from '../look.js';
import { clamp, lerp, smooth } from '../noise.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), d = V(), e_ = V(), up = (x, y, t) => smooth(x, y, t);
/** a soft line through [time, value, value ...]; out: the values at t */
function line(K, t, out = []) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const A = K[i], B = K[i + 1], h = B[0] - A[0], u = clamp((t - A[0]) / h), P = K[i - 1], Q = K[i + 2], u2 = u * u, u3 = u2 * u;
  for (let j = 1; j < A.length; j++) { const s = (B[j] - A[j]) / h, m0 = P ? (B[j] - P[j]) / (B[0] - P[0]) : s, m1 = Q ? (Q[j] - A[j]) / (Q[0] - A[0]) : s; out[j - 1] = (2 * u3 - 3 * u2 + 1) * A[j] + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * B[j] + (u3 - u2) * h * m1; }
  return out;
}

// ---------- the wyvern
/** how it holds itself. f: phase of the wing beat, beat: how far, lift: wings up (1) or down (-1), fold: drawn in, legs: 0 trailing .. 1 reaching ahead, grip: 0 open .. 1 closed, neck: 0 raised .. 1 stretched ahead, face: chin up, turn: head to its left, tail: raised, swing: tail to the side */
function hold(D, o) {
  const g = D.rig, f = o.f ?? 0, B = o.beat ?? 0, l = o.lift ?? 0, wing = Math.sin(f) * B + l, lag = Math.sin(f - 0.9) * B * 0.85 + l * 0.35, tip = Math.sin(f - 1.6) * B * 0.65, F = o.fold ?? 0, L = o.legs ?? 0, G = o.grip ?? 0, N = o.neck ?? 0, T = o.turn ?? 0;
  D.root.scale.setScalar(o.k); D.root.position.copy(o.p); D.root.rotation.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ');
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, r = k < 0 ? 0.10 * L : 0;
    g.turn('wingA' + s, 0, k * -0.35 * F, k * (wing + 0.10)); g.turn('wingB' + s, 0, k * (0.75 * F + 0.10 * Math.max(0, -Math.cos(f)) * B), k * lag); for (let i = 0; i < 4; i++) { g.turn(`fin${i}a${s}`, 0, k * F * (0.22 + 0.10 * i), k * tip * (0.5 - 0.08 * i)); g.turn(`fin${i}b${s}`, 0, 0, k * tip * 0.5); }
    g.turn('thigh' + s, lerp(0.08, -1.05, L) - r, 0, k * 0.10 * L); g.turn('shin' + s, lerp(-0.10, -0.55, L), 0, 0); g.turn('foot' + s, lerp(0.06, 0.55, L), 0, 0); g.turn('toes' + s, lerp(0, 0.75, L) - 1.1 * G, 0, 0); }
  for (let i = 0; i < 5; i++) g.turn('neck' + (i + 1), lerp(0.01, [0.30, 0.22, 0.10, -0.02, -0.08][i], N) - 0.03 * Math.sin(f - 0.6 - i * 0.2) * B, T * 0.18, 0); g.turn('head', -0.02 - (o.face ?? 0), T * 0.4, 0);
  for (let i = 1; i < 9; i++) g.turn('tail' + i, 0.05 * Math.sin(f - 0.8 - i * 0.55) * (0.4 + B) + (o.tail ?? 0) * 0.12, (o.swing ?? 0) * 0.12 + 0.06 * Math.sin(f * 0.4 - i * 0.6), 0); g.turn('chest', 0.03 * Math.sin(f + 0.4) * B, 0, 0);
}
const wyvern = () => window.__game.dragon, at_ = (o) => ({ x: o.position.x, y: o.position.y, z: o.position.z }), SIZE = 2.2;
/** a place above the road: metre, metres to the right, height above the middle of the road there */
const over = (c, s, side, h, out) => { const y = c.at(s, 0, 0, d).y; c.at(s, side, 0, out); out.y = y + h; return out; };
/** from a towards b, which is where it will be 0.04 s later: direction and slope come from the way itself */
function glide(D, o) { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z; o.p = a; o.k = SIZE; o.yaw = Math.atan2(-x, -z) + (o.yaw ?? 0); o.pitch = Math.atan2(y, Math.hypot(x, z)) * 0.8 + (o.pitch ?? 0); hold(D, o); }

const HIT = 4.35, dive = {
  id: 'dragon', kind: 'escape', to: 'ocean', len: 6.7, out: 0.8, grow: [300],
  v: (t) => lerp(7.4, 9.6, up(1.9, 3.6, t)), side: (t, s0) => lerp(s0, 0.35, up(0, 1.5, t)),
  slow: (t) => 1 - 0.72 * up(4.10, 4.22, t) * up(4.70, 4.56, t),
  start(S) { S.gust = U.uGust.value; },
  act(t, A) {
    const blow = up(4.85, 5.0, t) * up(5.9, 5.1, t), high = up(1.55, 2.0, t) * up(2.9, 2.5, t) + 0.8 * up(5.25, 5.7, t) * up(6.7, 6.1, t);
    A.back = (0.35 * up(0.9, 1.4, t) + 0.65 * up(1.5, 1.85, t)) * up(3.0, 2.6, t); wyvern() && (window.__game.rider.lookUp = -0.32 * high);
    A.lean = -0.25 * up(1.5, 1.9, t) * up(2.8, 2.4, t) + 0.5 * up(2.7, 3.0, t) * up(3.8, 3.5, t); A.stand = 0.6 * up(2.6, 2.95, t) * up(3.75, 3.4, t);
    A.duck = 0.9 * up(3.55, 3.95, t) * up(5.7, 5.0, t); A.brace = up(3.5, 3.9, t) * up(5.4, 4.9, t); A.crouch = 0.4 * up(3.5, 3.9, t) * up(5.4, 4.9, t); A.pedal = t > 3.8 && t < 5.1 ? 0 : 1;
    A.roll = 0.085 * blow * Math.sin((t - 4.85) * 8.5); A.tilt = -0.35 * blow * Math.sin((t - 4.85) * 8.5 - 0.5);      // the air it throws down pushes him about
  },
  update(t, dt, S, c) {
    const D = wyvern(), r = c.g.rider; let gaze = 0, aim = 0;
    if (t < 1.5) {        // only its shadow: the place of the shadow on the ground decides where it flies
      const q = line([[0, -15.5, 8.5], [0.75, -6, 5.8], [1.5, 3.4, 2.4]], t), h = 15; over(c, r.s + q[0], q[1], 0, a).addScaledVector(SUN, h / SUN.y); over(c, r.s + q[0] + 1, q[1], 0, b).addScaledVector(SUN, h / SUN.y); hold(D, { p: a, k: SIZE, yaw: Math.atan2(a.x - b.x, a.z - b.z), f: 0.4 + t * 5.2, beat: 0.30 * up(0.2, 0.6, t) * up(1.6, 1.0, t) + 0.08, neck: 1, lift: 0.05 });
    } else if (t < 2.7) { // over the crest, out of the sun
      const put = (T, o) => { const [w, x, el] = line([[1.5, 38, 11.5, 0.44], [2.1, 30, 6.5, 0.42], [2.7, 21, 1.5, 0.39], [2.9, 18, -0.17, 0.38]], T); c.me(1.25 - 0.51 * w - 0.86 * x, 1.2 + w * Math.tan(el), 2.4 - 0.86 * w + 0.51 * x, o); }; put(t, a); put(t + 0.04, b); b.addScaledVector(c.me(0, 0, 1, d).sub(c.me(0, 0, 0, e_)), 0.04 * r.v);
      glide(D, { roll: lerp(-0.70, -0.15, up(1.5, 2.6, t)), f: 1 + t * 5, beat: 0.12, lift: 0.14, neck: 0.8, face: 0.30, turn: -0.3 * up(2.6, 2.0, t), fold: 0.12 });
    } else {
      const K = [[2.7, -22, -1.4, 5.0], [3.35, -14, -1.5, 6.2], [3.95, -6.6, -1.6, 8.5], [HIT, -0.9, -1.7, 9.15], [4.75, 4.8, -1.9, 9.9], [5.5, 18, -4.5, 11.1], [6.7, 46, -10, 12.3], [7.4, 62.33, -13.21, 13.0]], q = line(K, t), n = line(K, t + 0.04); over(c, r.s + q[0], q[1], q[2], a); over(c, r.s + r.v * 0.04 + n[0], n[1], n[2], b);
      { const h = Math.atan2(a.x - b.x, a.z - b.z), P = r.root.position, x = P.x - a.x, z = P.z - a.z, f = -Math.sin(h) * x - Math.cos(h) * z - 4, k = up(4.3, 3.7, t); aim = k * clamp(Math.atan2(-Math.cos(h) * x + Math.sin(h) * z, Math.max(f, 3)) / 1.3, -0.5, 0.5); gaze = Math.atan2(a.y + 1.5 - P.y - 1.4, Math.max(f, 4)); }      // it looks at him
      glide(D, { pitch: 0.30 * up(3.3, 4.0, t) * up(5.0, 4.5, t), roll: -0.10 * up(2.7, 3.2, t) * up(4.4, 4.0, t) + 0.38 * up(5.2, 6.4, t), f: 1.2 + (t - 4.55) * 7.2 - 0.8 * Math.max(0, t - 5.2) ** 2, beat: 0.08 + 0.26 * up(3.3, 2.9, t) + 0.54 * up(4.5, 4.9, t), lift: 0.05 * up(6.6, 5.6, t) + 0.40 * up(3.4, 4.0, t) * up(4.75, 4.45, t),
        neck: 0.95 * up(6.5, 4.9, t), face: clamp(0.75 - gaze, -0.2, 0.75) * up(4.5, 3.9, t), turn: aim - 0.22 * up(5.6, 6.6, t), legs: 0.72 * up(3.1, 3.8, t) * up(5.4, 4.8, t) + 0.35 * up(4.1, 4.4, t) * up(5.0, 4.6, t), grip: up(HIT + 0.02, HIT + 0.22, t) * up(6.4, 5.6, t), tail: 0.5 * up(3.8, 4.4, t) * up(6, 5.2, t) });
    }
    U.uGust.value = 1 + (1.2 * up(3.9, 4.4, t) + 4.6 * up(4.6, 5.1, t)) * up(6.7, 5.3, t);
  },
  stop(S, c, cut) {
    if (cut) { over(c, this.s1 + 46, -10, 12.3, a); over(c, this.s1 + 47.32, -10.18, 12.34, b); glide(wyvern(), { roll: 0.38, f: 14.9, beat: 0.62 }); }      // skipped: it is where the scene would have left it
    U.uGust.value = 1; window.__game.rider.lookUp = 0; home(cut ? 14.9 : 14.88);
  },
  music: [[0, 'dread'], [2.7, 'chase']],
  cues: [[0.35, 'wings', { size: 0.7, gain: 0.45, pan: -0.5 }], [1.5, 'breathin', {}], [2.2, 'shriek', () => ({ of: wyvern().root, ...at_(wyvern().root), gain: 0.9 })], [2.85, 'wings', () => ({ ...at_(wyvern().root), size: 0.9 })], [3.7, 'riser', { len: 0.9, gain: 0.7 }], [4.18, 'claws', { pan: -0.8 }], [4.24, 'whoosh', { size: 1, len: 1.1 }], [4.68, 'wings', () => ({ ...at_(wyvern().root), size: 1, gain: 1.2 })], [5.5, 'wings', () => ({ ...at_(wyvern().root), size: 1 })], [5.75, 'shriek', () => ({ of: wyvern().root, ...at_(wyvern().root), gain: 0.7 })], [6.54, 'wings', () => ({ ...at_(wyvern().root), size: 0.9, gain: 0.8 })]],
  shots: [
    { to: 1.5, cam(c) { const s = c.g.rider.s; c.at(s - 17, -6, 13, c.p); c.at(s + (c.tall ? 2 : 7), c.tall ? 2 : 3, 0, c.l); c.f = c.tall ? 44 : 49; c.hand = 0.2; } },
    { to: 2.7, cam(c) { c.me(1.25, 1.2, 2.4, c.p); c.me(c.tall ? 0.05 : -0.25, c.tall ? 1.95 : 2.2, 0, c.l); c.f = c.tall ? 40 : 45; } },
    { to: 3.95, cam(c) { const s = c.g.rider.s; c.at(s + lerp(15, 13, c.k), 0.6, 0.6, c.p); c.at(s, lerp(1.5, 0.9, c.k) + (c.tall ? lerp(1.3, 0.2, c.k) : 0), lerp(2.7, 2.3, c.k) + (c.tall ? 0 : 0.35), c.l); c.f = c.tall ? 27 : 33; c.hand = 0.6; } },
    { to: 4.72, cam(c, S, t) { c.me(2.0, 0.62, lerp(1.9, 1.2, c.k), c.p); c.me(-0.3, 1.95, -0.7, c.l); c.f = 60; c.shake = 0.012 * up(4.1, 4.4, t); } },
    { cam(c, S, t) { c.me(0.8, 0.55, -6, c.p); c.me(-0.3, lerp(3.6, 2.6, up(5.2, 6.4, t)), 5, c.l); c.f = 56; c.shake = 0.02 * up(5.6, 4.95, t); } },
  ],
};
/** gives the wyvern back in full flight, in the same beat of its wings: from here it flies home along a wide curve, as it does after every visit to the road */
function home(f) {
  const D = wyvern(), R = D.root, p = R.position.clone(), n = b.clone().sub(a).normalize(), y = R.rotation.y, x = R.rotation.x, far = D.orbit(D.a + 2.6, V()); p.y += Math.cos(f) * 0.35; for (const s of ['L', 'R']) D.rig.turn('toes' + s, 0, 0, 0);
  D.p.copy(p); D.vel.set(-Math.sin(y) * Math.cos(x), Math.sin(x), -Math.cos(y) * Math.cos(x)); D.size = R.scale.x; D.bank = R.rotation.z; D.climb = n.y; D.power = 1; D.flap = f; n.y = Math.max(n.y, 0.12);
  D.path = new THREE.CatmullRomCurve3([p, p.clone().addScaledVector(n, 45), p.clone().addScaledVector(n, 95).lerp(far, 0.22), p.clone().lerp(far, 0.7).setY(Math.max(p.y, far.y) + 6), far], false, 'centripetal'); D.path.arcLengthDivisions = 400; D.len = D.path.getLength(); D.swoop = 0;
}

/** looks towards the castle, but `k` of the way over to him; el: how far above level, as a slope */
const CASTLE = [-62, -372], towards = (c, k, el) => { const P = c.g.rider.root.position, x = CASTLE[0] - c.p.x, z = CASTLE[1] - c.p.z, l = Math.hypot(x, z), u = P.x - c.p.x, w = P.z - c.p.z, m = Math.hypot(u, w) || 1; const X = lerp(x / l, u / m, k), Z = lerp(z / l, w / m, k), n = Math.hypot(X, Z); c.l.set(c.p.x + X / n * 60, c.p.y + el * 60, c.p.z + Z / n * 60); };
const rise = {
  id: 'rise', kind: 'moment', at: 184, len: 5.6, out: 1.5, v: 6.4, grow: [184], music: [[0, 'awe']],
  shots: [{ cam(c, S, t) { const e = up(0, 4.4, t); c.at(177, 8.25, lerp(1.32, 9.2, e), c.p); towards(c, lerp(0.12, 0.5, e), lerp(0.108, 0.034, e)); c.f = lerp(48, 60, e); c.hand = 0.2; } }],
};
const back1 = {      // out of the cold water into the blossom: a crane that comes down behind him
  id: 'blossom', kind: 'arrive', from: 'ocean', place: 866, len: 4.2, out: 1.6, v: 7.2, music: [[0, 'awe']],
  shots: [{ cam(c, S, t) { const s = c.g.rider.s, e = up(-1, 4.6, t); c.at(s - lerp(23, 15, e), 0.5, lerp(10.5, 7.2, e), c.p); c.at(s + 26, lerp(-7, -2, e), 2, c.l); c.f = 50; c.hand = 0.2; } }],
};
const back2 = {      // home from the night: he rides past, the castle stands where it always stood
  id: 'again', kind: 'arrive', from: 'cinema', place: 3601, len: 4.4, out: 1.5, v: 5.4, music: [[0, 'calm']],
  shots: [{ cam(c, S, t) { const s = c.g.rider.s, e = up(-0.5, 4.4, t); c.at(s + (c.tall ? lerp(-1.5, -4.5, e) : lerp(5.5, -3, e)), lerp(11, 8.4, e), lerp(5.2, 3.6, e), c.p); towards(c, c.tall ? 0.55 : lerp(0.42, 0.6, e), lerp(c.tall ? -0.055 : -0.088, -0.11, e)); c.f = lerp(54, 56, e); c.hand = 0.2; } }],
};
export const scenes = [dive, rise, back1, back2];
