// Animals that walk by themselves: every foot is set down on one spot of the ground and stays there until it is lifted, and the body follows the feet.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Rig } from '../bones.js';
import { clamp, lerp, smooth } from '../noise.js';

const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3(), c3 = new THREE.Vector3(), pole = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), TAU = Math.PI * 2;
export const damp = (x, y, k, dt) => lerp(x, y, 1 - Math.exp(-k * dt)), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), fr = (x) => x - Math.floor(x);

/** o: { size, legs: [{ b: [upper, lower, foot, toes], x, z, at: share of the cycle, knee: 1 | -1 }], stride(v), duty(v), lift, back: [lean of the foot when it lands, when it leaves] } */
export class Walker {
  constructor(world, src, o) {
    this.w = world; this.o = o; this.root = clone(src); this.body = new THREE.Group(); this.body.add(this.root); this.body.scale.setScalar(o.size); world.root.add(this.body); this.body.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; } });
    this.rig = new Rig(this.root); const B = this.rig.b; this.legs = o.legs.map((l) => { const f = B[l.b[2]].p, t = B[l.b[3]].p, d = b.subVectors(f, t); return { ...l, len: Math.hypot(d.y, d.z), side: d.x, rest: Math.atan2(-d.z, d.y), high: t.y, g: new THREE.Vector3(), from: new THREE.Vector3(), now: new THREE.Vector3(), yaw: 0, yaw0: 0, down: true, load: 1, reach: B[l.b[0]].p.distanceTo(B[l.b[1]].p) + B[l.b[1]].p.distanceTo(f) }; });
    this.hip = B.hips.p.clone(); this.p = new THREE.Vector3(); this.yaw = 0; this.v = 0; this.turn = 0; this.phase = 0; this.drop = 0; this.gaze = [0, 0]; this.sway = 0; this.bank = 0; this.tail = o.tail.map(() => 0); this.t = Math.random() * 9; this.step = null;
  }
  /** stands still at once, feet under the body, one a little ahead of the other */
  put(x, z, yaw, phase = 0) { this.p.set(x, 0, z); this.yaw = yaw; this.v = this.turn = this.bank = 0; this.phase = phase; this.p.y = this.w.h(x, z); const L = this.o.stride(0), D = this.o.duty(0); for (const l of this.legs) { let c = fr(phase + l.at); if (c > D) c = D * 0.5; this.spot(l, (D / 2 - c) * L, l.g); l.down = true; l.yaw = yaw; l.now.copy(l.g); } this.tail.fill(0); this.gaze = [0, 0]; this.drop = 0; this.first = true; }
  spot(l, ahead, out) { const s = this.o.size, k = Math.sin(this.yaw), n = Math.cos(this.yaw), z = ahead + l.z * s, x = l.x * s; out.set(this.p.x + n * x + k * z, 0, this.p.z - k * x + n * z); out.y = this.w.h(out.x, out.z); return out; }
  /** v: speed, yaw: where to go */
  walk(dt, v, yaw, quick = 1.6) {
    const o = this.o; this.v = damp(this.v, v, quick, dt); if (v === 0 && this.v < 0.03) this.v = 0; const d = wrap(yaw - this.yaw), w = clamp(d * 2.2, -1, 1) * (o.spin ?? 0.7) * clamp(this.v / (o.pace ?? 1.5), 0.0, 1.4); this.turn = damp(this.turn, w, 4, dt); this.yaw += this.turn * dt; this.p.x += Math.sin(this.yaw) * this.v * dt; this.p.z += Math.cos(this.yaw) * this.v * dt;
    const L = (this.L = o.stride(this.v)), D = (this.D = o.duty(this.v)); let go = this.v / L; if (this.v < 0.12 && this.legs.some((l) => fr(this.phase + l.at) > D)) go = Math.max(go, 0.42); this.phase += go * dt; let hi = 0;
    for (const l of this.legs) { const c = fr(this.phase + l.at);
      if (c < D) { if (!l.down) { l.down = true; this.spot(l, D / 2 * L * Math.min(1, this.v * 3), l.g); l.yaw = this.yaw; this.step?.(l); } l.now.copy(l.g); l.u = c / D; l.air = 0; l.load = damp(l.load, 1, 9, dt); }
      else { if (l.down) { l.down = false; l.from.copy(l.g); l.yaw0 = l.yaw; } const s = (c - D) / (1 - D), e = s * s * (3 - 2 * s); this.spot(l, ((1 - c) + D / 2) * L * Math.min(1, this.v * 3), a); l.now.lerpVectors(l.from, a, e); l.yaw = l.yaw0 + wrap(this.yaw - l.yaw0) * e; l.u = 1 + s; l.air = Math.sin(Math.PI * Math.pow(s, 0.8)); l.now.y += l.air * o.lift * o.size * (0.5 + 0.5 * smooth(0, o.pace ?? 1.5, this.v)); l.load = damp(l.load, 0, 9, dt); }
      hi += l.g.y; }
    this.p.y = damp(this.p.y, hi / this.legs.length, this.first ? 1e3 : 5, dt); this.first = false; this.body.position.copy(this.p); this.body.rotation.y = this.yaw;
  }
  /** a point of the ground in the body's own measures */
  own(p, out) { out.copy(p).sub(this.p).divideScalar(this.o.size); return out.applyAxisAngle(Y, -this.yaw); }
  /** the whole pose. n: { look: [yaw, pitch], jaw, low, breath, shake, up } */
  pose(dt, n = {}) {
    const R = this.rig, o = this.o, t = (this.t += dt), run = smooth(0.1, o.pace ?? 1.5, this.v), ph = this.phase * TAU, L = this.legs, lean = n.lean ?? 0; R.reset();
    // the weight goes over the leg that carries
    let sx = 0, sl = 0; for (const l of L) { sx += Math.sign(l.x) * l.load * Math.abs(l.x) * 0.22; sl += l.load; } this.sway = damp(this.sway, sx / Math.max(1, sl) * run, 6, dt); const bob = (o.bob ?? 0.05) * run * Math.cos(ph * 2 + (o.beat ?? 0.6)), still = 1 - run;
    a.copy(this.hip); a.x += this.sway; a.y += bob - this.drop - (n.low ?? 0); a.z += n.fore ?? 0; R.place('hips', a); const yaw = Math.sin(ph) * (o.twist ?? 0.06) * run, roll = -this.sway * 0.12 - this.turn * 0.04 + (n.roll ?? 0); this.bank = damp(this.bank, roll, 5, dt); R.turn('hips', lean, yaw, this.bank);
    const br = Math.sin(t * (o.breath ?? 1.4) * (1 + run)) * (n.breath ?? 1), S = o.spine; S.forEach((m, i) => R.turn(m, -lean * 0.45 / S.length * (i + 1) + (n.arch ?? 0) + br * 0.006, -yaw * 1.5 / S.length + this.turn * 0.10, -this.bank * 0.6 / S.length)); const k = 1 + (o.chest ?? 0.012) * br; R.b[S[0]].o.scale.set(k, k, 1); if (S[1]) R.b[S[1]].o.scale.set(1 / k, 1 / k, 1);
    // the head looks for itself and keeps level
    const g = this.gaze, want = n.look ?? [0, 0]; g[0] = damp(g[0], clamp(want[0] - (o.fix ?? 0), -o.wide, o.wide), n.quick ?? 2.6, dt); g[1] = damp(g[1], clamp(want[1], -0.7, 0.55), n.quick ?? 2.6, dt); const N = o.neck, nod = Math.sin(ph * 2 + 1.1) * (o.nod ?? 0.03) * run + Math.sin(t * 0.9) * 0.012 * still, sh = n.shake ? n.shake * Math.sin(t * 34) : 0;
    N.forEach((m, i) => { const w = o.share[i]; R.turn(m, (g[1] - lean * 0.5) * w + nod * (i === N.length - 1 ? -1.6 : 0.8) + (n.neck?.[i] ?? 0), g[0] * w - yaw * 0.3 + sh * 0.02, (n.tilt ?? 0) * w - g[0] * w * 0.12 + sh * 0.03); }); if (R.b.jaw) R.turn('jaw', (n.jaw ?? 0) + (o.pant ?? 0) * (0.5 + 0.5 * br), 0, sh * 0.05);
    // the tail follows late, bone after bone
    o.tail.forEach((m, i) => { const lag = Math.sin(ph - 0.7 - i * 0.55) * (o.swish ?? 0.06) * run + Math.sin(t * 0.62 - i * 0.6) * (o.idle ?? 0.05) * (0.4 + 0.6 * still) - this.turn * 0.16 + (n.tail ?? 0) * Math.sin(t * 5 - i * 0.7) * 0.05; this.tail[i] = damp(this.tail[i], lag, 9 - i, dt); R.turn(m, (o.droop?.[i] ?? 0) + 0.02 * Math.sin(ph * 2 - i * 0.6) * run - lean * 0.1, this.tail[i], 0); });
    n.arms?.(R, t);
    // legs last: they reach for their spot from wherever the body is now
    let need = 0; for (const l of L) { const [u, m, f, e] = l.b, bk = l.back ?? o.back, back = l.u < 1 ? lerp(bk[0], bk[1], Math.pow(l.u, 1.25)) : lerp(bk[1] - (o.fold ?? 0.55) * Math.sin(Math.PI * clamp((l.u - 1) * 1.35, 0, 1)), bk[0], smooth(1.45, 1.98, l.u)), al = l.rest - back * lerp(0.75, 1, run) - (1 - run) * (o.stand ?? 0.1); this.own(l.now, a); a.y += l.high; const toe = l.u < 1 ? smooth(0.80, 1, l.u) * 0.42 * run : lerp(0.42 * run, -0.28, smooth(1.0, 1.7, l.u)) * (1 - smooth(1.85, 2, l.u)) + 0.5 * l.air * (o.curl ?? 0.7); a.y += Math.max(0, toe) * (o.toe ?? 0.3);
      qy.setFromAxisAngle(Y, wrap(l.yaw - this.yaw)); b.set(l.side, Math.cos(l.rest - al) * l.len, -Math.sin(l.rest - al) * l.len).applyQuaternion(qy); c3.copy(a).add(b); q.setFromAxisAngle(X, al).premultiply(qy); pole.set(Math.sign(l.x) * (l.out ?? 0.14), 0, l.knee ?? 1); R.reach(u, m, f, c3, pole, q); R.setWorld(R.b[e], q.setFromAxisAngle(X, toe).premultiply(qy).multiply(R.b[e].r));
      const s = R.now(u, a), h = Math.hypot(c3.x - s.x, c3.z - s.z), v = Math.sqrt(Math.max(0.01, (l.reach * 0.988) ** 2 - h * h)); need = Math.max(need, s.y - c3.y - v); }
    this.drop = clamp(this.drop + need * (need > 0 ? 0.55 : 0.05), 0, o.sink ?? 0.4);
  }
  /** where a bone's point is in the world's own metres */
  spotOf(name, out, ahead = 0) { const k = this.rig.b[name]; k.o.getWorldPosition(out); if (ahead) { k.o.getWorldQuaternion(q); a.set(0, 0, ahead * this.o.size).applyQuaternion(q2_(k, q)); out.add(a); } return out; }
}
const inv = new THREE.Quaternion(); const q2_ = (k, world) => world.multiply(inv.copy(k.r).invert());

