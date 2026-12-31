// The animals you meet on the way: a herd that grazes, looks up and runs beside you, a stag under the blossoms, swans on the lake.
// Nothing here is a recorded clip. Every hoof is set down on the land and stays there while it carries weight; the legs reach for it, the trunk rides on the legs, neck, mane and tail follow the trunk.
import * as THREE from 'three';
import { dress } from './look.js';
import { at, crop, height, roadDist, H, N, CELL, HALF, STEPS } from './land.js';
import { clamp, lerp, smooth, rng } from './noise.js';

const { sin, cos, atan2, abs, min, max, sqrt, exp, pow, floor, PI } = Math, TAU = PI * 2, hypot = (x, y) => sqrt(x * x + y * y);          // Math.hypot is ten times slower
const frac = (x) => x - floor(x), wrap = (x) => x - floor(x + 0.5), turnOf = (a) => atan2(sin(a), cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));
/** the ground exactly as it is drawn: two triangles per square */
const land = (x, z) => { const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, n = j * N + i, b = H[n + 1], c = H[n + N]; return f + g < 1 ? H[n] + (b - H[n]) * f + (c - H[n]) * g : H[n + N + 1] + (c - H[n + N + 1]) * (1 - f) + (b - H[n + N + 1]) * (1 - g); };
/** a soft hill between a and b with its top at m */
const hill = (a, m, b, x) => smooth(a, m, x) * (1 - smooth(m, b, x));

