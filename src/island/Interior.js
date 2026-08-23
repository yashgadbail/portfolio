import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mesh, toon, C, G, woodTexture, plasterTexture, rugTexture, boardTexture } from './materials.js';

/**
 * Yash's home office — a dollhouse room (open front) with an AI / tech vibe.
 * Built in local coords (centre 0,0, x right, +z towards camera) then offset.
 */
export const ROOM = { w: 15, d: 11.5, h: 4.6 };

function screenTexture(kind) {
  if (kind === 'code') {
    return boardTexture({
      w: 512, h: 320, bg: '#0e1a2b', color: '#9fe8ff', font: '600 20px "JetBrains Mono", monospace', pad: 18,
      lines: [
        { text: '# agent.py — swarm-ollama', color: '#6b8aa8' },
        { text: 'from swarm import Agent, Swarm', color: '#c3e88d' },
        { text: '', color: '#fff' },
        { text: 'client = Swarm(base_url=OLLAMA)', color: '#9fe8ff' },
        { text: 'yash = Agent(', color: '#9fe8ff' },
        { text: '  name="Yash",', color: '#ffcb6b' },
        { text: '  instructions="do computer magic",', color: '#ffcb6b' },
        { text: '  tools=[research, automate, teach],', color: '#ffcb6b' },
        { text: ')', color: '#9fe8ff' },
        { text: 'client.run(yash, "build the future")', color: '#c792ea' },
        { text: '▌', color: '#ffffff' },
      ],
    });
  }
  // dashboard / neural net
  return boardTexture({
    w: 512, h: 320, bg: '#101826', color: '#ffffff', font: '700 22px Nunito, Arial', pad: 18,
    lines: [{ text: 'AI · Automation · AR/VR', color: '#ffd166' }],
    draw: (x, w, h) => {
      // graph
      x.strokeStyle = '#4fd1c5'; x.lineWidth = 3; x.beginPath();
      for (let i = 0; i <= 20; i++) { const px = 30 + (i / 20) * 300, py = 250 - Math.sin(i * 0.6) * 30 - i * 5; i ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.stroke();
      // bars
      for (let i = 0; i < 6; i++) { x.fillStyle = ['#ff7b9c', '#ffd166', '#4f7cff', '#39ff88', '#c77dff', '#ff9a1f'][i]; const bh = 40 + (i * 37) % 90; x.fillRect(360 + i * 22, 290 - bh, 16, bh); }
      // nodes
      x.fillStyle = '#4f7cff';
      for (let l = 0; l < 3; l++) for (let n = 0; n < 4; n++) { x.beginPath(); x.arc(380 + l * 50, 80 + n * 34, 7, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 1;
      for (let l = 0; l < 2; l++) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { x.beginPath(); x.moveTo(380 + l * 50, 80 + a * 34); x.lineTo(430 + l * 50, 80 + b * 34); x.stroke(); }
    },
  });
}

function whiteboardTexture() {
  return boardTexture({
    w: 768, h: 448, bg: '#fbfbf6', color: '#2b3a67', font: '700 30px Nunito, Arial', pad: 26,
    lines: [{ text: 'This week', color: '#d9603b', font: '800 34px Fredoka, Nunito, Arial' }, '☐ ship the RAG eval harness', '☐ GATE notes → blog', '☑ mentor session (Tue)', '☐ AR demo on Quest', { text: 'f(x) = σ(Wx + b)', color: '#4f7cff', font: '700 26px "JetBrains Mono", monospace' }],
    draw: (x, w, h) => {
      // neural net doodle on the right
      const X0 = 470, Y0 = 70;
      const layers = [3, 5, 5, 2];
      x.strokeStyle = '#9aa7c7'; x.lineWidth = 2;
      for (let l = 0; l < layers.length - 1; l++) for (let a = 0; a < layers[l]; a++) for (let b = 0; b < layers[l + 1]; b++) {
        x.beginPath(); x.moveTo(X0 + l * 80, Y0 + a * 60 + (5 - layers[l]) * 30); x.lineTo(X0 + (l + 1) * 80, Y0 + b * 60 + (5 - layers[l + 1]) * 30); x.stroke();
      }
      layers.forEach((n, l) => { for (let i = 0; i < n; i++) { x.fillStyle = ['#ff7b9c', '#4f7cff', '#4f7cff', '#39c96a'][l]; x.beginPath(); x.arc(X0 + l * 80, Y0 + i * 60 + (5 - n) * 30, 14, 0, 7); x.fill(); x.strokeStyle = '#2b3a67'; x.lineWidth = 2; x.stroke(); } });
      x.fillStyle = '#2b3a67'; x.font = '800 26px Nunito, Arial'; x.textAlign = 'center';
      x.fillText('ideas in → magic out', X0 + 120, 390);
      // marker tray
      x.fillStyle = '#d9d2c2'; x.fillRect(0, h - 18, w, 18);
      ['#e84b4b', '#4f7cff', '#39c96a', '#2b2b33'].forEach((c, i) => { x.fillStyle = c; x.fillRect(40 + i * 60, h - 14, 44, 9); });
    },
  });
}

function posterTexture(text, bg, color, sub) {
  return boardTexture({ w: 256, h: 340, bg, color, font: '800 72px Fredoka, Nunito, Arial', pad: 60, align: 'center', lines: [text, { text: sub, color, font: '700 22px Nunito, Arial' }], draw: (x, w, h) => { x.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < 12; i++) { x.beginPath(); x.arc((i * 83) % w, (i * 131) % h, 30 + (i % 3) * 20, 0, 7); x.fill(); } } });
}

function stickyTexture(text, bg) {
  return boardTexture({ w: 128, h: 128, bg, color: '#4a3b2a', font: '700 18px Nunito, Arial', pad: 14, lines: text.split('\n') });
}

export function buildInterior(scene, physics, origin, registerInteract) {
  const g = new THREE.Group();
  g.position.copy(origin);
  scene.add(g);
  const { w, d, h } = ROOM;
  const anim = { leds: [], robot: null, clock: null, lamps: [], drone: null, screens: [] };
  const O = origin;
  const addBox = (x, z, bw, bd) => physics.addBox(O.x + x, O.z + z, bw, bd, 'static');
  const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };

  // ── shell
  const floorTex = woodTexture('#caa06b', '#8b5a2b'); floorTex.repeat.set(4, 3);
  const floor = new THREE.Mesh(G.box(w, 0.3, d), toon('#ffffff', { map: floorTex }));
  floor.position.y = -0.15; floor.receiveShadow = true; g.add(floor);
  const plinth = new THREE.Mesh(G.box(w + 0.6, 0.5, d + 0.6), toon(C.dirt2));
  plinth.position.y = -0.55; g.add(plinth);
  const wallMat = toon('#ffffff', { map: plasterTexture('#f6ead8') });
  const back = mesh(G.box(w, h, 0.3), wallMat, { outline: false }); add(back, 0, h / 2, -d / 2);
  const left = mesh(G.box(0.3, h, d), wallMat, { outline: false }); add(left, -w / 2, h / 2, 0);
  const right = mesh(G.box(0.3, h, d), wallMat, { outline: false }); add(right, w / 2, h / 2, 0);
  // skirting
  for (const [x, z, bw, bd] of [[0, -d / 2 + 0.2, w, 0.1], [-w / 2 + 0.2, 0, 0.1, d], [w / 2 - 0.2, 0, 0.1, d]]) {
    const sk = mesh(G.box(bw, 0.25, bd), C.woodDark, { outline: false }); add(sk, x, 0.12, z);
  }
  // front low wall stub so the room reads as enclosed
  for (const s of [-1, 1]) { const stub = mesh(G.box(4.5, 1.1, 0.3), wallMat, { outline: false }); add(stub, s * (w / 2 - 2.25), 0.55, d / 2); const rail = mesh(G.box(4.5, 0.12, 0.4), C.woodDark, { outline: false }); add(rail, s * (w / 2 - 2.25), 1.12, d / 2); }
  addBox(0, -d / 2, w, 0.4); addBox(-w / 2, 0, 0.4, d); addBox(w / 2, 0, 0.4, d);
  addBox(-(w / 2 - 2.25), d / 2, 4.5, 0.4); addBox(w / 2 - 2.25, d / 2, 4.5, 0.4);
  // ceiling beam hint + rug
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3.8), toon('#ffffff', { map: rugTexture() }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(-1, 0.02, 1.6); rug.receiveShadow = true; g.add(rug);

  // window on back wall (left) with light
  const winFrame = mesh(G.box(3.2, 2.2, 0.2), C.woodLight); add(winFrame, -4.2, 2.6, -d / 2 + 0.2);
  const winGlass = mesh(G.box(2.9, 1.9, 0.1), toon('#cfefff', { emissive: '#bfe7ff', emissiveIntensity: 0.5 }), { outline: false }); add(winGlass, -4.2, 2.6, -d / 2 + 0.3);
  for (const o of [[0, 0, 0.06, 1.9, 0.12], [0, 0, 2.9, 0.06, 0.12]]) { const bar = mesh(G.box(o[2], o[3], o[4]), C.woodLight, { outline: false }); add(bar, -4.2, 2.6, -d / 2 + 0.36); }
  const winPoint = new THREE.PointLight(0xdff4ff, 6, 12, 1.8); winPoint.position.set(-4.2, 2.8, -d / 2 + 1.2); g.add(winPoint);
  // curtains
  for (const s of [-1, 1]) { const cur = mesh(G.box(0.5, 2.6, 0.15), '#ffb38a', { outline: false }); add(cur, -4.2 + s * 1.85, 2.5, -d / 2 + 0.4); }

  // ── whiteboard (→ skills)
  const wb = mesh(new RoundedBoxGeometry(4.2, 2.5, 0.12, 3, 0.04), toon('#ffffff', { map: whiteboardTexture() }), { outline: false });
  add(wb, 3.2, 2.6, -d / 2 + 0.25);
  const wbFrame = mesh(G.box(4.4, 2.7, 0.08), '#8fa3b8'); add(wbFrame, 3.2, 2.6, -d / 2 + 0.19);
  registerInteract('skills', 'Whiteboard — Skills & Experience', new THREE.Vector3(O.x + 3.2, 0, O.z - d / 2 + 1.6), 2.2);

  // ── desk along right wall (→ projects)
  const deskTex = woodTexture('#d9b482', '#a87a4a');
  const deskTop = mesh(new RoundedBoxGeometry(1.4, 0.12, 4.6, 2, 0.03), toon('#ffffff', { map: deskTex })); add(deskTop, w / 2 - 1.0, 1.0, -1.8);
  for (const z of [-3.9, 0.3]) { const leg = mesh(G.box(1.2, 0.95, 0.1), '#e9e4da'); add(leg, w / 2 - 1.0, 0.48, z); }
  addBox(w / 2 - 1.0, -1.8, 1.6, 4.8);
  // two monitors
  anim.screens = [];
  [['code', -2.7, -0.25], ['dash', -0.9, 0.25]].forEach(([kind, z, ry]) => {
    const mon = mesh(new RoundedBoxGeometry(1.5, 0.9, 0.06, 3, 0.04), C.dark); add(mon, w / 2 - 1.1, 1.72, z, Math.PI / 2 + ry);
    const scr = mesh(G.box(1.38, 0.78, 0.02), toon('#ffffff', { map: screenTexture(kind), emissive: '#ffffff', emissiveMap: screenTexture(kind), emissiveIntensity: 0.6 }), { outline: false, castShadow: false });
    add(scr, w / 2 - 1.15, 1.72, z, Math.PI / 2 + ry);
    anim.screens.push(scr);
    const stand = mesh(G.box(0.12, 0.55, 0.12), C.dark); add(stand, w / 2 - 1.0, 1.3, z);
    const foot = mesh(G.box(0.5, 0.04, 0.3), C.dark); add(foot, w / 2 - 1.0, 1.08, z);
  });
  const kb = mesh(new RoundedBoxGeometry(0.34, 0.05, 1.1, 2, 0.02), '#e9e4da'); add(kb, w / 2 - 1.45, 1.09, -1.8);
  const mouse = mesh(new RoundedBoxGeometry(0.16, 0.06, 0.24, 3, 0.03), '#e9e4da'); add(mouse, w / 2 - 1.5, 1.09, -0.9);
  const mug = mesh(G.cyl(0.12, 0.1, 0.26, 10), C.red); add(mug, w / 2 - 0.6, 1.19, 0.1);
  // PC tower with glowing LEDs
  const tower = mesh(new RoundedBoxGeometry(0.5, 1.0, 0.9, 3, 0.04), C.dark); add(tower, w / 2 - 0.8, 0.5, -4.3);
  for (let i = 0; i < 3; i++) { const led = mesh(G.box(0.06, 0.06, 0.04), '#39ff88', { outline: false, castShadow: false, extra: { emissive: '#39ff88', emissiveIntensity: 1.5 } }); add(led, w / 2 - 1.06, 0.75 - i * 0.15, -4.3); anim.leds.push({ m: led, speed: 2 + i }); }
  // VR headset on a stand
  const vrStand = mesh(G.cyl(0.05, 0.12, 0.5, 8), C.metal); add(vrStand, w / 2 - 0.7, 1.3, 1.0);
  const vr = mesh(new RoundedBoxGeometry(0.5, 0.26, 0.32, 3, 0.1), '#f2f2f2'); add(vr, w / 2 - 0.7, 1.65, 1.0, Math.PI / 2);
  const vrLens = mesh(G.box(0.42, 0.16, 0.02), '#1b2a44', { outline: false, castShadow: false, extra: { emissive: '#3a6bff', emissiveIntensity: 0.6 } }); add(vrLens, w / 2 - 0.88, 1.65, 1.0, Math.PI / 2);
  const vrStrap = mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 16), '#1f1f1f', { outline: false }); vrStrap.rotation.y = Math.PI / 2; add(vrStrap, w / 2 - 0.6, 1.65, 1.0);
  // robot buddy on the desk
  const robot = new THREE.Group();
  const rb = mesh(new RoundedBoxGeometry(0.42, 0.42, 0.36, 4, 0.12), '#f4f4f8'); rb.position.y = 0.35; robot.add(rb);
  const rface = mesh(G.box(0.3, 0.16, 0.02), '#0e1a2b', { outline: false, castShadow: false }); rface.position.set(0, 0.4, 0.19); robot.add(rface);
  const eyes = [];
  for (const s of [-1, 1]) { const e = mesh(G.box(0.06, 0.06, 0.02), '#4fd1ff', { outline: false, castShadow: false, extra: { emissive: '#4fd1ff', emissiveIntensity: 2 } }); e.position.set(s * 0.08, 0.41, 0.2); robot.add(e); eyes.push(e); }
  const antenna = mesh(G.cyl(0.02, 0.02, 0.2, 6), C.metal, { outline: false }); antenna.position.y = 0.65; robot.add(antenna);
  const tip = mesh(G.sphere(0.05, 8), '#ff5c8a', { outline: false, extra: { emissive: '#ff5c8a', emissiveIntensity: 1.5 } }); tip.position.y = 0.77; robot.add(tip);
  const rbase = mesh(G.cyl(0.18, 0.22, 0.12, 10), C.metal); rbase.position.y = 0.08; robot.add(rbase);
  add(robot, w / 2 - 0.8, 1.06, 1.9, -Math.PI / 2 - 0.4);
  anim.robot = { g: robot, eyes, tip };
  // desk chair (→ sit → projects)
  const chair = new THREE.Group();
  const seat = mesh(new RoundedBoxGeometry(0.8, 0.14, 0.8, 3, 0.05), '#2b2b33'); seat.position.y = 0.6; chair.add(seat);
  const backrest = mesh(new RoundedBoxGeometry(0.8, 0.9, 0.12, 3, 0.05), '#3a3a48'); backrest.position.set(0, 1.1, -0.36); chair.add(backrest);
  const post = mesh(G.cyl(0.05, 0.05, 0.5, 8), C.metal); post.position.y = 0.3; chair.add(post);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const spoke = mesh(G.box(0.05, 0.04, 0.45), C.metal, { outline: false }); spoke.position.set(Math.sin(a) * 0.22, 0.06, Math.cos(a) * 0.22); spoke.rotation.y = a; chair.add(spoke); }
  add(chair, w / 2 - 2.6, 0, -1.8, Math.PI / 2);
  registerInteract('projects', 'Sit at the PC — Projects', new THREE.Vector3(O.x + w / 2 - 2.6, 0, O.z - 1.8), 2.0, null, null, { sit: { x: O.x + w / 2 - 2.6, z: O.z - 1.8, y: 0.62, heading: Math.PI / 2 } });

  // ── server rack (right wall, front)
  const rack = mesh(new RoundedBoxGeometry(1.0, 2.6, 0.9, 3, 0.05), '#1f2430'); add(rack, w / 2 - 0.7, 1.3, 3.6);
  addBox(w / 2 - 0.7, 3.6, 1.2, 1.1);
  for (let r = 0; r < 6; r++) {
    const unit = mesh(G.box(0.86, 0.28, 0.04), '#2f3646', { outline: false }); add(unit, w / 2 - 1.2, 0.45 + r * 0.38, 3.6);
    for (let i = 0; i < 4; i++) { const led = mesh(G.box(0.05, 0.05, 0.03), i % 2 ? '#39ff88' : '#4fd1ff', { outline: false, castShadow: false, extra: { emissive: i % 2 ? '#39ff88' : '#4fd1ff', emissiveIntensity: 1.4 } }); add(led, w / 2 - 1.24, 0.45 + r * 0.38, 3.3 + i * 0.18); anim.leds.push({ m: led, speed: 1.5 + ((r * 4 + i) % 7) * 0.7 }); }
  }
  const rackLabel = mesh(G.box(0.6, 0.12, 0.02), '#ffd166', { outline: false, castShadow: false }); add(rackLabel, w / 2 - 1.22, 2.55, 3.6);
  // HAL-style eye on the rack (movie egg)
  const halRim = mesh(G.cyl(0.16, 0.16, 0.04, 20), '#2b2b33', { outline: false }); halRim.rotation.z = Math.PI / 2; add(halRim, w / 2 - 1.22, 1.25, 2.75);
  const halEye = mesh(G.cyl(0.11, 0.11, 0.05, 20), '#ff2a2a', { outline: false, castShadow: false, extra: { emissive: '#ff2a2a', emissiveIntensity: 2.2 } }); halEye.rotation.z = Math.PI / 2; add(halEye, w / 2 - 1.24, 1.25, 2.75);
  const halDot = mesh(G.cyl(0.04, 0.04, 0.06, 12), '#ffd166', { outline: false, castShadow: false, extra: { emissive: '#ffd166', emissiveIntensity: 2.5 } }); halDot.rotation.z = Math.PI / 2; add(halDot, w / 2 - 1.25, 1.25, 2.75);
  anim.leds.push({ m: halEye, speed: 0.7 });
  registerInteract('egg:hal', 'A calm red eye on the rack…', new THREE.Vector3(O.x + w / 2 - 2.2, 0, O.z + 2.75), 1.6, null, null, { line: '“I’m sorry, Yash. I’m afraid I can’t deploy that on a Friday.” 🔴' });
  // red pill / blue pill on the desk
  const pillR = mesh(new RoundedBoxGeometry(0.16, 0.07, 0.07, 2, 0.035), '#e84b4b', { outline: false }); add(pillR, w / 2 - 0.55, 1.1, -3.2, 0.4);
  const pillB = mesh(new RoundedBoxGeometry(0.16, 0.07, 0.07, 2, 0.035), '#4f7cff', { outline: false }); add(pillB, w / 2 - 0.75, 1.1, -3.1, -0.5);
  registerInteract('egg:pills', 'Two pills on the desk', new THREE.Vector3(O.x + w / 2 - 2.2, 0, O.z - 3.2), 1.5, null, null, { line: 'Red or blue? Yash picked chai. The simulation continues. 💊' });
  // TARS-style slab robot by the rack
  const tars = new THREE.Group();
  const slab = mesh(new RoundedBoxGeometry(0.34, 1.5, 0.16, 3, 0.03), toon('#9aa3ad', { roughness: 0.35, metalness: 0.5 })); slab.position.y = 0.75; tars.add(slab);
  const slab2 = mesh(new RoundedBoxGeometry(0.34, 1.5, 0.16, 3, 0.03), toon('#9aa3ad', { roughness: 0.35, metalness: 0.5 })); slab2.position.set(0.36, 0.75, 0.04); slab2.rotation.y = 0.08; tars.add(slab2);
  const tScreen = mesh(G.box(0.24, 0.22, 0.02), toon('#ffffff', { map: boardTexture({ w: 128, h: 112, bg: '#0e1a2b', color: '#9fe8ff', font: '700 16px "JetBrains Mono", monospace', pad: 10, lines: ['HUMOR  75%', 'HONESTY 90%', 'CHAI   100%'] }), emissive: '#9fe8ff', emissiveIntensity: 0.5 }), { outline: false, castShadow: false }); tScreen.position.set(0, 1.1, 0.09); tars.add(tScreen);
  add(tars, w / 2 - 2.2, 0, 4.9, -0.6);
  physics.addCircle(O.x + w / 2 - 2.2, O.z + 4.9, 0.35);
  registerInteract('egg:tars', 'A walking slab with a screen', new THREE.Vector3(O.x + w / 2 - 2.2, 0, O.z + 4.9), 1.6, null, null, { line: 'HUMOR setting: 75%. HONESTY: 90%. It would like you to know it is not a monolith. 🤖' });

  // ── bookshelf (left wall) → education
  const shelf = new THREE.Group();
  const shelfTex = woodTexture('#b98a5a', '#7b4b27');
  const sideL = mesh(G.box(0.08, 2.8, 1.0), toon('#ffffff', { map: shelfTex })); sideL.position.set(-1.4, 1.4, 0); shelf.add(sideL);
  const sideR = sideL.clone(); sideR.position.x = 1.4; shelf.add(sideR);
  const backB = mesh(G.box(2.8, 2.8, 0.06), toon('#ffffff', { map: shelfTex }), { outline: false }); backB.position.set(0, 1.4, -0.47); shelf.add(backB);
  const bookCols = ['#e84b4b', '#4f7cff', '#39c96a', '#ffd166', '#c77dff', '#ff9a1f', '#2b2b33', '#5cc3e8'];
  for (let r = 0; r < 4; r++) {
    const plank = mesh(G.box(2.8, 0.06, 1.0), toon('#ffffff', { map: shelfTex })); plank.position.set(0, 0.1 + r * 0.7, 0); shelf.add(plank);
    if (r < 3) {
      let x = -1.25;
      while (x < 1.1) {
        const bw = 0.12 + Math.random() * 0.14, bh = 0.4 + Math.random() * 0.2;
        const book = mesh(G.box(bw, bh, 0.7), bookCols[Math.floor(Math.random() * bookCols.length)], { outline: false });
        book.position.set(x + bw / 2, 0.13 + r * 0.7 + bh / 2, 0.05);
        book.rotation.z = Math.random() < 0.15 ? 0.25 : 0;
        shelf.add(book);
        x += bw + 0.03;
        if (Math.random() < 0.12) x += 0.3;
      }
    }
  }
  // top shelf: framed certificate + tiny trophy + plant
  const cert = mesh(new RoundedBoxGeometry(0.7, 0.5, 0.04, 2, 0.01), toon('#ffffff', { map: boardTexture({ w: 256, h: 180, bg: '#fff8e6', color: '#5a3a26', font: '800 30px Fredoka, Nunito, Arial', pad: 40, align: 'center', lines: ['GATE ’24', { text: 'CS & IT · AI & DS', font: '700 18px Nunito, Arial', color: '#8a6a52' }] }) }), { outline: false });
  cert.position.set(-0.7, 2.45, 0.1); cert.rotation.x = -0.12; shelf.add(cert);
  const tro = mesh(G.cyl(0.14, 0.1, 0.3, 8), C.gold, { outline: false }); tro.position.set(0.5, 2.35, 0.1); shelf.add(tro);
  const pot = mesh(G.cyl(0.14, 0.1, 0.22, 8), '#c96b4b'); pot.position.set(1.05, 2.31, 0.1); shelf.add(pot);
  const leafy = mesh(G.sphere(0.2, 8), C.leaf2, { outline: false }); leafy.position.set(1.05, 2.55, 0.1); shelf.add(leafy);
  add(shelf, -w / 2 + 0.6, 0, -2.2, Math.PI / 2);
  addBox(-w / 2 + 0.6, -2.2, 1.2, 3.0);
  registerInteract('education', 'Bookshelf — Education & Certifications', new THREE.Vector3(O.x - w / 2 + 1.8, 0, O.z - 2.2), 2.0);

  // ── bed (left wall, front) → sleep
  const bed = new THREE.Group();
  const frame = mesh(new RoundedBoxGeometry(2.0, 0.5, 3.2, 3, 0.08), toon('#ffffff', { map: woodTexture('#a87a4a') })); frame.position.y = 0.3; bed.add(frame);
  const mattress = mesh(new RoundedBoxGeometry(1.8, 0.3, 3.0, 3, 0.1), '#fff8ec'); mattress.position.y = 0.7; bed.add(mattress);
  const blanket = mesh(new RoundedBoxGeometry(1.84, 0.2, 1.9, 3, 0.08), '#5b8fd9'); blanket.position.set(0, 0.9, 0.55); bed.add(blanket);
  const pillow = mesh(new RoundedBoxGeometry(1.2, 0.22, 0.6, 3, 0.1), '#ffffff'); pillow.position.set(0, 0.95, -1.1); bed.add(pillow);
  const headboard = mesh(new RoundedBoxGeometry(2.0, 1.2, 0.12, 3, 0.05), toon('#ffffff', { map: woodTexture('#a87a4a') })); headboard.position.set(0, 0.9, -1.62); bed.add(headboard);
  add(bed, -w / 2 + 1.3, 0, 2.6, Math.PI / 2);
  addBox(-w / 2 + 1.3, 2.6, 3.4, 2.2);
  registerInteract('sleep', 'Bed — take a nap', new THREE.Vector3(O.x - w / 2 + 3.0, 0, O.z + 2.6), 1.8, null, null, { sleep: { x: O.x - w / 2 + 1.3 + 0.9, z: O.z + 2.6, y: 0.92, heading: Math.PI / 2 } });
  // bedside lamp (toggle)
  const nightstand = mesh(new RoundedBoxGeometry(0.6, 0.6, 0.6, 3, 0.04), toon('#ffffff', { map: woodTexture('#a87a4a') })); add(nightstand, -w / 2 + 0.5, 0.3, 4.6);
  const lampBase = mesh(G.cyl(0.1, 0.14, 0.3, 8), C.metal); add(lampBase, -w / 2 + 0.5, 0.75, 4.6);
  const shade = mesh(G.cone(0.26, 0.3, 10), '#ffe5b4', { extra: { emissive: '#ffd98a', emissiveIntensity: 0 } }); add(shade, -w / 2 + 0.5, 1.0, 4.6);
  const bedLight = new THREE.PointLight(0xffd08a, 0, 6, 1.8); bedLight.position.set(-w / 2 + 0.5, 1.1, 4.6); g.add(bedLight);
  anim.lamps.push({ shade, light: bedLight, on: false });

  // ── sofa + coffee table (centre) → sit / console → notes
  const sofa = new THREE.Group();
  const sBase = mesh(new RoundedBoxGeometry(3.0, 0.5, 1.2, 3, 0.12), C.sofa); sBase.position.y = 0.35; sofa.add(sBase);
  const sBack = mesh(new RoundedBoxGeometry(3.0, 0.8, 0.35, 3, 0.12), C.sofa); sBack.position.set(0, 0.85, -0.45); sofa.add(sBack);
  for (const s of [-1, 1]) { const arm = mesh(new RoundedBoxGeometry(0.35, 0.7, 1.2, 3, 0.1), '#4a7bc4'); arm.position.set(s * 1.35, 0.55, 0); sofa.add(arm); }
  for (const s of [-1, 1]) { const cushion = mesh(new RoundedBoxGeometry(1.2, 0.22, 0.9, 3, 0.08), '#6ea0e8'); cushion.position.set(s * 0.65, 0.68, 0.08); sofa.add(cushion); }
  const pillowA = mesh(new RoundedBoxGeometry(0.5, 0.5, 0.18, 3, 0.08), C.flower2); pillowA.position.set(-0.9, 1.0, -0.2); pillowA.rotation.z = 0.2; sofa.add(pillowA);
  add(sofa, -1, 0, -0.2, 0);
  addBox(-1, -0.2, 3.2, 1.4);
  registerInteract('sofa', 'Sofa — sit down', new THREE.Vector3(O.x - 1, 0, O.z + 0.9), 1.6, null, null, { sit: { x: O.x - 1 + 0.65, z: O.z - 0.1, y: 0.6, heading: 0 } });
  const table = mesh(new RoundedBoxGeometry(1.6, 0.1, 0.8, 3, 0.04), toon('#ffffff', { map: woodTexture('#d9b482', '#a87a4a') })); add(table, -1, 0.5, 1.6);
  for (const [x, z] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) { const l = mesh(G.box(0.08, 0.45, 0.08), C.woodDark); add(l, -1 + x, 0.23, 1.6 + z); }
  addBox(-1, 1.6, 1.7, 0.9);
  // handheld console + laptop on table
  const console_ = mesh(new RoundedBoxGeometry(0.5, 0.05, 0.22, 3, 0.02), '#e84b4b'); add(console_, -1.4, 0.58, 1.55, 0.3);
  const cscr = mesh(G.box(0.28, 0.02, 0.16), '#39c96a', { outline: false, castShadow: false, extra: { emissive: '#39c96a', emissiveIntensity: 0.8 } }); add(cscr, -1.4, 0.61, 1.55, 0.3);
  const laptopBase = mesh(new RoundedBoxGeometry(0.7, 0.04, 0.5, 2, 0.02), '#d0d4da'); add(laptopBase, -0.45, 0.57, 1.6, -0.4);
  const laptopLid = mesh(new RoundedBoxGeometry(0.7, 0.46, 0.03, 2, 0.02), '#d0d4da'); laptopLid.rotation.x = -0.35; add(laptopLid, -0.45 - Math.sin(-0.4) * 0.23, 0.78, 1.6 - Math.cos(-0.4) * 0.23, -0.4);
  const laptopScr = mesh(G.box(0.62, 0.38, 0.01), '#9fe8ff', { outline: false, castShadow: false, extra: { emissive: '#6fd6ff', emissiveIntensity: 0.5 } }); laptopScr.rotation.x = -0.35; add(laptopScr, -0.45 - Math.sin(-0.4) * 0.21, 0.78, 1.6 - Math.cos(-0.4) * 0.21 + 0.02, -0.4);

  // ── kitchenette + fridge (back-left corner) → notes
  const counter = mesh(new RoundedBoxGeometry(3.0, 0.9, 0.8, 3, 0.04), '#e9e4da'); add(counter, -w / 2 + 2.9, 0.45, -d / 2 + 0.7);
  const counterTop = mesh(G.box(3.1, 0.08, 0.9), '#c9c2b6'); add(counterTop, -w / 2 + 2.9, 0.92, -d / 2 + 0.7);
  addBox(-w / 2 + 2.9, -d / 2 + 0.7, 3.2, 1.0);
  const kettle = mesh(G.cyl(0.14, 0.18, 0.3, 10), '#f0f0f0'); add(kettle, -w / 2 + 2.0, 1.1, -d / 2 + 0.7);
  const plant2 = mesh(G.cyl(0.16, 0.12, 0.26, 8), '#c96b4b'); add(plant2, -w / 2 + 3.9, 1.08, -d / 2 + 0.7);
  const plantLeaf = mesh(G.sphere(0.26, 8), C.leaf1, { outline: false }); add(plantLeaf, -w / 2 + 3.9, 1.38, -d / 2 + 0.7);
  const fridge = mesh(new RoundedBoxGeometry(1.1, 2.3, 0.9, 3, 0.08), '#f4f6f8'); add(fridge, -w / 2 + 0.75, 1.15, -d / 2 + 0.75);
  const fridgeLine = mesh(G.box(1.1, 0.04, 0.92), '#c9ced4', { outline: false }); add(fridgeLine, -w / 2 + 0.75, 1.5, -d / 2 + 0.75);
  const handle = mesh(G.box(0.06, 0.6, 0.06), C.metalLight, { outline: false }); add(handle, -w / 2 + 1.2, 1.0, -d / 2 + 1.23);
  addBox(-w / 2 + 0.75, -d / 2 + 0.75, 1.3, 1.1);
  const notes = [['Tap To\nSmile ✦', '#ffe28a'], ['Swag Of\nIndia 🌱', '#bdf2c4'], ['buy\nchai ☕', '#ffc9d6'], ['call\nmom ♥', '#cfe3ff']];
  notes.forEach(([t, bg], i) => { const n = mesh(G.box(0.34, 0.34, 0.02), toon('#ffffff', { map: stickyTexture(t, bg) }), { outline: false, castShadow: false }); add(n, -w / 2 + 0.45 + (i % 2) * 0.45, 1.95 - Math.floor(i / 2) * 0.42, -d / 2 + 1.22, (i % 2 ? -1 : 1) * 0.06); });
  registerInteract('notes', 'Fridge notes — Community & fun', new THREE.Vector3(O.x - w / 2 + 0.75, 0, O.z - d / 2 + 2.0), 1.8);

  // ── portrait frame near the door → about
  const portrait = mesh(new RoundedBoxGeometry(1.3, 1.6, 0.08, 3, 0.03), C.woodLight); add(portrait, w / 2 - 0.22, 2.6, 4.2, -Math.PI / 2);
  const portraitImg = mesh(G.box(1.1, 1.4, 0.02), toon('#ffffff', { map: boardTexture({ w: 220, h: 280, bg: '#ffe9c4', color: '#5a3a26', font: '800 26px Fredoka, Nunito, Arial', pad: 30, align: 'center', lines: ['', '', '', '', '', 'YASH', { text: 'research guy', font: '700 18px Nunito, Arial' }, { text: 'who codes', font: '700 18px Nunito, Arial' }], draw: (x) => { x.fillStyle = '#f3c9a6'; x.beginPath(); x.arc(110, 90, 48, 0, 7); x.fill(); x.fillStyle = '#3d2616'; x.beginPath(); x.arc(110, 68, 50, Math.PI, 0); x.fill(); x.strokeStyle = '#2b2b33'; x.lineWidth = 4; x.beginPath(); x.arc(92, 96, 13, 0, 7); x.stroke(); x.beginPath(); x.arc(128, 96, 13, 0, 7); x.stroke(); x.fillStyle = '#4f7cff'; x.fillRect(62, 140, 96, 50); } }) }), { outline: false, castShadow: false });
  add(portraitImg, w / 2 - 0.27, 2.6, 4.2, -Math.PI / 2);
  registerInteract('about', 'Portrait — About me', new THREE.Vector3(O.x + w / 2 - 1.6, 0, O.z + 4.2), 1.8);

  // ── posters
  const posterA = mesh(G.box(1.2, 1.6, 0.03), toon('#ffffff', { map: posterTexture('AI', '#4f7cff', '#ffffff', 'computer magic') }), { outline: false, castShadow: false }); add(posterA, -1.0, 3.0, -d / 2 + 0.17);
  const posterB = mesh(G.box(1.2, 1.6, 0.03), toon('#ffffff', { map: posterTexture('AR', '#ff7b9c', '#ffffff', 'VR · XR · fun') }), { outline: false, castShadow: false }); add(posterB, 0.5, 3.0, -d / 2 + 0.17);
  // wall clock (moving hands)
  const clockFace = mesh(G.cyl(0.45, 0.45, 0.06, 24), '#ffffff'); add(clockFace, -w / 2 + 0.2, 3.6, 0.2); clockFace.rotation.z = Math.PI / 2;
  const hourHand = mesh(G.box(0.05, 0.25, 0.02), '#2b2b33', { outline: false, castShadow: false }); const minHand = mesh(G.box(0.04, 0.36, 0.02), '#2b2b33', { outline: false, castShadow: false }); const secHand = mesh(G.box(0.02, 0.38, 0.02), '#e84b4b', { outline: false, castShadow: false });
  const clockG = new THREE.Group(); clockG.position.set(-w / 2 + 0.26, 3.6, 0.2); clockG.rotation.y = Math.PI / 2; g.add(clockG);
  for (const hnd of [hourHand, minHand, secHand]) { const piv = new THREE.Group(); hnd.position.y = hnd.geometry.parameters.height / 2 - 0.04; piv.add(hnd); clockG.add(piv); anim.clock = anim.clock || []; anim.clock.push(piv); }
  // standing lamp (toggle) near sofa
  const slBase = mesh(G.cyl(0.22, 0.26, 0.08, 12), C.metal); add(slBase, 1.2, 0.04, -0.6);
  const slPole = mesh(G.cyl(0.04, 0.04, 2.4, 8), C.metal); add(slPole, 1.2, 1.24, -0.6);
  const slShade = mesh(G.cyl(0.28, 0.36, 0.5, 12, 1, true), '#ffe5b4', { extra: { side: THREE.DoubleSide, emissive: '#ffd98a', emissiveIntensity: 0 } }); add(slShade, 1.2, 2.5, -0.6);
  const slLight = new THREE.PointLight(0xffd08a, 0, 9, 1.8); slLight.position.set(1.2, 2.3, -0.6); g.add(slLight);
  anim.lamps.push({ shade: slShade, light: slLight, on: false });
  physics.addCircle(O.x + 1.2, O.z - 0.6, 0.3);
  registerInteract('lampIn', 'Lamp — switch', new THREE.Vector3(O.x + 1.2, 0, O.z - 0.6), 1.6, () => { for (const l of anim.lamps) { l.on = !l.on; } });
  // drone hovering
  const drone = new THREE.Group();
  const dBody = mesh(new RoundedBoxGeometry(0.4, 0.12, 0.4, 3, 0.05), '#f2f2f2'); drone.add(dBody);
  for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) { const arm = mesh(G.box(0.3, 0.04, 0.04), '#2b2b33', { outline: false }); arm.position.set(x / 2, 0, z / 2); arm.rotation.y = Math.atan2(z, x); drone.add(arm); const rotor = mesh(G.cyl(0.16, 0.16, 0.01, 10), '#9fe8ff', { outline: false, castShadow: false, extra: { transparent: true, opacity: 0.6 } }); rotor.position.set(x, 0.04, z); drone.add(rotor); }
  const dEye = mesh(G.sphere(0.05, 8), '#ff5c8a', { outline: false, extra: { emissive: '#ff5c8a', emissiveIntensity: 1.5 } }); dEye.position.set(0, -0.02, 0.21); drone.add(dEye);
  add(drone, 2.5, 3.2, 2.0);
  anim.drone = drone;
  // plant in the corner + door mat (exit)
  const bigPot = mesh(G.cyl(0.32, 0.26, 0.5, 10), '#c96b4b'); add(bigPot, w / 2 - 0.6, 0.25, -4.9);
  for (let i = 0; i < 5; i++) { const lf = mesh(G.sphere(0.28, 8), i % 2 ? C.leaf1 : C.leaf2, { outline: false }); lf.position.set(w / 2 - 0.6 + Math.sin(i * 1.3) * 0.3, 0.8 + i * 0.18, -4.9 + Math.cos(i * 1.3) * 0.3); lf.scale.set(1, 0.7, 1); g.add(lf); }
  const mat_ = mesh(G.box(1.4, 0.04, 0.9), '#b98a5a', { outline: false, castShadow: false }); add(mat_, 3.0, 0.03, d / 2 - 0.6);
  const matTxt = mesh(G.box(1.0, 0.01, 0.5), toon('#ffffff', { map: boardTexture({ w: 256, h: 128, bg: '#b98a5a', color: '#5a3a26', font: '800 44px Fredoka, Nunito, Arial', pad: 36, align: 'center', lines: ['EXIT ↓'] }) }), { outline: false, castShadow: false }); add(matTxt, 3.0, 0.06, d / 2 - 0.6);
  registerInteract('exit', 'Door mat — go outside', new THREE.Vector3(O.x + 3.0, 0, O.z + d / 2 - 0.6), 1.6);

  return { group: g, anim, entry: new THREE.Vector3(O.x + 3.0, 0, O.z + d / 2 - 1.8) };
}

