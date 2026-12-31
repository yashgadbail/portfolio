// Film scenes inside the ride. The controls lock, a stunt plays live in the very same world, then he has the bars back.
//   escape:  at the end of a stretch. The hole into the next world opens in the middle of it, at the second `turn`, and the scene goes on through it
//   moment:  somewhere inside a world, one thing that people ride past, or the world itself seen from far away
// Between two scenes he always has some time for himself.
// The scenes themselves are in stunts/, one file for each world. How to write and test one: tools/STAGE.md
import * as THREE from 'three';
import './director.css';
import { clamp, lerp, smooth } from './noise.js';
import { height } from './land.js';
import { nearest } from './ways.js';
import { WAY, PRE, LAST } from './crossing.js';
import { extras } from './worlds/index.js';
import { part } from './again.js';

/** seconds he has for himself before the next moment, and before the hole is closed how long a scene may go on after it opened */
const BREATH = 14, THROUGH = LAST - 0.35;
const FILES = import.meta.glob('./stunts/*.js'), owner = (f) => /([a-z]+)[^/]*\.js$/.exec(f)[1];
const el = (t, c, h = '') => { const e = document.createElement(t); e.className = c; e.innerHTML = h; return e; };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = { s: 0, side: 0 }, _v = { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
/** what a scene may do with him. v, side and s are filled in by the director; everything else is 0 when nothing happens */
export const calmly = () => ({ s: 0, v: 0, side: 0, up: 0, pitch: 0, roll: 0, yaw: 0, duck: 0, back: 0, stand: 0, crouch: 0, lean: 0, brace: 0, tilt: 0, sprint: 0, pedal: 1 });

/** the camera of a scene, and the ruler with which it finds its place */
class Lens {
  constructor(g) { this.g = g; this.p = new THREE.Vector3(); this.l = new THREE.Vector3(); this.t = 0; this.k = 0; this.reset(); }
  reset() { this.f = 40; this.roll = 0; this.hand = 0.35; this.shake = 0; this.blur = 0; this.low = 0.10; this.tall = this.g.camera.aspect < 1; this.r = this.g.rider; }
  /** height of the ground at any place of the world he is in */
  floor(x, z) { const r = this.g.rider, W = r.way; if (W.name === 'valley') return height(x, z); nearest(W, x, z, this.hint ?? r.s, _w); return r.y0 + W.ground(x, z, _w.s, _w.side) - W.base(_w.s); }
  /** a place given by the metre of the road, metres to the right of its middle, metres above the ground there */
  at(s, side = 0, up = 1, out = new THREE.Vector3()) { const r = this.g.rider, W = r.way; W.at(s, side, _v); out.set(_v.x, 0, _v.z); out.y = (W.name === 'valley' ? W.ground(_v.x, _v.z, s, side) : r.y0 + W.ground(_v.x, _v.z, s, side) - W.base(s)) + up; return out; }
  /** a place seen from him: metres to his right, above the ground under him, ahead */
  me(right = 0, up = 1, ahead = 0, out = new THREE.Vector3()) { const r = this.g.rider, h = r.heading, P = r.root.position, y = r.gy; return out.set(P.x + Math.cos(h) * right - Math.sin(h) * ahead, y + up, P.z - Math.sin(h) * right - Math.cos(h) * ahead); }
  /** where a thing is now */
  of(o, x = 0, y = 0, z = 0, out = new THREE.Vector3()) { o.updateWorldMatrix(true, false); return out.set(x, y, z).applyMatrix4(o.matrixWorld); }
  /** from a to b, softly at both ends */
  ease(a, b, k = this.k) { return lerp(a, b, k * k * (3 - 2 * k)); }
}

export class Director {
  constructor(g) {
    this.g = g; this.on = !g.story.calm && !(g.lean > 2); this.L = []; this.done = new Set(); this.now = null; this.black = 0; this.rest = 0; this.c = new Lens(g); this.input = { pedal: 1, brake: 0, steer: 0, sprint: 0 }; this.act = calmly(); this.home = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 50 };
    const ui = g.story.ui; this.skipper = el('button', 'skip', 'Skip'); this.skipper.type = 'button'; this.skipper.onclick = () => this.skip(); ui.append(el('div', 'bar top'), el('div', 'bar'), this.skipper);
    addEventListener('keydown', (e) => { if ((this.now || this.lent) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && /^(Space|Escape|Enter)$/.test(e.code) && !g.story.sheet) { e.preventDefault(); e.stopImmediatePropagation(); this.skip(); } }, true);
    g.cross.gate = () => !this.holds();
  }
  // ---------- getting ready
  /** everything the scenes of a world need, while nobody can see it. Called when that world is there */
  async prepare(world) { if (!this.on) return; for (const f in FILES) if (owner(f) === world) try { const m = await part(FILES[f]); for (const q of m.scenes ?? []) await this.add(world, q, m); } catch (e) { console.error('scenes of', world, e); (this.g.failed ??= {})['scenes ' + world] = String(e.stack ?? e); } }
  async add(world, q, m = {}) {
    const g = this.g, old = this.L.find((o) => o.id === q.id); if (old) { old.S?.root?.removeFromParent(); this.L = this.L.filter((o) => o !== old); } const V = typeof q.v === 'function' ? q.v : () => q.v ?? 9, n = Math.ceil(q.len * 120), D = new Float32Array(n + 2); for (let i = 0; i <= n; i++) D[i + 1] = D[i] + V((i + 0.5) / 120) / 120;
    const e = { ...q, world, m, V, way: (t) => { const u = clamp(t, 0, q.len) * 120, i = Math.floor(u); return lerp(D[i], D[i + 1], u - i); } }; e.far = e.way(q.len);
    if (q.kind === 'escape') { e.leg = WAY.findIndex(([w], i) => w === world && WAY[(i + 1) % WAY.length][0] === q.to); e.edge = WAY[e.leg][2]; e.s1 = e.edge - PRE * V(q.len) + 0.05; if (q.turn !== undefined && q.len - q.turn > THROUGH) throw new Error(`${q.id}: ends ${(q.len - q.turn).toFixed(1)} s after the hole opened, at most ${THROUGH.toFixed(1)} are possible`); e.s0 = e.s1 - e.far; }
    const w = world === 'valley' ? null : g.cross.worlds[world], scene = world === 'valley' ? g.scene : w.scene; const t0 = performance.now(); e.S = (await q.build?.(g, w, this.c)) ?? {}; const t1 = performance.now();
    if (e.S.root) { (w ? w.root : scene).add(e.S.root); e.S.root.visible = false; await extras(g, scene, e.S.root, g.cross.here !== world); await e.S.prime?.(); } for (const k in m.sounds ?? {}) g.sound.learn?.(k, m.sounds[k]); let parts = 0; e.S.root?.traverse((o) => { if (o.material) parts++; }); (window.__log ??= []).push([`  scene ${world} ${q.id}: built ${Math.round(t1 - t0)} ms, learned ${Math.round(performance.now() - t1)} ms, ${parts} things`, Math.round(performance.now())]); this.L.push(e); return e;
  }
  forget(world) { this.L = this.L.filter((q) => q.world !== world); }
  // ---------- when
  /** there is still something to come before the next world may break through */
  holds() { if (this.now) return true; const x = this.g.cross, r = this.g.rider; return this.on && !x.asked && this.L.some((q) => q.kind === 'escape' && q.leg === x.leg && !this.done.has(q.id) && x.views[q.to] && r.dir > 0 && r.s > q.s0 - 1 && r.s < q.edge + 40); }
  pick() {
    const g = this.g, x = g.cross, r = g.rider, Q = g.quest; if (!this.on || g.story.mode !== 'ride' || g.story.sheet || g.story.t < 6 || x.now || x.cut || x.asked || x.hold || this.black > 0) return null; const on = !r.free || Math.cos(r.heading - r.p.heading) > 0.2;
    for (const q of this.L) { if (q.world !== x.here || this.done.has(q.id) || !on || r.dir < 0) continue;
      if (q.kind === 'escape' && q.leg === x.leg && r.s >= q.s0 && r.s < q.edge + 130 && x.views[q.to] && !Q?.roll) return q;
      if (q.kind === 'moment' && this.rest > (q.rest ?? BREATH) && !g.play?.now && r.s >= q.at && r.s < q.at + 25 && !r.free && r.idle > 0.6 && !Q?.roll && (q.anyway || !Q?.can || r.s > q.at + 12) && (q.when?.(g) ?? true)) return q; }
    return null;
  }
  /** who comes along very fast is slowed down a little before a scene begins, so that the first picture does not stop him dead */
  ease() {
    const x = this.g.cross, r = this.g.rider; if (r.v <= 17 || !this.on || r.free || r.dir < 0 || x.now || x.cut) return; for (const q of this.L) { if (q.world !== x.here || this.done.has(q.id)) continue; const far = q.kind === 'escape', d = (far ? q.s0 : q.at) - r.s; if (d > 0 && d < 55 && (far ? q.leg === x.leg && x.views[q.to] : this.rest + d / r.v > (q.rest ?? BREATH) && (q.when?.(this.g) ?? true))) r.v = Math.min(r.v, Math.max(17, q.V(0) + d * 0.42)); }
  }
  // ---------- playing
  start(q) {
    const g = this.g, r = g.rider, side0 = clamp(r.side, -1.3, 1.3); this.done.add(q.id); this.now = { q, S: q.S, t: 0, shot: -1, shotAt: 0, cue: 0, side0, s0: q.kind === 'escape' ? q.s0 : r.s, skip: 0 }; g.play?.drop(); r.uturn = null; r.rest = false; r.stop = undefined; r.free = false; r.dir = 1; r.fix = 0;
    if (Math.abs(this.now.s0 - r.s) > 0.5) r.place(this.now.s0, side0, 1); r.act = Object.assign(this.act, calmly()); this.drive(); if (q.S.root) q.S.root.visible = true; q.start?.(q.S, this.c, this.now); g.story.ui.classList.add('film'); g.story.say?.('A film scene. Press Escape to skip it.'); g.sound.film?.(q);
  }
  /** before anything moves: how long this picture lasts in film time, and where he has to be at its end */
  before(dt) {
    if (!this.now) { this.sow(); this.rest = this.g.cross.now || this.g.story.mode !== 'ride' ? 0 : this.rest + dt; const q = this.pick(); if (!q) { this.ease(); return dt; } this.start(q); } const n = this.now; if (n.turned && !this.g.cross.now) { this.stop(false); return dt; } if (n.skip > 0) { n.skip += dt / 0.16; if (n.skip >= 2) { this.stop(true); return dt; } }
    if (n.t >= n.q.len) { this.stop(false); return dt; } dt *= clamp(n.q.slow?.(n.t) ?? 1, 0.05, 1.5); n.t = Math.min(n.t + dt, n.q.len + 1e-6); this.drive(); if (n.q.turn !== undefined && !n.turned && !n.skip && n.t >= n.q.turn) this.open(n); return dt;
  }
  drive() { const n = this.now, q = n.q, a = this.act, t = n.t; a.s = n.s0 + q.way(t); a.v = q.V(t); a.side = q.side?.(t, n.side0) ?? n.side0; q.act?.(t, a, q.S); this.input.pedal = a.pedal; this.input.sprint = a.sprint; }
  /** the hole opens in the middle of the scene. `hole`: [metre, metres to the right, metres above the ground] in the world he is in, or a function that gives it. He reaches it about 1.3 seconds later, and is through after 2.5 */
  open(n) { const g = this.g, x = g.cross, q = n.q, leg = (q.leg + 1) % WAY.length, h = typeof q.hole === 'function' ? q.hole(n.S, this.c) : q.hole; if (!x.views[q.to]) return; n.turned = true; x.start(q.to, undefined, { dir: 1, leg, side: q.land ?? 0.4, s: x.lo(leg) + 3, hole: h ? this.c.at(h[0], h[1] ?? 0, h[2] ?? 0) : null }); }
  /** plants need a moment to grow where a camera will stand */
  sow() { const x = this.g.cross, r = this.g.rider; if (x.here !== 'valley' || x.now || this.g.t % 0.25 > 0.05) return; for (const q of this.L) if (q.world === 'valley' && q.grow && !this.done.has(q.id) && r.s > (q.s0 ?? q.at ?? 1e9) - 220 && r.s < (q.s0 ?? q.at) + 30) this.g.flora.ahead(q.grow); }
  /** after the world has moved: what happens in the scene */
  play(dt) {
    this.black = Math.max(0, this.black - dt / 0.4); const n = this.now, x = this.g.cross; if (n) { n.q.update?.(n.t, dt, n.S, this.c); const C = n.q.cues ?? []; while (n.cue < C.length && n.t >= C[n.cue][0]) { const [, name, o] = C[n.cue++]; this.g.sound.cue?.(name, typeof o === 'function' ? o(n.S, this.c) : o ?? {}); } this.g.sound.score?.film?.(n.q, n.t); }
    x.dip = Math.max(x.dip, smooth(0, 1, this.black), n ? smooth(0, 1, n.skip - 1) : 0);
  }
  /** the picture. follow: the camera of the ride, for scenes that grow out of it or lead back to it */
  film(dt, follow) {
    const n = this.now, g = this.g, cam = g.camera, c = this.c, q = n.q, t = n.t, H = this.home; let i = 0; while (i < q.shots.length - 1 && t >= q.shots[i].to) i++; const cut = i !== n.shot; if (cut) { n.shot = i; n.shotAt = i ? q.shots[i - 1].to : 0; }
    const k0 = q.in ? 1 - smooth(0, q.in, t) : 0, k1 = q.out ? smooth(q.len - q.out, q.len, t) : 0, back = Math.max(k0, k1); if (back > 0) { if (k1 > 0 && !n.led) { n.led = true; g.snap = true; } follow(dt); H.p.copy(cam.position); H.q.copy(cam.quaternion); H.f = cam.fov; }
    c.reset(); c.cut = cut; c.t = t - n.shotAt; c.k = clamp(c.t / Math.max(1e-3, (q.shots[i].to ?? q.len) - n.shotAt)); q.shots[i].cam(c, n.S, t);
    if (c.low !== null) { const x = g.cross, through = x.now && x.r * 0.7 > c.p.distanceTo(x.c); c.p.y = Math.max(c.p.y, (through ? x.floor(c.p.x, c.p.z) : c.floor(c.p.x, c.p.z)) + c.low); } const N = g.t, h = c.hand * 0.0028, sh = c.shake + (g.shake ?? 0); _a.copy(c.l).sub(c.p); const far = _a.length(); _b.set(-_a.z, 0, _a.x).normalize(); c.l.addScaledVector(_b, far * h * (Math.sin(N * 1.7) + 0.6 * Math.sin(N * 3.1 + 1) + 0.25 * Math.sin(N * 7.3))); c.l.y += far * h * (Math.sin(N * 1.3 + 2) + 0.5 * Math.sin(N * 3.7) + 0.25 * Math.sin(N * 8.9));
    cam.position.copy(c.p); if (sh > 1e-4) { cam.position.x += Math.sin(N * 71) * sh; cam.position.y += Math.sin(N * 83 + 1) * sh; } cam.up.set(0, 1, 0); cam.lookAt(c.l); if (c.roll) cam.quaternion.multiply(_q.setFromAxisAngle(_a.set(0, 0, 1), c.roll));
    // f is meant for a wide screen; a narrow one opens the lens, so that what counts is still in the picture
    const A = cam.aspect, open = clamp(1.6 / A, 1, 1.9) ** 0.8; let f = Math.atan(Math.tan(c.f * Math.PI / 360) * open) * 360 / Math.PI; if (back > 0) { cam.position.lerp(H.p, back); cam.quaternion.slerp(H.q, back); f = lerp(f, H.f, back); } cam.fov = Math.min(f, 100); cam.updateProjectionMatrix(); this.wasCut = cut;
  }
  // ---------- the end
  skip() { const n = this.now; if (n && !n.skip) n.skip = 1; else if (!n) this.lent?.(); }
  /** the frame of a film scene for a picture that is not one of them: the ending. skip: what the button does; null takes the frame away */
  lend(skip) { const c = this.g.story.ui.classList; if (!skip === !this.lent) { this.lent = skip; return; } this.lent = skip; if (skip) { c.remove('after'); c.add('film', 'star'); } else { c.replace('film', 'after'); c.remove('star'); setTimeout(() => c.remove('after'), 650); } }
  stop(cut) {
    const n = this.now, g = this.g, r = g.rider; if (!n) return; const q = n.q; this.now = null; r.act = null; q.stop?.(q.S, this.c, cut); if (q.S.root) q.S.root.visible = false; g.shake = 0; const end = n.s0 + q.far, through = n.turned; this.rest = 0; if (cut) this.black = 1; if (!through) { if (cut) r.place(end, q.side?.(q.len, n.side0) ?? n.side0, 1); r.s = end; } r.v = q.V(q.len); if (cut || !q.out) g.snap = true; g.story.ui.classList.replace('film', 'after'); setTimeout(() => g.story.ui.classList.remove('after'), 650); g.sound.film?.(null, cut);
  }
}
