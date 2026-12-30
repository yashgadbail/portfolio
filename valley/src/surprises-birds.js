// Birds, drawn all at once. Where every one of them is depends only on the time of its flock, so a flock can also be played backwards.
import * as THREE from 'three';
import { paint } from './look.js';
import { rng } from './noise.js';

/** the shapes. o: chord, tail [length, width], long (neck), tip (pointed 1 .. broad 0), near (more points), tone(part, u, v) gives the colour */
function shape(o) {
  const P = [], C = [], W = [], I = [], add = (x, y, z, w, c) => { P.push(x, y, z); W.push(w); C.push(...c); return P.length / 3 - 1; }, nu = o.near ? 9 : 3, nv = o.near ? 3 : 1, ring = o.near ? 8 : 4;
  // body: beak, head, neck, breast, tail root
  const L = o.long ?? 1, B = [[0.30 * L, 0.004], [0.245 * L, 0.018], [0.205 * L, 0.044], [0.15 * L, 0.050], [0.09, 0.058], [0.0, 0.074], [-0.10, 0.060], [-0.19, 0.026], [-0.23, 0.010]].filter((_, i) => o.near || i % 2 === 0);
  B.forEach(([z, r], i) => { for (let k = 0; k < ring; k++) { const a = (k / ring) * Math.PI * 2, y = Math.sin(a) * r * 0.92; add(Math.cos(a) * r, y + (z > 0.12 ? 0.010 : 0), z, 0, o.tone('body', z, y / r)); if (!i) continue; const c = i * ring + k, d = i * ring + (k + 1) % ring; I.push(c - ring, c, d - ring, d - ring, c, d); } });
  for (const s of [-1, 1]) {                                            // wings: a hand and an arm, the hand feathers spread
    for (let i = 0; i <= nu; i++) { const u = i / nu, x = 0.045 + 0.955 * u, le = 0.105 + 0.075 * Math.sin(Math.min(u / 0.42, 1) * 1.57) - 0.20 * Math.max(0, u - 0.42) ** 1.35 * (0.7 + o.tip), ch = o.chord * (1 - o.tip * 0.75 * u ** 2.2) * (u > 0.94 ? 0.62 : 1), te = le - ch - (o.near && i % 2 && u > 0.45 ? -0.035 : 0);
      for (let j = 0; j <= nv; j++) { const v = j / nv; add(s * x, 0.018 * Math.sin(v * 3.14) * (1 - u) + 0.02, le + (te - le) * v, s * x, o.tone('wing', u, v)); if (i && j) { const n = P.length / 3 - 1, w = nv + 1; I.push(n - w - 1, n - 1, n, n - w - 1, n, n - w); } } }
  }
  const [tl, tw] = o.tail, n = P.length / 3; for (let i = 0; i <= 2; i++) for (let j = -1; j <= 1; j++) add(j * (0.018 + (tw - 0.018) * (i / 2) ** 0.8), 0.012 - 0.01 * i, -0.17 - tl * (i / 2) * (1 - 0.18 * Math.abs(j) * (o.fork ? -1 : 1)), 0, o.tone('tail', i / 2, j)); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const a = n + i * 3 + j; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const grey = (k, t = [1, 1, 1]) => [k * t[0], k * t[1], k * t[2]];
export const KINDS = {
  rook: { chord: 0.40, tail: [0.24, 0.085], tip: 0.35, tone: (p, u) => (p === 'body' && u > 0.235 ? grey(0.16) : grey(0.016 + (p === 'wing' ? 0.006 * u : 0), [0.95, 0.98, 1.15])) },
  starling: { chord: 0.36, tail: [0.15, 0.05], tip: 0.95, tone: () => grey(0.014) },
  kite: { chord: 0.36, tail: [0.34, 0.12], tip: 0.35, fork: true, tone: (p, u, v) => (p === 'wing' ? (u > 0.52 && u < 0.72 && v > 0.1 ? [0.30, 0.22, 0.14] : u > 0.72 ? grey(0.022) : [0.085, 0.052, 0.030]) : p === 'tail' ? [0.13, 0.075, 0.038] : [0.105, 0.064, 0.036]) },
  macaw: { chord: 0.34, tail: [0.92, 0.045], tip: 0.55, long: 0.86, tone: (p, u, v) => (p === 'wing' ? (u > 0.62 || v > 0.75 ? [0.015, 0.075, 0.42] : v > 0.38 && u < 0.62 ? (u < 0.45 ? [0.80, 0.44, 0.012] : [0.05, 0.20, 0.10]) : [0.52, 0.012, 0.010]) : p === 'tail' ? (u > 0.6 ? [0.35, 0.02, 0.06] : [0.50, 0.012, 0.010]) : u > 0.215 ? [0.62, 0.55, 0.46] : [0.56, 0.014, 0.011]) },
};
/** everything they share: the way they hold themselves in the air and how the wings beat */
const FLY = (where) => /* glsl */`
attribute float aW; attribute vec4 iA, iB; uniform float uT, uBeat, uSoar, uMin; uniform vec4 uG0, uG1, uG2; vec3 bP; mat3 bM; float bA, bB, bS;
vec3 where(float t){ ${where} }
void bird(){
  vec3 a = where(uT), b = where(uT+0.06), c = where(uT+0.12), v = (c-a)/0.12, ac = (c-2.0*b+a)/0.0036; float sp = length(v); vec3 f = sp > 0.05 ? v/sp : vec3(sin(iB.w*40.0),0.0,cos(iB.w*40.0)); f = normalize(vec3(f.x, clamp(f.y,-0.75,0.75), f.z));
  vec3 r = normalize(cross(vec3(0.0,1.0,0.0), f)); vec3 u = normalize(cross(f, r)); float bank = clamp(dot(ac, r)*0.09, -0.95, 0.95); u = normalize(u+r*bank); r = normalize(cross(u, f)); bM = mat3(r, u, f); bP = a;
  float effort = clamp(0.55+f.y*1.3+0.25*sin(uT*0.7+iB.w*31.0), 0.12, 1.0); effort = mix(effort, 0.05+0.75*smoothstep(0.55,0.95,sin(uT*0.45+iB.w*44.0)), uSoar); float ph = uT*uBeat*(0.88+0.24*iB.z)+iB.w*50.0; bA = 0.14+0.72*effort*sin(ph); bB = 0.42*effort*sin(ph-1.05)-0.10; bS = max(iA.w, distance((modelMatrix*vec4(a,1.0)).xyz, cameraPosition)*uMin); }
vec3 wing(vec3 p){ float d = abs(aW); if (d < 1e-4) return p; float s = sign(aW), e = 0.44; vec2 q = vec2(min(d,e), 0.0); float ca = cos(bA), sa = sin(bA); vec2 o = vec2(ca,sa)*q.x; if (d > e) { float k = bA+bB; o += vec2(cos(k),sin(k))*(d-e); } float lift = p.y; return vec3(s*(o.x-sa*lift), o.y+ca*lift, p.z-0.10*max(0.0,-sin(bA*2.0))*max(d-e,0.0)); }`;
/**
 * n birds of a kind. where: GLSL that returns the place of one bird at the time t; it may use iA (own numbers, w is the wing span / 2), iB (four random numbers) and uG0..2.
 * a: fills the own numbers of bird i. Lives in the space of the group it is added to
 */
export function flock(kind, n, { key, where, a, near = false, seed = 1, beat = 14, soar = 0, trans = 0.25, min = 0.0018 }) {
  const g = shape({ ...KINDS[kind], near }), R = rng(seed), A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const v = a(R, i); A.set(v, i * 4); for (let k = 0; k < 4; k++) B[i * 4 + k] = R(); }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; const u = { uT: { value: 0 }, uBeat: { value: beat }, uSoar: { value: soar }, uMin: { value: min }, uG0: { value: new THREE.Vector4() }, uG1: { value: new THREE.Vector4() }, uG2: { value: new THREE.Vector4() } };
  const m = new THREE.Mesh(g, paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), { key: 'bird' + key, uniforms: u, trans, vertexPars: FLY(where), normal: 'bird(); { float k = abs(aW) < 1e-4 ? 0.0 : (abs(aW) > 0.44 ? bA+bB : bA)*sign(aW); objectNormal = bM*vec3(objectNormal.x*cos(k)-objectNormal.y*sin(k), objectNormal.x*sin(k)+objectNormal.y*cos(k), objectNormal.z); }', transform: 'transformed = bM*(wing(position)*bS)+bP;' }));
  m.material.defines = { ...m.material.defines, HAZE_K: '0.35' }; m.frustumCulled = false; m.visible = false; m.name = 'birds ' + key; m.userData.u = u; return m;
}
/**
 * they sit in a field, get frightened and go. uG0: start x, y, z and direction; uG1: speed, how high, how far apart in time, turning; uG2: how much they draw together
 * iA: place in the field (x, z) and extra height
 */
