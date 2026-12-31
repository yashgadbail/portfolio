// The elevated line of the rainy city: a riveted bridge over the street, the viaduct it comes from, and its train. Plain shapes, in the same form as the loaded models, so that they share their shaders.
import * as THREE from 'three';

const STEEL = [0.040, 0.060, 0.056], DARK = [0.022, 0.026, 0.028], WOOD = [0.050, 0.036, 0.026], SHINE = [0.30, 0.31, 0.32], STONE = [0.20, 0.20, 0.19], SKIN = [0.24, 0.25, 0.26], BAND = [0.42, 0.030, 0.022], BULB = [1, 0.66, 0.36];
/** corners, normals, and what the paint of the city wants to know: colour, how rough it is, and its code (city-mat.js) */
class Shape {
  constructor() { this.P = []; this.N = []; this.K = []; this.R = []; this.I = []; }
  face(p, n, c, rough = 0.5, code = 0) { const b = this.P.length / 3; for (const q of p) { this.P.push(...q); this.N.push(...n); this.K.push(...c); this.R.push(rough, 1 - code); } this.I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  /** a beam from a to b, w wide and h high; `up` is roughly the direction of its height */
  bar(a, b, w, h, c, rough, code, up = [0, 1, 0]) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), u = new THREE.Vector3(...up); if (Math.abs(u.dot(d)) > 0.98) u.set(1, 0, 0); const s = new THREE.Vector3().crossVectors(d, u).normalize(), v = new THREE.Vector3().crossVectors(s, d), at = (e, i, j) => e.clone().addScaledVector(s, i * w / 2).addScaledVector(v, j * h / 2).toArray(), n = (q, k) => q.clone().multiplyScalar(k).toArray();
    this.face([at(A, 1, -1), at(B, 1, -1), at(B, 1, 1), at(A, 1, 1)], n(s, 1), c, rough, code); this.face([at(B, -1, -1), at(A, -1, -1), at(A, -1, 1), at(B, -1, 1)], n(s, -1), c, rough, code);
    this.face([at(A, 1, 1), at(B, 1, 1), at(B, -1, 1), at(A, -1, 1)], n(v, 1), c, rough, code); this.face([at(A, -1, -1), at(B, -1, -1), at(B, 1, -1), at(A, 1, -1)], n(v, -1), c, rough, code);
    this.face([at(A, -1, -1), at(A, 1, -1), at(A, 1, 1), at(A, -1, 1)], n(d, -1), c, rough, code); this.face([at(B, 1, -1), at(B, -1, -1), at(B, -1, 1), at(B, 1, 1)], n(d, 1), c, rough, code);
  }
  geo() {
    const g = new THREE.BufferGeometry(), n = this.P.length / 3, N = new Int16Array(n * 4), K = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { N[i * 4 + j] = Math.round(this.N[i * 3 + j] * 32767); K[i * 4 + j] = Math.round(Math.min(1, this.K[i * 3 + j]) * 255); } K[i * 4 + 3] = 255; }
    // three corners of its own for every triangle, as the models have it: Flock.weld brings together what is alike
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(this.R), 2)); g.setAttribute('color', new THREE.BufferAttribute(K, 4, true)); g.setIndex(this.I); return g;
  }
}
/** neon letters, one metre high, as lines: right, up */
const TUBE = { N: [[[0, 0], [0, 1], [0.62, 0], [0.62, 1]]], I: [[[0.05, 0], [0.05, 1]]], G: [[[0.62, 0.78], [0.46, 1], [0.16, 1], [0, 0.80], [0, 0.20], [0.16, 0], [0.46, 0], [0.62, 0.20], [0.62, 0.46], [0.36, 0.46]]], H: [[[0, 0], [0, 1]], [[0, 0.5], [0.62, 0.5]], [[0.62, 0], [0.62, 1]]], T: [[[0, 1], [0.64, 1]], [[0.32, 1], [0.32, 0]]], L: [[[0, 1], [0, 0], [0.52, 0]]], E: [[[0.54, 1], [0, 1], [0, 0], [0.54, 0]], [[0, 0.5], [0.46, 0.5]]] }, WIDE = { I: 0.10, L: 0.52, E: 0.54, ' ': 0.42 };
function neon(S, text, x, k, y, size, c, thick, on = () => true) { const gap = 0.26; let w = -gap; for (const l of text) w += (WIDE[l] ?? 0.63) + gap; let z = -w / 2, n = 0; for (const l of text) { if (on(n++)) for (const L of TUBE[l] ?? []) for (let i = 0; i + 1 < L.length; i++) S.bar([x, y + L[i][1] * size, k * (z + L[i][0]) * size], [x, y + L[i + 1][1] * size, k * (z + L[i + 1][0]) * size], thick, thick, c, 0.4, 0.78, [1, 0, 0]); z += (WIDE[l] ?? 0.63) + gap; } return w * size; }

