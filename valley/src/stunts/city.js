// The scenes of the rainy city: from above down into the street, a puddle, and the street that folds shut with him inside.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../noise.js';
import { at } from '../land.js';
import { C, FOLD, fold, tower } from '../worlds/city-mat.js';

const V = () => new THREE.Vector3(), A = V(), B = V(), M = V(), F = V(), R = V(), U = V(), D = V(), H = V(), Y = new THREE.Vector3(0, 1, 0), X4 = new THREE.Matrix4(), K = { home: V(), q: new THREE.Quaternion() };

// ---------- the fold. The city bends in its shaders: everything beyond a line rises round a cylinder and goes on straight behind it. The car and the camera follow the same curve here
/** s: metre at which the street begins to rise, r: radius, w: angle at the end of the curve, to: the metre that comes to lie above it (else it rises straight ahead) */
function bend(g, s, r, w, to) { at(s, 0, A); let x = -Math.sin(A.heading), z = -Math.cos(A.heading); if (to) { at(to, 0, B); x = B.x - A.x; z = B.z - A.z; const l = Math.hypot(x, z); x /= l; z /= l; } C.uFo.value.set(A.x, A.z, g.rider.y0, 0); C.uFt.value.set(x, z, r, w); }
/** both axles stand on the folded road, and he with them. up -1: as the wet street sees it */
function drive(g, up = 1) {
  const r = g.rider, o = r.root, h = r.heading, x = -Math.sin(h), z = -Math.cos(h), y0 = r.y0; if (up > 0) K.home.copy(o.position); M.copy(K.home);
  fold(A.set(M.x + x * 1.87, M.y, M.z + z * 1.87)); fold(B.set(M.x - x * 1.87, M.y, M.z - z * 1.87)); F.subVectors(A, B).normalize(); o.position.addVectors(A, B).multiplyScalar(0.5); if (up < 0) { o.position.y = 2 * y0 - o.position.y; F.y = -F.y; }
  const f = C.uFt.value, u = C.uFo.value, t = clamp(((M.x - u.x) * f.x + (M.z - u.y) * f.y) / f.z, 0, f.w) * up; U.set(-f.x * Math.sin(t), Math.cos(t), -f.y * Math.sin(t)); R.crossVectors(F, U).normalize(); U.crossVectors(R, F); o.quaternion.setFromRotationMatrix(X4.makeBasis(R, U, H.copy(F).negate()));
}
/** a place on the folded street: metre, right of the middle, above the road */
const street = (g, s, side, up, out) => { at(s, side, out); out.y = g.rider.y0 + up; return fold(out); };
/** a place on his car: to his right, up, ahead, however steep he stands */
const car = (c, right, up, ahead, out) => c.of(c.r.root, right, up, -ahead, out);
/** holds the camera so that `up` is up in the picture */
function level(c, up) { D.subVectors(c.l, c.p).normalize(); R.crossVectors(D, Y); if (R.lengthSq() < 1e-6) { c.l.x += 0.01; D.subVectors(c.l, c.p).normalize(); R.crossVectors(D, Y); } R.normalize(); H.crossVectors(R, D); c.roll = Math.atan2(-up.dot(R), up.dot(H)); c.hand = 0; c.low = null; }
const carUp = (c, out = U) => out.set(0, 1, 0).applyQuaternion(c.r.root.quaternion);
/** a hand that is not quite still, in the directions of the car */
const sway = (c, k) => { const t = c.g.t; c.p.x += k * Math.sin(t * 9.1); c.p.y += k * Math.sin(t * 11.7 + 1); c.l.y += k * 1.6 * Math.sin(t * 7.3 + 2); };
/** the rain falls where the camera is, also high above the street */
const wet = (S, c) => { const u = S.w.rain.material.uniforms, y0 = S.g.rider.y0; u.uGround.value = Math.max(y0, c.p.y - 6.5); };
/** his two tail lights, seen from very far away */
function tails(S, k, size) { const { g, w } = S, r = g.rider, h = r.heading, x = -Math.sin(h), z = -Math.cos(h), L = w.glare; for (const s of [-1, 1]) L.put(K.home.x - z * 0.75 * s - x * 2.6, 1.06, K.home.z + x * 0.75 * s - z * 2.6, [1, 0.07, 0.03], k, size, -x, -z); L.end(); }
/** nobody drives beside him where the camera is */
function clear(S, back, ahead) { const s = S.g.rider.s; let n = 0; for (const c of S.w.lanes[1].cars) if (!c.off && c.s > s - back && c.s < s + ahead) c.s = Math.min(3430, s + 190 + 24 * n++); }
/** of the street overhead only what the eye finds up there: houses, lamps, cars. Shops and small things end where they are a few points large */
const REACH = { A: 210, B: 210, C: 210, D: 210, E: 210, F: 210, lamp: 190, sedan: 105, taxi: 150, bus: 150, korvin: 120, opalo: 120, miru: 120, velle: 120 };
function thin(S) { S.far = []; for (const n in S.w.flock.kinds) for (const o of S.w.flock.kinds[n].items) { const m = o.s > 4000 ? o.s - 5000 : o.s; if (m < 3125) { S.far.push([o, o.far]); o.far = Math.min(o.far, REACH[n] ?? 66); } } }
/** the picture in the wet street is made for every second picture only; after a cut it has to be there at once */
const cut = (S, c, always) => { if (c.cut || always) S.w.skip = true; };

