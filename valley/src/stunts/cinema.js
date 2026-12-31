// The scenes of the open-air cinema: evening falls over the road, and the wolf calls against the moon.
import * as THREE from 'three';
import { lerp, smooth } from '../noise.js';
import { MOON } from '../worlds/cinema-wolf.js';

const A = new THREE.Vector3(), B = new THREE.Vector3(), LIT = new THREE.Color(1.5, 1.42, 1.28), GLOW = new THREE.Color(1, 0.93, 0.8);
/** the evening that fell in the scene stays. Without this the sky would grow light again until he is far enough down the road for the world's own evening */
function keep(w, r) { if (w.kept) return; const fall = w.fall; w.kept = true; w.fall = function (k) { if (k < this.night && k > this.night - 0.05 && r.s > 3200 && r.s < 3270) return; w.fall = fall; w.kept = false; fall.call(this, k); }; }
/** the bright cloth hangs a finger in front of its frame. From far away the two flicker through each other, so it comes forward a little */
function hang(w, z) { const c = w.cloth; c.position.z = z; c.updateMatrix(); c.updateWorldMatrix(true, false); }
/** a wolf calls. from: how far into the movement he is already */
function call(b, from) { b.howl(); b.calling = b.call.time = from; b.due = 0; }

export const scenes = [
  {
    // quiet after the chase: the light goes, the stars come, the screen is a small bright window far down the valley
    id: 'cinema-arrive', kind: 'arrive', place: 3207, len: 4.0, out: 1.1, v: 5.5, build(g, w) { return { g, w, cloth: w.cloth.position.z }; },
    update(t, dt, S) { const { w } = S, k = smooth(-0.6, 2.7, t); w.fall(Math.max(S.night, lerp(S.night, 0.92, k))); w.dome.material.uniforms.uStars.value = S.stars * (1 + 3 * smooth(1.2, 2.6, t) * smooth(4.0, 3.2, t)); const on = smooth(4.0, 3.0, t); w.film.u.uCloth.value.lerp(LIT, on); w.shine.color.lerp(GLOW, on); },
    start(S) { hang(S.w, 0.8); S.night = S.w.night; S.stars = S.w.dome.material.uniforms.uStars.value; },
    stop(S) { hang(S.w, S.cloth); S.w.dome.material.uniforms.uStars.value = S.stars; keep(S.w, S.g.rider); }, music: [[0, 'calm']],
    shots: [{ cam(c, S, t) {
      const w = S.w, k = smooth(0, 3.4, t); w.L(0, 0, 0, A); c.hand = 0.2;
      // an upright phone is narrow: the camera stands behind him so that he rides towards the middle between the screen and the moon
      if (c.tall) { c.me(-0.8, 5.6, 0, c.p); const a = Math.atan2(A.x - c.p.x, A.z - c.p.z), d = Math.atan2(MOON.x, MOON.z) - a, h = a + Math.atan2(Math.sin(d), Math.cos(d)) * 0.5; c.p.x -= Math.sin(h) * 13; c.p.z -= Math.cos(h) * 13; c.l.set(c.p.x + Math.sin(h) * 60, c.p.y + 60 * Math.tan((k - 1) / 57.3), c.p.z + Math.cos(h) * 60); c.f = 56; return; }
      // while he rides on, the camera drifts to the right: the trees never cover the moon
      c.me(lerp(1.8, 4.7, smooth(0.5, 3.1, t)), 2.6, -14, c.p); c.l.copy(A); c.l.y = c.p.y + Math.hypot(A.x - c.p.x, A.z - c.p.z) * Math.tan((3 + k) / 57.3); c.f = 37;
    } }],
  },
  {
    // while only the wolf is in the picture he covers more ground: the scene ends where the ride's own look at the wolves would end
    id: 'cinema-wolf', kind: 'moment', at: 3308.8, len: 4.8, out: 1.0, v: (t) => lerp(9.7, 4.6, smooth(1.9, 2.5, t)), build(g, w) { return { g, w }; },
    start(S) { const P = S.w.pack; S.n = 0; if (S.w.night < 0.88) S.w.fall(0.88); P.S.t = 0; P.S.i = 2; call(P.list[0], 0.7); },
    update(t, dt, S) { const P = S.w.pack; P.S.eye = 0; if (!S.n && t > 1.15) { S.n = 1; call(P.list[1], 0.7); } },
    shots: [
      // his head stands in the middle of the disc: the camera lies on the line from the moon through him
      { to: 2.55, cam(c, S) { const o = S.w.pack.list[0], y0 = S.w.root.position.y; A.copy(o.root.position); A.y += y0 + 1.75; c.p.copy(A).addScaledVector(MOON, lerp(-24, -22.5, c.k)); c.l.copy(A); c.l.y -= 0.1; c.f = 13.5; c.hand = 0.2; c.low = null; } },
      { cam(c, S) { const L = S.w.pack.list, y0 = S.w.root.position.y; c.me(c.tall ? 0.7 : 2.2, 1.7, c.tall ? -13 : -11, c.p); A.copy(L[0].root.position); B.copy(L[1].root.position); A.lerp(B, c.tall ? -0.22 : 0.28); A.y += y0 + 1; c.l.copy(A); c.f = c.tall ? 32 : 30; c.hand = 0.3; } },
    ],
  },
];
