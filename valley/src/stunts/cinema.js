// The scenes of the open-air cinema: evening falls over the road, and the wolf calls against the moon. Each of them is one single shot.
import * as THREE from 'three';
import { lerp, smooth } from '../noise.js';
import { MOON, CALL } from '../worlds/cinema-wolf.js';

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
/** the evening that fell in the scene stays. Without this the sky would grow light again until he is far enough down the road for the world's own evening */
function keep(w, r) { if (w.kept) return; const fall = w.fall; w.kept = true; w.fall = function (k) { if (k < this.night && k > this.night - 0.05 && r.s > 3200 && r.s < 3270) return; w.fall = fall; w.kept = false; fall.call(this, k); }; }
/** a wolf calls. from: how far into the movement he is already */
function call(b, from) { b.howl(); b.calling = b.call.time = from; b.due = 0; }
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export const scenes = [
  {
    // the camera climbs from his shoulder until the whole meadow lies below: the light goes, the stars come, and far down the valley the screen is a small bright window
    id: 'cinema-arrive', kind: 'moment', at: 3214, len: 6.4, in: 0.9, out: 1.8, v: 4.9, build(g, w) { return { g, w }; },
    update(t, dt, S) { const { w } = S; w.fall(Math.max(S.night, lerp(S.night, 0.92, smooth(0.2, 4.4, t)))); w.dome.material.uniforms.uStars.value = S.stars * (1 + 2.2 * smooth(2.2, 4.2, t) * smooth(6.4, 5.2, t)); },
    start(S) { S.night = S.w.night; S.stars = S.w.dome.material.uniforms.uStars.value; },
    stop(S) { S.w.dome.material.uniforms.uStars.value = S.stars; keep(S.w, S.g.rider); }, music: [[0, 'calm']],
    shots: [{ cam(c, S, t) {
      const w = S.w, k = smooth(0, 5.4, t); w.L(0, 0, 0, A); c.hand = 0.2;
      c.me(lerp(0.9, -2.0, k), lerp(1.7, 6.2, k * k), lerp(-5.5, -17, k), c.p);
      // between the screen and the moon, so that both are in the picture
      const a = Math.atan2(A.x - c.p.x, A.z - c.p.z), h = turn(a, Math.atan2(MOON.x, MOON.z), c.tall ? 0.5 : 0.42); c.l.set(c.p.x + Math.sin(h) * 60, c.p.y + 60 * Math.tan(lerp(-2, -4.6, k) / 57.3), c.p.z + Math.cos(h) * 60); c.f = c.tall ? 56 : lerp(48, 42, k);
    } }],
  },
  {
    // from the edge of the road: his head stands in the middle of the disc. Then the picture opens, and he comes riding into it from behind us
    id: 'cinema-wolf', kind: 'moment', at: CALL, len: 7.0, out: 1.4, v: 4.4, side: (t, s0) => lerp(s0, 0.2, smooth(0, 1.5, t)), build(g, w) { return { g, w }; },
    start(S) { const P = S.w.pack; S.n = 0; if (S.w.night < 0.88) S.w.fall(0.88); P.S.t = 0; P.S.i = 2; call(P.list[0], 0.7); },
    update(t, dt, S) { const P = S.w.pack; P.S.eye = 0; if (!S.n && t > 2.3) { S.n = 1; call(P.list[1], 0.7); } }, music: [[0, 'awe']],
    shots: [{ cam(c, S, t) {
      const L = S.w.pack.list, y0 = S.w.root.position.y, k = smooth(1.9, 4.6, t), g = smooth(2.6, 7.0, t); A.copy(L[0].root.position); A.y += y0 + 1.75; c.low = null; c.hand = 0.2;
      // on the line from the moon through his head; later it follows him a little way
      c.p.copy(A).addScaledVector(MOON, lerp(-24, -22.8, smooth(0, 2.4, t))); c.me(1.9, 1.75, -6.5, B); C.copy(B).sub(c.p); c.p.addScaledVector(C, g * 0.55);
      const a = Math.atan2(A.x - c.p.x, A.z - c.p.z), up = Math.atan2(A.y - 0.1 - c.p.y, Math.hypot(A.x - c.p.x, A.z - c.p.z)); c.me(0, 1.2, 4, B); const b = Math.atan2(B.x - c.p.x, B.z - c.p.z), h = turn(a, b, k * (c.tall ? 0.52 : 0.40)), e = lerp(up, 0.055, k); c.l.set(c.p.x + Math.sin(h) * 20, c.p.y + 20 * Math.tan(e), c.p.z + Math.cos(h) * 20); c.f = lerp(13.5, c.tall ? 46 : 35, k);
    } }],
  },
];