// ------------------------------------------------------------------ the body
/** One animal's skin. Its bones are not objects of the scene: every bone is a turn D and a place P in the animal's own space (x left, y up, z ahead), written straight into the table the graphics card reads. */
class Skin {
  /** spec.tree: { bone: [parent, pivot x, y, z] } where the way we move a bone differs from the file; spec.turn, spec.shift straighten a crooked model */
  constructor(src, material, spec) {
    const k = src.skeleton, n = (this.n = k.bones.length), v = new THREE.Vector3(), m = new THREE.Matrix4(); this.id = {}; k.bones.forEach((b, i) => { this.id[b.name] = i; });
    const g = spec.turn ?? 0, [gx, gy, gz] = spec.shift ?? [0, 0, 0], c = cos(g), s = sin(g); this.fix = g ? [0, sin(g / 2), 0, cos(g / 2)] : null; this.par = new Int16Array(n); this.P0 = new Float64Array(n * 3); this.A = new Float64Array(n * 3); this.off = new Float64Array(n * 3); this.D = new Float64Array(n * 4); this.P = new Float64Array(n * 3);
    k.bones.forEach((b, i) => { v.setFromMatrixPosition(m.copy(k.boneInverses[i]).invert()); const t = spec.tree?.[b.name], q = t?.length > 1 ? [t[1], t[2], t[3]] : [c * v.x + s * v.z + gx, v.y + gy, -s * v.x + c * v.z + gz]; this.par[i] = t ? this.id[t[0]] ?? -1 : this.id[b.parent?.name] ?? -1; this.P0.set(q, i * 3); this.A.set([q[0] - gx, q[1] - gy, q[2] - gz], i * 3); this.D[i * 4 + 3] = 1; });
    for (let i = 0; i < n; i++) { const p = this.par[i]; for (let a = 0; a < 3; a++) this.off[i * 3 + a] = this.P0[i * 3 + a] - (p < 0 ? 0 : this.P0[p * 3 + a]); }
    this.P.set(this.P0); this.sk = new THREE.Skeleton(k.bones, k.boneInverses); this.sk.update = () => {}; this.mesh = new THREE.SkinnedMesh(src.geometry, material); this.mesh.bind(this.sk, new THREE.Matrix4()); this.mesh.bindMode = 'detached'; this.moved = new Set();
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.0, 0), 2.3); this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** bones nobody moves go where their parent goes; the list is made once, in the order of the tree */
  seal(...driven) { const own = new Set(driven.flat(3).filter((i) => i !== undefined)), order = [], put = (i) => { if (own.has(i) || order.includes(i)) return; const p = this.par[i]; if (p >= 0) put(p); order.push(i); }; for (let i = 0; i < this.n; i++) put(i); this.loose = Int16Array.from(order); }
  /** hangs bone i on its parent */
  hang(i) { const p = this.par[i], P = this.P, D = this.D, o = this.off, a = i * 3, x = o[a], y = o[a + 1], z = o[a + 2]; if (p < 0) return; const b = p * 4, qx = D[b], qy = D[b + 1], qz = D[b + 2], qw = D[b + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x), c = p * 3; P[a] = P[c] + x + qw * tx + qy * tz - qz * ty; P[a + 1] = P[c + 1] + y + qw * ty + qz * tx - qx * tz; P[a + 2] = P[c + 2] + z + qw * tz + qx * ty - qy * tx; }
  /** bone i looks this way, whatever its parent does */
  face(i, x, y, z, w) { const D = this.D, a = i * 4; this.hang(i); D[a] = x; D[a + 1] = y; D[a + 2] = z; D[a + 3] = w; }
  /** bone i is turned by this much on top of its parent */
  bend(i, x, y, z, w) { const D = this.D, a = i * 4, b = this.par[i] * 4, X = D[b], Y = D[b + 1], Z = D[b + 2], W = D[b + 3]; this.hang(i); D[a] = W * x + X * w + Y * z - Z * y; D[a + 1] = W * y - X * z + Y * w + Z * x; D[a + 2] = W * z + X * y - Y * x + Z * w; D[a + 3] = W * w - X * x - Y * y - Z * z; }
  /** the same, as pitch (nose down), yaw (left) and roll (right side down) */
  tilt(i, p, y = 0, r = 0) { const a = sin(p / 2), b = cos(p / 2), c = sin(y / 2), d = cos(y / 2), e = sin(r / 2), f = cos(r / 2), x = d * a, u = c * b, z = -c * a, w = d * b; this.bend(i, x * f + u * e, u * f - x * e, z * f + w * e, w * f - z * e); }
  /** the first bone of the tree: moved from its resting place, then turned */
  stand(i, x, y, z, p, h, r) { const a = i * 3, b = i * 4, D = this.D, P = this.P, O = this.P0, a1 = sin(p / 2), b1 = cos(p / 2), c = sin(h / 2), d = cos(h / 2), e = sin(r / 2), f = cos(r / 2), X = d * a1, u = c * b1, Z = -c * a1, w = d * b1; P[a] = O[a] + x; P[a + 1] = O[a + 1] + y; P[a + 2] = O[a + 2] + z; D[b] = X * f + u * e; D[b + 1] = u * f - X * e; D[b + 2] = Z * f + w * e; D[b + 3] = w * f - Z * e; }
  /** where a point fixed to bone i is now, in the animal's space */
  point(i, x, y, z, out) { const D = this.D, b = i * 4, a = i * 3, qx = D[b], qy = D[b + 1], qz = D[b + 2], qw = D[b + 3]; x -= this.P0[a]; y -= this.P0[a + 1]; z -= this.P0[a + 2]; const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); out.x = this.P[a] + x + qw * tx + qy * tz - qz * ty; out.y = this.P[a + 1] + y + qw * ty + qz * tx - qx * tz; out.z = this.P[a + 2] + z + qw * tz + qx * ty - qy * tx; return out; }
  write() {
    const { D, P, A, fix, loose } = this, M = this.sk.boneMatrices; for (let k = 0; k < loose.length; k++) { const i = loose[k], p = this.par[i]; if (p < 0) continue; this.hang(i); D.copyWithin(i * 4, p * 4, p * 4 + 4); }
    for (let i = 0; i < this.n; i++) {
      let x = D[i * 4], y = D[i * 4 + 1], z = D[i * 4 + 2], w = D[i * 4 + 3]; const a = i * 3, m = i * 16, ax = A[a], ay = A[a + 1], az = A[a + 2], tx = 2 * (y * az - z * ay), ty = 2 * (z * ax - x * az), tz = 2 * (x * ay - y * ax);
      M[m + 12] = P[a] - ax - w * tx - y * tz + z * ty; M[m + 13] = P[a + 1] - ay - w * ty - z * tx + x * tz; M[m + 14] = P[a + 2] - az - w * tz - x * ty + y * tx; M[m + 15] = 1;
      if (fix) { const s = fix[1], c = fix[3], X = x * c - z * s, Y = y * c + w * s, Z = z * c + x * s, W = w * c - y * s; x = X; y = Y; z = Z; w = W; }
      const xx = 2 * x * x, yy = 2 * y * y, zz = 2 * z * z, xy = 2 * x * y, xz = 2 * x * z, yz = 2 * y * z, wx = 2 * w * x, wy = 2 * w * y, wz = 2 * w * z; M[m] = 1 - yy - zz; M[m + 1] = xy + wz; M[m + 2] = xz - wy; M[m + 4] = xy - wz; M[m + 5] = 1 - xx - zz; M[m + 6] = yz + wx; M[m + 8] = xz + wy; M[m + 9] = yz - wx; M[m + 10] = 1 - xx - yy;
    }
    if (this.sk.boneTexture) this.sk.boneTexture.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ the gait
// Legs: 0 left hind, 1 right hind, 2 left fore, 3 right fore. A gait is the moment of the stride at which each hoof is set down.
const WALK = [0, 0.5, 0.25, 0.75], TROT = [0, 0.5, 0.515, 0.015], GO = [0, 0, 0, 0];
/** canter opening into a gallop, k 0..1; lead: the fore leg that reaches furthest, 1 left, -1 right */
const canter = (k, lead) => { const a = lead > 0 ? 1 : 0; GO[a] = 0; GO[1 - a] = lerp(0.27, 0.15, k); GO[2 + a] = lerp(0.30, 0.41, k); GO[3 - a] = lerp(0.57, 0.545, k); return GO; };
/** a deer in flight: both hind legs together, a long leap, both fore legs together */
const leap = () => { GO[0] = 0; GO[1] = 0.05; GO[2] = 0.50; GO[3] = 0.57; return GO; };
const J = { y: 0, z: 0 }, S = new THREE.Vector3(), Q = new THREE.Vector3();

/** An animal that walks. It is told how fast and how sharply to go (`want`) and finds its own feet. o: see HORSE */
class Walker {
  constructor(skin, o) {
    Object.assign(this, { skin, o }); const P0 = skin.P0, id = (n) => { if (skin.id[n] === undefined) throw new Error('no bone ' + n); return skin.id[n]; }, B = o.bones; this.root = new THREE.Group(); this.root.add(skin.mesh); this.size = 1;
    this.x = this.z = this.y = this.yaw = this.v = this.om = this.t = this.lean = this.cyc = this.gait = this.go = this.f = this.sag = this.since = 0; this.want = { v: 0, om: 0 }; this.w = [1, 0, 0]; this.lead = 1; this.offs = [...WALK, 0]; this.shift = 0; this.air = 0; this.c = 0;
    this.mid = id(B.mid); this.front = B.front.map(id); this.back = B.back.map(id); this.croup = id(B.croup); this.neck = B.neck.map(id); this.head = id(B.head); this.tail = B.tail.map(id);
    this.legs = ['L', 'R', 'L', 'R'].map((s, i) => {
      const fore = i > 1, c = (fore ? B.fore : B.hind)(s).map(id), pt = (k) => [P0[c[k] * 3], P0[c[k] * 3 + 1], P0[c[k] * 3 + 2]], k = fore ? 1 : 0, n = c.length, tip = o.tip[k], a = pt(k), b = pt(k + 1), d = pt(k + 2), e = pt(k + 3), h = pt(n - 1), p = n - 1 > k + 4 ? pt(k + 4) : null;
      const L = { i, fore, j: k, sx: s === 'L' ? 1 : -1, blade: fore ? c[0] : -1, up: c[k], knee: c[k + 1], low: c[k + 2], fet: c[k + 3], pas: p ? c[k + 4] : -1, hoof: c[n - 1], all: c, wide: e[0] - a[0], out: h[0] - e[0] };
      L.s1 = [b[1] - a[1], b[2] - a[2]]; L.s2 = [d[1] - b[1], d[2] - b[2]]; L.s3 = [e[1] - d[1], e[2] - d[2]]; L.v1 = p ? [p[1] - e[1], p[2] - e[2]] : [h[1] - e[1], h[2] - e[2]]; L.v2 = p ? [h[1] - p[1], h[2] - p[2]] : [0, 0]; L.v3 = [-h[1], tip]; L.toe = [h[0], 0, h[2] + tip]; L.l1 = hypot(...L.s1); L.a1 = atan2(L.s1[1], L.s1[0]);
      // hock and stifle bend together like a pair of scissors; which bend gives which length is worked out once
      if (!fore) { const len = (q) => { scissors(L, q); return hypot(J.y, J.z); }; let q0 = 0; while (q0 > -1.2 && len(q0 - 0.01) > len(q0)) q0 -= 0.01; L.hi = len(q0) - 1e-4; L.lo = len(2.2); L.tab = Float32Array.from({ length: 129 }, (_, m) => { const l = lerp(L.lo, L.hi, 1 - (1 - m / 128) ** 2); let x = q0, y = 2.2; for (let r = 0; r < 40; r++) { const q = (x + y) / 2; if (len(q) > l) x = q; else y = q; } return (x + y) / 2; }); }
      return Object.assign(L, { on: 0, u: 0, ph: 0, ph0: 0, x: 0, y: 0, z: 0, yaw: 0, tilt: 0, lx: 0, ly: 0, lz: 0, lyaw: 0, am: 0, over: 0, heel: 0, r0: 0, t0: 0, k0: 0, dx: 0, dz: 0, u0: 0 });
    });
    skin.seal(this.mid, this.front, this.back, this.croup, this.neck, this.head, this.tail, this.legs.map((l) => l.all), this.extra?.() ?? []);
    const n = this.tail.length; this.tp = new Float64Array(n); this.tv = new Float64Array(n); this.yp = new Float64Array(n); this.yv = new Float64Array(n); this.look = this.lookUp = this.low = this.swish = this.alert = this.vy = this.by = 0; this.graze = 1.9; this.long = Float64Array.from([...this.neck, this.head].slice(1).flatMap((i) => [skin.off[i * 3], skin.off[i * 3 + 1], skin.off[i * 3 + 2]])); this.lift = 1;
  }
  /** puts it down somewhere, standing */
  place(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.v = this.om = this.go = this.want.v = this.want.om = 0; for (const L of this.legs) { this.spot(L, 0, 0); L.x = Q.x; L.z = Q.z; L.yaw = yaw; this.down(L); } }
  /** where this hoof belongs `T` seconds from now, `ahead` metres in front of its place under the body */
  spot(L, ahead, T) {
    const o = this.o, h = o.home[L.j], w = this.w, s = o.slim, m = this.yaw + this.om * T / 2, y = this.yaw + this.om * T, d = this.v * T, still = 1 - this.go, x = L.sx * h[0] * lerp(1, w[0] * s[0] + w[1] * s[1] + w[2] * s[2], this.go) * this.size + L.dx * still, z = h[1] * this.size + ahead + L.dz * still;
    Q.set(this.x + sin(m) * d + cos(y) * x + sin(y) * z, 0, this.z + cos(m) * d - sin(y) * x + cos(y) * z); return Q;
  }
  off(L, ph) { L.on = 1; L.u = 0; L.ph0 = ph; L.lx = L.x; L.ly = L.y; L.lz = L.z; L.lyaw = L.yaw; L.late = false; }
  down(L, reach) {
    if (reach && L.over > 0.004) { const q = this.skin.point(L.hoof, L.toe[0], L.toe[1], L.toe[2], Q), s = sin(this.root.rotation.y), c = cos(this.root.rotation.y); L.x = this.px + (q.x * c + q.z * s) * this.size; L.z = this.pz + (q.z * c - q.x * s) * this.size; }      // set down where the leg can really reach
    const s = sin(L.yaw) * 0.12, c = cos(L.yaw) * 0.12; L.on = 0; L.u = 0; L.over = 0; L.y = land(L.x, L.z); L.tilt = atan2(land(L.x - s, L.z - c) - land(L.x + s, L.z + c), 0.24);
  }
  mix(q) { return this.w[0] * q[0] + this.w[1] * q[1] + this.w[2] * q[2]; }
  update(dt) {
    const o = this.o, w = this.w, k = this.size, want = this.want, v0 = this.v; this.t += dt; this.since += dt;
    // ---- speed and direction, never faster than legs can manage
    this.v += clamp(want.v - v0, -o.slow * dt, o.quick * (this.hurry ?? 1) * dt); const v = this.v, most = min(o.agile, o.grip / max(v, 0.5)) * smooth(0, 0.45, v); this.om = damp(this.om, clamp(want.om, -most, most), v > 3 ? 4 : 6, dt); this.yaw += this.om * dt; this.x += sin(this.yaw) * v * dt; this.z += cos(this.yaw) * v * dt;
    // ---- which gait, how long a stride, how much of it on the ground
    const was = this.gait, [a, b] = o.speed; if (was === 0 && v > a) this.gait = 1; else if (was === 1) this.gait = v > b ? 2 : v < a * 0.8 ? 0 : 1; else if (was === 2 && v < b * 0.8) this.gait = 1;
    if (this.gait !== was) { this.shift = null; if (this.gait === 2) { this.since = 0; if (abs(this.om) > 0.05) this.lead = Math.sign(this.om); } } else if (this.gait === 2 && !o.leap && this.om * this.lead < -0.15 && this.since > 3) { this.lead = -this.lead; this.since = 0; this.shift = null; }   // a flying change
    let ws = 0; for (let i = 0; i < 3; i++) ws += w[i] = damp(w[i], this.gait === i ? 1 : 0, 5.5, dt); for (let i = 0; i < 3; i++) w[i] /= ws;
    const s = max(v / k, 0.02), l0 = o.step[0] + o.step[1] * s, l1 = 1.25 + 0.36 * s, l2 = max(1.6, s / (o.beat[0] + o.beat[1] * s)), len = w[0] * l0 + w[1] * l1 + w[2] * l2, f = (this.f = s / len);
    const beta = w[0] * clamp(1 - s / l0 * (0.52 - 0.07 * s), 0.58, 0.90) + w[1] * clamp(0.60 - 0.055 * s, 0.32, 0.55) + w[2] * clamp((o.reach + 0.012 * s) / l2, 0.13, 0.42);
    // ---- the clock of the stride. Changing gait slides the hooves against each other within a stride or so
    const walking = v > 0.10 || want.v > 0.10; if (walking && !this.walking) this.wake(beta); this.walking = walking; this.go = damp(this.go, walking ? 1 : 0, walking ? 8 : 5, dt); if (walking) this.cyc = frac(this.cyc + f * dt);
    const G = this.gait === 0 ? WALK : this.gait === 1 ? TROT : o.leap ? leap() : canter(smooth(5.5, 10.5, s), this.lead), O = this.offs;
    if (this.shift === null) { let best = 9; for (let q = 0; q < 24; q++) { let m = 0; for (let i = 0; i < 4; i++) m = max(m, abs(wrap(G[i] + q / 24 - O[i]))); if (m < best - 1e-6) { best = m; this.shift = q / 24; } } }
    const slide = 0.5 * f * dt; for (let i = 0; i < 5; i++) O[i] = frac(O[i] + clamp(wrap((i < 4 ? G[i] : 0) + this.shift - O[i]), -slide, slide));
    // ---- the hooves
    const reach = beta * len * k; this.beta = beta; this.air = 0; this.c = frac(this.cyc - O[4]);
    for (const L of this.legs) {
      const B = beta + (L.fore ? -0.012 : 0.012), ph = (L.ph = frac(this.cyc - O[L.i])); L.B = B;
      if (L.on === 0) { if (walking) { if ((ph >= B && ph < 1 - (1 - B) * 0.35) || (L.over > 0.02 && ph > B * 0.4) || (L.over > 0.045 && ph > B * 0.08)) this.off(L, min(ph, 0.92)); } else if (this.go < 0.3) this.fidget(L); }
      else if (L.on === 1) { if (!walking) { L.on = 2; } else if (ph < L.ph0 - 0.02) { if (L.over > 0.005 && ph < B * 0.35) { L.late = true; L.u = 1; } else { L.late = false; this.down(L, true); } } else L.u = max(L.u, (ph - L.ph0) / (1 - L.ph0)); }
      else { L.u += dt / 0.46; if (L.u >= 1) { L.u = 1; } }
      if (!L.on || (L.late && L.on === 1)) continue; this.air++;
      const u = L.u, T = L.on === 1 ? (1 - ph) / max(f, 0.35) : 0; this.spot(L, L.on === 1 ? reach * 0.5 + this.mix(o.bias[L.j]) * k : 0, T); const gx = Q.x, gz = Q.z, m = 0.5 * (u - sin(TAU * u) / TAU) + 0.5 * u * u * (3 - 2 * u), to = this.yaw + this.om * T;
      L.x = lerp(L.lx, gx, m); L.z = lerp(L.lz, gz, m); L.yaw = L.lyaw + turnOf(to - L.lyaw) * m; L.y = max(lerp(L.ly, land(gx, gz), m) + (L.on === 1 ? this.mix(o.lift[L.j]) * this.lift : 0.05) * k * pow(sin(PI * pow(u, L.fore ? 0.75 : 0.68)), 1.25), land(L.x, L.z)); L.tilt *= exp(-10 * dt);
      if (L.on === 2 && L.u >= 1) this.down(L);
    }
    this.pose(dt, beta);
  }
  /** from standing into the first step: the hoof that is furthest behind goes first */
  wake(beta) { let far = -9, who = 0; const s = sin(this.yaw), c = cos(this.yaw); for (const L of this.legs) { if (L.on) continue; const d = this.o.home[L.j][1] - ((L.x - this.x) * s + (L.z - this.z) * c) / this.size; if (d > far) { far = d; who = L.i; } } this.shift = 0; for (let i = 0; i < 4; i++) this.offs[i] = WALK[i]; this.offs[4] = 0; this.cyc = frac(WALK[who] + beta - 0.01); }
  /** standing: a hoof that is not where it belongs is put right, one at a time */
  fidget(L) { for (const o of this.legs) if (o.on) return; this.spot(L, 0, 0); if (hypot(Q.x - L.x, Q.z - L.z) > 0.09 * this.size || abs(turnOf(L.yaw - this.yaw)) > 0.35) { this.off(L, 0); L.on = 2; } }
  pose(dt, beta) {
    const o = this.o, sk = this.skin, k = this.size, w = this.w, go = this.go, c = this.c * TAU, bh = beta * PI, s = sin(this.yaw), e = cos(this.yaw), v = this.v / k, kr = smooth(5.5, 10.5, v), w0 = w[0] * go, w1 = w[1] * go, w2 = w[2] * go;
    // ---- the trunk rides on the legs
    const gf = (land(this.x + s * 0.40 * k, this.z + e * 0.40 * k) + land(this.x + s * 0.72 * k, this.z + e * 0.72 * k)) / 2, gr = (land(this.x - s * 0.42 * k, this.z - e * 0.42 * k) + land(this.x - s * 0.74 * k, this.z - e * 0.74 * k)) / 2; this.y = (gf + gr) / 2;
    const A = lerp(o.rock[0], o.rock[1], kr), cr = lerp(0.25, 0.19, kr) * TAU, cf = lerp(0.58, 0.575, kr) * TAU, yr = w0 * 0.018 * cos(2 * c - 2 * bh) - w1 * 0.036 * cos(2 * c - 2 * bh) - w2 * A * cos(c - cr), yf = -w0 * 0.014 * cos(2 * c - 2 * bh) - w1 * 0.034 * cos(2 * c - 2 * bh) - w2 * A * cos(c - cf);
    this.lean = damp(this.lean, clamp(atan2(this.v * this.om, 9.81) * 0.85, -0.24, 0.24), 5, dt); const lean = this.lean, bow = clamp(this.om * 0.2, -0.17, 0.17), slope = atan2(gr - gf, 1.14 * k), bank = 0.6 * atan2(land(this.x + e * 0.3, this.z - s * 0.3) - land(this.x - e * 0.3, this.z + s * 0.3), 0.6);
    let sag = 0; for (const L of this.legs) if (!L.on && L.ph > 0.04 && L.ph < L.B * 0.7) sag = max(sag, L.over); this.sag = damp(this.sag, sag, 14, dt);
    const y = (yr + yf) / 2 - (o.hop ?? 0) * w2 * cos(2 * c - 0.24 * TAU) - this.mix(o.drop) * go - this.sag - 0.06 * this.low, pitch = (yr - yf) / 1.12 + slope * 0.92 + 0.055 * this.low, tuck = w2 * lerp(o.flex[0], o.flex[1], kr) * (cos(c - 0.98 * TAU) + 0.25), hip = w0 + 0.5 * w1;
    this.vy = damp(this.vy, (y - this.by) / max(dt, 1e-3), 30, dt); this.by = y; const slack = 0.07 * (this.legs[1].heel - this.legs[0].heel);
    sk.stand(this.mid, sin(lean) * 1.06 + 0.012 * w0 * cos(c - bh), y, 0, pitch, 0, bank - lean);
    const nb = this.back.length; for (let i = 0; i < nb; i++) { const q = i === nb - 1 ? 0.62 : 0.38 / (nb - 1); sk.tilt(this.back[i], -tuck * q, (-bow * 0.5 - 0.055 * hip * cos(c)) / nb, (0.045 * hip * cos(c - bh) + slack) / nb); } sk.tilt(this.croup, 0);
    const nf = this.front.length; for (let i = 0; i < nf; i++) sk.tilt(this.front[i], (tuck * 0.22 + (o.bow ?? 0) * this.low) / nf, (bow * 0.5 - 0.03 * hip * cos(c - PI / 2)) / nf, 0.02 * hip * cos(c - PI / 2 - bh) / nf);
    for (const L of this.legs) this.limb(L, s, e, slope);
    this.carry(dt, pitch, bow, c, bh, w0, w1, w2);
    sk.write(); this.px = this.x; this.pz = this.z; this.root.position.set(this.x, this.y, this.z); this.root.rotation.y = this.yaw; this.root.scale.setScalar(k);
  }
  /** one leg, from the hoof on the ground up to the body */
  limb(L, s, e) {
    const o = this.o, sk = this.skin, k = this.size, j = L.j, dx = (L.x - this.x) / k, dz = (L.z - this.z) / k, tx = dx * e - dz * s, tz = dx * s + dz * e, ty = (L.y - this.y) / k, yaw = turnOf(L.yaw - this.yaw), sy = sin(yaw), cy = cos(yaw), u = L.u, small = L.on === 2 ? 0.5 : 1, K = this.mix(o.bend) * small * (0.55 + 0.45 * this.lift);
    if (L.fore) sk.tilt(L.blade, -clamp((tz - o.home[1][1]) / 0.55, -1.2, 1.2) * o.blade); sk.hang(L.up); const sp = L.up * 3, sx = sk.P[sp], sY = sk.P[sp + 1], sz = sk.P[sp + 2];
    let rho, th, mixed = 0, kap = 0, fk = 0; const off = this.mix(o.off[j]) * small;
    if (!L.on) { const q = L.ph / L.B, b = smooth(0.74, 1, q) * this.go, load = lerp(0.35, smooth(0, 0.34, q) * (1 - 0.25 * hill(0.3, 0.5, 0.7, q) * this.w[0]), this.go) * (1 - L.heel); L.r0 = rho = off * b * b + 0.62 * L.heel; L.t0 = th = -lerp(0.10, this.mix(o.sink), this.go) * load * (1 - b) + rho * 0.75; L.k0 = kap = K * 0.12 * b * b; }
    else { const a = 1 - smooth(0, 0.34, u), z = smooth(0.62, 0.90, u) * (1 - smooth(0.92, 1, u)); mixed = smooth(0, 0.26, u) * (1 - smooth(0.62, 0.95, u)); rho = L.r0 * a - 0.16 * z; th = L.t0 * a - 0.14 * z; kap = L.k0 * (1 - smooth(0, 0.16, u)) + K * pow(sin(PI * clamp(u / 0.90)), 1.4); fk = this.mix(o.flick[j]) * small; }
    let am = L.am, over = 0, more = 0, psi = 0, aU = 0, aK = 0, aM = 0, t1 = 0, t2 = 0, t3 = 0;
    for (let n = 0; n < 3; n++) {
      // the hoof, the pastern: where is the fetlock?
      t1 = lerp(th, am + fk, mixed) + more * 0.8; t3 = lerp(rho, t1 + 0.16, mixed) + more; t2 = lerp(t1, t3, 0.45); const tt = t3 + L.tilt, c1 = cos(t1), s1 = sin(t1), c2 = cos(t2), s2 = sin(t2), c3 = cos(tt), s3 = sin(tt), vy = c1 * L.v1[0] - s1 * L.v1[1] + c2 * L.v2[0] - s2 * L.v2[1] + c3 * L.v3[0] - s3 * L.v3[1], vz = s1 * L.v1[0] + c1 * L.v1[1] + s2 * L.v2[0] + c2 * L.v2[1] + s3 * L.v3[0] + c3 * L.v3[1];
      const X = tx - (L.out * cy + vz * sy) - sx, Y = ty - vy - sY, Z = tz - (-L.out * sy + vz * cy) - sz, yy = -sqrt(max(X * X + Y * Y - L.wide * L.wide, 1e-4)); psi = atan2(Y, X) - atan2(yy, L.wide); let d = hypot(yy, Z); const at = atan2(Z, yy), soft = 0.012;
      if (L.fore) {
        const ck = cos(kap), q = sin(kap), ey = L.s2[0] + ck * L.s3[0] - q * L.s3[1], ez = L.s2[1] + q * L.s3[0] + ck * L.s3[1], l2 = hypot(ey, ez), far = L.l1 + l2; over = d - far; if (d > far - soft) d = far - soft * exp(-(d - far + soft) / soft); d = max(d, abs(L.l1 - l2) + 0.02);
        aU = at + Math.acos(clamp((L.l1 * L.l1 + d * d - l2 * l2) / (2 * L.l1 * d), -1, 1)) - L.a1; const cu = cos(aU), su = sin(aU), by = cu * L.s1[0] - su * L.s1[1], bz = su * L.s1[0] + cu * L.s1[1]; aK = atan2(Z - bz, yy - by) - atan2(ez, ey); aM = aK + kap;
      } else {
        over = d - L.hi; if (d > L.hi - soft) d = L.hi - soft * exp(-(d - L.hi + soft) / soft); d = clamp(d, L.lo, L.hi); const p = min((1 - sqrt(1 - (d - L.lo) / (L.hi - L.lo))) * 128, 127.999), i = p | 0, q = lerp(L.tab[i], L.tab[i + 1], p - i); scissors(L, q); aU = at - atan2(J.z, J.y); aK = aU + q; aM = aU;
      }
      am = turnOf(aM); if (!L.on && over > 0 && L.ph > L.B * 0.5 && this.go > 0.5) more += min(over * 5, 0.5); else if (n > 0 && !mixed) break;
    }
    L.am = am; L.over = over; const cz = cos(psi / 2), zs = sin(psi / 2), put = this.put; put(sk, L.up, aU, cz, zs); put(sk, L.knee, aK, cz, zs); put(sk, L.low, aM, cz, zs);
    const yh = sin(yaw / 2), yc = cos(yaw / 2); this.set(sk, L.fet, t1, yc, yh); if (L.pas >= 0) this.set(sk, L.pas, t2, yc, yh); this.set(sk, L.hoof, t3 + L.tilt, yc, yh);
  }
  put(sk, i, a, cz, zs) { const x = sin(a / 2), w = cos(a / 2); sk.face(i, cz * x, zs * x, zs * w, cz * w); }          // in the plane of the leg
  set(sk, i, a, yc, yh) { const x = sin(a / 2), w = cos(a / 2); sk.face(i, yc * x, yh * w, -yh * x, yc * w); }         // in the plane of the hoof
  /** neck, head and tail: what is carried and what follows */
  carry(dt, pitch, bow, c, bh, w0, w1, w2) {
    const o = this.o, sk = this.skin, n = this.neck.length, low = smooth(0, 1, this.low), go = this.go, E = o.arch, up = o.alert * this.alert;
    let N = lerp(this.mix(o.pitch) * go + o.rest * (1 - go), 0, this.alert * (1 - 0.6 * go)) - up, F = this.mix(o.face) * go; N += -0.075 * w0 * cos(2 * c - 2 * bh) + 0.012 * w1 * cos(2 * c - 2 * bh) + 0.085 * w2 * cos(c - 0.62 * TAU) - 0.7 * pitch - this.lookUp * 0.3; F += 0.03 * w0 * cos(2 * c - 2 * bh + 0.6) + 0.05 * w2 * cos(c - 0.70 * TAU) - 0.75 * pitch - this.lookUp * 0.4;
    N = lerp(N, this.graze, low); F = lerp(F, o.eat, low); if (low > 0 || this.longer) { this.longer = low > 0; const q = 1 + 0.13 * low; for (let i = 0; i < n; i++) { const j = (i + 1 < n ? this.neck[i + 1] : this.head) * 3; for (let e = 0; e < 3; e++) sk.off[j + e] = this.long[i * 3 + e] * q; } } const Y = this.look + bow * 1.3; let a = 0, y = 0;
    for (let i = 0; i < n; i++) { const p = N * lerp(E[i], o.eatArch[i], low), q = Y * (i + 1) / (n + 1); sk.tilt(this.neck[i], p - a, q - y, 0); a = p; y = q; } sk.tilt(this.head, F - a, Y - y, 0);
    // grazing: the lips look for the ground
    if (low > 0.5) { const m = sk.point(this.head, o.lips[0], o.lips[1], o.lips[2], Q), X = this.x + (m.x * cos(this.yaw) + m.z * sin(this.yaw)) * this.size, Z = this.z + (m.z * cos(this.yaw) - m.x * sin(this.yaw)) * this.size; this.graze = clamp(this.graze + clamp((this.y + m.y * this.size - land(X, Z) - 0.05) * 3, -0.6, 0.6) * dt, 1.4, 2.08); }
    // ---- the tail: every piece runs after the one before it
    const t = this.tail, m = t.length, P = this.tp, V = this.tv, YP = this.yp, YV = this.yv, h = min(dt, 0.034), fast = w2 * smooth(4, 12, this.v) + 0.25 * w1, rel = lerp(o.hang, o.hang * 0.15, fast), g = this.root ? 1 : 0; let b0 = 0, y0 = this.swish;
    for (let i = 0; i < m; i++) { const r = i / (m - 1), want = o.droop[i] * rel + o.stream[i] * fast + b0, wy = y0 - (i ? 0 : bow * 0.8), om = lerp(15, 9, r), z = 2 * lerp(0.55, 0.35, r) * om; V[i] += ((want - P[i]) * om * om - z * V[i] - this.vy * o.bounce * (1 - r) * 60 * h * g) * h; P[i] += V[i] * h; YV[i] += ((wy - YP[i]) * om * om - z * YV[i]) * h; YP[i] += YV[i] * h; b0 = (P[i] - o.droop[i] * rel - o.stream[i] * fast) * 0.95; y0 = YP[i] * 1.0; const pr = i ? P[i] - P[i - 1] : P[i], py = i ? YP[i] - YP[i - 1] : YP[i]; sk.tilt(t[i], pr, py, 0); }
  }
}
/** the end of a hind leg whose hock and stifle are bent by q */
function scissors(L, q) { const c = cos(q), s = sin(q); J.y = L.s1[0] + L.s2[0] * c - L.s2[1] * s + L.s3[0]; J.z = L.s1[1] + L.s2[0] * s + L.s2[1] * c + L.s3[1]; }

/** Lengths in metres of the model, angles in radians. Three numbers in a row are for walk, trot and canter; two rows are for hind and fore legs. */
const HORSE = {
  bones: { mid: 'spine_04', front: ['spine_05', 'chest'], back: ['spine_03', 'spine2', 'root'], croup: 'hips', neck: ['neck_01', 'neck_02', 'neck1', 'neck_04', 'neck2', 'neck_06'], head: 'head', tail: ['tail_01', 'tail1', 'tail_03', 'tail2', 'tail3', 'tail_06', 'tail4', 'tail_08', 'tail_09'], hind: (s) => [`rearUpr${s}`, `rearLwr${s}`, `rearHorselink${s}`, `rearLeg${s}_04`, `rearLeg${s}_05`, `rearFoot${s}`], fore: (s) => [`clavicle${s}`, `frontUpr${s}`, `frontLwr${s}`, `frontLeg${s}_04`, `frontHorselink${s}`, `frontLeg${s}_06`, `frontFoot${s}`] },
  tree: { spine_04: ['none'], spine_03: ['spine_04', 0, 1.30, -0.06], spine2: ['spine_03', 0, 1.31, -0.22], root: ['spine2', 0, 1.32, -0.40], hips: ['root'], tail_01: ['hips'], clavicleL: ['chest', 0.09, 1.40, 0.34], clavicleR: ['chest', -0.09, 1.40, 0.34] },
  tip: [0.092, 0.092], home: [[0.185, -0.53], [0.175, 0.62]], slim: [0.78, 0.70, 0.66], bias: [[0, -0.05, 0.03], [-0.10, -0.13, -0.12]], speed: [2.0, 4.9], quick: 3.6, slow: 2.8, agile: 1.1, grip: 5.6, step: [0.75, 0.6], beat: [1.55, 0.045], reach: 1.0,
  lift: [[0.085, 0.15, 0.22], [0.10, 0.20, 0.30]], bend: [1.05, 1.55, 1.95], flick: [[0.7, 0.8, 0.9], [0.55, 0.75, 1.0]], off: [[0.85, 0.95, 1.1], [0.85, 0.95, 1.1]], sink: [0.30, 0.46, 0.60], blade: 0.23, drop: [0.03, 0.045, 0.08], rock: [0.055, 0.045], flex: [0.07, 0.15],
  pitch: [0.36, 0.20, 0.62], face: [0.04, -0.02, -0.34], rest: 0.16, alert: 0.05, arch: [0.35, 0.6, 0.8, 0.92, 1, 1], eatArch: [0.66, 0.90, 0.93, 0.80, 0.46, 0.22], eat: 0.42, bow: 0.40, lips: [0, 1.52, 1.14],
  hang: 0.6, droop: [-0.9, -1.15, -1.2, -0.9, -0.5, -0.2, 0, 0, 0], stream: [-0.1, -0.1, 0, 0.15, 0.35, 0.5, 0.6, 0.65, 0.7], bounce: 1.4,
};

const STAG = {
  bones: { mid: 'spine_02', front: ['spine_03', 'chest'], back: ['spine_07'], croup: 'hips', neck: ['neck_01', 'neck_02', 'neck1', 'neck2'], head: 'head', tail: ['tail1', 'tail3', 'tail4', 'tail_04'], hind: (s) => [`rearUpr${s}`, `rearLwr${s}`, `rearHorselink${s}`, `rearFoot${s}`, `rearToe${s}`], fore: (s) => [`clavicle${s}`, `frontUpr${s}`, `frontLwr${s}`, `frontHorselink${s}`, `frontFoot${s}`, `frontToe${s}`] },
  turn: 0.099, shift: [-0.098, 0, 0], tree: { spine_02: ['none'], root: ['spine_02'], spine_07: ['spine_02', 0, 1.18, -0.46], clavicleL: ['chest', 0.1, 1.24, 0.12], clavicleR: ['chest', -0.1, 1.24, 0.12] },
  leap: true, hop: 0.06, tip: [0.066, 0.068], home: [[0.13, -0.66], [0.12, 0.33]], slim: [0.8, 0.7, 0.8], bias: [[0, 0, 0.08], [-0.03, -0.03, -0.04]], speed: [1.9, 4.6], quick: 7.0, slow: 3.2, agile: 1.6, grip: 6.5, step: [0.7, 0.6], beat: [1.50, 0.035], reach: 0.82,
  lift: [[0.09, 0.16, 0.34], [0.11, 0.22, 0.40]], bend: [1.05, 1.5, 1.9], flick: [[0.6, 0.7, 0.8], [0.5, 0.7, 0.9]], off: [[0.8, 0.9, 1.0], [0.8, 0.9, 1.0]], sink: [0.25, 0.35, 0.45], blade: 0.22, drop: [0.02, 0.03, 0.03], rock: [0.075, 0.095], flex: [0.10, 0.17],
  pitch: [0.28, 0.12, 0.30], face: [0.04, 0, -0.05], rest: 0.0, alert: 0.10, arch: [0.4, 0.7, 0.9, 1], eatArch: [0.4, 0.7, 0.9, 1], eat: 0.6, lips: [0, 1.42, 0.98], hang: 0, droop: [0, 0, 0, 0], stream: [0.5, 0.5, 0.5, 0.5], bounce: 1,
};

// ------------------------------------------------------------------ what they do
/** Room to move: for every two metres of a meadow, how far it is to the next thing an animal keeps clear of: water, road, fence, tree, sunflowers, a steep bank */
class Meadow {
  constructor(x0, z0, x1, z1, solids, road = 4.0, stones) {
    const C = 2, n = (this.n = Math.ceil((x1 - x0) / C) + 1), m = (this.m = Math.ceil((z1 - z0) / C) + 1), D = (this.D = new Float32Array(n * m)); Object.assign(this, { x0, z0, C });
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = x0 + i * C, z = z0 + j * C, c = crop(x, z), edge = !i || !j || i === n - 1 || j === m - 1; D[j * n + i] = edge || (road && c.sun > 0.12) || c.sl > 0.42 || c.h < 0.8 ? 0 : road ? max(0, min(60, c.d - road)) : 60; }
    const near = (k, q, d) => { if (D[q] + d < D[k]) D[k] = D[q] + d; };
    for (let j = 1; j < m; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; near(k, k - 1, C); near(k, k - n, C); near(k, k - n - 1, C * 1.41); near(k, k - n + 1, C * 1.41); }
    for (let j = m - 2; j >= 0; j--) for (let i = n - 2; i > 0; i--) { const k = j * n + i; near(k, k + 1, C); near(k, k + n, C); near(k, k + n + 1, C * 1.41); near(k, k + n - 1, C * 1.41); }
    const hard = solids ? [...new Set([...solids.m.values()].flat())] : [];
    for (const o of stones ?? []) { const g = o.m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); for (let i = 0; i < o.n; i++) { const A = o.all, k = i * 16, q = hypot(hypot(A[k], A[k + 1]), A[k + 2]) * g.boundingSphere.radius; if (q > 0.4) hard.push([A[k + 12], A[k + 14], q * 0.8]); } }
    for (const o of hard) { const [x, z, q] = o; if (x < x0 - 9 || x > x1 + 9 || z < z0 - 9 || z > z1 + 9) continue; const R = q + 9; for (let j = max(0, floor((z - R - z0) / C)); j <= min(m - 1, (z + R - z0) / C); j++) for (let i = max(0, floor((x - R - x0) / C)); i <= min(n - 1, (x + R - x0) / C); i++) { const k = j * n + i; D[k] = min(D[k], max(0, hypot(x0 + i * C - x, z0 + j * C - z) - q - 0.7)); } }
  }
  room(x, z) { const u = (x - this.x0) / this.C, v = (z - this.z0) / this.C, n = this.n; if (u < 0 || v < 0 || u >= n - 1 || v >= this.m - 1) return 0; const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i, D = this.D; return (D[k] * (1 - f) + D[k + 1] * f) * (1 - g) + (D[k + n] * (1 - f) + D[k + n + 1] * f) * g; }
}
const R = rng(2024), rnd = (a, b) => a + (b - a) * R();
/** looks in nine directions and takes the best one: towards the wish (wx, wz), away from what is in the way */
function steer(h, M, wx, wz, herd, r) {
  const v = h.v, wide = lerp(0.42, 0.20, smooth(2, 9, v)), far = 2.6 + v * 1.45; let best = 1e9, turn = 0, open = 0;
  for (let k = -4; k <= 4; k++) {
    const a = h.yaw + k * wide, dx = sin(a), dz = cos(a); let c = 1.2 * (1 - dx * wx - dz * wz) + 0.012 * k * k + 0.05 * abs(k * wide - h.want.om * 0.4), near = 9;
    for (let q = 1; q <= 4; q++) { const d = far * q / 4, m = M.room(h.x + dx * d, h.z + dz * d); near = min(near, m); c += (m < 1.4 ? (1.4 - m) * 3.2 : 0) * (1.25 - q / 4.4) + (m < 4 ? (4 - m) * 0.05 : 0); }
    for (const o of herd) { if (o === h) continue; const ox = o.x - h.x, oz = o.z - h.z; if (ox * ox + oz * oz > 500) continue; const ax = sin(o.yaw) * o.v - dx * v, az = cos(o.yaw) * o.v - dz * v; for (let T = 0.35; T < 1.7; T += 0.5) { const e = hypot(ox + ax * T, oz + az * T); if (e < 4.2) c += (4.2 - e) * 0.42; } const n = hypot(ox - dx * 1.6, oz - dz * 1.6); if (n < 3.0) c += (3.0 - n) * 0.9; }
    if (r) for (let q = 0.5; q < 1.8; q += 0.55) { const X = r.x + r.vx * q - h.x - dx * v * q, Z = r.z + r.vz * q - h.z - dz * v * q, e = hypot(X, Z); if (e < 6.5) c += (6.5 - e) * 0.55; }
    if (c < best) { best = c; turn = k * wide; open = near; }
  }
  h.want.om = turn * (v > 3 ? 1.9 : 1.5); h.open = open;
}
/** when a rider comes: [seconds they hesitate, metres to his side, metres ahead of him] */
const PLACE = [[0.0, 7.0, 4.5], [0.35, 10.5, 9.0], [0.55, 8.2, 13.5], [0.8, 13.5, 1.0], [1.05, 12.0, 16.5]];

