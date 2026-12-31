// The six relics: each hangs on a brass mount inside a small copy of the glass sphere round the star. The sphere rolls, the relic in it stays upright.
import * as THREE from 'three';
import { paint } from './look.js';
/** in the order of the road: where it is won, and what it is called */
export const RELICS = { valley: 'seed', ocean: 'watch', desert: 'potato', jungle: 'amber', scrap: 'spark', city: 'key' };
export const BIG = 1.16, RAD = 0.3036 * BIG;
/** 'a seed', 'the spark' */
export const named = (w, how = 'the') => (how === 'a' ? (w === 'jungle' ? 'a piece of amber' : w === 'scrap' ? "a robot's spark" : `a ${RELICS[w]}`) : `the ${RELICS[w]}`);
/** clear things: hardly there from the front, more at the rim, and their reflections as bright as those of a mirror */
function clear(o, key, body, rim, glow = '', uniforms = null) {
  const m = paint(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, metalness: 0, ...o }), { key, color: `{ float f = 1.0-abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.a = mix(${body.toFixed(3)}, ${rim.toFixed(3)}, f*f*f); }`, glow, uniforms: uniforms ?? {}, fragPars: uniforms ? 'uniform float uLamp, uDay;' : '' }), was = m.onBeforeCompile;
  m.onBeforeCompile = (s) => { was(s); const at = '#include <opaque_fragment>'; if (!s.fragmentShader.includes(at)) throw new Error('no ' + at); s.fragmentShader = s.fragmentShader.replace(at, `{ float a0 = diffuseColor.a, sp = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)); diffuseColor.a = clamp(a0+sp*0.85, 0.0, 1.0); outgoingLight = ((totalDiffuse+totalEmissiveRadiance)*a0+totalSpecular)/max(diffuseColor.a, 1e-3); }\n${at}`); }; return m;
}
export class Relics {
  /** model: relics.glb */
  constructor(model) {
    const s = model.getObjectByName('valley').material, get = (n) => model.getObjectByName(n); for (const t of [s.map, s.normalMap, s.roughnessMap]) if (t) t.anisotropy = 8;
    // u: how brightly a small lamp shines in it, for those that stand under the screen
    const make = (u) => paint(new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, metalnessMap: s.metalnessMap, metalness: 1, roughness: 1, envMapIntensity: 1.25 }), { key: 'relic', uniforms: { uLamp: u }, fragPars: 'uniform float uLamp;', glow: 'totalEmissiveRadiance += (diffuseColor.rgb+0.03)*uLamp*vec3(1.0,0.70,0.40);' });
    const solid = make({ value: 0 }), pane = clear({ color: 0x9fb4c4, roughness: 0.03, envMapIntensity: 1.1 }, 'pane', 0.05, 0.42), honey = (u) => clear({ color: new THREE.Color(0.86, 0.34, 0.035), roughness: 0.09 }, 'amber', 0.60, 0.94, '{ float f = 1.0-abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += mix(vec3(0.30,0.115,0.012), vec3(0.10,0.026,0.002), f)*(uDay+uLamp*1.6); }', { uLamp: u, uDay: { value: 1 } }), amber = honey({ value: 0 }), hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.0, 2.5, 0.75) });
    this.R = {}; this.make = (u) => new Map([[solid, make(u)], [amber, honey(u)]]);
    for (const w in RELICS) {
      const g = new THREE.Group(), core = new THREE.Group(), shell = new THREE.Group(), put = (o, m, to, order = 0) => { const q = new THREE.Mesh(o.geometry, m); q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); q.renderOrder = order; q.castShadow = q.receiveShadow = m === solid; q.name = o.name; to.add(q); return q; };
      put(get(w), solid, core); const c = get('clear-' + w); if (c) put(c, w === 'jungle' ? amber : pane, core, 1); if (w === 'ocean') for (const n of ['hour', 'minute', 'second']) put(get(n), solid, core).castShadow = false; if (w === 'scrap') put(get('spark'), hot, core);
      put(get('frame'), solid, shell); put(get('panes'), pane, shell, 2); g.add(core, shell); g.name = w; g.scale.setScalar(BIG); this.R[w] = g;
    }
  }
  /** another one of the same, for places where several are seen at once */
  copy(w) { return this.R[w].clone(); }
  /** one with its own lamp: u.value 0 dark, 1 bright. What is lit is the relic and its ring, not the frame of the glass */
  lamp(w, u) { const g = this.copy(w), M = this.make(u); g.visible = true; g.children[0].traverse((m) => { if (M.has(m.material)) m.material = M.get(m.material); }); return g; }
  /** spin: how far it has rolled, in radians; sway: how the relic swings on its mount */
  static roll(g, spin, sway = 0) { g.children[1].rotation.x = -spin; g.children[0].rotation.set(sway * 0.6, 0, sway); }
  /** what lives in a relic: the hands of the watch run backwards, once a second one step */
  static live(g, t) { if (g.name !== 'ocean') return; const s = Math.floor(t), k = t - s, e = s + Math.min(1, k * 9) * 1, back = (e + (k < 0.17 ? 0.10 * Math.sin(k / 0.17 * Math.PI) : 0)) * Math.PI / 30, c = g.children[0].children; for (const m of c) { if (m.name === 'second') m.rotation.z = back; else if (m.name === 'minute') m.rotation.z = -1.05 + back / 60; else if (m.name === 'hour') m.rotation.z = 1.75 + back / 720; } }
}
