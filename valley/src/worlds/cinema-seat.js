// The guest: he parks his bicycle at the stand, and the next picture shows him on the bench in front of the screen, his bicycle beside him. When he has seen enough he is back on it.
// The way between the two is never shown: what cannot be shown perfectly is left to a cut.
// All places here are seen from the parked bicycle: x to its left, y up, z ahead, in metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { apply, pose } from '../rides.js';

/** SIDE: how far from the middle of the road he parks; SEAT: height of the bench; AT: where on it he sits; FACE: which way he sits, towards the screen */
export const SIDE = 3.5, SEAT = 0.47, AT = [-1.62, -0.02], FACE = -0.11;
/** his feet on the ground: x, z, turned */
const FEET = [[-1.49, 0.50, -0.10], [-1.70, 0.45, -0.30]], HIPS = 0.992, FWD = 0.059, CROTCH = 0.885;
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), one = V(1, 1, 1), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), a1 = V(), a2 = V();
export class Guest {
  /** S: the parked bicycle in the world (x, z, heading); h: height of the ground there */
  constructor(g, S, h) {
    this.g = g; this.S = S; this.h = h; this.seated = false; this.P = pose(); this.idle = 0;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0075, 0.285, 10).translate(0, -0.1425, 0), new THREE.MeshStandardMaterial({ color: 0x25282a, metalness: 0.8, roughness: 0.42 })); leg.castShadow = true; leg.layers.enable(1); this.leg = new THREE.Group(); this.leg.add(leg); this.leg.position.set(0.045, 0.27, -0.07); this.leg.rotation.set(0.06, 0, 0.40, 'YXZ'); this.leg.visible = false; g.rider.cycle.add(this.leg);
  }
  /** only when the bicycle stands where it belongs */
  get may() { const r = this.g.rider; return !this.seated && r.morph < 0.01 && r.ride.name === 'cycle' && Math.abs(r.side - SIDE) < 0.25; }
  sit() { if (!this.may) return false; const r = this.g.rider; this.seated = true; this.idle = 0; r.actor = this; this.leg.visible = true; r.anew(this.g.t); return true; }
  /** back on the bicycle, one foot on the ground */
  reset() { if (!this.seated) return; const r = this.g.rider; r.actor = null; this.seated = false; this.leg.visible = false; for (const B of r.bodies) { B.node.position.set(0, 0, 0); B.node.quaternion.identity(); } r.anew(this.g.t); }
  floor(x, z) { const S = this.S, c = Math.cos(S.yaw), s = Math.sin(S.yaw); return this.h(S.x + x * c + z * s, S.z - x * s + z * c) - S.y; }
  /** called by the rider after everything else about him is known. He sits, breathes, and his eyes wander a little over the screen */
  pose(dt, t) {
    const r = this.g.rider, B = r.hiker, P = this.P, S = this.S; S.y = this.h(S.x, S.z); this.idle += dt;
    r.phase = Math.ceil((r.phase - 0.25 - Math.PI) / (Math.PI * 2)) * Math.PI * 2 + 0.25 + Math.PI; r.lean.rotation.z += 0.060; r.lean.updateWorldMatrix(true, true);
    const g0 = this.floor(AT[0], AT[1]), hip = V(AT[0], SEAT + HIPS - CROTCH + g0, AT[1]), b = -0.08, c = 0.20, br = Math.sin(t * 1.5) * 0.5 + 0.5, i = this.idle, gaze = 0.10 * Math.sin(i * 0.23) * Math.sin(i * 0.071), nod = -0.15 - (b + c) * 0.85 + 0.02 * Math.sin(i * 0.4), shift = 0.02 * Math.sin(i * 0.31);
    P.t.set([b, 0, shift, c * 0.38, 0, 0, c * 0.34 + 0.012 * br, gaze * 0.08, -shift, c * 0.28, gaze * 0.10, 0, nod * 0.42, gaze * 0.30, 0, nod * 0.58, gaze * 0.52, 0]);
    // his own place in the world, and in it hips, feet and hands
    const N = m1.compose(a1.set(hip.x - Math.sin(FACE) * FWD, 0, hip.z - Math.cos(FACE) * FWD), q1.setFromAxisAngle(Y, FACE), one).clone(), I = N.clone().invert(); P.at.copy(hip).applyMatrix4(I);
    for (const k of [0, 1]) {
      const s = k ? -1 : 1, F = P.foot[k], H = P.hand[k], [x, z, w] = FEET[k]; F.q.setFromAxisAngle(Y, w); F.p.copy(B.foot[k]).applyQuaternion(F.q).add(a1.set(x, this.floor(x, z), z)).applyMatrix4(I); F.q.setFromAxisAngle(Y, w - FACE); F.k.set(s * 0.16, 0.55, 1);
      H.p.set(s * 0.150, SEAT + 0.150 + g0, 0.335); H.q.setFromEuler(e1.set(-1.32, -s * 0.30, 0)); H.k.set(s * 0.75, -0.55, -0.55);
    }
    r.bike.updateWorldMatrix(true, false); m2.copy(r.bike.matrixWorld).invert().multiply(m1.compose(a1.set(S.x, S.y, S.z), q1.setFromAxisAngle(Y, S.yaw), one)).multiply(N); m2.decompose(B.node.position, B.node.quaternion, a2); apply(B, P); B.last = P;
  }
}

