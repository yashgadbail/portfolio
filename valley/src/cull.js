// What a hill hides is not drawn. Around the eye, 192 rays walk over the land and remember the steepest slope so far; whatever stays below that line is out of sight.
import { height } from './land.js';
import { WATER } from './land.js';
const RAYS = 192, D = []; for (let d = 6; d < 760; d = d * 1.115 + 1.5) D.push(d);
const N = D.length, S = new Float32Array(RAYS * N), C = Float32Array.from({ length: RAYS }, (_, i) => Math.cos(i / RAYS * Math.PI * 2)), Z = Float32Array.from({ length: RAYS }, (_, i) => Math.sin(i / RAYS * Math.PI * 2));
let ex = 0, ey = 0, ez = 0, on = true;
export const cull = { set on(v) { on = v; }, get on() { return on; }, tested: 0, hidden: 0 };
export function survey(eye) { ex = eye.x; ey = eye.y; ez = eye.z; cull.tested = cull.hidden = 0; for (let r = 0; r < RAYS; r++) { let m = -9; for (let k = 0; k < N; k++) { const d = D[k], h = Math.max(WATER, height(ex + C[r] * d, ez + Z[r] * d)) - 0.35, s = (h - ey) / d; if (s > m) m = s; S[r * N + k] = m; } } }
/** a ball around (x, z) whose highest point is `top`: is all of it behind the land? */
export function hidden(x, z, radius, top) {
  if (!on) return false; const dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz), near = d - radius; if (near < 14) return false; cull.tested++;
  let k = 0; while (k < N - 1 && D[k + 1] < near) k++; const s = top > ey ? (top - ey) / near : (top - ey) / (d + radius), a = Math.atan2(dz, dx) / (Math.PI * 2) * RAYS, w = Math.asin(Math.min(1, radius / d)) / (Math.PI * 2) * RAYS, i0 = Math.floor(a - w), i1 = Math.ceil(a + w);
  for (let i = i0; i <= i1; i++) if (S[((i % RAYS) + RAYS) % RAYS * N + k] <= s) return false; cull.hidden++; return true;
}