export const LIFT = /* glsl */`float d = (iB.x*0.55+iB.y*iB.y*0.45)*uG1.z, q = max(t-d,0.0), k = 1.0-exp(-q*0.95), run = q-(1.0-exp(-q*0.95))/0.95; float h0 = uG0.w+(iB.z-0.5)*1.5*exp(-q*0.28), kap = uG1.w*(0.8+0.4*iB.w)/uG1.x, s = run*uG1.x*(0.86+0.28*iB.z), th = h0+kap*s;
  vec2 way = abs(kap) < 1e-5 ? vec2(sin(h0),cos(h0))*s : vec2(-cos(th)+cos(h0), sin(th)-sin(h0))/kap; vec2 own = iA.xy*mix(1.0, uG2.x, smoothstep(0.5,9.0,q));
  float y = uG1.y*(0.65+0.7*iB.w)*(1.0-exp(-q*0.42))+1.1*(1.0-exp(-q*2.4)); vec3 w = vec3(sin(q*1.13+iB.y*30.0), 0.55*sin(q*1.7+iB.z*40.0), sin(q*0.97+iB.x*50.0))*k*(0.5+0.10*min(q,14.0));
  return uG0.xyz+vec3(own.x+way.x, y+iA.z, own.y+way.y)+w;`;
