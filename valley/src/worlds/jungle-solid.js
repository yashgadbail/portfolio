// What one cannot ride through in the forest and in the scrapyard: round shapes laid along the outline of every placed thing, and the bodies that move about.
import * as THREE from 'three';
import { Solids } from '../ways.js';

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), ROAD = 2.3;
/** how far he is off the road: 0 on it, 1 in the open */
export const uOff = { value: 0 };
/** in the open the camera may end up behind a trunk or a wall: what stands between it and him opens up. hides(place in the world) says so for one point */
export const SEE = 'uniform float uOff; uniform vec3 uRider; bool hides(vec3 w){ if (uOff < 0.05) return false; vec3 b = uRider+vec3(0.0,1.0,0.0)-cameraPosition; float l = dot(b,b); if (l > 200.0) return false; vec3 a = w-cameraPosition; float d = length(a-b*clamp(dot(a,b)/l, 0.0, 0.86)); return fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715)))) > smoothstep(1.0, 1.75, d)+1.0-uOff; }';
/** the outline of a shape seen from above, between two heights: [[x, z, r], ...]. tris: calls f(a, b, c) for every triangle */
export function outline(tris, lo, hi, cell = 0.7) {
  const on = new Map(), mark = (x, y, z) => { if (y < lo || y > hi) return; const i = Math.floor(x / cell), j = Math.floor(z / cell), k = i + ',' + j, o = on.get(k); if (o) { o.x += x; o.z += z; o.n++; } else on.set(k, { i, j, x, z, n: 1 }); };
  tris((a, b, c) => { if (Math.max(a.y, b.y, c.y) < lo || Math.min(a.y, b.y, c.y) > hi) return; const n = Math.min(24, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (cell * 0.6)))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; mark(a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v, a.z * w + b.z * u + c.z * v); } });
  const L = []; for (const o of on.values()) { if (on.has(o.i + 1 + ',' + o.j) && on.has(o.i - 1 + ',' + o.j) && on.has(o.i + ',' + (o.j + 1)) && on.has(o.i + ',' + (o.j - 1))) continue; L.push([o.x / o.n, o.z / o.n, cell * 0.56]); } return L;
}
/** the triangles of loose geometries, in their own metres */
export const ofParts = (parts) => (f) => { for (const { geo } of parts) { const P = geo.attributes.position, I = geo.index; for (let i = 0; i < I.count; i += 3) f(A.fromBufferAttribute(P, I.getX(i)), B.fromBufferAttribute(P, I.getX(i + 1)), C.fromBufferAttribute(P, I.getX(i + 2))); } };
/** the triangles of something that stands in the world already; heights count from y0 */
export const ofObject = (o, y0, skip) => (f) => { o.updateWorldMatrix(true, true); o.traverse((m) => { if (!m.isMesh || skip?.(m)) return; const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count, v = (V, i) => { V.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(m.matrixWorld); V.y -= y0; return V; }; for (let i = 0; i < n; i += 3) f(v(A, i), v(B, i + 1), v(C, i + 2)); }); };
/** the outline of one shape for every place in a herd's or patch's list: [x, y, z, size, turn, ...] */
export function spread(out, shape, list, more = 0) { for (const a of list) { const c = Math.cos(a[4] ?? 0), s = Math.sin(a[4] ?? 0), k = a[3]; for (const [x, z, r] of shape) out.push([a[0] + (c * x + s * z) * k, a[2] + (-s * x + c * z) * k, r * k + more]); } return out; }
/** nothing reaches onto the road, and nothing counts that lies further out than he may ride */
export function clear(w, list, far) { const L = []; for (const [x, z, r] of list) { const n = w.near(x, z), d = n.d > 900 ? 999 : Math.abs(n.side); if (d - r > far) continue; const q = Math.min(r, d - ROAD); if (q > 0.12) L.push([x, z, q]); } return L; }
/** the still things together with the moving ones: moving() gives [[x, z, r], ...] for this moment */
export class Alive {
  constructor(still, w, moving) { this.still = still; this.w = w; this.moving = moving; }
  near(x, z, reach, f) { this.still.near(x, z, reach, f); for (const o of this.moving()) { const dx = x - o[0], dz = z - o[1]; if (Math.abs(dx) > 12 || Math.abs(dz) > 12) continue; const r = Math.min(o[2], Math.abs(this.w.near(o[0], o[1]).side) - ROAD); if (r < 0.1) continue; const l = Math.hypot(dx, dz) || 1e-3; if (l - r < reach) f(o, l - r, dx / l, dz / l); } }
}
/** once the game knows the way through this world, the moving bodies join it */
export function join(w, name, moving) { const way = w.g.cross?.ways?.[name]; if (!way || way.solids instanceof Alive) return; way.solids = new Alive(way.solids ?? new Solids(), w, moving); }
/** which way he is going: 1 forwards along the road, -1 back */
export const heading = (r) => (r.free ? (Math.cos(r.heading - r.p.heading) >= 0 ? 1 : -1) : r.dir < 0 ? -1 : 1);
