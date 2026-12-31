// The six relics under the screen: each stands on its own small foot on a steel shelf, and is lit from inside while the film shows its chapter. A foot stays empty as long as its relic is still out there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REELS } from '../reels.js';
import { lerp, smooth } from '../noise.js';
import { Relics } from '../relics.js';
const Y = 2.62, Z = 0.66, GAP = 1.22, SIZE = 1.02, foot = [[0, 0], [0.085, 0], [0.090, 0.008], [0.030, 0.022], [0.022, 0.05], [0.026, 0.075], [0.105, 0.098], [0.112, 0.108], [0.100, 0.104], [0, 0.082]];
/** screen: the group the picture hangs in, in metres; the picture looks along +z */
export function shelf(g, screen) {
  const root = new THREE.Group(), box = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z), bits = [box(0, Y - 0.045, Z, 8.3, 0.018, 0.30), box(0, Y - 0.085, Z + 0.141, 8.3, 0.098, 0.018), box(0, Y - 0.085, Z - 0.141, 8.3, 0.098, 0.018)];
  for (const x of [-3.94, 0, 3.94]) bits.push(box(x, Y - 0.10, Z * 0.5 - 0.10, 0.09, 0.09, Z + 0.10)); const feet = REELS.map((_, i) => new THREE.LatheGeometry(foot.map(([r, y]) => new THREE.Vector2(r, y)), 28).toNonIndexed().translate((i - 2.5) * GAP, Y - 0.036, Z));
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a4d50, metalness: 0.70, roughness: 0.46 }), brass = new THREE.MeshStandardMaterial({ color: 0xa8803c, metalness: 0.95, roughness: 0.34 }); for (const [G, m] of [[bits, steel], [feet, brass]]) { const o = new THREE.Mesh(mergeGeometries(G), m); o.castShadow = o.receiveShadow = true; root.add(o); }
  const L = REELS.map((w, i) => { const u = { value: 0 }, o = g.quest.K.lamp(w, u); o.scale.setScalar(SIZE); o.position.set((i - 2.5) * GAP, Y + 0.058 + 0.3036 * SIZE, Z); o.rotation.y = -0.16 * (i - 2.5) * 0.4; o.userData.turn = i; Relics.roll(o, 0.4 + i * 1.1); root.add(o); return { w, o, u }; }); screen.add(root);
  return { root, L,
    /** chapter: the world whose chapter is running; all: 0..1, the star has everything it needs */
    update(dt, t, night, chapter, all = 0) { for (const { w, o, u } of L) { o.visible = !!g.quest.won.has(w); if (!o.visible) continue; const to = Math.max(w === chapter ? 1.5 : lerp(0.02, 0.16, night), 1.9 * all); u.value = lerp(u.value, to, 1 - Math.exp(-(to > u.value ? 3.2 : 1.6) * dt)); o.children[0].rotation.y = 0.5 * Math.sin(t * 0.35 + o.userData.turn * 1.3) + (w === chapter ? 0.35 * smooth(0, 1, u.value) : 0); Relics.live(o, t); } } };
}
