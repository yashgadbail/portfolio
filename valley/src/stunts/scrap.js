// The scenes of the scrapyard. The sleepers wake up behind him, one pair of eyes after the other, faster than he can ride; a crane arm closes the lane, and there is just room for a man who lays his motorcycle down. On the other side of it the hole into the city burns, and he slides into that.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from '../noise.js';
import { at } from '../land.js';
import { photo } from '../look.js';
import { Puffs, NOISE } from '../worlds/base.js';
import { Human, Dog } from '../worlds/scrap-robots.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rot = (x, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), TAU = Math.PI * 2, UP = V(0, 1, 0);
const _p = V(), _q = V(), _u = V(), _v = V(), _w = V(), _Q = new THREE.Quaternion(), _M = new THREE.Matrix4();
/** on between a and b, off again between c and d */
const span = (a, b, c, d, t) => smooth(a, b, t) * (1 - smooth(c, d, t));
/** a smooth line through given values at even distances */
const through = (K, k) => { const n = K.length - 1, x = clamp(k) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n, i + 2)]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };

// ---------- the escape in numbers: everything else is worked out from these
const EDGE = 2720, LEN = 10.1, HIT = 5.45, TURN = HIT - 0.95, DEEP = 52 * Math.PI / 180;       // HIT: the arm is over his head. TURN: the hole opens, 1.3 seconds before he is in the middle of it
const speed = (t) => 12 + 8 * smooth(3.4, 4.5, t) - 6.5 * smooth(5.0, 5.9, t) - 5.5 * smooth(6.0, 8.8, t);
const tilted = (t) => span(4.82, 5.24, 5.84, 6.30, t);
const lane = (t) => 0.15 * Math.sin(t * 1.1) - 0.35 * smooth(3.0, 3.5, t) + 0.15 * smooth(4.2, 5.2, t);
/** where he is at any second of it */
const RUN = (() => { const n = Math.ceil(LEN * 120), D = [0]; for (let i = 0; i < n; i++) D.push(D[i] + speed((i + 0.5) / 120) / 120); const far = D[n], s1 = EDGE - 1.5 * speed(LEN) + 0.05; return { s0: s1 - far, s: (t) => { const u = clamp(t, 0, LEN) * 120, i = Math.min(n - 1, Math.floor(u)); return s1 - far + lerp(D[i], D[i + 1], u - i) + Math.max(0, t - LEN) * speed(LEN); } }; })();
const GATE = RUN.s(HIT) + 0.15, UNDER = 1.13, PIVOT = 9.4, HOLE = RUN.s(TURN + 1.3) + 0.2;                  // the metre of the arm, how high it hangs over the lane, how far beside the lane it turns

