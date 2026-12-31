// The wolf calls, and he may answer. He comes to rest beside the lone rock, and the picture turns to the wolf on it. When its voice dies away he has a moment to howl back;
// some of the pack behind him join in, and it calls again. How many answers in a row he manages is counted. Pedalling or steering ends it at once.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../noise.js';

/** VOICE: the second of the movement at which the voice begins; HEARD: how long that of the wolf on the rock can be heard. BEHIND: who joins in from the ridge behind him.
 * REST: the metre where he stands; START: between these it may begin; MOST: after so many answers the whole pack howls, and that is the end */
const VOICE = 1.95, HEARD = 4.1, BEHIND = [1, 0, 2], REST = 3368.5, START = [3350, 3372.5], MOST = 8;
/** he howls: the fourth throat, slower, rounder and shorter than a wolf's */
const mine = (S) => {
  const k = S.shot(S.near, { pan: 0 }), g = k.gain(0, k.out), T = k.t, len = 2.3; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(0.20, T + 0.35); g.gain.setValueAtTime(0.20, T + 1.35); g.gain.linearRampToValueAtTime(0, T + len);
  k.noise('howl3', 0, len + 0.05, k.filter('lowpass', 980, 0.6, g), { rate: 0.74, from: 0.05 }); k.noise('howl3', 0.02, len, k.filter('lowpass', 700, 0.5, k.gain(0.35, S.far)), { rate: 0.735, from: 0.05 }); k.done();
};

export function answering(w, g) {
  const P = w.pack, L = P.list, lone = L[3] ?? L[0], A = (P.answer = { at: 'off', n: 0, t: 0, wait: 0, up: 0, eye: 0, lift: 0, stay: false, sat: false }); g.sound?.learn?.('howlback', mine); w.act = null;
  const say = (b, from) => { if (!b) return; b.howl(); b.calling = b.call.time = from; b.due = 4; }, to = (at) => { A.at = at; A.t = 0; };
  /** over: he may ride on, and what he stood on the ground for is gone */
  const off = (wait, r) => { if (A.stay && r) r.rest = false; A.at = 'off'; A.wait = wait; A.n = 0; A.stay = A.sat = false; w.act = null; };
  const done = (wait, r) => { if (A.n) g.play.end(A.n, A.n >= MOST ? 'The whole pack howls with you' : ''); else g.play.drop(); off(wait, r); };
  w.action = () => { if (A.at !== 'now') return; to('mine'); A.n++; A.one = A.two = false; w.act = null; g.play?.score(A.n); g.sound?.cue?.('howlback', {}); };
  A.reset = () => { if (g.play?.now?.id === 'howl') g.play.drop(); off(0, g.rider); A.up = A.eye = A.lift = 0; };
  /** s: his metre; quiet: he rides here on his way to the cinema and nothing else is going on */
  A.update = (dt, s, r, quiet) => {
    const S = P.S, i = g.input, asks = i.sprint || i.steer || i.pedal > 0.9; A.t += dt; A.up = A.at === 'mine' && A.t < 2.0 ? 1 : 0; A.lift = clamp(A.lift + (A.up ? dt / 0.45 : -dt / 0.6)); if (A.lift > 0) r.tuck = -2.6 * smooth(0, 1, A.lift);
    A.eye = clamp(A.eye + (A.stay ? dt / 2.6 : -dt / 1.9));
    if (A.at === 'off') {
      A.wait -= dt; if (!quiet || asks || s < START[0] || s > START[1] || S.t < 0 || S.t < 3 && s < 3362 || A.wait > 0 || !g.play?.free || !g.play.start({ id: 'howl' })) return;
      S.i = 99; A.stay = true; A.sat = false; say(lone, 0.7); to('listen');
    }
    if (g.play?.now?.id !== 'howl') { off(6, r); return; }                      // a scene or another world came up
    if (!quiet || asks || A.sat && !r.rest) { done(A.n ? 9 : 1e9, r); return; }
    // he brakes softly and puts a foot on the ground
    if (!r.rest) { const rem = Math.max(0, REST - s), vm = Math.sqrt(4.4 * rem); r.v = clamp(r.v, Math.min(vm, 0.6), Math.max(vm, r.v - 2.8 * dt)); if (r.v < 0.12 || rem < 0.03) { r.v = 0; r.rest = true; } } A.sat = r.rest;
    if (A.at === 'listen' || A.at === 'mine') g.play.hint(0, A.n ? 'Listen. Then howl again' : 'Listen to the wolf first'); if (A.at === 'listen') { if (lone.calling < 0 || lone.calling > VOICE + HEARD) { to('now'); A.last = A.n ? Math.max(1.5, 3.0 - 0.2 * A.n) : 4.5; w.act = 'Howl back'; } }
    else if (A.at === 'now') { g.play.hint(1 - A.t / A.last, 'Now! Howl back'); if (A.t > A.last) done(A.n ? 9 : 1e9, r); }
    else if (A.at === 'last') { if (A.t > 5.6) done(1e9, r); }
    else {
      if (!A.one && A.t > 1.0) { A.one = true; say(L[BEHIND[(A.n - 1) % 3]], 0.9); } if (!A.two && A.t > 1.7 && A.n > 3) { A.two = true; say(L[BEHIND[A.n % 3]], 0.9); }
      if (A.t > 2.1) { say(lone, 0.9); if (A.n < MOST) to('listen'); else { for (const b of BEHIND) if (!(L[b]?.calling < 1.95 && L[b]?.calling >= 0)) say(L[b], 0.4 + 0.4 * b); to('last'); } }
    }
  };
  /** the picture while he stands there. Wide: the ride's own, a little lower and closer, with the wolf against the sky on the left and the moon on the right. On an upright phone from behind his left shoulder, so that he and the wolf fit in side by side */
  const C = new THREE.Vector3(), T = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  A.lens = (c) => {
    if (A.eye <= 0) return; const k = A.eye * A.eye * (3 - 2 * A.eye), tall = c.aspect < 1, p = g.rider.root.position;
    if (!tall) { T.set(0, 0, -1).applyQuaternion(c.quaternion); const h = Math.atan2(T.x, T.z) - 0.02; C.copy(c.position); C.y = p.y + 1.3; T.set(C.x + Math.sin(h) * 20, C.y + 1.1, C.z + Math.cos(h) * 20); m.lookAt(C, T, Y); q.setFromRotationMatrix(m); c.position.lerp(C, k); c.quaternion.slerp(q, k); c.fov = lerp(c.fov, 46, k); c.updateProjectionMatrix(); return; }
    const o = lone.root.position, l = Math.hypot(o.x - p.x, o.z - p.z) || 1, ux = (o.x - p.x) / l, uz = (o.z - p.z) / l, back = 4.9, d = 1.35;
    C.set(p.x - ux * back + uz * d, p.y + 1.3, p.z - uz * back - ux * d); const a = Math.atan2(o.x - C.x, o.z - C.z), b = Math.atan2(p.x - C.x, p.z - C.z), h = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * 0.5;
    T.set(C.x + Math.sin(h) * 20, C.y + 20 * Math.tan(1.6 / 57.3), C.z + Math.cos(h) * 20); m.lookAt(C, T, Y); q.setFromRotationMatrix(m); c.position.lerp(C, k); c.quaternion.slerp(q, k); c.fov = lerp(c.fov, 47, k); c.updateProjectionMatrix();
  };
  return A;
}
