// The scenes of the rainy city: under the night line, the closed gate behind the deep water, and the street that rises into the sky with him on it.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../noise.js';
import { at } from '../land.js';
import { C, FAR, fold } from '../worlds/city-mat.js';

const V = () => new THREE.Vector3(), A = V(), B = V(), M = V(), F = V(), R = V(), U = V(), D = V(), H = V(), Y = new THREE.Vector3(0, 1, 0), X4 = new THREE.Matrix4(), I4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion();

// ---------- the fold. The city bends in its shaders: everything beyond a line rises round a cylinder and goes on straight behind it.
// He drives on the bent street. But everything about him, his car, the water, the burning hole and the next world, knows only a level road. So he stays level, and the whole city is turned around him
// as one piece until the bit of street under his wheels is the level road. From his seat that is the same, and the wall he drives up is the meadow of the next world.
/** s: metre at which the street begins to rise, r: radius, w: angle at the end of the curve */
function bend(g, s, r, w) { at(s, 0, A); C.uFo.value.set(A.x, A.z, g.rider.y0, 0); C.uFt.value.set(-Math.sin(A.heading), -Math.cos(A.heading), r, w); FAR.value.copy(C.uFt.value); }
/** where his car stands on the bent street, as a matrix. level: on the road as it is without the fold */
function pose(g, level, out) {
  const r = g.rider, o = r.root.position, h = r.heading, x = -Math.sin(h), z = -Math.cos(h), y0 = r.y0; M.set(o.x, y0, o.z); if (level) { F.set(x, 0, z); U.copy(Y); } else {
    fold(A.set(M.x + x * 1.87, y0, M.z + z * 1.87)); fold(B.set(M.x - x * 1.87, y0, M.z - z * 1.87)); F.subVectors(A, B).normalize(); fold(M); const f = C.uFt.value, u = C.uFo.value, t = clamp(((o.x - u.x) * f.x + (o.z - u.y) * f.y) / f.z, 0, f.w); U.set(-f.x * Math.sin(t), Math.cos(t), -f.y * Math.sin(t)); }
  R.crossVectors(F, U).normalize(); U.crossVectors(R, F); return out.makeBasis(R, U, H.copy(F).negate()).setPosition(M);
}
/** turns the city so that he is level again */
function turnCity(S) {
  const { g, w } = S, G = C.uFg.value; C.uFg.on = false; G.identity(); pose(g, false, X4); pose(g, true, I4); G.copy(I4).multiply(X4.invert()); C.uFg.on = true; C.uFi.value.copy(G).invert(); w.dome.quaternion.setFromRotationMatrix(G);
}
function straight(w) { C.uFg.on = false; C.uFg.value.identity(); C.uFi.value.identity(); w.dome.quaternion.identity(); C.uFt.value.w = FAR.value.w = 0; }
/** a place on the bent street: metre, right of the middle, above the road */
const street = (g, s, side, up, out) => { at(s, side, out); out.y = g.rider.y0 + up; return fold(out); };
/** a place in the city as it stands, not on the bent street */
const city = (g, s, side, up, out) => { at(s, side, out); out.y = g.rider.y0 + up; return out.applyMatrix4(C.uFg.value); };
/** holds the camera so that `up` is up in the picture */
function level(c, up) { D.subVectors(c.l, c.p).normalize(); R.crossVectors(D, Y); if (R.lengthSq() < 1e-6) { c.l.x += 0.01; D.subVectors(c.l, c.p).normalize(); R.crossVectors(D, Y); } R.normalize(); H.crossVectors(R, D); c.roll = Math.atan2(-up.dot(R), up.dot(H)); c.hand = 0; c.low = null; }
/** the rain falls where the camera is, also high above the street */
const wet = (S, c) => { const u = S.w.rain.material.uniforms, y0 = S.g.rider.y0; A.copy(c.p).applyMatrix4(C.uFi.value); u.uGround.value = Math.max(y0, A.y - 6.5); };
/** nobody drives beside him where the camera is */
function clear(S, back, ahead) { const s = S.g.rider.s; let n = 0; for (const c of S.w.lanes[1].cars) if (!c.off && c.s > s - back && c.s < s + ahead) c.s = Math.min(3430, s + 190 + 24 * n++); }
/** the picture in the wet street is made for every second picture only; after a cut it has to be there at once */
const cut = (S, c, always) => { if (c.cut || always) S.w.skip = true; };

// ---------- up the wall: he starts at S(0), the street begins to rise at RISE, and he is at the hole when it is steepest
const LEN = 10.0, TURN = 4.9, BACK = 4.6, ROUND = 30, v = (t) => 10 + 3.4 * smooth(0, 2.6, t) - 6.2 * smooth(4.4, 8.0, t), way = (a, b) => { let m = 0; const n = 200, d = (b - a) / n; for (let i = 0; i < n; i++) m += v(a + (i + 0.5) * d) * d; return m; };
const END = 3200 - 1.5 * v(LEN) + 0.05, S_ = (t) => END - way(t, LEN), RISE = S_(2.35), HOLE = S_(TURN + 1.3);