/** the towers behind the houses do not take part in the fold of the ride. Here they do, each as one stiff block */
function towers(w) {
  const m = tower(), old = m.onBeforeCompile; m.customProgramCacheKey = () => 'citytowerfold'; m.onBeforeCompile = (s, r) => { old(s, r); s.fragmentShader = s.fragmentShader.replace('mix(k, 0.12,', 'mix(k, 0.04+0.24*on,'); s.uniforms.uFo = C.uFo; s.uniforms.uFt = C.uFt; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + FOLD).replace('#include <project_vertex>', `vec4 wq = modelMatrix*instanceMatrix*vec4(transformed, 1.0); vec3 foot = (modelMatrix*vec4(instanceMatrix[3].xyz, 1.0)).xyz; vec2 fsc = foldSC(foldA(foot.xz)); wq.xyz = foldP(foot)+foldD(wq.xyz-foot, fsc);
    vec4 mvPosition = viewMatrix*wq; gl_Position = projectionMatrix*mvPosition; transformedNormal = (viewMatrix*vec4(foldD(inverseTransformDirection(transformedNormal, viewMatrix), fsc), 0.0)).xyz; vNormal = normalize(transformedNormal);`); };
  const o = new THREE.InstancedMesh(w.towers.geometry, m, 1); o.instanceMatrix = w.towers.instanceMatrix; o.count = w.towers.count; o.frustumCulled = false; o.layers.enable(1); return o;
}

// ---------- the way through the fold, shot by shot: where it begins, its radius, how far it has turned
const TURN = [
  { to: 2.0, s: 3134, r: 42, w: (t) => 1.75 * smooth(0.05, 2.4, t) },
  { to: 3.8, s: 3096, r: 30, w: (t) => 1.75 + 0.35 * smooth(2.0, 3.8, t) },
  { to: 5.4, s: 3042, r: 42, w: (t) => 1.50 + 0.30 * smooth(3.7, 6.2, t) },
  { to: 6.6, s: 3076, r: 24, w: (t) => 1.6 + 1.15 * smooth(5.2, 6.9, t) },
  { to: 99, s: 3090, r: 23, end: 3172, w: (t) => 2.75 + 0.55 * smooth(6.2, 7.6, t) + 0.6 * smooth(7.3, 8.7, t) },
];
const turn = (t) => TURN.find((o) => t < o.to);

