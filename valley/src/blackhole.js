// A black hole worked out for every pixel of every picture. Light paths around it depend on two numbers only, how far off
// centre a ray aims and how far round it has come, so all of them are solved once into a small table; the glowing gas is
// then looked up where each ray really meets it: in front, bent over the top, bent below, and as the thin ring of light.
import * as THREE from 'three';
import { LEAN } from './lean.js';

const NB = 512, NP = 512, PMAX = 3 * Math.PI + 0.2, BC = 2.598076, BMAX = 40;
const bOf = (i) => { const q = (i + 0.5) / NB * 2 - 1; return q < 0 ? BC - BC * q * q : BC + (BMAX - BC) * q * q; };
/** u = 1/r along the ray, and how fast it changes; radii are counted in the size of the hole */
function paths() {
  const a = new Float32Array(NB * NP * 4), h = PMAX / (NP - 1), F = (u) => 1.5 * u * u - u;
  for (let i = 0; i < NB; i++) {
    const b = Math.max(bOf(i), 1e-3); let u = 0, w = 1 / b, end = 0, dead = 0; const sub = b < 0.6 ? 24 : 4, k = h / sub;
    for (let j = 0; j < NP; j++) {
      const n = (j * NB + i) * 4; a[n] = dead === 1 ? 1.5 : dead === 2 ? Math.max(u, -0.4) : u; a[n + 1] = dead ? 0 : w;
      for (let s = 0; s < sub && !dead; s++) {
        const u0 = u, w1 = w, a1 = F(u), w2 = w + a1 * k / 2, a2 = F(u + w1 * k / 2), w3 = w + a2 * k / 2, a3 = F(u + w2 * k / 2), w4 = w + a3 * k, a4 = F(u + w3 * k); u += (w1 + 2 * w2 + 2 * w3 + w4) * k / 6; w += (a1 + 2 * a2 + 2 * a3 + a4) * k / 6;
        if (u >= 1) dead = 1; else if (u <= 0) { dead = 2; end = j * h + s * k + k * u0 / Math.max(u0 - u, 1e-9); }
      }
      if (dead === 2) u -= h * 0.5 / b;                                                                                    // keeps falling, so that nothing jumps where a ray leaves
    }
    for (let j = 0; j < NP; j++) a[(j * NB + i) * 4 + 2] = end ? (end - Math.PI) * b : 0;                              // by how much the ray is turned, times b: a number that hardly changes, so it stays exact
  }
  const h16 = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) h16[i] = THREE.DataUtils.toHalfFloat(a[i]);
  const t = new THREE.DataTexture(h16, NB, NP, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** the gas, unrolled: across it goes once round, upwards from the inner edge to the outer one. Fine threads, clumps, dark lanes */
let made = null; export async function prepareHole(renderer) { made ??= { path: paths(), gas: await gas(renderer) }; }
async function gas(renderer) {
  const rt = new THREE.WebGLRenderTarget(...(LEAN > 1 ? [2048, 512] : [4096, 1024]), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, anisotropy: 16 }), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const m = new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: /* glsl */`varying vec2 vU;
    float h(vec2 p){ p = fract(p*vec2(0.1031,0.1137)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
    float n(vec2 p, float per){ vec2 i = floor(p), f = p-i; f = f*f*f*(f*(f*6.0-15.0)+10.0); float x0 = mod(i.x, per), x1 = mod(i.x+1.0, per); return mix(mix(h(vec2(x0,i.y)), h(vec2(x1,i.y)), f.x), mix(h(vec2(x0,i.y+1.0)), h(vec2(x1,i.y+1.0)), f.x), f.y); }
    float fb(vec2 u, vec2 k, float s){ float v = 0.0, a = 0.5, w = 0.0; for (int i=0;i<6;i++){ v += a*n(vec2(u.x*k.x, u.y*k.y+s), k.x); w += a; k *= 2.0; a *= 0.56; s += 17.3; } return v/w; }
    void main(){ vec2 u = vU; vec2 w = vec2(fb(u, vec2(5.0,6.0), 3.0), fb(u, vec2(9.0,8.0), 40.0))-0.5; vec2 q = u+vec2(w.x*0.16, w.y*0.085);
      float a = fb(q, vec2(9.0,24.0), 9.0), b = fb(q+vec2(0.0,w.x*0.03), vec2(16.0,60.0), 71.0), c = fb(u+w*0.12, vec2(5.0,7.0), 23.0), d = fb(q, vec2(4.0,9.0), 57.0);
      float ridge = 1.0-abs(2.0*b-1.0); gl_FragColor = vec4(smoothstep(0.28,0.74,a), smoothstep(0.35,1.0,ridge), smoothstep(0.30,0.70,c), smoothstep(0.34,0.66,d)); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(), old = renderer.getRenderTarget(); q.frustumCulled = false; sc.add(q); renderer.setRenderTarget(rt); const wait = renderer.compileAsync(sc, cam); renderer.setRenderTarget(old); await wait; renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(old); m.dispose(); return rt.texture;
}
/** size: how many hole sizes away we stand; tip: how far we look down on the gas; roll: how far it leans */
export function blackHole(renderer, dir, { size = 38, tip = 0.10, roll = 0.24 } = {}) {
  const f = dir.clone().normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f), up = u.clone().multiplyScalar(Math.cos(roll)).addScaledVector(r, Math.sin(roll)), n = up.multiplyScalar(Math.cos(tip)).addScaledVector(f, -Math.sin(tip)).normalize();
  return { tPath: { value: made.path }, tGas: { value: made.gas }, uHoleF: { value: f }, uHoleN: { value: n }, uHoleD: { value: size } };
}
export const HOLE = /* glsl */`
uniform sampler2D tPath, tGas; uniform vec3 uHoleF, uHoleN; uniform float uHoleD;
vec4 path(float b, float p){ float q = b < ${BC} ? -sqrt(max(1.0-b/${BC},0.0)) : sqrt((b-${BC})/${(BMAX - BC).toFixed(6)}); return texture2D(tPath, vec2(q*0.5+0.5, (p/${PMAX.toFixed(6)}*${(NP - 1).toFixed(1)}+0.5)/${NP.toFixed(1)})); }
const float R0 = 2.55, R1 = 13.5;
// what the gas shows at one point: x glow, y how much it hides
vec2 gasAt(float R, float th, float t, float lod){ float v = log(R/R0)/log(R1/R0), om = 0.62*pow(R,-1.5); vec2 e = vec2(0.0); float a = th/6.2831853;
  for (int i=0;i<2;i++){ float ph = fract(t/90.0+0.5*float(i)), k = 1.0-abs(2.0*ph-1.0), x = a-(ph-0.5)*90.0*om/6.2831853+0.37*float(i); vec4 g = textureLod(tGas, vec2(x, v), lod), g2 = textureLod(tGas, vec2(x*3.0+0.21, v*2.0), lod+0.6); float s = 0.34+0.80*g.x*(0.45+0.75*g2.x)+0.30*g.y*g.x; float lane = mix(0.42,1.0,g.w)*mix(0.72,1.12,g.z); e += k*vec2(s*lane, lane*(0.55+0.6*g.x)); }
  return e; }
vec3 heat(float T){ vec3 c = mix(vec3(1.0,0.17,0.020), vec3(1.0,0.42,0.105), smoothstep(0.14,0.46,T)); c = mix(c, vec3(1.0,0.74,0.44), smoothstep(0.42,0.84,T)); c = mix(c, vec3(1.0,0.92,0.80), smoothstep(0.78,1.25,T)); return mix(c, vec3(0.86,0.93,1.0), smoothstep(1.2,1.9,T)); }
/** d: where we look; bent: where that ray really comes from; returns light, and in w how much of the sky still shows */
vec4 hole(vec3 d, float t, out vec3 bent){ float z = dot(d, uHoleF); bent = d; if (z < 0.35) return vec4(0.0,0.0,0.0,1.0);
  vec3 s = d/z-uHoleF; float l = max(length(s), 1e-5), b = l*uHoleD; if (b > 34.0) return vec4(0.0,0.0,0.0,1.0); vec3 e1 = -uHoleF, e2 = s/l; float db = max(fwidth(b), 1e-4);
  { float bb = max(b, ${BC}+0.004), turn = path(bb, 0.0).z/bb*(1.0-smoothstep(14.0,34.0,b)), an = atan(l)-turn; bent = uHoleF*cos(an)+e2*sin(an); }
  float clear = smoothstep(${BC}-db*0.7, ${BC}+db*0.7, b); vec3 col = vec3(0.0); float T = 1.0;
  float p1 = atan(-dot(e1,uHoleN), dot(e2,uHoleN)); if (p1 < 0.0) p1 += 3.14159265;
  vec3 ax = normalize(cross(uHoleN, uHoleF)), ay = cross(uHoleN, ax);
  for (int i=0;i<3;i++){ float p = p1+3.14159265*float(i); vec4 q = path(b, p); float u = q.x; if (u < 0.06 || u > 0.46) continue; float R = 1.0/u; vec3 P = e1*cos(p)+e2*sin(p), Q = -e1*sin(p)+e2*cos(p); vec3 dir = normalize(P*(-q.y/u)+Q);
    float edge = smoothstep(R0, R0+0.55, R)*(1.0-smoothstep(5.2,R1-0.3,R)); if (edge <= 0.0) continue;
    float th = atan(dot(P,ay), dot(P,ax)), dR = fwidth(R); if (dR > 6.0) dR = 6.0; vec2 g = gasAt(R, th, t, clamp(log2(max(dR/R*1024.0/1.67, 0.02)), 0.0, 9.0));
    float be = sqrt(0.5/(R-1.0)), mu = dot(cross(uHoleN,P), -dir), dop = sqrt(1.0-be*be)/(1.0-be*mu)*sqrt(1.0-1.0/R); float shine = pow(dop, 2.3);
    float slant = 1.0/max(abs(dot(dir,uHoleN)), 0.10), tau = g.y*edge*(1.4+2.6*smoothstep(9.0,3.0,R))*min(slant,5.0)*0.42, hide = 1.0-exp(-tau);
    float power = pow(3.1/R, 1.75)*g.x; float temp = pow(3.3/R, 0.62)*(0.55+0.62*dop)*(0.72+0.36*g.x); col += T*hide*heat(temp)*power*shine*(i == 2 ? 9.0 : 11.5); T *= 1.0-hide; }
  // the thinnest ring: light that has gone round more than once
  { float w = max(0.018, db*0.75), x = (b-(${BC}+0.018))/w; col += T*vec3(1.0,0.84,0.64)*2.4*exp(-x*x)*min(1.0, 0.020/db+0.25)*(0.7+0.5*dot(e2, cross(uHoleN,uHoleF))); }
  return vec4(col, clear*T); }`;
