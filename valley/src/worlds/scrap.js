// The scrapyard at the last light: canyon walls of crushed cars, heaps of real scrap, and machines that sleep along the lane. One horn wakes the first; each wakes the next; together they lift what stands in the way.
import * as THREE from 'three';
import { World, lay, bite, soil, drift, Puffs, breathe, NOISE } from './base.js';
import { moreTextures, photo, tex } from '../look.js';
import { at } from '../land.js';
import { clamp, lerp, smooth, rng, vnoise } from '../noise.js';
import { style } from '../crossing.js';
import { Human, Dog, Arm } from './scrap-robots.js';
import { Herd, lighter } from './scrap-herd.js';
import { Pools, n01 } from './pools.js';
import { SEE, uOff, outline, ofParts, ofObject, spread, clear, join, heading } from './jungle-solid.js';

/** the yard begins at FROM. Everything from OLD on stood there before and is laid out with its own rows of chance: whatever is added in front of it asks another one */
export const FROM = 2010, OLD = 2260, TO = 2720;
export const info = { ride: 'racer', suit: 0, cloth: [0.050, 0.036, 0.028], style: style.film, edge: [6.0, 2.5, 0.42], look: { night: 0, exposure: 0.92, ink: 1, shafts: 1.0, sat: 1.0, contrast: 1.06, grain: 1.1, tint: [1.03, 1.0, 0.95] } };
export const quest = { goal: 'Old robots sleep along the lane. Your horn wakes them.', need: 8 };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), NEED = 8, BUS = 2628, GATE = 2121, p = new THREE.Vector3(), q = new THREE.Vector3(), v = new THREE.Vector3();
const say_ = (m) => (window.__log ??= []).push(['  scrap ' + m, Math.round(performance.now())]);
class Scrap extends World {
  herds = []; roam = 24;
  sift(cam, lod = 1) { super.sift(cam, lod); for (const h of this.herds) h.sift(cam, this.root.position.y, lod, this.all); }
  herd(name, lods, list, o) { if (list.length) this.herds.push(new Herd(this, name, lods, list, o)); }
  hills(x, z, n) { const a = Math.abs(n.side), d = n.d, out = smooth(15, 34, d); return out * (0.5 + 3.6 * vnoise(x * 0.035 + 5, z * 0.035 + 2) + 1.6 * vnoise(x * 0.13, z * 0.13)) * (1 - 0.75 * smooth(150, 330, d)) + (a < 90 ? smooth(4.0, 7.0, a) * 0.16 * vnoise(x * 0.33, z * 0.33) : 0); }
}
const TWO = 'float f2(vec2 p){ return vn(p)*0.58+vn(p*2.03+3.1)*0.36; }';     // half the price of fb, hardly another picture
/** its place in the world, for opening up what stands between him and the camera */
const PLACE = `#ifdef USE_INSTANCING
  vWs = (modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;
#else
  vWs = (modelMatrix*vec4(transformed,1.0)).xyz;
#endif
`;
const CAR = { uniforms: { uOff }, vertexPars: 'varying float vI; varying vec3 vO, vWs;', transform: `#ifdef USE_INSTANCING
  vI = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.98,37.7,78.23)))*43758.5);
#else
  vI = 0.31;
#endif
  vO = position;
${PLACE}`, fragPars: `varying float vI; varying vec3 vO, vWs; float gD, gT; ${SEE} ${NOISE} ${TWO}`, key: 'wreck',
  color: `if (hides(vWs)) discard; { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.333)), up = (vec4(normalize(vNormal),0.0)*viewMatrix).y; float k = vI*7.0;
    vec3 a = k < 1.0 ? vec3(0.46,0.44,0.39) : k < 2.0 ? vec3(0.235,0.052,0.036) : k < 3.0 ? vec3(0.052,0.090,0.145) : k < 4.0 ? vec3(0.30,0.205,0.085) : k < 5.0 ? vec3(0.080,0.125,0.105) : k < 6.0 ? vec3(0.235,0.24,0.24) : vec3(0.050,0.048,0.048);
    vec3 o = vO+vI*17.0; vec2 q1 = vec2(o.z+o.x*0.7, o.y*1.6+o.x*0.3); float n1 = f2(q1*1.15), n2 = f2(q1*4.7+3.0), n3 = vn(vec2(o.z*12.0+o.x*7.0, o.y*1.6))*0.94, n4 = vn(q1*27.0)*0.94;
    float bare = smoothstep(0.03,0.16,c.r-c.b*1.15);                                                       // where the scan itself is rusty
    float rust = clamp(smoothstep(0.50-0.16*fract(vI*13.0),0.66,n1*0.62+n2*0.38)+bare*0.45*n2*1.6, 0.0, 1.0); float edge = smoothstep(0.12,0.5,rust)*(1.0-smoothstep(0.5,0.95,rust));
    vec3 ru = mix(vec3(0.050,0.024,0.016), vec3(0.165,0.066,0.026), n4)*(0.7+0.6*n2); a *= 0.62+0.55*n2; a = mix(a, vec3(dot(a,vec3(0.333)))*1.25+0.02, 0.28);   // sun-bleached paint
    c = mix(a*clamp(l*3.4,0.22,1.35), ru*clamp(l*3.0+0.35,0.5,1.4), rust); c = mix(c, ru*1.5, edge*0.45);
    c *= 1.0-0.50*smoothstep(0.42,0.70,n3)*(1.0-abs(up));                                                  // what the rain has washed down
    gT = rust; gD = smoothstep(0.30,0.95,up)*(0.35+0.55*n1); diffuseColor.rgb = mix(c, vec3(0.255,0.185,0.125)*(0.75+0.5*n4), gD); }`, rough: 'roughnessFactor = clamp(mix(roughnessFactor*0.95, 0.93, max(gT, gD)), 0.34, 1.0);' };
