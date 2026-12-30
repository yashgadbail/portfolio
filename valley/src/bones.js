// Small helpers to move a skeleton by code: turns given in the model's own axes, and arms and legs that reach a point.
import * as THREE from 'three';
const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
const frame = (out, dir, pole) => { y.copy(dir).normalize(); x.crossVectors(y, pole).normalize(); z.crossVectors(x, y); return out.setFromRotationMatrix(m.makeBasis(x, y, z)); };

export class Rig {
  /** names: what the file calls its bones -> what we call them */
  constructor(root, names = {}) { this.root = root; this.names = names; this.bake(); }
  /** takes the pose of this moment as the resting pose */
  bake() {
    const root = this.root, names = this.names; root.updateMatrixWorld(true); this.b = {}; const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    root.traverse((o) => { if (!o.isBone) return; const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), p = new THREE.Vector3(), r = new THREE.Quaternion(), s = new THREE.Vector3(); M.decompose(p, r, s); this.b[names[o.name] ?? o.name] = { o, p, r, l: o.quaternion.clone(), lp: o.position.clone(), w: r.clone() }; });
  }
  /** turn a bone about an axis of the model, on top of its resting pose */
  turn(name, ax, ay, az) { const k = this.b[name]; if (!k) return; q.setFromEuler(new THREE.Euler(ax, ay, az, 'YXZ')); k.o.quaternion.copy(k.l).multiply(q2.copy(k.r).invert()).multiply(q).multiply(k.r); }
  /** the same about any axis given in the model's resting pose */
  spin(name, axis, angle) { const k = this.b[name]; if (!k) return; q.setFromAxisAngle(axis, angle); k.o.quaternion.copy(k.l).multiply(q2.copy(k.r).invert()).multiply(q).multiply(k.r); }
  /** turns a bone so that what lay at `rest` points at `goal` */
  aim(name, rest, goal) { const k = this.b[name], u = new THREE.Vector3().subVectors(rest, k.p).normalize(), w = new THREE.Vector3().subVectors(goal, this.now(name, new THREE.Vector3())).normalize(); this.setWorld(k, new THREE.Quaternion().setFromUnitVectors(u, w).multiply(k.r)); }
  /** puts a bone at a point of model space */
  place(name, p) { const k = this.b[name]; k.up ??= new THREE.Matrix4().copy(this.root.matrixWorld).invert().multiply(k.o.parent.matrixWorld).invert(); k.o.position.copy(p).applyMatrix4(k.up); }
  /** where a point of the resting body has gone, carried by one bone */
  carry(name, rest, out) { const k = this.b[name], n = this.now(name, new THREE.Vector3()), r = this.worldRot(k.o, new THREE.Quaternion()); return out.copy(rest).sub(k.p).applyQuaternion(q.copy(k.r).invert()).applyQuaternion(r).add(n); }
  reset() { for (const n in this.b) { this.b[n].o.quaternion.copy(this.b[n].l); this.b[n].o.position.copy(this.b[n].lp); } }
  /** where a bone is now, in model space */
  now(name, out) { const k = this.b[name]; let o = k.o; out.set(0, 0, 0); while (o && o !== this.root) { out.applyQuaternion(o.quaternion).multiply(o.scale).add(o.position); o = o.parent; } return out; }
  worldRot(o, out) { out.identity(); const st = []; while (o && o !== this.root) { st.push(o); o = o.parent; } for (let i = st.length - 1; i >= 0; i--) out.multiply(st[i].quaternion); return out; }
  setWorld(k, rot) { this.worldRot(k.o.parent, q2); k.o.quaternion.copy(q2.invert()).multiply(rot); }
  /** two bones and an end: upper, lower, hand reach `goal`, the joint pointing towards `pole` */
  reach(up, low, end, goal, pole, endRot) {
    const A = this.b[up], B = this.b[low], C = this.b[end], la = (A.len ??= B.p.distanceTo(A.p)), lb = (B.len ??= C.p.distanceTo(B.p)), s = this.now(up, new THREE.Vector3()), d = a.subVectors(goal, s), L = Math.min(d.length(), (la + lb) * 0.9995); d.normalize();
    const c = (la * la + L * L - lb * lb) / (2 * la * L), si = Math.sqrt(Math.max(0, 1 - c * c)), pv = b.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), joint = new THREE.Vector3().copy(s).addScaledVector(d, c * la).addScaledVector(pv, si * la), P = pv.clone(), G = s.clone().addScaledVector(d, L);
    const rest = (k, to) => k.basis ??= (() => { const dir = new THREE.Vector3().subVectors(to, k.p), pr = new THREE.Vector3().subVectors(B.p, A.p).multiplyScalar(0.5).add(A.p); const chord = new THREE.Vector3().subVectors(C.p, A.p).normalize(), rp = new THREE.Vector3().subVectors(B.p, A.p); rp.addScaledVector(chord, -rp.dot(chord)); return frame(new THREE.Quaternion(), dir, rp.normalize()).invert().multiply(k.r); })();
    const ra = frame(new THREE.Quaternion(), new THREE.Vector3().subVectors(joint, s), P).multiply(rest(A, B.p)); this.setWorld(A, ra);
    const rb = frame(new THREE.Quaternion(), new THREE.Vector3().subVectors(G, joint), P).multiply(rest(B, C.p)); this.setWorld(B, rb);
    if (endRot) this.setWorld(C, q.copy(endRot).multiply(C.r));
    return joint;
  }
}