// ---------- robots that run
/** a way through the yard: starts at an angle to the lane and swings into it. alpha: 0 along the lane, + to the right */
class Path {
  constructor(s, side, alpha, side1, len) {
    let c = 0; for (let i = 0; i < 50; i++) c += Math.sin(alpha * (1 - smooth(0, 1, (i + 0.5) / 50))) / 50; const T = Math.abs(alpha) > 0.02 ? clamp((side1 - side) / c, 1.5, 60) : 10; this.L = [[s, side, alpha]]; const d = 0.1, n = Math.ceil(len / d) + 40;
    for (let i = 0; i < n; i++) { const a = alpha * (1 - smooth(0, T, (i + 0.5) * d)); s += Math.cos(a) * d; side += Math.sin(a) * d; this.L.push([s, side, alpha * (1 - smooth(0, T, (i + 1) * d))]); }
  }
  /** the place after D metres; out.h is the turn of a model that looks along it */
  at(D, out, off = 0) { const x = D / 0.1, i = clamp(Math.floor(x), 0, this.L.length - 2), f = x - i, a = this.L[i], b = this.L[i + 1], g = lerp(a[2], b[2], clamp(f)); at(lerp(a[0], b[0], f) - Math.sin(g) * off, lerp(a[1], b[1], f) + Math.cos(g) * off, out); out.h = out.heading - g + Math.PI; return out; }
  /** how many metres until he is at this metre of the lane */
  to(s) { const i = this.L.findIndex((a) => a[0] >= s); return i < 0 ? this.L.length * 0.1 : i * 0.1; }
}
/** speeds up like something heavy, and stands still after `far` metres. [metres, speed] at any second */
function pace(t0, top, far, { k = 1.7, brake = 21, max = 15 } = {}) {
  const D = [0], v = [0], dt = 1 / 120; let x = 0, u = 0; for (let i = 0; i < 120 * 11; i++) { const left = far - x; if (left <= u * u / (2 * brake) + 0.002) u = Math.max(left > 0.004 ? 0.12 : 0, u - brake * dt); else u += Math.min(max, k * (top - u) + 2) * dt; u = Math.min(u, top); x = Math.min(far, x + u * dt); D.push(x); v.push(x >= far ? 0 : u); }
  return (t) => { const g = clamp((t - t0) / dt, 0, D.length - 1.001), i = Math.floor(g); return [lerp(D[i], D[i + 1], g - i), lerp(v[i], v[i + 1], g - i), (v[Math.min(i + 6, v.length - 1)] - v[Math.max(0, i - 6)]) / (12 * dt)]; };
}
/** where the feet come down: [foot, metre, how long before the body it lands, how far behind it it leaves] */
function prints(far, P, t0, end = [0.10, -0.06]) {
  const vAt = (() => { const T = []; for (let t = t0; t < t0 + 11; t += 0.02) T.push(P(t)); return (d) => T.find((q) => q[0] >= d) ?? [far, 0, 0]; })(), X = [0.5], S = [0.5]; while (X.length < 80) { const [, v, a] = vAt(X.at(-1)), L = clamp((a < -6 ? 0.42 : 0.55) + 0.145 * v, 0.5, 2.6); if (X.at(-1) + L * 0.6 > far) break; X.push(X.at(-1) + L); S.push(L); }
  const k = far / X.at(-1), L = [{ i: 0, x: 0.05, land: -9, off: 0.36 }, { i: 1, x: -0.05, land: -9, off: 0.10 }]; X.forEach((x, n) => { const [, , a] = vAt(x * k), l = S[n]; L.push({ i: (n + 1) % 2, x: x * k, land: x * k - (a < -6 ? 0.40 : Math.min(0.30, l * 0.42)), off: x * k + (a < -6 ? 0.20 : Math.min(0.43, l * 0.5)) }); });
  // the last two stay
  const q = L.at(-1), r = L.at(-2); q.x = far + end[0]; q.land = Math.min(q.x - 0.2, far - 0.12); q.off = 1e9; L.push({ i: r.i, x: far + end[1], land: far - 0.01, off: 1e9 }); r.off = Math.min(r.off, far - 0.28); for (const s of L) s.wide = 0.135 - 0.05 * smooth(2.0, 8, vAt(clamp(s.land, 0, far))[1]); return L;
}
const IRON = [0.105, 0.102, 0.098], SWING = { z: [-0.30, -0.50, -0.16, 0.36, 0.30], y: [0.20, 0.50, 0.55, 0.40, 0.156], tip: [0.75, 1.25, 0.85, 0.05, 0.06] }, STEP = { z: [-0.24, -0.20, 0.0, 0.24, 0.28], y: [0.19, 0.25, 0.22, 0.20, 0.156], tip: [0.55, 0.60, 0.20, -0.18, -0.05] };
/** weak devices: fewer of them at a time, and only those close by throw a shadow */
let LEAN = false;
class Bot extends Human {
  /** the same robots play in both scenes: what each of them does in one of them, to be taken up again when it begins */
  keep() { const { a, path, far, pace, plants, halt, kind, s, side, turn } = this; return { a, path, far, pace, plants, halt, kind, s, side, turn, at: this.root.position.clone(), ry: this.root.rotation.y }; }
  take(k) { const { at: p0, ry, ...o } = k; Object.assign(this, o); this.seen = undefined; this.root.position.copy(p0); this.root.rotation.y = ry; }
  /** a: { wake, go, top, far | end, side1, alpha, rise } ; without go he only wakes up and looks */
  plot(a) {
    this.a = a; if (a.go === undefined) return this; let far = a.far ?? 40; if (a.meet) { const [t, ds] = a.meet, D = pace(a.go, a.top, 999, a)(t)[0]; let s = RUN.s(t) + ds - D; for (let n = 0; n < 4; n++) { const w = new Path(s, a.side, a.alpha, a.side1, D + 5), i = Math.min(w.L.length - 1, Math.round(D * 10)); s += RUN.s(t) + ds - w.L[i][0]; } a.s = s; }
    this.path = new Path(a.s, a.side, a.alpha, a.side1, 130); if (a.end) far = this.path.to(a.end); this.far = far; this.pace = pace(a.go, a.top, far, a); this.plants = prints(far, this.pace, a.go, a.feet); this.halt = a.go + 1; while (this.halt < 11 && this.pace(this.halt)[0] < far - 0.02) this.halt += 0.02; return this;
  }
  /** the file calls it differently, depending on what else was in it */
  get skull() { return (this.sk ??= this.g.b.head ? 'head' : 'head_1'); }
  /** where foot i is, seen from the hips; k > 0 while it is in the air */
  leg(i, D, m, out) {
    let n = null, o = null; for (const s of this.plants) if (s.i === i) { if (s.land <= D) n = s; else { o = s; break; } } const loc = (s, x = 0) => { this.path.at(s.x, _w, (i ? 1 : -1) * s.wide); return this.local(_w, _u); };
    if (!o || D <= n.off) { const b = n.off < 1e8 ? smooth(n.off - 0.30, n.off, D) : 0, tip = lerp(0.55, 0.78, m) * b * (D > 0.01 ? 1 : 0); loc(n); out.z = _u.z + 0.12 * (1 - Math.cos(tip)) + this.ankle[i].y * Math.sin(tip); out.x = _u.x; out.y = _u.y + this.sole(i, tip); out.tip = tip; out.air = 0; return out; }
    const k = clamp((D - n.off) / (o.land - n.off)), z = lerp(through(STEP.z, k), through(SWING.z, k), m), y = lerp(through(STEP.y, k), through(SWING.y, k), m), tip = lerp(through(STEP.tip, k), through(SWING.tip, k), m), z0 = lerp(STEP.z[0], SWING.z[0], m), z1 = lerp(STEP.z[4], SWING.z[4], m), tp = lerp(0.55, 0.78, m);
    loc(n); const ax = _u.x, ay = _u.y; loc(o); const bx = _u.x, by = _u.y, e0 = (1 - k) ** 2, e1 = k * k, off0 = (n.x - n.off) + 0.12 * (1 - Math.cos(tp)) + this.ankle[i].y * Math.sin(tp) - z0, off1 = (o.x - o.land) - z1; out.set(lerp(ax, bx, smooth(0, 1, k)), y + lerp(ay, by, k) + e0 * (this.sole(i, tp) - lerp(STEP.y[0], SWING.y[0], m)), z + e0 * off0 + e1 * off1); out.tip = lerp(tip, tp, Math.max(0, 1 - k * 6)); out.air = k; return out;
  }
  /** a place in the yard, in his own axes */
  local(p, out) { const R = this.root.position, a = -this.root.rotation.y, x = p.x - R.x, z = p.z - R.z, y = p.y - R.y; return out.set(x * Math.cos(a) + z * Math.sin(a), p === _w ? this.w.h(p.x, p.z) - R.y : y, -x * Math.sin(a) + z * Math.cos(a)); }
  look(goal, k) { this.local(goal, _v); const y = Math.atan2(_v.x, _v.z), f = smooth(2.9, 2.3, Math.abs(y)); this.yaw = clamp(y, -1.4, 1.4) * k * f; this.pitch = clamp(-Math.atan2(_v.y - 1.62, Math.hypot(_v.x, _v.z)), -0.5, 0.5) * k * f; }
  /** everything about him at second t. eye: what he looks at */
  live(t, eye, cam, high) {
    // those far away move in every second picture only, each half of them in turn
    const F = this.root.position; if (this.seen !== undefined && t > this.seen && t - this.seen < 0.020 && (cam.x - F.x) ** 2 + (cam.z - F.z) ** 2 > (LEAN ? 100 : 400)) return; this.seen = t;
    const a = this.a, T = (this.T = Math.max(0, t - a.wake)); this.awake = T > 0; this.idle = t + this.i; this.on.value = T <= 0 ? 0 : T < 0.42 ? (Math.sin(T * 71 + this.i) > -0.2 ? 0.9 : 0.1) * smooth(0, 0.12, T) : 1; this.pulse.value = 0.35 * Math.exp(-3 * T) * (T > 0 ? 1 : 0);
    if (a.go === undefined) { this.look(eye, smooth(0.25, 0.8, T)); this.T = T * (a.quick ?? 1.6); this.pose(0); } else this.run(t, eye);
    const R = this.root.position, d = Math.hypot(cam.x - R.x, cam.y - high - R.y, cam.z - R.z), n = d > 9 ? 1 : 0; if (this.lod[1]) { this.lod[0].visible = !n; this.lod[1].visible = !!n; } const on = d < (LEAN ? 11 : 32); if (on !== this.dark) { this.dark = on; for (const m of this.lod) m.castShadow = on; }
  }
  run(t, eye) {
    const g = this.g, a = this.a, [D, v, acc] = this.pace(t), T = this.T, m = smooth(2.0, 8, v), mv = smooth(0, 1.4, v); this.path.at(D, _p); this.root.position.set(_p.x, this.w.h(_p.x, _p.z), _p.z); this.root.rotation.y = _p.h; this.look(eye, smooth(0.08, 0.5, T)); g.reset();
    const up = smooth(0.15, 0.8, T), hd = smooth(0.05, 0.45, T), F = [this.leg(0, D, m, _f0), this.leg(1, D, m, _f1)], swing = F.map((f) => clamp(f.z * 2.0, -1, 1)); let land = 0, next = 1; for (const q of this.plants) { if (q.land <= D) land = Math.max(land, q.land); else { next = q.land; break; } } const ph = clamp((D - land) / Math.max(0.05, next - land)), bob = Math.cos((ph - 0.18) * TAU) * mv;
    const P = V(0, 0.939 - 0.055 * (1 - up) - 0.028 * mv - 0.070 * m - bob * lerp(0.012, 0.030, m), this.hip.z), push = clamp(acc * 0.016, -0.30, 0.20); let pt = 0.08 * (1 - up) + 0.03 * mv + 0.09 * m + push * 0.7, sp = 0.20 * (1 - up) + 0.09 * m + push * 0.5, ch = 0.17 * (1 - up) + 0.05 * m, nk = 0.36 * (1 - hd), he = 0.36 * (1 - hd); const tw = (swing[1] - swing[0]) * 0.10 * mv;
    // down: he throws himself after him, one hand far out
    const low = a.lunge ? a.lunge(t) : 0; if (low) { P.y = lerp(P.y, 0.60, low); P.z += 0.10 * low; pt += 0.42 * low; sp += 0.34 * low; ch += 0.16 * low; }
    // he has stopped at the arm. That is not the end for him: he bends to look under it, or takes hold of it, or begins to climb through
    let Y = 0, hang = 0, tilt = 0, yc = 0, zc = 0; const E = a.fin, q0 = E ? t - Math.max(this.halt + 0.04, E.t) : 0; if (q0 > 0) {
      const e = smooth(0, E.d ?? 0.55, q0); if (E.yaw) Y = E.yaw * e; if (E.x) { const x = E.x * smooth(0, 0.95, q0); P.x += x; tilt = -x * 0.9; P.y -= Math.abs(x) * 0.25; }
      if (E.low) { P.y -= E.low * e; P.z -= 0.10 * e; pt += (0.30 + E.low * 0.8) * e; sp += 0.34 * e; ch += 0.14 * e; }
      if (E.hold || E.climb) { at(GATE - 0.47, a.side1, _w); this.local(_w, _u); yc = _u.y; zc = _u.z; hang = smooth(0, 0.30, q0); const f = smooth(0, 0.5, q0); pt += 0.10 * f; sp += 0.16 * f; ch += 0.08 * f; P.z += 0.05 * f; P.y -= 0.02 * f; }
      if (E.climb) { const c = smooth(0.24, 0.74, q0), f = smooth(0.52, 1.00, q0), o = smooth(0.92, 1.45, q0); P.y += 0.33 * c + 0.07 * f + 0.12 * o; P.z += 0.08 * c + 0.05 * f + 0.14 * o; pt += 0.20 * c + 0.12 * o; sp += 0.10 * c; tilt += -0.10 * f;
        for (const n of [0, 1]) { F[n].y += 0.30 * c + 0.10 * o; F[n].z -= 0.08 * c; F[n].tip = lerp(F[n].tip, 0.75, c); } F[0].x = lerp(F[0].x, 0.22, f); F[0].y = lerp(F[0].y, yc + 1.29 + this.sole(0, 0.25), f) + 0.06 * Math.sin(Math.PI * f); F[0].z = lerp(F[0].z, zc + 0.02, f); F[0].tip = lerp(F[0].tip, 0.25, f); } }
    // out of the scrap: hands on the ground, feet under him, up
    let rise = 1, G = 0, pole = 0; if (a.rise !== undefined) { rise = clamp((t - a.rise) / 1.45); const x = 1 - smooth(0, 0.55, rise), y = 1 - smooth(0.30, 1, rise), from = V(0, lerp(0.42, 0.135, x), lerp(-0.16, -0.42, x)); P.lerp(from, y); pt = lerp(pt, lerp(0.55, -0.30 + 0.14 * hd, x), y); sp = lerp(sp, lerp(0.35, 0.30 - 0.2 * hd, x), y); ch = lerp(ch, 0.20, y); G = 1 - smooth(0.30, 0.62, rise); pole = x;
      if (x > 0) { const l = 1 - smooth(0.05, 0.50, rise), arc = Math.sin(Math.PI * l) * 0.09; F[0].x = lerp(F[0].x, 0.21, l); F[0].z = lerp(F[0].z, 0.34, l); F[0].tip = -1.12 * l; F[0].y = lerp(F[0].y, this.sole(0, -1.12) - 0.004, l) + arc; }
      if (rise < 0.75) { const r = 1 - smooth(0.35, 0.75, rise); F[1].x = lerp(F[1].x, -0.17, r); F[1].z = lerp(F[1].z, 0.08, r); F[1].y += Math.sin(Math.PI * r) * 0.07; } }
    // the head does not bob, sway or turn away: it is held on him
    const all = pt + sp + ch, y = this.yaw, x = this.pitch, still = smooth(0.1, 0.5, T); g.place('pelvis', P); g.turn('pelvis', pt, tw * 0.9 + Y * 0.3, tilt); g.turn('spine', sp, y * 0.10 - tw * 1.1 + Y * 0.35, -tilt * 0.7); g.turn('chest', ch, y * 0.16 - tw * 1.3 + Y * 0.35, -tilt * 0.5); const hold = clamp(all, -0.2, 0.95) * still; g.turn('neck', nk + x * 0.4 - hold * 0.45, y * 0.30 + tw * 0.7 - Y * 0.4, 0); g.turn(this.skull, he + x * 0.6 - hold * 0.5, y * 0.44 + tw * 0.6 - Y * 0.6, 0);
    for (const i of [0, 1]) {
      const s = 'LR'[i], k = i ? -1 : 1, f = F[i]; g.reach('thigh' + s, 'shin' + s, 'foot' + s, f, V(k * lerp(0.05, 0.22, pole), lerp(0.12, 1, pole), 1), rot(f.tip, 0, 0));
      g.turn('arm' + s, -all * 0.9 + swing[i] * lerp(0.45, 0.72, m) * mv + 0.16 * m, 0, k * (0.05 + 0.03 * m)); g.turn('fore' + s, lerp(-0.22, -0.92, m) - 0.20 * mv + swing[i] * 0.22 * m, 0, 0); g.turn('hand' + s, -0.05, 0, 0); let bend = -0.12 - 0.25 * m;
      const put = (goal, k1, palm, pl = V(k * 0.85, -0.35, -0.6)) => { const b = ['arm', 'fore', 'hand'].map((n) => g.b[n + s].o), old = b.map((o) => o.quaternion.clone()); g.reach('arm' + s, 'fore' + s, 'hand' + s, goal, pl, palm); b.forEach((o, j) => o.quaternion.copy(old[j].slerp(o.quaternion, k1))); };
      if (G > 0) put(V(k * 0.40, 0.085, -0.36), G, this.palm[i](V(k * 0.35, -0.06, 0.94), V(0, -1, 0)), V(k * 0.9, 0.1, -0.7));
      if (hang > 0) { put(V(k * 0.25 + P.x, yc + 1.355, zc), hang, this.palm[i](V(-k * 0.10, -0.12, 1), V(0, -1, 0)), V(k * 0.85, -0.25, -0.55)); bend = lerp(bend, -1.05, smooth(0.2, 0.36, q0)); }
      const r = a.grab?.[i]; if (r) { const w = r.k(t); if (w > 0.001) { r.at(t, _w2); this.local(_w2, _v); const sh = g.now('arm' + s, V()), d = _v.clone().sub(sh), l = d.length(); d.normalize(); const goal = sh.clone().addScaledVector(d, Math.min(l - 0.12, 0.575)); put(goal, w, this.palm[i](d.clone().add(V(0, 0.08, 0)), V(0, -1, 0).addScaledVector(d, 0.1)), V(k * 0.7, -0.6, -0.4)); bend = lerp(lerp(-0.12, 0.30, w), -1.15, r.shut?.(t) ?? 0); } }
      g.turn('fing' + s, 0, 0, k * bend);
    }
  }
}
const _f0 = V(), _f1 = V(), _w2 = V();
/** the glare of small bright lamps, as a lens sees it: two for each robot, only from in front */
class Glare {
  constructor(root, n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 iA; varying vec2 vQ; varying float vA; void main(){ vec4 v = viewMatrix*modelMatrix*vec4(iA.xyz,1.0); float d = -v.z; v.xyz *= 1.0-0.07/max(d,0.2); vA = iA.w*exp(-d*0.006)*smoothstep(0.3,1.2,d); v.xy += position.xy*max(0.052, d*0.0072); vQ = position.xy; gl_Position = iA.w < 0.01 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*v; }',
      fragmentShader: 'varying vec2 vQ; varying float vA; void main(){ float r = dot(vQ,vQ); if (r > 1.0) discard; float a = exp(-r*26.0)*3.2+exp(-r*5.0)*0.34*(1.0-r); gl_FragColor = vec4(vec3(0.58,0.86,1.0)*a*vA, 1.0); }' })); this.m.frustumCulled = false; this.m.renderOrder = 8; root.add(this.m);
  }
  live(bots, cam, high) {
    let n = 0; const A = this.a.array; for (const b of bots) { if (b.on.value < 0.02 || !b.root.visible) continue; const c = Math.cos(b.root.rotation.y), s = Math.sin(b.root.rotation.y), R = b.root.position; b.g.carry(b.skull, b.gL ??= V(-0.0087, 1.64, 0.13), _u); b.g.carry(b.skull, b.gF ??= V(-0.0087, 1.64, 1.13), _v); const X = (q, o) => o.set(R.x + q.x * c + q.z * s, R.y + q.y, R.z - q.x * s + q.z * c); X(_u, _p); X(_v, _q); _q.sub(_p); _w.set(cam.x - _p.x, cam.y - high - _p.y, cam.z - _p.z).normalize(); const f = smooth(0.05, 0.75, _q.dot(_w)) * b.on.value; if (f < 0.02) continue;
      for (const e of [0.0506, -0.0680]) { const x = (b['e' + e] ??= V(e, 1.64, 0.115)); b.g.carry(b.skull, x, _u); X(_u, _p); A.set([_p.x, _p.y, _p.z, f], n++ * 4); } }
    this.m.geometry.instanceCount = n; this.a.needsUpdate = true;
  }
}
/** the machine dogs: a gallop, hind legs then front legs */
const LEG = [['FL', 1, 1, 0.50], ['FR', -1, 1, 0.62], ['RL', 1, -1, 0.0], ['RR', -1, -1, 0.10]], A1 = 0.235, A2 = 0.276, STRIDE = 2.3;
class Hound extends Dog {
  /** twenty small parts: far away the smallest are left out, and only the big ones throw a shadow */
  shade(d) { const n = d < (LEAN ? 5 : 9) ? 2 : d < (LEAN ? 12 : 24) ? 1 : 0; if (n === this.dark) return; this.dark = n; this.body.traverse((m) => { if (!m.isMesh) return; const c = m.geometry.index?.count ?? 0; m.castShadow = n > 0 && c > (n === 2 ? 1700 : 9000); m.visible = n === 2 || c > 1400; }); }
  plot(a) { this.a = a; let s = a.s; if (a.meet) { const D = pace(a.go, a.top, 999, a)(a.meet[0])[0]; s = RUN.s(a.meet[0]) + a.meet[1] - D * 0.96; } this.path = new Path(s, a.side, a.alpha, a.side1, 130); this.far = a.end ? this.path.to(a.end) : a.far ?? 60; this.pace = pace(a.go, a.top, this.far, a); return this; }
  live(t, eye, cam, high) {
    const a = this.a, T = Math.max(0, t - a.wake), [D, v, acc] = this.pace(t), up = smooth(0.1, 0.55, T), m = smooth(0.4, 5, v); this.awake = T > 0; this.on.value = T > 0 ? 1 : 0; this.pulse.value = Math.exp(-3 * T) * (T > 0 ? 1 : 0); this.path.at(D, _p); this.root.position.set(_p.x, this.w.h(_p.x, _p.z), _p.z); this.root.rotation.y = _p.h;
    const S = STRIDE * smooth(-1, 7, v), n = D / STRIDE, B = this.lift, h = lerp(0.235, 0.475, up) - 0.05 * m + 0.035 * m * Math.sin((n + 0.15) * TAU); B.position.set(0, h - 0.5, 0); B.rotation.set(0.10 * m * Math.sin((n + 0.52) * TAU) - clamp(acc * 0.012, -0.15, 0.12), 0, 0); void S; this.root.updateMatrixWorld(true); if (this.n.head) this.n.head.rotation.set((1 - up) * 0.35 - 0.10 * m * Math.sin((n + 0.52) * TAU), 0, 0);
    const reach = 0.27, st = 2 * reach / STRIDE;
    LEG.forEach(([q, sx, sz, ph], i) => {
      const x = n - ph, c = Math.floor(x), f = x - c; let d, lift = 0; const land = (k) => clamp((k + ph + st / 2) * STRIDE, 0, this.far); if (f < st) d = land(c); else { const k = (f - st) / (1 - st), e = k * k * (3 - 2 * k); const p0 = land(c), p1 = land(c + 1); d = lerp(p0, p1, e); lift = Math.sin(Math.PI * k) * lerp(0.075, 0.16, m) * smooth(0, 0.35, p1 - p0); /* also the first and the last short steps are lifted, not dragged */ }
      this.path.at(d + sz * 0.315, _q, -sx * -1 * -0.205); _q.y = this.w.h(_q.x, _q.z) + lift + this.w.root.position.y + 0.030; const hip = this.n['hip_' + q], th = this.n['thigh_' + q], sh = this.n['shin_' + q]; hip.rotation.set(0, 0, 0); hip.updateWorldMatrix(true, false); _M.copy(hip.matrixWorld).invert(); _q.applyMatrix4(_M);
      const sp = sx * 0.100, a1 = Math.atan2(_q.x, -_q.y) - Math.asin(clamp(sp / Math.max(0.12, Math.hypot(_q.x, _q.y)), -0.95, 0.95)); hip.rotation.z = clamp(a1, -0.7, 0.7) * up; const y = -Math.sqrt(Math.max(0.0004, _q.x * _q.x + _q.y * _q.y - sp * sp)), z = _q.z, L = Math.min(Math.hypot(y, z), (A1 + A2) * 0.998), g0 = Math.atan2(z, -y), c1 = Math.acos(clamp((A1 * A1 + L * L - A2 * A2) / (2 * A1 * L), -1, 1)), c2 = Math.acos(clamp((A1 * A1 + A2 * A2 - L * L) / (2 * A1 * A2), -1, 1)), ta = g0 - c1, sa = ta + Math.PI - c2; th.rotation.x = -(ta - this.tr); sh.rotation.x = -((sa - this.sr) - (ta - this.tr));
    });
    const R = this.root.position, d = Math.hypot(cam.x - R.x, cam.y - high - R.y, cam.z - R.z); this.shade(d); void eye;
  }
}