export function updateInterior(anim, t, dt, night) {
  for (const l of anim.leds) l.m.material.emissiveIntensity = 0.4 + (Math.sin(t * l.speed) > 0.2 ? 1.4 : 0);
  if (anim.robot) {
    anim.robot.g.position.y = 1.06 + Math.sin(t * 2) * 0.03;
    anim.robot.g.rotation.y = -Math.PI / 2 - 0.4 + Math.sin(t * 0.7) * 0.35;
    const blink = Math.sin(t * 3.1) > 0.92 ? 0.15 : 1;
    for (const e of anim.robot.eyes) e.scale.y = blink;
    anim.robot.tip.material.emissiveIntensity = 1 + Math.sin(t * 4) * 0.8;
  }
  if (anim.clock) {
    const now = new Date();
    anim.clock[0].rotation.z = -((now.getHours() % 12) / 12 + now.getMinutes() / 720) * Math.PI * 2;
    anim.clock[1].rotation.z = -(now.getMinutes() / 60) * Math.PI * 2;
    anim.clock[2].rotation.z = -(now.getSeconds() / 60) * Math.PI * 2;
  }
  for (const l of anim.lamps) {
    const target = l.on ? 1 : 0;
    l.shade.material.emissiveIntensity += (target * 1.2 - l.shade.material.emissiveIntensity) * Math.min(1, dt * 6);
    l.light.intensity += (target * (10 + night * 14) - l.light.intensity) * Math.min(1, dt * 6);
  }
  if (anim.drone) {
    anim.drone.position.y = 3.2 + Math.sin(t * 1.3) * 0.15;
    anim.drone.position.x = 2.5 + Math.sin(t * 0.4) * 1.2;
    anim.drone.position.z = 2.0 + Math.cos(t * 0.5) * 0.8;
    anim.drone.rotation.y = t * 0.3;
    anim.drone.rotation.z = Math.sin(t * 0.4) * 0.15;
  }
  for (const s of anim.screens) s.material.emissiveIntensity = 0.5 + night * 0.8;
}