export const scenes = [
  {
    id: 'city-fold', kind: 'escape', to: 'cinema', len: 8.4, v: (t) => lerp(10, 13.7, smooth(0, 2.2, t)) - 0.7 * smooth(7.4, 8.4, t), side: (t, s0) => lerp(s0, 0.3, smooth(0, 1.5, t)),
    build(g, w) { const root = new THREE.Group(), T = towers(w); root.add(T); return { root, g, w, T }; },
    start(S) {
      const { g, w } = S; w.bend = w.bv = 0; S.noeye = w.noeye; w.noeye = true; S.T.count = w.towers.count; w.towers.visible = false; S.light = w.light.intensity; w.light.intensity *= 0.25; S.reflect = w.reflect; w.skip = true;
      clear(S, 14, 34);
      // at the end two streets are in the picture, one of them overhead. What he cannot see of the lower one is left out: the houses behind the front row
      const F = w.flock; S.eye = null; S.far = null; S.f = 0; S.main = w.main; w.main = function (cam) { const l = this.lod; if (S.eye) { F.eye = S.eye; this.lod = l * 0.75; } S.main.call(this, cam); this.lod = l; }; F.seen = function (o) { return o.s - 5000 < 3125 || Object.getPrototypeOf(this).seen.call(this, o); };
      w.reflect = function (...a) { drive(g, -1); try { S.reflect.apply(this, a); } finally { g.rider.root.position.copy(K.home); drive(g, 1); g.rider.root.updateMatrixWorld(true); } };
    },
    update(t, dt, S) {
      const { g, w } = S, y0 = g.rider.y0, o = turn(t); w.bend = w.bv = 0; bend(g, o.s, o.r, o.w(t), o.end); drive(g, 1); S.eye = o.end ? { s: g.rider.s - 7.2, side: g.rider.side - 0.6, gaps: [2790, 2930, 3100], near: 11.6, far: 20.6 } : null; if (o.end && !S.far) thin(S); if (o.end) w.skip = (S.f = (S.f + 1) % 3) === 0;
      for (const b of w.bulbs) { A.copy(b.position); A.y += y0; fold(A); A.y -= y0; b.position.copy(A); } for (const l of w.rain.material.uniforms.uL.value) if (l.w) { fold(A.set(l.x, l.y, l.z)); l.set(A.x, A.y, A.z, l.w); }
      if (g.rider.s > o.s - 1) for (const m of w.pools.splash.parts) m.visible = false;
    },
    stop(S) { const { w } = S; w.reflect = S.reflect; w.main = S.main; if (S.far) for (const [o, far] of S.far) o.far = far; S.far = null; delete w.flock.seen; w.flock.eye = null; w.noeye = S.noeye; w.towers.visible = true; w.light.intensity = S.light; w.bend = w.bv = 0; C.uFt.value.w = 0; },
    act(t, a) { a.back = smooth(5.5, 5.9, t) * smooth(6.8, 6.4, t) * 0.9; a.lean = -0.5 * smooth(2.3, 3.2, t) * smooth(7.6, 6.8, t); a.brace = smooth(7.0, 7.4, t); a.duck = 0.5 * smooth(7.3, 7.7, t); },
    cues: [[0.05, 'fold', { len: 6, gain: 1 }], [2.2, 'whoosh', { size: 0.7 }], [6.2, 'riser', { len: 2 }], [8.2, 'slam', { size: 1 }]], music: [[0, 'dread'], [1.9, 'chase']],
    shots: [
      { to: 2.0, cam(c, S, t) { cut(S, c); car(c, c.tall ? 1.1 : 1.9, 1.05, lerp(-6.6, -5.6, c.k), c.p); street(S.g, c.r.s + 60, 0, lerp(6, 19, smooth(0.2, 2.0, t)), c.l); c.f = lerp(54, 61, smooth(0.2, 2.0, t)); wet(S, c); } },
      { to: 3.8, cam(c, S) { cut(S, c); car(c, 2.0, 0.42, c.tall ? -0.6 : 0.1, c.p); car(c, c.tall ? -0.4 : 1.0, lerp(1.0, 3.4, c.k), 8, c.l); sway(c, 0.006); level(c, carUp(c)); c.f = 62; wet(S, c); } },
      { to: 5.4, cam(c, S) { cut(S, c); c.at(lerp(2994, 3001, c.k), 2.2, lerp(2.6, 4.2, c.k), c.p); c.at(3090, c.tall ? 1 : 0, 0, c.l); c.l.y = S.g.rider.y0 + (c.tall ? lerp(26, 38, c.k) : lerp(30, 42, c.k)); c.f = c.tall ? 50 : 58; c.low = null; wet(S, c); tails(S, 3.0, 2.4); } },
      { to: 6.6, cam(c, S) { cut(S, c); car(c, -1.5, 0.75, 5.4, c.p); car(c, 0.2, lerp(2.3, 3.4, c.k), -3, c.l); sway(c, 0.006); level(c, carUp(c)); c.f = 58; wet(S, c); } },
      { cam(c, S) { cut(S, c); car(c, -0.6, 1.7, -7.2, c.p); car(c, 0, 3.2, 8, c.l); sway(c, 0.01); level(c, carUp(c)); c.f = 58; c.blur = 0.5; wet(S, c); } },
    ],
  },
  {
    // his right wheels go through the long puddle where it is deepest: metre 2998 to 3003
    id: 'city-puddle', kind: 'moment', at: 2980.5, len: 4.7, out: 1.1, v: 9, side: (t, s0) => lerp(s0, 2.45, smooth(0, 1.3, t)),
    build(g, w) { return { g, w }; },
    start(S) { clear(S, 10, 60); },
    update(t, dt, S) { S.w.face = 0; },
    cues: [[1.72, 'whoosh', { size: 0.5 }]],
    shots: [{ cam(c, S, t) {
      cut(S, c); const k = smooth(2.0, 3.7, t); c.at(2996.5, 5, lerp(0.28, 0.7, k), c.p); c.at(lerp(3004.5, 3014.5, k), lerp(-2, -0.5, k), 0, c.l); const d = Math.hypot(c.l.x - c.p.x, c.l.z - c.p.z);
      c.l.y = c.p.y + d * Math.tan((lerp(-19, -14, smooth(0.6, 2.0, t)) + 25 * k) / 57.3); c.f = lerp(40, 54, k); c.hand = 0.25; c.shake = 0.03 * smooth(1.55, 1.7, t) * smooth(2.5, 1.9, t);
    } }],
  },
  {
    id: 'city-arrive', kind: 'arrive', place: 2727, len: 3.8, out: 1.2, v: 8,
    build(g, w) { return { g, w }; },
    shots: [{ cam(c, S, t) {
      cut(S, c); const k = smooth(-0.6, 3.5, t), s = c.r.s, b = lerp(58, 8, k), h = lerp(42, 3.1, smooth(-0.6, 3.3, t)); c.at(s - b, lerp(2, 0.9, k), h, c.p); c.at(s + 30, 0, 0, c.l); const d = Math.hypot(c.l.x - c.p.x, c.l.z - c.p.z);
      c.l.y = c.p.y + d * Math.tan(lerp(15, 12, k) / 57.3 - Math.atan2(h - 1, b)); c.f = lerp(54, 52, k); wet(S, c);
    } }],
  },
];
