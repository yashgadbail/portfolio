// Valley to desert: something the size of a town slides over the sunflowers and looks for him. Its ray lifts him off the road, and in the air the burning hole takes him.
import * as THREE from 'three';
import { U, SUN, paint } from '../look.js';
import { clamp, lerp, smooth, rng } from '../noise.js';
import { at, height } from '../land.js';
import { flock, LIFT } from '../surprises-birds.js';

// three shots: the bow comes over him, from beside the road; low before him, with the ray behind him; and one from the road ahead, which stays until he is through
const CUT = [2.8, 5.2], HIT = 5.65, TURN = 6.00, SWALLOW = TURN + 1.32, LEN = TURN + 5.4, HIGH = 4.4, UP = 185, HALF = 330, LONG = 1150, WELL = -430, V3 = THREE.Vector3;
// the ray holds him nearly still in the air; on the sand he drives on
const FALL = SWALLOW + 0.04, LAND = FALL + Math.sqrt(HIGH / 4.905);
const speed = (t) => (7.4 + 2.6 * smooth(3.1, 5.0, t)) * (1 - 0.78 * smooth(HIT - 0.1, HIT + 0.65, t) * smooth(LAND + 0.8, SWALLOW, t));
// how far he has come after t seconds
const WAY = (() => { const n = LEN * 240 + 2, D = new Float32Array(n + 1); for (let i = 0; i < n; i++) D[i + 1] = D[i] + speed((i + 0.5) / 240) / 240; return (t) => { const u = clamp(t, 0, LEN) * 240, i = Math.floor(u); return lerp(D[i], D[i + 1] ?? D[i], u - i); }; })();
/** where he is: every cut may take another piece of the same road, all of it between the sunflowers */
const PIECE = [1163.2, 1147, 1160];
const metre = (t) => { const i = shotOf(t); return PIECE[i] + WAY(t) - (i ? WAY(CUT[i - 1]) : 0); };
const shotOf = (t) => { let i = 0; while (i < CUT.length && t >= CUT[i]) i++; return i; };
/** how high he is: the ray draws him up, and when the hole has cut it off he falls. He lands after LAND */
const lift = (t) => { if (t < SWALLOW + 0.04) return HIGH * smooth(HIT + 0.05, SWALLOW + 0.04, t); const e = t - SWALLOW - 0.04; if (t < LAND) return HIGH - 4.905 * e * e; const q = t - LAND; return -0.13 * Math.sin(q * 12.5) * Math.exp(-q * 5); };
/** the last shot goes round him: first it stands before him, a little to his right, and rises with him; after the fall it goes round to his back. How far round it is, in radians, and how much of that way is done */
const ROUND = [SWALLOW + 0.12, LEN - 0.05], done = (t) => smooth(ROUND[0], ROUND[1], t), angle = (t) => { const a = lerp(0.12, 0.30, smooth(HIT, SWALLOW + 0.4, t)); return a + (Math.PI - a) * done(t); };