/** sleepers and rails from z0 to z1; y: their underside */
function track(S, z0, z1, y, fine) { const n = Math.round((z1 - z0) / (fine ? 0.75 : 1.5)); for (let i = 0; i < n; i++) { const z = z0 + (i + 0.5) * (z1 - z0) / n; S.bar([-1.35, y + 0.08, z], [1.35, y + 0.08, z], 0.24, 0.16, WOOD, 0.7); } for (const x of [-0.72, 0.72]) { S.bar([x, y + 0.24, z0], [x, y + 0.24, z1], 0.07, 0.15, SHINE, 0.25); S.bar([x, y - 0.2, z0], [x, y - 0.2, z1], 0.24, 0.40, STEEL, 0.4); } }
/** two of its letters burn on their own: the fourth of the first word and the second of the other one */
const HI = [3, 7], sign = (S, x, on) => neon(S, 'NIGHT LINE', x + Math.sign(x) * 0.38, -Math.sign(x), 6.62, 1.30, [1, 0.42, 0.10], 0.085, on);
function letters() { const S = new Shape(); for (const x of [-2.5, 2.5]) sign(S, x, (i) => !HI.includes(i)); return S.geo(); }
/** over the street: 30 metres without a column, a truss on either side. x runs along the road, z across it */
function span(fine) {
  const S = new Shape(), Z = 15, y0 = 6.05, y1 = 8.45, n = 10, st = 30 / n; track(S, -Z, Z, 6.95, fine);
  for (const x of [-2.5, 2.5]) { S.bar([x, y0, -Z], [x, y0, Z], 0.36, 0.30, STEEL, 0.35); S.bar([x, y1, -Z], [x, y1, Z], 0.40, 0.26, STEEL, 0.35);
    for (let i = 0; i <= n; i++) { const z = -Z + i * st; S.bar([x, y0, z], [x, y1, z], 0.20, 0.20, STEEL, 0.4); if (i < n) { S.bar([x - 0.05, y0, z], [x - 0.05, y1, z + st], 0.10, 0.18, STEEL, 0.4, 0, [1, 0, 0]); S.bar([x + 0.05, y1, z], [x + 0.05, y0, z + st], 0.10, 0.18, STEEL, 0.4, 0, [1, 0, 0]); if (fine) for (const y of [y0 + 0.02, y1 - 0.02]) S.bar([x + Math.sign(x) * 0.13, y, z - 0.42], [x + Math.sign(x) * 0.13, y, z + 0.42], 0.03, 0.56, STEEL, 0.4); } }
    // the name of the line, for those who come and for those who go
    const k = Math.sign(x), e = x + k * 0.26; S.bar([e, 6.20, 0], [e, 8.34, 0], 0.10, 13.4, DARK, 0.3, 0, [0, 0, 1]); for (const y of [6.20, 8.34]) S.bar([e + k * 0.07, y, -6.7], [e + k * 0.07, y, 6.7], 0.05, 0.05, [1, 0.16, 0.05], 0.4, 0.5); sign(S, x, (i) => HI.includes(i));
    // a small lamp under every second panel point
    for (let i = 1; i < n; i += 2) { const z = -Z + i * st; S.bar([x, y0 - 0.24, z - 0.07], [x, y0 - 0.24, z + 0.07], 0.14, 0.16, BULB, 0.4, 6); } }
  for (let i = 0; i <= n; i++) { const z = -Z + i * st; S.bar([-2.5, y0 + 0.35, z], [2.5, y0 + 0.35, z], 0.26, 0.56, STEEL, 0.4); } return S.geo();
}
/** fifteen metres of viaduct between two bents */
function seg(fine) {
  const S = new Shape(); track(S, -7.5, 7.5, 6.95, fine); for (const x of [-2.4, 2.4]) { S.bar([x, 7.05, -7.5], [x, 7.05, 7.5], 0.10, 1.5, STEEL, 0.4); for (const y of [6.30, 7.80]) S.bar([x, y, -7.5], [x, y, 7.5], 0.42, 0.09, STEEL, 0.35); if (fine) for (let z = -6.75; z < 7.5; z += 1.5) S.bar([x, 6.34, z], [x, 7.76, z], 0.34, 0.08, STEEL, 0.4, 0, [0, 0, 1]); S.bar([x * 1.06, 8.75, -7.5], [x * 1.06, 8.75, 7.5], 0.05, 0.05, STEEL, 0.4); for (let z = -7.5; z < 7.5; z += 2.5) S.bar([x * 1.06, 7.8, z], [x * 1.06, 8.75, z], 0.05, 0.05, STEEL, 0.4); }
  for (let z = -5; z < 7.5; z += 2.5) S.bar([-2.4, 6.6, z], [2.4, 6.6, z], 0.2, 0.46, STEEL, 0.4); return S.geo();
}
/** two columns and what lies on them. They stand on the kerbs of the cross street */
function bent(fine) {
  const S = new Shape(); S.bar([-5.2, 5.92, 0], [5.2, 5.92, 0], 0.46, 0.66, STEEL, 0.35); for (const x of [-4.86, 4.86]) { const k = Math.sign(x); S.bar([x, 0, 0], [x, 0.7, 0], 0.80, 0.80, STONE, 0.8); if (fine) { for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) S.bar([x + a, 0.7, b], [x + a, 5.6, b], 0.10, 0.10, STEEL, 0.4); for (let i = 0; i < 9; i++) { const y = 0.75 + i * 0.53, f = i % 2 ? 1 : -1; for (const b of [-0.18, 0.18]) S.bar([x - 0.17 * f, y, b], [x + 0.17 * f, y + 0.53, b], 0.03, 0.08, STEEL, 0.4); for (const a of [-0.18, 0.18]) S.bar([x + a, y, -0.17 * f], [x + a, y + 0.53, 0.17 * f], 0.03, 0.08, STEEL, 0.4, 0, [1, 0, 0]); } } else S.bar([x, 0.7, 0], [x, 5.6, 0], 0.40, 0.40, STEEL, 0.4); S.bar([x - k * 0.1, 4.3, 0], [x - k * 1.7, 5.7, 0], 0.22, 0.26, STEEL, 0.4); }
  // its street lamp, on the side where the light of the city falls
  S.bar([4.1, 5.60, -0.30], [4.1, 5.60, 0.30], 0.42, 0.10, DARK, 0.5); S.bar([4.1, 5.52, -0.26], [4.1, 5.52, 0.26], 0.34, 0.06, [1, 1, 1], 0.4, 15); return S.geo();
}
/** one car of the train. Its floor is where the bus has it: then the room behind the windows of the bus fits this one, too. z is ahead */
function car(fine) {
  const S = new Shape(), Z = 7.1, prof = [[1.30, 0.30], [1.38, 0.95], [1.38, 2.52], [1.24, 2.86], [0.80, 3.08], [0, 3.16]]; const L = [...prof.map(([x, y]) => [-x, y]), ...prof.slice(0, -1).reverse()];
  for (let i = 0; i + 1 < L.length; i++) { const [xa, ya] = L[i], [xb, yb] = L[i + 1], l = Math.hypot(xb - xa, yb - ya), n = [-(yb - ya) / l, (xb - xa) / l, 0], up = Math.abs(n[1]) > 0.4; S.face([[xa, ya, Z], [xb, yb, Z], [xb, yb, -Z], [xa, ya, -Z]], n, up ? [0.10, 0.105, 0.11] : SKIN, up ? 0.5 : 0.34); }
  for (const k of [-1, 1]) { const e = [L[0], ...L]; for (let i = 1; i + 1 < L.length; i++) { const t = [[L[0][0], L[0][1], k * Z], [L[i][0], L[i][1], k * Z], [L[i + 1][0], L[i + 1][1], k * Z], [L[i + 1][0], L[i + 1][1], k * Z]]; S.face(k > 0 ? [t[0], t[2], t[1], t[1]] : t, [0, 0, k], SKIN, 0.4); } void e;
    for (const [a, b] of [[-1.06, -0.40], [-0.32, 0.32], [0.40, 1.06]]) S.face(k > 0 ? [[a, 1.36, Z + 0.012], [b, 1.36, Z + 0.012], [b, 2.38, Z + 0.012], [a, 2.38, Z + 0.012]] : [[b, 1.36, -Z - 0.012], [a, 1.36, -Z - 0.012], [a, 2.38, -Z - 0.012], [b, 2.38, -Z - 0.012]], [0, 0, k], [1, 1, 1], 0.06, 20); for (const x of [-0.92, 0.92]) S.bar([x - 0.13, 0.78, k * (Z + 0.02)], [x + 0.13, 0.78, k * (Z + 0.02)], 0.05, 0.16, k > 0 ? [1, 0.92, 0.78] : [1, 0.05, 0.03], 0.3, k > 0 ? 10 : 11); }
  for (const k of [-1, 1]) { const x = k * 1.392, pane = (a, b, y0, y1) => S.face(k > 0 ? [[x, y0, b], [x, y0, a], [x, y1, a], [x, y1, b]] : [[x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]], [k, 0, 0], [1, 1, 1], 0.06, 20); for (const z of [-6.05, -2.35, -0.72, 0.91, 4.62]) pane(z - 0.10, z + 1.30, 1.36, 2.36); for (const z of [-4.35, 2.95]) { S.bar([x - k * 0.03, 1.42, z + 0.62], [x - k * 0.03, 1.42, z - 0.62], 0.05, 2.16, [0.13, 0.135, 0.14], 0.4); pane(z - 0.54, z - 0.06, 1.30, 2.32); pane(z + 0.06, z + 0.54, 1.30, 2.32); } S.bar([x - k * 0.01, 1.06, -Z], [x - k * 0.01, 1.06, Z], 0.02, 0.18, BAND, 0.35); }
  S.bar([0, 0.12, -6.6], [0, 0.12, 6.6], 2.2, 0.36, DARK, 0.6); for (const z of [-4.9, 4.9]) { S.bar([0, -0.28, z - 1.2], [0, -0.28, z + 1.2], 1.9, 0.44, DARK, 0.6); if (fine) for (const d of [-0.9, 0.9]) for (const x of [-0.72, 0.72]) S.bar([x, -0.78, z + d], [x, -0.1, z + d], 0.12, 0.62, DARK, 0.4, 0, [0, 0, 1]); } if (fine) for (const z of [-3.2, 0, 3.2]) S.bar([0, 3.24, z - 0.8], [0, 3.24, z + 0.8], 1.3, 0.24, [0.08, 0.085, 0.09], 0.6); return S.geo();
}
/** makes them known to the flock of the city */
export function teach(F, mat) { const add = (name, ...L) => { const T = (F.kinds[name] = { name, lods: L.map((g) => [{ g, mat, name: 'paint' }]), items: [], r: 1, top: 1 }); for (const [{ g }] of T.lods) { g.computeBoundingSphere(); g.computeBoundingBox(); T.r = Math.max(T.r, g.boundingSphere.center.length() + g.boundingSphere.radius); T.top = Math.max(T.top, g.boundingBox.max.y); } }; add('elspan', span(true), span(false)); add('elsign', letters()); add('elseg', seg(true), seg(false)); add('elbent', bent(true), bent(false)); add('elcar', car(true), car(false)); }
/** The line itself: the bridge across the street at metre s0, the viaduct to both sides, and the train. u: metres to the right of the middle of the street */
export class Train {
  constructor(F, P, s0, off, ring) {
    this.F = F; this.P = P; this.s0 = s0; this.off = off; this.ring = ring; this.u = null; this.dir = 1; this.wait = 0; this.first = true; const h = P.heading; F.add('elspan', P.x, P.z, h + Math.PI / 2, [0, s0, Math.PI / 2], { far: 330 }); this.sign = F.add('elsign', P.x, P.z, h + Math.PI / 2, [0, s0, Math.PI / 2], { far: 330, tint: [1, 1, 1, 1] });
    for (const sg of [-1, 1]) for (let i = 0; i <= 12; i++) { const u = 15 + i * 15; this.put('elbent', u, sg, (u + off) / 15 % 2 ? 0 : Math.PI, 330); if (i < 12) this.put('elseg', u + 7.5, sg, 0, 330); }
    this.cars = [0, 1, 2, 3].map(() => F.add('elcar', P.x, P.z, h, [0, s0, 0], { y: 8.05, more: [0, 1, 0, 0], far: 330 })); this.show();
  }
  put(kind, u, sg, turn, far) { const { P } = this, h = P.heading - sg * Math.PI / 2; return this.F.add(kind, P.x - Math.sin(h) * u, P.z - Math.cos(h) * u, h + turn, [0, u + this.off, turn], { far }); }
  /** from the left or from the right, as it stands at u */
  show() { const { P, u, dir } = this; this.cars.forEach((o, i) => { const a = u === null ? 999 : u - dir * (7.3 + i * 14.5); o.on = Math.abs(a) < 204; if (!o.on) return; const h = P.heading, rot = h + dir * Math.PI / 2, sg = Math.sign(a) || 1, near = Math.abs(a) < 14, turn = near ? rot - h : rot - (h - sg * Math.PI / 2); o.x = P.x + Math.cos(h) * a; o.z = P.z - Math.sin(h) * a; o.rot = rot; o.side = near ? a : 0; o.s = near ? this.s0 : Math.abs(a) + this.off; o.sn = Math.sin(turn); o.cs = Math.cos(turn); this.F.set(o); }); }
  go(dir, u) { this.dir = dir; this.u = u; this.rang = this.first = this.lead = false; }
  /** awaited: a scene will bring the train itself */
  tick(dt, t, r, free, D, awaited) {
    if (this.held) return; const d = (this.s0 - r.s) * D;
    // the first train comes by his distance: hidden behind the houses it keeps pace with him, and it crosses the street while he is some 60 to 30 m before the bridge, however fast he goes
    if (this.first) { if (!free || d < 0 || d > 230 || awaited) { if (this.lead) { this.lead = false; this.u = null; this.show(); } if (d > 0) return; } else { if (!this.lead) { this.lead = true; this.dir = Math.random() < 0.5 ? 1 : -1; } const a = Math.max(26, Math.min(205, (d - 45 - 2.07 * r.v) * 14 / Math.max(r.v, 5))); this.u = -this.dir * a; if (a > 26) { this.show(); return; } this.go(this.dir, this.u); } }
    if (this.u === null) { this.wait -= dt; if (free && Math.abs(d) < 170 && !this.first && this.wait < 0) this.go(Math.random() < 0.5 ? 1 : -1, 0), (this.u = -this.dir * 212); else return; }
    this.move(dt, r);
  }
  move(dt, r) { this.u += this.dir * 14 * dt; if (!this.rang && this.u * this.dir > -16) { this.rang = true; if (Math.abs(this.s0 - r.s) < 90) this.ring(this.P.x, 9, this.P.z); } if (this.u * this.dir > 275) { this.u = null; this.wait = 25 + Math.random() * 25; } this.show(); }
  begin() { this.lead = false; this.u = null; this.wait = 0; this.first = true; this.held = false; this.sign.tint[3] = 1; this.show(); }
}
