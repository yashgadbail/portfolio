// The castle in the sky, its islets and falls, and the windmills.
import * as THREE from 'three';
import { dress, tex } from './look.js';
import { CASTLE, MILLS, height } from './land.js';
import { Falls } from './water.js';

export class Places {
  constructor(scene, M) {
    const k = 0.86, g = (this.castle = new THREE.Group()); g.position.copy(CASTLE); g.scale.setScalar(k); g.rotation.y = -0.16; scene.add(g);
    g.add(dress(M.island, { reflect: true, cast: false }), this.keep(M.keep));
    this.islets = [0, 1, 2].map((i) => g.getObjectByName(`islet${i}`)); this.rest = this.islets.map((o) => o.position.clone());
    g.updateMatrixWorld(true);
    // falls start where a ray from outside meets the grassy rim
    const isl = g.getObjectByName('island'), ray = new THREE.Raycaster(), list = [];
    for (const [a, w] of [[0.42, 8], [-0.36, 5.5], [1.35, 6]]) {
      const d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); let top = null;
      for (let r = 90; r > 40 && !top; r -= 1) { ray.set(new THREE.Vector3(CASTLE.x + d.x * r, CASTLE.y + 30, CASTLE.z + d.z * r), new THREE.Vector3(0, -1, 0)); const hit = ray.intersectObject(isl, true)[0]; if (hit && hit.point.y > CASTLE.y - 7) top = hit.point.clone(); }
      if (top) list.push({ top: top.addScaledVector(d, -1.5), dir: d, width: w });
    }
    this.falls = new Falls(scene, list);
    this.mills = MILLS.map((m) => {
      const o = dress(M.mill.clone(true), { reflect: true, tint: [1.12, 1.10, 1.06] }); o.position.set(m.x, height(m.x, m.z) - 0.1, m.z); o.scale.setScalar(1.4); scene.add(o); const s = o.getObjectByName('sails'), ax = new THREE.Vector3(...s.userData.axis).normalize(); o.rotation.y = m.turn - Math.atan2(ax.x, ax.z); return { s, ax, a: m.x };
    });
  }
  /** the scanned castle, two and a half times its real size, on top of the island */
  keep(o) { dress(o, { reflect: true, cast: false, tint: [1.75, 1.66, 1.52] }); o.scale.setScalar(2.5); o.position.set(-2, 0.5, -2); o.rotation.y = 0.5; return o; }
  update(t, dt) {
    this.mills.forEach((w, i) => { w.a -= dt * (0.42 + 0.06 * i + 0.10 * Math.sin(t * 0.21 + i)); w.s.quaternion.setFromAxisAngle(w.ax, w.a); });
    this.islets.forEach((o, i) => { o.position.y = this.rest[i].y + Math.sin(t * (0.23 + i * 0.05) + i * 2) * 1.6; });
  }
}
