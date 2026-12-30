// The open-air cinema: starlings before dusk, one great cloud. Whoever stops to look sees them spell something.
import { clamp, lerp } from './noise.js';
import { at } from './land.js';
import * as THREE from 'three';
import { flock, CLOUD } from './surprises-birds.js';
export async function build(S, w) {
  const small = S.g.level > 1, p = new THREE.Vector3(); at(3394, -66, p); const C = { x: p.x, y: 34, z: p.z }, root = new THREE.Group();
  const f = flock('starling', small ? 600 : 1900, { key: 'cloud', where: CLOUD, seed: 21, beat: 24, min: 0.0027, a: (R) => { const u = R() * 2 - 1, a = R() * 6.2832, r = Math.cbrt(R()), s = Math.sqrt(1 - u * u); return [Math.cos(a) * s * r, u * r, Math.sin(a) * s * r, 0.20 + 0.03 * R()]; } }), u = f.userData.u; u.uG0.value.set(C.x, C.y, C.z, 0); u.uG1.value.set(13.5, 0, 0, 0); f.visible = true; root.add(f); await S.bring(w.scene, w.root, root); let still = 0, form = 0;
  return { secrets: ['play'], C, u, begin() { still = form = 0; }, update(dt, t, r) {
    const P = r.root.position, d = Math.hypot(P.x - C.x, P.z - C.z); u.uT.value = t; root.visible = d < 330; const look = r.v < 0.6 && d < 260 && S.sees(C.x, C.y + w.root.position.y, C.z, 16); still = look ? still + dt : Math.max(0, still - dt * 0.5); if (look && form < 0.05) u.uG1.value.z = Math.atan2(P.x - C.x, P.z - C.z); form = clamp(form + (still > 1.6 ? dt / 3.2 : -dt / 4)); u.uG1.value.y = form * form * (3 - 2 * form); if (form > 0.98) S.secret('play', 'Starlings do not usually do that.', 0.6); void lerp;
  } };
}
