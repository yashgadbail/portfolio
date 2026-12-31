// The sleepers of the scrapyard: humanoids, four-legged ones and factory arms. They are dark until somebody wakes them, start up joint by joint, and hand the wake-up on to the next.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Rig } from '../bones.js';
import { photo } from '../look.js';
import { at } from '../land.js';
import { clamp, lerp, smooth } from '../noise.js';
import { NOISE } from './base.js';

const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const p = new THREE.Vector3(), q = new THREE.Vector3(), u = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), X = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z), rot = (x, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
/** a joint that has not moved for years: it starts, sticks, then goes */
const stiff = (a, b, T) => { const k = clamp((T - a) / (b - a), 0, 1); return k < 0.30 ? 0.22 * smooth(0, 0.30, k) : k < 0.42 ? 0.22 : 0.22 + 0.78 * (1 - (1 - (k - 0.42) / 0.58) ** 3); };
const DUST = 'float upW = (vec4(normalize(vNormal),0.0)*viewMatrix).y;';
/** dirt, dust, worn paint and the lights of one robot */
export const skin = (m, o, key, lights) => photo(Object.assign(m, { metalness: 0, metalnessMap: null }), { lit: 0, key, uniforms: { uOn: o.on, uTone: o.tone, uAge: o.age, uPulse: o.pulse }, vertexPars: 'varying vec3 vRest;', transform: 'vRest = position;', fragPars: `varying vec3 vRest; uniform float uOn, uAge, uPulse; uniform vec3 uTone; ${NOISE} float gDirt; vec3 gRaw;`,
  color: `{ gRaw = diffuseColor.rgb; ${DUST} float l = max(max(gRaw.r,gRaw.g),gRaw.b), sh = smoothstep(0.30,0.62,l); vec3 r = vRest*(1.0+uAge*0.13)+uAge*7.0; float n = fb(r.xy*vec2(5.0,3.0)+r.z*4.0), n2 = fb(r.zy*vec2(17.0,11.0)+r.x*13.0), run = fb(vec2(r.x*31.0+r.z*27.0, r.y*2.4));
    vec3 c = mix(gRaw, uTone*(0.55+0.45*l), sh); gDirt = clamp(smoothstep(0.42,0.72,n+0.25*(n2-0.45))*0.75+smoothstep(0.50,0.80,run)*0.55*sh, 0.0, 1.0); c = mix(c, vec3(0.115,0.082,0.058), gDirt*0.80);
    float chip = smoothstep(0.655,0.70,n2+0.18*(n-0.5))*sh; c = mix(c, vec3(0.13,0.062,0.034), chip*0.85); float dust = smoothstep(0.15,0.95,upW+0.5*(n2-0.45))*0.62; c = mix(c, vec3(0.34,0.255,0.18), dust); gDirt = max(gDirt, dust); diffuseColor.rgb = c; }`,
  rough: 'roughnessFactor = mix(0.36, 0.92, gDirt);', glow: lights });
/** things every sleeper knows */
class Sleeper {
  constructor(w, o) { this.w = w; Object.assign(this, o); this.root = new THREE.Group(); w.root.add(this.root); this.on = { value: 0 }; this.pulse = { value: 0 }; this.tone = { value: new THREE.Vector3(...(o.paint ?? [0.72, 0.70, 0.66])) }; this.age = { value: o.i * 1.37 }; this.yaw = this.pitch = 0; this.place(o.s, o.side, o.turn); this.reset(); }
  reset() { this.T = 0; this.awake = false; this.passed = false; this.D = 0; this.yaw = this.pitch = 0; this.glance = 0; this.on.value = this.pulse.value = 0; this.idle = this.i * 2.1; this.place(this.s, this.side, this.turn); }
  place(s, side, turn = 0) { at(s, side, p); this.root.position.set(p.x, this.w.h(p.x, p.z) + (this.high ?? 0), p.z); this.root.rotation.y = p.heading + turn; }
  /** where to look, in his own axes; the neck is quick but not endlessly so */
  gaze(dt, target, k) {
    u.copy(target).sub(this.root.position); u.y -= this.eye; const a = -this.root.rotation.y, x = u.x * Math.cos(a) + u.z * Math.sin(a), z = -u.x * Math.sin(a) + u.z * Math.cos(a), y = Math.atan2(x, z), f = smooth(2.75, 2.2, Math.abs(y)), yaw = clamp(y, -1.35, 1.35) * k * f, pit = clamp(-Math.atan2(u.y, Math.hypot(x, z)), -0.5, 0.45) * k * f;
    const st = (v, g, m) => v + clamp((g - v) * (1 - Math.exp(-7 * dt)), -m * dt, m * dt); this.yaw = st(this.yaw, yaw, 2.6); this.pitch = st(this.pitch, pit, 1.6);
  }
  /** only what is near and not tiny throws a shadow */
  shade(d) { const on = d < 42; if (on === this.dark) return; this.dark = on; this.body.traverse((m) => { if (m.isMesh) m.castShadow = on && (m.geometry.index?.count ?? 0) > 600; }); }
  tick(dt) { if (this.awake) this.T += dt; const T = this.T; this.idle += dt; this.on.value = this.awake ? (T < 0.75 ? (Math.sin(T * 47) * Math.sin(T * 29) > 0.1 ? 0.75 : 0.08) * smooth(0.05, 0.3, T) : 1) : 0; this.pulse.value = Math.max(this.pulse.value * Math.exp(-2.2 * dt), this.glance > 0 ? 1 : 0); if (this.glance > 0) this.glance -= dt; }
}
const EYES = 'float eyeAt(vec3 c, float r){ vec3 d = (vRest-c)/vec3(r,r*0.86,r*2.2); return exp(-dot(d,d)); }';
const LIGHTS = `{ float e = exp(-pow(length((vRest-vec3(0.0506,1.637,0.106))/vec3(0.024,0.018,0.06)),4.0))+exp(-pow(length((vRest-vec3(-0.0680,1.642,0.096))/vec3(0.024,0.018,0.06)),4.0)); float iris = smoothstep(0.02,0.30,gRaw.b-gRaw.r*0.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.010), min(e,1.0)*0.9); totalEmissiveRadiance += vec3(0.62,0.86,1.0)*e*(0.35+3.2*iris)*uOn*1.5;
  vec2 b = (vRest.xy-vec2(-0.004,1.392))/vec2(0.030,0.0065); float led = exp(-pow(dot(b,b),2.0))*step(0.0,vRest.z); totalEmissiveRadiance += vec3(0.55,0.84,1.0)*led*(uOn*(0.9+0.25*sin(uAge*3.0))+uPulse*5.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), led); }`;
const SOLE = [];
export class Human extends Sleeper {
  constructor(w, src, o) {
    super(w, { eye: 1.62, seat: 0.6, ...o }); const b = (this.body = clone(src)); this.root.add(b); let mat; this.lod = [];
    b.traverse((m) => { if (!m.isSkinnedMesh) return; mat ??= skin(m.material.clone(), this, 'human', LIGHTS); m.material = mat; m.castShadow = m.receiveShadow = true; m.userData.mine = true; m.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 1.7); m.computeBoundingSphere = () => {}; this.lod[/_1/.test(m.name) ? 1 : 0] = m; });
    this.g = new Rig(b); const B = this.g.b; this.hip = B.pelvis.p.clone(); this.ankle = ['L', 'R'].map((s) => B['foot' + s].p.clone()); this.wrist = ['L', 'R'].map((s) => B['hand' + s].p.clone());
    this.palm = [0, 1].map((i) => { const k = i ? -1 : 1; return (fingers, palm) => { const f = fingers.clone().normalize(), n = palm.clone().addScaledVector(f, -palm.dot(f)).normalize(), F = V(0, -1, 0), N = V(-k, 0, 0); const A = new THREE.Matrix4().makeBasis(F, N, new THREE.Vector3().crossVectors(F, N)), C = new THREE.Matrix4().makeBasis(f, n, new THREE.Vector3().crossVectors(f, n)); return new THREE.Quaternion().setFromRotationMatrix(C.multiply(A.transpose())); }; });
    this.step = 0.60; if (this.kind === 'walk') this.plan(); this.pose(0);
  }
  /** how high the ankle is above the ground when the tipped foot just touches it, taken from the real shape of the foot */
  sole(i, tip) {
    if (!SOLE[i]) { let m; this.body.traverse((o) => { if (o.isSkinnedMesh && (!m || o.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = o; }); const G = m.geometry.attributes, id = m.skeleton.bones.findIndex((b) => b.name === 'foot' + 'LR'[i]), L = (SOLE[i] = []); for (let k = 0; k < G.position.count; k++) for (let j = 0; j < 4; j++) if (G.skinIndex.getComponent(k, j) === id && G.skinWeight.getComponent(k, j) > 0.5) L.push([G.position.getY(k) - this.ankle[i].y, G.position.getZ(k) - this.ankle[i].z]); }
    const c = Math.cos(tip), n = Math.sin(tip); let low = 0; for (const [y, z] of SOLE[i]) low = Math.min(low, y * c - z * n); return -low;
  }
  /** the footprints of his walk: which foot, where, and between which metres of the way it is in the air */
  plan() {
    const L = this.step, N = Math.max(2, Math.round(((this.goal ?? 6) - 0.42) / L) + 1); this.plants = []; let d = -0.05; for (let k = 1; k <= N + 1; k++) { const x = k <= N ? 0.42 + L * (k - 1) : 0.42 + L * (N - 1) + 0.07, d1 = k <= N ? x - 0.30 : 0.42 + L * (N - 1) + 0.03; this.plants.push({ i: k % 2, x, d0: d + 0.05, d1 }); d = d1; } this.goal = d;
  }
  /** where foot i is when he has walked D metres: a place in the world, its height and how it is tipped */
  foot(i, D, out) {
    let x = i ? -0.04 : 0.04, up = 0, tip = 0; for (const s of this.plants) { if (s.i !== i) continue; if (D >= s.d1) { x = s.x; continue; } if (D > s.d0) { const k = (D - s.d0) / (s.d1 - s.d0); x = lerp(x, s.x, k * k * (3 - 2 * k)); up = 0.075 * Math.sin(Math.PI * Math.pow(k, 0.75)); tip = 0.50 * (s.d0 < 0.001 ? smooth(0, 0.30, k) * (1 - smooth(0.30, 0.62, k)) : 1 - smooth(0, 0.40, k)) - 0.24 * smooth(0.45, 0.80, k) * (1 - smooth(0.86, 1, k)); } else tip = 0.50 * smooth(s.d0 - 0.22, s.d0, D) * (D > 0 ? 1 : 0); break; }
    // he rolls over the ball of the foot and lands on the heel: that point stays where it is, the ankle moves around it
    const zb = tip > 0 ? 0.12 : -0.06; x += zb * (1 - Math.cos(tip)) + this.ankle[i].y * Math.sin(tip);
    const c = Math.cos(this.turn) < 0 ? 1 : -1; at(this.s + x, this.side + (i ? 1 : -1) * 0.135 * c, out); out.h = out.heading; out.y = this.w.h(out.x, out.z) + up + this.sole(i, tip) - this.ankle[i].y; out.tip = tip; return out;
  }
  pose(dt) {
    const g = this.g, T = this.T, o = this.kind, id = this.idle, up = stiff(0.55, 1.9, T), hd = stiff(0.35, 1.5, T), on = this.awake ? 1 : 0; g.reset();
    const sway = Math.sin(id * 0.62) * 0.010 * up, bob = Math.sin(id * 0.9 + 1) * 0.003 * up; let P = this.hip.clone(), pt = 0, sp = 0, ch = 0, nk = 0, he = 0, feet, hands = null, sway2 = 0, roll = 0, tw = 0;
    if (o === 'stand' || o === 'walk') {
      const D = this.D, L = this.step, mv = o === 'walk' && D > 0 ? smooth(0, 0.35, D) * (1 - smooth(this.goal - 0.3, this.goal, D)) : 0, ph = (D - 0.12) / L * Math.PI; P.y += -0.055 * (1 - up) - 0.034 * mv - 0.014 * mv * Math.cos(ph * 2) - 0.012 + bob; P.x += sway - mv * 0.022 * Math.sin(ph); P.z += -0.02 * (1 - up);
      pt = 0.08 * (1 - up) + 0.03 * mv; sp = lerp(0.20, 0.0, up); ch = lerp(0.17, -0.01, up); nk = lerp(0.36, 0.0, hd); he = lerp(0.36, 0.0, hd); tw = mv * 0.11 * Math.cos(ph); roll = -mv * 0.03 * Math.sin(ph) + sway * 0.8;
      if (o === 'walk') feet = [0, 1].map((i) => { this.foot(i, D, q); const y = this.root.rotation.y; u.copy(q).sub(this.root.position); const c = Math.cos(-y), s = Math.sin(-y); return { p: V(u.x * c + u.z * s, u.y + this.ankle[i].y, -u.x * s + u.z * c), q: rot(q.tip, (q.h + this.turn) - y, 0), tip: q.tip }; });
      else feet = [0, 1].map((i) => ({ p: this.ankle[i].clone().add(V(0, 0, i ? -0.05 : 0.04)), q: rot(0), tip: 0 }));
      const sw = -0.36 * mv * Math.cos(ph), all = pt + sp + ch; for (const i of [0, 1]) { const s = 'LR'[i], k = i ? -1 : 1; this.fk = true; g.turn('arm' + s, -all * 0.92 + k * sw + 0.02, 0, k * (0.02 + 0.03 * up)); g.turn('fore' + s, -0.14 - 0.10 * up - 0.22 * mv - (k * sw < 0 ? -k * sw * 0.5 : 0), 0, 0); g.turn('hand' + s, -0.05, 0, 0); }
    } else if (o === 'sit') {
      P.set(sway * 0.5, this.seat + 0.115 + bob, 0); pt = lerp(-0.05, 0.02, up); sp = lerp(0.34, 0.10, up); ch = lerp(0.30, 0.05, up); nk = lerp(0.34, 0.0, hd); he = lerp(0.40, 0.0, hd); feet = [0, 1].map((i) => ({ p: V((i ? -1 : 1) * 0.185, this.ankle[i].y + (this.drop ?? 0), i ? 0.50 : 0.40), q: rot(0, (i ? -1 : 1) * 0.16, 0) })); hands = 'knees';
    } else if (o === 'slump') {
      P.set(0, 0.135 + bob, 0); pt = lerp(-0.30, -0.16, up); sp = lerp(0.30, 0.10, up); ch = lerp(0.26, 0.04, up); nk = lerp(0.40, 0.04, hd); he = lerp(0.42, 0.04, hd); feet = [{ p: V(0.21, this.sole(0, -1.12) - 0.004, 0.76), q: rot(-1.12, 0.28, 0) }, { p: V(-0.17, this.ankle[1].y, 0.50), q: rot(0, -0.12, 0) }]; hands = 'ground';
    }
    // looking: a little with the chest, the rest with neck and head; the head leads
    const y = this.yaw * hd, x = this.pitch * hd; g.place('pelvis', P); g.turn('pelvis', pt, tw * 0.5, roll); g.turn('spine', sp, y * 0.10 - tw * 0.7, -roll * 0.7); g.turn('chest', ch, y * 0.16 - tw * 0.8, -roll * 0.5); g.turn('neck', nk + x * 0.4, y * 0.30, 0); g.turn(g.b.head ? 'head' : 'head_1', he + x * 0.6 + (hd > 0.5 ? 0.012 * Math.sin(id * 1.7) : 0), y * 0.44, 0.05 * Math.sin(id * 0.43) * hd);
    for (const i of [0, 1]) { const s = 'LR'[i], k = i ? -1 : 1, f = feet[i]; g.reach('thigh' + s, 'shin' + s, 'foot' + s, f.p, V(k * (hands ? 0.22 : 0.06), hands === 'ground' ? 1 : 0.15, 1), f.q);
      if (hands === 'knees') { g.now('shin' + s, q); const rest = V(q.x + k * 0.005, q.y + 0.098, q.z - 0.10), hang = V(k * 0.10, P.y + 0.02, q.z + 0.02), t = up; q.lerpVectors(hang, rest, t); if (this.lax) q.copy(rest); g.reach('arm' + s, 'fore' + s, 'hand' + s, q, V(k * 0.85, -0.35, -0.75), this.palm[i](V(-k * 0.10, -0.34, 0.94), V(0, -1, -0.3))); }
      if (hands === 'ground') g.reach('arm' + s, 'fore' + s, 'hand' + s, V(k * 0.40, 0.085, 0.06 - 0.03 * i), V(k * 0.9, 0.1, -0.7), this.palm[i](V(k * 0.35, -0.06, 0.94), V(0, -1, 0)));
      g.turn('fing' + s, 0, 0, k * (hands === 'ground' ? 0.42 : hands === 'knees' ? 0.10 : -0.10)); }
  }
  update(dt, t, target, cam) {
    this.tick(dt); const d = cam.distanceTo(q.copy(this.root.position).setY(this.root.position.y + this.w.root.position.y)); this.root.visible = this.w.all || d < 190; if (!this.root.visible) return; this.shade(d); const n = d > 17 ? 1 : 0; if (this.lod[1]) { this.lod[0].visible = n === 0; this.lod[1].visible = n === 1; }
    if (this.kind === 'walk' && this.T > 2.3 && this.D < this.goal) { this.sp = damp(this.sp ?? 0, clamp((this.goal - this.D) * 2.2 + 0.12, 0, 1.25), 2.6, dt); this.D = Math.min(this.goal, this.D + this.sp * dt); this.place(this.s + this.D, this.side, this.turn); } else if (!this.awake) this.sp = 0;
    this.gaze(dt, target, this.awake ? smooth(0.9, 1.4, this.T) : 0); if (d < 90 || this.w.all) this.pose(dt);
  }
}
/** the four-legged ones: folded up on the ground, then they get up and trot along the lane for a while */
const LEG = [['FL', 1, 1], ['FR', -1, 1], ['RL', 1, -1], ['RR', -1, -1]], A1 = 0.235, A2 = 0.276;
export class Dog extends Sleeper {
  constructor(w, src, o) {
    super(w, { eye: 0.55, run: 26, ...o }); const b = (this.body = src.clone(true)); this.root.add(b); b.position.set(0, 0, 0); this.n = {}; const mats = new Map(); b.traverse((m) => { this.n[m.name.replace(/_?\d+$/, '')] ??= m; if (!m.isMesh) return; if (!mats.has(m.material)) { const em = /emissive/.test(m.material.name), k = /lidar/.test(m.material.name) ? 'vec3(0.10,0.55,0.34)*0.8' : 'vec3(0.55,0.84,1.0)*(1.6+uPulse*5.0)'; mats.set(m.material, em ? photo(m.material.clone(), { lit: 0, key: 'dogled' + (k.length), tint: [0.05, 0.05, 0.05], uniforms: { uOn: this.on, uPulse: this.pulse }, fragPars: 'uniform float uOn, uPulse;', glow: `totalEmissiveRadiance += ${k}*uOn;` }) : /lens|glass/.test(m.material.name) ? photo(m.material.clone(), { lit: 0, key: 'doglens', tint: [0.02, 0.02, 0.02], rough: 'roughnessFactor = 0.12;' }) : skin(m.material.clone(), this, 'dog', '')); } m.material = mats.get(m.material); m.userData.mine = true; m.castShadow = m.receiveShadow = true; });
    this.n.body.parent.position.y = 0; this.lift = new THREE.Group(); for (const c of [...b.children]) this.lift.add(c); b.add(this.lift); this.tr = Math.atan2(-0.095, 0.215); this.sr = Math.atan2(0.105, 0.255);
  }
  /** every step from the first to the last: short ones to get going, even ones, short ones to stop */
  steps() { const up = [0.12, 0.2, 0.27, 0.31], dn = [0.29, 0.22, 0.14], sum = [...up, ...dn].reduce((a, b) => a + b), n = Math.max(1, Math.ceil((this.run - sum) / 0.34)), l = [...up, ...Array(n).fill((this.run - sum) / n), ...dn], X = [0]; for (const k of l) X.push(X[X.length - 1] + k); return { l, X }; }
  where(D) { const { l, X } = (this.st ??= this.steps()); let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (X[m] <= D) a = m; else b = m - 1; } return a + clamp((D - X[a]) / l[a], 0, 1); }
  foot(i, D, out) { // trot: opposite legs together; one pair swings while the other stands still
    const [, sx, sz] = LEG[i], pair = i === 0 || i === 3 ? 0 : 1, w = this.where(D), { l, X } = this.st, h = Math.min(l.length - 1, Math.floor(w)), land = (m) => m < 0 ? 0 : Math.min(this.run, X[m + 1] + (l[m + 1] ?? 0) / 2); let d, up = 0;
    if (h % 2 === pair) { const k = clamp((w - h - 0.05) / 0.9, 0, 1), e = k * k * (3 - 2 * k); d = lerp(land(h - 2), land(h), e); up = 0.075 * Math.sin(Math.PI * k) * clamp(l[h] / 0.25, 0.5, 1); } else d = land(h - 1);
    const c2 = Math.cos(this.turn) < 0 ? 1 : -1; at(this.s + d + sz * 0.315 * c2, this.side - sx * 0.205 * c2 * 1.05, out); out.y = this.w.h(out.x, out.z) + up; return out;
  }
  update(dt, t, target, cam) {
    this.tick(dt); const d = cam.distanceTo(q.copy(this.root.position).setY(this.root.position.y + this.w.root.position.y)); this.root.visible = this.w.all || d < 95; if (!this.root.visible) return; this.shade(d); const T = this.T, up = stiff(0.7, 1.9, T), go = T > 2.4 && this.D < this.run;
    if (go) { this.v = damp(this.v ?? 0, clamp((this.run - this.D) * 1.3 + 0.1, 0, 2.05), 1.6, dt); this.D = Math.min(this.run, this.D + this.v * dt); this.place(this.s + this.D, this.side, this.turn); } else if (T === 0) this.v = 0;
    this.gaze(dt, target, this.awake ? smooth(1.0, 1.5, T) : 0); const mv = clamp((go ? this.v : 0) / 1.8, 0, 1), ph = this.where(this.D) * Math.PI, h = lerp(0.235, 0.475 - 0.024 * mv, up) + 0.012 * mv * Math.cos(ph * 2) + 0.003 * Math.sin(this.idle), B = this.lift; B.position.set(0, h - 0.5, 0); B.rotation.set(0.10 * (1 - up) * up * 4 * 0.6 + 0.018 * mv * Math.sin(ph * 2 + 1) - this.pitch * 0.25 * up, 0, 0.02 * mv * Math.sin(ph)); this.root.updateMatrixWorld(true);
    const H = this.n.head; if (H) H.rotation.set((1 - up) * 0.35 + this.pitch * 0.5, this.yaw * 0.5, 0); // the head can turn only a little; the body does the rest
    LEG.forEach(([n, sx], i) => { const hip = this.n['hip_' + n], th = this.n['thigh_' + n], sh = this.n['shin_' + n]; this.foot(i, this.D, q); q.y += this.w.root.position.y + 0.030; hip.rotation.set(0, 0, 0); hip.updateWorldMatrix(true, false); M.copy(hip.matrixWorld).invert(); q.applyMatrix4(M); const spread = sx * 0.100, a = Math.atan2(q.x - 0, -q.y) - Math.asin(clamp(spread / Math.max(0.12, Math.hypot(q.x, q.y)), -0.95, 0.95)); hip.rotation.z = clamp(a, -0.7, 0.7) * up; const y = -Math.sqrt(Math.max(0.0004, q.x * q.x + q.y * q.y - spread * spread)), z = q.z, L = Math.min(Math.hypot(y, z), (A1 + A2) * 0.998), g0 = Math.atan2(z, -y), c1 = Math.acos(clamp((A1 * A1 + L * L - A2 * A2) / (2 * A1 * L), -1, 1)), c2 = Math.acos(clamp((A1 * A1 + A2 * A2 - L * L) / (2 * A1 * A2), -1, 1)), ta = g0 - c1, sa = ta + Math.PI - c2; th.rotation.x = -(ta - this.tr); sh.rotation.x = -((sa - this.sr) - (ta - this.tr)); });
  }
}
/** a factory arm, bolted to nothing any more */
const REACH = 1.90, L1 = 1.0502, L2 = 1.1950, ease = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * k * (10 - 15 * k + 6 * k * k); };
export class Arm extends Sleeper {
  constructor(w, src, o) {
    super(w, { eye: 2.2, k: 1.15, from: -0.85, to: 0.95, ...o }); const b = (this.body = src.clone(true)); this.root.add(b); b.position.set(0, 0, 0); b.scale.setScalar(this.k); this.n = {}; const mats = new Map(); b.traverse((m) => { this.n[m.name.replace(/\.?\d{3}$/, '')] ??= m; if (!m.isMesh) return; if (!mats.has(m.material)) mats.set(m.material, skin(m.material.clone(), this, 'arm' + (m.material.name.includes('chrome') ? 'c' : ''), '')); m.material = mats.get(m.material); m.userData.mine = true; m.castShadow = m.receiveShadow = true; });
    const ring = photo(new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.4 }), { key: 'armled', uniforms: { uOn: this.on, uPulse: this.pulse }, fragPars: 'uniform float uOn, uPulse;', glow: 'totalEmissiveRadiance += vec3(0.55,0.84,1.0)*uOn*(1.3+uPulse*5.0);' }), r = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.010, 10, 40).rotateX(Math.PI / 2), ring); r.position.y = 0.035; r.userData.mine = true; this.n.axis_6?.add(r); this.h = [0, 0, 0, 0, 0, 0];
  }
  /** the barrel it was holding when it fell asleep: gripped by the rim, so it hangs from one side */
  hold(parts) {
    this.job = new THREE.Group(); const c = new THREE.Group(); c.position.set(0.285, -0.845, 0); this.job.add(c); for (const { geo, mat } of parts) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.userData.mine = true; c.add(m); } this.root.add(this.job);
    const g = (a) => { const d = this.spot(a, p), n = this.root.rotation.y, x = d.x + 0.285 * Math.cos(a), z = d.z - 0.285 * Math.sin(a); return this.w.h(this.root.position.x + x * Math.cos(n) + z * Math.sin(n), this.root.position.z - x * Math.sin(n) + z * Math.cos(n)) - this.root.position.y - 0.012; }; this.g0 = g(this.from); this.g1 = g(this.to);
  }
  spot(a, out) { return out.set(Math.sin(a) * REACH, 0, Math.cos(a) * REACH - 0.55 * this.k); }
  /** the angles of shoulder, elbow and wrist that bring the open hand to this height, pointing straight down */
  solve(h) { const y = h / this.k + 0.43 - 1.07, z = REACH / this.k - 0.20, D = Math.min(2.23, Math.hypot(y, z)), s = Math.atan2(z, y) - Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), e = Math.atan2(z - Math.sin(s) * L1, y - Math.cos(s) * L1), a = s - 0.2443, b = e - 1.5683 - a; return [a, b, -(a + b)]; }
  update(dt, t, target, cam) {
    const was = this.T; this.tick(dt); const d = cam.distanceTo(q.copy(this.root.position).setY(this.root.position.y + this.w.root.position.y)); this.root.visible = this.w.all || d < 170; if (!this.root.visible) return; this.shade(d); const T = this.T, id = this.idle; this.gaze(dt, target, this.awake ? smooth(4.6, 5.4, T) : 0);
    // lifts, swings, sets down, lets go; only then does it look up
    const lift = ease(0.75, 1.85, T) - ease(2.75, 3.75, T), go = ease(1.25, 3.05, T), a = lerp(this.from, this.to, go), free = ease(3.85, 4.15, T), off = ease(4.1, 4.8, T), look = ease(4.6, 6.2, T), shake = T > 0.25 && T < 0.95 ? 0.0035 * Math.sin(T * 71) * Math.sin((T - 0.25) / 0.7 * Math.PI) : 0, gy = lerp(this.g0 ?? 0, this.g1 ?? 0, go), h = 0.83 + gy + lift * 0.66;
    const [r2, r3, r5] = this.solve(h + off * 0.45 + shake), f = 0.03 * Math.sin(id * 0.7) * look, N = this.n; N.axis_1.rotation.y = lerp(a, this.yaw, look); N.axis_2.rotation.x = lerp(r2, -0.10, look) + f; N.axis_3.rotation.x = lerp(r3, 0.10, look) - f; N.axis_4.rotation.z = 0; N.axis_5.rotation.x = lerp(r5, -1.05 + this.pitch, look); N.axis_6.rotation.y = 0.05 * Math.sin(id * 0.5) * look; const o = lerp(0.036, 0.066, free) - 0.016 * look; N.gripper_finger_L.position.x = o; N.gripper_finger_R.position.x = -o;
    if (this.job) { const w = lift * (0.045 + 0.030 * Math.sin((T - 0.8) * 5.2) * Math.exp(-(T - 0.8) * 0.5)), yaw2 = lift * 0.05 * Math.sin((T - 1.25) * 3.6); this.spot(a, this.job.position); this.job.position.y = h + 0.015; this.job.rotation.set(yaw2, a, -w, 'YXZ'); }
    if (was < 3.7 && T >= 3.7) this.w.g.sound?.cue?.('clank', { x: this.root.position.x, y: this.root.position.y + this.w.root.position.y + 0.5, z: this.root.position.z, gain: 0.8 });
  }
}
