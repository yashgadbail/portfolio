// What every further world is made of: its own air, sun and sky, a road that lies flat in it, ground around the road, and things standing along it.
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { U, HAZE_G, paint, photo, tex, upload } from '../look.js';
import { at, road, STEPS } from '../land.js';
import { clamp, lerp, smooth, rng, vnoise } from '../noise.js';
import { breathe, bite, pmrem } from '../breath.js';
import { ahead } from '../sky.js';

export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ return vn(p)*0.5+vn(p*2.03+3.1)*0.25+vn(p*4.1+7.7)*0.125+vn(p*8.3+1.3)*0.0625; }`;
const p = new THREE.Vector3(), q = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), K = new THREE.Vector3();
export { breathe, bite };
export const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** how far every spot is from this stretch of road, and at which metre of it */
function layer(from, to, reach = 70, C = 2) {
  const R = [], n = to - from; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i <= n; i++) { at(from + i, 0, p); R.push(p.x, p.z, Math.sin(p.heading), Math.cos(p.heading)); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  x0 -= reach + 4; z0 -= reach + 4; const W = Math.ceil((x1 + reach + 4 - x0) / C) + 1, H = Math.ceil((z1 + reach + 4 - z0) / C) + 1, D = new Float32Array(W * H).fill(1e9), S = new Float32Array(W * H), k = Math.ceil(reach / C);
  const step = (i) => { const x = R[i * 4], z = R[i * 4 + 1], ci = Math.round((x - x0) / C), cj = Math.round((z - z0) / C); for (let j = Math.max(0, cj - k); j <= Math.min(H - 1, cj + k); j++) for (let a = Math.max(0, ci - k); a <= Math.min(W - 1, ci + k); a++) { const dx = x0 + a * C - x, dz = z0 + j * C - z, d = dx * dx + dz * dz, m = j * W + a; if (d < D[m]) { D[m] = d; S[m] = i; } } };
  /** [distance, metre, side] of a point, exact near the road */
  const out = { d: 999, s: 0, side: 0 };
  const find = (x, z) => { const a = Math.round((x - x0) / C), j = Math.round((z - z0) / C); if (a < 0 || j < 0 || a >= W || j >= H || D[j * W + a] > reach * reach) { out.d = 999; out.s = 0; out.side = 999; return out; } let i = S[j * W + a] | 0, b = 1e9, bi = i; for (let k = Math.max(0, i - 4); k <= Math.min(n, i + 4); k++) { const d = (R[k * 4] - x) ** 2 + (R[k * 4 + 1] - z) ** 2; if (d < b) { b = d; bi = k; } }
    const dx = x - R[bi * 4], dz = z - R[bi * 4 + 1], sn = R[bi * 4 + 2], cs = R[bi * 4 + 3], fwd = clamp(-dx * sn - dz * cs, -0.5, 0.5); out.s = from + bi + fwd; out.side = dx * cs - dz * sn; out.d = Math.sqrt(b); return out; };
  return { n, step, find };
}
export function lay(...a) { const L = layer(...a); for (let i = 0; i <= L.n; i++) L.step(i); return L.find; }
async function softly(...a) { const L = layer(...a); for (let i = 0; i <= L.n; i++) { if (!(i & 7)) await bite(); L.step(i); } return L.find; }

export class World {
  /** o: { name, from, to, sun: { dir, color, power }, air: { a, b, s, d }, rim, env, sky: { map, az, k, lift, tint, haze } | glsl } */
  constructor(g, o, soft) {
    this.g = g; this.o = o; this.from = o.from; this.to = o.to; this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xffffff, 1, 10000); this.root = new THREE.Group(); this.scene.add(this.root); this.t = 0; this.wide = o.wide ?? 2.9; this.mistAir = o.mist; this.sunDir = new THREE.Vector3(...o.sun.dir).normalize(); this.near = soft ? null : lay(o.from - 90, o.to + 270); this.swayers = []; this.far = [];
    const L = (this.light = new SunLight(new THREE.Color(...o.sun.color), o.sun.power)); L.position.copy(this.sunDir); L.castShadow = true; { const m = Math.min(o.sun.map ?? 2048, g.lean > 1 ? 1024 : 2048); L.shadow.mapSize.set(m, m); } L.shadow.camera.far = o.sun.reach ?? 130; L.shadow.bias = -0.0002; L.shadow.normalBias = 0.014; L.shadow.radius = 2; this.scene.add(L);
    this.air(null); this.sky(o.sky); if (!soft) this.shine();
  }
  /** the same world, made in small bites while he rides through another one */
  static async make(g, o) { const w = new this(g, o, true); w.near = await softly(o.from - 90, o.to + 270); if (o.sky.map) await upload(g.renderer, [o.sky.map]); await ahead(g.renderer, w.glim); await bite(); w.shine(); await bite(); return w; }
  /** the light its sky gives. The air belongs to all worlds together, so it is set again just before */
  shine() { this.air(); this.scene.environment = pmrem(this.g.renderer).fromScene(this.glim, 0.02, 0.1, 100).texture; this.scene.environmentIntensity = this.o.env ?? 0.8; this.glim = null; }
  /** its air, set just before this world is drawn */
  air() { const a = this.o.air; U.uWorld.value = 2; U.uSunO.value.copy(this.sunDir); U.uHa.value.setRGB(...a.a); U.uHb.value.setRGB(...a.b); U.uHs.value.setRGB(...a.s); U.uHd.value.set(...a.d, this.root.position.y); U.uRim.value.setRGB(...(this.o.rim ?? [0.5, 0.4, 0.3])); U.uRimDir.value.copy(this.sunDir); }
  begin() { this.t = 0; }
  sky(o) {
    const photo_ = o.map ? /* glsl */`float az = atan(d.x, -d.z)/6.2831853 + ${((o.az / 360) - Math.atan2(this.sunDir.x, -this.sunDir.z) / (2 * Math.PI) + 1).toFixed(5)}, up = asin(clamp(d.y,-1.0,1.0)), el = 0.5-(up-${(o.lift ?? 0).toFixed(3)}*exp(-max(up,0.0)*2.2))/3.14159265; vec2 uv = vec2(az, el/0.52979), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x+0.5); dy.x -= floor(dy.x+0.5);
      vec3 y = min(textureGrad(tSky, uv, dx, dy).rgb, vec3(0.965)); vec3 c = y/(1.0-y)*vec3(${(o.tint ?? [1, 1, 1]).map((v) => (v / o.k).toFixed(4)).join(',')});` : 'vec3 c = hazeG(d);';
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tSky: { value: o.map ?? null }, uSoft: { value: 0 }, uTime: U.uTime, uSunO: U.uSunO, uHa: U.uHa, uHb: U.uHb, uHs: U.uHs, uHd: U.uHd, uFlash: (this.uFlash = { value: 0 }) }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w*0.999999; }',
      fragmentShader: `varying vec3 vD; uniform sampler2D tSky; uniform float uSoft, uTime, uFlash; uniform vec3 uSunO; ${NOISE} ${HAZE_G} void main(){ vec3 d = normalize(vD); ${photo_} float s = max(dot(d, uSunO), 0.0); ${o.glsl ?? ''} if (uSoft > 0.5) c = min(c, vec3(${(o.soft ?? 2.5).toFixed(2)})); c = mix(c, hazeG(d), exp(-max(d.y,0.0)*${(o.haze ?? 9).toFixed(1)})*${(o.fog ?? 0.85).toFixed(2)}); if (d.y < 0.0) c = hazeG(vec3(d.x,0.0,d.z)); gl_FragColor = vec4(c, 1.0); }` });
    const s = (this.dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 32), m)); s.frustumCulled = false; s.renderOrder = -10; s.layers.enable(1); this.scene.add(s);
    const tmp = (this.glim = new THREE.Scene()), dome = s.clone(); dome.material = m.clone(); for (const k in m.uniforms) dome.material.uniforms[k] = m.uniforms[k]; dome.material.uniforms.uSoft = { value: 1 }; dome.scale.setScalar(0.01); tmp.add(dome); const fl = new THREE.Mesh(new THREE.CircleGeometry(80, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(...(this.o.floor ?? [0.1, 0.1, 0.1])), fog: false })); fl.position.y = -2; tmp.add(fl);
  }
  /** height of the ground above this world's level; each world gives rise(s) for the road and hills(x, z, n) beside it */
  h(x, z) { const n = this.near(x, z), r = this.rise ? this.rise(n.s, n.side) * (1 - smooth(18, 60, n.d)) : 0; return r + (this.hills ? this.hills(x, z, n) : 0); }
  /** three nets of ground: fine at the road, wide in the middle, coarse to the horizon */
  async ground(mat, o = {}) {
    const near = this.near, nets = [[o.c0 ?? 1, 0, o.w0 ?? 17], [o.c1 ?? 5, (o.w0 ?? 17) - 4, o.w1 ?? 66], [o.c2 ?? 22, (o.w1 ?? 66) - 14, 1e9]], R = o.size ?? 900; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let s = this.from - 90; s <= this.to + 270; s += 6) { at(s, 0, p); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; this.mid = [mx, mz];
    for (const [C, lo, hi] of nets) {
      const pad = hi > 1e5 ? R : hi + C * 2, X0 = Math.floor((Math.min(x0 - pad, hi > 1e5 ? mx - R : 1e9)) / C) * C, Z0 = Math.floor((Math.min(z0 - pad, hi > 1e5 ? mz - R : 1e9)) / C) * C, W = Math.ceil((Math.max(x1 + pad, hi > 1e5 ? mx + R : -1e9) - X0) / C), H = Math.ceil((Math.max(z1 + pad, hi > 1e5 ? mz + R : -1e9) - Z0) / C), B = 48;
      for (let bj = 0; bj < H; bj += B) for (let bi = 0; bi < W; bi += B) { await bite();
        const P = [], N = [], A = [], I = [], ix = new Map(), v = (i, j) => { const k = j * 4096 + i; let n = ix.get(k); if (n !== undefined) return n; const x = X0 + i * C, z = Z0 + j * C, a = near(x, z), d = a.d, s = a.s, sd = a.side, y = this.h(x, z), e = Math.max(0.5, C * 0.5); q.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); n = P.length / 3; P.push(x, y - (lo > 0 && d < lo + C * 1.5 ? 0.02 + 0.03 * C : 0), z); N.push(q.x, q.y, q.z); A.push(clamp(sd, -80, 80), d > 900 ? -1 : s - this.from); ix.set(k, n); return n; };
        for (let j = bj; j < Math.min(H, bj + B); j++) { await bite(); for (let i = bi; i < Math.min(W, bi + B); i++) { const d = near(X0 + (i + 0.5) * C, Z0 + (j + 0.5) * C).d; if (d < lo - C * 0.71 || d > hi + C * 0.71 && hi < 1e5) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), e = v(i + 1, j + 1); I.push(a, c, b, b, c, e); } }
        if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aRoad', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = C < 9 && !!o.cast; m.layers.enable(1); m.userData.tile = true; this.root.add(m); await breathe();
      }
    }
  }
  /** a model beside the road. side: metres to the right; tilt in radians */
  put(o, s, side, { y = 0, turn = 0, k = 1, tilt = [0, 0], cast = true, far = 480, look, mirror = false } = {}) {
    const g = new THREE.Group(); g.add(o); o.scale.multiplyScalar(k); o.rotation.set(tilt[0], 0, tilt[1]); at(s, side, p); g.position.set(p.x, this.h(p.x, p.z) + y, p.z); g.rotation.y = p.heading + turn; g.userData = { s, side, far }; this.root.add(g); this.far.push(g); g.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; if (mirror) m.layers.enable(1); if (look !== false && !m.userData.mine) m.material = Array.isArray(m.material) ? m.material.map((x) => this.own(x, look)) : this.own(m.material, look); } }); return g;
  }
  own(m, look = {}) { if (!m.isMeshStandardMaterial || m.userData.owned) return m; const n = photo(m, { lit: 2, ...look, glass: look.glass ?? /glass|mirror/i }); n.userData.owned = true; return n; }
  /** many of one thing. parts: [{ geo, mat }], list: [x, y, z, size, turn, tiltX, tiltZ, stretch] */
  sow(parts, list, { cast = true, far = 260, step = 44, near = 0, mirror = false, name = '' } = {}) {
    const B = new Map(); for (const a of list) { const n = this.near(a[0], a[2]), k = Math.floor((n.d > 900 ? -999 : n.s) / step) + ':' + (n.side > 0 ? 1 : 0); if (!B.has(k)) B.set(k, []); B.get(k).push(a); }
    for (const [, L] of B) { const c = new THREE.Vector3(); for (const a of L) c.add(q.set(a[0], a[1], a[2])); c.divideScalar(L.length); let r = 0; for (const a of L) r = Math.max(r, q.set(a[0], a[1], a[2]).distanceTo(c));
      for (const { geo, mat } of parts) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((a, i) => { M.compose(q.set(a[0] - c.x, a[1] - c.y, a[2] - c.z), Q.setFromEuler(E.set(a[5] ?? 0, a[4] ?? 0, a[6] ?? 0, 'YXZ')), K.set(a[3], a[3] * (a[7] ?? 1), a[3])); m.setMatrixAt(i, M); }); m.position.copy(c); m.castShadow = cast; m.receiveShadow = true; m.name = name; if (mirror) m.layers.enable(1); m.computeBoundingSphere(); m.userData = { far: far + r, near, c: c.clone(), r, cast }; this.root.add(m); this.swayers.push(m); } }
  }
  /** the meshes of a loaded model as [{ geo, mat }] in its own metres, ready for sowing */
  parts(model, look = {}, pick = () => true) { model.updateMatrixWorld(true); const out = []; model.traverse((m) => { if (!m.isMesh || !pick(m)) return; const g = m.geometry.clone(); const P = g.attributes.position, n = P.count, F = new Float32Array(n * 3), N = g.attributes.normal, G = N && new Float32Array(n * 3), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld); for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(F, i * 3); if (N) p.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(G, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(F, 3)); if (N) g.setAttribute('normal', new THREE.BufferAttribute(G, 3)); g.deleteAttribute('tangent'); g.computeBoundingSphere(); g.computeBoundingBox(); out.push({ geo: g, mat: this.own(m.material, look), name: m.name }); }); return out; }
  /** leaves out what is far away or behind the haze */
  sift(cam, lod = 1) { const c = cam.position, y = this.root.position.y; for (const m of this.swayers) { const u = m.userData, d = Math.hypot(u.c.x - c.x, u.c.y + y - c.y, u.c.z - c.z); m.visible = this.all || d < u.far * lod + u.r * 0.0 && d >= u.near * lod; m.castShadow = u.cast && d - u.r < 75 * lod; } for (const g of this.far) if (!g.userData.keep) { const d = Math.hypot(g.position.x - c.x, g.position.z - c.z); g.visible = this.all || d < g.userData.far; } }
  update(dt, t, r) { this.t += dt; this.root.position.y = r.y0; this.dome.position.copy(this.g.camera.position); }
}
/** leaves and grass lean with the wind; the higher the more */
export const SWAY = (k = 0.05, h = 1) => ({ vertexPars: 'uniform float uTime; uniform vec3 uRider;', transform: `{ vec3 ip = instanceMatrix[3].xyz; float hh = clamp(transformed.y/${h.toFixed(2)}, 0.0, 1.4); float w = sin(uTime*1.3+ip.x*0.31+ip.z*0.23+transformed.x*0.8)*0.6+sin(uTime*2.9+ip.x*0.7+transformed.z*1.7)*0.4; transformed.xz += vec2(w, w*0.6)*${k.toFixed(3)}*hh*hh; transformed.y -= abs(w)*${(k * 0.3).toFixed(3)}*hh*hh; }` });

/** ground from two scans: a on the flat, b on the steep. code sets c (colour), gR (roughness), gB (how strong the relief is) */
export function soil({ a, b, ka = 0.3, kb = 0.12, code, key, relief = 1, fragPars = '', uniforms = {}, normal = '', glow }) {
  const t = (n) => ({ value: tex(n) }); return paint(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'soil' + key, uniforms: { tA: t(a), tAN: t(a + '_n'), tAR: t(a + '_r'), tB: t(b), tBN: t(b + '_n'), ...uniforms }, vertexPars: 'attribute vec2 aRoad; varying vec3 vW; varying vec3 vN; varying vec2 vRd;', transform: 'vW = position; vN = normal; vRd = aRoad;',
    fragPars: `varying vec3 vW; varying vec3 vN; varying vec2 vRd; uniform sampler2D tA, tAN, tAR, tB, tBN; uniform float uTime; uniform vec3 uRider; float gR, gB, gRock; vec3 gX, gY, gE; ${NOISE} vec4 tri(sampler2D t, vec3 p, vec3 n, float k){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x+w.y+w.z; return textureGrad(t, p.zy*k, gX.zy*k, gY.zy*k)*w.x+textureGrad(t, p.xz*k, gX.xz*k, gY.xz*k)*w.y+textureGrad(t, p.xy*k, gX.xy*k, gY.xy*k)*w.z; } ${fragPars}`,
    color: `gX = dFdx(vW); gY = dFdy(vW); gR = 0.95; gB = 1.0; gE = vec3(0.0); { vec3 n = normalize(vN); float far = length(vHaze), side = vRd.x, s = vRd.y; vec2 q = vW.xz; vec3 A = texture2D(tA, q*${ka.toFixed(3)}).rgb, A2 = texture2D(tA, q.yx*${(ka * 0.137).toFixed(4)}+0.3).rgb, B = tri(tB, vW, n, ${kb.toFixed(3)}).rgb, B2 = tri(tB, vW.zyx+7.0, n.zyx, ${(kb * 0.21).toFixed(4)}).rgb; vec3 c = A; gRock = smoothstep(0.86,0.66,n.y); ${code} diffuseColor = vec4(c, 1.0); }`,
    rough: 'roughnessFactor = clamp(gR, 0.03, 1.0);', glow,
    normalMap: `{ vec3 n = normalize(vN); vec2 q = vW.xz; vec3 a = texture2D(tAN, q*${ka.toFixed(3)}).xyz*2.0-1.0, b = tri(tBN, vW, n, ${kb.toFixed(3)}).xyz*2.0-1.0; vec3 d = vec3(a.x, 0.0, -a.y)*${relief.toFixed(2)}*gB*(1.0-gRock); vec3 t1 = normalize(cross(n, vec3(0.0,1.0,0.02))), t2 = cross(t1, n); d += (t1*b.x+t2*b.y)*1.3*gRock; ${normal} normal = normalize((viewMatrix*vec4(normalize(n+d),0.0)).xyz); }` });
}
/** small things in the air that always surround the camera. move: GLSL that sets p (the place) and may change size, alpha; look: GLSL that sets c and a from q (-1..1) */
export function drift(world, { n, box, size, move = '', look, blend = THREE.AdditiveBlending, long = 0, uniforms = {}, mirror = false }) {
  const g = quad(), R = rng(n), P = new Float32Array(n * 4), K2 = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) { P[i] = R(); K2[i] = R(); } g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(K2, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, uniforms: { uTime: U.uTime, uSunO: U.uSunO, uGround: U.uHd, uRider: U.uRider, ...uniforms }, vertexShader: `attribute vec4 iP, iK; varying vec2 vQ; varying vec4 vK; varying float vA; varying vec3 vW; uniform float uTime; uniform vec4 uGround; uniform vec3 uRider; ${NOISE} void main(){ vec3 b = vec3(${box.map((v) => v.toFixed(1)).join(',')}); vec3 p = iP.xyz*b; float size = ${size.toFixed(4)}*(0.4+1.2*iK.x*iK.x), alpha = 1.0; vec3 vel = vec3(0.0,-1.0,0.0); vK = iK; ${move}
      p.xz = mod(p.xz-cameraPosition.xz+b.xz*0.5, b.xz)-b.xz*0.5+cameraPosition.xz; p.y = uGround.w+mod(p.y, b.y); vec4 v = viewMatrix*vec4(p,1.0); float d = -v.z; alpha *= smoothstep(${(box[0] * 0.5).toFixed(1)}, ${(box[0] * 0.32).toFixed(1)}, length(p.xz-cameraPosition.xz))*smoothstep(0.25,1.2,d); size = max(size, d*0.0009); ${long ? `vec3 dv = normalize((viewMatrix*vec4(vel,0.0)).xyz); vec2 up = normalize(dv.xy+1e-5); v.xyz += dv*position.y*size*${long.toFixed(1)}; v.xy += vec2(-up.y,up.x)*position.x*size;` : 'v.xy += position.xy*size;'} vQ = position.xy; vA = alpha; vW = p; gl_Position = projectionMatrix*v; if (alpha <= 0.002) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vK; varying float vA; varying vec3 vW; uniform float uTime; uniform vec3 uSunO; void main(){ vec2 q = vQ; vec3 c = vec3(1.0); float a = 1.0; float sunward = pow(max(dot(normalize(vW-cameraPosition), uSunO), 0.0), 4.0); ${look} gl_FragColor = vec4(c, a*vA)${blend === THREE.AdditiveBlending ? '*vec4(vec3(a*vA),1.0)' : ''}; }` }));
  m.frustumCulled = false; m.renderOrder = 7; if (mirror) m.layers.enable(1); world.scene.add(m); return m;
}
/** puffs of dust or smoke with a memory: emit(place, speed, size, life) */
export class Puffs {
  constructor(parent, n, { color = [0.6, 0.5, 0.4], light = [1, 0.8, 0.6], grow = 2.2, alpha = 0.4 } = {}) {
    this.n = n; this.i = 0; const g = quad(); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); this.u = { uNow: { value: 0 }, uSunO: U.uSunO, uC: { value: new THREE.Color(...color) }, uL: { value: new THREE.Color(...light) }, uFire: { value: new THREE.Vector4(0, 0, 0, 0) } }; for (let i = 0; i < n; i++) this.a.array[i * 4 + 3] = -999;
    const m = (this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec4 iA, iB; uniform float uNow; varying vec2 vQ; varying float vL, vI; varying vec3 vP; void main(){ float t = uNow-iA.w, life = abs(iB.w); float k = t/life; vL = k; vI = fract(iA.w*7.13+iA.x*3.7); vec3 p = iA.xyz+iB.xyz*(1.0-exp(-t*1.6))/1.6+vec3(0.0,t*0.22,0.0); float r = iB.w < 0.0 ? 1.0 : 1.0; float size = (0.25+${grow.toFixed(2)}*sqrt(max(k,0.0)))*mix(0.6,1.5,vI)*max(length(iB.xyz)*0.16, 0.5); vP = p; vec4 v = viewMatrix*vec4((modelMatrix*vec4(p,1.0)).xyz,1.0); float a = vI*6.28+t*0.25*(vI-0.5); v.xy += mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*size; vQ = position.xy; gl_Position = k < 0.0 || k > 1.0 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*v; }`,
      fragmentShader: `varying vec2 vQ; varying float vL, vI; varying vec3 vP; uniform vec3 uC, uL, uSunO; uniform vec4 uFire; ${NOISE} void main(){ float r = length(vQ); if (r > 1.0) discard; float n = fb(vQ*1.7+vI*19.0+vec2(0.0,vL*0.6)); float a = smoothstep(1.0,0.25,r+n*0.55-0.12)*smoothstep(0.0,0.06,vL)*pow(max(1.0-vL,0.0),1.4)*${alpha.toFixed(2)}; float up = 0.55+0.45*vQ.y+0.5*(n-0.45); vec3 c = uC*(0.35+0.4*up)+uL*uC*max(up,0.0)*0.9; float fd = length(vP-uFire.xyz); c += vec3(1.0,0.42,0.12)*uFire.w*exp(-fd*0.05)*(1.0-0.5*up); gl_FragColor = vec4(c, a); }` }))); m.frustumCulled = false; m.renderOrder = 6; parent.add(m);
  }
  emit(x, y, z, vx, vy, vz, life) { const k = this.i * 4, a = this.a.array, b = this.b.array; a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = this.u.uNow.value; b[k] = vx; b[k + 1] = vy; b[k + 2] = vz; b[k + 3] = life; this.i = (this.i + 1) % this.n; this.a.needsUpdate = this.b.needsUpdate = true; }
  /** what the wheels raise: a low, thin veil that hangs behind him, never single puffs */
  behind(dt, r, y0, rate = 1) {
    this.u.uNow.value += dt; if (r.v < 5) return; this.due = (this.due ?? 0) + dt * Math.min(44, r.v * 2.8) * rate; const h = r.heading, fx = -Math.sin(h), fz = -Math.cos(h), sx = Math.cos(h), sz = -Math.sin(h), P = r.root.position, w = r.of((o) => (o.pose === 'drive' ? 0.85 : 0.04)), L = r.of((o) => (o.pose === 'drive' ? 1.35 : 0.75)), j = () => Math.random() - 0.5;
    while (this.due > 1) { this.due--; const k = Math.random() < 0.5 ? -1 : 1, b = L + Math.random() * r.v * dt; this.emit(P.x + sx * k * w - fx * b + j() * 0.18, P.y - y0 + 0.05, P.z + sz * k * w - fz * b + j() * 0.18, fx * r.v * 0.05 + sx * k * 0.25 + j() * 0.6, 0.14 + Math.random() * 0.36, fz * r.v * 0.05 + sz * k * 0.25 + j() * 0.6, 1.3 + Math.random() * 0.9); }
  }
}