// ---------- the arm: a jib that hangs at the height of a man's chest, turning on the stump of a mast. Both are pieces of the crane that stands there anyway
function piece(mesh, axis, lo, hi) {
  const G = mesh.geometry, P = G.attributes.position, I = G.index.array, k = mesh.scale.x, o = mesh.position.getComponent(axis), use = new Map(), ix = [], get = (n) => P.getComponent(n, axis) * k + o; for (let i = 0; i < I.length; i += 3) { const z = (get(I[i]) + get(I[i + 1]) + get(I[i + 2])) / 3; if (z < lo || z > hi) continue; for (let j = 0; j < 3; j++) { const n = I[i + j]; if (!use.has(n)) use.set(n, use.size); ix.push(use.get(n)); } }
  const g = new THREE.BufferGeometry(), src = [...use.keys()]; for (const [name, A] of Object.entries(G.attributes)) { const n = A.itemSize, F = new Float32Array(src.length * n); src.forEach((v, i) => { for (let c = 0; c < n; c++) F[i * n + c] = name === 'position' ? A.getComponent(v, c) * k + mesh.position.getComponent(c) : A.getComponent(v, c); }); g.setAttribute(name, new THREE.BufferAttribute(F, n)); } g.setIndex(ix); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
class Gate {
  constructor(w, root) {
    const find = (n) => { let r; w.crane.traverse((o) => { if (!r && o.isMesh && o.name === n) r = o; }); return r; }, jib = find('slewing_mesh'), mast = find('body'), mat = photo(jib.material.clone(), { key: 'gate', tint: [0.40, 0.305, 0.165], vertexPars: 'varying vec3 vRest;', transform: 'vRest = position;', fragPars: `varying vec3 vRest; float gT; ${NOISE}`,
      color: '{ vec2 a = vec2(vRest.z*1.3+vRest.x*0.7, vRest.y*1.7+vRest.x*0.9); float n = fb(a), m = fb(a*6.3+4.0), up = (vec4(normalize(vNormal),0.0)*viewMatrix).y; gT = smoothstep(0.44,0.58,n*0.6+m*0.45); diffuseColor.rgb = mix(diffuseColor.rgb*(0.75+0.5*m), vec3(0.105,0.046,0.022)*(0.5+1.1*m), gT); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17,0.125,0.085), smoothstep(0.5,1.0,up)*0.45); }', rough: 'roughnessFactor = mix(0.62, 0.95, gT);' }), mk = (g, m = mat) => { const o = new THREE.Mesh(g, m); o.castShadow = g.type === 'BufferGeometry'; o.receiveShadow = true; o.userData.mine = true; return o; };
    this.w = w; this.g = new THREE.Group(); root.add(this.g); at(GATE, PIVOT, _p); this.g.position.set(_p.x, w.h(_p.x, _p.z) - 0.05, _p.z); this.h0 = _p.heading; const K = 0.66, base = mk(piece(mast, 1, -1, 9)); base.scale.setScalar(K); base.rotation.y = _p.heading; this.g.add(base); this.top = 8.9 * K;
    // the jib without the part where its own ropes are fixed; its far end is the tip
    this.arm = new THREE.Group(); this.g.add(this.arm); const J = (this.J = 0.72), b = mk(piece(jib, 2, 30.2, 60)); b.scale.setScalar(J); at(GATE, 0, _q); const road = w.h(_q.x, _q.z) - this.g.position.y; b.position.set(0, road + UNDER - 0.33 * J, -30.2 * J + 0.55); this.arm.add(b); this.tip = (51.4 - 30.2) * J + 0.55; this.low = road + UNDER;
    const steel = w.sling[0].material, ring = mk(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 28), steel); ring.position.y = this.low - 0.1; this.arm.add(ring); const rope = (a, c) => { const d = c.clone().sub(a), o = mk(new THREE.CylinderGeometry(0.022, 0.022, d.length(), 6), steel); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); this.arm.add(o); }; const y = this.low + 1.72 * J * 0.98; for (const r of [6.4, 12.4]) rope(V(0, this.top, 0.1), V(0, y, r)); const cap = mk(new THREE.CylinderGeometry(0.34, 0.5, 0.5, 16), steel); cap.position.y = this.top; this.arm.add(cap);
    this.lamp = { value: 0 }; const red = photo(new THREE.MeshStandardMaterial({ color: 0x140404, roughness: 0.3 }), { key: 'gatelamp', uniforms: { uOn: this.lamp }, fragPars: 'uniform float uOn;', glow: 'totalEmissiveRadiance += vec3(7.0,0.22,0.08)*uOn;' }); const l = mk(new THREE.CylinderGeometry(0.055, 0.065, 0.13, 12), red); l.position.set(0, y + 0.10, this.tip - 0.5); this.arm.add(l);
  }
  /** 0: straight across the lane; more: still open, pointing back towards him */
  open(t) { const k = clamp((t - 3.3) / (HIT - 0.02 - 3.3)), e = k * k * (3 - 2 * k), after = t - HIT; return 1.12 * (1 - e) - (after > 0 ? 0.035 * Math.sin(after * 7) * Math.exp(-after * 2.6) : 0); }
  live(t) { this.arm.rotation.y = this.h0 - Math.PI / 2 - this.open(t); const j = t - HIT - 0.12; this.arm.rotation.z = 0; this.arm.rotation.x = 0.002 * Math.sin(t * 9) + (j > 0 ? 0.010 * Math.sin(j * 26) * Math.exp(-j * 5) : 0); this.lamp.value = t > 3.2 ? 1 : 0; }
}

