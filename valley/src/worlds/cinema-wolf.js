// The night of the wolves: a ridge of rock beside the road, a full moon low behind it, the first wolf calls and its pack answers.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { paint, tex } from '../look.js';
import { at } from '../land.js';
import { clamp, lerp, smooth } from '../noise.js';
import { bite } from '../breath.js';
import { answering } from './cinema-answer.js';

/** where the first wolf sits, the direction of the moon as the road sees it, and how large it is (half its width, in radians) */
export const RIDGE = { x: -202.5, z: 26.1, s: 3360 }, NIGHT = 0.88;
/** where the film scene of the first call begins. While it is still to come, the wolves wait for it */
export const CALL = 3333;
const AZ = 0.7 / 57.3, EL = 8.3 / 57.3; export const MOON = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)), WIDE = 3.4 / 57.3;
const p = new THREE.Vector3(), q = new THREE.Vector3(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** the ground rises a little towards the rocks */
export const knoll = (x, z, side) => { const a = (x - RIDGE.x + 5.5) / 1.45, b = z - RIDGE.z - 1.0, d = Math.hypot(a, b); return d > 14 ? 0 : 1.25 * smooth(14, 2.5, d) * smooth(2.9, 7.0, Math.abs(side)); };
/** how dark it is at metre s of the road: evening falls on the way to the ridge, and the light comes back behind the cinema */
export const dark = (s) => NIGHT * smooth(3222, 3266, s) * (1 - smooth(3474, 3520, s));
/** nothing tall stands between the road and the moon */
export const clear = (x, z, high = 10) => { for (const s of [3240, 3262, 3285, 3305, 3325, 3342]) { at(s, 0, p); const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (dz < 6) continue; const a = Math.abs(wrap(Math.atan2(dx, dz) - AZ)), h = Math.atan2(high - 2, d); if (h > EL - WIDE * 1.25 && a < WIDE * 1.7 + 4.5 / d) return false; } return Math.hypot(x - RIDGE.x + 5, z - RIDGE.z) > 17; };

/** the moon is a part of the sky: everything in the world stands in front of it */
export const moonSky = (m) => {
  Object.assign(m.uniforms, { tMoon: { value: tex('moon') }, uMoon: { value: MOON }, uMoonK: { value: 0 } });
  return m.fragmentShader.replace('varying vec3 vD;', 'varying vec3 vD; uniform sampler2D tMoon; uniform vec3 uMoon; uniform float uMoonK;').replace('gl_FragColor = vec4(c, 1.0);', /* glsl */`if (uSoft < 0.5) {
      vec3 mr = normalize(cross(uMoon, vec3(0.0,1.0,0.0))), mu = cross(mr, uMoon); vec3 vf = (viewMatrix*vec4(d, 0.0)).xyz, vm = (viewMatrix*vec4(uMoon, 0.0)).xyz; vec2 up9 = normalize((viewMatrix*vec4(mu, 0.0)).xy+vec2(0.0, 1e-5)), ds = vf.xy/min(vf.z, -0.05)-vm.xy/min(vm.z, -0.05);      /* measured on the picture, not on the sky: a wide lens would draw it as an egg near the edge */
      vec2 o = -vec2(dot(ds, vec2(up9.y, -up9.x)), dot(ds, up9))/${Math.tan(WIDE).toFixed(5)}, o2 = mat2(0.80,-0.60,0.60,0.80)*o, uv2 = o2*0.4925+0.5, gx = dFdx(uv2), gy = dFdy(uv2); float front = dot(d, uMoon), a = acos(clamp(front, -1.0, 1.0)), r = length(o), w = max(fwidth(r), 1e-4), disc = front > 0.0 && vf.z < -0.05 && vm.z < -0.05 ? smoothstep(1.0+w*0.7, 1.0-w*0.7, r) : 0.0;
      vec3 low = mix(vec3(1.0,0.80,0.58), vec3(1.0,0.93,0.82), smoothstep(-1.2,1.0,o.y)); float n = uMoonK;
      vec3 face = textureGrad(tMoon, uv2, gx, gy).rgb; face = pow(face, vec3(1.28)); c = mix(c, c*0.80, disc*n)+face*low*disc*mix(0.55, 1.75, n);
      c += (vec3(0.95,0.86,0.74)*0.055*exp(-max(front > 0.0 ? (r-1.0)*${WIDE.toFixed(4)} : a, 0.0)*26.0)+vec3(0.50,0.60,0.85)*0.030*exp(-a*5.5))*n*(1.0-disc); } gl_FragColor = vec4(c, 1.0);`);
};

// ---------- the rocks: scanned boulders, large, half sunk in the rise, and a map of how high they are
const STONE = { key: 'ridge', rough: 'roughnessFactor = clamp(roughnessFactor*0.9+0.12, 0.62, 1.0);', color: '{ float l = dot(diffuseColor.rgb, vec3(0.333)), up = (inverse(mat3(viewMatrix))*normalize(vNormal)).y; vec3 b = mix(vec3(l), diffuseColor.rgb, 0.16)*vec3(1.00,1.01,1.00); float moss = smoothstep(0.55,0.95,up+(l-0.18)*0.7); diffuseColor.rgb = mix(b*1.25, vec3(0.115,0.115,0.070)*(0.55+2.6*l), moss*0.55); }' };
//        name, right of the first wolf (metres away from the road), behind it, how deep, size, turn, tilt
const ROCKS = [['b3_0', 3.0, 1.7, -0.75, 3.30, 1.62, [0.02, 0.03]], ['b3_0', 10.4, 3.4, -0.9, 2.55, 0.25, [-0.03, -0.02]], ['b4_0', 6.9, 0.2, -0.7, 1.55, 2.2, [0, 0.05]], ['b4_0', 14.8, 2.6, -0.6, 1.75, 0.9, [0.05, 0]], ['b4_0', -1.6, 4.6, -0.8, 1.45, 4.1, [0, 0]], ['b2_0', 1.2, -2.6, -0.25, 1.35, 0.3, [0, 0]], ['b2_0', 8.8, -1.6, -0.2, 1.7, 3.4, [0, 0]], ['b3_0', 5.6, 6.2, -1.0, 2.6, 3.0, [0, 0]]], ALONE = [['b4_0', 3385, -9.4, -0.55, 1.55, 0.7], ['b2_0', 3382.6, -7.6, -0.18, 1.1, 1.9]];
/** the scan was cut into pieces; where two of them do not quite meet, the corners along the cut are drawn together */
async function mend(g, r) {
  const F = g.attributes.position.array, I = g.index.array, n = F.length / 3, id = new Int32Array(n), M = new Map(), at_ = []; for (let i = 0; i < n; i++) { if (!(i & 1023)) await bite(); const k = Math.round(F[i * 3] * 2e3) + ',' + Math.round(F[i * 3 + 1] * 2e3) + ',' + Math.round(F[i * 3 + 2] * 2e3); let j = M.get(k); if (j === undefined) { j = at_.length; M.set(k, j); at_.push([F[i * 3], F[i * 3 + 1], F[i * 3 + 2]]); } id[i] = j; }
  const E = new Map(), edge = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; E.set(k, (E.get(k) ?? 0) + 1); }; for (let i = 0; i < I.length; i += 3) { if (i % 3072 === 0) await bite(); const a = id[I[i]], b = id[I[i + 1]], c = id[I[i + 2]]; edge(a, b); edge(b, c); edge(c, a); }
  await bite(); const next = new Map(), rim = (a, b) => (next.get(a) ?? next.set(a, new Set([a])).get(a)).add(b); for (const [k, c] of E) if (c === 1) { const a = Math.floor(k / 1e6), b = k % 1e6; rim(a, b); rim(b, a); }
  const box = new Map(), key = (p, x = 0, y = 0, z = 0) => (Math.floor(p[0] / r) + x) + ',' + (Math.floor(p[1] / r) + y) + ',' + (Math.floor(p[2] / r) + z); for (const a of next.keys()) { const k = key(at_[a]); (box.get(k) ?? box.set(k, []).get(k)).push(a); }
  let c9 = 0; const to = new Map(); for (const [a, near] of next) { if (!(c9++ & 127)) await bite(); let best = null, bd = r; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const b of box.get(key(at_[a], x, y, z)) ?? []) { if (near.has(b)) continue; const d = Math.hypot(at_[a][0] - at_[b][0], at_[a][1] - at_[b][1], at_[a][2] - at_[b][2]); if (d < bd) { bd = d; best = b; } } if (best !== null) to.set(a, best); }
  const done = new Set(); for (const [a, b] of to) { if (done.has(a)) continue; const m = done.has(b) ? at_[b] : at_[a].map((c, i) => (c + at_[b][i]) / 2); at_[a] = m; done.add(a); if (!done.has(b)) { at_[b] = m; done.add(b); } } for (let i = 0; i < n; i++) if (done.has(id[i])) for (let c = 0; c < 3; c++) F[i * 3 + c] = at_[id[i]][c]; return done.size;
}
/** which triangles lie over which little square of the ground, so that a foot asks only those under it */
const CELL = 0.2;
function squares(o, I) { const M = new Map(); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x0 = Math.floor(Math.min(o[a], o[b], o[c]) / CELL), x1 = Math.floor(Math.max(o[a], o[b], o[c]) / CELL), z0 = Math.floor(Math.min(o[a + 2], o[b + 2], o[c + 2]) / CELL), z1 = Math.floor(Math.max(o[a + 2], o[b + 2], o[c + 2]) / CELL); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 65536 + z; (M.get(k) ?? M.set(k, []).get(k)).push(i); } } return M; }
async function ridge(w, P, solid, small) {
  const geo = {}, S = 0.12, N = 256, x0 = RIDGE.x - 21, z0 = RIDGE.z - 9, H = new Float32Array(N * N).fill(-99), far = [];
  for (const n of new Set([...ROCKS, ...ALONE].map((a) => a[0]))) for (const nn of [n, n.replace('_0', '_1')]) { const o = P[nn].clone(); o.material = P[nn].material.clone(); P[nn].updateWorldMatrix(true, false); o.matrixAutoUpdate = false; const h = new THREE.Group(); h.add(o); o.matrix.copy(P[nn].matrixWorld); const g = w.parts(h, STONE)[0]; await mend(g.geo, nn === n ? 0.045 : 0.09); if (nn === n) geo[n] = { list: [g] }; else geo[n].list.push(g); const b = geo[n].list[0].geo.boundingBox; geo[n].c ??= [(b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2]; g.geo.translate(-geo[n].c[0], -geo[n].c[1], -geo[n].c[2]); g.geo.computeBoundingBox(); g.geo.computeBoundingSphere(); }
  const cells = async (o, F) => { for (let i = 0; i < F.length; i += 3) { if (i % 768 === 0) await bite(); const [a, b, c] = [F[i], F[i + 1], F[i + 2]], ax = o[a * 3], ay = o[a * 3 + 1], az = o[a * 3 + 2], bx = o[b * 3], by = o[b * 3 + 1], bz = o[b * 3 + 2], cx = o[c * 3], cy = o[c * 3 + 1], cz = o[c * 3 + 2], D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(D) < 1e-9) continue; for (let j = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) / S)); j <= Math.min(N - 1, Math.floor((Math.max(az, bz, cz) - z0) / S)); j++) for (let k = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / S)); k <= Math.min(N - 1, Math.floor((Math.max(ax, bx, cx) - x0) / S)); k++) { const x = x0 + k * S, z = z0 + j * S, u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / D, t = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / D; if (u < -0.01 || t < -0.01 || u + t > 1.01) continue; const y = ay + u * (by - ay) + t * (cy - ay); if (y > H[j * N + k]) H[j * N + k] = y; } } };
  const stand = (n, x, z, sink, k, turn, tilt = [0, 0]) => { const g = new THREE.Group(), y = w.h(x, z); g.position.set(x, y + sink, z); g.rotation.set(tilt[0], turn, tilt[1], 'YXZ'); g.scale.setScalar(k); g.updateMatrixWorld(true); geo[n].list.forEach((a, i) => { a.mat.side = THREE.DoubleSide; const m = new THREE.Mesh(a.geo, a.mat); m.castShadow = m.receiveShadow = true; m.userData.close = true; m.visible = i === (small ? 1 : 0); g.add(m); }); w.root.add(g); far.push(g); const a = geo[n].list[0].geo, F = a.attributes.position, o = new Float32Array(F.count * 3); for (let i = 0; i < F.count; i++) v.fromBufferAttribute(F, i).applyMatrix4(g.matrixWorld).toArray(o, i * 3); return [o, a.index.array]; };
  for (const [n, r, b, sink, k, turn, tilt] of ROCKS) await cells(...stand(n, RIDGE.x - r, RIDGE.z + b, sink, k, turn, tilt));
  const alone = ALONE.map(([n, s, side, sink, k, turn]) => { at(s, side, p); const [o, I] = stand(n, p.x, p.z, sink, k, turn); return { o, I, x: p.x, z: p.z, box: squares(o, I) }; }); await bite();
  for (let j = 0; j < N; j += 6) for (let k = 0; k < N; k += 6) { const x = x0 + k * S, z = z0 + j * S; if (H[j * N + k] > w.h(x, z) + 0.35) solid.push([x, z, 0.55]); } for (const a of alone) { const seen = new Set(); for (let i = 0; i < a.o.length; i += 3) { if (a.o[i + 1] < w.h(a.o[i], a.o[i + 2]) + 0.25) continue; const x = Math.round(a.o[i] / 0.7), z = Math.round(a.o[i + 2] / 0.7), t = x + ',' + z; if (!seen.has(t)) { seen.add(t); solid.push([x * 0.7, z * 0.7, 0.5]); } } }
  const top = (x, z) => { const a = (x - x0) / S, b = (z - z0) / S, i = Math.floor(a), j = Math.floor(b), f = a - i, t = b - j; if (i < 0 || j < 0 || i > N - 2 || j > N - 2) { let y = -99; for (const o of alone) y = Math.max(y, hit(o, x, z)); return y; } const h = [H[j * N + i], H[j * N + i + 1], H[(j + 1) * N + i], H[(j + 1) * N + i + 1]]; if (Math.min(...h) < -50) return -99; return lerp(lerp(h[0], h[1], f), lerp(h[2], h[3], f), t); };
  const hit = ({ o, I, box }, x, z) => { let y = -99; for (const i of box.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) ?? []) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, D = (o[b] - o[a]) * (o[c + 2] - o[a + 2]) - (o[c] - o[a]) * (o[b + 2] - o[a + 2]); if (Math.abs(D) < 1e-9) continue; const u = ((x - o[a]) * (o[c + 2] - o[a + 2]) - (o[c] - o[a]) * (z - o[a + 2])) / D, t = ((o[b] - o[a]) * (z - o[a + 2]) - (x - o[a]) * (o[b + 2] - o[a + 2])) / D; if (u < 0 || t < 0 || u + t > 1) continue; y = Math.max(y, o[a + 1] + u * (o[b + 1] - o[a + 1]) + t * (o[c + 1] - o[a + 1])); } return y; };
  return { top, H, N, S, x0, z0, near(cam) { for (const g of far) { const d = Math.hypot(g.position.x - cam.x, g.position.z - cam.z), a = small || d > 75 ? 1 : 0; g.children[0].visible = !a; g.children[1].visible = !!a; } } };
}
/** the flattest place close to (x, z) for the feet of a wolf that looks along yaw: returns the place and the lean of the rock there */
const FEET = { Sit: [[0.10, 0.27], [-0.10, 0.27], [0.10, 0.12], [-0.10, 0.12], [0.16, -0.16], [-0.16, -0.16], [0.15, -0.36], [-0.15, -0.36], [0, -0.52]], Stand: [[0.10, 0.30], [-0.10, 0.30], [0.10, 0.18], [-0.10, 0.18], [0.14, -0.42], [-0.14, -0.42], [0.14, -0.54], [-0.14, -0.54]] };
async function footing(top, x, z, yaw, k, pose, reach) {
  let best = null; const c = Math.cos(yaw), s = Math.sin(yaw), pts = FEET[pose].map(([a, b]) => [(a * c + b * s) * k, (-a * s + b * c) * k]);
  for (let i = -reach; i <= reach + 1e-6; i += 0.12) for (let j = -reach; j <= reach + 1e-6; j += 0.12) { await bite(); const X = x + i, Z = z + j, h = pts.map(([a, b]) => top(X + a, Z + b)); if (Math.min(...h) < -50) continue; let sxx = 0, sxz = 0, szz = 0, sxy = 0, szy = 0, my = 0; for (const a of h) my += a / h.length; let mx = 0, mz = 0; for (const [a, b] of pts) { mx += a / pts.length; mz += b / pts.length; } pts.forEach(([a, b], n) => { a -= mx; b -= mz; sxx += a * a; sxz += a * b; szz += b * b; sxy += a * (h[n] - my); szy += b * (h[n] - my); }); const D = sxx * szz - sxz * sxz, gx = (sxy * szz - szy * sxz) / D, gz = (szy * sxx - sxy * sxz) / D; let r = 0; pts.forEach(([a, b], n) => { r = Math.max(r, Math.abs(my + gx * (a - mx) + gz * (b - mz) - h[n])); }); const lean = Math.hypot(gx, gz), cost = r * 30 + lean * 2 + Math.max(0, lean - 0.16) * 25 + Math.hypot(i, j) * 0.30; if (!best || cost < best.cost) best = { cost, x: X, z: Z, y: my - gx * mx - gz * mz, gx, gz, r, lean }; }
  return best;
}

