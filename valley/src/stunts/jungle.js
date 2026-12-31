// The scenes of the dinosaur jungle: the T. rex hunts the jeep over a broken bridge, a mother with her calf, and the first look into the forest.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Rig } from '../bones.js';
import { at } from '../land.js';
import { clamp, lerp, smooth, rng, vnoise } from '../noise.js';
import { paint, tex, U, HAZE_G } from '../look.js';
import { PRE } from '../crossing.js';
import { NOISE, bite } from '../worlds/base.js';

const TAU = Math.PI * 2, fr = (x) => x - Math.floor(x), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), V3 = () => new THREE.Vector3();
const p = V3(), a = V3(), b = V3(), c3 = V3(), pole = V3(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
/** a soft line through points: [[x, y], ...] */
const line = (K) => (x) => { let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; const [x0, y0] = K[i], [x1, y1] = K[i + 1], h = x1 - x0, t = clamp((x - x0) / h), m = (j) => { if (j <= 0 || j >= K.length - 1) return 0; const d0 = (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0]), d1 = (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1); }, m0 = m(i) * h, m1 = m(i + 1) * h, t2 = t * t, t3 = t2 * t; return y0 * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + y1 * (3 * t2 - 2 * t3) + m1 * (t3 - t2); };

// ---------- the T. rex at a run
const STRIDE = (v) => lerp(2.6 + 0.75 * v, 11.8, smooth(6, 12, v)), DUTY = (v) => lerp(0.64, 0.385, smooth(2, 11, v));
/** the foot: how far the ankle lies behind the toes (radians), while it carries and while it swings; how high the toes are lifted; how they are bent (down is more) */
const F = { carry: line([[0, 0.80], [0.18, 0.62], [0.6, 0.02], [1, -0.74]]), swing: line([[0, -0.74], [0.16, -1.25], [0.36, -1.45], [0.62, -0.35], [0.85, 0.86], [1, 0.80]]), high: line([[0, 0], [0.12, 0.34], [0.36, 1.25], [0.62, 1.05], [0.86, 0.36], [1, 0]]), roll: line([[0, -0.20], [0.10, 0], [0.62, 0], [1, 0.95]]), curl: line([[0, 0.95], [0.18, 1.35], [0.45, 1.05], [0.78, -0.10], [0.92, -0.34], [1, -0.20]]) };
/** the way of a foot from one place to the next: off at once, over quickly, down without sliding */
const fly = (s, r = 0.24) => { const k = 1 / (1 - r); return s < r ? k * s * s / (2 * r) : s > 1 - r ? 1 - k * (1 - s) ** 2 / (2 * r) : k * (s - r / 2); };
const NECK = ['neck1', 'neck2', 'neck3', 'head'], TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'];

