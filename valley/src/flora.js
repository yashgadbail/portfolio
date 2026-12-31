// Everything that grows, and the fences and lanterns along the road.
import * as THREE from 'three';
import { hidden } from './cull.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Scatter } from './scatter.js';
import { TINT } from './ground.js';
import { material, tex, SUN } from './look.js';
import { FENCES } from './ways.js';
import { fenceGeometry, fenceMaterial, postGeometry } from './fence.js';
import { at, crop, height, lakeD, roadDist, slopeAt, STEPS, MILLS, HALF } from './land.js';
import { rng, vnoise, smooth, clamp } from './noise.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
let thinner = null; MeshoptSimplifier.ready.then(() => { thinner = MeshoptSimplifier; }).catch(() => {});       // long ready when the models have arrived; without it the full models are used

const std = (p) => new THREE.MeshStandardMaterial({ roughness: 0.62, side: 2, ...p });
const v = new THREE.Vector3();

/** where the trees stand; the ground needs this first, for their shade */
export function plantTrees() {
  const R = rng(77), list = [], ok = (x, z, gap) => list.every((t) => Math.hypot(t.x - x, t.z - z) > gap + t.r * 0.6);
  const add = (kind, x, z, s) => { const b = { oak: [4.6, 9.5], blossom: [3.8, 6.4], poplar: [1.6, 13] }[kind]; list.push({ kind, x, z, y: height(x, z) - 0.15, s, turn: R() * 6.28, r: b[0] * s, h: b[1] * s }); };
  // the blossom avenue on the far shore of the lake
  for (let s = 760; s < 1010; s += 9.5) for (const side of [-1, 1]) { at(s + R() * 3, side * (6.2 + R() * 1.6), v); if (lakeD(v.x, v.z) > 1.03) add('blossom', v.x, v.z, 0.9 + R() * 0.35); }
  // single big oaks beside the road, never in front of the first view
  for (const [s, side, k] of [[150, -9, 1.25], [232, 8.5, 1.1], [420, 10, 1.3], [556, -9, 1.15], [642, 9, 1.0], [1120, 9, 1.2], [1236, -10, 1.3], [1390, 9, 1.15], [1530, -9, 1.2], [1660, 10, 1.25], [1742, -9.5, 1.1]]) { at(s, side, v); add('oak', v.x, v.z, k); }
  // a row of poplars marching over the hill, and copses on the slopes
  for (let i = 0; i < 22; i++) add('poplar', 214 + i * 7.5, -96 - i * 5.2 + R() * 1.5, 0.9 + R() * 0.35);
  for (let i = 0; i < 16; i++) add('poplar', -330 - i * 3, 20 + i * 8 + R() * 2, 0.9 + R() * 0.3);
  for (let i = 0; i < 9000 && list.length < 1500; i++) {
    const a = R() * 6.283, d = 60 + 630 * Math.sqrt(R()), x = -20 + Math.cos(a) * d, z = -170 + Math.sin(a) * d; if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20) continue;
    const c = crop(x, z), wood = smooth(-0.02, 0.3, vnoise(x * 0.008 + 20, z * 0.008 - 4)) * (0.25 + 0.75 * smooth(230, 420, c.far));
    if (c.lake < 1.1 || c.d < 11 || c.sun > 0.5 || c.lavender > 0.4 || c.sl > 0.75 || R() > wood) continue;
    if (MILLS.some((m) => Math.hypot(m.x - x, m.z - z) < 22) || (Math.abs(x) < 60 && z > -190 && z < 90)) continue;
    const kind = R() < 0.14 ? 'poplar' : 'oak', s = 0.75 + R() * 0.6; if (ok(x, z, kind === 'oak' ? 5.4 * s : 2.6)) add(kind, x, z, s);
  }
  return list;
}

