// The way through the worlds. Where one ends the picture jams, a hole opens in the road ahead, he rides into it, and it runs out to the horizon. He never stops moving, only what he rides changes.
import * as THREE from 'three';
import { U, SUN } from './look.js';
import { at, STEPS } from './land.js';
import { worldWay } from './ways.js';
import { clamp, lerp, smooth } from './noise.js';

export const LAST = 6.0;                                                // seconds from the first spark to the horizon
export const TRIP = STEPS * 2;                                          // the whole journey is twice round the road
export const WAY = [['valley', 0], ['ocean', 335], ['valley', 815], ['desert', 1290], ['jungle', 1770], ['scrap', 2260], ['city', 2720], ['cinema', 3200], ['valley', 3540]];
const RUNUP = 26, MIX = ['night', 'exposure', 'ink', 'shafts', 'sat', 'contrast', 'grain'];
export const style = { film: 0, sand: 1, fibre: 2, block: 3, liquid: 4, petal: 5 };
/** what a world needs to say about itself: ride, suit (0 hiker, 1 astronaut), cloth (colour of his jacket), style of its opening, look (lens) */
export const VALLEY = { ride: 'cycle', suit: 0, cloth: [-1, 0, 0], style: style.film, edge: [5.4, 2.2, 0.35], look: { night: 0, exposure: 0.80, ink: 1, shafts: 1, sat: 1, contrast: 1, grain: 1, tint: [1, 1, 1] } };
export const OCEAN = { ride: 'hover', suit: 1, cloth: [-1, 0, 0], style: style.film, edge: [0.9, 2.6, 5.6], look: { night: 1, exposure: 1.0, ink: 0.7, shafts: 0, sat: 1, contrast: 1, grain: 1, tint: [1, 1, 1] } };
export class Crossing {
  constructor(g) { this.g = g; this.here = 'valley'; this.leg = 0; this.now = null; this.c = new THREE.Vector3(); this.r = 0; this.wet = 0; this.jam = 0; this.since = 9; this.info = { valley: VALLEY }; this.worlds = {}; this.views = { valley: { scene: g.scene, begin: () => { U.uWorld.value = 0; U.uRim.value.setRGB(0.62, 0.44, 0.25); U.uRimDir.value.copy(SUN); this.enter(g.scene); } } }; this.L = { tint: new THREE.Vector3(1, 1, 1) }; this.style = 0; this.edge = new THREE.Vector3(...VALLEY.edge); this.ways = { valley: g.way }; g.rider.way = g.way; this.T = new THREE.Matrix4(); this.keep = { p: new THREE.Vector3(), c: new THREE.Vector3(), q: new THREE.Quaternion() }; this.other = false; }
  /** w: { scene, root, begin(), update(), info } */
  add(name, w, info) { this.worlds[name] = w; this.ways[name] = worldWay(name, w); this.info[name] = info; this.views[name] = { scene: w.scene, begin: () => { w.air(this.g.rider); this.enter(w.scene); } }; }
  enter(scene) { const r = this.g.rider; if (r.root.parent !== scene) scene.add(r.root); }
  flat(n) { return n === 'valley' ? 0 : 1; }
  /** opens the hole. `on` says where he comes out: { s, dir, side, leg }; without it he comes out where he went in */
  start(to, lead, on = {}) {
    const r = this.g.rider, I = this.info[to], go = lead ?? Math.max(5, r.v * 1.35), c = new THREE.Vector3(), way = this.ways[to]; if (r.free) c.set(r.root.position.x - Math.sin(r.heading) * go, 0, r.root.position.z - Math.cos(r.heading) * go), c.y = r.way.ground(c.x, c.z, r.s, r.side);
    const b = { way, s: on.s ?? r.s, dir: on.dir ?? r.dir, side: on.side ?? clamp(r.side, -1.3, 1.3), leg: on.leg, x: 0, z: 0, gy: 0, y0: 0, heading: 0 }; this.now = { to, t: 0, s: r.s + r.dir * go, from: this.here, free: r.free ? c : null, b }; this.lay(b); this.worlds[to]?.begin(); this.style = I.style; this.edge.set(...I.edge);
    r.change(I.ride); const A = this.info[this.here]; U.uClothA.value.set(...A.cloth); U.uClothB.value.set(...I.cloth); U.uDress.value = 0; this.now.dress = A.suit === 0 && I.suit === 0; if (I.suit === 0 && A.suit) U.uClothA.value.set(...I.cloth); this.g.sound?.crossing?.(to);
  }
  /** where he is in the world he is riding into */
  lay(b) { const W = b.way; W.at(b.s, b.side, _p); b.x = _p.x; b.z = _p.z; b.heading = _p.heading + (b.dir < 0 ? Math.PI : 0); b.y0 = W.base(b.s); b.gy = W.ground(b.x, b.z, b.s, b.side); }
  /** he moves on in both worlds at once, in each along its own way */
  move(dt) {
    const n = this.now, r = this.g.rider; if (!n) return; const b = n.b; let v = r.v; if (b.aim !== undefined) v = clamp((b.aim - b.s) / Math.max(LAST - n.t, 0.05), v * 0.75, v * 1.25); b.s += b.dir * v * dt; b.side += b.dir * (r.free ? 0 : r.steerA * Math.min(1.6, r.v * 0.3)) * dt; b.side = clamp(b.side, -1.6, 1.6); this.lay(b);
    const h = b.heading - r.heading, c = Math.cos(h), s = Math.sin(h), P = r.root.position; this.turnY = h; this.T.set(c, 0, s, b.x - c * P.x - s * P.z, 0, 1, 0, b.gy - r.gy, -s, 0, c, b.z + s * P.x - c * P.z, 0, 0, 0, 1);
  }
  /** does something with him, and the camera, standing in the world he is riding into */
  as(name, f) { const n = this.now; if (!n || n.to !== name || n.from === name) return f(); this.over(); try { return f(); } finally { this.back(); } }
  over() {
    if (!this.now || this.other) return; this.other = true; const r = this.g.rider, k = this.keep, b = this.now.b, cam = this.g.camera, R = r.root; k.p.copy(R.position); k.ry = R.rotation.y; for (const q of KEYS) k[q] = r[q]; k.c.copy(cam.position); k.q.copy(cam.quaternion);
    r.way = b.way; r.s = b.s; r.side = b.side; r.dir = b.dir; r.heading = b.heading; r.y0 = b.y0; r.gy = b.gy; r.up = b.gy - b.y0; r.free = false; r.off = 0; R.position.set(b.x, k.p.y - k.gy + b.gy, b.z); R.rotation.y = b.heading; cam.position.applyMatrix4(this.T); cam.quaternion.premultiply(_q.setFromAxisAngle(_y, this.turnY)); this.fresh(cam); U.uRider.value.copy(R.position);
  }
  back() { if (!this.other) return; this.other = false; const r = this.g.rider, k = this.keep, cam = this.g.camera, R = r.root; for (const q of KEYS) r[q] = k[q]; R.position.copy(k.p); R.rotation.y = k.ry; cam.position.copy(k.c); cam.quaternion.copy(k.q); this.fresh(cam); U.uRider.value.copy(R.position); }
  fresh(cam) { cam.matrixWorld.compose(cam.position, cam.quaternion, cam.scale); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); }
  /** stands us in a world at once, for the opening and for tests */
  put(world, t) { const I = this.info[world], r = this.g.rider; this.here = world; this.now = null; this.wet = this.flat(world); r.way = this.ways[world]; r.free = false; r.uturn = null; r.fix = 0; r.morph = I.suit; r.mount(r.rides[I.ride] ? I.ride : 'cycle'); U.uClothA.value.set(...I.cloth); U.uClothB.value.set(...I.cloth); U.uDress.value = 0; r.rise = this.worlds[world]?.rise ?? null; r.wide = this.worlds[world]?.wide ?? 2.9; this.worlds[world]?.begin(); if (t !== undefined) { this.start(world === 'ocean' ? 'valley' : 'ocean'); this.now.t = t; } }
  get next() { return this.now?.to; }
  shows(w) { return this.here === w || this.now?.to === w; }
  /** the metre at which the stretch he is on ends */
  ends() { const i = this.leg, n = WAY[(i + 1) % WAY.length]; return WAY[i][0] === this.here && this.g.rider.dir > 0 ? n[1] || TRIP : 1e9; }
  /** which stretch of the way he is on */
  legAt(s) { let i = 0; while (i < WAY.length - 1 && s >= WAY[i + 1][1]) i++; return i; }
  /** to any stop on the map: through a hole in the road into another world, or with a jump of the film within this one */
  travel(stop) {
    const r = this.g.rider, name = stop.world; if (this.now || this.cut) { this.asked = stop; return true; } if (!this.views[name]) return false; this.asked = null; const leg = this.legAt(stop.s); r.stop = undefined; r.rest = false; r.uturn = null;
    if (name === this.here) { this.cut = { t: 0, s: stop.s, leg }; this.g.sound?.cue?.('cut', {}); } else { r.v = Math.max(r.v, 3); const way = LAST * Math.max(5, r.v), from = stop.s - way;                                            // he rides on while the hole opens, so he starts that much earlier and comes out at the stop itself, not past it
      this.start(name, Math.max(4, r.v * 1.1), { s: name === 'valley' ? from : Math.max(from, Math.min(stop.s, WAY[leg][1])), dir: 1, side: 0.5, leg }); this.now.b.aim = stop.s; } return true;
  }
  update(dt) {
    const g = this.g, r = g.rider, L = WAY.length; if (r.s >= TRIP) { r.s -= TRIP; this.leg = 0; } else if (r.s < 0) { r.s += TRIP; this.leg = L - 1; } this.since += dt; let jam = 0; this.waits = false; const c = this.cut;
    if (c) { c.t += dt; jam = c.t < 0.32 ? smooth(0, 0.30, c.t) : 1 - smooth(0.36, 0.95, c.t); if (c.t >= 0.32 && !c.done) { c.done = true; this.worlds[this.here]?.begin?.(); r.place(c.s); this.leg = c.leg; r.v = Math.max(r.v, 4); g.snap = true; } if (c.t > 0.95) this.cut = null; }
    else if (!this.now && !this.hold) {
      while (this.leg < L - 1 && WAY[this.leg][0] !== this.here) this.leg++;                                              // after a jump in a test
      const i = this.leg, n = WAY[(i + 1) % L], p = WAY[(i + L - 1) % L], lo = WAY[i][1], edge = n[1] || TRIP, way = r.free ? Math.sign(Math.cos(r.heading - r.p.heading)) : r.dir;
      const door = (to, d, at) => { if (this.gate?.(this.here) === false) return; const past = d * (r.s - at); jam = way === d ? smooth(-RUNUP, 0, past) ** 1.6 : 0; if (past >= 0 && past < 260) { if (this.views[to]) this.start(to, undefined, { dir: d, leg: (i + d + L) % L }); else { this.waits = true; jam = 0.5; } } };
      if (n[0] === this.here) { if (r.s >= edge) this.leg = (i + 1) % L; } else if (r.s > lo - 1) door(n[0], 1, edge);
      if (!this.now && r.s < lo - 2 && i > 0) { if (p[0] === this.here) this.leg = i - 1; else door(p[0], -1, lo); } else if (!this.now && i > 0 && p[0] !== this.here && way < 0) jam = Math.max(jam, smooth(lo + RUNUP, lo, r.s) ** 1.6);
      if (this.asked) this.travel(this.asked);
    }
    r.limit = this.waits ? 0.45 : 1;
    if (this.now) {
      const n = this.now; n.t += dt; const t = n.t, A = this.info[n.from], B = this.info[n.to]; if (n.free) this.c.copy(n.free); else { r.way.at(n.s, r.side * 0.8, this.c); this.c.y = r.way.ground(this.c.x, this.c.z, n.s, r.side * 0.8); } this.c.lerp(r.root.position, smooth(1.0, 2.4, t)); this.c.y += 0.25;
      this.r = 0.30 * (Math.exp(1.78 * t) - 1); const m = smooth(1.0, 2.7, t); r.morph = A.suit === B.suit ? B.suit : B.suit ? m : 1 - m; if (n.dress) U.uDress.value = m; const fa = this.flat(n.from), fb = this.flat(n.to), w = smooth(0.9, 2.0, t); this.wet = lerp(fa, fb, w); jam = 1 - smooth(0, 0.9, t); r.shift(m);
      const rb = this.worlds[n.to]?.rise; r.wide = lerp(this.worlds[n.from]?.wide ?? 2.9, this.worlds[n.to]?.wide ?? 2.9, w);
      if (t >= LAST) { const b = n.b; this.worlds[n.from]?.leave?.(); this.here = n.to; g.carry?.(this.T, this.turnY); r.way = b.way; r.place(b.s, b.side, b.dir); this.leg = b.leg ?? this.leg; this.now = null; r.morph = B.suit; r.mount(r.next?.name ?? r.ride.name); U.uDress.value = 0; U.uClothA.value.copy(U.uClothB.value); this.wet = fb; r.rise = rb ?? null; this.since = 0; g.camera.updateMatrixWorld(); this.arrived?.(n.to); }
    }
    if (!this.hold) this.jam = lerp(this.jam, jam, 1 - Math.exp(-12 * dt)); r.wet = this.wet;
  }
  /** sets the lens for the world we are in, half way through a crossing for the one we are going to */
  grade(post) {
    const o = post.out.uniforms, n = this.now, A = this.info[n?.from ?? this.here].look, B = this.info[n?.to ?? this.here].look, k = n ? smooth(1.6, 4.0, n.t) : 0, L = this.L; for (const q of MIX) L[q] = lerp(A[q] ?? 1, B[q] ?? 1, k); L.tint.set(...A.tint).lerp(_v.set(...B.tint), k);
    const w = this.here === 'valley' ? null : this.worlds[this.here]; o.jam.value = this.jam; o.exposure.value = L.exposure; o.sat.value = L.sat; o.contrast.value = L.contrast; o.grain.value = L.grain; o.tint.value.copy(L.tint); o.ink.value = n ? 1 - smooth(0.8, 1.8, n.t) : smooth(0, 0.7, this.since) * L.ink * (post.useAO ? 1 : 0.0001); post.mistK = n ? 0 : smooth(0, 2.5, this.since); post.ground = this.g.rider.y0;
    post.sun = w ? U.uSunO.value : SUN; post.shafts = n ? 0 : L.shafts; post.air = w?.mistAir ?? null; post.mode = this.here === 'valley' ? 0 : this.here === 'ocean' ? 1 : 2; post.flash = w?.flash ?? 0;
  }
}
const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0), KEYS = ['way', 's', 'side', 'dir', 'heading', 'y0', 'gy', 'up', 'free', 'off'];
