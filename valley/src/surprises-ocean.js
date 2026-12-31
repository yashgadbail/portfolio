// The ocean: far out to the left a kitchen chair and a storm lantern, turned towards the black hole. In the first part a lamp that somebody answers, and waves one can jump.
import * as THREE from 'three';
import { photo } from './look.js';
import { lane } from './ocean.js';
import { ZONE } from './ocean-swell.js';
import { Splash } from './worlds/jungle-splash.js';
import { clamp, smooth } from './noise.js';
export async function build(S, w) {
  const M = await S.get(['cin_chair', 'cin_lantern']), root = new THREE.Group(), p = new THREE.Vector3(), P = [648, -27]; lane(P[0], P[1], p); const C = { x: p.x, z: p.z }; root.position.set(p.x, 0, p.z); root.rotation.y = p.heading + 0.06;
  const chair = M.cin_chair, lamp = M.cin_lantern; chair.traverse((m) => { if (m.isMesh) m.material = photo(m.material, { key: 'eggchair', tint: [0.62, 0.55, 0.48] }); }); lamp.traverse((m) => { if (m.isMesh) m.material = m.material.name === 'flame' ? new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.6, 1.5), fog: false }) : photo(m.material, { glass: /glass/i }); });
  const c = new THREE.Group(); c.add(chair); c.position.y = -0.06; c.rotation.y = Math.PI; const l = new THREE.Group(); l.add(lamp); l.position.set(0.52, -0.035, 0.12); root.add(c, l); root.traverse((m) => { if (m.isMesh) { m.castShadow = !/glass|flame/.test(m.material.name); m.receiveShadow = true; m.layers.enable(1); } });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uTime; void main(){ float r = length(vU), f = pow(max(1.0-r,0.0),2.4)*(0.92+0.08*sin(uTime*9.0)*sin(uTime*5.3)); gl_FragColor = vec4(vec3(1.0,0.50,0.17)*f*0.16, 1.0); }' })); glow.position.set(0.52, 0.03, 0.12); glow.renderOrder = 2; root.add(glow);
  const wave = jumps(S, w), sign = answer(S, w); await S.bring(w.scene, w.root, root); let still = 0;
  return { secrets: ['chair', 'lamp'], C, root, begin() { wave.begin(); sign.begin(); }, update(dt, t, r) { wave.update(dt, t, r); sign.update(dt, r); const d = S.far(C.x, C.z); root.visible = d < 420; glow.material.uniforms.uTime.value = t; still = d < 9 && r.v < 1.2 ? still + dt : 0; if (still > 0.9) S.secret('chair', 'The best seat in the house. He would watch this film twice.', 0.5); } };
}
/** Whoever takes a wave fast enough leaves it. The longest jump counts */
function jumps(S, w) {
  const g = S.g, wave = w.swell, small = g.lean > 1 || g.level > 1, spray = new Splash(w, null, small, { force: 0.95, wide: 0.22, tyres: 2, skin: false, feet: false, mist: 0.8, n: small ? 260 : 1100 }); let on = false, best = 0, quiet = 0, wet = 0, told = false;
  Object.assign(spray.u, { uHa: { value: new THREE.Color(0.20, 0.27, 0.36) }, uHb: { value: new THREE.Color(0.020, 0.032, 0.052) }, uHs: { value: new THREE.Color(0.44, 0.28, 0.17) }, uHd: { value: new THREE.Vector4(0, 0.02, 3, 0) } }); spray.u.uTailC.value.set(0.03, 0.10, 0.20);
  wave.jumped = (r) => { wet = Math.max(wet, 0.30); quiet = 0; if (!on && g.play?.start({ id: 'jump', name: 'Longest jump', unit: 'm' })) { on = true; best = 0; } };
  wave.landed = (far, sec, r) => { wet = clamp(0.45 + sec * 0.55); quiet = 0; if (far > best) best = far; const P = r.root.position; g.sound?.cue?.('splash', { x: P.x, y: P.y, z: P.z, gain: 0.5 + 0.7 * wet, deep: true }); };
  return {
    begin() { spray.begin(); on = false; wet = 0; told = false; },
    update(dt, t, r) {
      const P = r.root.position, c = Math.cos(r.heading), k = Math.sin(r.heading), fly = r.fly > 0, h = r.gy + 0.02; wet = Math.max(0, wet - dt * (fly ? 6 : 1.7)); spray.u.uTailP.value.set(P.x, P.y + 0.3, P.z);
      for (const i of [0, 1]) { const o = i ? 0.24 : -0.24; spray.wheel(i, P.x + c * o + k * 0.3, h, P.z - k * o + c * 0.3, r.heading, Math.max(6, r.v), 0, true, fly ? 0 : wet * (i ? 0.62 : 1)); } spray.update(dt, t, r);
      if (!told && !on && !r.free && r.dir > 0 && r.s > ZONE[0] - 14 && r.s < ZONE[1] && !g.cross.now && !g.director?.now) { told = true; if (r.v < 12.6) S.say('Take a wave fast enough and it lets you fly.', 5); }
      if (!on) return; quiet += dt; if (g.play.now?.id !== 'jump') { on = false; return; } if (best) g.play.score(best); if (best && !fly && (quiet > 7 || r.s > ZONE[3] || r.s < ZONE[0] - 6)) { on = false; g.play.end(best); }
    },
  };
}
/** The lamp on the wreck has blinked for nobody for years. Whoever stops next to it sees another one, far out, that answers */
function answer(S, w) {
  const far = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), fog: false })), at = lane(181, -7, new THREE.Vector3()).clone(), out = at.clone().add(new THREE.Vector3(70, 7, -820)); far.layers.enable(1); w.root.add(far); far.position.copy(out); let still = 0, wait = 0;
  const one = (x) => smooth(0, 0.10, x) * smooth(0.55, 0.14, x);
  return { begin() { still = wait = 0; w.call = 99; }, update(dt, r) {
    const c = (w.call = (w.call ?? 99) + dt), d = S.far(at.x, at.z), k = c > 4 && c < 9 ? one(c - 4.6) + one(c - 5.3) + one(c - 6.0) : 0; far.visible = k > 0.002; far.material.color.setRGB(9 * k, 2.2 * k, 0.8 * k); wait -= dt; still = d < 22 && r.v < 1.2 ? still + dt : 0;
    if (still > 0.9 && wait < 0) { wait = 16; w.call = 0; } if (c > 6.8 && c < 8 && d < 60) S.secret('lamp', 'Far out, another lamp answers. Somebody is still there.', 0.2);
  } };
}
