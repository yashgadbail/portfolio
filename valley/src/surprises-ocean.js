// The ocean: far out to the left a kitchen chair and a storm lantern, turned towards the black hole.
import * as THREE from 'three';
import { photo } from './look.js';
import { lane } from './ocean.js';
export async function build(S, w) {
  const M = await S.get(['cin_chair', 'cin_lantern']), root = new THREE.Group(), p = new THREE.Vector3(), P = [648, -27]; lane(P[0], P[1], p); const C = { x: p.x, z: p.z }; root.position.set(p.x, 0, p.z); root.rotation.y = p.heading + 0.06;
  const chair = M.cin_chair, lamp = M.cin_lantern; chair.traverse((m) => { if (m.isMesh) m.material = photo(m.material, { key: 'eggchair', tint: [0.62, 0.55, 0.48] }); }); lamp.traverse((m) => { if (m.isMesh) m.material = m.material.name === 'flame' ? new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.6, 1.5), fog: false }) : photo(m.material, { glass: /glass/i }); });
  const c = new THREE.Group(); c.add(chair); c.position.y = -0.06; c.rotation.y = Math.PI; const l = new THREE.Group(); l.add(lamp); l.position.set(0.52, -0.035, 0.12); root.add(c, l); root.traverse((m) => { if (m.isMesh) { m.castShadow = !/glass|flame/.test(m.material.name); m.receiveShadow = true; m.layers.enable(1); } });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uTime; void main(){ float r = length(vU), f = pow(max(1.0-r,0.0),2.4)*(0.92+0.08*sin(uTime*9.0)*sin(uTime*5.3)); gl_FragColor = vec4(vec3(1.0,0.50,0.17)*f*0.16, 1.0); }' })); glow.position.set(0.52, 0.03, 0.12); glow.renderOrder = 2; root.add(glow);
  await S.bring(w.scene, w.root, root); let still = 0;
  return { secrets: ['chair'], C, root, update(dt, t, r) { const d = S.far(C.x, C.z); root.visible = d < 420; glow.material.uniforms.uTime.value = t; still = d < 9 && r.v < 1.2 ? still + dt : 0; if (still > 0.9) S.secret('chair', 'The best seat in the house. He would watch this film twice.', 0.5); } };
}