/** the same animal once more, from the model that is there already. Everything it does follows from the time alone */
class Runner {
  constructor(w, src, parent, floor) {
    src.rig.reset(); for (const n of src.o.spine) src.rig.b[n].o.scale.set(1, 1, 1); this.w = w; this.floor = floor; this.root = clone(src.root); this.body = new THREE.Group(); this.body.add(this.root); parent.add(this.body); this.body.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; if (m.isSkinnedMesh && m.material.map) m.material = skin(m.material); } });
    this.rig = new Rig(this.root); const B = this.rig.b, H = B.head.o.children.filter((m) => m.isMesh), h0 = src.rig.b.head.o.children.filter((m) => m.isMesh); this.lids = []; this.eyes = []; h0.forEach((m, i) => { if (src.lids.includes(m)) this.lids.push({ m: H[i], base: m.userData.base }); if (src.eye.includes(m)) this.eyes.push({ m: H[i], base: m.matrix.clone() }); }); { const o = this.eyes[0].m.material, wet = paint(new THREE.MeshPhysicalMaterial({ map: o.map, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.20 }), { key: 'jeyefilm', vertexPars: 'varying vec3 vRest;', transform: 'vRest = position;', fragPars: 'varying vec3 vRest;', color: 'diffuseColor.rgb *= mix(1.25, 0.10, smoothstep(-0.02,0.072,vRest.y))*mix(0.35,1.0,smoothstep(0.03,0.085,vRest.x));' }), hide = skin(null, this.lids[0].m.material); for (const e of this.eyes) e.m.material = wet; for (const l of this.lids) l.m.material = hide; }
    this.legs = [['L', 1, 0], ['R', -1, 0.5]].map(([s, k, at_]) => { const N = ['thigh', 'shin', 'meta', 'toes'].map((n) => n + s), f = B[N[2]].p, t = B[N[3]].p; return { b: N, k, at: at_, len: Math.hypot(f.y - t.y, f.z - t.z), side: f.x - t.x, rest: Math.atan2(-(f.z - t.z), f.y - t.y), high: t.y, reach: B[N[0]].p.distanceTo(B[N[1]].p) + B[N[1]].p.distanceTo(f), up: B[N[0]].p.clone(), S: [] }; }); this.hip = B.hips.p.clone();
  }
  /** way(t): [metre, side]. Lays out the whole run beforehand: where it is, how fast, and the spot of ground for every single step */
  plan(way, t0, t1, { phase = 0, hz = 120, wide = 0.40, turn, halt } = {}) {
    const n = (this.n = Math.ceil((t1 - t0) * hz)), A = () => new Float32Array(n + 1), x = (this.x = A()), z = (this.z = A()), D = (this.D = A()), yaw = (this.yaw = A()), v = (this.v = A()), f = (this.f = A()); this.t0 = t0; this.hz = hz;
    for (let i = 0; i <= n; i++) { const [s, side] = way(t0 + i / hz); at(s, side, p); x[i] = p.x; z[i] = p.z; if (i) D[i] = D[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); if (!i) yaw[0] = p.heading + Math.PI; }
    const w = 14; for (let i = 0; i <= n; i++) { const l = Math.max(0, i - w), r = Math.min(n, i + w); v[i] = (D[r] - D[l]) / (r - l) * hz; yaw[i] = D[r] - D[l] > 0.05 ? Math.atan2(x[r] - x[l], z[r] - z[l]) : i ? yaw[i - 1] : turn ?? yaw[0]; } f[0] = phase; for (let i = 1; i <= n; i++) f[i] = f[i - 1] + (v[i] > 0.05 ? v[i] / STRIDE(v[i]) / hz : 0);
    const spot = (i, l, on) => { const s = Math.sin(yaw[i]), c = Math.cos(yaw[i]), side = l.k * lerp(0.62, wide, smooth(2, 9, v[i])), P = V3().set(x[i] + c * side + s * on, 0, z[i] - s * side + c * on); P.y = this.floor(P.x, P.z); return { P, yaw: yaw[i] }; };
    for (const l of this.legs) { l.S = []; let i = 0; while (i <= n) { const on = (j) => fr(f[j] + l.at) < DUTY(v[j]); if (!on(i)) { i++; continue; } const i0 = i; while (i < n && on(i + 1) && f[i + 1] >= f[i] && !(fr(f[i + 1] + l.at) < fr(f[i] + l.at) - 0.5)) i++; const i1 = i, last = i1 >= n - 1, first = i0 === 0, d = lerp(D[i0], D[i1], last && !first ? 1 : first ? (fr(f[0] + l.at) / DUTY(v[0]) < 0.5 ? 0.6 : 0) : 0.47); let m = i0; while (m < i1 && D[m] < d) m++; l.S.push({ i0, i1, ...spot(m, l, last && v[n] < 0.3 ? 0.35 + (l.k > 0 ? 0.55 : -0.30) : 0.32) }); i++; } }
    // coming to a stop: [leg, comes down at, leaves at, how far ahead of the body of that moment]; without a leaving time it is where the animal ends up standing
    if (halt) for (const j of [0, 1]) { const l = this.legs[j], L = halt.filter((h) => h[0] === j), I = (t) => Math.round((t - t0) * hz); l.S = l.S.filter((s) => s.i0 < I(L[0][1]) - 12); for (const [, on, off, far] of L) l.S.push({ i0: I(on), i1: off ? I(off) : n, ...spot(off ? I(on) : n, l, far) }); }
  }
  /** n: { jaw, look: [yaw, pitch], neck: [4 turns], low, lean, arms, lid, hunch } */
  pose(t, o = {}) {
    const R = this.rig, u = clamp((t - this.t0) * this.hz, 0, this.n), i = Math.min(this.n - 1, Math.floor(u)), k = u - i, of = (A) => lerp(A[i], A[i + 1], k), yaw = this.yaw[i] + wrap(this.yaw[i + 1] - this.yaw[i]) * k, v = of(this.v), f = of(this.f), run = smooth(1, 9, v), go = smooth(0.1, 2.5, v), D = DUTY(v), B = this.body; R.reset();
    const x = of(this.x), z = of(this.z); let hi = 0; const legs = this.legs.map((l) => { const S = l.S; let j = 0; while (j < S.length - 1 && S[j + 1].i0 <= u) j++; const s = S[j], n = S[j + 1]; let r; if (!s) r = { G: a.clone().set(x, this.floor(x, z), z), yaw, u: 0.5 }; else if (u <= s.i1 || !n) r = { G: s.P, yaw: s.yaw, u: clamp((u - s.i0) / Math.max(1, s.i1 - s.i0)), hold: s.i1 >= this.n - 1 }; else { const w = clamp((u - s.i1) / (n.i0 - s.i1)), e = fly(w); r = { G: V3().lerpVectors(s.P, n.P, e), yaw: s.yaw + wrap(n.yaw - s.yaw) * smooth(0.1, 0.9, w), s: w }; } hi += (r.s === undefined ? r.G.y : lerp(s.P.y, n.P.y, r.s)) / 2; return r; });
    B.position.set(x, hi, z); B.rotation.y = yaw; this.at = B.position; this.speed = v;
    // the body falls onto the leg that carries and is thrown up again by the push from the ankle
    const w2 = 2 * TAU * (f - D / 2), w1 = TAU * (f - D / 2), beat = Math.cos(w2), bob = -(0.105 * beat + 0.025 * Math.cos(2 * w2 + 0.5)) * run - 0.05 * beat * go * (1 - run), low = lerp(0.12, 0.50, run) + (o.low ?? 0), roll = 0.050 * Math.cos(w1) * go, tw = -0.105 * Math.cos(TAU * f - 0.25) * go, nod = 0.022 * Math.sin(w2 - 0.5) * run, lean = (o.lean ?? 0) + nod;
    a.copy(this.hip); a.x += 0.10 * Math.cos(w1) * go; a.y += bob - low; a.z += o.fore ?? 0; R.place('hips', a); R.turn('hips', lean, tw, roll); R.turn('belly', -lean * 0.3 + (o.arch ?? 0), -tw * 0.75, -roll * 0.5); R.turn('chest', -lean * 0.3 + (o.arch ?? 0), -tw * 0.75, -roll * 0.5);
    // the neck takes the blows out, so that the head stays on its line
    const L = o.look ?? [0, 0], N = o.neck ?? [0, 0, 0, 0], still = [0.55, 0.30, -0.25, -0.60], lag = Math.cos(w2 - 0.9) * run; NECK.forEach((m, j) => R.turn(m, N[j] + L[1] * 0.25 + (bob * 0.55 - nod * 0.4) * still[j] + 0.012 * lag * (j === 3 ? -1.4 : 0.5) - (j < 3 ? 0 : lean * 0.4), L[0] * [0.2, 0.24, 0.26, 0.30][j] - tw * 0.12 * (j < 2 ? -1 : 1), (o.tilt ?? 0) * 0.25 - L[0] * 0.03 + (o.shake ?? 0) * Math.sin(t * 34 + j) * 0.012)); R.turn('jaw', (o.jaw ?? 0.05) + 0.022 * Math.cos(w2 - 1.2) * run * smooth(0.05, 0.3, o.jaw ?? 0), 0, 0);
    // the tail is the counterweight: stiff, it swings against the hips and comes late
    TAIL.forEach((m, j) => R.turn(m, (o.tail ?? -0.02) * (j < 3 ? 1 : 0.4) + (0.018 * Math.cos(w2 - 0.8 - j * 0.45)) * run - lean * 0.12, (-tw * 0.34 * (j < 2 ? 1 : 0.6) + 0.030 * Math.cos(TAU * f - 1.0 - j * 0.42) * go) + 0.03 * Math.sin(t * 0.7 - j * 0.6) * (1 - go), 0));
    for (const s of ['L', 'R']) { const j = Math.cos(w2 - 1.4 + (s === 'L' ? 0 : 0.6)) * 0.10 * run + (o.arms ?? 0); R.turn('arm' + s, 0.35 * run + j, 0, 0); R.turn('hand' + s, -0.35 * run - j * 0.8, 0, 0); }
    // the legs last: the toes stay where they are, the foot rolls over them, knee and hip follow
    this.need = 0; this.tips = legs; this.legs.forEach((l, j) => { const r = legs[j], still_ = r.hold ? 1 - go : 0, mu = lerp(r.s === undefined ? F.carry(r.u) : F.swing(r.s), 0.30, Math.max(still_, 1 - go)), th = r.s === undefined ? F.roll(r.u) * (1 - Math.max(still_, 1 - go)) : F.curl(r.s) * go, G = r.G; b.set(G.x, G.y + (r.s === undefined ? 0 : F.high(r.s) * lerp(0.45, 1, run)), G.z).sub(B.position).applyAxisAngle(Y, -yaw); qy.setFromAxisAngle(Y, wrap(r.yaw - yaw));
      // toes: rolled about their tips when they push off, about the pad when they land
      const h = l.high, c = Math.cos(th), s = Math.sin(th), up = th > 0 ? h * c + 0.80 * s : h + 0.10 * Math.abs(s), on = th > 0 ? 0.80 * (1 - c) + h * s : 0; c3.set(0, up, on).applyQuaternion(qy).add(b); const T = c3.clone(); a.set(l.side, Math.cos(mu) * l.len, -Math.sin(mu) * l.len).applyQuaternion(qy); c3.add(a); q.setFromAxisAngle(X, l.rest - mu).premultiply(qy); pole.set(l.k * 0.16, 0, 1); R.reach(l.b[0], l.b[1], l.b[2], c3, pole, q); R.setWorld(R.b[l.b[3]], q.setFromAxisAngle(X, th).premultiply(qy).multiply(R.b[l.b[3]].r)); this.need = Math.max(this.need, R.now(l.b[0], a).distanceTo(c3) - l.reach); r.T = T; });
    const lid = o.lid ?? 0; for (const l of this.lids) l.m.matrix.copy(l.base).multiply(M4.makeRotationZ(0.62 - 1.75 * lid)); for (const l of this.eyes) l.m.matrix.copy(l.base).multiply(M4.makeRotationY(o.eye ?? 0));
  }
  /** where a point fixed to a bone is, in this world's metres; the point is given in the resting model */
  spot(name, rest, out) { const k = this.rig.b[name]; this.rig.carry(name, rest, out); return out.applyAxisAngle(Y, this.body.rotation.y).add(this.body.position); }
}
const M4 = new THREE.Matrix4();
/** its skin for the lens: the same photograph, and from close by the scales stand out of it as relief */
function skin(old, lid) {
  const m = lid ? new THREE.MeshStandardMaterial({ color: new THREE.Color(0.085, 0.038, 0.017), roughness: 0.8, side: 2 }) : new THREE.MeshStandardMaterial({ map: old.map, normalMap: old.normalMap, roughnessMap: old.roughnessMap, metalnessMap: old.metalnessMap, aoMap: old.aoMap, roughness: old.roughness, metalness: old.metalness, side: old.side, color: old.color.clone() }); if (old) { m.normalScale.copy(old.normalScale); m.name = old.name; }
  return paint(m, { key: 'jskinfilm' + (lid ? 'lid' : ''), vertexPars: 'varying vec3 vRest;', transform: 'vRest = position;', fragPars: `varying vec3 vRest; float gS, gN; vec2 sc(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 9.0, e = 9.0; for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++){ vec3 o = vec3(x,y,z), h = fract(sin(vec3(dot(i+o,vec3(12.9,78.2,37.7)),dot(i+o,vec3(39.3,11.1,83.1)),dot(i+o,vec3(73.1,52.2,9.1))))*43758.5); vec3 r = o+0.5+0.38*(h-0.5)-f; float q = dot(r,r); if (q < d) { e = d; d = q; } else e = min(e, q); } return sqrt(vec2(d,e)); }`,
    color: `gS = 0.0; gN = smoothstep(14.0,4.0,length(vHaze)); if (gN > 0.01){ vec2 c = sc(vRest*${lid ? '2.2*' : ''}mix(27.0, 17.0, smoothstep(4.2,2.5,vRest.z))+0.22*sin(vRest.yzx*19.0)+0.12*sin(vRest.zxy*47.0)); gS = smoothstep(0.02,0.30,c.y-c.x); diffuseColor.rgb *= mix(1.0, mix(0.62, 1.08, gS), gN*0.75); }`,
    rough: 'roughnessFactor = clamp(roughnessFactor*0.75, 0.36, 0.9);', normalMap: `if (gN > 0.01){ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1), hx = dFdx(gS), hy = dFdy(gS); vec3 gr = sign(det)*(hx*r1+hy*r2); normal = normalize(abs(det)*normal-gr*0.0045*gN); }` });
}