// ---------- sparks: what the foot rest tears off, each one thrown once, bouncing once
class Sparks {
  constructor(root, n, place) {
    const g = new THREE.BoxGeometry(1, 1, 1), m = photo(new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }), { key: 'spark', glow: 'totalEmissiveRadiance += vec3(16.0,4.6,0.5);' }); this.m = new THREE.InstancedMesh(g, m, n); this.m.frustumCulled = false; root.add(this.m); const R = rng(41);
    this.L = Array.from({ length: n }, (_, i) => { const t = 5.20 + 0.72 * Math.pow((i + R()) / n, 0.9), p = place(t, V()), f = 0.25 + 0.50 * R(); return { t, p, v: V(0.5 - 3.6 * R(), 0.7 + 3.1 * Math.pow(R(), 1.5), f), life: 0.30 + 0.40 * R(), r: 0.005 + 0.005 * R() }; });
  }
  live(t, dir) {
    let n = 0; const X = (q, a, out) => { const s = speed(q.t); out.copy(q.p); out.x += (dir.x * s * q.v.z + dir.z * -q.v.x) * a; out.z += (dir.z * s * q.v.z + dir.x * q.v.x) * a; let y = q.v.y * a - 4.9 * a * a; if (y < 0) { const b = q.v.y / 4.9, c = a - b; y = Math.max(0, q.v.y * 0.38 * c - 4.9 * c * c); } out.y += y; return out; };
    for (const q of this.L) { const a = t - q.t; if (a < 0 || a > q.life) continue; X(q, a, _u); X(q, Math.max(0, a - 0.042), _v); _w.copy(_u).sub(_v); const l = Math.max(0.012, _w.length()), k = 1 - (a / q.life) ** 2; _M.compose(_u.addScaledVector(_w, -0.5), _Q.setFromUnitVectors(UP, _w.divideScalar(l || 1)), _q.set(q.r * k, l, q.r * k)); this.m.setMatrixAt(n++, _M); }
    this.m.count = n; this.m.visible = n > 0; this.m.instanceMatrix.needsUpdate = true;
  }
}

