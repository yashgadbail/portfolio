// How one may move in each world: the line it is strung along, the ground beside that line, how far one may stray, and what stands in the way.
import { at, height, crown, MILLS, WATER } from './land.js';
import { clamp, lerp, smooth } from './noise.js';

const v = { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
/** the place on the line nearest to x, z, looked for around the last one; gives [metre, metres to the right] */
export function nearest(way, x, z, s0, out) {
  let b = 1e18, s = s0; for (let k = -15; k <= 15; k += 3) { way.at(s0 + k, 0, v); const d = (v.x - x) ** 2 + (v.z - z) ** 2; if (d < b) { b = d; s = s0 + k; } }
  for (let i = 0; i < 3; i++) { way.at(s, 0, v); s += clamp(-(x - v.x) * Math.sin(v.heading) - (z - v.z) * Math.cos(v.heading), -2, 2); }
  way.at(s, 0, v); out.s = s; out.side = (x - v.x) * Math.cos(v.heading) - (z - v.z) * Math.sin(v.heading); return out;
}
/** round things one cannot ride through, sorted into squares of eight metres */
export class Solids {
  constructor(list = []) { this.m = new Map(); for (const [x, z, r] of list) this.add(x, z, r); }
  add(x, z, r) { const o = [x, z, r], n = Math.ceil(r / 8); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const k = `${Math.floor(x / 8) + i},${Math.floor(z / 8) + j}`; (this.m.get(k) ?? this.m.set(k, []).get(k)).push(o); } }
  /** calls f(circle, distance to its edge, direction away from it) for everything closer than `reach` */
  near(x, z, reach, f) { const L = this.m.get(`${Math.floor(x / 8)},${Math.floor(z / 8)}`); if (!L) return; for (const o of L) { const dx = x - o[0], dz = z - o[1], l = Math.hypot(dx, dz) || 1e-3, d = l - o[2]; if (d < reach) f(o, d, dx / l, dz / l); } }
}
export const FENCES = [[14, 118, 3.35], [40, 176, -3.35], [250, 330, 3.4], [470, 600, -3.4], [1040, 1150, 3.4], [1180, 1300, -3.4], [1420, 1560, 3.35], [1600, 1720, -3.35]];

/** the sunflower valley: meadows as far as the hills, a lake one does not ride into */
export function valleyWay(trees, more = []) {
  const solids = new Solids([...trees.map((t) => [t.x, t.z, t.kind === 'poplar' ? 0.35 * t.s : 0.42 * t.s]), ...MILLS.map((m) => [m.x, m.z, 5.2]), ...more]);
  return {
    name: 'valley', at, solids, soft: 1, roam: 78, fence: (s, k, STEPS) => { const u = ((s % STEPS) + STEPS) % STEPS; for (const [a, b, d] of FENCES) if (d * k > 0 && u > a - 1 && u < b + 3) return Math.abs(d); return 0; },
    ground(x, z, s, side) { const d = Math.abs(side); if (d >= 2.7) return height(x, z) + 0.02; at(s, side, v); const y = v.y + crown(s, side) - 0.008; return d < 1.7 ? y : lerp(y, height(x, z) + 0.02, smooth(1.7, 2.7, d)); },
    base(s) { return at(s, 0, v).y; }, wet: (x, z) => height(x, z) - WATER,
  };
}
/** any other world: its own hills beside the same road */
export function worldWay(name, w) {
  if (w.way) return Object.assign(w.way, { name });
  const base = (s) => at(s, 0, v).y;
  return {
    name, at, solids: w.solid ? new Solids(w.solid) : null, soft: 0.45, get roam() { return w.roam ?? 5.2; }, base,
    ground(x, z, s, side) { const d = Math.abs(side), y = base(s), r = w.rise ? w.rise(s, side) || 0 : 0; if (d < 1.9 || !w.h) return y + r; const h = w.h(x, z); return y + (d > 2.9 ? h : lerp(r, h, smooth(1.9, 2.9, d))); },
  };
}
