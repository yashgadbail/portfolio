// The open-air cinema: starlings in the last warm light, one great cloud beside the road. Whoever stops to look sees them spell something. When it gets dark they drop into the trees.
import { clamp, smooth } from './noise.js';
import { at } from './land.js';
import * as THREE from 'three';
import { flock, CLOUD } from './surprises-birds.js';
/** uG2.x: how dark it is, 0..1. One after the other goes to bed, each into one of four crowns */
const beds = (T) => `vec3 T[4]; ${T.map((p, i) => `T[${i}] = vec3(${p.map((v) => v.toFixed(2)).join(',')});`).join(' ')} float bed = smoothstep(iB.z*0.62, iB.z*0.62+0.38, uG2.x); vec3 into = T[int(iB.x*3.999)]+(iB.yzw-0.5)*vec3(3.4,2.6,3.4);`;
export async function build(S, w) {
  const small = S.g.level > 1, p = new THREE.Vector3(); at(3310, -40, p); const C = { x: p.x, y: w.h(p.x, p.z) + 44, z: p.z }, root = new THREE.Group();
  // they hang over the road ahead, so that they are in the picture of the ride when he stands still, on an upright phone too. The four nearest oaks, as they stand
  const L = []; for (const s of w.sets) if (/oak/.test(s.name)) for (let i = -20; i < 20; i++) for (let j = -20; j < 20; j++) { const c = s.get(i, j); if (c) for (let k = 0; k < c.a.length; k += 7) L.push([Math.hypot(c.a[k] - C.x, c.a[k + 2] - C.z), c.a[k], c.a[k + 1] + 5.4 * c.a[k + 3], c.a[k + 2]]); }
  L.sort((a, b) => a[0] - b[0]); const T = L.slice(0, 4).map((t) => t.slice(1)); while (T.length < 4) T.push(T[0] ?? [C.x, w.h(C.x, C.z) - 3, C.z]);
  const cut = 'return uG0.xyz+', where = CLOUD.includes(cut) ? CLOUD.replace(cut, 'vec3 sky = uG0.xyz+') + ' ' + beds(T) + ' return mix(sky, into, bed);' : CLOUD;
  const f = flock('starling', small ? 900 : 2600, { key: 'cloud', where, seed: 21, beat: 24, min: 0.0044, trans: 0, a: (R) => { const u = R() * 2 - 1, a = R() * 6.2832, r = Math.cbrt(R()), s = Math.sqrt(1 - u * u); return [Math.cos(a) * s * r, u * r, Math.sin(a) * s * r, 0.20 + 0.03 * R()]; } }), u = f.userData.u; u.uG0.value.set(C.x, C.y, C.z, 0); u.uG1.value.set(20, 0, 0, 0); f.material.defines.HAZE_K = '0.03'; f.visible = true; root.add(f); await S.bring(w.scene, w.root, root); let still = 0, form = 0;
  return { secrets: ['play'], C, T, u, root, begin() { still = form = 0; }, update(dt, t, r) {
    const P = r.root.position, d = Math.hypot(P.x - C.x, P.z - C.z), bed = smooth(0.12, 0.8, w.night); u.uT.value = t; u.uG2.value.x = bed; root.visible = d < 360 && bed < 0.995;
    const look = root.visible && bed < 0.05 && r.v < 0.6 && d < 260 && S.sees(C.x, C.y + w.root.position.y, C.z, 16); still = look ? still + dt : Math.max(0, still - dt * 0.5); if (look && form < 0.05) u.uG1.value.z = Math.atan2(P.x - C.x, P.z - C.z);
    form = clamp(form + (still > 1.2 ? dt / 3.2 : -dt / 4)); u.uG1.value.y = form * form * (3 - 2 * form); if (form > 0.98) S.secret('play', 'Starlings do not usually do that.', 0.6);
  } };
}