/** from 0 to 1 at an even pace, with a soft beginning and end */
const glide = (a, b, t) => { const x = clamp((t - a) / (b - a)), r = 0.22, m = 1 / (1 - r); return x < r ? m * x * x / (2 * r) : x > 1 - r ? 1 - m * (1 - x) * (1 - x) / (2 * r) : m * (x - r / 2); };

export const scenes = [
  {
    id: 'city-fold', kind: 'escape', to: 'cinema', len: LEN, turn: TURN, hole: () => [HOLE, 0.3, 1.3], out: 1.2, v, side: (t, s0) => lerp(s0, 0.3, smooth(0, 1.5, t)),
    build(g, w) {
      // the night sky as a thing that can burn: the hole grows until it reaches it, first ahead of him, then above, then behind. The sky of the world itself has no distance, and would hang on in black pieces over the meadow.
      // It is far away behind him, where the street climbs. At the sides it stands right behind the first row of houses and burns with them, or the second row would be left over in the evening sky
      // It is measured from the eye: seen from anywhere else it would hide parts of itself, and they would burn in pieces with straight edges
      const m = w.dome.material.clone(), root = new THREE.Group(), sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); m.uniforms = { ...w.dome.material.uniforms, uFi: C.uFi, uAt: { value: new THREE.Vector4(0, 0, 0, 1) }, uOn: { value: new THREE.Vector2(0, 1) } }; m.depthWrite = true; m.vertexShader = 'uniform mat4 uFi; uniform vec4 uAt; uniform vec2 uOn; varying vec3 vD; void main(){ vec3 d = normalize(position); vec3 c = cameraPosition-uAt.xyz, m = c+vec3(uOn.x,0.0,uOn.y)*uAt.w*0.5; float b = -dot(d.xz,uOn), s = d.x*uOn.y-d.z*uOn.x, l = c.x*uOn.y-c.z*uOn.x, q = -dot(d,m), far = min(q+sqrt(max(q*q-dot(m,m)+uAt.w*uAt.w,0.0)), max(26.0-l*sign(s),4.0)/max(abs(s),0.01)); vec3 p = cameraPosition+d*mix(min(far,29.0), far, smoothstep(0.30,0.60,b)); vD = mat3(uFi)*(p-cameraPosition); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }'; sky.frustumCulled = false; sky.renderOrder = -9; sky.layers.enable(1); root.add(sky); return { g, w, root, sky };
    },
    start(S) {
      const { g, w } = S; at(HOLE, 0, A); S.sky.material.uniforms.uAt.value.set(A.x, g.rider.y0, A.z, 150); S.sky.material.uniforms.uOn.value.set(-Math.sin(A.heading), -Math.cos(A.heading)); w.bend = w.bv = 0; w.frozen = true; w.light.intensity *= S.dark = 0.25; w.steam.mesh.visible = false; w.skip = true; S.bits = g.surprises?.parts?.city?.root; if (S.bits) S.bits.visible = false; clear(S, 14, 60);
      // the sky in the wet street is turned the other way round
      S.reflect = w.reflect; w.reflect = function (...a) { const q = this.dome.quaternion; Q0.copy(q); q.set(-q.x, q.y, -q.z, q.w); try { S.reflect.apply(this, a); } finally { q.copy(Q0); } };
    },
    update(t, dt, S) {
      const { g, w } = S, y0 = g.rider.y0; S.sky.visible = t > BACK - 0.01; w.bend = w.bv = 0; C.uFg.on = false; bend(g, RISE, ROUND, 1.68 * smooth(0.1, 3.4, t)); for (const l of w.rain.material.uniforms.uL.value) if (l.w) { fold(A.set(l.x, l.y, l.z)); l.set(A.x, A.y, A.z, l.w); }
      turnCity(S); for (const b of w.bulbs) { A.copy(b.position); A.y += y0; fold(A); A.y -= y0; b.position.copy(A); }
    },
    // once he is through, the city stays as it is until it has burnt away. The world itself lays it flat again (city.js, leave)
    stop(S, c, skipped) { const { g, w } = S; w.reflect = S.reflect; w.light.intensity /= S.dark; w.steam.mesh.visible = true; if (S.bits) S.bits.visible = true; w.bend = w.bv = 0; if (skipped || !g.cross.now) w.flat(); else { w.scene.add(S.sky); const flat = w.flat; w.flat = function () { S.root.add(S.sky); this.flat = flat; flat.call(this); }; } },
    act(t, a) { a.lean = -0.4 * smooth(2.3, 3.2, t) * smooth(5.6, 5.0, t); a.brace = smooth(5.2, 5.8, t) * smooth(7.2, 6.6, t); a.duck = 0.35 * smooth(5.6, 6.1, t) * smooth(6.9, 6.4, t); },
    cues: [[0.05, 'fold', { len: 5, gain: 1 }], [2.3, 'whoosh', { size: 0.7 }], [4.2, 'riser', { len: 2 }], [6.15, 'drop', { gain: 0.8 }]], music: [[0, 'dread'], [1.9, 'chase']],
    shots: [
      { to: 2.35, cam(c, S, t) { cut(S, c); c.me(c.tall ? 0.9 : 1.9, 0.95, lerp(-7.4, -6.3, c.k), c.p); c.me(c.tall ? -0.4 : -0.9, 0.95 + 20 * Math.tan(lerp(3, c.tall ? 19 : 14.5, smooth(0.3, 2.2, t)) / 57.3), 13, c.l); c.f = lerp(52, 60, smooth(0.2, 2.35, t)); wet(S, c); } },
      // from the street that stays behind: he drives up, and the horizon is where it belongs
      { to: BACK, cam(c, S, t) { cut(S, c); const k = smooth(2.3, 4.6, t); city(S.g, RISE - 7, c.tall ? 1.7 : 3.1, lerp(1.0, 1.7, k), c.p); c.me(0, lerp(1.0, 2.0, k), lerp(4, 6, k), c.l); c.f = lerp(56, 45, k); level(c, U.set(0, 1, 0).transformDirection(C.uFg.value)); wet(S, c); } },
      // ahead of him, looking back down the wall at the city he came from
      // and then slowly round him to the camera of the ride, while the city burns away
      { cam(c, S, t) { cut(S, c); const a = smooth(4.6, 6.6, t), b = glide(6.3, 9.7, t), h = lerp(lerp(18.7, 16, a), 180, b) / 57.3, d = lerp(lerp(7.8, 6.9, a), c.tall ? 6.4 : 5.8, b), n = lerp(c.tall ? 196 : 185.7, 360, b) / 57.3; if (t > 6.5) S.w.light.shadow.autoUpdate = false; c.me(d * Math.sin(h), lerp(1.25, 2.1, b), d * Math.cos(h), c.p); c.me(8 * Math.sin(n), lerp(lerp(2.4, 3.0, a), 1.5, b), 8 * Math.cos(n), c.l); c.f = c.tall ? 50 : 46; wet(S, c); } },
    ],
  },
  {
    // out of the first gate and through the deep water behind it, while the second gate opens. The water stands from metre 2864 to 2875
    id: 'city-puddle', kind: 'moment', at: 2857, anyway: true, when: (g) => g.rider.s < 2861, len: 4.6, out: 1.1, v: 9, side: (t, s0) => lerp(s0, 0.9, smooth(0, 1.2, t)),
    build(g, w) { return { g, w }; },
    start(S) { clear(S, 14, 60); S.up = false; S.w.fan = 1; }, stop(S) { S.w.fan = 0; },
    update(t, dt, S) { const { w, g } = S; w.face = 0; if (t > 1.9 && !S.up) { S.up = true; const G = w.next(g.rider); if (G) w.lift(G, 1); } },
    cues: [[2.1, 'whoosh', { size: 0.5 }]],
    shots: [{ cam(c, S, t) {
      cut(S, c); const k = smooth(1.45, 3.35, t), a = lerp(171, 9, k) / 57.3; c.at(2879, 4.2, lerp(0.34, 1.0, k), c.p); c.at(2879 + 12 * Math.cos(a), 4.2 - 12 * Math.sin(a), 0, c.l); c.l.y = c.p.y + 12 * Math.tan(lerp(5, 7, k) / 57.3); c.f = lerp(44, 54, k); c.hand = 0.25; c.shake = 0.03 * smooth(2.15, 2.35, t) * smooth(3.1, 2.5, t);
    } }],
  },
  {
    // from above the roofs down into the street, while the train crosses it, and under the line together with him
    id: 'city-arrive', kind: 'moment', at: 2643, last: 2654, rest: 7, anyway: true, when: (g) => g.rider.s < 2654, len: 5.6, out: 1.2, v: 8,
    build(g, w) { return { g, w }; },
    start(S) { const under = (2683 - S.g.rider.s) / 8; S.w.train.go(1, -14 * Math.max(1.0, under - 4.0)); },
    shots: [{ cam(c, S, t) {
      cut(S, c); const k = smooth(-0.5, 4.5, t), s = c.r.s, b = lerp(50, 7.8, k), h = lerp(34, 2.8, smooth(-0.5, 4.3, t)); c.at(s - b, lerp(2, 0.9, k), h, c.p); c.at(s + 30, 0, 0, c.l); const d = Math.hypot(c.l.x - c.p.x, c.l.z - c.p.z);
      c.l.y = c.p.y + d * Math.tan(lerp(15, 13, k) / 57.3 - Math.atan2(h - 1, b)); c.f = lerp(54, 52, k); wet(S, c);
    } }],
  },
];
