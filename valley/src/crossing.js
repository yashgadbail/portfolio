// The way through the worlds. Where one ends, the next one glitches through three times, then a hole opens in the road ahead, he rides into it, and it runs out to the horizon. He never stops moving, only what he rides changes.
import * as THREE from 'three';
import { U, SUN } from './look.js';
import { at, STEPS } from './land.js';
import { worldWay } from './ways.js';
import { clamp, lerp, smooth } from './noise.js';

export const LAST = 6.0;                                                // seconds from the first spark to the horizon
export const TRIP = STEPS * 2;                                          // the whole journey is twice round the road
export const WAY = [['valley', 0], ['ocean', 335], ['valley', 815], ['desert', 1290], ['jungle', 1770], ['scrap', 2260], ['city', 2720], ['cinema', 3200], ['valley', 3540]];
/** before the hole opens, the next world breaks through for a few pictures: [second, for how long, how much of the picture]. Twice a second at the most, for the sake of people who cannot bear flashes, and never for those who asked for less movement */
export const PRE = 1.5; const GLITCH = [[-1.50, 0.10, 0.40], [-0.98, 0.14, 0.62], [-0.42, 0.21, 0.90]], MIX = ['night', 'exposure', 'ink', 'shafts', 'sat', 'contrast', 'grain'];
export const style = { film: 0, sand: 1, fibre: 2, block: 3, liquid: 4, petal: 5 };
/** what a world needs to say about itself: ride, suit (0 hiker, 1 astronaut), cloth (colour of his jacket), style of its opening, look (lens) */
export const VALLEY = { ride: 'cycle', suit: 0, cloth: [-1, 0, 0], style: style.film, edge: [5.4, 2.2, 0.35], look: { night: 0, exposure: 0.80, ink: 1, shafts: 1, sat: 1, contrast: 1, grain: 1, tint: [1, 1, 1] } };
export const OCEAN = { ride: 'hover', suit: 1, cloth: [-1, 0, 0], style: style.film, edge: [0.9, 2.6, 5.6], look: { night: 1, exposure: 1.0, ink: 0.7, shafts: 0, sat: 1, contrast: 1, grain: 1, tint: [1, 1, 1] } };
export class Crossing {
  constructor(g) { this.g = g; this.here = 'valley'; this.leg = 0; this.now = null; this.c = new THREE.Vector3(); this.r = 0; this.wet = 0; this.dip = 0; this.gl = 0; this.pre = g.story?.calm ? 0 : PRE; this.since = 9; this.info = { valley: VALLEY }; this.worlds = {}; this.views = { valley: { scene: g.scene, begin: () => { U.uWorld.value = 0; U.uRim.value.setRGB(0.62, 0.44, 0.25); U.uRimDir.value.copy(SUN); this.enter(g.scene); } } }; this.L = { tint: new THREE.Vector3(1, 1, 1) }; this.style = 0; this.edge = new THREE.Vector3(...VALLEY.edge); this.ways = { valley: g.way }; g.rider.way = g.way; this.T = new THREE.Matrix4(); this.keep = { p: new THREE.Vector3(), c: new THREE.Vector3(), q: new THREE.Quaternion() }; this.other = false; }
  /** w: { scene, root, begin(), update(), info } */
  add(name, w, info) { this.worlds[name] = w; this.ways[name] = worldWay(name, w); this.info[name] = info; this.views[name] = { scene: w.scene, begin: () => { w.air(this.g.rider); this.enter(w.scene); } }; }
  enter(scene) { const r = this.g.rider; if (r.root.parent !== scene) scene.add(r.root); }
  flat(n) { return n === 'valley' ? 0 : 1; }
  /** opens the hole. `on` says where he comes out: { s, dir, side, leg }; without it he comes out where he went in */
  start(to, lead, on = {}) {
    const r = this.g.rider, I = this.info[to], way = this.ways[to];
    const b = { way, s: on.s ?? r.s, dir: on.dir ?? r.dir, side: on.side ?? clamp(r.side, -1.3, 1.3), leg: on.leg, x: 0, z: 0, gy: 0, y0: 0, heading: 0 }; this.now = { to, t: lead === 0 ? 0 : -this.pre, s: 0, from: this.here, free: null, b }; this.spot(this.now, lead); this.lay(b); this.worlds[to]?.begin(); this.style = I.style; this.edge.set(...I.edge);
    r.change(I.ride); const A = this.info[this.here]; U.uClothA.value.set(...A.cloth); U.uClothB.value.set(...I.cloth); U.uDress.value = 0; this.now.dress = A.suit === 0 && I.suit === 0; if (I.suit === 0 && A.suit) U.uClothA.value.set(...I.cloth); this.g.sound?.crossing?.(to);
  }
  /** where the hole will be: ahead of him, whichever way he is going */
  spot(n, lead) { const r = this.g.rider, go = lead ?? Math.max(5, r.v * 1.35); n.s = r.s + r.dir * go; if (!r.free) { n.free = null; return; } const c = (n.free ??= new THREE.Vector3()); c.set(r.root.position.x - Math.sin(r.heading) * go, 0, r.root.position.z - Math.cos(r.heading) * go); c.y = r.way.ground(c.x, c.z, r.s, r.side); }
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
  /** whether anything of the next world is in the picture */
  get seen() { return !!this.now && (this.now.t >= 0 || this.gl > 0); }
  get next() { return this.now?.to; }
  shows(w) { return this.here === w || this.now?.to === w; }
  /** whether a picture of this world is wanted right now: the next one is seen in its bursts and once the hole is open, and in between nobody needs it */
  drawn(w) { return this.here === w || this.now?.to === w && (this.seen || this.g.post.thrift === false); }
  /** for how many metres around the eye the hole has taken all of the old world: the hole's edge, however torn, is never nearer to its middle than R/1.28 */
  get bare() { return this.now && this.gl === 0 && this.style === 0 && this.g.post.thrift !== false ? this.r * 0.78 - this.g.camera.position.distanceTo(this.c) : 0; }
  /** the metre at which the stretch he is on ends */
  ends() { const i = this.leg, n = WAY[(i + 1) % WAY.length]; return WAY[i][0] === this.here && this.g.rider.dir > 0 ? n[1] || TRIP : 1e9; }
  /** which stretch of the way he is on */
  legAt(s) { let i = 0; while (i < WAY.length - 1 && s >= WAY[i + 1][1]) i++; return i; }
  /** a world that could not be loaded is left out of the journey */
  lost(name) { return name !== 'valley' && !this.views[name] && !!this.g.failed?.[name]; }
  /** to any stop on the map: through a hole in the road into another world, or, within this one, while the picture is dark for a moment */
  travel(stop) {
    const r = this.g.rider, name = stop.world; if (this.now || this.cut) { this.asked = stop; return true; } if (!this.views[name]) { if (!this.g.lean || this.lost(name)) return false; this.asked = stop; return true; } this.asked = null; const leg = this.legAt(stop.s); r.stop = undefined; r.rest = false; r.uturn = null;
    if (name === this.here) { this.cut = { t: 0, s: stop.s, leg }; this.g.sound?.cue?.('cut', {}); } else { r.v = Math.max(r.v, 3); const way = (LAST + this.pre) * Math.max(5, r.v), from = stop.s - way;                                            // he rides on while the hole opens, so he starts that much earlier and comes out at the stop itself, not past it
      this.start(name, Math.max(4, r.v * 1.1), { s: name === 'valley' ? from : Math.max(from, Math.min(stop.s, WAY[leg][1])), dir: 1, side: 0.5, leg }); this.now.b.aim = stop.s; } return true;
  }
  update(dt) {
    const g = this.g, r = g.rider, L = WAY.length; if (r.s >= TRIP) { r.s -= TRIP; this.leg = 0; } else if (r.s < 0) { r.s += TRIP; this.leg = L - 1; } this.since += dt; let dip = 0, slow = 1; this.waits = false; this.gl = 0; const c = this.cut;
    if (c) { c.t += dt; dip = c.t < 0.42 ? smooth(0, 0.38, c.t) : 1 - smooth(0.48, 1.15, c.t); if (c.t >= 0.40 && !c.done) { c.done = true; this.worlds[this.here]?.begin?.(); r.place(c.s); this.leg = c.leg; r.v = Math.max(r.v, 4); g.snap = true; } if (c.t > 1.15) this.cut = null; }
    else if (!this.now && !this.hold) {
      while (this.leg < L - 1 && WAY[this.leg][0] !== this.here) this.leg++;                                              // after a jump in a test
      const i = this.leg, n = WAY[(i + 1) % L], p = WAY[(i + L - 1) % L], lo = WAY[i][1], edge = n[1] || TRIP, way = r.free ? Math.sign(Math.cos(r.heading - r.p.heading)) : r.dir, early = this.pre * r.v;
      // Wherever he is past the end of a stretch, there is always a way on: normally straight into the next world. If he is far past it, the world that belongs to the metre he is at decides.
      const door = (d, at) => {
        const past = d * (r.s - at) + (way === d ? early : 0); if (past < 0 || this.gate?.(this.here) === false) return; let k = past > 120 ? this.legAt(r.s) : (i + d + L) % L; const first = k; while (WAY[k][0] !== this.here && this.lost(WAY[k][0])) k = (k + d + L) % L; const to = WAY[k][0];
        if (to === this.here) { if (k === first) this.leg = k; return; }
        if (this.views[to]) this.start(to, undefined, { dir: d, leg: k, s: k === first ? undefined : d > 0 ? WAY[k][1] + 2 : (WAY[k + 1]?.[1] ?? TRIP) - 2 }); else { this.waits = true; slow = 0.7 * (1 - smooth(0, 30, past)); }   // still loading: he rolls to a stop and goes on by himself
      };
      if (n[0] === this.here) { if (r.s >= edge) this.leg = (i + 1) % L; } else if (r.s > lo - 1) door(1, edge);
      if (!this.now && i > 0) { if (p[0] !== this.here) door(-1, lo - 2); else if (r.s < lo - 2) this.leg = i - 1; }
      if (this.asked) this.travel(this.asked);
    }
    r.limit = slow; this.dip = dip;
    if (this.now) {
      const n = this.now, t0 = n.t; n.t += dt; const t = n.t; if (t0 < 0) { if (t >= 0) this.spot(n); else GLITCH.forEach(([at, len, much], i) => { if (t < at || t >= at + len) return; this.gl = much; if (n.burst !== i) { n.burst = i; g.sound?.cue?.('glitch', { n: i }); } }); } r.flash = this.gl > 0; if (r.next) r.next.g.rotation.z = r.flash ? r.leanA * (1 - (r.next.o.lean ?? 1) / (r.ride.o.lean ?? 1)) : 0; const A = this.info[n.from], B = this.info[n.to]; if (n.free) this.c.copy(n.free); else { r.way.at(n.s, r.side * 0.8, this.c); this.c.y = r.way.ground(this.c.x, this.c.z, n.s, r.side * 0.8); } this.c.lerp(r.root.position, smooth(1.0, 2.4, t)); this.c.y += 0.25;
      this.r = Math.max(0, 0.30 * (Math.exp(1.78 * t) - 1)); const m = this.gl > 0 ? 0.9999 : smooth(1.0, 2.7, t); r.morph = A.suit === B.suit ? B.suit : B.suit ? m : 1 - m; if (n.dress) U.uDress.value = m; const fa = this.flat(n.from), fb = this.flat(n.to), w = smooth(0.9, 2.0, t); this.wet = lerp(fa, fb, w); r.shift(m);
      const rb = this.worlds[n.to]?.rise; r.wide = lerp(this.worlds[n.from]?.wide ?? 2.9, this.worlds[n.to]?.wide ?? 2.9, w);
      if (t >= LAST) { const b = n.b; this.worlds[n.from]?.leave?.(); this.here = n.to; g.carry?.(this.T, this.turnY); r.way = b.way; r.place(b.s, b.side, b.dir); this.leg = b.leg ?? this.leg; this.now = null; r.morph = B.suit; r.mount(r.next?.name ?? r.ride.name); U.uDress.value = 0; U.uClothA.value.copy(U.uClothB.value); this.wet = fb; r.rise = rb ?? null; this.since = 0; g.camera.updateMatrixWorld(); this.arrived?.(n.to, b.aim !== undefined, n.from); }
    }
    { const s = this.seen; if (s && !this.was) { const w = this.worlds[this.now.to]; if (w) w.skip = true; else g.mirror = 9; } this.was = s; }          // it comes into sight: its mirror has to be drawn at once
    r.wet = this.wet;
  }
  /** sets the lens for the world we are in, half way through a crossing for the one we are going to */
  grade(post) {
    const o = post.out.uniforms, n = this.now, A = this.info[n?.from ?? this.here].look, B = this.info[n?.to ?? this.here].look, k = n ? smooth(1.6, 4.0, n.t) : 0, L = this.L; for (const q of MIX) L[q] = lerp(A[q] ?? 1, B[q] ?? 1, k); L.tint.set(...A.tint).lerp(_v.set(...B.tint), k);
    const w = this.here === 'valley' ? null : this.worlds[this.here]; o.dip.value = this.dip; o.exposure.value = L.exposure; o.sat.value = L.sat; o.contrast.value = L.contrast; o.grain.value = L.grain; o.tint.value.copy(L.tint); const calm = n ? 1 - smooth(-this.pre, -0.05, n.t) : 1; o.ink.value = this.gl > 0 || !post.useAO ? 0.0001 : (n ? 1 - smooth(0.8, 1.8, n.t) : smooth(0, 0.7, this.since)) * L.ink; post.mistK = calm * smooth(0, 2.5, this.since); post.ground = this.g.rider.y0;
    post.sun = w ? U.uSunO.value : SUN; post.shafts = calm * L.shafts; post.air = w?.mistAir ?? null; post.mode = this.here === 'valley' ? 0 : this.here === 'ocean' ? 1 : 2; post.flash = w?.flash ?? 0;
  }
}
const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0), KEYS = ['way', 's', 'side', 'dir', 'heading', 'y0', 'gy', 'up', 'free', 'off'];