const HEAP = { key: 'heap', uniforms: { uOff }, vertexPars: 'varying vec3 vWs;', transform: PLACE, fragPars: `varying vec3 vWs; ${SEE}`, color: 'if (hides(vWs)) discard; { float up = (vec4(normalize(vNormal),0.0)*viewMatrix).y; float cool = smoothstep(0.02,0.20,diffuseColor.b-diffuseColor.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb,vec3(0.30,0.45,0.25)))*vec3(0.74,0.78,0.82), cool*0.82); vec3 c = pow(max(diffuseColor.rgb,vec3(0.0)), vec3(1.08))*vec3(1.26,1.15,1.05); diffuseColor.rgb = mix(c, vec3(0.32,0.235,0.16), smoothstep(0.55,1.0,up)*0.22); }', rough: 'roughnessFactor = 0.66+0.3*smoothstep(0.08,0.4,diffuseColor.r);' };
export async function build(g, get) {
  const small = g.level > 1, [M] = await Promise.all([get(['scrap-heaps', 'scrap-wrecks', 'scrap-bots', 'scrap-bits', 'racer']), moreTextures(['path', 'path_n', 'path_r', 'mud', 'mud_n', 'asphalt', 'asphalt_n'])]); g.rider.bring('racer', M.racer);
  const sky = await new THREE.TextureLoader().loadAsync('tex/sky_scrap.webp'); sky.colorSpace = THREE.SRGBColorSpace; sky.flipY = false; sky.wrapS = THREE.RepeatWrapping; sky.anisotropy = 8;
  const w = await Scrap.make(g, { from: FROM, to: TO, wide: 3.0, sun: { dir: [-0.955, 0.150, -0.300], color: [1.0, 0.60, 0.29], power: 8.6 }, env: 0.62, floor: [0.10, 0.075, 0.055], rim: [0.52, 0.29, 0.125],
    air: { a: [0.62, 0.40, 0.25], b: [0.19, 0.20, 0.25], s: [1.42, 0.75, 0.31], d: [0.0040, 0.040, 5.0] }, mist: { a: [0.17, 0.11, 0.07], s: [2.0, 1.08, 0.48], k: [0.010, 0.16, 0.05, 150] },
    sky: { map: sky, az: 215.9, k: 0.8, lift: 0.075, tint: [0.98, 0.72, 0.52], haze: 6.5, fog: 0.9, soft: 3.2, glsl: 'float da = atan(d.x,-d.z)-atan(uSunO.x,-uSunO.z); da -= 6.2831853*floor(da/6.2831853+0.5); vec2 o = vec2(da, d.y-0.075)/vec2(0.17,0.105); float oo = dot(o,o); c = mix(c, min(c, hazeG(d)*0.9+0.05), exp(-oo*oo)); c += vec3(1.0,0.66,0.34)*(smoothstep(0.99972,0.99990,s)*34.0+0.75*pow(s,260.0)+0.30*pow(s,28.0));' } });
  await breathe();
  // puddles he is bound to meet: long ones in the line of the lane, never two alike; between them what the rain left
  const lows = []; { const R7 = rng(77); for (let s = OLD + 22; s < TO + 40; s += lerp(34, 62, R7())) lows.push([s, lerp(-0.9, 0.9, R7()), lerp(2.0, 4.2, R7()), lerp(0.7, 1.6, R7())]); }
  lows.push([2052, -0.7, 3.4, 1.3], [2093, 0.8, 2.6, 0.9], [2140, -0.5, 3.8, 1.2], [2171, 0.9, 2.4, 0.8], [2209, -0.2, 4.0, 1.4], [2247, 0.6, 2.6, 1.0]);
  // the map of the water keeps its grain, 820 metres on 2048 points, and the points stay where they were: it only begins 475 of them earlier
  const G0 = 820 / 2047, P0 = OLD - 90 - 475 * G0; let near_ = [], at_ = NaN;
  const pools = (w.pools = new Pools(w, g, { small, from: P0, to: P0 + 820, half: 13.5, dry: 0.60, full: 0.72, ride: 'racer', splash: { force: 0.66, wide: 0.07, tyres: 2, n: small ? 700 : 3600 }, level: (s, side) => { if (s !== at_) { at_ = s; near_ = lows.filter(([a, , len]) => Math.abs(a - s) < len * 1.8); } let v = n01(s * 0.21 + 31, side * 0.19 + 7) * 0.57 + n01(s * 0.43 + 3, side * 0.39 + 19) * 0.345 + 0.035 * Math.exp(-(((Math.abs(side + 0.18 * Math.sin((s - OLD) * 0.043)) - 0.92) / 0.30) ** 4)); for (const [a, c, len, wide] of near_) v = Math.max(v, 0.80 - 0.17 * Math.hypot((s - a) / len, (side - c) / wide) * (0.75 + 0.5 * n01(s * 0.9 + a, side * 1.3))); return v * smooth(P0, P0 + 16, s) * smooth(P0 + 820, P0 + 806, s); } }));
  const dirt = soil({ a: 'path', b: 'mud', ka: 0.30, kb: 0.20, key: 'scrap', relief: 1.0, uniforms: { tC: { value: tex('asphalt') }, ...pools.uniforms }, fragPars: `uniform sampler2D tC; float gWet; ${TWO} ${pools.glsl}`, normal: 'if (uRings > 0.5 && gWet > 0.03) { vec2 g = rings(q); d += vec3(g.x, 0.0, g.y)*smoothstep(0.03,0.55,gWet)*(1.0-smoothstep(16.0,34.0,length(vHaze))); }', code: /* glsl */`
      float l = dot(A, vec3(0.333))/0.30, m = f2(q*0.05+3.0), m2 = fb(q*0.42), m3 = f2(q*1.7+5.0); vec3 as = texture2D(tC, q*0.21).rgb;
      vec3 dry = mix(vec3(0.120,0.086,0.060), vec3(0.190,0.140,0.098), smoothstep(0.3,0.7,m2)); c = dry*(0.35+0.70*l)*(0.72+0.34*dot(A2,vec3(1.0)));
      float hard = smoothstep(0.50,0.56,m+0.16*(m2-0.5)); c = mix(c, as*vec3(0.40,0.36,0.32), hard*0.75);
      float rust = smoothstep(0.52,0.78,m2)*smoothstep(0.35,0.65,m3); c = mix(c, vec3(0.115,0.046,0.022)*(0.5+0.7*l), rust*0.55);
      float path = exp(-pow(side/2.7,4.0)); float tr = exp(-pow((abs(side+0.18*sin((s-${(OLD - FROM).toFixed(1)})*0.043))-0.92)/0.30,4.0)); c *= 1.0-0.24*tr*path;
      float off = smoothstep(5.0,16.0,abs(side)); c = mix(c, mix(vec3(0.075,0.045,0.030), vec3(0.036,0.030,0.028), smoothstep(0.35,0.62,m3))*(0.4+0.8*l), off*0.80); float oil = smoothstep(0.66,0.74,f2(q*0.33+17.0)); c = mix(c, vec3(0.016,0.013,0.012), oil*0.72);
      float pud = pool(s+${FROM.toFixed(1)}, side)+0.040*(m3-0.47)+0.022*(l-1.0); gWet = smoothstep(0.60,0.70,pud)*smoothstep(0.90,0.97,n.y)*(1.0-smoothstep(9.0,13.0,abs(side))); c = mix(c, c*0.62, smoothstep(0.50,0.62,pud)); c = mix(c, c*0.24, smoothstep(0.0,0.6,gWet)); c = mix(c, B*vec3(0.95,0.72,0.55), gRock*0.9);
      gB = (1.0-0.35*path)*(1.0-smoothstep(0.35,0.9,gWet)); gR = mix(mix(0.93,0.42,oil), 0.045, smoothstep(0.30,0.85,gWet));` });
  await w.ground(dirt, { w0: 31, c1: 2.5, w1: 60, cast: false, size: 700 }); say_('ground');

  // ---- what stands and lies around
  const P = {}, take = (model, look) => { model.updateMatrixWorld(true); model.traverse((o) => { if (!o.isMesh) return; const m = o.material; m.metalness *= 0.35; if (m.emissive) { m.emissive.set(0); m.emissiveMap = null; } if (/lamp|beacon|screen|mirror|red/.test(m.name) && look === CAR) { m.color.multiplyScalar(0.25); m.roughness = 0.6; } }); model.traverse((o) => { if (o.isMesh || (o.isGroup && /_\d$/.test(o.name))) P[o.name] ??= [o, look]; }); }; take(M['scrap-heaps'], HEAP); take(M['scrap-wrecks'], CAR); take(M['scrap-bits'], { key: 'bits', color: '{ float up = (vec4(normalize(vNormal),0.0)*viewMatrix).y, g = dot(diffuseColor.rgb,vec3(0.30,0.45,0.25)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(g)*vec3(0.92,0.86,0.80), 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25,0.185,0.125), smoothstep(0.4,1.0,up)*0.45); }' }); const done = {}, part = (n) => done[n] ??= w.parts(P[n][0], P[n][1]);
  for (const n of ['sedan_0', 'sedan_1', 'pickup_0', 'pickup_1', 'bus_0']) part(n); const size = (n) => { const b = new THREE.Box3(); for (const a of part(n)) b.union(a.geo.boundingBox); return b; };
  let R = rng(2260); const J = (k) => (R() - 0.5) * 2 * k, cars = { crusha: [], crushb: [], crushc: [], sedan: [], pickup: [] }, tall = {}; for (const n in cars) tall[n] = size(n + '_0').max.y;
  /** a row of stacks. nose: cars stand across, their ends to the lane; otherwise along it */
  const row = (s0, s1, sd, nose, lo, hi, back = 0) => { for (let s = s0; s < s1; s += nose ? 2.12 + R() * 0.25 : 5.1 + R() * 0.6) { const n = Math.round(lerp(lo, hi, R())), off = (nose ? 9.2 : 7.75) + back + J(0.18); at(s, sd * off, p); const gy = w.h(p.x, p.z), base = p.heading + (nose ? Math.PI / 2 : 0) + (R() < 0.5 ? Math.PI : 0), bx = p.x, bz = p.z; let y = gy - 0.10; for (let i = 0; i < n; i++) { const last = i === n - 1, k = last && R() < 0.34 ? (R() < 0.6 ? 'sedan' : 'pickup') : R() < 0.42 ? 'crusha' : R() < 0.6 ? 'crushb' : 'crushc'; cars[k].push([bx + J(0.16), y, bz + J(0.16), 1, base + J(0.075) + (R() < 0.3 ? Math.PI : 0), J(0.022), J(0.030)]); y += tall[k] * 0.80 - 0.03; } } };
  row(2284, 2326, -1, false, 3, 4); row(2300, 2342, 1, true, 3, 5); row(2352, 2384, -1, true, 3, 5); row(2376, 2430, 1, false, 4, 5); row(2404, 2452, -1, false, 3, 5); row(2478, 2540, -1, true, 3, 5); row(2508, 2556, 1, false, 3, 5); row(2568, 2606, 1, false, 3, 5, 6.5); row(2570, 2640, -1, true, 3, 5, 9.5); row(2664, 2700, 1, true, 2, 4); row(2656, 2694, -1, false, 2, 4);
  row(2376, 2430, 1, false, 5, 7, 4.6); row(2506, 2560, 1, true, 5, 7, 7.0); row(2284, 2326, -1, true, 5, 6, 6.5); row(2404, 2452, -1, true, 4, 6, 7.0);
  const heap = {}, H = (n, s, side, turn = 0, k = 1, sink = 0.12, st = 1) => { at(s, side, p); (heap[n] ??= []).push([p.x, w.h(p.x, p.z) - sink * k, p.z, k, p.heading + turn, 0, 0, st]); };
  H('red', 2289, 12.0, 0.3); H('main', 2342, -14.6, 1.3, 1.15); H('main', 2359, 14.2, -1.9, 1.05); H('rebar', 2393, -13.5, 1.5, 1.1); H('rebar', 2445, 14.0, 0.2, 1.2); H('main', 2466, -15.0, 2.2, 1.15); H('main', 2472, 16.0, 0.4, 1.35); H('main', 2494, 17.0, 2.7, 1.45); H('red', 2461, 9.4, 1.8, 0.9); H('main', 2558, -15.0, -0.6, 1.25); H('rebar', 2578, -14.0, 0.6, 1.1); H('red', 2602, -12.5, 1.1); H('main', 2612, -13.5, 0.2, 0.9); H('main', 2650, -16.0, 1.9, 1.2); H('rebar', 2574, 15.0, 2.0, 1.1); H('red', 2650, 11.5, 0.2);
  for (const [s, sd, t] of [[2297, 5.6, 0.2], [2330, -6.4, 1.2], [2349, 6.6, 2.2], [2388, -7.0, 0.5], [2434, 6.2, 1.4], [2456, -6.6, 2.4], [2486, 7.2, 0.8], [2530, -5.9, 0.2], [2563, 6.8, 1.9], [2586, -8.0, 0.4], [2608, 8.6, 1.1], [2640, -7.4, 2.6], [2672, 7.0, 0.3], [2700, -6.6, 1.6]]) H('loose', s, sd * (Math.abs(sd) < 7 ? 1.12 : 1), t, 0.62 + R() * 0.2, 0.05);
  for (let s = TO + 8; s < TO + 250; s += 15) for (const k of [-1, 1]) H(R() < 0.6 ? 'main' : 'rebar', s + J(3), k * (14.5 + R() * 4), R() * 6.28, 1.0 + R() * 0.5); for (let s = OLD - 76; s < 2282; s += 16) for (const k of [-1, 1]) H(R() < 0.6 ? 'main' : 'rebar', s + J(3), k * (15.5 + R() * 4), R() * 6.28, 0.9 + R() * 0.4);
  { const n = small ? 60 : 130; for (let i = 0; i < n; i++) { const s = lerp(OLD - 40, TO + 60, R()), sd = (R() < 0.5 ? -1 : 1) * lerp(11, 34, R() ** 1.3); H('loose', s, sd, R() * 6.28, 0.8 + R() * 0.7, 0.10); } }
  const rest = [], far = [], was = lay(OLD - 90, TO + 270, 24); for (let i = 0; i < (small ? 40 : 84); i++) { const s = lerp(OLD - 60, TO + 250, R()), side = (R() < 0.5 ? -1 : 1) * lerp(26, 120, R() ** 1.4); at(s, side, p); if (was(p.x, p.z).d < 21) continue; far.push([p.x, w.h(p.x, p.z) - 0.7, p.z, lerp(1.5, 3.0, R()), R() * 6.28, 0, 0, lerp(0.9, 1.35, R())]); } 
  far.forEach((a, i) => { if (w.near(a[0], a[2]).d > 21) heap[i % 3 ? 'main' : 'rebar'].push(a); });
  const R3 = rng(5), room = (x, z, d) => { for (const n in cars) for (const a of cars[n]) if (Math.hypot(a[0] - x, a[2] - z) < 3.0 + d) return false; for (const n in heap) for (const a of heap[n]) if (Math.hypot(a[0] - x, a[2] - z) < (n === 'loose' ? 1.6 : 5.2) * a[3] + d) return false; return true; }, yard = (n, f) => { for (let i = 0, k = 0; i < n * 6 && k < n; i++) { at(lerp(OLD + 14, TO - 6, R3()), (R3() < 0.5 ? -1 : 1) * lerp(12, 25, R3()), p); const x = p.x, z = p.z; if (w.near(x, z).d > 11 && room(x, z, 0.8)) { f(x, z); k++; } } };
  { const T = [], B = []; yard(small ? 10 : 22, (x, z) => T.push([x, w.h(x, z) - 0.02, z, 1, R3() * 6.28])); yard(small ? 6 : 14, (x, z) => { for (let i = 0; i < 2 + R3() * 3; i++) { const a = x + (R3() - 0.5) * 2.6, b = z + (R3() - 0.5) * 2.6, fell = R3() < 0.4; if (!B.some((o) => Math.hypot(o[0] - a, o[2] - b) < 0.75)) B.push([a, w.h(a, b) + (fell ? 0.29 : -0.02), b, 1, R3() * 6.28, fell ? Math.PI / 2 : 0, 0]); } }); for (const [s, sd] of [[2293, -5.6], [2314, 6.0], [2345, 7.8], [2371, 6.0], [2398, -8.6], [2418, -5.9], [2442, 6.9], [2470, -7.4], [2504, 6.0], [2536, 6.1], [2570, 9.4], [2590, 7.8], [2624, -8.6], [2690, 5.9]]) { at(s, sd, p); T.push([p.x, w.h(p.x, p.z) - 0.02, p.z, 1, R() * 6.28]); } rest.push(['tyres', T]);
    for (const [s, sd, n] of [[2306, 5.4, 2], [2338, -7.6, 3], [2364, 6.5, 2], [2411, 5.7, 3], [2449, -5.8, 2], [2494, -6.2, 3], [2518, 5.8, 2], [2556, 6.3, 3], [2598, -9.0, 4], [2662, 5.6, 2]]) for (let i = 0; i < n; i++) { const fell = R() < 0.3; at(s + J(0.9), sd + (sd > 0 ? 1 : -1) * R() * 0.9 + i * 0.05, p); B.push([p.x, w.h(p.x, p.z) + (fell ? 0.29 : -0.02), p.z, 1, R() * 6.28, fell ? Math.PI / 2 : 0, 0]); } rest.push(['barrel', B]); }
  { const L = [], o = (s, sd, t) => { at(s, sd, p); L.push([p.x, w.h(p.x, p.z) - 0.03, p.z, 1, p.heading + t]); }; yard(small ? 4 : 9, (x, z) => L.push([x, w.h(x, z) - 0.03, z, 1, R3() * 6.28])); o(2349, 7.4, 0.4); o(2549, -8.6, 2.0); o(2676, -9.5, 0.3); rest.push(['car', L]); } await breathe();

  // ---- the new land in front of it, 2010 to 2260: open ground where he comes down, a wall of cars across the yard with a gate in it, and a long bend
  R = rng(2010); { const [T, B, L] = rest.map((a) => a[1]), on = (l, s, sd, t, dy = 0.02) => { at(s, sd, p); l.push([p.x, w.h(p.x, p.z) - dy, p.z, 1, p.heading + t]); },
      // so deep that the edge of a heap touches the ground all round, also where the ground falls away from the lane
      lie = (n, s, side, turn, k = 1) => { at(s, side, p); const x = p.x, z = p.z, y = w.h(x, z), r = (n === 'loose' ? 2.8 : 4.4) * k; let lo = y; for (let i = 0; i < 8; i++) lo = Math.min(lo, w.h(x + r * Math.cos(i * 0.785), z + r * Math.sin(i * 0.785))); H(n, s, side, turn, k, (n === 'loose' ? 0.08 : 0.30) + Math.min(1, (y - lo) / k)); };
    // behind him, for the first look back and for whoever turns round
    row(1930, 1996, -1, true, 3, 5, 1.6); row(1944, 2004, 1, false, 3, 5, 1.4); row(1944, 2006, 1, true, 4, 6, 7.4);
    // beside the open ground, and on to the gate
    row(2016, 2050, 1, true, 3, 5, 5.0); row(2064, 2112, 1, true, 3, 5); row(2070, 2110, 1, true, 5, 7, 6.8);
    // the bend
    row(2139, 2163, -1, true, 3, 5); row(2136, 2170, -1, true, 5, 7, 6.6); row(2128, 2146, 1, false, 3, 4, 0.6); row(2193, 2226, 1, true, 3, 5); row(2220, 2254, -1, false, 3, 5);
    lie('main', 1922, -9, 0.4, 1.5); lie('main', 1920, 8, 2.2, 1.6); lie('rebar', 1914, 0, 1.4, 1.7); lie('main', 1908, -19, 3.0, 1.6); lie('main', 1910, 20, 1.0, 1.5); lie('main', 2008, -17, 1.1, 1.2); lie('rebar', 2024, -19, 0.3, 1.2); lie('main', 2041, -18.5, 2.6, 1.3); lie('red', 2058, -13, 0.5); lie('main', 2075, -15.5, 1.4, 1.2); lie('rebar', 2090, -14.5, 1.7, 1.1); lie('main', 2054, 19, 0.2, 1.3);
    lie('main', 2152, 15.5, 2.0, 1.15); lie('rebar', 2170, 14.5, 0.4, 1.1); lie('main', 2184, 17, 1.2, 1.2); lie('red', 2176, -13.0, 0.2); lie('main', 2190, -15.5, 2.9, 1.1); lie('main', 2207, -17, 0.8, 1.25);
    for (const [s, sd, t] of [[1972, 6.8, 0.4], [2004, -7.8, 1.0], [2061, -7.6, 2.2], [2066, 6.9, 0.5], [2084, -6.9, 1.7], [2128, -7.2, 0.3], [2154, 7.3, 1.2], [2168, -7.6, 2.4], [2181, 7.4, 0.1], [2206, -7.0, 1.5], [2233, 7.4, 2.7], [2251, 7.2, 0.9]]) lie('loose', s, sd * (Math.abs(sd) < 7 ? 1.12 : 1), t, 0.62 + R() * 0.2);
    for (let i = 0; i < (small ? 26 : 56); i++) { const s = lerp(1925, 2216, R()), sd = (R() < 0.5 ? -1 : 1) * lerp(12, 34, R() ** 1.3); at(s, sd, p); if (w.near(p.x, p.z).d > 10.5) lie('loose', s, sd, R() * 6.28, 0.8 + R() * 0.7); }
    for (let i = 0; i < (small ? 26 : 54); i++) { const s = lerp(1850, 2190, R()), side = (R() < 0.5 ? -1 : 1) * lerp(27, 125, R() ** 1.4), a = [lerp(1.5, 3.0, R()), R() * 6.28, lerp(0.9, 1.35, R())]; at(s, side, p); const n = w.near(p.x, p.z); if (n.d < 24 || n.s > OLD && n.d < 60) continue; heap[i % 3 ? 'main' : 'rebar'].push([p.x, w.h(p.x, p.z) - 0.7, p.z, a[0], a[1], 0, 0, a[2]]); }
    for (const [s, sd] of [[2006, 7.4], [2056, -6.4], [2078, 6.0], [2106, 6.2], [2131, 5.9], [2156, -6.3], [2190, 6.6], [2216, 6.1], [2243, -6.0]]) on(T, s, sd, R() * 6.28); w.bed = [2243.5, 8.1]; on(T, ...w.bed, 0.7);        // flowers grow out of this one: surprises-scrap.js
    for (const [s, sd, n] of [[1990, -7.4, 3], [2064, -6.0, 2], [2091, 6.1, 3], [2109, -6.4, 2], [2138, 6.3, 2], [2171, 6.4, 3], [2203, 6.0, 2], [2219, -6.2, 3], [2256, -6.0, 2]]) for (let i = 0; i < n; i++) { const fell = R() < 0.3; at(s + J(0.9), sd + Math.sign(sd) * R() * 0.9 + i * 0.05, p); B.push([p.x, w.h(p.x, p.z) + (fell ? 0.29 : -0.02), p.z, 1, R() * 6.28, fell ? Math.PI / 2 : 0, 0]); }
    at(2147 + 0.465, 5.4, p); B.push([p.x, w.h(p.x, p.z) + 0.29, p.z, 1, p.heading - 0.2, Math.PI / 2, 0]);        // somebody sits on this one
    on(L, 2047, 9.6, 0.5, 0.03); on(L, 2101, -9.8, 2.6, 0.03); on(L, 2178, -9.0, 1.9, 0.03); on(L, 2239, 9.8, 0.2, 0.03);
    // the gate: stacks to both sides, the two inner ones as high as each other, and a bus laid across them
    const tower = (s, sd, K, turn = 0) => { at(s, sd, p); const x = p.x, z = p.z, h = p.heading + turn; let y = w.h(x, z) - 0.10; for (const k of K) { cars[k].push([x + J(0.10), y, z + J(0.10), 1, h + J(0.05) + (R() < 0.5 ? Math.PI : 0), J(0.012), J(0.016)]); y += tall[k] * 0.80 - 0.03; } return y; }, A = 'crusha', B2 = 'crushb', pick = (n) => Array.from({ length: n }, (_, i) => (i === n - 1 && R() < 0.4 ? 'sedan' : R() < 0.5 ? A : R() < 0.6 ? B2 : 'crushc'));
    const top = Math.max(...[-1, 1].map((k) => tower(GATE, k * 5.0, [A, B2, A, A, B2, A, A]))); for (const k of [-1, 1]) [[7.2, 6], [9.4, 5], [11.7, k > 0 ? 5 : 4], [14.0, 3], [16.3, k > 0 ? 3 : 2]].forEach(([sd, n], i) => { tower(GATE + J(0.5), k * sd, pick(n)); if (i < 3) tower(GATE + 4.9 + J(0.3), k * (sd + 0.3), pick(n - 1 - (i & 1))); });
    const lintel = (w.lintel = new THREE.Group()); for (const a of part('bus_0')) { const m = new THREE.Mesh(a.geo, a.mat); m.castShadow = a.geo.index.count > 9000; m.receiveShadow = true; m.userData.fine = a.geo.index.count < 3000; lintel.add(m); } at(GATE, 0, p); lintel.position.set(p.x, top + 0.02, p.z); lintel.rotation.set(0.012, p.heading + Math.PI / 2 + 0.035, 0.02, 'YXZ'); lintel.userData = { far: 420 }; w.root.add(lintel); w.far.push(lintel); w.top = top + 3.10 - w.h(p.x, p.z);
  } await breathe();
  // ---- all of it, each thing as finely as its distance asks for
  for (const n in cars) { const thin = (await lighter(part(n + '_1'), 420)).filter((_, i) => part(n + '_1')[i].geo.index.count > 900); w.herd(n, [{ parts: part(n + '_0'), to: 20 }, { parts: part(n + '_1'), to: 58 }, { parts: thin, to: 330 }], cars[n], { shade: 58 }); } await breathe(); say_('cars ' + Object.values(cars).map((l) => l.length));
  for (const n in heap) { const lo = n === 'loose', thin = await lighter(part(n + '_1'), lo ? 700 : 2200); w.herd(n, [{ parts: part(n + '_0'), to: lo ? 24 : 40 }, { parts: part(n + '_1'), to: lo ? 60 : 115 }, { parts: thin, to: lo ? 130 : 620 }], heap[n], { shade: lo ? 34 : 66 }); } await breathe(); say_('heaps');
  { const [T, B, L] = rest.map((a) => a[1]); w.herd('tyres', [{ parts: part('tyres_0'), to: 26 }, { parts: part('tyres_1'), to: 170 }], T, { shade: 40 }); w.herd('barrel', [{ parts: part('barrel_0'), to: 34 }, { parts: part('barrel_1'), to: 150 }], B, { shade: 40 }); w.herd('covered', [{ parts: part('car_0'), to: 36 }, { parts: part('car_1'), to: 260 }], L, { shade: 46 }); } await breathe();

  // ---- the outline of everything that lies about, so that nobody rides through it
  { const S = [], round = (n, lo, hi, cell) => outline(ofParts(part(n + '_1')), lo, hi, cell), low = (l) => l.filter((a) => a[1] < w.h(a[0], a[2]) + 0.4); for (const n in cars) spread(S, round(n, 0.1, 1.3, 0.8), low(cars[n]), 0.08); for (const n in heap) spread(S, round(n, n === 'loose' ? 0.30 : 0.35, 2.2, n === 'loose' ? 0.6 : 1.1), heap[n].filter((a) => w.near(a[0], a[2]).d < w.roam + 9), 0.05); for (const [n, l] of rest) spread(S, round(n, 0.1, 1.3, 0.6), l, 0.05); w.solid = S; }
  // ---- the crane and the bus in the way
  const bots = M['scrap-bots'], find = (n) => { let r; bots.traverse((o) => { if (!r && o.name === n) r = o; }); return r; }, KC = 0.75, crane = (w.crane = find('tower-crane').clone(true)); crane.position.set(0, 0, 0); { const N = {}; crane.traverse((o) => (N[o.name] ??= o)); w.cn = N; N.slewing.updateWorldMatrix(true, true); crane.updateMatrixWorld(true); N.slewing.attach(N.trolley); }
  const lampOn = (w.lamp = { value: 0 }); crane.traverse((m) => { if (!m.isMesh) return; m.userData.mine = true; m.castShadow = (m.geometry.index?.count ?? 0) > 9000; const n = m.material.name; m.material = photo(m.material, /lamp|red|screen/.test(n) ? { lit: 0, key: 'cranelamp' + (/red/.test(n) ? 'r' : ''), tint: [0.05, 0.05, 0.05], uniforms: { uOn: lampOn }, fragPars: 'uniform float uOn;', glow: `totalEmissiveRadiance += ${/red/.test(n) ? 'vec3(1.6,0.06,0.03)*1.2' : 'vec3(1.0,0.86,0.62)*7.0*uOn'};` } : { key: 'crane', glass: /glass/, tint: [0.80, 0.62, 0.30], color: '{ float up = (vec4(normalize(vNormal),0.0)*viewMatrix).y; diffuseColor.rgb *= 0.62; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30,0.22,0.15), smoothstep(0.5,1.0,up)*0.3); }' }); });
  const big = []; crane.traverse((m) => m.isMesh && m.castShadow && big.push(m)); const cg = w.put(crane, BUS + 1, 16.4, { turn: -Math.PI / 2, k: KC, far: 900, look: false }); crane.traverse((m) => { if (m.isMesh) m.castShadow = big.includes(m); }); cg.userData.keep = true; w.cg = cg; for (const [s, sd, t, k] of [[2470, -118, 1.2, 0.9], [2760, 96, 2.6, 1.0]]) { const c2 = crane.clone(true); w.put(c2, s, sd, { turn: t, k: k / KC, y: -0.4, far: 900, look: false, cast: false }).userData.keep = true; }
  const bus = (w.bus = new THREE.Group()), bi = (w.busIn = new THREE.Group()); bus.add(bi); for (const a of part('bus_0')) { const m = new THREE.Mesh(a.geo, a.mat); m.castShadow = m.receiveShadow = true; m.layers.enable(1); bi.add(m); } const bb = size('bus_0'); bi.children.forEach((m) => m.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2)); w.root.add(bus); w.busH = bb.max.y - bb.min.y;
  { const steel = photo(new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.6 }), { key: 'sling' }), sl = (w.sling = []); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6).translate(0, 0.5, 0), steel); m.castShadow = true; m.frustumCulled = false; w.root.add(m); sl.push(m); } }

  // ---- the sleepers
  const src = { human: find('robot'), dog: find('quadruped-robot'), arm: find('robot-arm') }; if (!src.human || !src.dog || !src.arm) throw new Error('robots missing');
  const white = [0.66, 0.63, 0.57], grey = [0.40, 0.40, 0.39], ochre = [0.52, 0.30, 0.075], blue = [0.15, 0.24, 0.30], red = [0.36, 0.075, 0.045], IN = (sd) => (sd > 0 ? -Math.PI / 2 : Math.PI / 2);
  const B = w.bots = [], add = (C, m, o) => B.push(new C(w, m, { i: B.length, ...o }));
  add(Human, src.human, { kind: 'slump', s: 2306, side: -5.35, turn: IN(-1) - 0.35, paint: white });
  add(Human, src.human, { kind: 'stand', s: 2322, side: 4.9, turn: IN(1) + 0.5, paint: ochre });
  add(Dog, src.dog, { s: 2335, side: -4.5, turn: Math.PI, paint: white, run: 30 });
  add(Human, src.human, { kind: 'walk', s: 2351, side: 4.5, turn: Math.PI, goal: 9, paint: white });
  add(Human, src.human, { kind: 'slump', s: 2369, side: -5.7, turn: IN(-1) + 0.2, paint: grey });
  add(Dog, src.dog, { s: 2384, side: 4.6, turn: Math.PI, paint: ochre, run: 34 });
  add(Arm, src.arm, { s: 2397, side: -6.0, turn: IN(-1), paint: ochre });
  add(Human, src.human, { kind: 'stand', s: 2416, side: 5.0, turn: IN(1) - 0.3, paint: white });
  add(Human, src.human, { kind: 'walk', s: 2433, side: -4.4, turn: Math.PI, goal: 10, paint: blue });
  add(Dog, src.dog, { s: 2452, side: 4.7, turn: Math.PI, paint: grey, run: 30 });
  add(Human, src.human, { kind: 'slump', s: 2474, side: -5.9, turn: IN(-1) + 0.1, paint: ochre });
  add(Arm, src.arm, { s: 2498, side: 6.4, turn: IN(1), paint: blue, from: 0.85, to: -0.95 });
  add(Human, src.human, { kind: 'walk', s: 2520, side: -4.4, turn: Math.PI, goal: 12, paint: white });
  add(Human, src.human, { kind: 'stand', s: 2541, side: 4.9, turn: IN(1) + 0.3, paint: red });
  add(Dog, src.dog, { s: 2562, side: -4.7, turn: Math.PI, paint: white, run: 26 });
  add(Human, src.human, { kind: 'stand', s: 2596, side: -5.6, turn: IN(-1) - 0.2, paint: ochre, late: true });
  add(Human, src.human, { kind: 'stand', s: 2611, side: 5.8, turn: IN(1) + 0.4, paint: white, late: true });
  // and those of the new land, who hear only what is close by. He comes out of the fall with his hands free at 2084, or at 2095 when he sprints: the first of them sits on the gate
  const NEW = (C, m, o) => add(C, m, { early: true, ...o });
  NEW(Human, src.human, { kind: 'stand', s: 2226.5, side: 4.9, turn: IN(1) + 0.4, paint: white });
  NEW(Human, src.human, { kind: 'slump', s: 2238.5, side: -5.6, turn: IN(-1) - 0.25, paint: ochre });
  NEW(Human, src.human, { kind: 'sit', s: GATE - 0.98, side: 0.9, turn: 0, high: w.top - 0.58, paint: grey });
  NEW(Human, src.human, { kind: 'walk', s: 2133, side: -4.6, turn: Math.PI, goal: 9, paint: red });
  NEW(Human, src.human, { kind: 'sit', s: 2147, side: 5.4, turn: IN(1) - 0.2, paint: white });
  NEW(Dog, src.dog, { s: 2158, side: -4.7, turn: Math.PI, paint: ochre, run: 22 });
  NEW(Arm, src.arm, { s: 2174, side: 6.4, turn: IN(1), paint: ochre, from: 0.85, to: -0.95 });
  NEW(Human, src.human, { kind: 'slump', s: 2187, side: -5.6, turn: IN(-1) + 0.15, paint: grey });
  NEW(Human, src.human, { kind: 'walk', s: 2200, side: 4.5, turn: Math.PI, goal: 10, paint: blue });
  NEW(Dog, src.dog, { s: 2213, side: -4.6, turn: Math.PI, paint: white, run: 19 });
  for (const b of B) if (b instanceof Arm) b.hold(part('barrel_0'));
  w.dust = new Puffs(w.root, small ? 40 : 90, { color: [0.40, 0.30, 0.21], light: [1.0, 0.70, 0.40], grow: 2.3, alpha: 0.034 });
  // fine dust that only shows against the sun
  w.air2 = drift(w, { n: small ? 90 : 240, box: [34, 9, 34], size: 0.0065, blend: THREE.NormalBlending, move: 'p += vec3(-0.35,0.05,-0.2)*uTime*(0.5+iK.y)+0.3*sin(uTime*0.4+iK.xyz*19.0); alpha = 0.5;', look: 'float r2 = dot(q,q); a = smoothstep(1.0,0.1,r2)*(0.04+0.75*sunward); c = vec3(1.0,0.72,0.42);' });
  crane.updateMatrixWorld(true); for (const a of outline(ofObject(cg, cg.position.y), 0.2, 1.8, 0.7)) w.solid.push([a[0], a[1], a[2] + 0.1]); w.solid = clear(w, w.solid, w.roam + 5); say_('solid ' + w.solid.length);
  return life(w, NEED);
}
/** what happens while he rides through */
function life(w, need) {
  const base = w.update.bind(w), B = w.bots, eye = new THREE.Vector3(), hook = new THREE.Vector3(), top = new THREE.Vector3();
  const bodies = B.map((b) => [0, 0, b instanceof Arm ? 0.62 : b instanceof Dog ? 0.42 : b.kind === 'slump' ? 0.55 : 0.40]), moving = () => { B.forEach((b, i) => { bodies[i][0] = b.root.position.x; bodies[i][1] = b.root.position.z; }); return bodies; };
  const wake = (b, delay = 0) => { if (b.awake || b.due !== undefined) return; b.due = delay; };
  // The beginning of it, a small challenge: these pass nothing on. Whoever wants them all awake has to sound the horn beside each of them
  // the faster he rides, the further ahead and behind they hear it: with one horn a second nobody is missed
  const E = B.filter((b) => b.early), S0 = FROM + 5, S1 = Math.max(...E.map((b) => b.s)) + 15, hears = (e, v) => e > -Math.max(4, 0.5 * v) && e < Math.max(10.5, 1.05 * v);
  w.rouse = function (r) {
    const P = this.g.play, x = this.g.cross, Q = this.g.quest; if (!P) return; const inside = r.s > S0 && r.s < S1, up = E.reduce((n, b) => n + b.awake, 0);
    // one text only: the name of the challenge says what the world would say on arrival
    if (inside && (this.pass || !this.tried) && Q?.wait?.[1] === quest.goal) Q.wait = null;
    if (this.pass) { if (P.now?.id !== 'sleepers') { this.pass = null; return; } if (up && P.now.t > 3.2) P.score(up); if (up === E.length && (this.pass.t ??= P.now.t + 1.2) < P.now.t) { P.end(up, 'Good morning, everyone'); this.pass = null; } else if (!inside) { if (up) P.end(up, up === E.length ? 'Good morning, everyone' : 'of ten robots'); else P.drop(); this.pass = null; } }
    else if (!this.tried && inside && !x.now && up < E.length && P.start({ id: 'sleepers', name: 'Ten old robots sleep here. Can your horn wake them all?', unit: 'awake' })) { P.now.name = 'of ten robots'; Q.left = 6; this.pass = {}; this.tried = true; }
    else if (r.s > S1 + 110 || r.s < S0 - 20) { this.tried = false; for (const b of E) if (b.awake || b.due !== undefined) { b.reset(); b.due = undefined; } }       // out of sight they fall asleep again
  };
  w.begin = function () { this.t = 0; this.act = null; this.count = 0; this.won = false; this.D = 1; this.lampT = 0; this.told = false; this.up = 0; this.vy = 0; this.slew = 0; this.vs = 0; this.pass = null; this.tried = this.taught = false; this.pools.begin(); this.go = false; this.swing = 0; this.lamp.value = 0; for (const b of B) { b.reset(); b.due = undefined; } };
  /** Space: the horn. The two nearest hear it; the rest is up to them */
  w.action = function (r) { this.g.sound?.cue?.('horn', { x: r.root.position.x, y: r.root.position.y + 1, z: r.root.position.z, gain: 1 }); const D = heading(r), on = (b) => D * (b.s - r.s); for (const b of E) if (hears(on(b), r.v)) wake(b, 0.10 + 0.02 * Math.abs(on(b))); const L = B.filter((b) => !b.awake && !b.late && !b.early && on(b) > -9 && on(b) < 44).sort((a, b) => on(a) - on(b)); if (L[0]) wake(L[0], 0.15); if (L[1]) wake(L[1], 0.75); };
  w.update = function (dt, t, r) {
    base(dt, t, r); uOff.value = smooth(2.6, 4.8, Math.abs(r.side)); join(this, 'scrap', moving); const D = (this.D = heading(r)), have = this.g.quest?.won?.has?.('scrap'); const Y = this.root.position.y, cam = this.g.camera.position, here = r.s > FROM - 40 && r.s < TO + 20; this.pools.update(dt, t, r); veil(this.dust, dt, r, this.pools.wet); eye.copy(r.root.position); eye.y += 1.35 - Y; const T = eye;
    let near = false, old = false; this.rouse(r); for (const b of B) {
      if (b.due !== undefined) { b.due -= dt; if (b.due <= 0) { b.due = undefined; b.awake = true; b.T = 0.001; if (!b.late && !b.early) { this.count++; if (!have) this.g.quest?.count?.(Math.min(this.count, need), need, 'robots'); } this.g.sound?.cue?.(b instanceof Arm ? 'servo' : 'wake', { x: b.root.position.x, y: b.root.position.y + Y + 1, z: b.root.position.z, gain: 1 }); } }
      // passing it on: a look at the next one, the light on the chest, and that one wakes
      if (b.awake && !b.passed && !b.late && !b.early && b.T > 1.25) { let n = null, far = 36; for (const o of B) { const e = D * (o.s - b.s); if (!o.awake && o.due === undefined && !o.late && !o.early && e > -8 && e < far && Math.abs(o.s - r.s) < 85) { n = o; far = e; } } if (n || b.T > 5) { b.passed = true; if (n) { b.glance = 1.05; b.next = n; wake(n, 0.55); this.g.sound?.cue?.('chirp', { x: b.root.position.x, y: b.root.position.y + Y + 1.4, z: b.root.position.z, gain: 0.8 }); } } }
      const tg = b.glance > 0 && b.next ? q.copy(b.next.root.position).setY(b.next.root.position.y + 1.1) : this.go && this.up > 0.2 && b.s > 2500 && D * (BUS - r.s) > -8 && Math.abs(BUS - r.s) < 90 ? q.copy(this.bus.position).setY(this.bus.position.y + 1.5) : T; b.update(dt, t, tg, cam); if (!b.awake && !b.late && (b.early ? b.due === undefined && hears(D * (b.s - r.s), r.v) : D * (b.s - r.s) > -4 && D * (b.s - r.s) < 44)) { near = true; old ||= !b.early; }
    }
    this.act = here && near && !this.g.cross.now ? 'sound the horn' : null;
    if (old && this.act && !this.taught && !this.g.director?.now && !this.pass && !(this.g.play?.since < 3.2) && (r.s > 2300 || this.g.director?.done?.has('asleep'))) { this.taught = true; if (!have && !this.count) this.g.quest?.show?.('From here on each one wakes the next. One horn is enough.', 6); }
    for (const m of this.lintel.children) if (m.userData.fine) m.visible = Math.abs(r.s - GATE) < 80;
    // together: the crane wakes up last, takes the bus and clears the lane. Whoever comes without eight still finds it lifted, only just
    const ds = Math.abs(BUS - r.s), all = this.count >= need; if (!this.go && here && ds < (all ? 86 : 62)) { this.go = true; this.g.sound?.cue?.('crane', { x: this.cg.position.x, y: this.cg.position.y + Y + 20, z: this.cg.position.z, gain: 1 }); for (const b of B) if (b.late) wake(b, 0.2 + 0.5 * (b.i % 2)); if (all && !have) this.g.quest?.tell?.('Together.', 3); }
    if (this.go) { this.lampT = (this.lampT ?? 0) + dt; this.lamp.value = Math.min(1, this.lamp.value + dt * 0.8); const goal = all ? 15 : 6.2, want = clamp((goal - this.up) * 0.7, 0, 2.3); this.vy = damp(this.vy, want, this.vy < want ? 1.5 : 3, dt); this.up += this.vy * dt; if (all && this.up > 6.5) { this.vs = damp(this.vs, this.slew < 0.95 ? 0.085 : 0, 0.8, dt); this.slew += this.vs * dt; } this.g.shake = 0.004 * smooth(0.05, 0.6, this.vy) * smooth(70, 20, Math.abs(ds)) * (this.up < 2.4 ? 1 : 0.25); }
    if (all && !this.won && here && this.up > 2.6) { this.won = true; this.g.quest?.reel?.('scrap'); this.g.quest?.snap?.('Together'); }
    this.hang(dt, t);
  };
  /** hook, slings and bus follow the crane */
  w.hang = function (dt, t) {
    const N = this.cn, k = 0.75, cg = this.cg, a = -this.slew; N.slewing.rotation.y = a; const y0 = this.bus0 ??= (() => { at(BUS, 0.4, p); return { x: p.x, z: p.z, y: this.h(p.x, p.z), h: p.heading }; })(), high = 3.1; const by = y0.y + this.up - 0.06, hy = by + this.busH + high; // the hook hangs over the bus
    const th = cg.rotation.y + a, R0 = this.R0 ??= Math.hypot(y0.x - cg.position.x, y0.z - cg.position.z), hx = cg.position.x + Math.sin(th) * R0, hz = cg.position.z + Math.cos(th) * R0; const sw = this.up > 0.05 ? smooth(0.05, 1.0, this.up) : 0, wob = 0.020 * sw * Math.sin(t * 1.15), wob2 = 0.014 * sw * Math.sin(t * 0.9 + 1);
    N.trolley.position.z = R0 / k; hook.set(hx, hy, hz); const top0 = cg.position.y + (N.slewing.position.y + N.trolley.position.y + N.hoist_cable.position.y) * k; N.hook_block.position.y = (hy - cg.position.y) / k - N.slewing.position.y - N.trolley.position.y + 1.5; N.hoist_cable.scale.y = Math.max(0.02, (top0 - hy - 1.1) / k / 15.5);
    const bx = hx + wob * high * 2, bz = hz + wob2 * high * 2; this.bus.position.set(bx, by, bz); this.bus.rotation.y = y0.h + Math.PI / 2 + 0.30 + a * 0.7 + 0.05 * sw * Math.sin(t * 0.33); this.busIn.rotation.set(wob * 0.8, 0, wob2 + 0.012 * sw); this.bus.updateMatrixWorld(true);
    // the slings end where the roof really is
    const lug = (this.lug ??= [0, 1, 2, 3].map((i) => { const x = (i & 1 ? 1 : -1) * 0.92, z = (i & 2 ? 1 : -1) * 3.4, ray = new THREE.Raycaster(this.busIn.localToWorld(new THREE.Vector3(x, this.busH + 2, z)), new THREE.Vector3(0, -1, 0).transformDirection(this.busIn.matrixWorld), 0, 4), hit = ray.intersectObject(this.busIn, true)[0], o = hit ? this.busIn.worldToLocal(hit.point.clone()) : new THREE.Vector3(x, this.busH - 0.2, z); const e = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 20), m0(this)); e.position.copy(o); e.position.y += 0.035; e.castShadow = true; e.userData.mine = true; this.busIn.add(e); return o.setY(o.y + 0.075); }));
    hook.y += 0.10;
    this.sling.forEach((m, i) => { top.copy(lug[i]); this.busIn.localToWorld(top); this.root.worldToLocal(top); m.position.copy(top); v.copy(hook).sub(top); const l = v.length(); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, v.divideScalar(l)); });
  };
  w.leave = function () { this.g.shake = 0; this.act = null; }; return w;
}
/** what one tyre raises on packed ground: a thin low veil without single puffs */
function veil(d, dt, r, wet) {
  d.u.uNow.value += dt; if (r.v < 5 || wet > 0.15) return; d.due = (d.due ?? 0) + dt * Math.min(34, r.v * 2.2); const h = r.heading, fx = -Math.sin(h), fz = -Math.cos(h), P = r.root.position, j = () => Math.random() - 0.5;
  while (d.due > 1) { d.due--; const b = 0.75 + Math.random() * r.v * dt; d.emit(P.x - fx * b + j() * 0.16, P.y - r.y0 + 0.05, P.z - fz * b + j() * 0.16, fx * r.v * 0.06 + j() * 0.5, 0.12 + Math.random() * 0.28, fz * r.v * 0.06 + j() * 0.5, 1.2 + Math.random() * 0.8); }
}
const UP = new THREE.Vector3(0, 1, 0), m0 = (w) => w.sling[0].material;
