// Water that stands on a road. One map says where; the ground is painted from it and the wheels feel it, so nothing splashes that is not wet.
import * as THREE from 'three';
import { U } from '../look.js';
import { clamp, lerp, smooth, vnoise } from '../noise.js';
import { Splash } from './jungle-splash.js';

const W = 2048, H = 96, SPAN = 0.6, p = new THREE.Vector3();
export const n01 = (x, y) => vnoise(x, y) * 0.5 + 0.5;
export class Pools {
  /** from, to: the stretch of road; half: how far to each side; level(s, side): how low the ground lies there, painted into the map from `low` on; [dry, full]: from where to where it fills; ride: what he sits on; film: how much a road throws up that is only wet; others: rows for cars that pass */
  constructor(w, g, { small, from, to, half, level, low = 0.3, dry, full, more = () => 0, ride, film = 0, every = 0.25, loud = 1, splash }) {
    this.w = w; this.g = g; this.o = { half, low, dry, full, more, ride, film, every, loud }; this.N = small ? 8 : 16; this.s0 = from; this.s1 = to; this.D = new Uint8Array(W * H);
    for (let i = 0; i < W; i++) { const s = lerp(from, to, i / (W - 1)); for (let j = 0; j < H; j++) this.D[j * W + i] = clamp((level(s, ((j + 0.5) / H * 2 - 1) * half) - low) / SPAN, 0, 1) * 255; }
    const t = (this.map = new THREE.DataTexture(this.D, W, H, THREE.RedFormat, THREE.UnsignedByteType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.ring = Array.from({ length: this.N }, () => new THREE.Vector4(0, 0, -99, 0)); this.i = 0; this.wet = 0; this.later = []; this.wheels = [0, 1, 2, 3].map(() => ({ p: new THREE.Vector3(), hot: false, was: 0, go: 0 })); this.splash = new Splash(w, this, small, { skin: false, fine: true, ...splash });
    this.uniforms = { tPud: { value: t }, uRing: { value: this.ring }, uRings: { value: 0 } };
    /** pool: how low it lies at metre s of the road; rings: the slope of the water where something fell in, each a short train of waves that runs outward, widens and dies */
    this.glsl = /* glsl */`uniform sampler2D tPud; uniform vec4 uRing[${this.N}]; uniform float uRings; float pool(float s, float side){ return texture2D(tPud, vec2((s-${from.toFixed(1)})/${(to - from).toFixed(1)}, side/${(half * 2).toFixed(1)}+0.5)).r*${SPAN.toFixed(2)}+${low.toFixed(2)}; }
      vec2 rings(vec2 at){ vec2 g = vec2(0.0); for (int i = 0; i < ${this.N}; i++) { vec4 o = uRing[i]; float a = uTime-o.z; if (o.w <= 0.0 || a < 0.0 || a > 2.8) continue; vec2 e = at-o.xy; float r = length(e), x = r-0.05-1.05*a, b = 1.0+1.6*a; if (abs(x) > 0.55*b) continue; float u = 0.72+0.28*sin(atan(e.y,e.x)*2.0+o.z*37.0); g += e/max(r,0.03)*cos(x*24.0/b+0.6)*exp(-x*x*52.0/(b*b))*exp(-1.4*a)*o.w*u*smoothstep(0.0,0.16,r)/(1.0+0.6*r); } return g; }`;
  }
  /** how deep it stands there, 0..1 */
  at(x, z) { const o = this.o, n = this.w.near(x, z), i = Math.round((n.s - this.s0) / (this.s1 - this.s0) * (W - 1)), j = Math.floor((n.side / o.half * 0.5 + 0.5) * H); return n.d > 40 || i < 0 || i >= W || j < 0 || j >= H ? 0 : smooth(o.dry, o.full, this.D[j * W + i] / 255 * SPAN + o.low + o.more(n.s, n.side)); }
  drop(x, z, k) { this.ring[this.i].set(x, z, U.uTime.value, k); this.i = (this.i + 1) % this.N; this.last = U.uTime.value; }
  begin() { this.splash.begin(); this.later.length = 0; this.wet = 0; for (const o of this.ring) o.w = 0; for (const o of this.wheels) { o.hot = false; o.was = o.go = 0; } }
  update(dt, t, r) {
    const o = this.o, R = r.rides?.[o.ride], on = R && r.ride === R && !r.next, now = U.uTime.value, calm = this.g.story?.calm ? 0.55 : 1, sh = Math.sin(r.heading), ch = Math.cos(r.heading), P = r.root.position, one = (R?.wheels.length ?? 0) < 3; let wet = 0;
    if (R) R.wheels.forEach((e, i) => { const c = this.wheels[i]; if (!c) return; e.o.getWorldPosition(p); if (!c.hot) { c.p.copy(p); c.hot = true; } const step = Math.hypot(p.x - c.p.x, p.z - c.p.z), v = Math.min(18, step / Math.max(dt, 1e-3)), d = on ? this.at(p.x, p.z) : 0, y = p.y - e.r, k = Math.sign((p.x - P.x) * ch - (p.z - P.z) * sh); wet = Math.max(wet, d);
      this.splash.wheel(i, p.x, y + 0.01, p.z, r.heading, v, one ? 0 : k, e.front, on ? Math.max(d * 0.95 * smooth(2.2, 8, v), o.film * smooth(4, 13, v)) * calm : 0);
      if (d > 0.25 && c.was <= 0.25 && v > 1.2 && e.front && now - (this.said ?? -9) > o.every) { this.said = now; this.g.sound?.cue?.('splash', { x: p.x, y, z: p.z, gain: (0.30 + 0.70 * smooth(1, 14, v)) * o.loud, deep: false }); }
      if (d > 0.12 && v > 0.3 && e.front) { c.go += step * (one ? 1 : 0.6); if (c.go > 0.85) { c.go = 0; this.drop(p.x + (Math.random() - 0.5) * 0.5, p.z + (Math.random() - 0.5) * 0.5, (0.10 + 0.16 * smooth(1, 12, v)) * (0.5 + Math.random())); if (v > 3) { const u = one ? (Math.random() < 0.5 ? -1 : 1) : k, a = u * lerp(0.6, 2.1, Math.random()), b = lerp(0.2, 2.4, Math.random()); this.later.push([now + 0.35 + 0.35 * Math.random(), p.x + ch * a - sh * b, p.z - sh * a - ch * b]); } } }
      c.was = d; c.p.copy(p); });
    // what flew up comes down again: small rings beside the way, only where there is water
    while (this.later.length && this.later[0][0] <= now) { const [, x, z] = this.later.shift(); if (this.at(x, z) > 0.3) this.drop(x, z, 0.09); }
    this.wade = (this.wade ?? 0) - dt; if (wet > 0.3 && this.wade < 0 && r.v > 0.8) { this.wade = lerp(0.30, 0.13, smooth(1, 12, r.v)); this.g.sound?.cue?.('wade', { gain: 0.42 * o.loud * smooth(0.5, 13, r.v), speed: r.v }); }
    this.wet = wet; this.splash.u.uSlope.value.set(-sh, -ch).multiplyScalar(clamp(r.grade ?? 0, -0.4, 0.4)); this.uniforms.uRings.value = now - (this.last ?? -99) < 3 ? 1 : 0; this.splash.update(dt, t, r);
  }
  /** somebody else's wheel, row 0..2: place, the way he goes, how fast */
  other(i, x, y, z, rot, v, side) { this.splash.pass(i, x, y, z, rot, v, side, Math.max(this.at(x, z) * 0.8 * smooth(2.2, 8, v), this.o.film * smooth(4, 12, v))); }
}
