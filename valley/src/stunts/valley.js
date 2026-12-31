// The scenes of the sunflower valley: the wyvern that lives at the castle comes down on him, a look over the field, and two ways home.
import * as THREE from 'three';
import { U, SUN } from '../look.js';
import { clamp, lerp, smooth } from '../noise.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), d = V(), e_ = V(), f_ = V(), up = (x, y, t) => smooth(x, y, t);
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

// It comes down on the lake road, its claws close on his bag and it lifts him off the ground. In that moment the road burns open under him: what holds him belongs to this world, so it burns away, and he falls through onto the ocean.
const TURN = 5.0, GRAB = 5.52, LOSE = 6.22, FALL = 0.58, LAND = LOSE + FALL, LIFT = 9.81 / 2 * FALL * FALL, END = TURN + 5.0, C1 = 4.5, CUTS = [2.2];
/** the middle of the claw that holds him, when the wyvern stands as it was just put */
function claw(D, out) { D.o.updateMatrix(); D.root.updateMatrix(); return D.rig.now('toesR', out).applyMatrix4(D.o.matrix).applyMatrix4(D.root.matrix); }
/** the top of the bag on his back */
const BAG = new THREE.Vector3(0.10, 1.74, -1.02); function bag(r, out) { const B = r.hiker; r.bike.updateWorldMatrix(true, false); return B.rig.carry('chest2', BAG, out).applyMatrix4(r.bike.matrixWorld); }
const lifted = (t) => { if (t < LOSE) return LIFT * up(GRAB + 0.06, LOSE, t); const f = t - LOSE; if (f < FALL) return LIFT - 4.905 * f * f; const e = f - FALL; return -0.16 * Math.sin(e * 9) * Math.exp(-e * 4.2); };
const PATH = [[CUTS[0], -25, -1.4, 6.2], [3.0, -18, -1.5, 5.6], [3.9, -10.6, -1.6, 7.6], [C1, -6.6, -1.7, 8.7], [5.0, -3.6, -1.7, 9.2], [GRAB, -1.4, -1.7, 9.0], [LOSE, -1.6, -1.8, 10.6], [6.75, -6.6, -2.3, 10.6], [7.2, -13, -3.4, 10.0], [7.8, -21, -5.5, 12.4], [8.6, -30, -10, 16], [END, -44, -19, 27], [END + 0.8, -53, -26, 33]];
const dive = {
  id: 'dragon', kind: 'escape', to: 'ocean', len: END, turn: TURN, out: 1.2, grow: [500], hole: (S, c) => [c.g.rider.s + 9.4 * 1.24, 0.25, 0.3],
  v: (t) => lerp(7.6, 9.6, up(2.4, 4.4, t)), side: (t, s0) => lerp(s0, 0.35, up(0, 1.8, t)),
  slow: (t) => 1 - 0.62 * up(5.62, 5.85, t) * up(6.95, 6.55, t),
  start(S) { S.gust = U.uGust.value; S.hang = V(); },
  act(t, A) {
    const held = up(GRAB - 0.02, GRAB + 0.22, t) * up(LOSE + 0.35, LOSE + 0.05, t), hit = t > LAND ? Math.exp(-(t - LAND) * 3.2) : 0, high = up(2.4, 2.8, t) * up(3.5, 3.1, t);
    A.up = lifted(t); A.back = (0.35 * up(1.5, 2.1, t) + 0.65 * up(2.3, 2.7, t)) * up(3.6, 3.15, t) - 0.7 * up(LAND + 0.15, LAND + 0.5, t) * up(LAND + 1.5, LAND + 1.1, t); window.__game.rider.lookUp = -0.30 * high;
    A.lean = 0.5 * up(3.3, 3.6, t) * up(4.7, 4.4, t); A.stand = 0.6 * up(3.2, 3.55, t) * up(4.7, 4.4, t) + 0.85 * held; A.duck = 0.85 * up(4.55, 5.0, t) * up(GRAB + 0.12, GRAB - 0.05, t) + 0.35 * hit; A.brace = up(4.6, 5.0, t) * up(LAND + 0.9, LAND + 0.4, t); A.crouch = 0.5 * hit; A.pedal = t > 4.9 && t < LAND + 0.3 ? 0 : 1;
    const f = t - GRAB; A.pitch = -0.16 * held + 0.05 * held * Math.sin(f * 7) - 0.10 * up(LOSE, LOSE + 0.3, t) * up(LAND + 0.25, LAND - 0.05, t); A.roll = 0.07 * held * Math.sin(f * 5.2 + 0.4); A.tilt = -0.25 * held * Math.sin(f * 5.2);
  },
  update(t, dt, S, c) {
    const D = wyvern(), r = c.g.rider; let gaze = 0, aim = 0;
    if (t < CUTS[0]) {        // only its shadow: the place of the shadow on the ground decides where it flies
      const q = line([[0, -18, 9], [1.1, -6, 5.8], [CUTS[0], 5, 2.0]], t), h = 15; over(c, r.s + q[0], q[1], 0, a).addScaledVector(SUN, h / SUN.y); over(c, r.s + q[0] + 1, q[1], 0, b).addScaledVector(SUN, h / SUN.y); hold(D, { p: a, k: SIZE, yaw: Math.atan2(a.x - b.x, a.z - b.z), f: 0.4 + t * 4.4, beat: 0.30 * up(0.3, 0.8, t) * up(2.2, 1.5, t) + 0.08, neck: 1, lift: 0.05 });
    } else {
      const q = line(PATH, t), n = line(PATH, t + 0.04); over(c, r.s + q[0], q[1], q[2], a); over(c, r.s + r.v * 0.04 + n[0], n[1], n[2], b);
      { const h = Math.atan2(a.x - b.x, a.z - b.z), P = r.root.position, x = P.x - a.x, z = P.z - a.z, f = -Math.sin(h) * x - Math.cos(h) * z - 4, k = up(5.4, 4.7, t); aim = k * clamp(Math.atan2(-Math.cos(h) * x + Math.sin(h) * z, Math.max(f, 3)) / 1.3, -0.5, 0.5); gaze = Math.atan2(a.y + 1.5 - P.y - 1.4, Math.max(f, 4)); }      // it looks at him
      const down = up(4.4, 5.2, t), away = up(LOSE + 0.2, LOSE + 1.2, t);
      glide(D, { pitch: 0.34 * up(3.9, 5.0, t) - 0.12 * away, roll: -0.10 * up(2.2, 2.8, t) * up(4.6, 4.2, t) + 0.10 * Math.sin((t - LOSE) * 2.2) * away, f: 1.2 + (t - 4.55) * 6.6, beat: 0.10 + 0.24 * up(3.4, 2.8, t) + 0.46 * up(4.9, 5.5, t), lift: 0.36 * up(3.8, 4.7, t) * up(5.8, 5.4, t) + 0.10,
        neck: 0.95 * up(5.4, 4.6, t), face: clamp(0.75 - gaze, -0.2, 0.75) * up(5.2, 4.5, t) - 0.55 * down, turn: aim, legs: 0.80 * up(3.7, 4.7, t) * up(LOSE + 2.2, LOSE + 0.7, t), grip: up(GRAB - 0.10, GRAB + 0.08, t) * up(LOSE + 0.35, LOSE + 0.05, t), tail: 0.5 * up(4.6, 5.3, t) + 0.35 * away });
      D.rig.turn('jaw', 0.04 + 0.42 * up(LOSE + 0.1, LOSE + 0.35, t) * up(LOSE + 1.7, LOSE + 1.2, t), 0, 0);
      // from the moment it has him the claw stays on the bag, and the whole animal with it
      const w = up(GRAB - 0.45, GRAB, t) * up(LOSE + 0.55, LOSE, t); if (w > 0) { claw(D, d); bag(r, e_); if (t > LOSE) e_.y += LIFT - lifted(t); D.root.position.add(e_.sub(d).multiplyScalar(w)); }
    }
    U.uGust.value = 1 + (1.0 * up(4.2, 4.9, t) + 3.4 * up(5.0, 5.6, t)) * up(7.4, 6.4, t);
  },
  stop(S, c, cut) {
    if (cut) { over(c, this.s1 - 44, -19, 27, a); over(c, this.s1 - 43.4, -19.3, 27.2, b); glide(wyvern(), { f: 14.9, beat: 0.56 }); }      // skipped: it is where the scene would have left it
    wyvern().rig.turn('jaw', 0.03, 0, 0); U.uGust.value = 1; window.__game.rider.lookUp = 0; home(1.2 + (END - 4.55) * 6.6);
  },
  music: [[0, 'dread'], [CUTS[0], 'chase']],
  cues: [[0.5, 'wings', { size: 0.7, gain: 0.45, pan: -0.5 }], [2.15, 'breathin', {}], [2.3, 'shriek', () => ({ of: wyvern().root, ...at_(wyvern().root), gain: 0.9 })], [2.75, 'wings', () => ({ ...at_(wyvern().root), size: 0.9 })], [4.5, 'riser', { len: 1.0, gain: 0.7 }], [5.05, 'wings', () => ({ ...at_(wyvern().root), size: 1, gain: 1.1 })], [GRAB - 0.10, 'claws', { pan: -0.6 }], [LOSE - 0.05, 'drop', { gain: 0.8 }], [LOSE + 0.12, 'wings', () => ({ ...at_(wyvern().root), size: 1 })], [LOSE + 0.2, 'shriek', () => ({ of: wyvern().root, ...at_(wyvern().root), gain: 0.9 })], [LAND - 0.02, 'land', { size: 0.35 }]],
  shots: [
    { to: CUTS[0], cam(c) { const s = c.g.rider.s; c.at(s - 17, -6, 13, c.p); c.at(s + (c.tall ? 2 : 7), c.tall ? 2 : 3, 0, c.l); c.f = c.tall ? 44 : 49; c.hand = 0.2; } },
    { cam(c, S, t) {        // one shot to the end. He rides at the camera and the wyvern grows behind him; it widens and lets both in; then in as he falls, and round his right side until he has the ocean before him
      const near = up(C1, LAND, t), turn = up(LAND - 0.25, END, t), an = lerp(0.17, 2.98, turn), R = lerp(lerp(12.0, 7.2, near), 5.6, turn); c.me(R * Math.sin(an), lerp(lerp(1.25, 1.2, near), 2.0, turn), R * Math.cos(an), c.p);
      const u = up(LAND - 0.35, LAND + 1.2, t), w = up(LAND + 0.7, END, t); c.me(lerp(-0.9, 0, u), lerp(lerp(3.9, 3.5, near), 1.5, u) + (c.tall ? 0.6 * (1 - u) : 0), lerp(-1.5, 7, w), c.l); c.f = lerp(c.tall ? 46 : 51, 52, u); c.hand = lerp(0.5, 0.3, near); c.shake = 0.010 * up(GRAB - 0.1, GRAB, t) * up(LAND + 0.3, LAND, t);
      const m = up(5.1, 3.2, t); if (m > 0) { const s = c.g.rider.s, k = up(CUTS[0], C1, t); c.at(s + lerp(15, 13, k), 0.6, 0.6, f_); c.p.lerp(f_, m); c.at(s, c.tall ? lerp(-0.75, -0.45, k) : lerp(1.5, 0.9, k), lerp(2.7, 3.3, k) + (c.tall ? 0 : 0.35), f_); c.l.lerp(f_, m); c.f = lerp(c.f, c.tall ? lerp(36, 41, k) : lerp(33, 42, k), m); } } },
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
// The three moments have no cut: the camera of the ride itself lifts off, looks around, and comes back down to him.
const rise = {      // down the slope: he lets it roll, the camera goes up behind him until the lake and the castle lie before both of them. Never while something is still being said about the reel
  id: 'rise', kind: 'moment', at: 208, len: 7.0, in: 2.0, out: 2.0, v: (t) => lerp(6.6, 4.8, up(0, 2.4, t)) + 1.8 * up(4.6, 6.8, t), grow: [208], when: (g) => g.quest.left < -0.2, music: [[0, 'awe']],
  shots: [{ cam(c, S, t) { const s = c.g.rider.s, e = up(0, 4.4, t); c.at(s - lerp(4.6, 17, e), lerp(0.7, c.tall ? 2.6 : 0.2, e), lerp(2.4, c.tall ? 6.6 : 4.3, e), c.p); towards(c, lerp(0.5, 0.42, e), lerp(-0.02, c.tall ? -0.095 : 0.065, e)); c.f = lerp(50, c.tall ? 52 : 62, e); c.hand = 0.15; } }],
};
const back1 = {      // out of the cold water into the blossom: a crane that rises to the crowns behind him
  id: 'blossom', kind: 'moment', at: 866, len: 6.8, in: 2.0, out: 2.0, v: 6.6, music: [[0, 'awe']],
  shots: [{ cam(c, S, t) { const s = c.g.rider.s, e = up(0, 4.6, t); c.at(s - lerp(4.6, 15.5, e), lerp(0.7, 0.2, e), lerp(2.2, 7.6, e), c.p); c.at(s + 24, lerp(0, -4, e), lerp(1.4, 2.2, e), c.l); c.f = lerp(50, 54, e); c.hand = 0.15; } }],
};
const back2 = {      // home from the night: the camera drifts out over the flowers, and beside him the castle stands where it always stood
  id: 'again', kind: 'moment', at: 3601, len: 7.0, in: 2.2, out: 2.2, v: 5.8, music: [[0, 'calm']],
  shots: [{ cam(c, S, t) { const s = c.g.rider.s, e = up(0, 4.3, t), f = up(1.5, 7.0, t); c.at(s - lerp(4.6, c.tall ? 3.5 : 2.0, e) - 3 * f, lerp(0.7, 9.4, e), lerp(2.2, 4.4, e), c.p); towards(c, lerp(0.8, c.tall ? 0.55 : 0.48, e), lerp(-0.04, -0.09, e)); c.f = 54; c.hand = 0.15; } }],
};
export const scenes = [dive, rise, back1, back2];