/** a board whose grain runs along it, cut from one of the four boards of the picture */
export const piece = (x, y, z, a, b, c) => { const g2 = new THREE.BoxGeometry(a, b, c, 1, 1, 1), P = g2.attributes.position, N2 = g2.attributes.normal, u2 = g2.attributes.uv; for (let i = 0; i < P.count; i++) { const along = a >= b && a >= c ? 0 : b >= c ? 1 : 2, pp = [P.getX(i), P.getY(i), P.getZ(i)], nn = [N2.getX(i), N2.getY(i), N2.getZ(i)], cr = [0, 1, 2].filter((k) => k !== along).find((k) => Math.abs(nn[k]) < 0.5) ?? (along + 1) % 3; const D3 = [a, b, c], wide2 = Math.min(1, D3[cr] / 0.15), co = Math.abs(Math.round((x * 7 + y * 13 + z * 29) * 3)) % 4; u2.setXY(i, (co + 0.03 + (0.94 - 0.94 * wide2) * (((x + z) * 5.3 % 1 + 1) % 1) + 0.94 * wide2 * (pp[cr] / D3[cr] + 0.5)) / 4, 0.02 + 0.96 * (pp[along] / D3[along] + 0.5)); } g2.translate(x, y, z); return g2; };
/** bench and stand. spare: another bicycle that already stands there */
export function furnish(w, S, wood, spare, solid) {
  const root = new THREE.Group(), put = (o, x, z, yaw = 0) => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw), wx = S.x + x * c + z * s, wz = S.z - x * s + z * c; o.position.set(wx, w.h(wx, wz), wz); o.rotation.y = S.yaw + yaw; root.add(o); return o; }, solidAt = (x, z, r) => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw); solid.push([S.x + x * c + z * s, S.z - x * s + z * c, r]); };
  // the bench: three boards on two trestles, no back, because he keeps his rucksack on
  { const bits = [-0.125, 0, 0.125].map((z, i) => piece(0, SEAT - 0.016, z, 1.62 + (i % 2) * 0.014, 0.032, 0.116)); for (const x of [-0.58, 0.58]) bits.push(piece(x, SEAT - 0.062, 0, 0.07, 0.06, 0.34), piece(x, 0.20, -0.115, 0.062, 0.46, 0.062), piece(x, 0.20, 0.115, 0.062, 0.46, 0.062)); bits.push(piece(0, 0.17, 0, 1.16, 0.06, 0.03)); const b = new THREE.Mesh(mergeGeometries(bits), wood); b.castShadow = b.receiveShadow = true; put(b, AT[0] - 0.24, AT[1] - 0.05, FACE); for (const x of [-0.75, -0.25, 0.3]) solidAt(AT[0] - 0.24 + x, AT[1] - 0.05, 0.32); }
  // the stand: bent steel tubes in the ground, one after the other along the verge
  { const R = 0.10, C = new THREE.CurvePath(), h = 0.76, l = 0.36, pt = (y, z) => V(0, y, z), L = [pt(-0.2, -l), pt(h - R, -l), pt(h, -l), pt(h, -l + R), pt(h, l - R), pt(h, l), pt(h - R, l), pt(-0.2, l)]; C.add(new THREE.LineCurve3(L[0], L[1])); C.add(new THREE.QuadraticBezierCurve3(L[1], L[2], L[3])); C.add(new THREE.LineCurve3(L[3], L[4])); C.add(new THREE.QuadraticBezierCurve3(L[4], L[5], L[6])); C.add(new THREE.LineCurve3(L[6], L[7]));
    const G = mergeGeometries([new THREE.TubeGeometry(C, 60, 0.024, 12), ...[-l, l].map((z) => new THREE.CylinderGeometry(0.062, 0.066, 0.014, 20).translate(0, 0.012, z))]), steel = new THREE.MeshStandardMaterial({ color: 0x39423e, metalness: 0.75, roughness: 0.38 }); for (const z of [-0.06, 2.12]) { const m = new THREE.Mesh(G, steel); m.castShadow = m.receiveShadow = true; put(m, 0.44, z); solidAt(0.44, z - 0.25, 0.16); solidAt(0.44, z + 0.25, 0.16); } }
  if (spare) { const o = put(new THREE.Group(), 0.70, 2.16, 0.05); o.add(spare); spare.rotation.z = 0.085; spare.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.userData.mine = true; } }); solidAt(0.70, 1.7, 0.25); solidAt(0.70, 2.6, 0.25); }
  return root;
}
