import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mesh, toon, C, G, boardTexture, woodTexture } from './materials.js';

const RB = (w, h, d, r = 0.08, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2));
const metal = () => toon('#dfe5ec', { roughness: 0.35, metalness: 0.25 });
const darkMetal = () => toon('#2b3140', { roughness: 0.45, metalness: 0.3 });
const glow = (c, i = 1.5) => toon(c, { emissive: c, emissiveIntensity: i });

/* ───────────── hologram shader (shared) */
export function holoMaterial(color = '#5ff0ff') {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN;
      void main(){
        float scan = 0.6 + 0.4 * sin(vUv.y * 120.0 - uTime * 6.0);
        float grid = step(0.92, fract(vUv.x * 18.0)) + step(0.92, fract(vUv.y * 9.0));
        float rim = pow(1.0 - abs(vN.z), 1.5);
        float a = (0.12 + grid * 0.5 + rim * 0.5) * scan;
        gl_FragColor = vec4(uColor, a * 0.9);
      }`,
  });
}

/* ───────────── props */
export function rocketPad() {
  const g = new THREE.Group();
  const pad = mesh(G.cyl(2.2, 2.4, 0.3, 24), toon('#aeb4bd', { roughness: 0.7 }));
  pad.position.y = 0.15; g.add(pad);
  const ringTex = boardTexture({ w: 256, h: 256, bg: 'rgba(0,0,0,0)', lines: [], draw: (x) => { x.strokeStyle = '#ffd166'; x.lineWidth = 10; x.setLineDash([30, 18]); x.beginPath(); x.arc(128, 128, 110, 0, 7); x.stroke(); x.setLineDash([]); x.fillStyle = '#ffd166'; x.font = '800 70px Fredoka, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', 128, 130); } });
  const mark = new THREE.Mesh(new THREE.CircleGeometry(2.0, 32), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false }));
  mark.rotation.x = -Math.PI / 2; mark.position.y = 0.31; g.add(mark);
  // rocket
  const rocket = new THREE.Group();
  const bodyM = mesh(G.cyl(0.45, 0.5, 2.2, 16), toon('#f4f6f8', { roughness: 0.35 })); bodyM.position.y = 1.5; rocket.add(bodyM);
  const stripe = mesh(G.cyl(0.47, 0.47, 0.25, 16), C.red, { outline: false }); stripe.position.y = 1.3; rocket.add(stripe);
  const nose = mesh(G.cone(0.45, 0.9, 16), C.red); nose.position.y = 3.05; rocket.add(nose);
  const win = mesh(G.cyl(0.16, 0.16, 0.1, 12), '#7fd6ff', { outline: false, extra: { emissive: '#7fd6ff', emissiveIntensity: 0.4 } }); win.rotation.x = Math.PI / 2; win.position.set(0, 2.0, 0.46); rocket.add(win);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const fin = mesh(RB(0.08, 0.9, 0.6, 0.03), C.red); fin.position.set(Math.cos(a) * 0.55, 0.75, Math.sin(a) * 0.55); fin.rotation.y = -a; rocket.add(fin); }
  const nozzle = mesh(G.cyl(0.2, 0.32, 0.3, 12), darkMetal()); nozzle.position.y = 0.3; rocket.add(nozzle);
  const flame = mesh(G.cone(0.28, 1.2, 10), '#ffb347', { outline: false, castShadow: false, extra: { emissive: '#ff7a1a', emissiveIntensity: 1.6, transparent: true, opacity: 0.9 } });
  flame.rotation.x = Math.PI; flame.position.y = -0.4; flame.visible = false; rocket.add(flame);
  rocket.position.y = 0.3;
  g.add(rocket);
  // gantry
  const tower = mesh(RB(0.25, 3.4, 0.25, 0.05), darkMetal()); tower.position.set(1.4, 1.7 + 0.3, 0); g.add(tower);
  const arm = mesh(RB(1.0, 0.12, 0.12, 0.03), darkMetal(), { outline: false }); arm.position.set(0.9, 3.0, 0); g.add(arm);
  const lightB = mesh(G.sphere(0.1, 8), '#ff4d4d', { outline: false, extra: { emissive: '#ff4d4d', emissiveIntensity: 1.5 } }); lightB.position.set(1.4, 3.55, 0); g.add(lightB);
  g.userData.rocket = rocket; g.userData.flame = flame; g.userData.beacon = lightB; g.userData.launch = 0; // 0 idle, >0 t since launch
  g.userData.collider = { r: 1.9 };
  return g;
}

export function teleporter(color = '#5ff0ff') {
  const g = new THREE.Group();
  const base = mesh(G.cyl(1.3, 1.45, 0.22, 24), darkMetal()); base.position.y = 0.11; g.add(base);
  const ring = mesh(new THREE.TorusGeometry(1.05, 0.08, 8, 32), glow(color, 1.2), { outline: false }); ring.rotation.x = Math.PI / 2; ring.position.y = 0.24; g.add(ring);
  const ring2 = mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 24), glow(color, 1.0), { outline: false }); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.25; g.add(ring2);
  const beamMat = holoMaterial(color);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 3.0, 20, 1, true), beamMat); beam.position.y = 1.75; g.add(beam);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const pyl = mesh(RB(0.18, 1.6, 0.18, 0.04), metal()); pyl.position.set(Math.cos(a) * 1.25, 0.8, Math.sin(a) * 1.25); g.add(pyl); const tip = mesh(G.sphere(0.08, 8), glow(color, 1.6), { outline: false }); tip.position.set(Math.cos(a) * 1.25, 1.68, Math.sin(a) * 1.25); g.add(tip); }
  g.userData.holo = [beamMat]; g.userData.rings = [ring, ring2];
  return g;
}

export function holoGlobe() {
  const g = new THREE.Group();
  const base = mesh(G.cyl(0.7, 0.85, 0.5, 16), darkMetal()); base.position.y = 0.25; g.add(base);
  const lens = mesh(G.cyl(0.32, 0.32, 0.06, 16), glow('#5ff0ff', 1.5), { outline: false }); lens.position.y = 0.53; g.add(lens);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.25, 1.8, 20, 1, true), holoMaterial('#5ff0ff')); cone.position.y = 1.45; g.add(cone);
  const globeMat = holoMaterial('#7ff7ff');
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 14), globeMat); globe.position.y = 2.3; g.add(globe);
  const wire = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 8), new THREE.MeshBasicMaterial({ color: 0x9ffaff, wireframe: true, transparent: true, opacity: 0.45 })); wire.position.y = 2.3; g.add(wire);
  const orbit = new THREE.Group(); orbit.position.y = 2.3; g.add(orbit);
  for (let i = 0; i < 3; i++) { const dot = mesh(G.sphere(0.07, 8), glow(['#ff5c8a', '#ffd166', '#39ff88'][i], 2), { outline: false, castShadow: false }); dot.position.set(Math.cos(i * 2.1) * 1.0, Math.sin(i * 1.3) * 0.3, Math.sin(i * 2.1) * 1.0); orbit.add(dot); }
  g.userData.holo = [cone.material, globeMat]; g.userData.globe = globe; g.userData.wire = wire; g.userData.orbit = orbit;
  g.userData.collider = { r: 0.8 };
  return g;
}

export function satelliteDish() {
  const g = new THREE.Group();
  const base = mesh(G.cyl(0.6, 0.7, 0.3, 12), darkMetal()); base.position.y = 0.15; g.add(base);
  const post = mesh(G.cyl(0.1, 0.12, 1.4, 10), metal()); post.position.y = 1.0; g.add(post);
  const head = new THREE.Group(); head.position.y = 1.75; g.add(head);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.32), toon('#f4f6f8', { roughness: 0.35, side: THREE.DoubleSide }));
  dish.rotation.x = Math.PI * 0.85; dish.castShadow = true; head.add(dish);
  const feedArm = mesh(G.cyl(0.03, 0.03, 0.9, 6), darkMetal(), { outline: false }); feedArm.rotation.x = -0.35; feedArm.position.set(0, 0.25, 0.3); head.add(feedArm);
  const feed = mesh(G.sphere(0.09, 8), glow('#ff4d4d', 1.8), { outline: false }); feed.position.set(0, 0.6, 0.55); head.add(feed);
  g.userData.head = head; g.userData.feed = feed;
  g.userData.collider = { r: 0.6 };
  return g;
}

export function solarPanels(n = 3) {
  const g = new THREE.Group();
  const cellTex = boardTexture({ w: 256, h: 256, bg: '#1b2a6b', lines: [], draw: (x) => { x.strokeStyle = '#8fb4ff'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); } x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, 0, 256, 40); } });
  for (let i = 0; i < n; i++) {
    const post = mesh(RB(0.16, 1.0, 0.16, 0.04), metal()); post.position.set(i * 1.7 - (n - 1) * 0.85, 0.5, 0); g.add(post);
    const panel = mesh(RB(1.5, 0.08, 1.1, 0.02), toon('#ffffff', { map: cellTex, roughness: 0.25, metalness: 0.2 })); panel.position.set(i * 1.7 - (n - 1) * 0.85, 1.05, 0); panel.rotation.x = -0.5; g.add(panel);
  }
  g.userData.box = { w: n * 1.7, d: 1.3 };
  return g;
}

/** black monolith (you know the one) */
export function monolith() {
  const g = new THREE.Group();
  const m = mesh(RB(1.2, 3.2, 0.35, 0.04), toon('#090909', { roughness: 0.15, metalness: 0.6 }), { thickness: 0.02 });
  m.position.y = 1.6; g.add(m);
  const dust = mesh(G.cyl(1.1, 1.2, 0.1, 16), toon('#8d877b')); dust.position.y = 0.05; g.add(dust);
  g.userData.collider = { r: 0.75 };
  return g;
}

/** hover car with gull-wing door + glowing flux core (88 on the plate) */
export function hoverCar() {
  const g = new THREE.Group();
  const bodyMat = toon('#c9d1d9', { roughness: 0.3, metalness: 0.55 });
  const hull = mesh(RB(2.0, 0.6, 4.2, 0.2), bodyMat); hull.position.y = 0.75; g.add(hull);
  const nose = mesh(RB(1.8, 0.35, 1.0, 0.15), bodyMat); nose.position.set(0, 0.62, -2.4); nose.rotation.x = 0.12; g.add(nose);
  const cabin = mesh(RB(1.6, 0.6, 1.9, 0.18), toon('#1b2a44', { roughness: 0.15, metalness: 0.5 })); cabin.position.set(0, 1.3, 0.1); g.add(cabin);
  // gull-wing door (left, open)
  const door = mesh(RB(0.06, 0.9, 1.6, 0.05), bodyMat); door.position.set(-0.82, 1.45, 0.1); door.rotation.z = -1.1; g.add(door);
  // vents + flux core
  for (let i = 0; i < 3; i++) { const v = mesh(G.box(0.02, 0.18, 0.9), '#9aa7b4', { outline: false }); v.position.set(0.98, 0.8, 0.6 + i * 0.28 - 0.28); g.add(v); }
  const core = mesh(G.sphere(0.16, 10), glow('#7fd6ff', 2.2), { outline: false }); core.position.set(0, 1.32, 1.1); g.add(core);
  for (const s of [-1, 1]) { const tube = mesh(G.cyl(0.04, 0.04, 0.7, 8), glow('#7fd6ff', 1.2), { outline: false }); tube.rotation.z = s * 0.5; tube.position.set(s * 0.28, 1.45, 1.1); g.add(tube); }
  // hover pads + glow
  for (const [x, z] of [[-0.8, -1.4], [0.8, -1.4], [-0.8, 1.4], [0.8, 1.4]]) { const pad = mesh(G.cyl(0.34, 0.3, 0.18, 12), darkMetal()); pad.position.set(x, 0.42, z); g.add(pad); const gl = mesh(G.cyl(0.3, 0.3, 0.02, 12), glow('#5ff0ff', 1.4), { outline: false, castShadow: false }); gl.position.set(x, 0.32, z); g.add(gl); }
  // plate "88"
  const plate = mesh(G.box(0.7, 0.3, 0.04), toon('#ffffff', { map: boardTexture({ w: 128, h: 56, bg: '#fff8e6', color: '#2b3350', font: '800 40px Fredoka, Arial', pad: 8, align: 'center', lines: ['OUTATIME'] }) }), { outline: false }); plate.position.set(0, 0.7, 2.13); g.add(plate);
  // fire trails on the ground behind
  for (const s of [-1, 1]) { const trail = mesh(RB(0.22, 0.03, 3.4, 0.01), glow('#ff9a1f', 1.8), { outline: false, castShadow: false }); trail.position.set(s * 0.8, 0.02, 3.8); g.add(trail); }
  const sign = mesh(G.box(0.9, 0.45, 0.05), toon('#ffffff', { map: boardTexture({ w: 160, h: 80, bg: '#ffd166', color: '#5a3a26', font: '800 54px Fredoka, Arial', pad: 10, align: 'center', lines: ['88'] }) })); sign.position.set(1.6, 1.2, -1.4); g.add(sign);
  const signPost = mesh(G.cyl(0.04, 0.04, 1.0, 6), C.woodLight, { outline: false }); signPost.position.set(1.6, 0.5, -1.4); g.add(signPost);
  g.userData.core = core;
  g.userData.box = { w: 2.4, d: 4.6 };
  return g;
}

/** little astromech-style droid that rolls around a loop */
export function droid() {
  const g = new THREE.Group();
  const body = mesh(G.cyl(0.38, 0.4, 0.8, 16), toon('#f4f6f8', { roughness: 0.35 })); body.position.y = 0.7; g.add(body);
  const dome = mesh(new THREE.SphereGeometry(0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon('#f4f6f8', { roughness: 0.35 })); dome.position.y = 1.1; g.add(dome);
  const eye = mesh(G.sphere(0.09, 8), glow('#3a6bff', 2), { outline: false }); eye.position.set(0, 1.2, 0.36); g.add(eye);
  const band = mesh(G.cyl(0.41, 0.41, 0.1, 16), '#3a6bff', { outline: false }); band.position.y = 0.95; g.add(band);
  for (let i = 0; i < 3; i++) { const panel = mesh(G.box(0.2, 0.22, 0.02), '#3a6bff', { outline: false, castShadow: false }); const a = (i / 3) * Math.PI * 2 + 0.5; panel.position.set(Math.cos(a) * 0.39, 0.6 + (i % 2) * 0.15, Math.sin(a) * 0.39); panel.rotation.y = -a + Math.PI / 2; g.add(panel); }
  for (const s of [-1, 1]) { const leg = mesh(RB(0.14, 0.9, 0.3, 0.04), toon('#dfe5ec')); leg.position.set(s * 0.46, 0.55, 0); g.add(leg); const foot = mesh(RB(0.2, 0.22, 0.5, 0.06), darkMetal()); foot.position.set(s * 0.46, 0.12, 0.05); g.add(foot); }
  const foot3 = mesh(RB(0.2, 0.2, 0.4, 0.06), darkMetal()); foot3.position.set(0, 0.1, 0.25); g.add(foot3);
  g.userData.dome = dome; g.userData.eye = eye;
  return g;
}

/** blue police box (bigger on the inside…) — doubles as a portal into the house */
export function phoneBox() {
  const g = new THREE.Group();
  const blue = toon('#1d3f8c', { roughness: 0.6 });
  const base = mesh(RB(1.5, 0.2, 1.5, 0.04), toon('#162f6b')); base.position.y = 0.1; g.add(base);
  const body = mesh(RB(1.3, 2.6, 1.3, 0.04), blue); body.position.y = 1.5; g.add(body);
  for (const s of [-1, 1]) for (const f of [-1, 1]) { const win = mesh(G.box(0.42, 0.42, 0.04), '#e9f2ff', { outline: false, extra: { emissive: '#ffe9a8', emissiveIntensity: 0.4 } }); win.position.set(s * 0.3, 2.2, f * 0.66); g.add(win); const win2 = win.clone(); win2.rotation.y = Math.PI / 2; win2.position.set(f * 0.66, 2.2, s * 0.3); g.add(win2); }
  for (const f of [-1, 1]) { const sign = mesh(G.box(1.2, 0.22, 0.05), toon('#ffffff', { map: boardTexture({ w: 256, h: 48, bg: '#0b1d46', color: '#ffffff', font: '800 28px Nunito, Arial', pad: 8, align: 'center', lines: ['POLICE  PUBLIC  CALL  BOX'] }) }), { outline: false }); sign.position.set(0, 2.62, f * 0.67); g.add(sign); const sign2 = sign.clone(); sign2.rotation.y = Math.PI / 2; sign2.position.set(f * 0.67, 2.62, 0); g.add(sign2); }
  const roof = mesh(RB(1.4, 0.18, 1.4, 0.03), toon('#162f6b')); roof.position.y = 2.88; g.add(roof);
  const roof2 = mesh(RB(1.0, 0.16, 1.0, 0.03), toon('#162f6b')); roof2.position.y = 3.04; g.add(roof2);
  const lamp = mesh(G.cyl(0.12, 0.12, 0.22, 10), glow('#e9f2ff', 0.8), { outline: false }); lamp.position.y = 3.22; g.add(lamp);
  g.userData.lamp = lamp;
  g.userData.box = { w: 1.6, d: 1.6 };
  return g;
}

export function hoverboard() {
  const g = new THREE.Group();
  const board = mesh(RB(0.5, 0.08, 1.4, 0.06), toon('#ff7bb8', { roughness: 0.5 })); board.position.y = 0.6; board.rotation.z = -0.2; board.rotation.x = -1.2; g.add(board);
  const strip = mesh(G.box(0.5, 0.02, 0.25), '#39ff88', { outline: false, castShadow: false }); strip.position.set(0, 0.64, 0.2); strip.rotation.z = -0.2; strip.rotation.x = -1.2; g.add(strip);
  const gl = mesh(G.cyl(0.2, 0.2, 0.02, 12), glow('#ff7bb8', 1.2), { outline: false, castShadow: false }); gl.position.set(0.05, 0.02, 0.1); g.add(gl);
  return g;
}

export function spinningTop() {
  const g = new THREE.Group();
  const top = new THREE.Group();
  const cone = mesh(G.cone(0.12, 0.18, 12), toon('#c9ced4', { roughness: 0.3, metalness: 0.6 }), { outline: false }); cone.rotation.x = Math.PI; cone.position.y = 0.09; top.add(cone);
  const disc = mesh(G.cyl(0.12, 0.05, 0.1, 12), toon('#c9ced4', { roughness: 0.3, metalness: 0.6 }), { outline: false }); disc.position.y = 0.22; top.add(disc);
  const stem = mesh(G.cyl(0.02, 0.02, 0.16, 6), toon('#c9ced4', { metalness: 0.6 }), { outline: false }); stem.position.y = 0.34; top.add(stem);
  g.add(top);
  g.userData.top = top;
  return g;
}

/** patrol drone with a searchlight */
export function patrolDrone(color = '#5ff0ff') {
  const g = new THREE.Group();
  const body = mesh(RB(0.6, 0.2, 0.6, 0.08), toon('#f4f6f8', { roughness: 0.35 })); g.add(body);
  const eye = mesh(G.sphere(0.08, 8), glow(color, 2), { outline: false }); eye.position.set(0, -0.05, 0.31); g.add(eye);
  const rotors = [];
  for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
    const arm = mesh(G.box(0.4, 0.05, 0.05), darkMetal(), { outline: false }); arm.position.set(x / 2, 0, z / 2); arm.rotation.y = Math.atan2(z, x); g.add(arm);
    const rotor = mesh(G.cyl(0.22, 0.22, 0.01, 12), '#9fe8ff', { outline: false, castShadow: false, extra: { transparent: true, opacity: 0.55 } }); rotor.position.set(x, 0.06, z); g.add(rotor); rotors.push(rotor);
  }
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = -1.7; g.add(beam);
  g.userData.rotors = rotors; g.userData.beam = beam;
  return g;
}

/** open-air cinema: screen, projector on a stump, log benches */
export function cinema(filmTitles = []) {
  const g = new THREE.Group();
  // screen with wooden frame
  const frame = mesh(RB(5.2, 3.2, 0.25, 0.08), toon('#ffffff', { map: woodTexture('#b77a44', '#7b4b27') }));
  frame.position.y = 2.2; g.add(frame);
  const screenTex = boardTexture({
    w: 640, h: 384, bg: '#101321', color: '#fff6e3', font: '800 44px Fredoka, Nunito, Arial', pad: 36, align: 'center',
    lines: [{ text: 'NOW SHOWING', color: '#ffd166', font: '800 52px Fredoka, Arial' }, '', { text: 'YASH’S FAVOURITES', font: '700 34px Nunito, Arial' }, { text: filmTitles.slice(0, 3).join(' · '), color: '#9fdcff', font: '600 22px Nunito, Arial' }, { text: filmTitles.slice(3, 6).join(' · '), color: '#9fdcff', font: '600 22px Nunito, Arial' }],
    draw: (x, w, h) => { x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 3; x.setLineDash([14, 10]); x.strokeRect(14, 14, w - 28, h - 28); x.setLineDash([]); for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(255,255,255,0.05)'; x.fillRect((i * 97) % w, (i * 53) % h, 2, 2); } },
  });
  const screen = mesh(G.box(4.7, 2.7, 0.06), toon('#ffffff', { map: screenTex, emissive: '#ffffff', emissiveMap: screenTex, emissiveIntensity: 0.35 }), { outline: false, castShadow: false });
  screen.position.set(0, 2.2, 0.14); g.add(screen);
  for (const s of [-1, 1]) { const leg = mesh(RB(0.24, 1.4, 0.24, 0.06), darkMetal()); leg.position.set(s * 2.2, 0.7, -0.05); g.add(leg); }
  // projector on a stump
  const stumpM = mesh(G.cyl(0.4, 0.48, 0.7, 12), toon('#ffffff', { map: woodTexture('#9a6a3f', '#5e3a1c') })); stumpM.position.set(0, 0.35, 3.6); g.add(stumpM);
  const proj = mesh(RB(0.5, 0.34, 0.6, 0.08), darkMetal()); proj.position.set(0, 0.9, 3.6); g.add(proj);
  const lensP = mesh(G.cyl(0.09, 0.11, 0.16, 12), glow('#fff2c9', 1.4), { outline: false }); lensP.rotation.x = Math.PI / 2; lensP.position.set(0, 0.92, 3.28); g.add(lensP);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xfff2c9, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const lightCone = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.08, 3.2, 12, 1, true), coneMat);
  lightCone.rotation.x = -(Math.PI / 2) + 0.32; lightCone.position.set(0, 1.55, 1.75); g.add(lightCone);
  // benches
  for (const [x, z, ry] of [[-1.2, 2.4, 0.12], [1.3, 2.6, -0.1]]) {
    const log = mesh(G.cyl(0.26, 0.26, 1.9, 10), toon('#ffffff', { map: woodTexture('#b77a44', '#7b4b27') }));
    log.rotation.z = Math.PI / 2; log.rotation.y = ry; log.position.set(x, 0.26, z); g.add(log);
  }
  // popcorn bucket
  const bucket = mesh(G.cyl(0.14, 0.1, 0.24, 10), toon('#ffffff', { map: boardTexture({ w: 64, h: 48, bg: '#ffffff', lines: [], draw: (x) => { x.fillStyle = '#e84b4b'; for (let i = 0; i < 4; i++) x.fillRect(i * 18, 0, 9, 48); } }) })); bucket.position.set(-1.1, 0.62, 2.35); g.add(bucket);
  for (let i = 0; i < 5; i++) { const pop = mesh(G.sphere(0.045, 6), '#fff6d9', { outline: false, castShadow: false }); pop.position.set(-1.1 + Math.sin(i * 2) * 0.07, 0.78 + (i % 2) * 0.04, 2.35 + Math.cos(i * 2) * 0.07); g.add(pop); }
  g.userData.holo = [];
  g.userData.screen = screen;
  g.userData.box = { w: 5.4, d: 1.0 };
  return g;
}

/** a small golden memory spark — touch it to hear a first-person note */
export function memorySpark() {
  const g = new THREE.Group();
  const core = mesh(G.sphere(0.11, 10), '#ffd88a', { outline: false, castShadow: false, extra: { emissive: '#ffc14f', emissiveIntensity: 2.2 } });
  core.position.y = 1.0;
  g.add(core);
  const ring = mesh(new THREE.TorusGeometry(0.2, 0.015, 6, 20), '#ffd88a', { outline: false, castShadow: false, extra: { emissive: '#ffc14f', emissiveIntensity: 1.2, transparent: true, opacity: 0.8 } });
  ring.position.y = 1.0;
  g.add(ring);
  const glowS = new THREE.Mesh(new THREE.CircleGeometry(0.34, 16), new THREE.MeshBasicMaterial({ color: 0xffd88a, transparent: true, opacity: 0.14, depthWrite: false }));
  glowS.rotation.x = -Math.PI / 2;
  glowS.position.y = 0.03;
  g.add(glowS);
  g.userData.core = core; g.userData.ring = ring;
  return g;
}

/** "42" towel sign for a bench */
export function towel() {
  const g = new THREE.Group();
  const t = mesh(RB(0.9, 0.06, 0.6, 0.02), toon('#ffffff', { map: boardTexture({ w: 128, h: 96, bg: '#5ec8ff', color: '#ffffff', font: '800 40px Fredoka, Arial', pad: 24, align: 'center', lines: ['42'], draw: (x) => { x.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 8; i++) x.fillRect(0, i * 12, 128, 4); } }) }), { outline: false });
  t.position.y = 0.6; g.add(t);
  return g;
}

/* ───────────── animation */
export function updateSciFi(S, t, dt, night, playerPos) {
  for (const h of S.holos) h.uniforms.uTime.value = t;
  if (S.globe) { S.globe.userData.globe.rotation.y = t * 0.4; S.globe.userData.wire.rotation.y = -t * 0.25; S.globe.userData.orbit.rotation.y = t * 0.9; S.globe.userData.orbit.rotation.x = Math.sin(t * 0.3) * 0.4; }
  if (S.dish) { S.dish.userData.head.rotation.y = Math.sin(t * 0.2) * 0.9; S.dish.userData.feed.material.emissiveIntensity = Math.sin(t * 4) > 0.5 ? 2 : 0.3; }
  for (const tp of S.teleporters) { tp.userData.rings[0].rotation.z = t * 0.8; tp.userData.rings[1].rotation.z = -t * 1.3; }
  if (S.car) S.car.userData.core.material.emissiveIntensity = 1.6 + Math.sin(t * 8) * 0.8;
  if (S.top) { S.top.userData.top.rotation.y = t * 14; S.top.userData.top.rotation.z = Math.sin(t * 2.3) * 0.06; }
  if (S.phoneBox) S.phoneBox.userData.lamp.material.emissiveIntensity = 0.5 + Math.sin(t * 2.5) * 0.5 + night * 0.8;
  if (S.cinema) S.cinema.userData.screen.material.emissiveIntensity = 0.3 + night * 0.9 + Math.sin(t * 24) * 0.03;
  for (const m of S.sparks || []) { m.userData.core.position.y = 1.0 + Math.sin(t * 2 + m.position.x) * 0.08; m.userData.ring.position.y = m.userData.core.position.y; m.userData.ring.rotation.x = t * 1.2; m.userData.ring.rotation.y = t * 0.9; m.userData.core.material.emissiveIntensity = 1.8 + Math.sin(t * 3 + m.position.z) * 0.6; }
  // rocket launch cycle
  if (S.rocketPad) {
    const R = S.rocketPad.userData;
    R.beacon.material.emissiveIntensity = Math.sin(t * 3) > 0 ? 1.8 : 0.2;
    if (R.launch > 0) {
      R.launch += dt;
      const u = R.launch;
      const h = u < 4 ? 60 * Math.pow(u / 4, 2.2) : Math.max(0, 60 * (1 - Math.pow((u - 4) / 4, 0.6)));
      R.rocket.position.y = 0.3 + h;
      R.rocket.rotation.y = u * 0.6;
      R.flame.visible = u < 4;
      R.flame.scale.set(1, 1 + Math.random() * 0.4, 1);
      if (u > 8.2) { R.launch = 0; R.rocket.position.y = 0.3; R.flame.visible = false; }
    }
  }
  // droid patrol loop
  if (S.droid) {
    const D = S.droid;
    D.userData.pathT = (D.userData.pathT || 0) + dt * 0.05;
    const a = D.userData.pathT * Math.PI * 2;
    const cx = D.userData.center.x, cz = D.userData.center.z, rx = D.userData.rad.x, rz = D.userData.rad.y;
    const nx = cx + Math.cos(a) * rx, nz = cz + Math.sin(a) * rz;
    D.rotation.y = Math.atan2(nx - D.position.x, nz - D.position.z);
    D.position.set(nx, 0, nz);
    D.userData.dome.rotation.y = Math.sin(t * 1.7) * 0.8;
    D.userData.eye.material.emissiveIntensity = 1.5 + Math.sin(t * 6) * 0.8;
  }
  // patrol drones: figure-8 paths
  S.drones.forEach((d, i) => {
    const u = t * 0.12 + i * 2.1;
    const c = d.userData.center;
    d.position.set(c.x + Math.sin(u) * 9, 5.5 + Math.sin(t * 0.9 + i) * 0.4, c.z + Math.sin(u * 2) * 5);
    d.rotation.y = -u;
    d.rotation.z = Math.sin(t * 1.3 + i) * 0.08;
    d.userData.rotors.forEach((r, k) => (r.rotation.y = t * (20 + k)));
    d.userData.beam.material.opacity = 0.06 + night * 0.12;
  });
}