/** dust that he raises, as a thread behind him: every puff has its own second */
class Trail {
  constructor(root, w, t0, t1, every, place, life, much = 0.05) {
    this.d = new Puffs(root, Math.ceil((t1 - t0) / every) + 1, { color: [0.40, 0.30, 0.21], light: [1.0, 0.70, 0.40], grow: 2.3, alpha: much }); this.plan = (place) => { const R = rng(9), J = () => R() - 0.5; this.L = []; this.t = 1e9; for (let t = t0; t < t1; t += every) { place(t); this.L.push([t, _p.x + J() * 0.2, w.h(_p.x, _p.z) + 0.06, _p.z + J() * 0.2, J() * 0.9, 0.15 + 0.4 * R(), J() * 0.9, life * (0.7 + 0.6 * R())]); } }; this.plan(place);
  }
  live(t) { if (t < this.t) { this.n = 0; this.d.i = 0; for (let i = 0; i < this.d.n; i++) this.d.a.array[i * 4 + 3] = -999; this.d.a.needsUpdate = true; } this.t = t; while (this.n < this.L.length && this.L[this.n][0] <= t) { const [q, ...o] = this.L[this.n++]; this.d.u.uNow.value = q; this.d.emit(...o); } this.d.u.uNow.value = t; }
}

// ---------- everybody who takes part, made once for this world
const casts = new WeakMap();
function cast(g, w) {
  let C = casts.get(w); if (C) return C; const src = w.bots.find((b) => b instanceof Human && b.kind === 'stand'), hound = w.bots.find((b) => b instanceof Dog); const few = g.level > 1 || g.lean > 0;
  const bot = (o, i) => { const b = new Bot(w, src.body, { kind: 'stand', s: 2600, side: 8, turn: 0, paint: IRON, i, ...o }); b.root.removeFromParent(); return b; }; C = { few, bots: [], dogs: [], bot }; C.make = (n) => { src.g.reset(); while (C.bots.length < n) C.bots.push(bot({ kind: C.bots.length % 3 === 1 ? 'slump' : 'stand' }, C.bots.length + 40)); src.pose(0); };
  C.dog = (i) => { const d = new Hound(w, hound.body, { s: 2600, side: 8, turn: 0, paint: IRON, i }); d.root.removeFromParent(); return d; }; casts.set(w, C); return C;
}
/** no water where he slides: sparks and puddles do not go together. Gives back what puts it there again */
function dry(o, a, b) { const W = o.map.image.width, H = o.map.image.height, at_ = (s) => (s - o.s0) / (o.s1 - o.s0) * (W - 1), i0 = Math.floor(at_(a - 4)), i1 = Math.ceil(at_(b + 4)), old = o.D.slice(); for (let i = i0; i <= i1; i++) { const s = o.s0 + i / (W - 1) * (o.s1 - o.s0), k = smooth(a - 4, a, s) * (1 - smooth(b, b + 4, s)); for (let j = 0; j < H; j++) { const n = j * W + i; o.D[n] = Math.min(o.D[n], lerp(255, 96, k)); } } o.map.needsUpdate = true; return () => { o.D.set(old); o.map.needsUpdate = true; }; }
/** what the hole has swallowed whole is not drawn any more: nobody sees it. And once it has taken everything around the eye, the shadows of the yard stay as they are */
function swallow(S, x, t) {
  const w = S.w, R = x.r * 0.78, inside = (p, r) => R > Math.hypot(p.x - x.c.x, p.z - x.c.z) + r, on = !!x.now && R > 0; for (const b of S.bots) if (b.root.visible && on && inside(b.root.position, 2.0)) b.root.visible = false; for (const b of S.dogs) if (b.root.visible && on && inside(b.root.position, 1.3)) b.root.visible = false;
  S.gate.g.visible = !(on && inside(S.gate.g.position, S.gate.tip + 1)); { const v = !(on && inside(w.bus.position, 9)); w.bus.visible = v; for (const m of w.sling) m.visible = v; } S.took = on && inside(S.r.root.position, 3.4); w.light.shadow.autoUpdate = !(on && (x.bare > 14 || LEAN && t > TURN + 1.75));
}
const heading = (r) => _q.set(-Math.sin(r.heading), 0, -Math.cos(r.heading));

