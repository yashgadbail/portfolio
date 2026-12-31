// The old way through the forest: broken columns to the left and right of the track, a gate at its end, and a giant that fell across both.
import * as THREE from 'three';
import { bite, NOISE } from './base.js';
import { tex } from '../look.js';
import { at } from '../land.js';
import { lerp, rng, vnoise } from '../noise.js';
import { GATE } from './jungle-land.js';
import { bark, merge, roots } from './jungle-leaf.js';
import { outline, ofParts, spread } from './jungle-solid.js';

/** hewn stone the forest has taken back: moss from above, dark runs of rain, lichen. inst: many pieces at once */
export const stone = (inst = false) => ({ key: 'ruin' + (inst ? 'i' : ''), tint: [0.62, 0.62, 0.52], uniforms: { tRk: { value: tex('cliff') }, tRn: { value: tex('cliff_n') } }, vertexPars: 'varying vec3 vR; varying vec3 vRn;', transform: inst ? 'vR = (modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz; vRn = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);' : 'vR = (modelMatrix*vec4(transformed,1.0)).xyz; vRn = normalize(mat3(modelMatrix)*normal);', fragPars: `varying vec3 vR, vRn; uniform sampler2D tRk, tRn; ${NOISE} vec3 tr(sampler2D t, float k){ vec3 n = pow(abs(normalize(vRn)), vec3(3.0)); n /= n.x+n.y+n.z; return texture2D(t, vR.zy*k).rgb*n.x+texture2D(t, vR.xz*k).rgb*n.y+texture2D(t, vR.xy*k).rgb*n.z; }`,
    color: '{ float up = normalize(vRn).y, l = dot(diffuseColor.rgb, vec3(0.333)), g = dot(tr(tRk, 0.55), vec3(0.4,0.4,0.2))/0.24, g2 = dot(tr(tRk, 0.13), vec3(0.4,0.4,0.2))/0.24; float n = fb(vR.xz*0.8+vR.y*0.6)*0.6+fb(vR.xy*3.1+vR.z*2.7)*0.4, run = fb(vec2((vR.x+vR.z)*2.6, vR.y*0.22)); vec3 c = mix(vec3(l), diffuseColor.rgb, 0.7)*(0.30+0.55*g)*(0.45+0.60*g2); c *= mix(0.40, 1.0, smoothstep(0.32,0.60,run*0.6+n*0.4)); float m = smoothstep(0.44,0.66,n*0.70+0.34*smoothstep(0.1,0.9,up)+0.16*(1.0-g)+0.10*run); c = mix(c, vec3(0.060,0.090,0.022)*(0.35+0.9*g)*(0.6+0.8*fb(vR.xz*9.0+vR.y*7.0)), m*0.92); float lich = smoothstep(0.64,0.72,fb(vR.xy*2.3+vR.z*2.0+17.0))*(1.0-m); c = mix(c, vec3(0.24,0.26,0.20)*(0.4+0.7*g), lich*0.55); diffuseColor.rgb = c; }', rough: 'roughnessFactor = 0.86;' });
/** its relief comes from a photograph of rock laid on from three sides */
export const aged = (m) => { m.normalMap ??= null; const f = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key.call(m) + 'old'; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '{ vec3 b = tr(tRn, 0.55)*2.0-1.0; normal = normalize(normal+(viewMatrix*vec4(b.x*0.7, b.y*0.5, -b.y*0.4, 0.0)).xyz*0.8); }\n#include <lights_physical_fragment>'); }; };

const p = new THREE.Vector3(), q = new THREE.Vector3();
/** what stands there: [metre, metres to the right, turn, size, height, tiltX, tiltZ] */
const SET = {
  column: [[GATE - 4.0, -5.0, 0.3, 1.50, -0.40, 0.01, -0.02], [1720.5, 5.1, 1.1, 1.36, -0.35, 0.02, 0.05], [1698, -4.9, 0.7, 1.30, -0.35, -0.05, 0.07], [1676.5, 5.0, 2.0, 1.34, -0.35, 0.03, -0.03], [1653, 5.2, 0.2, 1.28, -0.40, -0.02, -0.10], [1630, -5.0, 1.4, 1.30, -0.35, 0.05, 0.03], [1606.5, 5.1, 2.6, 1.32, -0.35, -0.03, 0.02]],
  colbroken: [[GATE - 3.9, 5.1, 0.9, 1.42, -0.40, 0.03, -0.04], [GATE + 4.4, -5.2, 2.1, 1.35, -0.35, -0.06, 0.05], [1719.5, -5.1, 0.4, 1.30, -0.35, 0.04, 0.02], [1699, 5.0, 1.7, 1.25, -0.70, -0.04, -0.05], [1654.5, -5.0, 2.4, 1.32, -0.35, 0.02, 0.06], [1631, 4.9, 0.6, 1.24, -0.90, 0.06, -0.03], [1607.5, -5.2, 1.2, 1.30, -0.40, -0.05, 0.04]],
  colfallen: [[1679.5, -6.9, 0.45, 1.25, -0.22, 0, 0], [1641, 7.6, 1.15, 1.15, -0.25, 0, 0]],
  rubble: [[GATE + 0.6, 6.2, 0.7, 1.15, -0.45, 0, 0], [GATE - 1.6, 12.8, 2.3, 1.30, -0.50, 0, 0], [1690, 8.4, 1.6, 0.75, -0.40, 0, 0]],
  wall: [[GATE, -9.3, 0.02, 2.05, -0.50, 0, 0]],
  wallbroken: [[GATE + 0.3, -17.2, 0.06, 1.80, -0.60, 0, 0], [GATE - 0.1, 9.0, Math.PI - 0.05, 1.10, -0.55, 0, 0], [1690.5, 11.6, 1.45, 1.35, -0.55, 0, 0]],
};
/** the giant: its foot stands out of the ground on the right, its middle lies on the wall on the left. [metre, metres to the right, height, size, how steep] */
const FALLEN = [GATE - 1.9, 20, 1.75, 2.2, 0.215];