// ---------- the lie of the escape: when things happen (seconds of film) and at which metre
const LEN = 9.3, TK = 6.74, TL = TK + 0.70, SPEED = 14.1, V = line([[0, 8.8], [2.3, 8.8], [3.2, 10], [5, 13.4], [6, SPEED], [TL, SPEED], [TL + 0.16, 11.6], [LEN, 11.0]]);
const ROLL = (() => { const n = Math.ceil(LEN * 120), D = new Float64Array(n + 2); for (let i = 0; i <= n; i++) D[i + 1] = D[i] + V((i + 0.5) / 120) / 120; return (t) => { const u = clamp(t, 0, LEN) * 120, i = Math.floor(u); return lerp(D[i], D[i + 1], u - i); }; })();
/** the jeep's metre; he leaves the broken bridge at LIP; the gully lies between the edges E1 and E2 */
const S0 = 2260 - PRE * V(LEN) + 0.05 - ROLL(LEN), S = (t) => S0 + ROLL(t), LIP = S(TK), E1 = LIP - 3.2, E2 = LIP + 7.2, REAR = 1.9, NOSE = 6.2, POND = [S(1.40) + 1.32, 0.80];
const hum = (x, y) => 0.5 + 0.5 * vnoise(x, y);
/** the two edges of the gully, seen from above; it closes far out between the trees */
const shut = (d) => smooth(15, 21.5, Math.abs(d)), rough = (d) => smooth(1.7, 5, Math.abs(d)), mid = (E1 + E2) / 2, edge1 = (d) => lerp(E1 + 0.25 * (hum(d * 0.9, 3) - 0.5) + rough(d) * 2.6 * (hum(d * 0.23, 7) - 0.62), mid - 0.3, shut(d)), edge2 = (d) => lerp(E2 + 0.25 * (hum(d * 0.9, 13) - 0.5) + rough(d) * 2.6 * (hum(d * 0.21, 17) - 0.36), mid + 0.3, shut(d));

/** rock and old masonry: one stone photographed from three sides, moss where rain falls, dark further down. inst: many pieces at once */
function rock(key, { inst = false, code = '' } = {}) {
  const I = inst ? 'instanceMatrix*' : '', N = inst ? 'mat3(instanceMatrix)*' : '';
  return paint(new THREE.MeshStandardMaterial({ roughness: 0.9 }), { key: 'jgorge' + key, uniforms: { tRk: { value: tex('cliff') }, tRn: { value: tex('cliff_n') }, tMd: { value: tex('mud') } }, vertexPars: 'varying vec3 vR, vRn; varying float vI;', transform: `vR = (${I}vec4(transformed,1.0)).xyz; vRn = normalize(${N}normal); vI = ${inst ? 'fract(instanceMatrix[3].x*3.71+instanceMatrix[3].z*7.13+instanceMatrix[3].y*1.37)' : '0.5'};`,
    fragPars: `varying vec3 vR, vRn; varying float vI; uniform sampler2D tRk, tRn, tMd; ${NOISE} vec3 tr(sampler2D t, float k){ vec3 n = pow(abs(normalize(vRn)), vec3(3.0)); n /= n.x+n.y+n.z; return texture2D(t, vR.zy*k).rgb*n.x+texture2D(t, vR.xz*k).rgb*n.y+texture2D(t, vR.xy*k).rgb*n.z; }`,
    color: `{ float up = normalize(vRn).y, g = dot(tr(tRk, 0.42), vec3(0.4,0.4,0.2))/0.24, g2 = dot(tr(tRk, 0.11), vec3(0.4,0.4,0.2))/0.24; float n = fb(vR.xz*0.8+vR.y*0.6)*0.6+fb(vR.xy*3.1+vR.z*2.7)*0.4, run = fb(vec2((vR.x+vR.z)*2.6, vR.y*0.22)); vec3 c = vec3(0.150,0.143,0.118)*(0.30+0.60*g)*(0.45+0.60*g2)*(0.75+0.5*vI); c *= mix(0.42, 1.0, smoothstep(0.32,0.60,run*0.6+n*0.4)); float m = smoothstep(0.44,0.66,n*0.70+0.34*smoothstep(0.1,0.9,up)+0.16*(1.0-g)+0.10*run); ${code} c = mix(c, vec3(0.060,0.090,0.022)*(0.35+0.9*g)*(0.6+0.8*fb(vR.xz*9.0+vR.y*7.0)), m*0.92); c *= mix(1.0, 0.16, smoothstep(-0.8,-7.5,vR.y)); diffuseColor = vec4(c, 1.0); }`,
    rough: 'roughnessFactor = 0.84;', normalMap: '{ vec3 b = tr(tRn, 0.42)*2.0-1.0; normal = normalize(normal+(viewMatrix*vec4(b.x*0.8, b.y*0.5, -b.y*0.5, 0.0)).xyz*0.85); }' });
}
const shape = (P, I, A) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (A) g.setAttribute('aRoad', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
/** a hewn stone with worn edges, one metre each way */
const block = (seed) => { const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), P = g.attributes.position, N = g.attributes.normal, n = 9; for (let i = 0; i < P.count; i++) { const v = [P.getX(i) * 2, P.getY(i) * 2, P.getZ(i) * 2], l = (Math.abs(v[0]) ** n + Math.abs(v[1]) ** n + Math.abs(v[2]) ** n) ** (1 / n), k = 0.5 / l * (0.95 + 0.10 * hum(v[0] * 1.7 + seed * 9 + v[2], v[1] * 1.7 + v[2] * 1.3)); P.setXYZ(i, v[0] * k, v[1] * k, v[2] * k); const w = v.map((x) => Math.sign(x) * Math.abs(x / l) ** (n - 1)), m = Math.hypot(...w) || 1; N.setXYZ(i, w[0] / m, w[1] / m, w[2] / m); } g.deleteAttribute('uv'); return g; };
const many = (geo, mat, L, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((l, i) => m.setMatrixAt(i, set(l))); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; return m; };
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _S = V3(), _P = V3();
/** [x, y, z, size or [sizes], turn, tiltX, tiltZ, taller] */
const set = (l) => _M.compose(_P.set(l[0], l[1], l[2]), _Q.setFromEuler(_E.set(l[5] ?? 0, l[4] ?? 0, l[6] ?? 0, 'YXZ')), Array.isArray(l[3]) ? _S.set(...l[3]) : _S.set(l[3], l[3] * (l[7] ?? 1), l[3]));