// ---------- the wolves
let coat = null;
function coats(model) {
  if (coat) return coat; coat = {}; const src = {}; model.traverse((m) => { if (m.isMesh) src[m.material.name] = m.material; });
  for (const n of ['skin', 'head', 'mouth', 'eye', 'fur']) { const s = src['wolf_' + n], m = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap ?? null, roughnessMap: n === 'head' ? s.roughnessMap : null, roughness: { skin: 0.95, head: 1, mouth: 0.40, eye: 0.10, fur: 0.80 }[n], metalness: 0 }); for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
    const o = { key: 'wolf' + n }; if (n === 'skin') o.color = 'diffuseColor.rgb *= 0.80;'; if (n === 'eye') o.color = 'diffuseColor.rgb *= vec3(0.80,0.74,0.66);'; if (n === 'mouth') o.color = 'diffuseColor.rgb *= vec3(0.62,0.52,0.50);';
    if (n === 'fur') { Object.assign(m, { vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.34, alphaToCoverage: true }); o.color = '{ vec2 t = vMapUv*2048.0; float l = max(0.0, 0.5*log2(max(max(dot(dFdx(t),dFdx(t)), dot(dFdy(t),dFdy(t))), 1e-6))); diffuseColor.a *= 1.0+l*0.30; }'; o.normalMap = 'normal *= gl_FrontFacing ? 1.0 : -1.0;'; }
    o.fragPars = 'uniform vec3 uRim, uRimDir;'; if (n !== 'mouth' && n !== 'eye') o.glow = `{ vec3 rv = normalize(vViewPosition), rl = normalize((viewMatrix*vec4(uRimDir,0.0)).xyz); float fr = pow(1.0-saturate(abs(dot(normalize(vNormal), rv))), 2.6), side = saturate(dot(normalize(vNormal), rl)*0.7+0.40), through = pow(saturate(dot(-rv, rl)), 8.0); totalEmissiveRadiance += uRim*fr*side*(1.5+3.0*through)*(0.34+0.62*diffuseColor.rgb)*${n === 'head' ? '0.60' : '1.0'}; }`;
    paint(m, o); m.name = 'wolf_' + n; coat[n] = m; }
  model.traverse((m) => { if (!m.isMesh) return; const g = m.geometry, P = g.attributes.position; if (!P.isInterleavedBufferAttribute) g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(Float32Array.from(P.array), 3), 3, 0)); });      // so that nobody thins the hairs
  return coat;
}
const NECK = ['neck_01', 'neck_02', 'neck_03', 'head'];
class Wolf {
  constructor(w, model, clips, o) {
    this.o = o; const root = (this.root = clone(model)); root.scale.setScalar(o.k); this.near = []; this.far = []; let bones = null; const C = coats(model);
    root.traverse((m) => { if (!m.isSkinnedMesh) return; if (bones) m.skeleton = bones; else bones = m.skeleton; const [lod, part] = m.name.split('_'); m.material = C[part]; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = part === 'skin' || part === 'head' || lod === 'far' && part === 'fur'; this[lod].push(m); });
    this.neck = NECK.map((n) => { let b = null; root.traverse((x) => { if (x.isBone && x.name.startsWith(n)) b ??= x; }); return b; }); this.kept = this.neck.map((b) => b.quaternion.clone()); this.head = this.neck[3];
    this.mix = new THREE.AnimationMixer(root); const act = (n) => this.mix.clipAction(clips.find((c) => c.name === n)); this.base = act(o.pose); this.base.play(); this.base.time = o.phase; this.call = act(o.pose === 'Sit' ? 'Howl' : 'HowlStand'); this.call.setLoop(THREE.LoopOnce, 1); this.call.clampWhenFinished = true; this.calling = -1; this.yaw = this.pitch = 0; this.x = new THREE.Vector3(); w.root.add(root); this.lod(false);
  }
  lod(near) { if (this.isNear === near) return; this.isNear = near; for (const m of this.near) m.visible = near; for (const m of this.far) m.visible = !near; }
  put(f, yaw) { const r = this.root; r.position.set(f.x, f.y - 0.012 * this.o.k, f.z); this.turn = yaw; Q2.setFromAxisAngle(Y, yaw); Q.setFromUnitVectors(Y, v.set(-f.gx, 1, -f.gz).normalize()); r.quaternion.copy(Q).multiply(Q2); }
  howl() { this.calling = 0; this.call.reset(); this.call.setEffectiveWeight(1); this.call.fadeIn(0.7).play(); this.base.fadeOut(0.7); }
  still() { this.calling = -1; this.call.stop(); this.base.stopFading(); this.base.enabled = true; this.base.setEffectiveWeight(1); this.base.play(); this.yaw = this.pitch = 0; }
  update(dt, to) {
    this.neck.forEach((b, i) => b.quaternion.copy(this.kept[i]));
    if (this.calling >= 0) { this.calling += dt; if (this.calling > 8.0) { this.calling = -1; this.call.fadeOut(0.95); this.base.enabled = true; this.base.reset(); this.base.setEffectiveWeight(1); this.base.fadeIn(0.95).play(); } }
    this.mix.update(dt); this.neck.forEach((b, i) => this.kept[i].copy(b.quaternion));
    // ---- the head turns towards him; every part of the neck does a share
    let a = 0, e = 0; if (to) { this.head.getWorldPosition(p); a = clamp(wrap(Math.atan2(to.x - p.x, to.z - p.z) - this.turn), -1.25, 1.25); e = clamp(Math.atan2(to.y - p.y, Math.hypot(to.x - p.x, to.z - p.z)), -0.55, 0.35); }
    this.yaw = damp(this.yaw, a, 1.9, dt); this.pitch = damp(this.pitch, e, 1.9, dt); if (Math.abs(this.yaw) + Math.abs(this.pitch) < 0.004) return;
    this.neck.forEach((b, i) => { const k = [0.16, 0.22, 0.26, 0.36][i]; b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(Q2); const c = this.turn + this.yaw; Q.setFromAxisAngle(v.set(Math.cos(c), 0, -Math.sin(c)), -this.pitch * k).multiply(new THREE.Quaternion().setFromAxisAngle(Y, this.yaw * k)); const inv = Q2.clone().invert(); b.quaternion.premultiply(Q2).premultiply(Q).premultiply(inv); });
  }
}