/** who chases him. meet: [second, metres ahead of him at that second]; end: the metre where he stops */
const CAST = [
  // the hand on the right, and the one on the left
  { side: 7.2, alpha: -1.2, side1: 0.72, go: 0.95, top: 14.2, meet: [3.45, -0.62], end: GATE - 0.98, grab: 1, fin: { t: 6.0, hold: 1, yaw: 0.10 } },
  { side: -6.4, alpha: 1.15, side1: -1.60, go: 0.90, top: 14.0, meet: [3.45, -2.0], end: GATE - 2.0, fin: { t: 6.0, low: 0.34, yaw: 0.16 } },
  // the one that nearly has him. He is the one that will not leave it at that
  { side: -6.2, alpha: 0.95, side1: -1.85, go: 3.35, wake: 2.6, top: 14.6, k: 2.6, max: 19, brake: 62, meet: [5.2, -0.45], end: GATE - 0.92, hero: true, fin: { t: 7.05, climb: 1 } },
  { side: 8.6, alpha: -1.1, side1: 2.3, go: 1.15, wake: -0.10, rise: -0.34, top: 13.6, meet: [3.4, -4.6], end: GATE - 2.4, fin: { t: 6.0, yaw: -0.25, x: 0.05 } },
  { side: -7.6, alpha: 1.1, side1: -3.8, go: 1.10, wake: -0.20, rise: -0.42, top: 14.4, meet: [3.4, -5.2], end: GATE - 1.0, fin: { t: 6.25, hold: 1, yaw: -0.12, d: 0.5 } },
  { side: 5.2, alpha: -1.0, side1: 0.25, go: 0.75, top: 13.9, meet: [3.4, -7.5], end: GATE - 3.3, fin: { t: 6.0, low: 0.26, yaw: -0.18 } },
  { side: -5.4, alpha: 1.0, side1: -1.9, go: 0.72, top: 13.8, meet: [3.4, -9.2], end: GATE - 3.9, fin: { t: 6.2, yaw: 0.20, x: -0.06 } },
  { side: 7.4, alpha: -1.0, side1: 3.5, go: 0.80, top: 13.8, meet: [3.4, -8.6], end: GATE - 1.6, fin: { t: 6.1, low: 0.30, yaw: -0.22 } },
  { side: -7.2, alpha: 1.0, side1: -4.0, go: 0.78, top: 13.7, meet: [3.4, -11.5], end: GATE - 2.6, fin: { t: 6.1, yaw: 0.25, x: 0.05 } },
  { side: 4.0, alpha: -0.9, side1: 1.95, go: 1.12, wake: -0.15, rise: -0.38, top: 14.0, meet: [3.4, -15.0], end: GATE - 4.9, fin: { t: 6.1, yaw: 0.15, x: 0.05 } },
  // and two who come out from between the heaps when he is almost past them
  { side: 6.0, alpha: -0.85, side1: 1.75, go: 3.45, wake: 2.9, top: 14.2, k: 2.4, max: 18, brake: 50, meet: [5.3, -2.1], end: GATE - 1.2, near: 1, fin: { t: 5.7, low: 0.55, yaw: 0.12, d: 0.4 } },
  { side: -6.6, alpha: 0.85, side1: -2.75, go: 3.35, wake: 2.75, top: 14.0, k: 2.4, max: 18, brake: 50, meet: [5.3, -3.3], end: GATE - 1.3, near: 1, fin: { t: 5.7, low: 0.48, yaw: -0.10, d: 0.4 } },
];
/** the last ones of the pack */
const REAR = [6, 8, 9];
/** the metre of the quiet scene. Riding starts at about 2043 and the escape at 2583: there is room for one with twenty seconds on both sides, and this is it */
const NAP = 2287;
/** and those who only wake up and look: [metre, side] */
const WATCH = [[2577.5, 4.6], [2571, -5.0], [2564, 5.4], [2558, -5.6], [2553, 4.4], [2547, -5.2], [2543, 4.6], [2591, -7.2]];
const HOUNDS = [
  { side: 6.8, alpha: -0.8, side1: 3.0, go: 1.7, wake: 1.2, top: 12.6, meet: [3.2, -0.2], end: GATE - 3.2 },
  { side: -7.2, alpha: 0.8, side1: -3.1, go: 1.3, wake: 0.9, top: 12.8, meet: [3.2, -3.4], end: GATE - 3.6 },
  { side: -6.6, alpha: 0.7, side1: -3.4, go: 0.8, wake: 0.4, top: 13.0, meet: [3.2, -7.0], end: GATE - 6.0 },
];
/** the eyes light up one after the other along the lane, three times as fast as he rides */
const wave = (s) => 0.12 + Math.max(0, s - 2541) / 38;

/** real time stands almost still while he slides: how much film time before t a sound has to begin that needs so many seconds until then */
const SLOW = (t) => 1 - 0.68 * span(5.20, 5.32, 5.84, 6.02, t), ago = (t, sec) => { while (sec > 0) { sec -= 0.01 / SLOW(t); t -= 0.01; } return t; }, real = (a, b) => { let n = 0; for (let t = a; t < b; t += 0.01) n += 0.01 / SLOW(t); return n; };
/** a place in the world, for the ear. o: something with a root, or a function that writes the place into a vector */
const ear = (S, o, more) => { const p = o.root ? o.root.position : o(_q); return { x: p.x, y: p.y + S.w.root.position.y + (o.root ? 1 : 0), z: p.z, ...more }; };
const HEARD = [];
/** what is heard of the robots follows from what they do: eyes, joints, and every foot that comes down near the camera */
function listen(S) {
  const L = HEARD; L.length = 0; const run = S.bots.filter((b) => b.a.go !== undefined), by = [...S.bots].sort((a, b) => a.a.wake - b.a.wake);
  let last = -1; for (const b of by) { const t = b.a.wake + 0.02; if (t < 0 || t > 1.6 || t - last < 0.13) continue; last = t; L.push([t, 'eyeson', () => ear(S, b, { gain: 0.8 })]); }
  L.push([0.62, 'servo2', () => ear(S, run[3] ?? run[0], { gain: 0.8 })], [1.15, 'servo2', () => ear(S, run[4] ?? run[0], { gain: 0.55, len: 1.1 })], [3.36, 'servo2', () => ear(S, run[2], { gain: 0.7, len: 1.0 })]);
  // whoever runs next to the camera
  for (const [n, a, b, gain] of [[9, 1.5, 3.05, 0.9], [5, 1.4, 3.05, 0.5], [0, 2.9, 4.35, 0.8], [1, 2.9, 4.35, 0.6], [2, 4.2, 6.0, 1.0]]) { const q = run[n]; if (!q) continue; let was = -1; for (let t = a; t < b; t += 0.01) { const D = q.pace(t)[0], k = q.plants.reduce((m, s, i) => (s.land <= D ? i : m), 0); if (was >= 0 && k > was) L.push([t, 'step', () => ear(S, q, { gain, size: 0.26 })]); was = k; } }
  const me = (S) => ear(S, (o) => S.back(o, -0.3, 0.2, 0)), IN = TURN + 1.3;
  L.push([3.62, 'launch', (S) => ({ of: () => me(S), gain: 0.9, len: 1.9 })], [ago(HIT, 1.35), 'cranearm', (S) => ({ of: () => { at(GATE, 0, _q); return ear(S, () => _q); }, len: 2.7 })], [4.92, 'breathin', { gain: 0.6 }], [5.10, 'skid', (S) => ({ of: () => me(S), len: real(5.10, 6.0) })], [5.12, 'drop', { gain: 0.8 }], [5.22, 'sparks', (S) => ({ of: () => me(S), len: real(5.22, 5.92) })], [HIT + 0.12, 'clank', (S) => ear(S, () => S.gate.g.position)], [5.62, 'servo2', () => ear(S, run[2], { gain: 0.8, len: 0.9 })], [ago(IN, 1.4), 'riser', { len: 1.4, gain: 0.7 }]);
  L.sort((a, b) => a[0] - b[0]);
}
/** how high the scrap reaches at a place of the yard */
function onto(w, x, z) {
  const ray = new THREE.Raycaster(_v.set(x, 60, z), V(0, -1, 0)), t = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); let y = w.h(x, z); t.matrixAutoUpdate = false;
  for (const h of w.herds) for (let i = 0; i < h.n; i++) { if (Math.hypot(h.C[i * 4] - x, h.C[i * 4 + 2] - z) > h.C[i * 4 + 3]) continue; t.matrixWorld.fromArray(h.A, i * 16); for (const m of h.L[Math.min(1, h.L.length - 1)].m) { t.geometry = m.geometry; const hit = []; t.raycast(ray, hit); for (const q of hit) y = Math.max(y, q.point.y); } } return y;
}
/** a sleeper on the edge of a car high in the wall, his legs hanging down. The places were found once by looking for a flat seat with nothing in front of it:
    metre, side, how far he is turned from the lane towards those who come, height of the seat. Where a weak device has left that car out, nobody sits */
