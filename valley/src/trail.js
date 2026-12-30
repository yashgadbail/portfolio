// Where he has ridden through the fields the plants stay down. A small map of the ground around him remembers it; it wraps round, so it can follow him anywhere.
import * as THREE from 'three';
import { U } from './look.js';
const N = 512, SIZE = 128, C = SIZE / N, HALF = N / 2 - 4, wrap = (i) => ((i % N) + N) % N;
export class Trail {
  constructor() { this.a = new Uint8Array(N * N); this.t = new THREE.DataTexture(this.a, N, N, THREE.RedFormat, THREE.UnsignedByteType); this.t.wrapS = this.t.wrapT = THREE.RepeatWrapping; this.t.minFilter = this.t.magFilter = THREE.LinearFilter; this.t.needsUpdate = true; U.tTrail.value = this.t; this.i = this.j = null; this.dirty = false; }
  /** forgets what has fallen out of the window around x, z */
  move(x, z) {
    const i = Math.floor(x / C), j = Math.floor(z / C); if (this.i === null || Math.abs(i - this.i) > HALF || Math.abs(j - this.j) > HALF) { this.a.fill(0); this.dirty = true; this.i = i; this.j = j; return; }
    while (this.i !== i) { const d = Math.sign(i - this.i); this.i += d; const c = wrap(this.i + d * HALF); for (let k = 0; k < N; k++) this.a[k * N + c] = 0; } while (this.j !== j) { const d = Math.sign(j - this.j); this.j += d; const c = wrap(this.j + d * HALF); this.a.fill(0, c * N, c * N + N); }
  }
  /** presses a round patch down; k: how flat, 0..1 */
  press(x, z, r, k) { const n = Math.ceil(r / C), ci = x / C - 0.5, cj = z / C - 0.5, i0 = Math.round(ci), j0 = Math.round(cj); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const d = Math.hypot(i0 + i - ci, j0 + j - cj) * C / r; if (d >= 1) continue; const v = 255 * k * Math.min(1, (1 - d) * 2.2), o = wrap(j0 + j) * N + wrap(i0 + i); if (this.a[o] < v) { this.a[o] = v; this.dirty = true; } } }
  update(r, cam) {
    const P = r.root.position; this.move(P.x, P.z); const s = Math.abs(r.side); if (s > 2.0) { const fx = -Math.sin(r.heading), fz = -Math.cos(r.heading); this.press(P.x + fx * 0.75, P.z + fz * 0.75, 0.85, 1); this.press(P.x - fx * 0.5, P.z - fz * 0.5, 0.95, 1);
      // and a clear view for the camera behind him
      const c = cam.position, dx = c.x - P.x, dz = c.z - P.z, l = Math.hypot(dx, dz); if (l < 12) for (let q = 1.1; q <= l + 0.3; q += 0.7) this.press(P.x + dx / l * q, P.z + dz / l * q, 0.95, 0.96); }
    if (this.dirty) { this.dirty = false; this.t.needsUpdate = true; }
  }
}