export async function wolves(w, g, M, solid) {
  const small = g.level > 1, calm = !!g.story?.calm, P = {}; M['mars-rocks'].updateMatrixWorld(true); M['mars-rocks'].traverse((o) => { if (o.isMesh) P[o.name || o.parent.name] = o; });
  const R = await ridge(w, P, solid, small), clips = M.wolf.animations ?? [], pack = [], cam = g.camera;
  const seat = async (x, z, yaw, o, reach = 1.2) => { await bite(); const f = await footing(R.top, x, z, yaw, o.k, o.pose, reach); const b = new Wolf(w, M.wolf, clips, o); b.put(f ?? { x, z, y: w.h(x, z), gx: 0, gz: 0 }, yaw); b.foot = f; pack.push(b); return b; };
  const first = await seat(RIDGE.x - 2.05, RIDGE.z + 1.3, 1.86, { k: 1.62, pose: 'Sit', phase: 0.4, voice: 0 }, 0.72);
  await seat(RIDGE.x - 9.2, RIDGE.z + 2.0, 1.45, { k: 1.50, pose: 'Stand', phase: 1.7, voice: 1 }, 1.4); await seat(RIDGE.x - 14.8, RIDGE.z + 2.4, 2.2, { k: 1.42, pose: 'Sit', phase: 2.2, voice: 2 }, 1.0); at(3385, -9.4, p); await seat(p.x, p.z, p.heading + 2.5, { k: 1.46, pose: 'Stand', phase: 3.1, voice: 3 }, 0.7);
  // ---- who calls when: [seconds after the first head goes up, which one]
  const CALLS = [[0, 0], [5.4, 1], [7.7, 2], [9.3, 3], [15.5, 0]], S = { t: -1, i: 0, k: 0, eye: 0, early: false }; w.pack = { list: pack, S, ridge: R };
  const hear = (b, n) => { const y0 = w.root.position.y, o = b.root.position; g.sound?.cue?.('howl', { x: o.x, y: o.y + 1.5 + y0, z: o.z, voice: b.o.voice, again: n > 3, gain: n === 9 ? 1.8 : 1 }); };
  w.pack.reset = () => { S.t = -1; S.i = 0; S.early = false; for (const b of pack) { b.still(); b.due = undefined; } w.pack.answer?.reset(); };
  const film = () => { const D = g.director; return !!D?.on && !D.done.has('cinema-wolf') && D.L.some((q) => q.id === 'cinema-wolf'); }, quietly = answering(w, g);
  w.pack.update = (dt, r, D, off, busy) => {
    const s = r.s, P0 = r.root.position, y0 = r.y0; R.near(cam.position);
    // ---- long before he sees them, one is heard from far away
    if (!S.early && S.t < 0 && !busy && D > 0 && s > 3256 && s < 3284) { S.early = true; pack[2].howl(); pack[2].due = 9; }
    // ---- the call
    if (S.t < 0 && !busy && s > 3150 && (D > 0 && (film() ? s > CALL + 26 && s < CALL + 46 : s > 3309 && s < 3342) || D < 0 && s < 3404 && s > 3376)) { S.t = 0; S.i = 0; }
    if (S.t >= 0) { S.t += dt; while (S.i < CALLS.length && S.t >= CALLS[S.i][0]) { const n = S.i++, b = pack[CALLS[n][1]]; if (!b) continue; b.howl(); b.due = n; } if (S.t > 30 && (s < 3285 || s > 3425)) w.pack.reset(); } quietly.update(dt, s, r, !busy && !off && D > 0 && !g.director?.now && g.story?.mode === 'ride'); for (const b of pack) if (b.due !== undefined && b.calling > 1.95) { hear(b, b.due); b.due = undefined; }
    // ---- the wolves themselves, as far as they can be seen
    const f = Math.tan(cam.fov / 114.6), fx = cam.matrixWorld.elements; for (const b of pack) { const o = b.root.position, dx = o.x - cam.position.x, dz = o.z - cam.position.z, d = Math.hypot(dx, dz), ahead = -(dx * fx[8] + dz * fx[10]) / Math.max(d, 1e-3), tall = 1.1 * b.o.k * 450 / (d * f); b.lod(!small && tall > (b.isNear ? 34 : 42)); b.root.visible = d < 240; if (!b.root.visible || ahead < 0.1 && d > 14 && b.calling < 0) continue; const me = b === first && (b.calling < 0 || b.calling > 7.3) && d < 26 || b !== first && b.calling < 0 && d < 15 && S.t > 0 || quietly.up > 0 && b.calling < 0 && d < 34; q.set(P0.x, P0.y - y0 + 1.5, P0.z); b.update(dt, me ? q : null); }
    // ---- he slows down a little of his own accord, as one does; whoever pedals harder goes on
    // He takes his time from the moment he comes out of the city, and more so where the wolves are
    const auto = (!busy || g.cross.now.to === 'cinema') && !g.director?.now && !off && D > 0 && g.input.pedal > 0.5 && g.input.pedal < 0.7 && !g.input.sprint; S.k = damp(S.k, auto ? 1 : 0, 1.6, dt); if (S.k > 0.02) { const cap = lerp(lerp(lerp(5.6, 4.2, smooth(3200, 3244, s)), 9.5, smooth(3402, 3425, s)), 4.4, smooth(3288, 3311, s) * (1 - smooth(3384, 3402, s))), top = lerp(12, cap, S.k); if (r.v > top) r.v = Math.max(top, r.v - 2.6 * dt); }
    S.eye = clamp(S.eye + (!film() && !calm && !busy && !off && D > 0 && s > 3300 && s < 3342 ? dt / 3.2 : -dt / 2.8), 0, 1);
  };
  /** a longer lens for the moment of the call: the picture closes in on ridge and moon and opens again */
  const m = new THREE.Matrix4(), aim = new THREE.Vector3(), qq = new THREE.Quaternion(); w.pack.lens = (c) => { if (S.eye <= 0) return; const k = S.eye * S.eye * (3 - 2 * S.eye), tall = c.aspect < 1, y0 = w.root.position.y, o = first.root.position; aim.set(o.x - c.position.x, o.y + 1.0 + y0 - c.position.y, o.z - c.position.z).normalize(); v.set(0, 0, -1).applyQuaternion(c.quaternion); aim.lerp(v, tall ? 0.50 : 0.40).normalize(); aim.y = lerp(aim.y, 0.055, 0.55); aim.normalize().add(c.position); m.lookAt(c.position, aim, Y); qq.setFromRotationMatrix(m); c.quaternion.slerp(qq, k); c.fov = lerp(c.fov, tall ? 48 : 33, k); c.updateProjectionMatrix(); };
  return w.pack;
}
/** trees, grass and flowers under the moon: no glare on single leaves, and red and green sink into grey, as they do for the eye at night */
export const moonlit = (set, dark) => { for (const mesh of set.meshes) for (const m of [].concat(mesh.material)) { if (m.userData.moonlit) continue; m.userData = { ...m.userData, moonlit: true }; const old = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => key() + 'moonlit'; m.onBeforeCompile = (sh, r) => { old?.call(m, sh, r); sh.uniforms.uDark9 = dark; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark9;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float n9 = uDark9; reflectedLight.directSpecular *= 1.0-0.92*n9; reflectedLight.directDiffuse *= 1.0-0.35*n9; vec3 d9 = reflectedLight.directDiffuse, i9 = reflectedLight.indirectDiffuse; const vec3 w9 = vec3(0.14,0.56,0.30), c9 = vec3(0.78,0.96,1.18); reflectedLight.directDiffuse = mix(d9, dot(d9,w9)*c9, 0.62*n9); reflectedLight.indirectDiffuse = mix(i9, dot(i9,w9)*c9, 0.55*n9); }'); }; m.needsUpdate = true; } };

