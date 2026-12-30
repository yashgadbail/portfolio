// One golden leaf. It drops into the picture high over the valley and the camera sinks with it, down to the rider.
import * as THREE from 'three';
import { paint } from './look.js';
import { clamp } from './noise.js';
const L = 0.112, KEYS = [[0.0, 0.30, 2.1, 0.62], [0.9, 0.34, 1.25, 0.60], [2.1, 0.22, 0.26, 0.52], [3.3, 0.30, -0.02, 0.56], [4.4, 0.20, -0.34, 1.0], [5.4, 0.25, -0.92, 1.9], [6.2, 0.22, -1.7, 2.6]];   // seconds; where on the picture, -1..1; metres from the lens
const track = (u, k) => { let i = 0; while (i < KEYS.length - 2 && u > KEYS[i + 1][0]) i++; const P = KEYS[Math.max(i - 1, 0)], A = KEYS[i], B = KEYS[i + 1], Q = KEYS[Math.min(i + 2, KEYS.length - 1)], h = B[0] - A[0], t = clamp((u - A[0]) / h), a = (B[k] - P[k]) / (B[0] - P[0]) * h, b = (Q[k] - A[k]) / (Q[0] - A[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * A[k] + (t3 - 2 * t2 + t) * a + (3 * t2 - 2 * t3) * B[k] + (t3 - t2) * b; };
export class Leaf {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(L * 0.3125, L, 10, 36), p = g.attributes.position, T = new THREE.TextureLoader(), load = (n, c) => { const t = T.load(`tex/${n}.webp`); t.anisotropy = 8; if (c) t.colorSpace = THREE.SRGBColorSpace; return t; };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / L, a = y * 0.42 + 0.05, z = Math.abs(x) * 0.16 - y * y * L * 0.34 + Math.sin(y * 15 + x * 40) * Math.abs(x) * 0.08; p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a) * 0.5, y * L, x * Math.sin(a) + z); }
    g.computeVertexNormals(); this.map = load('leaf', 1);
    const m = paint(new THREE.MeshStandardMaterial({ map: this.map, normalMap: load('leaf_n'), normalScale: new THREE.Vector2(0.8, 0.8), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.46, alphaToCoverage: true }), { key: 'leaf', trans: 1.15 });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3();
  }
  /** u: seconds since the valley came into view */
  update(u, camera) {
    const m = this.mesh; m.visible = u > 0 && u < 6.2; if (!m.visible) return;
    const swing = Math.sin(u * 2.1 + 0.4), d = track(u, 3), h = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * d, w = h * Math.min(camera.aspect, 1.78); this.v.set((track(u, 1) + swing * 0.075) * w, (track(u, 2) + Math.cos(u * 4.2) * 0.02) * h, -d); camera.updateMatrixWorld(); m.position.copy(this.v).applyMatrix4(camera.matrixWorld);
    this.e.set(-0.42 + 0.34 * Math.cos(u * 2.1 + 0.1), 0.25 + 0.55 * Math.sin(u * 1.35 + 0.8), 0.95 - 0.55 * swing + u * 0.10, 'YXZ'); m.quaternion.copy(camera.quaternion).multiply(this.q.setFromEuler(this.e));
  }
}
export const FALL = 6.8;
/** how much of the way down is still to go, 1..0: quick at first, then gliding to rest */
export const above = (u) => { const x = clamp(u / FALL); return (1 - x) ** 2.5; };
