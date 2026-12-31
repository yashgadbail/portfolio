// The scenes of the red desert: how large and empty it is, the rocket from the ground, and the jump over the broken road with the storm behind him.
import * as THREE from 'three';
import { U, HAZE_G } from '../look.js';
import { NOISE, breathe } from '../worlds/base.js';
import { Z } from '../worlds/desert-land.js';
import { Smoke } from '../worlds/desert-air.js';
import { info } from '../worlds/desert.js';
import { at } from '../land.js';
import { PRE } from '../crossing.js';
import { clamp, lerp, smooth, rng } from '../noise.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), p = V3(), q = V3();

// ---------- the jump, worked out beforehand: how fast, how high, how the wheels hang and the springs give way
const TO = 1770, LEN = 7.3, LIFT = 0.85, RUN = 10, GAP = 12.6, G = 9.81, FRONT = 1.15, REAR = 1.2, JUMP = 4.30;
const speed = (t) => lerp(13.4, 15.4, smooth(0, 2.6, t)) + 3.0 * smooth(2.9, 4.1, t) - 3.9 * smooth(5.2, 6.9, t);
const RATE = 240, NT = Math.ceil(LEN * RATE), WAY = new Float32Array(NT + 2); for (let i = 0; i <= NT; i++) WAY[i + 1] = WAY[i] + speed((i + 0.5) / RATE) / RATE;
const from = (A, t) => { const u = clamp(t, 0, LEN) * RATE, i = Math.min(Math.floor(u), NT); return lerp(A[i], A[i + 1], u - i); }, way = (t) => from(WAY, t);
const S0 = TO - PRE * speed(LEN) + 0.05 - way(LEN), SG = S0 + way(JUMP);                    // where the scene begins, and the metre at which the ground is torn off
const ramp = (u) => (u < -RUN ? 0 : LIFT * ((Math.min(u, 0) + RUN) / RUN) ** 2), kick = 2 * LIFT / RUN;
const J = { up: new Float32Array(NT + 2), pitch: new Float32Array(NT + 2), f: new Float32Array(NT + 2), r: new Float32Array(NT + 2), off: 0, down: 0 };
{
  let air = false, land = false, y = 0, vy = 0, a = 0, va = 0; const dt = 1 / RATE;
  for (let i = 0; i <= NT + 1; i++) {
    const t = i * dt, u = way(t) + S0 - SG, v = speed(t);
    if (!air) { const h = (x) => (x <= 0 ? ramp(x) : LIFT + kick * x), hf = h(u + FRONT), hr = ramp(u - REAR); y = (hf * REAR + hr * FRONT) / (FRONT + REAR); a = Math.atan((hf - hr) / (FRONT + REAR)); if (u - REAR > 0) { air = true; J.off = t; vy = kick * v * 0.98; va = -(a + 0.035) / 0.80; } }
    else if (!land) { vy -= G * dt; y += vy * dt; a += va * dt; const low = y + Math.min(a * FRONT, -a * REAR); if (low <= 0) { land = true; J.down = t; J.at = u; vy *= 0.62; va = -0.9; } }
    else { vy += (-115 * y - 7.6 * vy) * dt; y += vy * dt; va += (-95 * a - 8.5 * va) * dt; a += va * dt; if (y < -0.25) { y = -0.25; vy = Math.max(vy, 0); } }
    J.up[i] = y; J.pitch[i] = a; const hang = air && !land ? -0.17 * smooth(0, 0.16, t - J.off) : 0, k = land ? smooth(0, 0.05, t - J.down) : 0;
    J.f[i] = lerp(air ? -0.17 * smooth(0, 0.16, t - J.off) : hang, clamp(-(y + a * FRONT), -0.17, 0.26), k); J.r[i] = lerp(air ? -0.17 * smooth(0, 0.16, t - J.off) : hang, clamp(-(y - a * REAR), -0.17, 0.26), k);
  }
}
// in the air nobody can follow a bend: he flies straight on, and steers back to the road afterwards
const LINE = (() => {
  const a = at(SG - 7, 0, { set(x, y, z) { this.x = x; this.y = y; this.z = z; } }), o = { x: a.x, z: a.z, h: a.heading }, v = { set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, S1 = SG + J.at + 5;
  const off = (s) => { at(s, 0, v); const l = s - SG + 7, x = o.x - Math.sin(o.h) * l, z = o.z - Math.cos(o.h) * l; return (x - v.x) * Math.cos(v.heading) - (z - v.z) * Math.sin(v.heading); }, s2 = S0 + way(LEN), e = off(S1), de = (off(S1) - off(S1 - 1)) * (s2 - S1);
  return (s) => { if (s < SG - 7) return 0; if (s < S1) return off(s); const k = clamp((s - S1) / (s2 - S1)), k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * e + (k3 - 2 * k2 + k) * de + (3 * k2 - 2 * k3) * 0.45; };
})();
const O = at(SG, 0, V3()), HD = O.heading, FX = -Math.sin(HD), FZ = -Math.cos(HD), RX = Math.cos(HD), RZ = -Math.sin(HD);                    // the torn edge: its middle, onwards, to the right
/** u metres past the edge, v metres to the right */
const spot = (u, v, out = p) => out.set(O.x + FX * u + RX * v, 0, O.z + FZ * u + RZ * v), local = (x, z) => [(x - O.x) * FX + (z - O.z) * FZ, (x - O.x) * RX + (z - O.z) * RZ];

// ---------- the torn ground
const hh = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }, zig = (x, k) => { const i = Math.floor(x); return lerp(hh(i, k), hh(i + 1, k), x - i); };
const WIDE = 56, taper = (v) => Math.max(0, 1 - (v / WIDE) ** 2) ** 0.7, rough = (v) => lerp(0.22, 1, smooth(2.2, 8, Math.abs(v))), bend = (v) => 2.4 * Math.sin(v * 0.062) * smooth(3, 14, Math.abs(v)) - 0.0022 * v * v;
const edgeA = (v) => bend(v) + rough(v) * taper(v) * (1.6 * zig(v / 6.5, 1) + 0.75 * zig(v / 2.1, 2) + 0.24 * zig(v / 0.7, 3)), edgeB = (v) => bend(v) + GAP * taper(v) + rough(v) * taper(v) * (1.9 * zig(v / 7.3, 4) + 0.8 * zig(v / 2.3, 5) + 0.24 * zig(v / 0.8, 6));
const inside = (u, v, more = 0) => Math.abs(v) < WIDE - 1 && u > edgeA(v) - more && u < edgeB(v) + more;
function tear(w, small) {
  const root = new THREE.Group(), VS = []; for (let v = -WIDE; v <= WIDE;) { VS.push(v); v += Math.abs(v) < 13 ? 0.5 : Math.abs(v) < 26 ? 1.1 : 2.4; } VS.push(WIDE);
  const near = [-17, -13, -10, -8, -6, -4.4, -3.2, -2.2, -1.4, -0.7, -0.25, 0], D = [0, 0.012, 0.03, 0.055, 0.085, 0.12, 0.165, 0.22, 0.29, 0.37, 0.46, 0.57, 0.69, 0.84, 1], P = [], A = [], I = []; let W = 0;
  const put = (u, v, y) => { spot(u, v); const n = w.near(p.x, p.z); P.push(p.x, y, p.z); A.push(clamp(n.side, -80, 80), n.d > 900 ? -1 : n.s - w.from); }, high = (u, v) => { spot(u, v); return w.h(p.x, p.z); };
  VS.forEach((v, i) => {
    const a = edgeA(v), b = Math.max(edgeB(v), a + 0.05), T = taper(v), deep = 27 * T ** 0.6 + 0.4, L = LIFT * smooth(WIDE, 40, Math.abs(v)) * lerp(1, 0.62 + 0.5 * zig(v / 4.2, 14), smooth(3, 7, Math.abs(v))), LB = lerp(0.10, 0.34 + 0.22 * zig(v / 3.6, 15), smooth(2.6, 6, Math.abs(v))) * smooth(WIDE, 40, Math.abs(v)), n0 = P.length;
    for (const d of near) { const r = d < -RUN ? 0 : ((d + RUN) / RUN) ** 2, wave = 0.10 * zig(v / 1.7 + d * 0.3, 16) * r * smooth(1.6, 3, Math.abs(v)); put(a + d, v, high(a + d, v) + (d < -12 ? -0.05 : 0) + L * r + wave); }
    const mid = (a + b) / 2, ya = high(a, v) + L, yb = high(b, v) + LB, ledge = (d, k) => { const y = d * deep; return 0.13 * y + (1.15 * zig(y / 2.9 + zig(v / 8, k) * 0.9, k + 1) + 0.62 * zig(v / 2.6, k + 20 + Math.floor(y / 3.4)) + 0.26 * zig(v / 0.9 + y * 0.7, k + 3)) * Math.min(1, y / 1.8) - 0.30 * Math.exp(-(((y - 0.9) / 0.6) ** 2)); };
    for (const d of D) put(Math.min(a + Math.max(ledge(d, 30), -0.5), mid - 0.4 * T), v, ya - d * deep); for (let j = D.length - 1; j >= 0; j--) put(Math.max(b - Math.max(ledge(D[j], 60), -0.5), mid + 0.4 * T), v, yb - D[j] * deep);
    for (let j = near.length - 1; j >= 0; j--) { const d = near[j] * -0.75, r = Math.max(0, 1 - d / 6) ** 2; put(b + d, v, high(b + d, v) + (d > 9 ? -0.05 : 0) + LB * r); }
    W = (P.length - n0) / 3; if (i) for (let j = 1; j < W; j++) { const e = i * W + j; I.push(e - 1, e, e - W - 1, e, e - W, e - W - 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aRoad', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(3) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); }
  // the very same ground as everywhere in this world, so that there is nothing new to prepare. What makes it dark in the depth is laid over it
  const ground = new THREE.Mesh(g, w.root.children.find((m) => m.userData.tile).material); ground.receiveShadow = ground.castShadow = true; ground.renderOrder = -7; root.add(ground);
  const dark = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uY: { value: O_y(w) } }, vertexShader: 'varying float vY; uniform float uY; void main(){ vY = position.y-uY; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(mix(vec3(0.030,0.022,0.020), vec3(1.0), pow(smoothstep(-15.0, 0.3, vY), 1.7)), 1.0); }' })); dark.renderOrder = -6.5; root.add(dark);
  // the road itself stays whole. A sheet that nobody sees keeps it from being drawn where it is torn open
  const MP = [], MI = [], C = 7; VS.forEach((v, i) => { const a = edgeA(v) - 0.22, b = Math.max(edgeB(v) + 0.22, a), e = 0.06 + 0.012 * Math.max(0, Math.abs(v) - 10); for (let j = 0; j < C; j++) { const u = lerp(a, b, j / (C - 1)), y = high(u, v) + e; MP.push(p.x, y, p.z); if (i && j) { const k = i * C + j; MI.push(k - 1, k - C - 1, k, k, k - C - 1, k - C); } } });
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(MP, 3)); mg.setIndex(MI); mg.computeVertexNormals(); const up = mg.attributes.normal.getY(60) > 0; const mask = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ colorWrite: false, side: up ? THREE.FrontSide : THREE.BackSide, fog: false })); mask.renderOrder = -5; root.add(mask); return root;
}
/** sand that runs over the edge and falls: streaks that grow longer as they fall */
function pour(w) {
  const P = [], UV = [], I = [], rows = [0, 0.35, 0.9, 1.8, 3, 4.8, 7, 10, 14]; let n = 0; for (let v = -24; v <= 24.01; v += 0.5) { const a = edgeA(v); rows.forEach((d, j) => { spot(a + 0.10 + 0.42 * Math.sqrt(d) + 0.10 * d, v); const x = p.x, z = p.z; spot(a, v); P.push(x, w.h(p.x, p.z) + LIFT * 0.9 * smooth(24, 8, Math.abs(v)) + 0.02 - d, z); UV.push(v, d); if (n && j) { const k = n * rows.length + j; I.push(k - 1, k, k - rows.length - 1, k, k - rows.length, k - rows.length - 1); } }); n++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 }, uK: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec2 vU; uniform float uT, uK; ${NOISE} void main(){ float v = vU.x, d = max(vU.y, 0.0), f = sqrt(d*0.204)-uT, src = 0.75*smoothstep(0.62,0.80,vn(vec2(v*0.55+5.0,uT*0.35)))+0.45*exp(-v*v*0.30)*uK; float n = fb(vec2(v*(2.6-0.10*d)+0.35*sin(d*0.6+v), f*2.6)), n2 = 0.6*vn(vec2(v*9.0+2.0, f*4.6+7.0))+0.4*vn(vec2(v*21.0, f*9.5)); float a = smoothstep(0.30,0.72,n*0.75+n2*0.42)*clamp(src,0.0,1.0)*(0.35+0.65*uK)*exp(-d*0.24)*smoothstep(14.0,8.0,d)*smoothstep(24.0,18.0,abs(v)); vec3 c = mix(vec3(0.42,0.225,0.120), vec3(0.17,0.085,0.045), smoothstep(0.0,7.0,d))*(0.70+0.6*n2); gl_FragColor = vec4(c, a*0.62); }` })); m.frustumCulled = false; m.renderOrder = -6; return m;
}
const O_y = (w) => w.h(O.x, O.z);

// ---------- the storm: a real volume of dust that a ray walks through. Its shape comes from round cells of three sizes, twice over
let cells = null;
async function billows() {
  if (cells) return cells; const n = 64, HF = THREE.DataUtils.toHalfFloat, D = new Uint16Array(n * n * n * 4).fill(15360), R = rng(4711), N = new Float32Array(81); let t0 = performance.now();
  const sets = [4, 8, 16].map((c) => { const F = new Float32Array(c * c * c * 3); for (let i = 0; i < F.length; i++) F[i] = R(); return [c, F]; });
  for (const [k, [c, F]] of sets.entries()) { const m = n / c;
    for (let l = 0; l < c; l++) for (let j = 0; j < c; j++) { if (performance.now() - t0 > 6) { await breathe(); t0 = performance.now(); }
      for (let i = 0; i < c; i++) { let e = 0; for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const q = (((l + z + c) % c * c + (j + y + c) % c) * c + (i + x + c) % c) * 3; N[e++] = x + F[q]; N[e++] = y + F[q + 1]; N[e++] = z + F[q + 2]; }
        for (let z = 0; z < m; z++) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const u = x / m, v = y / m, w = z / m; let b = 1; for (let q = 0; q < 81; q += 3) { const dx = N[q] - u, dy = N[q + 1] - v, dz = N[q + 2] - w, d = dx * dx + dy * dy + dz * dz; if (d < b) b = d; } D[(((l * m + z) * n + j * m + y) * n + i * m + x) * 4 + k] = HF(Math.sqrt(1 - b)); } } } }
  const t = new THREE.Data3DTexture(D, n, n, n); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return (cells = t);
}
/** which way the wall moves: a little to the right of the road, so that it also comes round on his left */
const ND = HD - 0.30, NX = -Math.sin(ND), NZ = -Math.cos(ND);
// uL is always 3; as a number the compiler cannot know, it keeps the loop short instead of writing the cloud out three times (that cost 0.3 s on a weak chip)
async function wall(w, small) {
  const SZ = 176, R = 270, H = new Uint16Array(SZ * SZ); for (let j = 0; j < SZ; j++) { if (j % 12 === 11) await breathe(); for (let i = 0; i < SZ; i++) { const x = O.x + (i / (SZ - 1) * 2 - 1) * R, z = O.z + (j / (SZ - 1) * 2 - 1) * R; const [u, v] = local(x, z); H[j * SZ + i] = THREE.DataUtils.toHalfFloat(w.h(x, z) - (inside(u, v, -0.6) ? 9 : 0)); } }
  const tG = new THREE.DataTexture(H, SZ, SZ, THREE.RedFormat, THREE.HalfFloatType); tG.minFilter = tG.magFilter = THREE.LinearFilter; tG.needsUpdate = true;
  const u = { tN: { value: await billows() }, tG: { value: tG }, uG: { value: new THREE.Vector4(O.x - R, O.z - R, (SZ - 1) / SZ / (2 * R), 0.5 / SZ) }, uN: { value: new THREE.Vector4(NX, NZ, 0, 0) }, uHe: { value: new THREE.Vector4(0, 0, 0, 1) }, uS: { value: 0 }, uL: { value: 3 }, uD: { value: 0 }, uSunC: { value: new THREE.Color() }, uSkyC: { value: new THREE.Color() }, uSunO: U.uSunO, uHa: U.uHa, uHb: U.uHb, uHs: U.uHs, uHd: U.uHd };
  const m = new THREE.Mesh(new THREE.BoxGeometry(5200, 420, 150).translate(0, 190, 0), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.NoBlending, glslVersion: THREE.GLSL3, uniforms: u, defines: { STEPS: small ? 36 : 60 },
    vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`varying vec3 vP; uniform sampler3D tN; uniform sampler2D tG; uniform vec4 uG, uN, uHe; uniform float uS; uniform int uL, uD; uniform vec3 uSunO, uSunC, uSkyC; layout(location = 0) out vec4 oC; ${HAZE_G}
      float gLo, gN; float gnd(vec2 p){ return textureLod(tG, clamp((p-uG.xy)*uG.z, 0.0, 1.0)+uG.w, 0.0).r; }
      /* metres inside the dust; negative: metres to it. lo: only the large shapes */
      float base(vec3 p, bool lo, out vec4 k){ float a = p.x*uN.y-p.z*uN.x, b = dot(p.xz,uN.xy)-uN.z, y = p.y, a0 = a-uHe.x; float calm = mix(0.42, 1.0, smoothstep(6.0, 75.0, length(vec2(a0, max(y-6.0,0.0))))*uHe.w);
        vec3 q = vec3(a, y*0.92+a*0.23, b); vec4 n = textureLod(tN, q/255.0+vec3(0.0, -uS*0.016, uS*0.017), 0.0);
        float prof = -16.0+7.0*exp(-y/7.0)+13.0*exp(-pow((y-34.0)/26.0,2.0))-0.24*max(y-44.0,0.0)+22.0*sin(a*0.0091+1.2)*calm+11.0*sin(a*0.023+4.0)*calm, top = 185.0+46.0*sin(a*0.0062+2.0)+24.0*sin(a*0.017);
        float s = 44.0*(n.r-0.52)*calm+19.0*(n.g-0.55)*mix(0.55,1.0,calm)+7.0*(n.b-0.55), d = min(prof-b, (top-y)*0.75)+s; gLo = d; k = vec4(n.rgb, y/top); if (lo) return d;
        vec4 f = textureLod(tN, q.yzx/41.0+vec3(-uS*0.170, uS*0.080, 0.0), 0.0); d += (4.8+2.6*gN)*(f.r-0.55)+(2.4+1.0*gN)*(f.g-0.55)+1.2*(f.b-0.55); k.a = f.r*0.6+f.g*0.4; if (gN > 0.01){ f = textureLod(tN, q.zxy/10.3+vec3(uS*0.17, 0.0, -uS*0.62), 0.0); d += gN*(1.7*(f.r-0.55)+0.85*(f.g-0.55)+0.42*(f.b-0.55)); k.a = mix(k.a, f.r*0.55+f.g*0.45, 0.42*gN); } return d; }
      void main(){ vec3 ro = cameraPosition-vec3(0.0,uN.w,0.0), w = vP-cameraPosition; float far = length(w); vec3 rd = w/far; float vz = dot(rd, vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))*-1.0;
        float dn = dot(rd.xz,uN.xy), b0 = dot(ro.xz,uN.xy)-uN.z, t = 0.0; const float BM = 74.0; if (b0 > BM){ if (dn > -1e-4) discard; t = (BM-b0)/dn; } if (t > far) discard;
        float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715)))), A = 0.0, ts = 0.0, te = -1.0; vec3 C = vec3(0.0), tp = vec3(0.0,-1.0,0.0); vec4 k; float mu = dot(rd,uSunO), ph = 0.75+0.9*pow(max(mu,0.0),6.0); 
        for (int i=0;i<STEPS;i++){ vec3 p = ro+rd*t; if (t > far || p.y > 345.0 && rd.y > 0.0) break; gN = smoothstep(120.0, 45.0, t); float g = p.y < 26.0 ? gnd(p.xz) : -99.0; if (p.y < g) break; float d = base(p, false, k), mn = (0.26+0.0105*t)*(1.0+0.012*float(i)+0.10*max(float(i)-float(STEPS)*0.55, 0.0));
          if (d < 0.0){ tp = vec3(t, d, 1.0); t += max(-d*0.46, mn); continue; } if (tp.z > 0.5){ t = mix(tp.x, t, -tp.y/(d-tp.y)); if (te < 0.0) te = t; if (uD > 0) break; t += j*mn*0.45; tp.z = 0.0; continue; } if (te < 0.0) te = t; if (uD > 0) break;
          float st = mn*(1.25+0.25*j), sg = smoothstep(0.0, 0.9+0.022*t, d)*0.80/(1.0+t*0.007); if (rd.y < 0.0) st = min(st, max((g-p.y)/rd.y, 0.05)); float al = 1.0-exp(-sg*st);
          if (al*(1.0-A) > 0.012){ vec4 h; float lo = gLo, of = mix(2.6, 1.3, gN), s1 = 0.0, s2 = 0.0, s3 = 0.0; for (int j3 = 0; j3 < uL; j3++){ float sj = base(p+uSunO*(j3 < 1 ? of : j3 < 2 ? 10.0 : 38.0), j3 > 0, h); if (j3 < 1) s1 = sj; else if (j3 < 2) s2 = sj; else s3 = sj; } float T = exp(-max(s1,0.0)*0.20-max(s2,0.0)*0.080-max(s3,0.0)*0.045)*smoothstep(-0.95,0.95,(d-s1)/of)*(0.25+0.75*smoothstep(-0.8,0.9,(lo-s2)/10.0))*(0.35+0.65*smoothstep(-0.6,0.7,(lo-s3)/38.0));
            float cav = (0.30+0.70*smoothstep(0.35,0.85,k.a))*(0.38+0.62*smoothstep(0.25,0.85,k.r*0.6+k.g*0.4)), up = clamp(p.y/230.0,0.0,1.0); vec3 alb = mix(vec3(0.42,0.240,0.140), vec3(0.60,0.405,0.275), 0.35*k.a+0.45*up);
            vec3 c = alb*(uSunC*T*ph+uSkyC*cav*(0.55+0.75*up)+uSunC*vec3(0.16,0.070,0.030)*(1.0-T)*cav); C += (1.0-A)*al*c; }
          else C += (1.0-A)*al*vec3(0.5,0.27,0.15)*uSkyC*0.6;
          ts += (1.0-A)*al*t; A += (1.0-A)*al; if (A > 0.975) break; t += st; }
        if (uD > 0){ if (te < 0.0) discard; oC = vec4(te*0.995*vz, 1.0, 0.0, 1.0); return; }          // the second picture: how far away the dust begins
        if (A < 0.006) discard; ts /= A; vec3 c = C/A; A = min(A*1.03, 1.0); c = mix(c, hazeG(rd)*mix(vec3(1.0), vec3(1.0,0.70,0.52), uHe.y)*(1.0-0.8*uHe.z), hazeAmtG(ts*0.75, cameraPosition.y, rd.y*ts*0.75)); oC = vec4(c*A, A); }` }));
  m.frustumCulled = false; m.rotation.y = ND; m.userData.alone = true; m.visible = false;          // it is never drawn together with the world
  // dust is soft: it is worked out in a picture of half the size and then laid over the large one, each point as far away as it really is
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { tC: { value: null }, tD: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 vU; uniform sampler2D tC, tD; uniform mat4 projectionMatrix; void main(){ vec2 e = 0.5/vec2(textureSize(tC, 0)); vec4 c = vec4(0.0); vec2 z = vec2(0.0); for (int i = 0; i < 4; i++){ vec2 u = vU+e*vec2((i & 1) == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0); c += texture2D(tC, u)*0.25; z += texture2D(tD, u).rg; } if (c.a < 0.006) discard; float far = max(z.x/max(z.y, 0.01), 0.1); vec4 l = vec4(0.0, 0.0, projectionMatrix[2][2]*-far+projectionMatrix[3][2], far); gl_FragDepth = clamp(l.z/l.w*0.5+0.5, 0.0, 1.0); gl_FragColor = vec4(c.rgb/c.a, c.a); }' }));
  o.frustumCulled = false; o.renderOrder = 4; const low = new THREE.Scene(), K = small ? 0.4 : 0.45, was = new THREE.Color(); low.matrixWorldAutoUpdate = false; low.children.push(m); let T = null; const two = (w, h) => [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })), both = (r, cam, T) => T.forEach((t, i) => { u.uD.value = i; r.setRenderTarget(t); r.render(low, cam); });          // one after the other: a shader that writes two pictures at once is made anew by Windows browsers at its first drawing
  /** before the world is drawn, once the camera stands where it will stay */
  const first = (r, scene, cam, to) => {
    if (!o.visible) return; const W = Math.max(64, Math.round((to?.width ?? r.domElement.width) * K)), H = Math.max(64, Math.round((to?.height ?? r.domElement.height) * K)); T ??= two(W, H); if (T[0].width !== W || T[0].height !== H) for (const t of T) t.setSize(W, H);
    const auto = r.autoClear, shade = r.shadowMap.autoUpdate, a = r.getClearAlpha(); r.getClearColor(was); r.autoClear = true; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0); m.visible = true; both(r, cam, T); m.visible = false; r.setRenderTarget(to); r.setClearColor(was, a); r.autoClear = auto; r.shadowMap.autoUpdate = shade; o.material.uniforms.tC.value = T[0].texture; o.material.uniforms.tD.value = T[1].texture;
  };
  /** draws it once, unseen, into a picture of the same kind: otherwise the driver would finish this large shader in the first moment of the scene */
  const prime = async (r, cam) => { m.visible = true; const at = r.getRenderTarget(), t = two(16, 16), shade = r.shadowMap.autoUpdate; r.setRenderTarget(t[0]); r.compile(low, cam); r.setRenderTarget(at); m.visible = false; const p = r.properties.get(m.material).currentProgram; for (let i = 0; i < 900 && p && !p.isReady(); i++) await new Promise((q) => setTimeout(q, 15)); const to = r.getRenderTarget(); r.shadowMap.autoUpdate = false; m.visible = true; both(r, cam, t); r.setRenderTarget(to); m.visible = false; r.shadowMap.autoUpdate = shade; for (const x of t) x.dispose(); };
  return { box: m, over: o, u, first, prime, on(scene) { m.visible = false; scene.onBeforeRender = first; }, off(scene) { if (scene.onBeforeRender === first) scene.onBeforeRender = () => {}; T?.forEach((t) => t.dispose()); T = null; o.material.uniforms.tC.value = o.material.uniforms.tD.value = null; } };
}
/** stones that lie where the ground is torn open are put away for this scene, and laid back afterwards */
function clear(w) {
  const L = [], M = new THREE.Matrix4(); for (const m of w.swayers) { const A = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) { const [u, v] = local(m.position.x + A[i * 16 + 12], m.position.z + A[i * 16 + 14]), r = Math.max(0.3, Math.hypot(A[i * 16], A[i * 16 + 1], A[i * 16 + 2])); if (inside(u, v, r * 1.2 + 0.5)) { m.getMatrixAt(i, M); L.push([m, i, M.clone()]); } } }
  const none = new THREE.Matrix4().makeScale(0, 0, 0); return (away) => { for (const [m, i, was] of L) { m.setMatrixAt(i, away ? none : was); m.instanceMatrix.needsUpdate = true; } };
}

// ---------- light of the escape: the last sun, low and from his right, so that the wall is lit from one side
const SUNH = HD - 1.60, SUNV = V3(-Math.sin(SUNH), 0.158, -Math.cos(SUNH)).normalize(), SUNC = new THREE.Color(1.0, 0.88, 0.76), SKYC = new THREE.Color(0.150, 0.135, 0.145), sky = new THREE.Color();
function light(S, t) {
  // in the last picture the wall closes over him and shuts out the sun. In that dark the scene ends; what comes after it is lit by this world itself
  const w = S.w, L = w.light, dark = smooth(6.50, 7.12, t), day = 1 - 0.94 * dark, P = 4.6 * day, glow = w.o.air.s, mist = w.o.mist.s; for (let i = 0; i < 3; i++) { glow[i] *= day; mist[i] *= day; for (const n of ['a', 'b']) w.o.air[n][i] *= lerp(1, 0.42, dark); } w.blaze.intensity = lerp(3, w.lampOn * 0.5, dark);
  w.sunDir.copy(SUNV); L.position.copy(w.sunDir); L.color.copy(SUNC); L.intensity = P; Z.uSunE.value.copy(L.color).multiplyScalar(P / Math.PI); Z.uSkyE.value.copy(SKYC).multiplyScalar(1.35 * lerp(1, 0.55, dark)); w.scene.environmentIntensity = lerp(1.15, 0.62, dark); info.look.exposure = 1.10; info.look.shafts = 0.35 * day; w.dim(S.g.rider);
  for (const s of S.puffs) { s.u.uSun.value.copy(L.color).multiplyScalar(P * 0.20); s.u.uSky.value.copy(SKYC).multiplyScalar(lerp(1.3, 0.75, dark)); } S.wall.u.uSunC.value.copy(SUNC).multiplyScalar(4.6 * 0.34 * lerp(1, 0.10, dark)); S.wall.u.uSkyC.value.copy(SKYC).multiplyScalar(1.15 * lerp(1, 0.62, dark));
}
/** the storm stands d metres behind him */
function storm(S, d, t) { const r = S.g.rider, P = r.root.position, u = S.wall.u, B = S.wall.box.position, f = P.x * NX + P.z * NZ - d; u.uN.value.z = f; u.uN.value.w = r.y0; u.uHe.value.set(P.x * NZ - P.z * NX, t < SHOTS[4] ? 0 : 1, smooth(6.50, 7.12, t), 1); u.uS.value = t + 40; const lat = P.x * NZ - P.z * NX; B.set(NX * (f + 5) + NZ * lat, 0, NZ * (f + 5) - NX * lat); }

const SHOTS = [1.75, 3.30, 4.20, 5.06, 6.22], BACK = [[0, 1.75, 135, 88], [1.75, 3.3, 60, 32], [3.3, 4.2, 40, 40], [4.2, 5.06, 40, 32], [5.06, 6.22, 38, 30], [6.22, 7.3, 48, 18]];
const behind = (t) => { const k = BACK.find((b) => t < b[1]) ?? BACK.at(-1); return lerp(k[2], k[3], clamp((t - k[0]) / (k[1] - k[0]))); };
const SLOW = (t) => 1 - 0.72 * smooth(J.off - 0.02, J.off + 0.07, t) * smooth(J.down - 0.05, J.down - 0.16, t), REAL = (t) => { let s = 0; for (let i = 0; i < t * 100; i++) s += 0.01 / SLOW(i / 100); return s; };          // seconds on his clock, seconds on ours
export const scenes = [
  {
    id: 'storm', kind: 'escape', to: 'jungle', len: LEN, v: speed, side: (t, s) => { const x = LINE(S0 + way(t)); return x + s * smooth(2.6, 0, t); },
    slow: SLOW,
    async build(g, w) {
      const small = g.level > 1 || g.lean > 1, root = new THREE.Group(), S = { g, w, root, puffs: [] }; root.add(tear(w, small)); await breathe(); S.wall = await wall(w, small); root.add(S.wall.box, S.wall.over);
      const D = (S.dust = new Smoke(root, small ? 114 : 190, { color: [0.62, 0.36, 0.215], order: 6, soft: 0.7 })); S.puffs.push(D); S.pour = pour(w); root.add(S.pour);
      const R = rng(9), j = () => R() - 0.5, born = (K, t, ...a) => { K.u.uNow.value = t; K.emit(...a); }, wheel = (t, k) => { const s = S0 + way(t) - REAR; at(s, LINE(S0 + way(t)) + k * 0.9, p); return p; };
      const n = small ? 62 : 112; for (let i = 0; i < n; i++) { const t = -0.5 + (i + R()) / n * 6.2; if (t > J.off - 0.03 && t < J.down || t > 5.72) continue; const k = i % 2 ? 1 : -1; wheel(t, k); const h = p.heading, v = speed(t); born(D, t, p.x, w.h(p.x, p.z) + ramp(S0 + way(t) - REAR - SG) * (S0 + way(t) < SG + 2 ? 1 : 0) + 0.15, p.z, -Math.sin(h) * v * 0.16 + j() * 1.4 + Math.cos(h) * k * 0.9, 0.7 + R() * 0.9, -Math.cos(h) * v * 0.16 + j() * 1.4 - Math.sin(h) * k * 0.9, 1.7 + R() * 0.8, 0.5, 2.6 + R() * 1.6, 0.26); }
      const m = small ? 24 : 40; for (let i = 0; i < m; i++) { const t = J.down + R() * 0.10, k = i % 2 ? 1 : -1; spot(J.at - REAR + j() * 2.4, LINE(SG + J.at) + k * (0.8 + R() * 0.4)); born(D, t, p.x, w.h(p.x, p.z) + 0.15, p.z, FX * (4 + 5 * R()) + RX * k * (3 + 6 * R()), 1.2 + R() * 2.6, FZ * (4 + 5 * R()) + RZ * k * (3 + 6 * R()), 1.3 + R() * 1.1, 0.8, 3.4 + R() * 2.6, 0.62); }
      // the first dust of the storm runs past him on both sides
      const e = small ? 14 : 22; for (let i = 0; i < e; i++) { const t = SHOTS[4] - 0.12 + (i + R()) / e * 0.72, k = i % 2 ? 1 : -1, s = S0 + way(t) - 10 - 4 * R(), x = LINE(S0 + way(t)) + k * (2.6 + 3.6 * R()); at(s, x, p); const h = p.heading, v = 34 + 10 * R(); born(D, t, p.x, w.h(p.x, p.z) + 0.3 + 1.6 * R(), p.z, -Math.sin(h) * v, 0.2 + R() * 1.2, -Math.cos(h) * v, 1.0 + R() * 0.5, 1.6, 6 + R() * 3, 0.34); }
      const c = small ? 9 : 14; for (let i = 0; i < c; i++) { const t = 7.03 + (i + R()) / c * 0.20, s = S0 + way(t) - 1.6 + 1.6 * R(), x = LINE(S0 + way(t)) + (R() - 0.5) * 3.6; at(s, x, p); const h = p.heading, v = 36 + 10 * R(); born(D, t, p.x, w.h(p.x, p.z) + 0.3 + 1.0 * R(), p.z, -Math.sin(h) * v, 0.3 + R(), -Math.cos(h) * v, 0.9 + R() * 0.4, 1.0, 3.2 + R(), 0.40); }
      S.stones = clear(w); stones(S, w, R); S.prime = () => S.wall.prime(g.renderer, g.camera); return S;
    },
    start(S) { const w = S.w; S.stones(true); S.wall.on(w.scene); S.ride = S.g.rider.rides.buggy; w.fresh = false; w.lift = Math.max(w.lift, 30); w.rocket.visible = w.fire.visible = false; w.sT = 99; w.k = 0; w.front = -200; w.sky_(1); w.sheet.visible = w.smoke.mesh.visible = false; for (const d of w.devils) d.visible = false; },
    act(t, a, S) { a.roll = -0.6 * S.g.rider.leanA * smooth(0, 0.6, t) * smooth(LEN, LEN - 0.9, t);
      a.up = from(J.up, t); a.pitch = from(J.pitch, t); a.back = smooth(1.85, 2.3, t) * smooth(3.25, 2.95, t); a.duck = 0.85 * smooth(3.3, 3.75, t) * smooth(J.down + 0.9, J.down + 0.4, t); a.brace = smooth(J.off + 0.1, J.off + 0.5, t) * smooth(J.down + 0.9, J.down + 0.35, t); a.crouch = 0.6 * smooth(J.down - 0.05, J.down + 0.10, t) * smooth(J.down + 0.6, J.down + 0.2, t); a.sprint = t > 3 && t < 5 ? 1 : 0;
    },
    update(t, dt, S, c) {
      const w = S.w; light(S, t); storm(S, behind(t), t); S.dust.u.uNow.value = t; S.pour.material.uniforms.uT.value = t; S.pour.material.uniforms.uK.value = smooth(3.2, 4.6, t); { const h = t > SHOTS[0]; w.wreck.userData.far = h ? 0 : 260; if (h) w.wreck.visible = false; } if (t > J.off && t < J.down + 0.05) w.dust.due = -1; for (const o of S.ride.wheels) { o.o.position.y = o.r + from(o.front ? J.f : J.r, t) + o.o.position.x * S.g.rider.lean.rotation.z * (t < J.off ? 1 : smooth(J.down, J.down + 0.1, t)) * smooth(LEN, LEN - 0.8, t); } S.roll(t);
    },
    stop(S) { const w = S.w; S.stones(false); S.wall.off(w.scene); for (const o of S.ride.wheels) o.o.position.y = o.r; w.wreck.userData.far = 260; w.sheet.visible = w.smoke.mesh.visible = true; for (const d of w.devils) d.visible = true; w.sky_(1); w.weatherNow(); },
    cues: [[0, 'wall', { len: REAL(6.9) }], [2.85, 'breathin', { gain: 0.7 }], [2.95, 'launch', (S) => ({ of: S.g.rider.root, len: 2 })], [J.off, 'drop', { gain: 0.7 }], [J.down, 'land', (S) => ({ of: S.g.rider.root, size: 1 })], [5.95, 'whoosh', { size: 0.7, pan: 0.3 }]],
    music: [[0, 'chase'], [J.off, 'hush'], [J.down, 'chase']],
    shots: [
      { to: SHOTS[0], cam(c, S, t) { c.at(S0 + 56, 4.6, 0.8, c.p); c.at(S0 + 22, 0, 1.0, c.l); c.l.y += lerp(12, 14, c.k); c.f = 66; } },
      { to: SHOTS[1], cam(c) { c.me(lerp(2.5, 1.9, c.k), lerp(1.15, 1.35, c.k), lerp(6.6, 4.3, c.k), c.p); c.me(-0.1, 1.42, -1, c.l); c.f = 43; c.shake = 0.010; } },
      { to: SHOTS[2], cam(c) { c.me(lerp(1.7, 0.8, c.k), lerp(5.4, 3.8, c.k), lerp(-8.4, -6.4, c.k), c.p); c.me(-0.1, lerp(-0.6, -1.2, c.k), 8, c.l); c.f = 54; c.shake = 0.012; c.blur = 0.4; } },
      { to: SHOTS[3], cam(c, S, t) { spot(edgeB(8) - 1.6, 8.2, c.p); c.p.y = c.floor(c.p.x, c.p.z) + 0.9; c.low = null; const y = c.p.y; c.me(0, 0, 0.2, c.l); c.l.y = y - 0.35 + 0.34 * from(J.up, t); c.f = 52; } },
      { to: SHOTS[4], cam(c, S, t) { spot(J.at + 21, 2.3, c.p); c.p.y = c.floor(c.p.x, c.p.z) + 0.5; c.me(0, 1.0, 0, c.l); c.f = lerp(30, 40, c.k); c.shake = 0.05 * smooth(0.25, 0, Math.abs(t - J.down - 0.08)); } },
      { cam(c) { c.me(1.9, 0.62, lerp(6.4, 7.6, c.k), c.p); c.me(-0.7, lerp(2.0, 2.5, c.k), -1, c.l); c.f = 58; c.shake = 0.012; } },
    ],
  },
  {
    id: 'rocket', kind: 'moment', at: 1432, len: 4.9, v: 13, out: 0.7, when: (g) => { const w = g.cross.worlds.desert; return !!w && w.lift < 2.0 && !w.eve; },
    build(g, w) { return { g, w }; },
    /** the launch of this world itself, only that the cut leaves out two seconds of it, up to where the blow reaches him. It goes on by itself afterwards, so nobody sees it twice */
    start(S) { const w = S.w, r = S.g.rider, d = 1 / 40; w.lift = Math.max(w.lift, 0.001); S.run = (to) => { while (w.lift < to) { w.smoke.u.uNow.value += d; w.launch(d, S.g.t, r); } }; S.run(0.35); S.cut = false; },
    update(t, dt, S) { if (t >= 1.75 && !S.cut) { S.cut = true; S.run(4.75); } if (t < 1.75) { info.look.exposure = 0.70; const f = smooth(0.42, 0.06, t); info.look.exposure += 0.42 * f; S.w.smoke.u.uFire.value.w *= 0.5 + 3.5 * f; S.w.fire.material.uniforms.k.value *= (1 + 1.2 * f) * smooth(1.05, 0.55, t); } },
    act(t, a) { a.brace = 0.6 * smooth(1.6, 1.9, t) * smooth(3.0, 2.4, t); },
    music: [[0, 'awe']],
    shots: [
      { to: 1.75, cam(c, S) { const w = S.w, P = w.pad, y = c.r.y0, x = P.x - 28, z = P.z - 40; c.low = null; c.p.set(x, y + w.h(x, z) + 3.4, z); c.l.set(w.rocket.position.x, y + lerp(13, 38, smooth(0.15, 1.1, c.k)) + (w.rocket.position.y - P.y) * 0.8, w.rocket.position.z); c.f = 68; c.hand = 0.7; c.shake = 0.03; } },
      { cam(c, S, t) { const w = S.w, P = w.rocket.position; c.at(lerp(1449, 1453, c.k), 2.5, 0.55, c.p); c.l.set(P.x, 0, P.z).sub(c.p).setY(0).normalize().multiplyScalar(60).add(c.p); c.l.y = c.p.y + 9 + (P.y - w.pad.y) * 0.30; c.f = 44; c.hand = 0.7; } },
    ],
  },
  {
    id: 'empty', kind: 'arrive', from: 'valley', place: 1297, len: 3.9, v: 12, out: 0.9, build(g, w) { return { g, w }; }, start(S) { S.i = -1; S.gone = false; },
    /** the sun stands lower in the first picture, for the sake of the shadows. The cut hides that it goes up again */
    update(t, dt, S) { const w = S.w; w.sunDir.set(0.62, t < 2.7 ? 0.235 : 0.42, 0.50).normalize(); w.light.position.copy(w.sunDir);
      // a trail of dust, by which one finds him in all that space
      const r = S.g.rider, P = r.root.position, h = r.heading, i = Math.floor(t / 0.06); if (t >= 2.7) { if (!S.gone && !w.lift) w.smoke.clear(); S.gone = true; } else if (i !== S.i) { S.i = i; const k = i % 2 ? 0.8 : -0.8, x = P.x + Math.sin(h) * 1.6 + Math.cos(h) * k, z = P.z + Math.cos(h) * 1.6 - Math.sin(h) * k; w.smoke.emit(x, w.h(x, z) + 0.3, z, -Math.sin(h) * 2.2, 0.8, -Math.cos(h) * 2.2, 2.4, 0.6, 3.4, 0.30); } }, stop(S) { S.w.sky_(S.w.eve); }, music: [[0, 'calm']],
    shots: [{ to: 2.7, cam(c) { c.at(1262, -34, lerp(13, 17, c.k), c.p); c.me(0, 11.5, 0, c.l); c.f = 46; } }, { cam(c) { c.me(1.7, 0.8, -5.2, c.p); c.me(-0.2, 1.3, 6, c.l); c.f = 50; } }],
  },
];
/** pieces of the edge that break away under his wheels and fall */
function stones(S, w, R) {
  const src = w.swayers.filter((m) => m.geometry.boundingSphere.radius < 0.4)[0], n = 11, mat = Object.assign(src.material.clone(), { onBeforeCompile: src.material.onBeforeCompile, customProgramCacheKey: src.material.customProgramCacheKey }), m = new THREE.InstancedMesh(src.geometry, mat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), X = V3(), L = [];
  for (let i = 0; i < n; i++) { const v = (R() - 0.5) * 6; spot(edgeA(v) + 0.1, v); L.push({ t: J.off + R() * 0.35 - 0.03, x: p.x, y: w.h(p.x, p.z) + LIFT - 0.05, z: p.z, k: 0.2 + 0.5 * R() ** 2, f: 0.8 + 2.2 * R(), a: V3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), w: 3 + 6 * R(), r: R() * 6 }); }
  mat.color.multiplyScalar(0.55); m.frustumCulled = false; m.renderOrder = -6; S.root.add(m); S.roll = (t) => { L.forEach((o, i) => { const d = Math.max(0, t - o.t); Q.setFromAxisAngle(o.a, o.r + o.w * d); X.set(o.x + FX * o.f * d, o.y - G / 2 * d * d, o.z + FZ * o.f * d); m.setMatrixAt(i, M.compose(X, Q, q.setScalar(d > 2 || t < 4.2 ? 0 : o.k))); }); m.instanceMatrix.needsUpdate = true; }; S.roll(0);
}
