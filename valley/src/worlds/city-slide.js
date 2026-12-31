// Sliding through the standing water: where it is deep in the long bend, hard steering or the brake takes the hold from the tyres. The car keeps its way while its nose turns, and the metres it goes sideways count.
import { clamp, smooth } from '../noise.js';

const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a)), near = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export class Slide {
  /** from, to: the metres where the water stands deep enough */
  constructor(g, w, [from, to]) { this.g = g; this.w = w; this.from = from; this.to = to; this.reset(); }
  reset() { this.on = false; this.over = false; this.b = this.vb = this.way = this.v = this.m = this.dry = this.held = 0; this.wet = 0; this.open = this.sw = 0; this.mine = false; this.told = false; this.squeal = 0; }
  /** right after the rider has moved: he went where the nose points, but the car goes on where it was going */
  update(dt, r, here, along) {
    const g = this.g, I = g.input, P = r.root.position, car = here && r.ride?.name === 'car' && !r.next && !r.uturn && !g.director?.now && !r.act, D = Math.cos(r.heading - along) < 0 ? -1 : 1, dir = along + (D < 0 ? Math.PI : 0), inside = car && r.s > this.from && r.s < this.to, hard = Math.abs(r.steerA) > 0.72, brake = I.brake ? 1 : 0;
    this.wet = near(this.wet, this.w.pools.wet > 0.3 ? 1 : 0, 6, dt);
    const lead = D > 0 ? r.s - this.from : this.to - r.s; if (!this.told && car && r.v > 6 && lead > -14 && lead < 20 && g.play?.free) { this.told = true; g.quest?.show?.('Deep water. Steer hard or brake to slide.', 5); }
    if (!this.on) { this.held = inside && this.wet > 0.5 && r.v > 6.3 && (hard || brake) ? this.held + dt : 0; if (this.held > 0.06) this.begin(r, brake); }
    if (this.on) {
      const s = this.over ? 0 : clamp(r.steerA * 1.15, -1, 1), hold = 1 - this.wet, want = this.over ? 0 : Math.abs(s) > 0.15 ? -s * 0.86 : brake ? 0.62 * this.kick : 0;
      // the nose swings like something heavy on a spring; on dry ground the tyres pull it straight
      this.vb += ((want * (1 - 0.55 * hold) - this.b) * (want ? 11 : 7 + 9 * hold + (this.over ? 8 : 0)) - this.vb * (want ? 4.6 : 3.4 + 4 * hold + (this.over ? 2 : 0))) * dt; this.b = clamp(this.b + this.vb * dt, -1.05, 1.05); if (Math.abs(this.b) > 1.04) this.vb = 0;
      // his way follows the bend. Steering only moves it from one side of the street to the other, never up to the kerb
      const side = r.side * D, to = dir + clamp((side - clamp(s * 3.4, -3.4, 3.4)) * 0.085, -0.30, 0.30); this.way += clamp(turnOf(to - this.way), -0.5, 0.5) * Math.min(1, (Math.abs(side) > 4 ? 3.4 : 2.1) * dt);
      this.v = Math.max(0, this.v + ((I.pedal > 0.9 ? 1.5 : 0.5) * (this.v < 13 ? 1 : 0) - 0.5 - 1.1 * Math.abs(this.b) - brake * (1.3 + 5 * hold)) * dt);
      const h = r.heading, k = r.v * dt; P.x += Math.sin(h) * k - Math.sin(this.way) * this.v * dt; P.z += Math.cos(h) * k - Math.cos(this.way) * this.v * dt; r.v = this.v; r.heading = this.way + this.b; r.root.rotation.y = r.heading; r.idle = Math.min(r.idle, 0.1);
      const sideways = Math.abs(this.b) > 0.16; if (!this.over) { if (sideways && this.wet > 0.4) { this.m += this.v * dt; this.dry = 0; } else this.dry += dt; if (this.mine) g.play.score(this.m); if (!inside || this.v < 3 || this.dry > 0.75) this.finish(); }
      if (sideways && this.wet > 0.3 && (this.squeal -= dt) < 0) { this.squeal = 0.62; g.sound?.cue?.('wade', { gain: 0.5 * smooth(3, 10, this.v), speed: this.v }); }
      if (this.over && (Math.abs(this.b) < 0.05 && Math.abs(this.vb) < 0.3 || !car || this.v < 0.5)) { this.on = this.over = false; this.b = this.vb = 0; }
    }
    this.open = near(this.open, r.free ? 1 : 0, 2.2, dt); this.sw = near(this.sw, this.on ? this.b : 0, 3.4, dt);
  }
  begin(r, brake) { this.on = true; this.over = false; this.kick = Math.abs(r.steerA) > 0.3 ? -Math.sign(r.steerA) : 1; this.way = r.heading; this.v = r.v; this.b = 0; this.vb = this.kick * (brake ? 1.2 : 0.8); this.m = 0; this.dry = 0; this.squeal = 0; r.leave(); this.mine = !!this.g.play?.start({ id: 'city-slide', name: 'Slide through the water', unit: 'm' }); this.g.sound?.cue?.('skid', { gain: 0.35, len: 1.0 }); }
  finish() { this.over = true; const p = this.g.play; if (this.mine && p?.now?.id === 'city-slide') { if (this.m < 4) p.drop(); else p.end(Math.round(this.m * 10) / 10, 'sideways'); } this.mine = false; }
  /** he touched something: that was it */
  hit() { if (this.on && !this.over) this.finish(); }
  /** the camera stays behind the way he goes and not behind the nose. Called when the camera of the ride stands */
  look(cam, P) { const a = -this.sw * this.open * 0.75; if (Math.abs(a) < 0.002) return; const x = cam.position.x - P.x, z = cam.position.z - P.z, c = Math.cos(a), s = Math.sin(a); cam.position.x = P.x + x * c + z * s; cam.position.z = P.z - x * s + z * c; cam.rotateOnWorldAxis(UP, a); cam.updateMatrixWorld(true); }
}
const UP = { x: 0, y: 1, z: 0 };
