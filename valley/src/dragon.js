// The wyvern. It circles the castle on its own; ring the bell and it sweeps down over the road.
import * as THREE from 'three';
import { dress } from './look.js';
import { Rig } from './bones.js';
import { CASTLE, height } from './land.js';
import { smooth, lerp, clamp } from './noise.js';

export class Dragon {
  constructor(scene, M) {
    this.o = dress(M.wyvern, { reflect: true, photo: true, side: 2, trans: 0.7 }); this.o.traverse((m) => { if (m.isSkinnedMesh) m.frustumCulled = false; }); this.rig = new Rig(this.o); this.root = new THREE.Group(); this.root.add(this.o); this.o.rotation.y = Math.PI; scene.add(this.root);
    this.a = 2.55; this.flap = 0; this.p = new THREE.Vector3(); this.q = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.vel = new THREE.Vector3(0, 0, -1); this.bank = 0; this.power = 1; this.swoop = -1; this.head = new THREE.Vector3(); this.root.scale.setScalar(1.9);
  }
  orbit(a, out) { const r = 92 + 12 * Math.sin(a * 2.0 + 0.6); return out.set(CASTLE.x + 4 + Math.cos(a) * r * 1.15, CASTLE.y + 50 + 11 * Math.sin(a * 2 + 1.0), CASTLE.z + 14 + Math.sin(a) * r); }
  call(rider) { if (this.swoop >= 0) return false; const h = rider.heading, f = new THREE.Vector3(-Math.sin(h), 0, -Math.cos(h)), r = new THREE.Vector3(-f.z, 0, f.x), P = rider.root.position, lead = rider.v * 5.5; const pt = (a, b, y) => { const v = P.clone().addScaledVector(f, a + lead).addScaledVector(r, b); v.y = Math.max(height(v.x, v.z), P.y - 4) + y; return v; };
    this.path = new THREE.CatmullRomCurve3([this.p.clone(), this.p.clone().addScaledVector(this.vel, 60), pt(150, -70, 46), pt(62, -18, 17), pt(10, 3.5, 9.5), pt(-46, 14, 15), pt(-120, 74, 44), this.orbit(this.a + 2.2, new THREE.Vector3()).add(new THREE.Vector3(60, 0, 60)), this.orbit(this.a + 2.6, new THREE.Vector3())], false, 'centripetal'); this.path.arcLengthDivisions = 400; this.len = this.path.getLength(); this.swoop = 0; return true; }
  update(dt, t) {
    this.prev.copy(this.p);
    if (this.swoop >= 0) { this.swoop += dt * 27 / this.len; if (this.swoop >= 1) { this.swoop = -1; this.a += 2.6; this.orbit(this.a, this.p); } else this.path.getPointAt(this.swoop, this.p); } else { this.a += dt * 0.115; this.orbit(this.a, this.p); }
    this.size = lerp(this.size ?? 4.4, this.swoop >= 0 ? 2.0 : 4.4, 1 - Math.exp(-0.7 * dt)); this.root.scale.setScalar(this.size);      // a giant beside the castle, a little less so above the road
    if (this.prev.lengthSq() === 0) { this.orbit(this.a - 0.01, this.prev); }
    const d = this.q.subVectors(this.p, this.prev); if (d.lengthSq() > 1e-8) { d.normalize(); const y0 = Math.atan2(this.vel.x, this.vel.z), y1 = Math.atan2(d.x, d.z); const turn = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0)) / Math.max(dt, 1e-3); this.bank = lerp(this.bank, clamp(turn * 1.7, -0.9, 0.9), 1 - Math.exp(-1.8 * dt)); this.climb = lerp(this.climb ?? 0, d.y, 1 - Math.exp(-2 * dt)); this.vel.lerp(d, 1 - Math.exp(-6 * dt)).normalize(); }
    const yaw = Math.atan2(-this.vel.x, -this.vel.z), pitch = Math.asin(clamp(this.vel.y, -1, 1)); this.root.position.copy(this.p); this.root.rotation.set(pitch, yaw, this.bank * -1 * -1, 'YXZ');
    this.power = lerp(this.power, smooth(-0.22, 0.10, this.climb ?? 0) * (0.55 + 0.45 * smooth(-0.35, 0.25, Math.sin(t * 0.43))), 1 - Math.exp(-1.6 * dt)); const pw = this.power; this.flap += dt * (2.2 + 2.6 * pw); const f = this.flap, g = this.rig, up = Math.sin(f) * (0.10 + 0.52 * pw), lag = Math.sin(f - 0.9) * (0.08 + 0.46 * pw), tip = Math.sin(f - 1.6) * (0.06 + 0.34 * pw);
    this.root.position.y -= Math.cos(f) * 0.35 * pw;
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; g.turn('wingA' + s, 0, 0, k * (up + 0.10)); g.turn('wingB' + s, 0, k * 0.10 * Math.max(0, -Math.cos(f)) * pw, k * lag); for (let i = 0; i < 4; i++) { g.turn(`fin${i}a${s}`, 0, 0, k * tip * (0.5 - 0.08 * i)); g.turn(`fin${i}b${s}`, 0, 0, k * tip * 0.5); }
      g.turn('thigh' + s, 0.08 + 0.03 * Math.sin(f - 0.7) * pw, 0, 0); g.turn('shin' + s, -0.10 + 0.05 * Math.sin(f - 1), 0, 0); g.turn('foot' + s, 0.06, 0, 0); g.turn('arm' + s, 0.45, 0, 0); g.turn('fore' + s, -0.35, 0, 0); }
    const look = clamp(this.bank * -0.35, -0.4, 0.4); for (let i = 0; i < 5; i++) g.turn('neck' + (i + 1), -0.032 * Math.sin(f - 0.6 - i * 0.2) * pw + 0.01, look * 0.30 + 0.03 * Math.sin(t * 0.6 + i * 0.6), 0); g.turn('head', 0.06 * Math.sin(f - 1.6) * pw - 0.02, look, 0); g.turn('jaw', 0.03 + (this.swoop > 0.2 && this.swoop < 0.55 ? 0.35 * smooth(0.2, 0.3, this.swoop) * smooth(0.55, 0.45, this.swoop) : 0), 0, 0);
    for (let i = 1; i < 9; i++) g.turn('tail' + i, 0.05 * Math.sin(f - 0.8 - i * 0.55) * (0.4 + pw), -this.bank * 0.12 + 0.07 * Math.sin(t * 1.1 - i * 0.6), 0); g.turn('chest', 0.03 * Math.sin(f + 0.4) * pw, 0, 0);
  }
}