function clump(blades, segs, spread, width, seed, tall = 1) {
  const R = rng(seed), P = [], Nn = [], C = [], I = [];
  for (let b = 0; b < blades; b++) {
    const a = R() * 6.283, r = spread * Math.sqrt(R()), x = Math.cos(a) * r, z = Math.sin(a) * r, h = (0.55 + 0.6 * R()) * tall, f = R() * 6.283, lean = 0.12 + 0.5 * R(), w = width * (0.7 + 0.6 * R()), n0 = P.length / 3, tone = 0.8 + 0.4 * R();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, y = h * (t - 0.18 * lean * t * t), out = lean * h * t * t, cx = x + Math.cos(f) * out, cz = z + Math.sin(f) * out, k = w * (1 - t ** 1.7) * 0.5 + (i === segs ? 0 : w * 0.1), sx = -Math.sin(f), sz = Math.cos(f);
      for (const e of i === segs ? [0] : [-1, 1]) { P.push(cx + sx * k * e, y, cz + sz * k * e); const nx = Math.cos(f) * -0.55 + sx * e * 0.35, nz = Math.sin(f) * -0.55 + sz * e * 0.35; Nn.push(nx, 0.85, nz); C.push(tone, t, R(), t * t); }
      if (i) { const n = n0 + (i - 1) * 2; if (i === segs) I.push(n, n + 1, n + 2); else I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}

const one = (root, name) => { let m; root.traverse((x) => { if (x.name === name) m = x; }); if (!m) throw new Error('no mesh ' + name); if (m.isMesh) return { geo: m.geometry, names: [m.material.name] }; const gs = m.children.map((c) => { const g = c.geometry.clone(); for (const k in g.attributes) if (g.attributes[k].isInterleavedBufferAttribute) g.setAttribute(k, g.attributes[k].clone()); return g; }); return { geo: mergeGeometries(gs, true), names: m.children.map((c) => c.material.name) }; };

export class Flora {
  constructor(scene, M, trees) {
    const stand = 'transformed = turnY(position*iA.w, iB.x) + iA.xyz;', S = (this.sets = {});
    // ---- sunflowers: they look to the sun, until somebody rides by
    const facing = Math.atan2(-SUN.x, -SUN.z);
    const sunPars = `varying float vNear; float faceTurn(){ float d = distance(iA.xz, uRider.xz), k = smoothstep(13.0, 4.5, d); vec2 r = uRider.xz-iA.xz; float want = atan(-r.x, -r.y), a = iB.x, df = mod(want-a+9.42478, 6.28319)-3.14159; return a+df*k*0.85; }`;
    const sunSway = `{ float w = color.a, g = gust(iA.xz); vec3 q = position; float d = distance(iA.xz, uRider.xz); vNear = smoothstep(16.0, 2.5, d);
      q.xz *= 1.0+0.45*iB.z*smoothstep(0.95, 0.60, w)*smoothstep(0.08, 0.20, w); q.y -= w*0.05*g; q = turnY(q*iA.w, faceTurn()); float ph = iB.y*6.283; vec3 push = normalize(vec3(iA.x-uRider.x, 0.001, iA.z-uRider.z));
      q.xz += uWind.xz*w*w*(0.16*g+0.05*sin(uTime*2.1+ph)*g) + vec2(sin(uTime*1.3+ph), cos(uTime*1.1+ph))*0.018*w; q.xz += push.xz*w*0.16*smoothstep(3.2, 1.2, d); { float tr = trail(iA.xz); if (tr > 0.004){ float an = iB.y*6.283; q.xz += vec2(cos(an), sin(an))*max(q.y,0.0)*0.62*tr; q.y *= 1.0-0.86*tr; } } transformed = q + iA.xyz; }`;
    const petal = { color: `{ float yel = smoothstep(0.10, 0.45, diffuseColor.r-diffuseColor.b*2.0)*smoothstep(0.35, 0.60, diffuseColor.r/(diffuseColor.g+0.02)*0.5); vYel = yel; diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.94))*mix(vec3(1.0), vec3(0.96,1.02,0.55), yel); diffuseColor.a = 1.0; }`, fragPars: 'varying float vNear; uniform float uGlow; float vYel;', glow: 'totalEmissiveRadiance += vec3(1.0,0.55,0.08)*diffuseColor.rgb*vYel*vNear*uGlow;' };
    const sm = () => std({ vertexColors: true, roughness: 0.55 });
    const sun = [0, 1, 2].map((i) => one(M.sunflower, `sunflower_${i}`).geo), simple = farFlower(6, 1), petals = farFlower(9, 1), dot = farFlower(5, 0), light = scene.children.find((o) => o.isSunLight) ?? null;
    const s0 = fewer(sun[0], 5200, 0.006), s00 = fewer(sun[0], 2400, 0.02), s1 = fewer(sun[1], 1000, 0.02), s3 = fewer(sun[1], 270, 0.03), s4 = fewer(sun[2], 150, 0.03), dim = fewer(sun[2], 88, 0.05); this.steps = [sun[0], s0, s00, sun[1], s1, s3, s4, dim, petals, simple, dot].map((g) => g.index.count / 3);
    S.sun = new Scatter(scene, {
      name: 'sunflower', sun: light, soft: [[0, 1, 1], [26, 1, 1], [60, 0.74, 1.05], [105, 0.44, 1.17], [200, 0.37, 1.22], [330, 0.30, 1.28]], shade: [{ geo: sun[2], from: -1, far: 11, cast: 0, keep: 1, max: 1500 }, { geo: dim, from: 11, far: 60, cast: 0, keep: 1, max: 7000 }, { geo: simple, from: -1, far: 100, cast: 1, keep: 0.6, max: 14000 }], cell: 10, seed: 4, bound: 2.4, extraPars: sunPars, sway: sunSway, normal: 'objectNormal = turnY(objectNormal, faceTurn());',
      lods: [[sun[0], 2.2, 200, 0.95], [s0, 4.2, 400, 0.95], [s00, 7.4, 1200, 0.95], [sun[1], 11.5, 2000, 0.95], [s1, 17, 3500, 0.95], [s3, 27, 7000, 0.95], [s4, 36, 8000, 0.85], [dim, 52, 14000, 0.85], [petals, 85, 26000, 0.75], [simple, 125, 40000, 0.7], [dot, 330, 90000, 0.7]].map(([geo, far, max, trans]) => ({ geo, mat: sm(), far, keep: 1, max, trans, ...petal })),
      fill: (R, x0, z0, c, push) => { const g = 0.68, n = Math.round(c / g); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = (i * 7 + j * 3) % n, b = (j * 7 + i * 5) % n, x = x0 + (a + 0.15 + R() * 0.7) * g, z = z0 + (b + 0.15 + R() * 0.7) * g; const k = crop(x, z); if (k.sun < 0.25 + R() * 0.5) continue; const edge = smooth(3.3, 7, k.d); push(x, k.h - 0.04, z, (0.74 + R() * 0.34) * (0.80 + 0.2 * edge), facing + (R() - 0.5) * 1.1); } },
    });
    // ---- grass
    const blade = `{ float t = color.a, g = gust(iA.xz), ph = iB.y*6.283; vec3 q = turnY(position*iA.w, iB.x); float d = distance(iA.xz, uRider.xz);
      q.xz += uWind.xz*t*(0.26*g+0.05*sin(uTime*3.1+ph+iA.x))*iA.w; q.xz += normalize(iA.xz-uRider.xz+0.001)*t*0.22*smoothstep(1.3, 0.35, d); q.y -= t*0.09*g*iA.w; { float tr = trail(iA.xz); if (tr > 0.004){ float an = iB.y*6.283; q.xz += vec2(cos(an), sin(an))*max(q.y,0.0)*0.62*tr; q.y *= 1.0-0.62*tr; } } transformed = q + iA.xyz; vW2 = iA.xz; vT = vec3(color.r, color.g, iB.z); }`;
    const gc = { key: 'g', fragPars: `varying vec2 vW2; varying vec3 vT; ${TINT}`, color: `{ vec3 g = meadow(vW2); g = mix(g, vec3(0.52,0.44,0.17), smoothstep(0.80,1.0,vT.x)*0.5*vT.y); diffuseColor.rgb = g*mix(0.40, 1.85, pow(max(vT.y, 0.0), 0.8))*vT.x*mix(1.0,0.8,vT.z); }` };
    const gm = () => std({ roughness: 0.75, vertexColors: true });
    S.grass = new Scatter(scene, {
      name: 'grass', cell: 6, seed: 9, bound: 1, extraPars: 'varying vec2 vW2; varying vec3 vT;', sway: blade, normal: 'objectNormal = normalize(mix(turnY(objectNormal, iB.x), vec3(0.0,1.0,0.0), 0.55));',
      lods: [{ geo: clump(30, 3, 0.34, 0.013, 1), mat: gm(), far: 13, keep: 1, max: 6000, trans: 0.6, ...gc }, { geo: clump(14, 2, 0.36, 0.024, 2), mat: gm(), far: 38, keep: 0.8, grow: 1.05, max: 22000, trans: 0.6, ...gc }, { geo: clump(8, 1, 0.55, 0.075, 3), mat: gm(), far: 105, keep: 0.30, grow: 1.25, max: 40000, trans: 0.5, ...gc }],
      fill: (R, x0, z0, c, push) => { const n = 190; for (let i = 0; i < n; i++) { const x = x0 + R() * c, z = z0 + R() * c, d = roadDist(x, z); if (d < 1.75 + R() * 0.5) continue; const k = crop(x, z); if (k.h < 0.35 || k.sl > 0.85) continue; const inside = Math.max(k.sun, k.lavender * 0.9) * smooth(4.5, 7, k.d); if (R() < inside * 0.72) continue; const verge = Math.exp(-((d - 3.1) ** 2) / 1.4); push(x, k.h - 0.03, z, 0.26 + 0.20 * R() + 0.16 * verge + 0.12 * smooth(-0.1, 0.5, vnoise(x * 0.09, z * 0.09)) - inside * 0.08, R() * 6.28, R()); } },
    });
    // ---- turf: short, thick grass between the tall blades, so that close by the ground is never bare
    S.turf = new Scatter(scene, {
      name: 'turf', cell: 4, seed: 14, bound: 0.8, extraPars: 'varying vec2 vW2; varying vec3 vT;', sway: blade, normal: 'objectNormal = normalize(mix(turnY(objectNormal, iB.x), vec3(0.0,1.0,0.0), 0.70));',
      lods: [{ geo: clump(34, 2, 1.55, 0.060, 5), mat: gm(), far: 8, keep: 1, max: 3000, trans: 0.6, ...gc }, { geo: clump(20, 1, 1.65, 0.105, 6), mat: gm(), far: 20, keep: 1, max: 9000, trans: 0.6, ...gc }, { geo: clump(11, 1, 1.9, 0.21, 7), mat: gm(), far: 44, keep: 0.62, grow: 1.12, max: 18000, trans: 0.5, ...gc }],
      fill: (R, x0, z0, c, push) => { for (let i = 0; i < 170; i++) { const x = x0 + R() * c, z = z0 + R() * c, d = roadDist(x, z); if (d < 1.42 + R() * 0.55) continue; const k = crop(x, z); if (k.h < 0.4 || k.sl > 0.8) continue; const inside = Math.max(k.sun, k.lavender) * smooth(3.4, 5, k.d); if (R() < inside * 0.8) continue; push(x, k.h - 0.012, z, (0.085 + 0.075 * R()) * (0.7 + 0.3 * smooth(1.4, 2.4, d)), R() * 6.28, R() * 0.7); } },
    });
    // ---- wild flowers in loose drifts along the verges and over the meadows
    const wildSway = `{ float g = gust(iA.xz), t = position.y*2.2; vec3 q = turnY(position*iA.w, iB.x); q.xz += uWind.xz*t*(0.07*g+0.02*sin(uTime*3.7+iB.y*6.283)); { float tr = trail(iA.xz); if (tr > 0.004){ float an = iB.y*6.283; q.xz += vec2(cos(an), sin(an))*max(q.y,0.0)*0.62*tr; q.y *= 1.0-0.70*tr; } } transformed = q + iA.xyz; }`;
    const wm = () => std({ vertexColors: true, roughness: 0.6 });
    const drift = (name, seed, want, sz, max, far = 1) => {
      S[name] = new Scatter(scene, { name, cell: 8, seed, bound: 1, sway: wildSway, lods: [0, 1, 2].map((i) => ({ geo: one(M.wild, `${name}_${i}`).geo, mat: wm(), far: [7, 22, 85 * far][i], keep: [1, 1, 0.75][i], grow: [1, 1, 1.35][i], max: max * [0.3, 1, 2][i], trans: 0.8 })), fill: (R, x0, z0, c, push) => { const n = name === 'lavender' ? 150 : 130; for (let i = 0; i < n; i++) { const x = x0 + R() * c, z = z0 + R() * c, k = crop(x, z); if (k.d < 2.1 || k.h < 0.5 || k.sl > 0.6) continue; if (R() < want(x, z, k)) push(x, k.h - 0.02, z, sz * (0.75 + 0.5 * R()), R() * 6.28); } } });
    };
    const verge = (k, a, b) => smooth(2.0, 2.5, k.d) * (1 - smooth(a, b, k.d));
    drift('poppy', 21, (x, z, k) => (0.62 * verge(k, 4.2, 7) + 0.20 * (1 - k.sun)) * smooth(0.12, 0.42, vnoise(x * 0.055 + 4, z * 0.055)), 1.15, 5000);
    drift('daisy', 22, (x, z, k) => (0.85 * verge(k, 3.8, 6.5) + 0.32 * (1 - k.sun)) * smooth(0.0, 0.35, vnoise(x * 0.07 - 9, z * 0.07 + 2)), 1.2, 6000);
    drift('lavender', 23, (x, z, k) => (k.lavender > 0.4 ? (Math.abs(((x * 0.8 + z * 0.6) / 1.5) % 1) < 0.45 ? 1 : 0) : 0.35 * verge(k, 4.0, 6) * smooth(0.25, 0.5, vnoise(x * 0.05, z * 0.05 + 30))), 1.35, 9000, 1.6);
    // ---- trees
    const lists = {}; for (const t of trees) (lists[t.kind] ??= []).push(t);
    const treeSway = `{ float g = gust(iA.xz), h = position.y*0.1, ph = dot(position, vec3(3.1,2.3,4.7))+iB.y*9.0; vec3 q = position; q += vec3(sin(uTime*2.3+ph), sin(uTime*1.9+ph*1.3)*0.6, cos(uTime*2.1+ph))*0.018*g*smoothstep(1.0,4.0,length(position.xz)+position.y*0.3); q = turnY(q*iA.w, iB.x); q.xz += uWind.xz*h*h*0.16*g; transformed = q + iA.xyz; }`;
    for (const kind of ['oak', 'blossom', 'poplar']) {
      const L = [0, 1, 2].map((i) => tidy(one(M[kind], `${kind}_${i}`))); L.push(sparse(L[2], 4, 1.95), sparse(L[2], 9, 2.85)); const cell = 40, by = new Map();
      for (const t of lists[kind] ?? []) { const k = Math.floor(t.x / cell) + ',' + Math.floor(t.z / cell); (by.get(k) ?? by.set(k, []).get(k)).push(t); }
      const mats = (l) => l.names.map((n) => { const m = n === 'bark' ? new THREE.MeshStandardMaterial({ map: tex('bark', 1.4), normalMap: tex('bark_n', 1.4), roughnessMap: tex('bark_r', 1.4), roughness: 1, vertexColors: true }) : std({ vertexColors: true, roughness: 0.7, map: tex('twig'), alphaTest: 0.42, alphaToCoverage: true }); m.userData = { key: n, trans: n === 'leaf' ? 0.85 : 0, color: n === 'leaf' ? `{ vec2 px = fwidth(vMapUv)*1024.0; diffuseColor.a *= 1.0 + 0.30*clamp(log2(max(max(px.x, px.y), 1.0)), 0.0, 4.0); } diffuseColor.rgb *= 2.4*${kind === 'blossom' ? 'vec3(1.25,1.15,1.2)' : 'vec3(1.32,1.18,1.20)'};` : '' }; return m; });
      S[kind] = new Scatter(scene, { name: kind, cell, seed: 1, bound: 13, sway: treeSway, reflect: true, lods: L.map((l, i) => ({ geo: l.geo, mat: mats(l), far: [kind === 'poplar' ? 30 : 17, 110, 230, 400, 900][i], mirror: i > 2, keep: 1, max: [60, 260, 700, 1200, 1600][i] })), shade: [{ geo: wooden(L[1]), cut: tex('twig'), far: 45, keep: 1, max: 60 }, { geo: wooden(L[2]), cut: tex('twig'), far: 170, keep: 1, max: 260 }], fill: (R, x0, z0, c, push) => { for (const t of by.get(Math.round(x0 / cell) + ',' + Math.round(z0 / cell)) ?? []) push(t.x, t.y, t.z, t.s, t.turn); } });
    }
    // ---- mossy stones, fence rails and lantern posts: placed once
    const R = rng(5), fixed = (geo, mat, list, tilt = 0) => { const m = new THREE.InstancedMesh(geo, mat, list.length), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'); list.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().compose(v.set(p[0], p[1], p[2]), q.setFromEuler(e.set(p[5] ?? 0, p[4], tilt)), new THREE.Vector3(p[3], p[3], p[3])))); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
    const stones = [[], [], [], [], [], []];
    for (let i = 0; i < 2600; i++) { const s = R() * STEPS, side = (R() < 0.5 ? -1 : 1) * (2.6 + R() ** 2 * 26); at(s, side, v); const x = v.x, z = v.z, k = crop(x, z); if (k.d < 2.4 || (k.sun > 0.4 && k.d > 4.5) || (k.h < 0.2 ? R() < 0.2 : R() < 0.72)) continue; const sz = (0.16 + 0.75 * R() ** 5) * (k.h < 0.8 ? 1.8 : 1); if (k.d - sz * 1.2 < 2.2 || s > 896 && s < 1034 && Math.abs(side) < 6 && sz > 0.2) continue;      /* room for the horses under the blossoms */  stones[i % 6].push([x, k.h - sz * 0.16, z, sz, R() * 6.28]); }
    this.stones = []; const loose = (geo, mat, list) => { const m = fixed(geo, mat, list); m.frustumCulled = false; const o = { m, all: m.instanceMatrix.array.slice(), n: list.length, seen: 0, near: 0 }; m.onBeforeRender = () => { m.count = o.seen; }; m.onBeforeShadow = () => { m.count = o.near; }; this.stones.push(o); };
    stones.forEach((l, i) => { const near = one(M.rocks, `rock${i}_1`), big = one(M.rocks, `rock${i}_0`); loose(near.geo, material('scan', false), l.filter((p) => p[3] < 0.34)); const b = l.filter((p) => p[3] >= 0.34); if (b.length) loose(big.geo, material('scan', false), b); });
    const rails = []; for (const [a, b, side] of FENCES) for (let s = a; s < b; ) { at(s, side, v); const x = v.x, z = v.z, y = height(x, z); let e = s + 2.2; for (let n = 0; n < 30; n++) { at(e, side, v); if (Math.hypot(v.x - x, v.z - z) >= 2.56) break; e += 0.04; } rails.push([x, y, z, 1, Math.atan2(-(v.z - z), v.x - x), 0, Math.atan2(height(v.x, v.z) - y, 2.56)]); s = e; }
    const lg = one(M.props, 'lamp'), mt = (l) => l.names.map((n) => material(n, true, { wood: 1.1, stone: 1.6 }));
    const fm = new THREE.InstancedMesh(fenceGeometry(), fenceMaterial(), rails.length), m4 = new THREE.Matrix4(), sh = new THREE.Matrix4(); rails.forEach((r, i) => { m4.makeRotationY(r[4]).setPosition(r[0], r[1], r[2]); sh.identity(); sh.elements[1] = Math.tan(r[6]); fm.setMatrixAt(i, m4.multiply(sh)); }); fm.castShadow = fm.receiveShadow = true; fm.frustumCulled = false; scene.add(fm); this.rails = { m: fm, all: fm.instanceMatrix.array.slice(), n: rails.length, seen: 0, near: 0 }; fm.onBeforeRender = () => { fm.count = this.rails.seen; }; fm.onBeforeShadow = () => { fm.count = this.rails.near; };
    const posts = []; for (let s = 52; s < STEPS; s += 74) { const side = (Math.round(s / 74) % 2 ? 1 : -1) * 2.75; at(s, side, v); posts.push([v.x, height(v.x, v.z), v.z, 1, v.heading + (side > 0 ? Math.PI / 2 : -Math.PI / 2)]); } { const g = lg.geo, I = [], o = g.clone(); o.clearGroups(); g.groups.forEach((q, k) => { if (lg.names[k] === 'wood') return; const a = I.length; for (let i = q.start; i < q.start + q.count; i++) I.push(g.index.getX(i)); o.addGroup(a, I.length - a, k); }); o.setIndex(I); fixed(o, mt(lg), posts); fixed(postGeometry(), fenceMaterial(), posts); } this.posts = posts;
  }
  /** only the stones that can be seen; the ones close by come first, because only those throw a shadow */
  sift(cam, frustum, lod) {
    const p = cam.position, far = (120 * lod) ** 2, near = (26 * Math.sqrt(lod)) ** 2, ball = (this.ball ??= new THREE.Sphere(new THREE.Vector3(), 1.6)), late = (this.late ??= []);
    for (const o of this.stones) { const A = o.m.instanceMatrix.array, S = o.all; let w = 0; late.length = 0; const put = (k) => { for (let c = 0; c < 16; c++) A[w * 16 + c] = S[k + c]; w++; };
      for (let i = 0; i < o.n; i++) { const k = i * 16, d = (S[k + 12] - p.x) ** 2 + (S[k + 14] - p.z) ** 2; if (d > far) continue; if (d < near) { put(k); continue; } ball.center.set(S[k + 12], S[k + 13], S[k + 14]); if (frustum.intersectsSphere(ball) && !hidden(S[k + 12], S[k + 14], 1.6, S[k + 13] + 1.6)) late.push(k); }
      o.near = w; late.forEach(put); o.seen = w; o.m.count = w; o.m.visible = w > 0; const at = o.m.instanceMatrix; at.clearUpdateRanges(); at.addUpdateRange(0, w * 16); at.needsUpdate = true; }
  }
  /** and only the fences that can be seen; from 60 metres on they throw no shadow anybody could make out */
  fence(cam, frustum) {
    const o = this.rails, A = o.m.instanceMatrix.array, S = o.all, p = cam.position, ball = this.ball, late = this.late; let w = 0; late.length = 0; const put = (k) => { for (let c = 0; c < 16; c++) A[w * 16 + c] = S[k + c]; w++; };
    for (let i = 0; i < o.n; i++) { const k = i * 16, d = (S[k + 12] - p.x) ** 2 + (S[k + 14] - p.z) ** 2; if (d > 390 ** 2) continue; ball.center.set(S[k + 12], S[k + 13] + 0.6, S[k + 14]); ball.radius = 6; const seen = frustum.intersectsSphere(ball) && !hidden(S[k + 12], S[k + 14], 2.8, S[k + 13] + 1.6); if (seen && d < 70 * 70) put(k); else if (seen) late.push(k); }
    ball.radius = 1.6; o.near = w; late.forEach(put); o.seen = w; o.m.count = w; o.m.visible = w > 0; const at = o.m.instanceMatrix; at.clearUpdateRanges(); at.addUpdateRange(0, w * 16); at.needsUpdate = true;
  }
  /** while he is in another world: what he will see when he comes back grows now, a millisecond at a time. `places`: metres along the road */
  ahead(places) { const G = (this.grown ??= new Set()); for (const s of places) { if (G.has(s)) continue; at(s, 0, v); const x = v.x, z = v.z, until = performance.now() + 1.2; for (const k in this.sets) if (!this.sets[k].ahead(x, z, until)) return; G.add(s); } }
  update(cam, frustum, q, lod = 1) {
    this.sift(cam, frustum, lod); this.fence(cam, frustum); const S = this.sets, w = (this.wide ??= { f: new THREE.Frustum(), m: new THREE.Matrix4(), at: new THREE.Vector3(1e9, 0, 0), q: new THREE.Quaternion(), turn: 0, warm: 0 });
    // flowers in one picture, grass in the next, for a view a little wider than the real one. When the camera jumps, everything at once
    const far = w.at.distanceToSquared(cam.position), jump = far > 1.2 || Math.abs(w.q.dot(cam.quaternion)) < 0.9996 || w.lod !== lod || w.density !== q; w.at.copy(cam.position); w.q.copy(cam.quaternion); w.lod = lod; w.density = q; w.turn ^= 1;
    w.m.copy(cam.projectionMatrix); for (let i = 0; i < 16; i += 4) { w.m.elements[i] *= 0.93; w.m.elements[i + 1] *= 0.93; } w.f.setFromProjectionMatrix(w.m.multiply(cam.matrixWorldInverse)); if (jump) w.warm = 3; else if (w.warm > 0) w.warm--; if (far > 900) w.lots = 24; else if (w.lots > 0) w.lots--;
    for (const k in S) {
      if (k === 'turf' && lod < 0.75) { if (!this.bare) { this.bare = true; for (const m of S.turf.meshes) { m.visible = false; m.geometry.instanceCount = 0; } } continue; } if (k === 'turf') this.bare = false;
      const tree = k === 'oak' || k === 'poplar' || k === 'blossom'; if (!tree && !w.warm && (k === 'sun') !== !!w.turn) continue;
      S[k].scale = lod; S[k].lots = w.lots > 0; S[k].update(cam, tree ? frustum : w.f, k === 'grass' || k === 'turf' ? q : k === 'sun' ? Math.sqrt(q) : 1);
    }
  }
}

/** the same shape for the shadow map, its wood marked so that only the leaves are cut out */
function wooden(l) { const g = l.geo.clone(), u = g.attributes.uv; if (g.groups.length) g.groups.forEach((q, k) => { if (l.names[k] === 'bark') for (let i = q.start; i < q.start + q.count; i++) u.setX(g.index.getX(i), -5); }); return g; }

/** sprigs that lost their twig when the scan was thinned hang in the air beside the crown: they go */
function tidy(l) {
  const g = l.geo; if (!g.index) return l; const ix = g.index.array, P = g.attributes.position, k0 = l.names.indexOf('leaf'), G = g.groups.length ? g.groups : [{ start: 0, count: ix.length, materialIndex: 0 }], Q = G.find((_, i) => (G.length > 1 ? i === k0 : true)); if (!Q) return l;
  const up = new Int32Array(P.count).map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = Q.start; i < Q.start + Q.count; i += 3) { up[top(ix[i])] = top(ix[i + 1]); up[top(ix[i + 1])] = top(ix[i + 2]); }
  // leaves within a hand's breadth of each other belong together
  const S = 0.15, by = new Map(), seen = new Uint8Array(P.count); for (let i = Q.start; i < Q.start + Q.count; i++) { const a = ix[i]; if (seen[a]) continue; seen[a] = 1; const k = Math.floor(P.getX(a) / S) + ',' + Math.floor(P.getY(a) / S) + ',' + Math.floor(P.getZ(a) / S), o = by.get(k); if (o === undefined) by.set(k, a); else up[top(a)] = top(o); }
  for (const [k, a] of by) { const [x, y, z] = k.split(',').map(Number); for (const [i, j, h] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, -1, 0], [1, 0, -1], [0, 1, -1]]) { const o = by.get((x + i) + ',' + (y + j) + ',' + (z + h)); if (o !== undefined) up[top(a)] = top(o); } }
  const size = new Map(); for (let i = Q.start; i < Q.start + Q.count; i += 3) { const t = top(ix[i]); size.set(t, (size.get(t) ?? 0) + 1); } const least = Q.count / 3 * 0.02, I = [], out = g.clone(); out.clearGroups(); let gone = 0;
  G.forEach((q) => { const s = I.length; for (let i = q.start; i < q.start + q.count; i += 3) { if (q === Q && size.get(top(ix[i])) < least) { gone++; continue; } I.push(ix[i], ix[i + 1], ix[i + 2]); } if (g.groups.length) out.addGroup(s, I.length - s, q.materialIndex); }); out.setIndex(I); (window.__tidy ??= []).push([gone, Q.count / 3, size.size]); return { ...l, geo: out };
}
/** the same tree with every `n`th leaf, each one larger: for the far hillsides */
function sparse(l, n, grow) {
  const g = l.geo, ix = g.index.array, P = g.attributes.position, up = new Int32Array(P.count).map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, leaf = g.groups.length ? g.groups.filter((_, i) => l.names[i] === 'leaf') : [{ start: 0, count: ix.length }], o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k].clone());
  for (const q of leaf) for (let i = q.start; i < q.start + q.count; i += 3) { up[top(ix[i])] = top(ix[i + 1]); up[top(ix[i + 1])] = top(ix[i + 2]); }
  const mid = new Map(); for (const q of leaf) { const seen = new Set(); for (let i = q.start; i < q.start + q.count; i++) { const a = ix[i]; if (seen.has(a)) continue; seen.add(a); const t = top(a), m = mid.get(t) ?? [0, 0, 0, 0, mid.size]; m[0] += P.getX(a); m[1] += P.getY(a); m[2] += P.getZ(a); m[3]++; mid.set(t, m); } for (const a of seen) { const m = mid.get(top(a)); o.attributes.position.setXYZ(a, m[0] / m[3] + (P.getX(a) - m[0] / m[3]) * grow, m[1] / m[3] + (P.getY(a) - m[1] / m[3]) * grow, m[2] / m[3] + (P.getZ(a) - m[2] / m[3]) * grow); } }
  const I = []; (g.groups.length ? g.groups : [{ start: 0, count: ix.length, materialIndex: 0 }]).forEach((q, k) => { const s = I.length, isLeaf = !g.groups.length || l.names[k] === 'leaf'; for (let i = q.start; i < q.start + q.count; i += 3) if (!isLeaf || mid.get(top(ix[i]))[4] % n === 0) I.push(ix[i], ix[i + 1], ix[i + 2]); if (g.groups.length) o.addGroup(s, I.length - s, q.materialIndex); }); o.setIndex(I); return { ...l, geo: o };
}
/** the same mesh with fewer triangles, on the same points: from one to the other nothing moves */
function fewer(geo, tris, err) {
  if (!thinner || !geo.index || geo.index.count / 3 <= tris) return geo; const n = geo.attributes.position.count, get = (a, k) => { const o = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) o[i * k + c] = a.getComponent(i, c); return o; };
  const N = get(geo.attributes.normal, 3), C = get(geo.attributes.color, 3), at = new Float32Array(n * 6); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { at[i * 6 + c] = N[i * 3 + c]; at[i * 6 + 3 + c] = C[i * 3 + c]; }
  // the dark heart is a sheet rolled into a disc: where its edges meet nothing may move, or it opens like an eye
  const P = get(geo.attributes.position, 3), fix = new Uint8Array(n), met = new Map(), key = (i) => Math.round(P[i * 3] * 2e4) + ',' + Math.round(P[i * 3 + 1] * 2e4) + ',' + Math.round(P[i * 3 + 2] * 2e4); for (let i = 0; i < n; i++) if (geo.attributes.color.getW(i) > 0.99 && C[i * 3] < 0.27 && C[i * 3 + 1] < C[i * 3]) { const k = key(i), o = met.get(k); if (o === undefined) met.set(k, i); else fix[o] = fix[i] = 1; }
  const [ix] = thinner.simplifyWithAttributes(Uint32Array.from(geo.index.array), P, 3, at, 6, [0.05, 0.05, 0.05, 0.25, 0.25, 0.25], fix, tris * 3, err, []); if (!ix.length) return geo;
  const o = new THREE.BufferGeometry(); for (const k in geo.attributes) o.setAttribute(k, geo.attributes[k]); o.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(ix) : ix, 1)); return o;
}
/** what is left of a sunflower at sixty metres and more: a dark heart, a ring of gold with `n` corners, a crown of leaves. Without `heart` its colour is in the middle of the ring only */
function farFlower(n, heart) {
  const P = [], Q = [], C = [], I = [], add = (p, n, c) => { P.push(...p); Q.push(...n); C.push(...c); return P.length / 3 - 1; }, y = 1.72, nn = [0, 0.35, 0.94], wide = Math.sqrt(Math.PI * 0.87 / (n * Math.sin(6.28319 / n) / 2)) * 0.2;
  const c0 = add([0, y, 0.10], nn, heart ? [0.16, 0.06, 0.012, 1] : [0.60, 0.29, 0.016, 1]), ring = [], out = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.28319, x = Math.cos(a), z = Math.sin(a); if (heart) ring.push(add([x * 0.085, y + z * 0.085, 0.10 - z * 0.03], nn, [0.30, 0.13, 0.012, 1])); out.push(add([x * wide, y + z * wide * 0.96, 0.08 - z * 0.06], nn, [0.98, 0.52, 0.02, 1])); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (heart) I.push(c0, ring[i], ring[j], ring[i], out[i], out[j], ring[i], out[j], ring[j]); else I.push(c0, out[i], out[j]); }
  const g = [0.075, 0.145, 0.02], L = heart ? 5 : 3; for (let i = 0; i < L; i++) { const a = i * 2.4 + 0.5, h = heart ? 1.28 - i * 0.16 : 1.15 - i * 0.2, x = Math.cos(a), z = Math.sin(a), r = heart ? 0.44 : 0.52, k = 0.24 * (heart ? 1 : 1.25), t = 0.85 + 0.15 * (i % 2); const m = add([x * 0.03, h - 0.10, z * 0.03], [0, 1, 0.2], [g[0] * 0.7, g[1] * 0.7, g[2], 0.5]), b = add([x * r * 0.62 - z * k, h + 0.03, z * r * 0.62 + x * k], [x * 0.3, 1, z * 0.3], [...g.map((v) => v * t), 0.5]), c = add([x * r * 0.72 + z * k, h - 0.05, z * r * 0.72 - x * k], [x * 0.3, 1, z * 0.3], [...g, 0.5]); I.push(m, b, c); }
  if (heart) { const g1 = [...g, 0.4], a = add([-0.03, 0, 0], [0, 0.6, 0.8], g1), b = add([0.03, 0, 0], [0, 0.6, 0.8], g1), c = add([0, y, 0], [0, 0.6, 0.8], [0.09, 0.17, 0.025, 1]); I.push(a, b, c); }
  for (let i = 0; i < P.length; i += 3) { P[i] *= -1; P[i + 2] *= -1; Q[i] *= -1; Q[i + 2] *= -1; }                 // the models look towards -z
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); o.setIndex(I); return o;
}