function perch(w, b, [s, side, turned, y]) {
  const k = Math.sign(side); b.kind = 'sit'; b.s = s; b.side = side; b.turn = k > 0 ? Math.PI / 2 : -Math.PI / 2; at(s, side, _p); const r = _p.heading - k * Math.PI / 2 * (1 - turned / 90), x = _p.x, z = _p.z, top = onto(w, x, z);
  b.root.position.set(x, top - b.seat + 0.02, z); b.root.rotation.y = r; b.gone = Math.abs(top - y) > 0.25; return { s, side, y };
}
/** a scene in which robots only sit there and wake up. list: [metre, side, wakes at] */
const still = (S, g, w, list) => { const C = cast(g, w); C.make(CAST.length + 8); S.w = w; S.r = g.rider; S.eye = V(); S.tops = []; S.bots = list.map((q, i) => { const b = C.bots[i]; S.tops.push(perch(w, b, q)); return b.plot({ s: q[0], wake: q[4] ?? 1e9, quick: 1.5, gone: b.gone }); }); S.roles = S.bots.map((b) => b.keep()); S.glare = new Glare(S.root, S.bots.length * 2); return S; };
const wakeUp = (S) => { const sift = Object.getPrototypeOf(S.w).sift; S.w.sift = (cam, lod = 1) => sift.call(S.w, cam, lod * lerp(0.72, 1, smooth(3.7, 4.7, S.t ?? 0))); S.bots.forEach((b, i) => { b.take(S.roles[i]); b.root.visible = !b.a.gone; S.root.add(b.root); }); };
const sleepOn = (S, t, c) => { S.t = t; const P = S.r.root.position, y = S.w.root.position.y, cam = c.g.camera.position; S.eye.set(P.x, P.y - y + 1.3, P.z); /* he follows him with his head as far as a neck goes, and stays like that */ const f = S.tops[0]; if (S.r.s > f.s - 2) { at(f.s - 2, 0.4, _q); S.eye.set(_q.x, S.eye.y, _q.z); } for (const b of S.bots) b.live(t, S.eye, cam, y); S.glare.live(S.bots, cam, y); S.dust?.live(t); };