/** gives back what grows on it: V curtains of leaves, F ferns, to be planted together with those of the other ruins */
export async function gate(w, M, small) {
  const R = rng(1742), V = [], F = [], pick = (m, n) => m.children.find((c) => c.name.replace(/_0$/, '') === n); M.jungle_temple.updateMatrixWorld(true); M.jungle_trunks.updateMatrixWorld(true); const look = stone(true);
  for (const n in SET) {
    await bite(); const o = pick(M.jungle_temple, n).clone(true); o.traverse((m) => { if (m.isMesh) m.material = m.material.clone(); }); const L = SET[n].map(([s, side, turn, k, y, tx, tz]) => { const h = at(s, side, p).heading; return [p.x, w.h(p.x, p.z) + y, p.z, k, h + turn, tx, tz, 1]; }), parts = w.parts(o, look), hard = parts.filter((a) => !/vine|leaf/i.test(a.mat.name)); for (const a of parts) if (/vine_leaf/.test(a.mat.name)) { a.mat.alphaTest = 0.4; a.mat.alphaToCoverage = true; } else aged(a.mat);
    spread(w.solid, outline(ofParts(hard), 0.4, 1.6, 0.6), L, 0.30); w.plant(parts, L, { name: 'gate ' + n, far: 125, cast: true, pad: 3 });
  }
  // ---- the giant, laid down along x, with the plate of roots it tore out of the ground
  await bite(); const G = w.parts(pick(M.jungle_trunks, 'trunk1'), false)[0].geo, P = G.attributes.position, N = G.attributes.normal; for (const A of [P, N]) for (let i = 0; i < A.count; i++) A.setXYZ(i, A.getY(i), -A.getX(i), A.getZ(i));
  /** middle and thickness of the trunk at t metres from its foot, in its own measure */
  const ring = (t) => { let y = 0, z = 0, r = 0, n = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - t) < 0.7) { y += P.getY(i); z += P.getZ(i); n++; } y /= n; z /= n; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - t) < 0.7) r += Math.hypot(P.getY(i) - y, P.getZ(i) - z) / n; return [y, z, r]; };
  const add = [G], X = new THREE.Vector3(), Y = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(), m4 = new THREE.Matrix4(); for (let i = 0; i < (small ? 14 : 24); i++) { const a = (i + 0.6 * R()) / (small ? 14 : 24) * 6.283, l = lerp(0.42, 0.78, R()), t = lerp(0.75, 1.5, R()); X.set(lerp(-0.45, 0.10, R()), Math.cos(a), Math.sin(a)).normalize(); Z.crossVectors(X, Y).normalize(); q.crossVectors(Z, X); m4.makeBasis(X.clone().multiplyScalar(l), q.clone().multiplyScalar(t), Z.clone().multiplyScalar(t)); m4.setPosition(-0.15 - 0.3 * R(), X.y * 0.55, X.z * 0.55); add.push(roots(40 + i).applyMatrix4(m4)); }
  { const g = new THREE.SphereGeometry(1, 20, 14), S = g.attributes.position; for (let i = 0; i < S.count; i++) { const x = S.getX(i), y = S.getY(i), z = S.getZ(i), k = 1.32 + 0.34 * vnoise(y * 2.1 + 3, z * 2.1 + x) + 0.14 * vnoise(y * 6 + 9, z * 6 + x * 3); S.setXYZ(i, x * 0.42 * k - 0.30, y * k, z * k); } g.computeVertexNormals(); add.push(g); }
  await bite(); const [s0, d0, y0, K, up] = FALLEN, h = at(s0, d0, p).heading, base = [p.x, w.h(p.x, p.z) + y0, p.z], yaw = h + Math.PI, geo = merge(add); w.plant([{ geo, mat: bark([0, 190], w.sunDir, { dead: 1, foot: 0 }) }], [[...base, K, yaw, 0, up, 1]], { name: 'giant', far: 185, cast: true, pad: 3 });
  /** a point of the giant: t from its foot, then upwards and towards the way he is riding, in metres */
  const c = Math.cos(up), n = Math.sin(up), on = (t, u, f, out = q) => { const [cy, cz] = ring(t), a = t * K * c - (cy * K + u) * n, y = t * K * n + (cy * K + u) * c, z = cz * K + f; return out.set(base[0] + Math.cos(yaw) * a + Math.sin(yaw) * z, base[1] + y, base[2] - Math.sin(yaw) * a + Math.cos(yaw) * z); };
  for (let t = 1.6; t < 18.6; t += 0.42) { const r = ring(t)[2] * K, f = (R() - 0.5) * 0.9; on(t, r * lerp(0.86, 0.95, 1 - Math.abs(f)), f * r); F.push([q.x, q.y - 0.05, q.z, lerp(0.75, 1.55, R()), R() * 6.28, 0, 0, 1]); }
  for (let t = 2.4; t < 19; t += small ? 0.8 : 0.5) { const r = ring(t)[2] * K, f = R() < 0.5 ? -1 : 1; on(t, r * 0.25, f * r * 0.93); const e = w.near(q.x, q.z), free = q.y - w.h(q.x, q.z) - (Math.abs(e.side) < 5.4 ? 3.9 : 0.4), k = lerp(0.6, 1.15, R()), long = Math.min(free / (4.26 * k), lerp(0.45, 1.1, R())); if (long < 0.12) continue; V.push([q.x, q.y, q.z, k, yaw + (f > 0 ? 0 : Math.PI) + (R() - 0.5) * 0.7, 0, 0, long]); }
  for (const [y, x, z] of [[-6.75, 22.46, -0.26], [-7.06, 22.62, 1.46], [-5.16, 21.1, -0.24], [3.92, 26.14, 1.89], [6.41, 29.27, -0.8], [-0.79, 30, 1.49], [-3, 21, 0.7], [1.2, 26, 1.6]]) { const a = x * K * c + y * K * n, b = x * K * n - y * K * c; for (let i = 0; i < 2; i++) V.push([base[0] + Math.cos(yaw) * a * (1 - i * 0.03) + Math.sin(yaw) * z * K, base[1] + b, base[2] - Math.sin(yaw) * a * (1 - i * 0.03) + Math.cos(yaw) * z * K, lerp(1.1, 1.9, R()), R() * 6.28, 0, 0, lerp(0.7, 1.1, R())]); }
  for (let t = -0.2; t < 8; t += 0.45) { on(Math.max(t, 0.8), 0, 0); const y = q.y - w.h(q.x, q.z), r = (t < 1.5 ? 1.45 : ring(t)[2]) * K; if (y - r < 1.9) w.solid.push([q.x + (t < 0.8 ? Math.cos(yaw) * (t - 0.8) * K : 0), q.z - (t < 0.8 ? Math.sin(yaw) * (t - 0.8) * K : 0), r + 0.3]); }
  // ---- and on the stones: ferns on every ledge, leaves over the wall
  const put = (l, s, side, y, k, turn, st = 1) => { at(s, side, p); l.push([p.x, w.h(p.x, p.z) + y, p.z, k, turn ?? R() * 6.28, 0, 0, st]); };
  for (const [s, d, y] of [[GATE - 1.0, -6.4, 6.75], [GATE - 0.8, -11.8, 6.75], [GATE + 0.7, -12.6, 6.7], [GATE - 0.7, -15.2, 5.4], [GATE, 7.6, 3.3], [GATE + 0.2, 10.2, 2.7], [GATE - 4, -5, 7.2], [1720.5, 5.1, 6.6], [1719.5, -5.1, 3.3], [1698, -4.9, 6.25], [1676.5, 5, 6.45], [1654.5, -5, 3.3], [1653, 5.2, 6.1], [1630, -5, 6.25], [1606.5, 5.1, 6.35], [1679, -6.9, 0.75], [1641, 7.6, 0.6], [1690.5, 11.4, 4.2]]) put(F, s + (R() - 0.5) * 0.4, d + (R() - 0.5) * 0.3, y, lerp(0.7, 1.3, R()));
  for (const [s, d, y, k, st] of [[GATE - 1.35, -7.4, 6.7, 1.0, 0.95], [GATE - 1.35, -10.4, 6.7, 1.15, 1.1], [GATE - 1.35, -12.6, 6.7, 1.0, 0.8], [GATE + 1.35, -8.6, 6.7, 1.1, 1.0], [GATE + 1.35, -11.6, 6.7, 1.0, 1.2], [1676.5, 5.0, 6.3, 0.8, 0.8], [1698, -4.9, 6.1, 0.8, 0.6], [1630, -5.0, 6.1, 0.8, 1.0]]) put(V, s, d, y, k, at(s, 0, q).heading + (s < GATE ? 0 : Math.PI) + (R() - 0.5) * 0.5, st);
  return { V, F };
}
