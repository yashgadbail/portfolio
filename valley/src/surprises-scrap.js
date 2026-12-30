// The scrapyard: in a gap between the heaps one robot stands apart from the others and holds a sunflower.
import * as THREE from 'three';
import { paint } from './look.js';
import { clamp, lerp } from './noise.js';
export async function build(S, w) {
  const g = S.g, src = w.bots.find((b) => b.kind === 'stand' && b.body && b.g?.reach); if (!src) throw new Error('no robot to copy'); const Human = src.constructor, V = (x, y, z) => new THREE.Vector3(x, y, z), at = [2648, -8.6];
  const hold = V(-0.17, 1.20, 0.33), pole = V(-0.8, -0.4, -0.7), fingers = V(0.55, 0.10, 0.83), palm = V(0.62, 0.35, -0.55), hang = V(0.10, 1.17, 0.31);
  class Gardener extends Human { pose(dt) { super.pose(dt); if (!this.held) return; const b = 0.006 * Math.sin(this.idle * 0.9); this.g.reach('armR', 'foreR', 'handR', _a.copy(hold).setY(hold.y + b), pole, this.palm[1](fingers, palm)); this.g.turn('fingR', 0, 0, -0.55); } }
  const _a = V(0, 0, 0); void hang; src.g.reset(); const bot = new Gardener(w, src.body, { kind: 'stand', s: at[0], side: at[1], turn: src.turn === undefined ? 0 : -Math.PI / 2 + 0.25, paint: src.paint, i: 31 }); src.pose(0); bot.awake = true; bot.T = 9; const M = await S.get(['sunflower']);
  const f = M.sunflower.getObjectByName('sunflower_1') ?? M.sunflower.children[0], F = new THREE.Group(), fl = f.clone(true); fl.position.set(0, 0, 0); fl.traverse((m) => { if (m.isMesh) { m.material = paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), { key: 'eggflower', trans: 0.55 }); m.castShadow = m.receiveShadow = true; m.userData.mine = true; } }); const box = new THREE.Box3().setFromObject(fl), H = box.max.y - box.min.y; fl.position.y = -box.min.y; F.add(fl); F.scale.setScalar(0.92 / H); F.position.set(-0.10, 0.80, 0.40); F.rotation.set(0.10, 0.2, -0.05); bot.root.add(F); bot.held = true; bot.pose(0);
  const root = bot.root; w.root.remove(root); await S.bring(w.scene, w.root, root); let still = 0; const eye = V(0, 0, 0), P = root.position;
  return { secrets: ['robot'], bot, F, update(dt, t, r) { const q = r.root.position, d = Math.hypot(q.x - P.x, q.z - P.z); root.visible = d < 170; if (!root.visible) return; eye.set(q.x, 1.5, q.z); if (d > 26) eye.set(P.x + Math.sin(root.rotation.y) * 2, 1.15, P.z + Math.cos(root.rotation.y) * 2); bot.update(dt, t, eye, g.camera.position); F.rotation.z = -0.05 + 0.012 * Math.sin(t * 0.8); still = d < 11 && r.v < 1.2 ? still + dt : 0; if (still > 0.9) S.secret('robot', 'It found the flower by itself. Nobody wrote a prompt.', 0.5); void clamp; void lerp; } };
}