export const scenes = [
  {
    id: 'sleepers', kind: 'escape', to: 'city', len: LEN, turn: TURN, hole: () => [HOLE, lane(TURN + 1.3), 0.85], out: 1.2, v: speed, side: (t, side0) => lerp(side0, lane(t), smooth(0, 1.4, t)), slow: SLOW,
    async build(g, w) {
      const S = { root: new THREE.Group(), w }, C = cast(g, w); S.gate = new Gate(w, S.root); const watch = WATCH.slice(0, C.few ? 4 : 8); C.make(CAST.length + watch.length);
      S.bots = CAST.map((a, i) => { const b = C.bots[i], o = { ...a }; o.grab = undefined; if (a.grab) o.grab = { 0: { k: (t) => span(2.95, 3.35, 3.85, 4.2, t), at: (t, out) => S.back(out, 0.05, 1.30, -0.25), shut: (t) => smooth(3.62, 3.76, t) } };
        if (a.hero) { o.lunge = (t) => smooth(5.26, 5.52, t) * (1 - smooth(6.70, 7.3, t)); o.feet = [0.42, -0.50]; o.grab = { 1: { k: (t) => span(4.98, 5.26, 6.75, 7.2, t), at: (t, out) => { at(Math.min(RUN.s(t) - 0.35, GATE + 0.42), lerp(-0.75, -1.15, smooth(5.3, 5.6, t)), out); out.y = w.h(out.x, out.z) + lerp(1.25, 0.80, tilted(t)); return out; }, shut: (t) => smooth(5.56, 5.66, t) } }; }
        // whoever is still on his feet stretches out his arms after him, one of them or both
        else if (i !== 1) { const from = 4.95 + 0.07 * (i * 5 % 7), far = (k) => ({ k: (t) => 0.92 * smooth(from, from + 0.42, t) * (a.fin.hold ? 1 - smooth(6.1, 6.4, t) : 1), at: (t, out) => {
          // first at him, and when the arm of the crane is in the way, through under it
          S.back(out, k * 0.35, 1.22 + 0.08 * (i % 3), 0.2); const e = smooth(5.6, 6.05, t), R = b.root.position, x = out.x - R.x, z = out.z - R.z, l = Math.hypot(x, z) || 1; if (e > 0) out.set(lerp(out.x, R.x + (x - z * k * 0.2) / l * 0.75, e), lerp(out.y, R.y + 0.62, e), lerp(out.z, R.z + (z + x * k * 0.2) / l * 0.75, e)); return out; } }); o.grab = { ...(o.grab ?? {}) }; const both = i % 3 !== 2; if (both || i % 2) o.grab[0] ??= far(-1); if (both || !(i % 2)) o.grab[1] = far(1); }
        b.plot({ wake: 0, ...o }); o.wake ??= Math.min(wave(b.a.s), o.go - 0.34); b.a.wake = o.wake; return b; }).concat(watch.map(([s, side], i) => { const b = C.bots[CAST.length + i]; b.s = s; b.side = side; b.turn = (side > 0 ? -1 : 1) * Math.PI / 2 + (i % 3 - 1) * 0.3; b.place(s, side, b.turn); return b.plot({ s, wake: wave(s), quick: 2.4 }); }));
      S.dogs = HOUNDS.slice(0, C.few ? 2 : 3).map((a, i) => C.dog(i + 70).plot(a)); S.eye = V(); S.r = g.rider;
      // a point on him, in the yard's own metres
      S.back = (out, right, up, ahead) => { const h = S.r.heading, P = S.r.root.position; return out.set(P.x + Math.cos(h) * right - Math.sin(h) * ahead, P.y - w.root.position.y + up, P.z - Math.sin(h) * right - Math.cos(h) * ahead); };
      S.sparks = new Sparks(S.root, C.few ? 140 : 260, (t, out) => { const s = RUN.s(t), side = lane(t); at(s + 0.16, side - 0.47, out); out.y = w.h(out.x, out.z) + 0.015; return out; });
      S.glare = new Glare(S.root, S.bots.length * 2); for (const b of [...S.bots, ...S.dogs]) { S.root.add(b.root); b.live(0, V(), V(0, 0, 0), 0); } S.gate.live(0); S.sparks.live(5.4, V(0, 0, -1)); S.roles = S.bots.map((b) => b.keep()); listen(S); S.dust = new Trail(S.root, w, 5.0, 6.3, C.few ? 0.05 : 0.028, (q) => at(RUN.s(q) - 0.6 + 0.9 * (Math.sin(q * 91) > 0 ? 1 : 0), lane(q) - 0.05, _p), 0.9); return S;
    },
    start(S, c) { const w = S.w; S.x = c.g.cross; LEAN = c.g.level > 1; S.bots.forEach((b, i) => { b.take(S.roles[i]); b.root.visible = true; }); S.dogs.forEach((b) => { b.root.visible = true; }); S.dry = dry(w.pools, 2646, 2663); for (const b of [...S.bots, ...S.dogs]) S.root.add(b.root); w.go = true; /* these cameras look back over the whole yard: the coarser cars come a little nearer meanwhile, which pays for the robots */ const sift = Object.getPrototypeOf(w).sift; w.sift = (cam, lod = 1) => { sift.call(w, cam, lod * 0.62); const x = S.x, R = x.now ? x.r * 0.78 : 0; if (R > 12) { const gone = (px, pz, r) => R > Math.hypot(px - x.c.x, pz - x.c.z) + r; for (const m of w.swayers) if (m.visible) { const u = m.userData; if (gone(u.c.x, u.c.z, u.r)) m.visible = false; } for (const m of w.far) if (m.visible && gone(m.position.x, m.position.z, m.userData.keep ? 56 : 14)) m.visible = false; } };
      // he is drawn once in each world, with everything he sits on; as soon as the hole has him, only in the new one
      S.took = false; w.scene.onBeforeRender = () => { if (S.took) S.r.root.visible = false; }; w.scene.onAfterRender = () => { S.r.root.visible = true; }; if (LEAN) S.cut = w.bus.getObjectsByProperty('isMesh', true).filter((m) => m.castShadow).sort((a, b) => (b.geometry.index?.count ?? 0) - (a.geometry.index?.count ?? 0)).slice(3).map((m) => { m.castShadow = false; return m; });
      const L = w.light.shadow; S.bias = [L.normalBias, L.bias, L.radius]; L.normalBias = 0.055; L.radius = 0.4; /* wider, and its five samples show as a net of dots on them */ S.up0 = w.up; S.asleep = w.bots.filter((b) => b.s > (LEAN ? 2380 : 2550) && b.s < 2620); for (const b of S.asleep) { b.update = () => { b.root.visible = false; }; } },
    stop(S) { S.r.lookUp = 0; LEAN = false; delete S.w.sift; S.w.light.shadow.autoUpdate = true; delete S.w.scene.onBeforeRender; delete S.w.scene.onAfterRender; S.r.root.visible = S.gate.g.visible = S.w.bus.visible = true; for (const m of [...S.w.sling, ...S.w.far]) m.visible = true; for (const m of S.cut ?? []) m.castShadow = true; S.cut = null; for (const b of [...S.bots, ...S.dogs]) b.root.visible = true; for (const b of S.asleep ?? []) { delete b.update; b.root.visible = true; } S.asleep = null; S.dry?.(); S.dry = null; [S.w.light.shadow.normalBias, S.w.light.shadow.bias, S.w.light.shadow.radius] = S.bias; },
    update(t, dt, S, c) {
      const w = S.w, cam = c.g.camera.position, high = w.root.position.y; w.up = Math.max(w.up, lerp(S.up0, 6.0, smooth(0, 2.6, t))); S.back(S.eye, 0, 1.35, 0.1);
      // where the hole burns, both worlds are drawn: a weak device leaves out those who are too far back to count
      if (LEAN) { S.bots.forEach((b, i) => { b.root.visible = i < CAST.length ? t < 4.2 || !REAR.includes(i) : t < 4.2 && i < CAST.length + 4; }); S.dogs.forEach((b, i) => { b.root.visible = i === 0; }); } swallow(S, S.x, t);
      for (const b of S.bots) if (b.root.visible) b.live(t, S.eye, cam, high); for (const b of S.dogs) if (b.root.visible) b.live(t, S.eye, cam, high); S.gate.live(t); S.sparks.live(t, heading(S.r).clone()); S.glare.live(S.bots, cam, high); S.dust.live(t);
    },
    act(t, a, S) {
      const k = tilted(t); a.roll = DEEP * k; a.up = 0.030 * (1 - Math.cos(DEEP * k)) / (1 - Math.cos(DEEP)); a.yaw = 0.36 * span(4.86, 5.36, 5.80, 6.45, t); a.back = span(0.75, 1.10, 1.70, 2.05, t) - 0.9 * span(2.95, 3.25, 3.45, 3.70, t); a.duck = Math.max(0.30 * Math.abs(a.back), 0.85 * span(3.48, 3.74, 4.10, 4.50, t), 0.30 * span(4.80, 5.15, 5.95, 6.50, t)); S.r.lookUp = 0.42 * Math.abs(a.back) - 0.30 * k; a.lean = 0.5 * span(3.6, 4.1, 4.5, 4.9, t); a.brace = span(4.75, 5.1, 6.0, 6.5, t); a.crouch = 0.3 * span(4.6, 4.85, 5.0, 5.2, t);
    },
    cues: HEARD,
    music: [[0, 'dread'], [2.1, 'chase']],
    shots: [
      // one after the other, faster than he rides
      { to: 2.1, cam(c) { if (c.tall) { c.me(lerp(-1.5, -1.2, c.k), 1.95, lerp(6.6, 5.8, c.k), c.p); c.me(0.15, 0.95, -4, c.l); c.f = 42; } else { c.me(lerp(-1.05, -0.8, c.k), 1.10, lerp(4.9, 4.3, c.k), c.p); c.me(0.35, 1.30, -3, c.l); c.f = 34; } } },
      // the hand
      { to: 4.2, cam(c, S, t) { const k = smooth(2.1, 3.3, t); c.me(lerp(1.7, 0.85, k), lerp(1.45, 1.28, k), lerp(3.7, 2.5, k), c.p); c.me(c.tall ? 0.10 : 0.25, 1.22, -0.7, c.l); c.f = c.tall ? 56 : 48; } },
      // what comes across the lane, and what burns behind it. The camera waits beside the arm, goes along with him through the hole, looking back at them, and then falls in behind him
      { cam(c, S, t) {
        // round him in a wide bow, a little higher in the middle of it, never faster than the eye can follow
        const k = smooth(5.35, 6.3, t), w = smooth(6.2, 10.0, t), b = Math.sin(Math.PI * w), s = RUN.s(t), wait = GATE + 2.4, with_ = s + 4.3, m = 0.7 * Math.log(Math.exp((wait - with_) / 0.7) + 1) + with_ - s, left = lerp(4.3, 2.7, k) + lane(t) * (1 - k), a = lerp(Math.atan2(left, m), Math.PI * 0.97, w), d = lerp(Math.hypot(left, m), 5.2, w) + (c.tall ? 3.3 : 2.0) * b;
        c.me(-d * Math.sin(a), lerp(0.95, 1.9, w) + 0.9 * b, d * Math.cos(a), c.p); c.me(lerp(0.2, 0.1, w), lerp(0.85, 1.2, w), lerp(-1.4, 0, smooth(0, 0.45, w)) + 4 * smooth(0.6, 1, w), c.l); c.f = lerp(lerp(c.tall ? 34 : 29, c.tall ? 58 : 46, smooth(4.35, 5.15, t)), 50, w); c.shake = 0.004 * span(5.1, 5.3, 5.8, 6.2, t);
      } },
    ],
  },
  {
    // the size of it, in the last light, from high over the walls; he is small down there. Nothing moves but him, and then somebody opens his eyes
    id: 'asleep', kind: 'moment', at: NAP, rest: 9, len: 5.2, v: (t) => 12.5, side: (t, side0) => lerp(side0, 0.4, smooth(0, 2, t)), out: 1.0, when: (g) => g.rider.s < NAP + 12,
    async build(g, w) {
      const S = still({ root: new THREE.Group() }, g, w, [[2315.9, -7.8, 90, 4.2, 2.15], [2300.0, -6.9, 0, 3.6], [2305.4, -7.0, 0, 2.84], [2289.6, -7.0, 0, 3.62], [2321.6, -7.2, 0, 2.63], [2316.5, 7.05, 30, 4.43], [2324.6, 6.6, 30, 3.41], [2333.6, 6.9, 30, 3.19]]); S.dust = new Trail(S.root, w, 0, 5.2, C_few(g) ? 0.095 : 0.085, (t) => at(NAP + 12.5 * t - 0.7, 0.4, _p), 2.8, 0.085);
      // the button for the horn would hold this scene up: there is always a sleeper near. For the one picture in which it wants to begin, nothing else is offered
      const old = w.update; w.update = function (dt, t, r) { old.call(this, dt, t, r); const D = g.director; if (this.act && r.s >= NAP - 1 && r.s < NAP + 12 && D?.on && !D.now && !D.done.has('asleep') && !r.free && r.dir > 0 && r.idle > 0.6 && !g.quest?.roll && g.story.mode === 'ride') this.act = null; }; return S;
    },
    start(S, c, n) { wakeUp(S); S.dust.plan((t) => at(n.s0 + 12.5 * t - 0.7, 0.4, _p)); }, update(t, dt, S, c) { sleepOn(S, t, c); }, stop(S) { delete S.w.sift; },
    act(t, a) { a.lean = 0; },
    cues: [[2.17, 'eyeson', (S) => ear(S, S.bots[0], { gain: 0.9 })], [2.45, 'servo2', (S) => ear(S, S.bots[0], { gain: 0.45, len: 1.1 })]],
    music: [[0, 'awe'], [2.1, 'dread']],
    shots: [{ cam(c, S) { const k = c.ease(0, 1, clamp(c.t / 3.9)), T = S.tops[0], n = c.tall; c.at(lerp(NAP - 9, T.s - (n ? 7.3 : 4.7), k), lerp(4.8, n ? -6.2 : -5.5, k), 0, c.p); c.p.y += lerp(13.5, T.y + (n ? 1.5 : 1.05), k); c.at(lerp(NAP + 26, T.s + 8, k), lerp(n ? -0.5 : -3.5, n ? -6.1 : -6.6, k), 0, c.l); c.l.y += lerp(4.0, T.y + 0.1, k); c.f = lerp(50, 44, k); c.hand = 0.2; } }],
  },
];
const C_few = (g) => g.level > 1 || g.lean > 0;
