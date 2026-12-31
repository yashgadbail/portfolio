// The ticket booth beside the road. What its lamps throw onto its boards is part of its picture, so it glows at dusk without a lamp of its own.
import * as THREE from 'three';
import { BOOTHS } from '../counter.js';
/** world: its name. what: the model. look: what this world does to its paint */
export function booth(w, world, what, o = {}) {
  const g = w.g, B = BOOTHS[world], lit = { letters: [4.6, 2.35, 0.72], bulbs: [7.5, 4.6, 1.9], lamp: [3.4, 1.9, 0.75] }, k = o.lit ?? 1;
  what.traverse((m) => { if (!m.isMesh) return; const c = lit[m.name] ?? lit[m.parent?.name] ?? (m.material.name === 'bulb' ? lit.bulbs : lit[m.material.name]); if (c) { m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), fog: false }); m.castShadow = false; } });
  const q = w.put(what, B[0], B[1], { turn: B[1] > 0 ? -0.62 : 0.62, y: -0.03, far: 420, ...o.put }); q.name = 'booth'; w.solid?.push([q.position.x, q.position.z, 1.5]); (g.counter.stands ??= {})[world] = q; return q;
}