/** the gully, the broken bridge over it, and everything that has to make room for them */
async function gorge(w, root) {
  const road = (s) => w.lift(s), y1 = road(LIP) + 1.15, land = S(TL), drop = TL - TK, up = (road(land) - y1 + 4.905 * drop * drop) / drop, slope = up / SPEED, R = rng(77), ground = (s, d) => { at(s, d, p); return w.h(p.x, p.z); };
  /** height of the roadway: the ground, and from about ten metres before the edge the ramp of the old bridge */
  const deck = (s) => { const g = road(s), l = y1 + slope * (s - LIP), k = l - g; return s > LIP + 1.6 ? g : k < -0.12 ? g : k > 0.12 ? l : g + (k + 0.12) ** 2 / 0.48; };
  // ---- the ground again, up to the edge, and the net of the world without this piece
  const A = E1 - 7, B = E2 + 8, W = 22, cols = []; for (let d = -W - 0.9; d < W + 0.9; d += Math.abs(d) < 5 ? 0.4 : 0.8) cols.push(d); cols.push(W + 0.9); const top = { P: [], A: [], I: [] }, put = (s, d, y) => { at(s, d, p); top.P.push(p.x, y ?? w.h(p.x, p.z) - 0.02, p.z); top.A.push(d, s - w.from); return top.P.length / 3 - 1; };
  for (const [from, to, n] of [[() => A - 0.9, edge1, 14], [edge2, () => B + 0.9, 14]]) { const base = top.P.length / 3; for (const d of cols) for (let i = 0; i <= n; i++) { const s = lerp(from(d), to(d), i / n), lip = from === edge2 ? i === 0 : i === n; put(s, d, lip ? ground(s, d) - 0.10 : undefined); } for (let c = 0; c < cols.length - 1; c++) for (let i = 0; i < n; i++) { const a0 = base + c * (n + 1) + i, b0 = a0 + n + 1; top.I.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); } }
  const floorMat = w.root.children.find((m) => m.userData.tile).material, bank = new THREE.Mesh(shape(top.P, top.I, top.A), floorMat); if (bank.geometry.attributes.normal.getY(3) < 0) { const I = bank.geometry.index.array; for (let i = 0; i < I.length; i += 3) { const x = I[i]; I[i] = I[i + 1]; I[i + 1] = x; } bank.geometry.computeVertexNormals(); } bank.receiveShadow = true; bank.renderOrder = 1; root.add(bank); await bite();
  const swap = []; for (const m of [...w.root.children]) { if (!m.userData.tile) continue; await bite(); const G = m.geometry, r = G.attributes.aRoad, I = G.index, L = []; let cut = 0; for (let i = 0; i < I.count; i += 3) { const a0 = I.getX(i), b0 = I.getX(i + 1), c0 = I.getX(i + 2), d = (r.getX(a0) + r.getX(b0) + r.getX(c0)) / 3, s = (r.getY(a0) + r.getY(b0) + r.getY(c0)) / 3 + w.from; if (Math.abs(d) < W && s > A && s < B) cut++; else L.push(a0, b0, c0); } if (cut) { const g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(L); g.boundingSphere = G.boundingSphere; swap.push([m, G, g]); } }
  // ---- its walls: earth full of roots at the top, then rock in ledges, and the dark
  { const rows = 13, P = [], I = [], prof = (j, side) => { const k = j / rows; return [-(0.45 * Math.sin(Math.min(1, k * 4) * Math.PI)) + 1.9 * k * k, -9.5 * k ** 1.15]; }, H = 2 * rows + 2; for (const d of cols) for (let j = 0; j < H; j++) { const far = j > rows, k = far ? H - 1 - j : j, [o, y] = prof(k), e = far ? edge2(d) : edge1(d), g = ground(e, d) - 0.10, wild = smooth(0, 1.5, k), ledge = (hum(d * 0.55 + (far ? 40 : 0), y * 0.9) - 0.5) * 1.5 + (hum(d * 1.9 + (far ? 9 : 0), y * 2.1) - 0.5) * 0.6, s = e + (far ? -1 : 1) * (o + ledge * wild) * (1 - shut(d) * 0.9), yy = g + y * (1 - shut(d) * 0.97); at(clamp(s, edge1(d) - 1.2, edge2(d) + 1.2), d, p); P.push(p.x, yy, p.z); }
    for (let c = 0; c < cols.length - 1; c++) for (let j = 0; j < H - 1; j++) { const a0 = c * H + j, b0 = a0 + H; I.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); } const g = shape(P, I); if (g.attributes.normal.getY(H * 20 + rows) < 0) { for (let i = 0; i < I.length; i += 3) { const x = I[i]; I[i] = I[i + 1]; I[i + 1] = x; } g.setIndex(I); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, rock('wall', { code: 'float soil = smoothstep(-1.9,-0.5,vR.y+0.9*(n-0.5)); vec3 md = texture2D(tMd, vR.xz*0.4+vR.y*0.4).rgb; c = mix(c, vec3(0.105,0.070,0.043)*(0.4+1.9*md.r)*(0.6+0.8*n), soil); m *= 1.0-0.6*soil*(1.0-smoothstep(0.55,0.9,up));' })); m.receiveShadow = true; m.castShadow = true; root.add(m); } await bite();
  // ---- the bridge: two courses of big stones on a vault whose crown has fallen
  const L = [], stone = (s, d, y, a0, b0, c0, j = 1) => { const hd = at(s, d, p).heading; L.push([p.x, y, p.z, [a0, b0, c0], hd + (R() - 0.5) * 0.07 * j, (R() - 0.5) * 0.06 * j - Math.atan(slope) * 0, (R() - 0.5) * 0.05 * j]); const l = L.at(-1); l[5] += slope * (s < LIP + 1 ? 1 : 0); return l; };
  const under = (s) => (s < E1 ? 9 : 0.62 + 1.9 * ((LIP - s) / 3.2) ** 2); let s0 = LIP - 12; while (deck(s0) - road(s0) < 0.10) s0 += 0.1;
  for (let i = 0; ; i++) { const len = 0.62, s = LIP - 0.31 - i * len; if (s < s0) break; const y = deck(s), g = Math.min(ground(s, 1.8), ground(s, -1.8)); for (let c = 0; c < 5; c++) { const d = (c - 2) * 0.66 + (i % 2 ? 0.10 : -0.10), h = 0.30 + 0.10 * R(); if (!i && (c === 0 || c === 3)) continue; stone(s + (i ? 0 : (R() - 0.7) * 0.5), d, y - h / 2 + (R() - 0.5) * 0.02, 0.66, h, len * 1.02); }
    for (const k of [-1, 1]) { let yy = y - 0.30; const low = Math.max(s < E1 + 0.4 ? g - 0.5 : -99, y - under(s)); while (yy > low + 0.12) { const h = Math.min(0.36 + 0.14 * R(), yy - low + 0.1); stone(s + (R() - 0.5) * 0.16, k * (1.48 + 0.10 * R()), yy - h / 2, 0.62, h, len * (0.95 + 0.25 * R()), 1.4); yy -= h * 0.97; } if (R() > 0.34 && i > 0) stone(s, k * 1.70, y + 0.13, 0.32, 0.36 + 0.16 * R(), len * (0.8 + 0.3 * R()), 2.2); }
    if (s > E1 - 0.6) for (let c = -1; c <= 1; c++) { let yy = y - 0.30; const low = y - under(s); while (yy > low + 0.15) { const h = 0.40 + 0.12 * R(); stone(s + (R() - 0.6) * 0.3, c * 0.72 + (R() - 0.5) * 0.1, yy - h / 2, 0.76, h, len, 1.3); yy -= h * 0.96; } } }
  for (let i = 0; i < 5; i++) for (let c = 0; c < 5; c++) { const s = E2 - 0.9 + i * 0.6; if (i === 0 && R() < 0.6) continue; stone(s, (c - 2) * 0.68, road(s) - 0.17 + (R() - 0.5) * 0.03, 0.68, 0.36, 0.6, 1.5); if (i < 3 && (c === 0 || c === 4 || i === 0)) for (let q_ = 1; q_ < 4 - i; q_++) stone(s + R() * 0.2 + 0.15 * q_, (c - 2) * 0.66, road(s) - 0.17 - q_ * 0.42, 0.7, 0.44, 0.7, 2); }
  const mat = rock('stone', { inst: true }), geo = block(3), masonry = many(geo, mat, L); root.add(masonry); await bite();
  // ---- stones that the wheels break loose
  const loose = [0, 1, 2, 3, 4, 5, 6].map((i) => { const d = [-0.9, 0.7, -0.62, 0.95, 0.1, -0.2, 0.8][i], s = LIP + 0.04 + 0.16 * R(); at(s, d, p); return { l: [p.x, deck(LIP) - 0.16 - 0.24 * (i > 3), p.z, [0.3 + 0.32 * R(), 0.22 + 0.14 * R(), 0.26 + 0.2 * R()], p.heading, 0, 0], at: 0.05 + 0.10 * R() + (i > 3 ? 0.12 : 0), v: [Math.sin(p.heading), Math.cos(p.heading)], k: 1.3 * R(), w: (R() - 0.5) * 7 }; }), crumbs = many(geo, mat, loose.map((o) => o.l)); root.add(crumbs);
  // ---- what grows on its edges
  const from = (n) => w.patches.find((q_) => q_.name === n && q_.n).meshes[0], grow = (n, list, shadow = false) => { const m = from(n), g = many(m.geometry, m.material, list, shadow); g.renderOrder = m.renderOrder; root.add(g); return g; }, E = { fern: [], roots: [], bush: [], vine: [] };
  for (let i = 0; i < 90; i++) { const d = (R() < 0.5 ? -1 : 1) * lerp(1.9, 17, R() ** 1.3), far = R() < 0.55, s = far ? edge2(d) + 0.15 + 0.5 * R() : edge1(d) - 0.15 - 0.5 * R(), y = ground(s, d); E.fern.push([p.x, y - 0.12, p.z, lerp(0.55, 1.15, R()), R() * 6.28, (R() - 0.5) * 0.4, (R() - 0.5) * 0.4, 1]); }
  for (let i = 0; i < 26; i++) { const d = (i % 2 ? -1 : 1) * lerp(1.9, 13, R()), far = i % 3 > 0, s = far ? edge2(d) + 0.5 : edge1(d) - 0.5, h = at(s, d, p).heading, y = ground(s, d); E.roots.push([p.x, y - 0.18, p.z, 0.7 + 0.5 * R(), h + (far ? -Math.PI / 2 : Math.PI / 2) + (R() - 0.5) * 1.1, 0, -0.75 - 0.5 * R(), 1]); }
  for (let i = 0; i < 16; i++) { const d = (i % 2 ? -1 : 1) * lerp(2.4, 14, R()), far = i % 4 > 0, s = far ? edge2(d) - 0.05 : edge1(d) + 0.05, h = at(s, d, p).heading; E.vine.push([p.x, ground(s, d) - 0.05, p.z, lerp(0.7, 1.2, R()), h + (far ? 0 : Math.PI) + (R() - 0.5) * 0.6, 0, 0, 1]); }
  for (let i = 0; i < 46; i++) { const d = (i % 2 ? -1 : 1) * lerp(14, 23, R()), s = mid + (R() - 0.5) * 9, y = ground(s, d), k = lerp(1.8, 3.4, R()); E.bush.push([p.x, y + k * 0.2 - shut(d) * 0 - (Math.abs(d) < 17 ? 1.5 : 0), p.z, k, R() * 6.28, (R() - 0.5) * 0.5, (R() - 0.5) * 0.5, 0.9]); }
  grow('fern_0', E.fern); grow('roots', E.roots); grow('vine_0', E.vine); grow('bush', E.bush, true);
  return { deck, up, y1, slope, swap, crumbs, loose, ground, grow, inside: (s, d, m = 0) => Math.abs(d) < W && s > edge1(d) - m && s < edge2(d) + m };
}
/** water in the track. It shivers when something heavy sets its foot down: hits holds up to three moments */
function puddle(w, hits) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uSunO: U.uSunO, uHa: U.uHa, uHb: U.uHb, uHs: U.uHs, uHd: U.uHd, tC: { value: tex('jungle-spray') }, tM: { value: tex('mud') }, uT: { value: 0 }, uHit: { value: hits.map((h) => new THREE.Vector2(...h)) } }, vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vec4 l = vec4(position*vec3(2.6,1.0,4.4),1.0); vP = l.xz; vec4 w = modelMatrix*l; vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 vP; varying vec3 vW; uniform float uTime, uT; uniform vec2 uHit[3]; uniform vec3 uSunO; uniform sampler2D tC, tM; ${NOISE} ${HAZE_G} float roof(vec2 k, float l){ return smoothstep(0.25,0.6,textureLod(tC, fract(k)*0.47+0.015, l).a); }
      void main(){ float r = length(vP); vec2 d = vP/max(r,0.02); float sl = 0.0; for (int i=0;i<3;i++){ float a = uT-uHit[i].x; if (a < 0.0) continue; float R = 0.62*a, k = 44.0; float in_ = smoothstep(R+0.03,R-0.07,r); sl += uHit[i].y*in_*exp(-a*1.9)*exp(-r*0.55)*smoothstep(0.0,0.10,a)*cos(k*(r-R))*(0.75+0.25*sin(r*17.0-a*9.0)); }
        vec2 g = d*sl*0.15+vec2(sin(vP.x*9.0+uTime*0.9)+sin(vP.y*13.0-uTime*1.1), sin(vP.y*11.0+uTime*0.8)+sin(vP.x*15.0+uTime))*0.0016; vec3 v = cameraPosition-vW; float dist = length(v); v /= dist; vec3 n = normalize(vec3(-g.x,1.0,-g.y)); float F = min(0.02+0.98*pow(1.0-max(dot(n,v),0.0),4.2), 0.94); vec3 rv = reflect(-v,n); rv.y = abs(rv.y);
        vec2 k = rv.xz/(rv.y+0.22)*0.62+vW.xz*0.045; float gap = (1.0-roof(k,3.6))*(1.0-0.75*roof(k.yx*0.73+0.37,3.6)); vec3 c = hazeG(rv)*mix(0.10, 1.10, gap)*F; vec3 mud = texture2D(tM, vW.xz*0.5).rgb; c += vec3(0.030,0.021,0.012)*(0.5+1.6*mud.r)*(1.0-F); c += vec3(1.0,0.90,0.66)*pow(max(dot(n,normalize(v+uSunO)),0.0),240.0)*1.4*gap;
        vec2 e = vP/vec2(0.50,1.75); float edge = 1.0-length(e)+0.42*(fb(vP*2.3+5.0)-0.45)+0.06*(vn(vP*13.0)-0.5); float A = smoothstep(0.02,0.30,edge); float hz = hazeAmtG(dist, cameraPosition.y, vW.y-cameraPosition.y); c = mix(c, hazeG(-v), hz); gl_FragColor = vec4(c, A*0.97); }` }); const o = new THREE.Mesh(g, m); o.renderOrder = 2; return o;
}

// ---------- the T. rex in the escape
const GAP = line([[2.3, 3.0], [3.6, 6.4], [4.2, 5.6], [5.2, 2.6], [5.9, 1.6], [TK - 0.28, 0.45], [9, 0.45]]), TB = TK - 0.28, OUT = line([[2.2, -15.5], [2.6, -10.8], [3.0, -5.2], [3.4, -1.3], [3.8, 0.1], [4.6, 0.0], [5.4, 0.35], [6.4, 0.1], [9, 0.1]]), STOP = E1 - 1.75;
const chase = (t) => { const f = (x) => S(x) - REAR - NOSE - GAP(x); if (t <= TB) return [f(t), OUT(t)]; const r0 = f(TB), v0 = (f(TB) - f(TB - 0.02)) / 0.02, d = STOP - r0, T = 2 * d / v0, u = Math.min(t - TB, T); return [r0 + v0 * u - v0 * u * u / (2 * T), OUT(t)]; };
const LAIR = [2150.6, -8.8], WATCH = 0.95;
const JAW = line([[2.3, 0.12], [3.0, 0.40], [3.6, 0.30], [4.3, 0.34], [5.2, 0.58], [5.8, 0.44], [TK - 0.05, 0.66], [TK + 0.04, 0.68], [TK + 0.17, 0.0], [TK + 0.5, 0.05], [TL + 0.40, 0.10], [TL + 0.78, 0.64], [LEN, 0.62]]);
const DOWN = line([[2.3, 0.2], [3.2, 0.35], [4.2, 0.75], [5.2, 1.0], [TK - 0.1, 1.05], [TK + 0.12, 1.25], [TK + 0.6, 0.9], [TL + 0.35, 0.55], [TL + 0.8, 0.10], [LEN, 0.06]]);
const bites = (t) => smooth(TK - 0.10, TK + 0.12, t) * smooth(TK + 0.75, TK + 0.3, t), howl = (t) => smooth(TL + 0.40, TL + 0.80, t);
function hunt(t, rex) {
  const k = DOWN(t), l = bites(t), h = howl(t), brake = smooth(TB, TB + 0.25, t) * smooth(TB + 1.5, TB + 0.9, t);
  rex.pose(t, { jaw: JAW(t), neck: [0.34 * k - 0.16 * h, 0.26 * k - 0.10 * l - 0.10 * h, 0.06 * k - 0.24 * l + 0.05 * h, -0.42 * k - 0.05 * l + 0.10 * h], low: 0.34 * k * (1 - h) + 0.12 * brake, lean: 0.12 * k - 0.20 * brake - 0.10 * h, fore: 0.30 * l - 0.25 * brake * (1 - l), arch: -0.03 * h, shake: h, tail: -0.03 - 0.05 * brake, look: [lerp(0, 0.10 * Math.sin(t * 2.2), smooth(3.8, 4.4, t)), 0], arms: 0.2 * h });
}
/** what the lens has to see: from [metre, side, height] to [metre, side, height], and how much room around that line */
const VIEWS = [[POND[0] + 1.25, 2.35, 0.40, POND[0] - 0.5, 0.6, 0.1, 0.35], [POND[0] + 1.25, 2.35, 0.40, POND[0] - 12, 0, 1.2, 0.5], [2171, 4.9, 0.95, 2151, -5.5, 3.0, 1.5], [2171, 4.9, 0.95, 2160, 0, 1.2, 1.0], [S(LEN) + 6.5, 4.0, 1.3, E1 - 1, 0, 4.2, 1.3], [S(LEN) + 6.5, 4.0, 1.3, LIP + 14, 0.8, 2.6, 1.2], [S(TL) + 6.8, 3.3, 1.3, S(LEN) + 9.5, 4.4, 1.3, 1.9], [S(TL) + 6.8, 3.0, 1.3, S(TL) + 1.5, 3.8, 1.2, 0.9], [S(3.6) + 5, 2.5, 1.3, S(5.7) + 7, 2.3, 1.3, 0.8], [E2 + 6, 2.2, 5.4, LIP - 6, 0, 1.6, 1.5]];
/** he: the way over the bridge and through the air */
function leap(t, G) { const s = S(t), f = s + 1.32, b0 = s - 0.93, g = G.road(s); if (t < TK) { const y = (G.deck(f) * 0.93 + G.deck(b0) * 1.32) / 2.25; return [y - g, Math.atan((G.deck(f) - G.deck(b0)) / 2.25)]; } const u = t - TK, a0 = Math.atan(G.slope); if (t < TL) return [G.y1 + G.up * u - 4.905 * u * u - g, lerp(a0, -0.055, smooth(0, TL - TK, u) * 0.6 + 0.4 * u / (TL - TK))]; const e = t - TL; return [-0.15 * Math.sin(e * 13) * Math.exp(-e * 5.2), -0.055 * Math.cos(e * 11) * Math.exp(-e * 4.6)]; }

/** the small frame of his camera has nothing to look for in a film */
const quiet = (on) => { const f = document.getElementById('finder'); if (f) f.style.visibility = on ? 'hidden' : ''; };
const CUT = [1.46, 2.48, 3.72, 5.40, 6.24, TL - 0.04];
const film = {
  id: 'rex', kind: 'escape', to: 'scrap', len: LEN, v: V, slow: (t) => 1 - 0.70 * smooth(TK - 0.06, TK + 0.06, t) * smooth(TK + 0.56, TK + 0.42, t), side: (t, s0) => lerp(s0, 0.05, smooth(0.2, 2, t)),
  async build(g, w) {
    const root = new THREE.Group(), G = await gorge(w, root), Z = w.zoo; await bite(); G.road = (s) => w.lift(s);
    const floor = (x, z) => { const n = w.near(x, z), s = n.s, d = n.side, y = w.h(x, z); return Math.abs(d) < 1.9 && s < LIP + 0.5 ? Math.max(y, G.deck(s)) : y; }, rex = new Runner(w, Z.rex, root, floor), lair = at(...LAIR, p).heading + Math.PI - WATCH;
    rex.plan(chase, 2.2, LEN, { phase: 0.30, halt: [[0, TK + 0.13, TK + 0.62, 1.75], [1, TK + 0.38, 0, 0.80], [0, TK + 0.98, 0, -0.10]] }); const run = Object.fromEntries(['n', 'x', 'z', 'D', 'yaw', 'v', 'f', 't0'].map((k) => [k, rex[k]])), steps = rex.legs.map((l) => l.S); rex.plan(() => LAIR, 0, 2.6, { phase: 0.2, turn: lair }); const wait = Object.fromEntries(Object.keys(run).map((k) => [k, rex[k]])), feet = rex.legs.map((l) => l.S);
    const as = (k) => { Object.assign(rex, k ? run : wait); rex.legs.forEach((l, i) => { l.S = (k ? steps : feet)[i]; }); };
    // ---- puddle
    const pond = puddle(w, [[0.30, 1], [0.92, 1.5], [99, 0]]); at(POND[0], POND[1], p); pond.position.set(p.x, w.h(p.x, p.z) + 0.012, p.z); pond.rotation.y = p.heading; root.add(pond);
    const views = VIEWS.map(([s0, d0, y0, s1, d1, y1, r]) => { at(s0, d0, p); const A = [p.x, w.h(p.x, p.z) + y0, p.z]; at(s1, d1, p); return [...A, p.x - A[0], w.h(p.x, p.z) + y1 - A[1], p.z - A[2], r]; }), blocks = (x, y, z, k) => { for (const [X0, Y0, Z0, X1, Y1, Z1, r] of views) { const u = clamp(((x - X0) * X1 + (y - Y0) * Y1 + (z - Z0) * Z1) / (X1 * X1 + Y1 * Y1 + Z1 * Z1)); if (Math.hypot(X0 + X1 * u - x, Y0 + Y1 * u - y, Z0 + Z1 * u - z) < r + k) return true; } return false; };
    // ---- who has to make room: plants in the gully, and on the way of the animal
    const hide = []; { const way = []; for (let t = 2.2; t < 4; t += 0.04) { const [s, d] = chase(t); at(s, d, p); way.push([p.x, p.z]); } at(...LAIR, p); const lx = p.x, lz = p.z, fx = Math.sin(lair), fz = Math.cos(lair), low = /^(herb|fern_|lady|roots|moss|fungus)/;
      for (const P of w.patches) { await bite(); const L = []; for (let i = 0; i < P.n; i++) { const x = P.S[i * 16 + 12], y = P.S[i * 16 + 13], z = P.S[i * 16 + 14], n = w.near(x, z); if (n.d > 60) continue; const s = n.s, d = n.side, sz = Math.hypot(P.S[i * 16], P.S[i * 16 + 2]) * (P.S[i * 16 + 15] || 1); let out = s > 2130 && y < 9 && blocks(x, y + (/^(herb|fern|lady|mon|ele|phi|lea|ban|tree)/.test(P.name) ? 0.4 * sz : 0), z, /^trunk/.test(P.name) ? 0.7 : (/^(ban|tree)/.test(P.name) ? 1.6 : /^herb/.test(P.name) ? 0.15 : 0.55) * sz); if (s > E1 - 14 && s < E2 + 10 && Math.abs(d) < 24) { if (y < 9 && (G.inside(s, d, 0.45) || Math.abs(d) < 2.7 && s > LIP - 11 && s < E2 + 1.5)) out = true; if (y < 9 && d > 0 && d < 15 && s > E1 - 2 && s < E2 + 3 && !low.test(P.name)) out = true; } else if (y < 8 && s > 2130 && s < 2180 && d < 0 && d > -24) { const small = low.test(P.name), r = small ? 0.8 : 2.4; if (Math.abs(d) > 2) for (const q_ of way) if ((q_[0] - x) ** 2 + (q_[1] - z) ** 2 < r * r) { out = true; break; } const a0 = (x - lx) * fx + (z - lz) * fz, b0 = (x - lx) * fz - (z - lz) * fx; if (!small && a0 > -5 && a0 < 8 && Math.abs(b0) < 1.8) out = true; } if (out) L.push(i * 16 + 13); } if (L.length) hide.push([P, L]); } }
    await bite();
    // ---- the green it breaks through: every branch bends away when the body comes and swings back
    const R = rng(12), push = [], src = (n) => w.patches.find((q_) => q_.name === n && q_.n).meshes[0], kinds = { mid: [], banana_0: [], leavesd_0: [], bush: [] }; for (let i = 0; i < 44; i++) { const t = lerp(2.30, 3.05, (i + R()) / 44), [s, d] = chase(t), [s2, d2] = chase(t + 0.05), side = i % 2 ? 1 : -1, l = Math.hypot(s2 - s, d2 - d) || 1, nx = -(d2 - d) / l, ny = (s2 - s) / l, off = lerp(0.3, 3.0, R()), S_ = s + nx * off * side, D_ = d + ny * off * side; if (D_ > -3.6) continue; const kind = ['mid', 'banana_0', 'leavesd_0', 'mid', 'bush'][i % 5], y = G.ground(S_, D_), h = p.heading; const dir = V3().set(-Math.sin(h) * nx * side + Math.cos(h) * ny * side, 0, -Math.cos(h) * nx * side - Math.sin(h) * ny * side), fw = V3().set(-Math.sin(h) * (s2 - s) / l + Math.cos(h) * (d2 - d) / l, 0, -Math.cos(h) * (s2 - s) / l - Math.sin(h) * (d2 - d) / l); at(S_, D_, p); const levels = kind === 'mid' ? 3 : 1; for (let j = 0; j < levels; j++) kinds[kind].push({ base: [p.x, y - 0.1, p.z], up: j * 1.35 + (kind === 'mid' ? 0.8 : 0), k: kind === 'mid' ? lerp(1.5, 2.3, R()) : kind === 'bush' ? 2 : lerp(0.8, 1.15, R()), turn: R() * 6.28, dir: dir.addScaledVector(fw, 0.9).normalize(), t: t - 0.42, much: lerp(1.35, 0.6, off / 3), w: 5 + 3 * R() }); }
    for (const n in kinds) if (kinds[n].length) { const m = many(src(n).geometry, src(n).material, kinds[n].map(() => [0, 0, 0, 1])); push.push([m, kinds[n]]); root.add(m); }
    // ---- leaves close to the lens while it watches
    const veil = many(src('philo_0').geometry, src('philo_0').material, Array.from({ length: 7 }, () => [0, 0, 0, 1])); root.add(veil);
    this_cues(rex, steps, run); as(false); return { root, G, rex, w, Z, as, pond, hide, push, veil, floor, wheels: g.rider.rides.jeep?.wheels ?? [], eye: V3() };
  },
  start(S_, c) {
    quiet(true);
    const { w, G, Z } = S_, g = c.g; S_.wheels = g.rider.rides.jeep?.wheels ?? []; S_.y = S_.wheels.map((o) => o.o.position.y); for (const [m, , cut] of G.swap) m.geometry = cut; for (const [P, L] of S_.hide) for (const i of L) P.S[i] -= 1e4; S_.was = Z.rex.p.clone(); Z.rex.p.x += 4000; Z.rex.body.visible = false; S_.trap = w.root.children.filter((o) => o.isGroup && o !== S_.root && (() => { const n = w.near(o.position.x, o.position.z); return n.d < 9 && n.s > E1 - 2 && n.s < E2 + 3; })());
    const deep = w.water.depth.bind(w.water); w.water.depth = (x, z) => { const n = w.near(x, z), s = n.s, d = n.side; if (s > E1 - 9 && s < S(TL) - 1.2) return 0; if (((s - POND[0]) / 1.5) ** 2 + ((d - POND[1]) / 0.42) ** 2 < 1) return 0.06; return deep(x, z); }; S_.on = null;
  },
  stop(S_) { const { w, G, Z } = S_; quiet(false); for (const [m, full] of G.swap) m.geometry = full; for (const [P, L] of S_.hide) for (const i of L) P.S[i] += 1e4; Z.rex.p.copy(S_.was); for (const o of S_.trap) o.visible = true; delete w.water.depth; S_.wheels.forEach((o, i) => { o.o.position.y = S_.y[i]; }); },
  update(t, dt, S_, c) {
    const { G, rex } = S_, run = t >= CUT[1] - 0.03; if (S_.on !== run) { S_.on = run; S_.as(run); } for (const o of S_.trap) o.visible = false; S_.pond.material.uniforms.uT.value = t; S_.pond.visible = t < 2; S_.veil.visible = !run;
    if (run) hunt(t, rex); else { const k = smooth(2.20, 2.5, t); rex.pose(t, { low: 0.55, lean: 0.10 + 0.05 * k, neck: [0.30, 0.22, 0.05, -0.30 + 0.05 * k], fore: 0.5 * k * k, jaw: 0.02 + 0.12 * k, look: [0, 0], lid: 1 - smooth(1.68, 1.84, t), eye: lerp(0.06, -0.34, smooth(1.90, 2.30, t)) }); }
    // the ride's own wheels hang from their springs in the air and are pressed up when he lands
    const e = t - TL, u = t - TK, sag = u < 0 ? 0 : e < 0 ? -0.11 * smooth(0, 0.14, u) : 0.15 * Math.sin(e * 13) * Math.exp(-e * 5.2); S_.wheels.forEach((o, i) => { o.o.position.y = S_.y[i] + sag; });
    G.loose.forEach((o, i) => { const f = Math.max(0, u - o.at), l = o.l; G.crumbs.setMatrixAt(i, set([l[0] - o.v[0] * o.k * f, l[1] - 4.905 * f * f, l[2] - o.v[1] * o.k * f, l[3], l[4], o.w * f, o.w * 0.6 * f])); }); G.crumbs.instanceMatrix.needsUpdate = true;
    for (const [m, L] of S_.push) { m.visible = run && t < 6; if (!m.visible) continue; L.forEach((o, i) => { const f = t - o.t, k = f < 0 ? 0 : o.much * (smooth(0, 0.30, f) * (0.42 + 0.58 * Math.exp(-Math.max(0, f - 0.55) * 2.0) * Math.cos(Math.max(0, f - 0.55) * o.w))); q.setFromAxisAngle(a.set(o.dir.z, 0, -o.dir.x), k); b.set(0, o.up, 0).applyQuaternion(q); _Q.setFromAxisAngle(Y, o.turn).premultiply(q); m.setMatrixAt(i, _M.compose(_P.set(o.base[0] + b.x, o.base[1] + b.y, o.base[2] + b.z), _Q, _S.setScalar(o.k))); }); m.instanceMatrix.needsUpdate = true; }
  },
  act(t, a_, S_) { const [up, pitch] = S_.G ? leap(t, S_.G) : [0, 0], air = smooth(TK - 0.05, TK + 0.1, t) * smooth(TL + 0.05, TL - 0.05, t), hit = t > TL ? Math.exp(-(t - TL) * 4) : 0; a_.up = up; a_.pitch = pitch; a_.back = -0.95 * smooth(3.85, 4.15, t) * smooth(4.95, 4.65, t) - 0.8 * smooth(TL + 0.55, TL + 0.8, t) * smooth(LEN, LEN - 0.3, t); a_.lean = 0.7 * smooth(4.9, 5.2, t) * smooth(TK, TK - 0.3, t) - 0.35 * air; a_.brace = 0.8 * smooth(TK - 0.5, TK - 0.2, t) * smooth(TL + 0.6, TL + 0.25, t); a_.crouch = 0.6 * hit; a_.duck = 0.30 * hit; a_.stand = 0.5 * air; a_.tilt = 0.25 * Math.sin(t * 5) * smooth(4.9, 5.4, t) * smooth(6.2, 5.8, t); a_.pedal = 1; },
  cues: [], music: [[0, 'hush'], [CUT[0], 'dread'], [CUT[1], 'chase']],
  shots: [
    { to: CUT[0], cam(c) { if (c.tall) { c.at(POND[0] + 2.7, 1.75, 0.46, c.p); c.at(POND[0] - 3.0, 0.60, 0.42, c.l); } else { c.at(POND[0] + 1.25, 2.35, 0.40, c.p); c.at(POND[0] - 2.0, 0.05, 0.22, c.l); } c.f = 40; c.shake = 0.004 * Math.exp(-Math.max(0, c.t - 0.30) * 6) * (c.t > 0.30) + 0.007 * Math.exp(-Math.max(0, c.t - 0.92) * 6) * (c.t > 0.92); c.hand = 0.15; } },
    { to: CUT[1], cam(c, S_) { eyeShot(c, S_); } },
    { to: CUT[2], cam(c, S_, t) { c.at(2171, 4.9, 0.95, c.p); const k = smooth(0, 1, c.k); c.at(lerp(2157, 2164, k), -1.5, lerp(1.7, 2.0, k), c.l); if (c.tall) { const [s, d] = chase(t); at(lerp(2157, s + 4.5, k), lerp(-1.5, d, k), b); c.l.x = b.x; c.l.z = b.z; } c.f = 44; c.shake = 0.014 * thud(t); } },
    { to: CUT[3], cam(c, S_, t) { if (c.tall) { c.me(2.6, 1.35, 7.4, c.p); c.me(-0.66, 1.9, -5.2, c.l); } else { c.me(lerp(2.5, 2.2, c.k), 1.30, lerp(6.4, 5.6, c.k), c.p); c.me(lerp(-0.35, -0.2, c.k), 1.95, -3, c.l); } c.f = c.tall ? 33 : 25; c.shake = 0.010 * thud(t); } },
    { to: CUT[4], cam(c, S_, t) { c.at(LIP + 7.4, 3.4, 3.7, c.p); c.at(LIP - 3.2, -0.3, 1.15, c.l); c.f = 48; c.low = null; c.shake = 0.010 * thud(t); } },
    { to: CUT[5], cam(c, S_, t) { const k = smooth(CUT[4], CUT[5], t); c.at(LIP + 4.2, c.tall ? 11.8 : 8.2, 0.9, c.p); let m = lerp(LIP - 2.2, LIP + (c.tall ? 3.0 : 3.6), k); if (c.tall) m = 0.6 * Math.log(Math.exp((m - LIP) / 0.6) + Math.exp((S(t) - 2.9 - LIP) / 0.6)) + LIP; c.at(m, 0, 1.75, c.l); c.f = c.tall ? 58 : 50; c.low = null; } },
    { cam(c, S_, t) { if (c.tall) { c.me(lerp(3.0, 4.1, smooth(0.2, 1, c.k)), 1.3, 9.0, c.p); c.me(-0.9, 2.0, -9, c.l); } else { c.me(lerp(3.0, 3.6, smooth(0.2, 1, c.k)), 1.25, lerp(6.8, 6.0, c.k), c.p); c.me(-0.9, 2.0, -9, c.l); } c.f = c.tall ? 35 : 28; c.shake = 0.05 * Math.exp(-Math.max(0, t - TL) * 7) * (t > TL) + 0.006 * howl(t); } },
  ],
};
let STEPS_ = [];
/** how hard the ground shakes under a camera near the animal, from the moments its feet come down */
const thud = (t) => { let k = 0; for (const s of STEPS_) if (t >= s) k = Math.max(k, Math.exp(-(t - s) * 9)); return k; };
function this_cues(rex, steps, run) {
  const L = film.cues; L.length = 0; STEPS_ = steps.flatMap((s) => s.map((q_) => 2.2 + q_.i0 / 120)).filter((t) => t > 2.45).sort((x, y) => x - y);
  const him = (S_) => { const P = S_.rex.body.position; return { x: P.x, y: P.y + S_.w.root.position.y + 1, z: P.z }; }, on = (o) => (S_) => ({ ...him(S_), ...o }), with_ = (o) => (S_) => ({ ...him(S_), of: () => him(S_), ...o });
  // seconds of the world between two moments of the film: the riser is counted in those
  let real = 0; for (let t = CUT[4]; t < CUT[5]; t += 0.01) real += 0.01 / film.slow(t);
  L.push([0.28, 'step', { size: 0.6, gain: 0.45 }], [0.90, 'step', { size: 0.9, gain: 0.8 }], [CUT[0] + 0.02, 'growl', { gain: 0.9, len: 1.3 }], [CUT[1] + 0.02, 'wood', on({ size: 0.5, gain: 0.6 })], [CUT[1] + 0.04, 'roarbig', with_({ gain: 0.7 })], [4.95, 'launch', { gain: 0.8 }], [CUT[4], 'riser', { len: real, gain: 0.7 }], [TK - 0.10, 'drop', { gain: 0.9 }], [TK + 0.15, 'snap', on({ gain: 1.2 })], [TK + 0.30, 'wood', on({ size: 0.7, gain: 0.7 })], [TL, 'land', { size: 1 }], [TL + 0.14, 'roarbig', with_({ gain: 1.2 })]);
  for (const t of STEPS_) L.push([t, 'step', with_({ size: 1, gain: t > TK ? 0.7 : 1 })]); L.sort((x, y) => x[0] - y[0]);
}
/** the left eye, seen through dark leaves close to the lens. The camera stands still while the animal moves */
function eyeShot(c, S_) {
  const { rex, w } = S_, y0 = w.root.position.y, e = S_.eye; if (c.cut || !S_.from) { rex.spot('head', a.set(0.36, 5.452, 4.80), e); const yaw = rex.body.rotation.y, f = V3().set(Math.sin(yaw), 0, Math.cos(yaw)), l = V3().set(Math.cos(yaw), 0, -Math.sin(yaw)), P = (S_.from = e.clone().addScaledVector(l, 1.60).addScaledVector(f, 0.62)); P.y += 0.02; const d = e.clone().sub(P).normalize(), r = V3().crossVectors(d, Y).normalize(), u = V3().crossVectors(r, d);
    LEAVES.forEach(([x, y, z, k, turn, tip, tilt], i) => { b.copy(P).addScaledVector(r, x).addScaledVector(u, y).addScaledVector(d, z); S_.veil.setMatrixAt(i, set([b.x, b.y, b.z, k, turn, tip, tilt, 1])); }); S_.veil.instanceMatrix.needsUpdate = true; }
  c.p.copy(S_.from).lerp(e, 0.10 * c.k); c.p.y += y0; c.l.copy(e); c.l.y += y0 - 0.02; c.f = 25; c.hand = 0.2; c.blur = 0.6; c.low = null;
}
/** right, up, away from the lens (metres), size, turn, tilt */
const LEAVES = [[-0.50, -0.62, 0.95, 0.42, 0.4, 0.1, 0.2], [0.52, -0.60, 0.90, 0.40, 2.5, 0.2, -0.2], [0.62, 0.52, 1.05, 0.42, 1.2, 2.8, 0.2], [-0.66, 0.55, 1.1, 0.45, 4.0, 2.9, -0.2], [0.05, -0.78, 1.0, 0.40, 5.2, 0.1, 0.1], [1.0, 0.9, 1.9, 0.9, 3.1, 0.4, 0.6], [0.3, 1.3, 1.4, 1.0, 0.4, 0.3, 0.2]];
/** mother and calf stand in their clearing on the left of the road: metre, side */
const COW = [[2012.8, -12.2], [2003, -14.0]], CALF = [[2002.4, -14.9], [2018, -14.6]];
const family = {
  id: 'calf', kind: 'moment', at: 1979, len: 5.0, out: 1.8, v: 8.8, side: (t, s0) => lerp(s0, 0.4, smooth(0, 1.5, t)),
  build(g, w) { const root = new THREE.Group(), src = (n) => w.patches.find((q_) => q_.name === n && q_.n)?.meshes[0], L = src('philo_0'), leaves = many(L.geometry, L.material, NEAR.map(([s, d, y, k, turn, tip, tilt]) => { at(s, d, p); return [p.x, w.h(p.x, p.z) + y, p.z, k, turn, tip, tilt, 1]; })); root.add(leaves);
    // the lianas that hang where the lens rises
    const hide = w.patches.filter((P) => /^rope/.test(P.name)).map((P) => [P, Array.from({ length: P.n }, (_, i) => i * 16).filter((i) => { const n = w.near(P.S[i + 12], P.S[i + 14]); return n.s > 2002 && n.s < 2027 && n.side > -29 && n.side < 3; }).map((i) => i + 13)]); return { root, w, hide }; },
  start(S_) {
    quiet(true); for (const [P, L] of S_.hide) for (const i of L) P.S[i] -= 1e4; const { cow, calf } = S_.w.zoo, dir = ([A, B]) => { at(A[0], A[1], p); const x = p.x, z = p.z; at(B[0], B[1], p); return [x, z, Math.atan2(p.x - x, p.z - z)]; };
    cow.put(...dir(COW), 0.2); cow.yaw1 = cow.yaw - 0.55; cow.met = true; cow.go = 9.4; calf.put(...dir(CALF), 0.4); calf.yaw1 = calf.yaw; calf.run = 2.75;
  },
  stop(S_) { quiet(false); for (const [P, L] of S_.hide) for (const i of L) P.S[i] += 1e4; S_.w.zoo.lens.take('trice'); }, act(t, a_) { a_.back = 0.7 * smooth(1.4, 1.9, t) * smooth(3.9, 3.4, t); }, music: [[0, 'calm']],
  // at the end the lens rises over her back, and there he goes
  shots: [{ cam(c, S_, t) { const k = smooth(3.25, 4.4, t); c.at(2009.2 + 0.16 * t + 4 * k, -23.6, 1.25 + 9 * k, c.p); c.at(lerp(c.tall ? 2006.9 : 2008.6, 1979 + 8.8 * t - (c.tall ? 10 + 9 * smooth(3.85, 4.3, t) : 3.5), k), lerp(-8, 0, k), lerp(1.75, -0.8, k), c.l); c.f = 40; c.blur = 0.25; } }],
};
/** leaves that frame it, close to the lens: metre, side, height, size, turn, tip, tilt */
const NEAR = [[2012.6, -21.5, -0.02, 0.95, 0.3, 0.1, 0.2], [2007.0, -21.6, -0.20, 0.95, 2.6, 0.1, -0.2]];
const arrival = {
  id: 'canopy', kind: 'arrive', place: 1822, len: 4.2, out: 1.2, v: (t) => lerp(8.5, 9.5, t / 4), build: () => ({}), start() { quiet(true); }, stop() { quiet(false); }, cues: [[0.22, 'whoosh', { size: 0.5, gain: 0.7, pan: 0.5 }], [0.55, 'wings', { size: 0.5, gain: 0.6, pan: 0.5 }]], music: [[0, 'awe']],
  shots: [{ cam(c, S_, t) { const s = 1822 + 9 * t, k = smooth(0.1, 2.7, t); c.at(s - lerp(16, 14, k), lerp(0.2, -0.6, k), lerp(10.2, 7.2, k), c.p); c.at(s + lerp(22, 9, k), lerp(0.5, 0, k), lerp(15.5, 2.3, k), c.l); c.f = 56; } }],
};
export const scenes = [film, family, arrival];