/** a great many of them at dusk, one body of smoke. uG0: the middle; uG1: size, how much it has become a sign (0..1), the side it is seen from (angle) */
export const CLOUD = /* glsl */`vec3 p = iA.xyz; float a = 0.9*sin(t*0.13)+p.y*1.5*sin(t*0.19+1.0)+t*0.16, c = cos(a), s = sin(a); p.xz = mat2(c,s,-s,c)*p.xz; p += 0.42*sin(p.yzx*2.3+t*vec3(0.43,0.37,0.51)+vec3(0.0,2.0,4.0))+0.16*sin(p.zxy*5.1-t*vec3(0.62,0.50,0.71));
  p *= vec3(1.35+0.45*sin(t*0.17), 0.50+0.24*sin(t*0.27+1.0), 1.0+0.35*sin(t*0.21+2.0)); p.y += 0.30*p.x*sin(t*0.15); vec3 m = vec3(34.0*sin(t*0.093), 7.0*sin(t*0.16), 24.0*sin(t*0.071+1.0));
  float f = smoothstep(0.0,1.0, uG1.y*1.7-iB.w*0.7); vec2 q = iB.xy; if (q.x+q.y > 1.0) q = 1.0-q; vec2 tr = vec2(-0.62,-0.92)+q.x*vec2(1.62,0.92)+q.y*vec2(0.0,1.84); float g = uG1.z; vec3 w = vec3(tr.x*cos(g), tr.y, -tr.x*sin(g))+vec3(sin(g),0.0,cos(g))*(iB.z-0.5)*0.22;
  vec3 e = vec3(sin(t*2.3+iB.x*60.0), sin(t*1.9+iB.y*60.0), cos(t*2.1+iB.z*60.0)); return uG0.xyz+mix(p*uG1.x+m, w*uG1.x*0.92, f)+e*mix(0.9,0.42,f);`;
/** wide circles on warm air. uG0: the middle; uG1: radius, height between the birds */
export const CIRCLE = /* glsl */`float w = (0.16+0.08*iB.y)*(iB.x < 0.82 ? 1.0 : -1.0), a = t*w+iB.z*6.2832, r = uG1.x*(0.45+0.85*iB.w)*(1.0+0.16*sin(t*0.11+iB.x*20.0)); return uG0.xyz+vec3(cos(a)*r+6.0*sin(t*0.05+iB.y*9.0), uG1.y*(iB.y-0.3)+2.0*sin(t*0.23+iB.z*14.0), sin(a)*r*0.8);`;