export class Beasts {
  constructor(scene, M, stones) {
    this.stones = stones;          // flora.stones, if given: the herd goes round the big ones
    for (const n of ['horse', 'stag', 'swan']) dress(M[n], { photo: true }); const skinned = (o) => { let q; o.traverse((m) => { if (m.isSkinnedMesh) q = m; }); return q; }, horse = skinned(M.horse), stag = skinned(M.stag);
    const coats = [[1, 1, 1], [0.50, 0.42, 0.38], [1.25, 1.12, 0.98], [0.74, 0.58, 0.48], [0.30, 0.28, 0.29]], wear = (src, coat) => { const m = src.material.clone(); if (coat) m.color.setRGB(...coat); m.onBeforeCompile = src.material.onBeforeCompile; m.customProgramCacheKey = src.material.customProgramCacheKey; return m; };
    this.herd = coats.map((coat, i) => { const h = new Walker(new Skin(horse, wear(horse, coat), HORSE), HORSE), [s, side, turn] = [[1213, 8.5, 0.5], [1219, 14, -0.9], [1226, 9.5, 1.4], [1210, 17, 2.6], [1231, 16, -0.3]][i]; h.size = [1.02, 1.07, 0.98, 1.04, 1.08][i]; scene.add(h.root); at(s, side, Q); Object.assign(h, { i, mode: 'rest', mood: 'graze', wait: 0, due: rnd(3, 11), think: i * 0.03, hx: Q.x, hz: Q.z, hyaw: Q.heading + PI + turn, tx: Q.x, tz: Q.z, acc: 0, open: 9, low: 1, gaze: 0, swat: rnd(1, 5) }); h.place(Q.x, Q.z, h.hyaw); h.update(1 / 60); return h; });
    const g = (this.stag = new Walker(new Skin(stag, wear(stag), STAG), STAG)); scene.add(g.root); at(1002, 0.7, Q); Object.assign(g, { mood: 'look', wait: 0, hx: Q.x, hz: Q.z, hyaw: Q.heading + PI + 1.15, think: 0, acc: 0, open: 9, gaze: 0, tx: 0, tz: 0 }); g.place(Q.x, Q.z, g.hyaw); g.update(1 / 60);
    const S0 = rng(12); this.swans = [[14, -252], [19.5, -249], [27, -256], [36, -262], [-6, -268]].map(([x, z]) => { const o = M.swan.clone(true); o.scale.setScalar(1.15 + S0() * 0.12); o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.layers.enable(1); } }); scene.add(o); return { o, x, z, r: 2.6 + S0() * 2.2, w: (0.045 + S0() * 0.03) * (S0() < 0.5 ? 1 : -1), k: S0() * 6.28, yaw: null }; });
    this.r = { x: 0, z: 0, vx: 0, vz: 0, v: 0, ux: 0, uz: 1, still: 0, set: false }; this.tick = 0; this.alarm = 0; this.t = 0;
  }
  /** where the rider is and how he moves, whatever he does */
  watch(dt, rider) {
    const r = this.r, p = rider.root.position, dx = p.x - r.x, dz = p.z - r.z; r.x = p.x; r.z = p.z; if (!r.set || dt > 0.2 || hypot(dx, dz) > 2.5) { r.set = true; r.vx = r.vz = r.v = 0; return r; } if (dt < 1e-3) return r;
    r.vx = damp(r.vx, dx / dt, 8, dt); r.vz = damp(r.vz, dz / dt, 8, dt); r.v = hypot(r.vx, r.vz); if (r.v > 0.6) { r.ux = r.vx / r.v; r.uz = r.vz / r.v; } r.still = r.v < 0.8 ? r.still + dt : 0; return r;
  }
  update(dt, t, rider) {
    const r = this.watch(dt, rider), solids = rider.way?.name === 'valley' ? rider.way.solids : null; this.tick++; this.t += dt;
    if (!this.meadow || (solids && !this.known)) { this.known = !!solids; this.meadow = new Meadow(-346, -300, -186, -96, solids, 4.0, this.stones); this.glade = new Meadow(-300, -548, -96, -376, solids, 0); }
    for (const h of this.herd) this.horse(h, dt, r); this.deer(this.stag, dt, r);
    // ---- swans: a slow round on the water, a push of the feet now and then
    for (const s of this.swans) { const k = s.k + s.w * t + 0.10 * sin(t * 0.21 + s.k * 3), x = s.x + cos(k) * s.r, z = s.z + sin(k) * s.r * 0.7, d = Math.sign(s.w), a = atan2(-sin(k) * d, cos(k) * d * 0.7); s.o.position.set(x, -0.40 + 0.010 * sin(t * 0.8 + s.k * 3), z); s.o.rotation.set(0.008 * sin(t * 0.7 + s.k), a + 0.05 * sin(t * 0.33 + s.k * 5), 0.010 * sin(t * 0.55 + s.k * 2), 'YXZ'); }
  }
  /** far away the body is moved less often; returns the seconds to catch up with, or 0 */
  due(h, dt, D, i) { h.root.visible = D < 240; h.acc += dt; if (!h.root.visible) { h.acc = 0; return 0; } const every = D > 150 ? 4 : D > 95 ? 2 : 1; if ((this.tick + i) % every) return 0; const a = min(h.acc, 0.1); h.acc = 0; return a; }
  horse(h, dt, r) {
    const rx = r.x - h.x, rz = r.z - h.z, D = hypot(rx, rz), M = this.meadow, want = h.want, closing = r.v > 0.3 ? (-rx * r.vx - rz * r.vz) / max(D, 0.1) : 0; h.wait -= dt; h.due -= dt; h.think -= dt; let low = 0, alert = 0, look = 0, wx = 0, wz = 0, go = false;
    // ---- what is on its mind
    if (h.mood === 'graze' && ((D < 50 - h.i * 2.5 && r.v > 0.8) || D < 13)) { h.mood = 'notice'; h.wait = PLACE[h.i][0] * 0.9 + rnd(0, 0.35); }
    else if (h.mood === 'notice' && h.wait < 0) { h.mood = 'look'; h.wait = rnd(5, 9); }
    if (h.mood === 'look' && !this.since && r.v > 2.6 && D < (this.fear?.() ? 46 : 27) && (closing > 0.8 || r.v > 5)) { this.since = 0.001; this.bolt = !!this.fear?.(); for (const o of this.herd) if (hypot(o.x - r.x, o.z - r.z) < 70) { o.mood = 'off'; o.wait = PLACE[o.i][0] * 0.55; } const px = -r.uz, pz = r.ux; let q = 0; for (const o of this.herd) q += (o.x - r.x) * px + (o.z - r.z) * pz; this.side = q < 0 ? -1 : 1; }
    if (h.mood === 'off' && h.wait < 0) { h.mood = 'run'; h.wait = 24; }
    if ((h.mood === 'run' && (h.wait < 0 || (r.v < 2.0 && r.still > 0.4) || D > 62 || h.stuck > 0.7)) ) { h.mood = 'ease'; h.wait = 9; h.stuck = 0; this.rest(h); }
    // he comes too close: they give way, calmly when he is calm
    if (D < 10 && h.mood !== 'run' && h.mood !== 'off' && (r.v > 0.4 || D < 5)) { h.mood = 'yield'; h.wait = 1.6; } else if (h.mood === 'yield' && h.wait < 0 && D > 11) { h.mood = 'look'; h.wait = rnd(3, 6); h.tx = h.x; h.tz = h.z; }
    if (h.mood === 'look' && h.wait < 0 && (D > 30 || r.still > 3 || r.v < 1.5)) { h.mood = 'graze'; h.due = rnd(4, 10); }
    if (h.mood === 'ease' && (h.wait < -8 || hypot(h.tx - h.x, h.tz - h.z) < 2.5)) { h.mood = 'look'; h.wait = rnd(2, 6); }
    if (h.mood === 'graze' && D > 110 && hypot(h.hx - h.x, h.hz - h.z) > 26) { h.mood = 'home'; h.tx = h.hx; h.tz = h.hz; } else if (h.mood === 'home' && (hypot(h.tx - h.x, h.tz - h.z) < 3 || D < 60)) { h.mood = 'graze'; h.due = rnd(4, 10); }
    // ---- what it does
    if (h.mood === 'graze') { low = 1; if (h.due < 0) { h.step = !h.step; h.due = h.step ? rnd(1.8, 3.6) : rnd(6, 14); const a = h.yaw + rnd(-0.7, 0.7); h.tx = h.x + sin(a) * 9; h.tz = h.z + cos(a) * 9; if (!h.step && R() < 0.3) { h.peek = rnd(2.5, 5); h.gaze = rnd(-0.9, 0.9); } for (const L of h.legs) { L.dx = rnd(-0.02, 0.03) * L.sx; L.dz = L.fore ? (L.sx * (h.i % 2 ? 1 : -1) * 0.13 + rnd(-0.05, 0.05)) : rnd(-0.09, 0.09); } h.relax = h.step ? -1 : R() < 0.5 ? (R() < 0.5 ? 0 : 1) : -1; } if (h.peek > 0) { h.peek -= dt; low = 0; look = h.gaze; alert = 0.4; } if (h.step) { want.v = 0.55; wx = h.tx - h.x; wz = h.tz - h.z; go = true; } else want.v = 0; }
    else if (h.mood === 'notice') { low = 1; want.v = 0; h.step = false; h.peek = 0; }
    else if (h.mood === 'look') { alert = 1; want.v = 0; h.relax = -1; const a = turnOf(atan2(rx, rz) - h.yaw); look = clamp(a, -1.15, 1.15); if (abs(a) > 1.5 && D < 40) { want.v = 0.6; wx = rx; wz = rz; go = true; } }
    else if (h.mood === 'off') { alert = 1; want.v = 1.5; wx = r.ux; wz = r.uz; go = true; }
    else if (h.mood === 'run') {
      const side = PLACE[h.i][1], lead = PLACE[h.i][2], S = this.side, nx = -r.uz * S, nz = r.ux * S, along = -(rx * r.ux + rz * r.uz), e = lead - along, L = 8 + h.v * 1.9; wx = rx + r.ux * (lead + L) + nx * (side + 1.2 * sin(this.t * 0.4 + h.i * 2)); wz = rz + r.uz * (lead + L) + nz * (side + 1.2 * sin(this.t * 0.4 + h.i * 2)); if (along > lead - 6) { wx = wx * 0.5 + r.ux * L; wz = wz * 0.5 + r.uz * L; } want.v = clamp(this.bolt ? 12.5 - h.i * 0.4 : r.v + e * 0.45, 3.2, 13.5) * lerp(0.45, 1, smooth(0.5, 3.5, h.open)); go = true; h.stuck = h.open < 1.3 ? (h.stuck ?? 0) + dt : max(0, (h.stuck ?? 0) - dt); alert = 0.3;
    } else if (h.mood === 'yield') { const k = 1 / max(D, 0.1), c = r.v > 0.6 ? (rx * r.uz - rz * r.ux > 0 ? 1 : -1) * 0.9 : 0; wx = -rx * k - r.uz * c; wz = -rz * k + r.ux * c; want.v = clamp(1.3 + r.v * 0.75 + (8 - D) * 0.35, 1.3, 9); go = true; alert = 0.6; }
    else { const d = hypot(h.tx - h.x, h.tz - h.z); wx = h.tx - h.x; wz = h.tz - h.z; want.v = h.mood === 'home' ? (d > 45 ? 3.2 : 1.4) : clamp(min(h.v, d * 0.32 + 0.9) - 0.15, 1.2, 8); go = true; }
    // nobody rides through a horse, and no horse walks through another one, a tree or into the lake
    const rush = clamp(closing, 0, 12), shy = smooth(8.5 + rush * 0.8, 4.0 + rush * 0.3, D); h.hurry = rush > 2 && D < 14 ? 2.2 : 1; if (shy > 0 && r.v > 0.3 && h.mood !== 'notice' && h.mood !== 'graze') { const k = hypot(wx, wz) || 1, side = (rx * r.uz - rz * r.ux > 0 ? 1 : -1) * 0.8; wx = lerp(wx / k, -rx / D - r.uz * side, shy); wz = lerp(wz / k, -rz / D + r.ux * side, shy); want.v = max(want.v, min(12, (r.v + 1.2) * shy)); go = true; }
    let px = 0, pz = 0; for (const o of this.herd) { if (o === h) continue; const X = h.x - o.x, Z = h.z - o.z, d = hypot(X, Z) || 0.01; if (d < 2.7) { px += X / d * (2.7 - d) * 1.6; pz += Z / d * (2.7 - d) * 1.6; } if (d < 5.5 && h.v > 1 && (-X * sin(h.yaw) - Z * cos(h.yaw)) / d > 0.75) want.v = min(want.v, max(0.8, o.v - 0.4 + (d - 3.4) * 1.2)); }
    if (D < 3.0) { px -= rx / D * (3.0 - D) * 3; pz -= rz / D * (3.0 - D) * 3; } const m0 = M.room(h.x, h.z); if (m0 < 1.1) { px += (M.room(h.x + 1, h.z) - M.room(h.x - 1, h.z)) * (1.1 - m0) * 1.4; pz += (M.room(h.x, h.z + 1) - M.room(h.x, h.z - 1)) * (1.1 - m0) * 1.4; }
    if (px || pz) { const l = hypot(px, pz), q = min(1, 3 / l) * 1.6 * dt; h.x += px * q; h.z += pz * q; if (l > 0.5 && want.v < 0.8) { want.v = 0.8; go = true; wx = px; wz = pz; } }
    if (h.think < 0) { h.think = h.v > 3 ? 0.07 : 0.16; if (go) { const l = hypot(wx, wz) || 1; steer(h, M, wx / l, wz / l, this.herd, r); if (h.open < 1.2) want.v = min(want.v, max(1.0, h.v * 0.75)); } else want.om = 0; } else if (go && h.open < 1.2) want.v = min(want.v, max(1.0, h.v));
    if (h.i === 0 && this.since) { this.since += dt; if (this.since > 14 && !this.herd.some((o) => o.mood === 'run' || o.mood === 'off')) this.since = 0; }
    // ---- and how it looks doing it
    h.low = damp(h.low, low, low ? 1.5 : 3.2, dt); h.alert = damp(h.alert, alert, 4, dt); h.look = damp(h.look, look + (low ? 0.22 * sin(this.t * 0.31 + h.i * 1.7) : 0), 2.6, dt); h.swat -= dt; if (h.swat < 0) h.swat = rnd(2.5, 8); const w = 1.5 - h.swat; h.swish = h.v < 2 && w > 0 ? 0.5 * sin(w * 6.3) * sin(PI * clamp(w / 1.5)) : 0;
    for (let i = 0; i < 2; i++) h.legs[i].heel = damp(h.legs[i].heel, h.relax === i && !h.walking && h.v === 0 ? 1 : 0, 2.5, dt);
    if (D > 240 && h.root.visible && hypot(h.hx - r.x, h.hz - r.z) > 240) { h.place(h.hx, h.hz, h.hyaw); h.mood = 'graze'; h.step = false; h.tx = h.hx; h.tz = h.hz; this.since = 0; }
    const a = this.due(h, dt, D, h.i); if (a) h.update(a); h.mode = h.v > 2.4 ? 'go' : 'rest';
  }
  /** a quiet place to stop: roomy, ahead, away from the road and from the others */
  rest(h) { let best = -1e9; for (let i = 0; i < 26; i++) { const a = h.yaw + rnd(-1.5, 1.5), d = rnd(14, 40), x = h.x + sin(a) * d, z = h.z + cos(a) * d, m = this.meadow.room(x, z); let c = min(m, 7) - abs(a - h.yaw) * 1.3 - abs(d - 26) * 0.05 + min(roadDist(x, z), 22) * 0.12; for (const o of this.herd) if (o !== h) c -= max(0, 6 - hypot(o.tx - x, o.tz - z)) * 1.5; if (m > 2.5 && c > best) { best = c; h.tx = x; h.tz = z; } } if (best < -1e8) { h.tx = lerp(h.x, -285, 0.4); h.tz = lerp(h.z, -200, 0.4); } }
  /** the stag lets you come close once, then he is gone */
  deer(g, dt, r) {
    const rx = r.x - g.x, rz = r.z - g.z, D = hypot(rx, rz), want = g.want; g.wait -= dt; g.think -= dt; let look = 0, alert = 0, go = false, wx = 0, wz = 0; const a = turnOf(atan2(rx, rz) - g.yaw);
    if (g.mood === 'look' && (D < 24 && r.v > 1 || D < 11)) { g.mood = 'flee'; g.wait = 4.2; }
    if (g.mood === 'flee') { const k = 1 / max(D, 0.1), n = at(1002, 0, Q).heading; if (g.wait > 2.6) { wx = -rx * k * 0.6 + cos(n) * 1.0; wz = -rz * k * 0.6 - sin(n) * 1.0; } else { wx = -rx * k; wz = -rz * k; } want.v = 10.5; go = true; if (g.wait < 0 && D > 42 || g.wait < -4) { g.mood = 'slow'; g.wait = 3.5; } }
    else if (g.mood === 'slow') { wx = sin(g.yaw); wz = cos(g.yaw); want.v = g.wait > 1.5 ? 3 : g.wait > 0 ? 1.4 : 0; go = g.wait > 0; if (g.wait < -0.5) { g.mood = 'look'; } }
    else { want.v = 0; want.om = 0; if (D < 90) { look = clamp(a, -1.2, 1.2); alert = 1; } else look = 0.6 * sin(this.t * 0.23); }
    if (g.think < 0) { g.think = 0.07; if (go) { const l = hypot(wx, wz) || 1; steer(g, this.glade, wx / l, wz / l, this.none ??= [], r); if (g.open < 1.2) want.v *= 0.6; } }
    g.look = damp(g.look, look, 3, dt); g.alert = damp(g.alert, alert, 4, dt); if (D > 240 && g.root.visible && hypot(g.hx - r.x, g.hz - r.z) > 240) { g.place(g.hx, g.hz, g.hyaw); g.mood = 'look'; }
    const s = this.due(g, dt, D, 3); if (s) g.update(s);
  }
}
export { Skin, Walker, HORSE, STAG, Meadow, land };