const legs = (L) => L;
export const REX = { size: 1, legs: legs([{ b: ['thighL', 'shinL', 'metaL', 'toesL'], x: 0.58, z: 0.55, at: 0 }, { b: ['thighR', 'shinR', 'metaR', 'toesR'], x: -0.58, z: 0.55, at: 0.5 }]), stride: (v) => 2.2 + 0.85 * Math.min(v, 4), duty: (v) => 0.64 - 0.03 * v, lift: 0.62, back: [0.62, -0.42], fold: 0.75, stand: 0.0, sink: 0.62, bob: 0.07, twist: 0.075, pace: 1.6, spin: 0.55, spine: ['belly', 'chest'], neck: ['neck1', 'neck2', 'neck3', 'head'], share: [0.22, 0.24, 0.26, 0.28], wide: 1.45, tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], swish: 0.05, idle: 0.045, nod: 0.03, breath: 1.1, chest: 0.018, toe: 0.45 };
export const RAPTOR = { size: 1.85, legs: legs([{ b: ['thighL', 'shinL', 'metaL', 'toesL'], x: 0.045, z: 0.36, at: 0 }, { b: ['thighR', 'shinR', 'metaR', 'toesR'], x: -0.115, z: 0.36, at: 0.5 }]), stride: (v) => 0.75 + 0.27 * v, duty: (v) => lerp(0.62, 0.37, smooth(1.5, 7, v)), lift: 0.16, back: [0.70, -0.35], fold: 0.95, stand: 0.0, sink: 0.10, bob: 0.018, beat: 2.4, twist: 0.05, pace: 4, spin: 2.2, spine: ['chest'], neck: ['neck1', 'neck2', 'neck3', 'neck4', 'head'], share: [0.18, 0.2, 0.2, 0.2, 0.22], wide: 1.5, tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], swish: 0.05, idle: 0.06, nod: 0.05, breath: 2.6, chest: 0.01, toe: 0.04, curl: 0.9 };
export const TRICE = { size: 1, legs: legs([{ b: ['thighL', 'shinL', 'metaL', 'toesL'], x: 0.72, z: -0.72, at: 0 }, { b: ['thighR', 'shinR', 'metaR', 'toesR'], x: -0.84, z: -0.72, at: 0.5 }, { b: ['upperL', 'foreL', 'handL', 'fingL'], x: 0.64, z: 1.62, at: 0.76, knee: -1, back: [0.25, -0.5] }, { b: ['upperR', 'foreR', 'handR', 'fingR'], x: -0.62, z: 1.62, at: 0.26, knee: -1, back: [0.25, -0.5] }]), stride: (v) => 1.5 + 0.35 * Math.min(v, 3), duty: () => 0.68, lift: 0.26, back: [0.42, -0.25], fold: 0.5, stand: 0.0, sink: 0.35, bob: 0.02, twist: 0.045, pace: 1.0, spin: 0.5, spine: ['belly', 'chest'], neck: ['neck', 'head'], share: [0.45, 0.55], wide: 0.75, tail: ['tail1', 'tail2', 'tail3', 'tail4'], swish: 0.07, idle: 0.09, nod: 0.025, breath: 0.9, chest: 0.014, toe: 0.25 };