// ---------- the ship: boxes, and the light on them worked out once. Forward is +z, its lowest deck is at y = 0
function hull(sunL) {
  const P = [], N = [], C = [], I = [], R = rng(41), c = [0, 0, 0], see = (d) => 185 / (185 + Math.max(d, 0));
  /** how bright a surface is: dim light from the land below, more of it near the edges, and daylight that comes in from the side */
  const shade = (x, y, z, nx, ny, nz, a, out, o) => {
    const l = see(HALF - x), r = see(HALF + x), f = see(-z), b = see(LONG + z), open = o.open ?? 0, deep = y > 0 && !open ? 1 / (1 + (y / 9) ** 1.5) : 1; let k, w = 0;
    if (ny < 0) { k = 0.040 + 0.21 * (l ** 2.4 + r ** 2.4 + f ** 2.4 + b ** 2.4); w = 1; } else { const d = nx > 0 ? l : nx < 0 ? r : nz > 0 ? f : b; k = 0.03 + 1.25 * d ** 1.4; }
    k *= deep; const s = open ? Math.max(0, nx * sunL.x + ny * sunL.y + nz * sunL.z) * 1.9 : 0;
    out[0] = a[0] * (k * lerp(0.92, 0.99, w) + s); out[1] = a[1] * (k + s * 0.78); out[2] = a[2] * (k * lerp(1.12, 0.93, w) + s * 0.52);
  };
  const quad = (p, u, v, n, a, o) => { const nu = Math.max(1, Math.ceil(Math.hypot(...u) / 60)), nv = Math.max(1, Math.ceil(Math.hypot(...v) / 60)), k = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = p[0] + u[0] * i / nu + v[0] * j / nv, y = p[1] + u[1] * i / nu + v[1] * j / nv, z = p[2] + u[2] * i / nu + v[2] * j / nv; P.push(x, y, z); N.push(...n); if (o.lit) C.push(...o.lit); else { shade(x, y, z, ...n, a, c, o); C.push(...c); } } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = k + j * (nu + 1) + i; I.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); } };
  const box = (x0, x1, y0, y1, z0, z1, a = 0.2, o = {}) => { const A = Array.isArray(a) ? a : [a, a * 1.01, a * 1.03], X = x1 - x0, Y = y1 - y0, Z = z1 - z0; quad([x0, y0, z0], [X, 0, 0], [0, 0, Z], [0, -1, 0], A, o); if (o.flat) return; quad([x0, y0, z1], [X, 0, 0], [0, Y, 0], [0, 0, 1], A, o); quad([x1, y0, z0], [-X, 0, 0], [0, Y, 0], [0, 0, -1], A, o); quad([x1, y0, z1], [0, 0, -Z], [0, Y, 0], [1, 0, 0], A, o); quad([x0, y0, z0], [0, 0, Z], [0, Y, 0], [-1, 0, 0], A, o); };
  const lamp = (x, y, z, s = 1, k = 1) => box(x - s * 0.62, x + s * 0.62, y - 0.7, y, z - s * 0.62, z + s * 0.62, 0, { lit: R() < 0.3 ? [9 * k, 5.2 * k, 2.2 * k] : [8.4 * k, 8.2 * k, 7.6 * k] });
  const tone = () => 0.15 + 0.11 * R() + (R() < 0.08 ? 0.10 : 0), pick = (L) => L[Math.floor(R() * L.length)], inWell = (x, z, r = 78) => Math.hypot(x, z - WELL) < r;
  /** plates and machines, smaller and smaller */
  const fill = (x0, x1, z0, z1, y, n, rough) => { const X = x1 - x0, Z = z1 - z0; if (n && Math.max(X, Z) > 9 && R() < 0.93) { const k = 0.3 + 0.4 * R(); if (X > Z * (0.7 + 0.6 * R())) { fill(x0, x0 + X * k, z0, z1, y, n - 1, rough); fill(x0 + X * k, x1, z0, z1, y, n - 1, rough); } else { fill(x0, x1, z0, z0 + Z * k, y, n - 1, rough); fill(x0, x1, z0 + Z * k, z1, y, n - 1, rough); } return; }
    const g = Math.min(0.7, X * 0.05), d = R() < 0.25 ? 0 : (0.5 + rough * R() * R()) * (R() < 0.8 ? 1 : 1.8); if (d > 0) box(x0 + g, x1 - g, y - d, y, z0 + g, z1 - g, tone()); };
  // the spine
  for (let z = -LONG; z < 44; z += 46) { const e = Math.min(z + 43, 46); if (inWell(0, (z + e) / 2, 92)) continue; box(-36, 36, -13, 40, z, e, 0.17, { open: 0 }); box(-23, 23, -24, -13, z + 2, e - 2, 0.19); fill(-21, 21, z + 5, e - 5, -24, 4, 2.0); box(-34, -28, -16.5, -13, z, e, 0.24); box(27, 30, -15.5, -13, z, e, 0.13); box(31, 34, -15.5, -13, z, e, 0.26); box(-36, 36, -9, 40, z + (e - z), z + 46, 0.09); if (Math.round(z / 46) % 3 === 0) { lamp(-25.5, -13, z + 20); lamp(25.5, -13, z + 20); } }
  // left and right of it a trench with ribs. In some bays it is deeper, up to the dark deck above everything
  for (const s of [-1, 1]) for (let z = -LONG, n = 0; z < -24; z += 23, n++) { const x0 = s > 0 ? 36 : -88, x1 = s > 0 ? 88 : -36, m = (x0 + x1) / 2; if (inWell(m, z + 11, 82)) continue; box(x0, x1, -5, 30, z, z + 4.2, 0.20); box(x0 + 6, x1 - 6, -7.5, -5, z + 0.8, z + 3.4, 0.25); const sky = n % 9 === (s > 0 ? 2 : 6) || n % 9 === (s > 0 ? 3 : 7); if (!sky) { box(x0, x1, 27, 30, z + 4.2, z + 23, 0.16, { flat: true }); fill(x0 + 2, x1 - 2, z + 5, z + 22, 27, 3, 6); } for (const o of [11, 24, 27.5, 41]) box(x0 + o, x0 + o + (o === 24 ? 2 : 3.4), 5 + (o % 3), 8.5 + (o % 3), z + 4.2, z + 23, 0.22); if (n % 4 === 1) lamp(m, -7.5, z + 2, 0.9, 0.8); }
  // the decks: girders, and between them something different in every bay
  const BX = 53, BZ = 66; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let z = -LONG, j = 0; z < -30; z += BZ, j++) {
    const lo = 88 + i * BX, hi = lo + BX, x0 = s > 0 ? lo : -hi, x1 = s > 0 ? hi : -lo, z1 = Math.min(z + BZ, -26); if (z1 - z < 20 || (z1 > -110 && (i === 1 || i === 2) && s > 0) || (z1 > -60 && i === 1 && s < 0)) continue;
    const keel = i === (s > 0 ? 2 : 1) ? -17 : -5; box(x0, x0 + 5, keel, 26, z, z1, 0.2); box(x0 + 5, x1, -5, 26, z, z + 5.5, 0.2); box(x0 + 1, x0 + 4, keel - 1.6, keel, z + 7, z1 - 2, 0.27); const a = x0 + 5, b = x1, c0 = z + 5.5, c1 = z1, kind = R(), rec = kind < 0.34 ? 0 : kind < 0.50 ? 5 : kind < 0.68 ? 13 : 24, dark = 0.10 + 0.17 * R(); if (kind > 0.93) { for (let q = c0 + 8; q < c1; q += 16) box(a, b, 3, 9, q, q + 3.2, 0.2); box(a + 21, a + 27, 0, 12, c0, c1, 0.2); continue; } box(a, b, rec, rec + 2, c0, c1, dark, { flat: true });
    if (kind < 0.16) { box(a + 5, b - 5, -13, 0, c0 + 6, c1 - 6, 0.2); fill(a + 6, b - 6, c0 + 7, c1 - 7, -13, 5, 2.2); box(a + 1, b - 1, -3, 0, c0 + 1, c1 - 1, 0.13); } else if (kind < 0.34) fill(a, b, c0, c1, rec, 6, 1.9); else if (kind < 0.50) { for (let q = c0 + 3; q < c1 - 4; q += 6.2) box(a + 3, b - 3, rec - 4.2, rec, q, q + 2.3, 0.21); } else if (kind < 0.68) { fill(a + 1, b - 1, c0 + 1, c1 - 1, rec, 6, 8.5); if (R() < 0.35) lamp(lerp(a, b, 0.5), rec - 9, lerp(c0, c1, 0.5), 1.2); } else { box(a + 14, a + 19, 1, rec, c0, c1, 0.18); box(a + 31, a + 36, 1, rec, c0, c1, 0.18); for (let q = c0 + 9; q < c1; q += 17) box(a, b, 4, 8, q, q + 3, 0.2); fill(a + 1, b - 1, c0 + 1, c1 - 1, rec, 4, 5); } }
  // above all of it one dark deck: whatever is open below ends there and not in the sky
  for (const [x0, x1, z1] of [[-322, -205, -14], [-205, -141, -46], [-141, 141, -14], [141, 247, -100], [247, 322, -14]]) box(x0, x1, 33, 36, -LONG, z1, 0.10, { flat: true });
  // the rim: a lower lip with docks in it, and an outside wall in the sun
  for (const s of [-1, 1]) for (let z = -LONG, n = 0; z < -4; z += 38, n++) { const g = n % 3 === 1, x0 = s > 0 ? 300 : -318, x1 = s > 0 ? 318 : -300, e = Math.min(z + 38, 0); box(x0, x1, -10, 30, z, e, 0.2); const o0 = s > 0 ? 318 : -HALF, o1 = s > 0 ? HALF : -318; if (g) { box(o0, o1, 8, 46, z, e, 0.14, { open: 1 }); if (n % 2) lamp((o0 + o1) / 2, 8, (z + e) / 2, 1.4); } else { box(o0, o1, -5, 46, z + 1, e - 1, 0.23, { open: 1 }); fill(x0 + 1, x1 - 1, z + 2, e - 2, -10, 3, 1.5); } }
  // the bow: a wide beam, broken open in two places that are not the same
  for (const [x0, x1, z0, y0, a] of [[-HALF, -205, -26, -10, 0.21], [-205, -141, -58, -3, 0.17], [-141, -36, -26, -10, 0.22], [36, 141, -26, -10, 0.21], [141, 247, -112, -4, 0.17], [247, HALF, -26, -10, 0.22]]) { const e = z0 + 26; box(x0, x1, y0, 44, z0, e, a, { open: 1 }); box(x0 + 2, x1 - 2, y0 - 3.5, y0, z0 + 5, e - 5, a + 0.03); for (let q = x0 + 5; q < x1 - 9; q += 13) { box(q, q + 7.5, 4 + 3 * R(), 31, e, e + 2.4, tone(), { open: 1 }); } fill(x0 + 3, x1 - 3, z0 + 6, e - 6, y0 - 3.5, 4, 1.2); }
  for (let x = -300; x < 310; x += 50) if (Math.abs(x) > 60 && !(x > 141 && x < 247) && !(x > -205 && x < -141)) lamp(x, -13.6, -4, 1.3);
  // the well: rings of steps going up into the dark, with the lamp in the middle
  { const S = 72, ring = (r0, r1, y, a, down, lit) => { for (let i = 0; i < S; i++) { const p = i / S * 6.28319, q = (i + 1) / S * 6.28319, k = P.length / 3, m = (p + q) / 2, A = [a, a, a]; for (const [r, g] of [[r0, p], [r1, p], [r1, q], [r0, q]]) { const x = Math.cos(g) * r, z = WELL + Math.sin(g) * r; P.push(x, y, z); N.push(0, -1, 0); shade(x, y, z, 0, -1, 0, A, c, {}); C.push(...(lit ?? c)); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); for (const [r, y1, w] of down) { const h = P.length / 3; for (const [g, Y] of [[p, y], [q, y], [q, y1], [p, y1]]) { const x = Math.cos(g) * r, z = WELL + Math.sin(g) * r, nx = Math.cos(m) * w, nz = Math.sin(m) * w; P.push(x, Y, z); N.push(nx, 0, nz); shade(x, Y, z, Math.abs(nx) > Math.abs(nz) ? Math.sign(nx) : 0, 0, Math.abs(nx) > Math.abs(nz) ? 0 : Math.sign(nz), A, c, {}); C.push(...c); } if (w > 0) I.push(h, h + 2, h + 1, h, h + 3, h + 2); else I.push(h, h + 1, h + 2, h, h + 2, h + 3); } } };
    ring(66, 80, -30, 0.24, [[80, 6, 1], [66, -22, -1]]); ring(56, 66, -22, 0.16, [[56, -10, -1]]); ring(44, 56, -10, 0.22, [[44, 4, -1]]); ring(30, 44, 4, 0.14, [[30, 16, -1]]); ring(0.01, 30, 16, 0.10, []); ring(80, 98, -6, 0.17, [[98, 8, 1]]);
    for (let i = 0; i < 24; i++) { const g = i / 24 * 6.28319, x = Math.cos(g), z = Math.sin(g); box(x * 73 - 2.2, x * 73 + 2.2, -33, -30, WELL + z * 73 - 2.2, WELL + z * 73 + 2.2, i % 6 ? 0.15 : 0.3); if (i % 3 === 0) lamp(x * 61, -22, WELL + z * 61, 1.1, 0.9); } box(-34, 34, 2, 6, WELL - 2, WELL + 2, 0.2); box(-2, 2, 2, 6, WELL - 34, WELL + 34, 0.2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
/** seams between the plates and years of dirt, drawn where they are not smaller than a point of the picture */
const PLATES = /* glsl */`varying vec3 vP, vF; float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float v2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float seam(vec2 u, float s, float w){ vec2 q = u/s, d = abs(fract(q-0.5)-0.5)*s, f = fwidth(u)+1e-4; vec2 a = clamp((w+f*0.5-d)/f, 0.0, 1.0)*min(vec2(1.0), 2.0*w/f); return max(a.x,a.y); }`;
const DIRT = /* glsl */`if (diffuseColor.g < 2.0) { vec2 u = abs(vF.y) > 0.5 ? vP.xz : abs(vF.x) > 0.5 ? vP.zy : vP.xy; float row = floor(u.x/12.0), t = h2(vec2(row, floor(u.y/mix(9.0, 27.0, h2(vec2(row, 3.0))))+floor(vP.y)));
  diffuseColor.rgb *= 0.80+0.38*t; diffuseColor.rgb *= 1.0-0.42*seam(vec2(u.x, 6.0), 12.0, 0.20)-0.30*seam(vec2(6.0, u.y), 27.0, 0.16); diffuseColor.rgb *= 0.72+0.5*v2(u*vec2(0.09,0.016))*v2(u*0.31+7.0)+0.18*v2(u*1.1); }`;

// ---------- the ray
const unit = (r, open = false) => new THREE.CylinderGeometry(0.55 * r, r, 1, 56, 1, open).translate(0, 0.5, 0);
function many(list) { const P = [], I = []; for (const g of list) { const k = P.length / 3; P.push(...g.attributes.position.array); for (const i of g.index.array) I.push(i + k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
const shells = (n) => Array.from({ length: n }, (_, i) => lerp(0.76, 1, i / (n - 1)));
/** Light on whatever lies inside the ray, without a lamp: in front of the ray the picture is made brighter, behind it darker again by the same amount. What is left bright is only what stands in it */
const inside = (side, back, k, n) => new THREE.ShaderMaterial({ side, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uK: k }, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: `uniform vec3 uK; void main(){ vec3 k = pow(max(uK, vec3(1.0)), vec3(${(1 / n).toFixed(4)})); gl_FragColor = vec4(${back ? '1.0/k' : 'k'}, 1.0); }` });

const _a = new V3(), _b = new V3(), _c = new V3(), _q = new THREE.Quaternion(), _y = new V3(0, 1, 0), WARM = new THREE.Color(1.0, 0.77, 0.50), COLD = new THREE.Color(0.80, 0.93, 1.0);

export const scenes = [{
  id: 'ship', kind: 'escape', to: 'desert', len: LEN, v: speed, turn: TURN, out: 1.2, hole: () => [metre(SWALLOW) - 1.2, 0.35, 0.05], slow: (t) => 1 - 0.45 * smooth(SWALLOW - 0.42, SWALLOW - 0.1, t) * smooth(LAND - 0.1, LAND - 0.5, t), grow: [1150, 1168, 1190],
  side: (t, side0) => lerp(side0, 0.35, smooth(0, 2, t)),
  async build(g) {
    const root = new THREE.Group(); root.name = 'ship'; const p0 = at(1165, 0, new V3()), h = p0.heading, F = new V3(-Math.sin(h), 0, -Math.cos(h)), yaw = Math.atan2(F.x, F.z), sunL = SUN.clone().applyAxisAngle(_y, -yaw), S = { g, root, F, p0, yaw, lean: g.lean };
    // the ship itself
    const hullM = paint(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'ship', vertexPars: 'varying vec3 vP, vF;', transform: 'vP = position; vF = normal;', fragPars: PLATES, color: DIRT }); hullM.defines = { ...hullM.defines, HAZE_K: '0.75' }; S.ship = new THREE.Mesh(hull(sunL), hullM); S.ship.rotation.y = yaw; S.ship.frustumCulled = false; root.add(S.ship);
    S.lens = new THREE.Mesh(new THREE.CircleGeometry(13, 40).rotateX(Math.PI / 2).translate(0, 14, WELL), new THREE.MeshBasicMaterial({ color: 0, fog: false })); S.ship.add(S.lens);
    // its shadow on the land: a lid close above the field, seen by the shadow map only
    const never = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), only = (geo) => { const m = new THREE.Mesh(geo, never), n = Infinity; m.castShadow = true; m.frustumCulled = false; m.onBeforeRender = () => geo.setDrawRange(0, 0); m.onAfterRender = () => geo.setDrawRange(0, n); m.onBeforeShadow = () => geo.setDrawRange(0, n); root.add(m); return m; };
    S.birds = flock('rook', 46, { key: 'lift', where: LIFT, seed: 11, beat: 15, a: (R) => { const w = R() * 6.283, d = 13 * Math.sqrt(R()); return [Math.cos(w) * d, Math.sin(w) * d, 0, 0.42 + 0.07 * R()]; } }); { const u = S.birds.userData.u, q = at(1196, 10, new V3()); u.uG0.value.set(q.x, height(q.x, q.z) + 1.0, q.z, yaw + 0.55); u.uG1.value.set(10, 13, 1.0, 0.06); u.uG2.value.set(0.8, 0, 0, 0); } S.birds.visible = true; root.add(S.birds);
    S.lid = only(new THREE.PlaneGeometry(1600, 900).rotateX(Math.PI / 2).translate(0, 0, -450)); S.lid.rotation.y = yaw;
    // the ray
    S.k = { value: new V3(1, 1, 1) }; S.ray = new THREE.Group(); const n = g.level > 1 ? 5 : 8, solid = many(shells(n).map((r) => unit(r))); [S.in, S.out] = [[THREE.FrontSide, false], [THREE.BackSide, true]].map(([s, b], i) => { const m = new THREE.Mesh(solid, inside(s, b, S.k, n)); m.renderOrder = 5 + i; m.frustumCulled = false; S.ray.add(m); return m; });
    // the same for the ground alone: it stays bright when he hangs above it
    S.kLow = { value: new V3(1, 1, 1) }; S.low = new THREE.Group(); [[THREE.FrontSide, false], [THREE.BackSide, true]].forEach(([s, b], i) => { const m = new THREE.Mesh(solid, inside(s, b, S.kLow, n)); m.renderOrder = 5 + i; m.frustumCulled = false; S.low.add(m); }); root.add(S.low);
    S.glow = { value: 0 }; S.foot = { value: 0 }; const air = (side, much) => new THREE.Mesh(unit(1.0, true), new THREE.ShaderMaterial({ side, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { uG: S.glow, uTime: U.uTime, uY: S.foot }, vertexShader: 'varying vec3 vN, vV, vW; varying float vH; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vH = position.y; vN = normalize(mat3(modelMatrix)*vec3(normal.x/dot(modelMatrix[0].xyz,modelMatrix[0].xyz), 0.0, normal.z/dot(modelMatrix[2].xyz,modelMatrix[2].xyz))); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vN, vV, vW; varying float vH; uniform float uG, uTime, uY; ${PLATES.split('float seam')[0].replace('varying vec3 vP, vF;', '')} void main(){ float d = abs(dot(normalize(vN), normalize(vV))), a = pow(d, 1.35)*${much}*smoothstep(${side === THREE.BackSide ? '-1.0, 3.6' : '-9.0, -8.0'}, vW.y-uY); float n = 0.78+0.44*v2(vec2(vW.x+vW.z, vW.y*0.35-uTime*0.6)*0.35); gl_FragColor = vec4(vec3(0.80,0.92,1.0)*a*n*uG*(0.55+0.75*vH), 1.0); }` })); for (const m of [air(THREE.FrontSide, '0.14'), air(THREE.BackSide, '1.7')]) { m.renderOrder = 8; m.frustumCulled = false; S.ray.add(m); } root.add(S.ray);      // most of its light is behind him, so that he stands dark before it
    return S;
  },
  start(S) {
    const g = S.g, L = g.cross.info.valley.look, v = g.cross.views.valley, sun = g.sun; S.keep = { pos: sun.position.clone(), color: sun.color.clone(), power: sun.intensity, far: sun.shadow.camera.far, env: g.scene.environmentIntensity, look: { ...L }, begin: v.begin, air: g.motes.air.visible, cloud: g.motes.cloud.visible, mist: g.post.useMist, up: g.rider.lookUp }; S.rim = new THREE.Color(0.62, 0.44, 0.25); S.rimDir = SUN.clone();
    const Q = g.scene.getObjectByName('surprises')?.children ?? [], k = Q.findIndex((o) => o.isLine && !o.isLineSegments); S.away = k > 2 ? [Q[0], Q[k - 1], Q[k], Q[1], Q[2]] : []; S.was = S.away.map((o) => o.visible);
    v.begin = () => { S.keep.begin(); U.uRim.value.copy(S.rim); U.uRimDir.value.copy(S.rimDir); };
  },
  stop(S) {
    const g = S.g, k = S.keep, sun = g.sun; if (!k) return; for (const w of g.rider.rides.buggy?.wheels ?? []) w.o.position.y = w.r; sun.position.copy(k.pos); sun.color.copy(k.color); sun.intensity = k.power; sun.shadow.camera.far = k.far; g.scene.environmentIntensity = k.env; const L = g.cross.info.valley.look; for (const n in L) if (!(n in k.look)) delete L[n]; Object.assign(L, k.look); g.cross.views.valley.begin = k.begin; g.motes.air.visible = k.air; g.motes.cloud.visible = k.cloud; g.post.useMist = k.mist; g.rider.lookUp = k.up; S.away.forEach((o, i) => { o.visible = S.was[i]; }); S.keep = null; v0(S);
  },
  act(t, a, S) {
    a.s = metre(t); a.up = lift(t); const air = smooth(HIT + 0.05, HIT + 0.45, t) * smooth(LAND + 0.02, LAND - 0.2, t), sway = smooth(HIT + 0.2, SWALLOW, t) * smooth(LAND, SWALLOW + 0.1, t);
    a.back = 0.6 * smooth(3.0, 3.4, t) * smooth(4.4, 4.0, t) + 0.7 * smooth(HIT + 0.3, HIT + 0.7, t) * smooth(SWALLOW - 0.1, SWALLOW - 0.45, t); S.g.rider.lookUp = -0.32 * smooth(0.7, 1.2, t) * smooth(2.7, 2.2, t) - 0.30 * smooth(3.0, 3.4, t) * smooth(4.5, 4.1, t) - 0.34 * smooth(HIT + 0.3, HIT + 0.7, t) * smooth(SWALLOW, SWALLOW - 0.4, t);
    const flat = smooth(4.1, 4.7, t) * (1 - air), bike = 1 - smooth(TURN + 1, TURN + 1.6, t), rock = Math.sin(S.g.rider.phase); a.stand = 0.55 * flat * bike + 0.25 * air; a.duck = 0.5 * flat * bike; a.roll = 0.055 * rock * flat * bike + 0.10 * Math.sin((t - HIT) * 2.6) * sway; a.tilt = -0.25 * rock * flat * bike; a.pitch = 0.16 * Math.sin(Math.PI * clamp((t - HIT) / (LAND - HIT))) * smooth(TURN + 1.3, TURN + 0.8, t) - (S.g.rider.pitch ?? 0) * smooth(TURN + 1.2, LAND - 0.05, t) * smooth(LEN, LEN - 1.4, t); a.yaw = -0.14 * sway * Math.sin((t - HIT) * 1.7); a.pedal = 1 - 0.75 * air;
    // the road in the valley climbs here and the sand is level
    a.brace = 0.7 * smooth(HIT - 0.25, HIT + 0.1, t) * smooth(TURN + 1.7, TURN + 1.2, t); const q = t - LAND; a.crouch = q > 0 ? 0.12 * Math.exp(-q * 4) : 0;
  },
  update(t, dt, S, c) {
    if (t > TURN) for (const w of S.g.rider.rides.buggy?.wheels ?? []) w.o.position.y = w.r + (w.front ? 0.34 : 0.46) * smooth(TURN + 2.25, TURN + 1.80, t);          // its wheels are drawn in at first, so that the frame is there before them
    // the flowers that already stand in the sand cannot be seen any more, but their outline would still cut the picture: near him and the lens they lie down
    if (t > TURN + 1.9 && t < LEN - 0.6) { const k = smooth(TURN + 1.9, TURN + 2.3, t), r = lerp(7, 11, k); c.me(0, 0, 4, _b); S.g.trail.press(_b.x, _b.z, r, k); if (S.g.camera.position.distanceTo(_b) < 30) S.g.trail.press(S.g.camera.position.x, S.g.camera.position.z, 7, k); }
    S.away.forEach((o, i) => { o.visible = i > 2 && t < CUT[1] && S.was[i]; }); const g = S.g, sun = g.sun, i = shotOf(t), L = g.cross.info.valley.look, K = S.keep.look, F = S.F, m = metre(t) - 1165;
    // ---- where the ship is: its bow, so many metres ahead of the place where the scene plays. Later its lamp keeps behind him
    const bow = i === 0 ? lerp(56, 400, t / CUT[0]) : m - WELL - lerp(205, 82, smooth(CUT[0] - 0.6, HIT + 0.3, t)) + 14 * Math.max(0, t - SWALLOW), bird = 0.72;
    S.birds.visible = i === 0 && t > bird; S.birds.userData.u.uT.value = Math.max(0, t - bird); S.ship.position.copy(S.p0).addScaledVector(F, bow); S.ship.position.y = S.p0.y + UP + 135 * Math.max(0, t - LAND - 0.1) ** 2;        // he got away: it pulls up and leaves
    // ---- light: under the ship all is shade. Shadows only close by, and further away the light itself is less
    const under = i ? 1 : smooth(165, 262, bow), sign = i ? 1 : smooth(0, 0.7, t), weak = g.level > 1, home = smooth(TURN + 0.7, TURN + 1.9, t); sun.shadow.camera.far = i ? (i === 1 ? 80 : 45) : weak ? 150 : 240; g.post.useMist = false;
    sun.position.copy(SUN); sun.color.copy(WARM).lerp(COLD, 0.22 * sign); sun.intensity = i ? lerp(1.1, 0.3, smooth(CUT[0], CUT[1], t)) : lerp(S.keep.power, 4.4, sign); if (!g.renderer.shadowMap.enabled) sun.intensity *= i ? 0.6 : 1 - 0.85 * under;                    // a device without shadows: the light itself goes
    g.scene.environmentIntensity = i ? 0.36 : lerp(lerp(S.keep.env, 0.68, sign), 0.36, under);
    const grey = i ? 1 - home : lerp(0.32 * sign, 1, under); g.motes.air.visible = false; g.motes.cloud.visible = i === 0 && under < 0.5; L.sat = lerp(K.sat ?? 1, 0.42, grey); L.contrast = lerp(K.contrast ?? 1, 1.10, grey); L.tint = [lerp(1, 0.93, grey), 1, lerp(1, 1.07, grey)]; L.shafts = (K.shafts ?? 1) * (1 - under); L.exposure = (K.exposure ?? 0.8) * (i ? 1.12 : 1);
    S.rim.setRGB(0.62, 0.44, 0.25).multiplyScalar(1 - 0.8 * under); S.rimDir.copy(SUN);
    // ---- the shadow of its bow comes over the land. The lid hangs forty metres up, so it is moved along the light by as much
    { const edge = i ? 600 : bow - 203, up = 42; S.lid.position.copy(S.p0).addScaledVector(F, edge); S.lid.position.y = S.p0.y + up; S.lid.position.x += SUN.x / SUN.y * up; S.lid.position.z += SUN.z / SUN.y * up; }
    // ---- the ray: it searches the field, finds the road, comes, and holds him. When he is gone it stays where he was
    const on = smooth(3.40, 3.55, t); S.ray.visible = on > 0; S.low.visible = false; S.lens.material.color.setRGB(11, 13, 14).multiplyScalar(Math.max(on, 0.004));
    if (S.ray.visible) {
      const k = clamp((t - 3.4) / (CUT[1] - 3.4)), u = smooth(CUT[1] - 0.15, HIT + 0.22, t), T = Math.min(t, SWALLOW + 0.1), back = i < 2 ? lerp(94, 22, 0.35 * k + 0.65 * smooth(0, 1, k)) : lerp(22, 0.2, u), side = i < 2 ? 22 * Math.cos(k * 6.4) * (1 - smooth(0.30, 0.8, k)) + 0.3 : 0.35; c.at(metre(T) - back, side, 0, _a); S.ship.updateMatrixWorld(); _b.set(0, 14, WELL).applyMatrix4(S.ship.matrixWorld); _c.copy(_b).sub(_a); const l = _c.length(); _c.multiplyScalar(1 / l);
      S.ray.position.copy(_a).addScaledVector(_c, -10); S.ray.quaternion.setFromUnitVectors(_y, _c); const w = lerp(6, 3.7, smooth(HIT, HIT + 0.6, t)), eye = smooth(HIT - 0.12, HIT + 0.25, t); S.ray.scale.set(w, l + 10, w); S.k.value.set(lerp(9, 2.4, eye), lerp(10.5, 2.8, eye), lerp(11.5, 3.0, eye)).multiplyScalar(on * (0.75 * smooth(TURN + 1.06, TURN + 0.60, t) + 0.25 * smooth(TURN + 1.45, TURN + 1.10, t))).max(_b.set(1, 1, 1)); S.glow.value = 0.55 * on * lerp(1, 0.5, smooth(SWALLOW + 0.2, LAND, t)); S.foot.value = _a.y;
      const off = smooth(TURN + 1.45, TURN + 0.9, t); S.low.visible = eye > 0 && off > 0; S.low.position.copy(_a); S.low.position.y -= 3; S.low.scale.set(w * 1.52, 3.7, w * 1.52); S.kLow.value.set(1, 1, 1).lerp(_b.set(3.9, 3.9, 4.0), eye * off); const near = smooth(60, 12, back) * on; S.rim.lerp(_col.setRGB(0.30, 0.36, 0.40), near); S.rimDir.copy(F).multiplyScalar(-1).add(_y).normalize();
    }
  },
  cues: [[0, 'ship', { len: 10.5, gain: 0.9 }], [0.62, 'drop', { gain: 0.8 }], [2.9, 'breathin', {}], [3.40, 'beam', { len: 5.1 }], [4.2, 'heart', { len: 1.5 }], [HIT - 0.05, 'riser', { len: SWALLOW - HIT + 0.35, gain: 0.8 }], [SWALLOW - 0.02, 'drop', { gain: 0.9 }], [LAND, 'land', { size: 1 }]],
  music: [[0, 'awe'], [3.4, 'chase']],
  shots: [
    { to: CUT[0], cam(c) { c.at(1165.2, -3.6, 0.62, c.p); c.at(1190, 11.5, lerp(9, 14, smooth(0.05, 1, c.k)) + (c.tall ? 5 : 0), c.l); c.f = 62; c.hand = 0.25; } },
    { to: CUT[1], cam(c) { const k = smooth(0.12, 1, c.k); c.me(lerp(0.8, 0.15, k), lerp(0.62, 0.9, k), lerp(4.6, 8.6, k), c.p); c.me(lerp(-0.4, 0.1, k), lerp(2.9, c.tall ? 2.4 : 1.9, k), lerp(-4, 0, k), c.l); c.f = lerp(58, 33, k); c.shake = 0.005 * k; c.blur = 0.3 * k; } },
    { cam(c, S, t) {
      const up = lift(t), e = done(t), a = angle(t), rise = smooth(HIT + 0.05, SWALLOW - 0.35, t), down = smooth(SWALLOW + 0.05, LAND + 0.2, t), r = lerp(lerp(14, 6.2, smooth(CUT[1] - 0.3, HIT + 0.75, t)), c.tall ? 7.4 : 6.1, down);
      c.me(r * Math.sin(a), lerp(lerp(3.0, HIGH + 2.6, rise), lerp(1.15, 2.4, smooth(0.35, 1, e)), down), r * Math.cos(a), c.p);
      c.me(0, up + lerp(lerp(1.3, 0.2, rise), lerp(1.6, 1.1, smooth(0.2, 0.6, e)), down), (c.tall ? 1.5 : 3) * smooth(0.4, 1, e), c.l); c.f = lerp(lerp(40, c.tall ? 42 : 50, rise), 50, down); c.low = 0.4; c.shake = 0.010 * smooth(HIT - 0.2, HIT + 0.1, t) * (1 - down) + 0.05 * Math.exp(-Math.max(0, t - LAND) * 7) * (t > LAND);
    } },
  ],
}];
const _col = new THREE.Color();
function v0(S) { S.ship.visible = true; S.ray.visible = S.lid.visible = S.birds.visible = true; }

