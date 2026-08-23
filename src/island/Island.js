import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, toon, C, G, grassTexture, woodTexture, roofTexture, boardTexture } from './materials.js';

const rnd = (() => { let s = 12345; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
const R = (a, b) => a + rnd() * (b - a);
export const RB = (w, h, d, r = 0.08, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2));

/* ───────────────────────── extra textures */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function hash(i) { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
let _stone, _sand, _plank;
export function stoneTexture() {
  if (_stone) return _stone;
  const [c, x] = canvas(512, 512);
  x.fillStyle = '#e6d6bc'; x.fillRect(0, 0, 512, 512);
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const hgt = 512 / rows;
    let px = (r % 2) * -40;
    while (px < 512) {
      const w = 70 + hash(r * 97 + px) * 60;
      const tone = 215 + hash(r * 13 + px * 7) * 35;
      x.fillStyle = `rgb(${tone | 0},${(tone * 0.9) | 0},${(tone * 0.75) | 0})`;
      x.beginPath(); x.roundRect(px + 3, r * hgt + 3, w - 6, hgt - 6, 10); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(px + 6, r * hgt + 6, w - 12, 6);
      px += w;
    }
  }
  _stone = new THREE.CanvasTexture(c); _stone.wrapS = _stone.wrapT = THREE.RepeatWrapping; _stone.colorSpace = THREE.SRGBColorSpace; _stone.anisotropy = 8;
  return _stone;
}
export function sandTexture() {
  if (_sand) return _sand;
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#e6cf9f'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(120,90,50,${0.05 + hash(i) * 0.12})`; x.fillRect(hash(i + 1) * 256, hash(i + 2) * 256, 2, 2); }
  _sand = new THREE.CanvasTexture(c); _sand.wrapS = _sand.wrapT = THREE.RepeatWrapping; _sand.colorSpace = THREE.SRGBColorSpace;
  return _sand;
}
export function plankTexture() {
  if (_plank) return _plank;
  _plank = woodTexture('#9a6a3f', '#5e3a1c');
  return _plank;
}

/* ───────────────────────── shapes */
function roundedRectShape(w, d, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** grass-topped platform slab with dirt sides; top face at y=0 */
export function platform(w, d, r, { height = 2.2, grass = true } = {}) {
  const g = new THREE.Group();
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, d, r), { depth: height, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 3, curveSegments: 12 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, -0.35, 0);
  const gt = grassTexture(); gt.repeat.set(1 / 3, 1 / 3);
  const top = new THREE.Mesh(geo, grass ? toon('#ffffff', { map: gt }) : toon(C.dirt));
  top.receiveShadow = true; top.castShadow = true;
  g.add(top);
  const skirtGeo = new THREE.ExtrudeGeometry(roundedRectShape(w - 0.2, d - 0.2, Math.max(r - 0.1, 0.5)), { depth: height - 0.2, bevelEnabled: false, curveSegments: 12 });
  skirtGeo.rotateX(Math.PI / 2);
  const dt = woodTexture('#8a5a3b', '#5a3a20');
  const skirt = new THREE.Mesh(skirtGeo, toon('#ffffff', { map: dt }));
  skirt.position.y = -0.6;
  skirt.receiveShadow = true;
  g.add(skirt);
  return g;
}

/* ───────────────────────── vegetation */
export function tree(type = 0, scale = 1) {
  const g = new THREE.Group();
  const trunkH = 1.5 * scale;
  const trunk = mesh(RB(0.6 * scale, trunkH, 0.6 * scale, 0.22), toon('#ffffff', { map: woodTexture('#8d5a33', '#5a3a20') }));
  trunk.position.y = trunkH / 2;
  g.add(trunk);
  const cols = [C.leaf1, C.leaf2, '#4e9e4a'];
  if (type === 0) {
    const sizes = [[2.4, 1.4], [2.0, 1.3], [1.4, 1.1]];
    let y = trunkH + 0.3;
    sizes.forEach(([s, h], i) => {
      const b = mesh(RB(s * scale, h * scale, s * scale, 0.5 * scale), cols[i % 3]);
      b.position.y = y + (h * scale) / 2 - 0.2;
      b.rotation.y = i * 0.3;
      g.add(b);
      y += h * scale - 0.25;
    });
  } else if (type === 1) {
    const b = mesh(RB(1.8 * scale, 3.0 * scale, 1.8 * scale, 0.6 * scale), cols[1]);
    b.position.y = trunkH + 1.3 * scale;
    g.add(b);
    const cap = mesh(RB(1.2 * scale, 1.0 * scale, 1.2 * scale, 0.45 * scale), cols[0]);
    cap.position.y = trunkH + 3.1 * scale;
    g.add(cap);
  } else {
    for (const [x, y, z, s] of [[0, 2.4, 0, 1.5], [0.8, 2.9, 0.4, 1.0], [-0.8, 2.8, -0.2, 0.95], [0.1, 3.5, -0.4, 0.9]]) {
      const b = mesh(G.sphere(s * scale, 12), cols[(x > 0 ? 1 : 0)]);
      b.position.set(x * scale, y * scale, z * scale);
      g.add(b);
    }
  }
  g.userData.collider = { r: 0.6 * scale };
  return g;
}

export function hedge(w = 2.4, h = 1.2, d = 1.2) {
  const g = new THREE.Group();
  const b = mesh(RB(w, h, d, 0.45), rnd() < 0.5 ? C.leaf2 : '#4e9e4a');
  b.position.y = h / 2;
  g.add(b);
  for (let i = 0; i < 3; i++) { const berry = mesh(G.sphere(0.08, 6), rnd() < 0.5 ? C.red : '#ffd166', { outline: false }); berry.position.set(R(-w / 2 + 0.2, w / 2 - 0.2), h * 0.8 + R(0, 0.2), R(-d / 2 + 0.2, d / 2 - 0.2)); g.add(berry); }
  g.userData.box = { w, d };
  return g;
}

export function bush(scale = 1) {
  const g = new THREE.Group();
  const b = mesh(RB(1.2 * scale, 0.9 * scale, 1.1 * scale, 0.42 * scale), rnd() < 0.5 ? C.leaf2 : C.leaf3);
  b.position.y = 0.42 * scale;
  b.rotation.y = R(0, 1);
  g.add(b);
  return g;
}

export function stump(scale = 1) {
  const g = new THREE.Group();
  const s = mesh(G.cyl(0.55 * scale, 0.65 * scale, 0.7 * scale, 12), toon('#ffffff', { map: woodTexture('#9a6a3f', '#5e3a1c') }));
  s.position.y = 0.35 * scale;
  g.add(s);
  const ringsTex = boardTexture({ w: 128, h: 128, bg: '#d9b07a', lines: [], draw: (x) => { for (let i = 6; i > 0; i--) { x.beginPath(); x.arc(64, 64, i * 9, 0, 7); x.strokeStyle = i % 2 ? '#b98a5a' : '#d9b07a'; x.lineWidth = 5; x.stroke(); } } });
  const top = mesh(G.cyl(0.54 * scale, 0.54 * scale, 0.04, 12), toon('#ffffff', { map: ringsTex }), { outline: false });
  top.position.y = 0.72 * scale;
  g.add(top);
  g.userData.collider = { r: 0.6 * scale };
  return g;
}

export function rock(scale = 1) {
  const g = new THREE.Group();
  const m = mesh(RB(1.0 * scale, 0.6 * scale, 0.8 * scale, 0.3 * scale), rnd() < 0.5 ? C.rock : C.rock2);
  m.rotation.y = R(0, Math.PI);
  m.position.y = 0.28 * scale;
  g.add(m);
  g.userData.collider = { r: 0.5 * scale };
  return g;
}

/** daisies: instanced petal rings + centres */
export function daisies(count, inside, bounds = [20, 14]) {
  const g = new THREE.Group();
  const petalParts = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.SphereGeometry(0.11, 8, 6);
    p.scale(1.5, 0.35, 0.8);
    const a = (i / 6) * Math.PI * 2;
    p.rotateY(-a);
    p.translate(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15);
    petalParts.push(p);
  }
  const petalGeo = BGU.mergeGeometries(petalParts);
  const petals = new THREE.InstancedMesh(petalGeo, toon('#ffffff'), count);
  const centers = new THREE.InstancedMesh(G.sphere(0.09, 8), toon('#ffd24d'), count);
  const stems = new THREE.InstancedMesh(G.cyl(0.035, 0.035, 0.5, 6), toon('#4e9e4a'), count);
  const m = new THREE.Matrix4();
  let placed = 0, tries = 0;
  while (placed < count && tries < count * 40) {
    tries++;
    const x = R(-bounds[0], bounds[0]), z = R(-bounds[1], bounds[1]);
    if (!inside(x, z)) continue;
    const s = R(0.8, 1.25), ry = R(0, Math.PI);
    m.makeRotationY(ry); m.scale(new THREE.Vector3(s, s, s)); m.setPosition(x, 0.55 * s, z);
    petals.setMatrixAt(placed, m);
    centers.setMatrixAt(placed, m);
    m.makeScale(1, s, 1); m.setPosition(x, 0.25 * s, z);
    stems.setMatrixAt(placed, m);
    placed++;
  }
  petals.count = centers.count = stems.count = placed;
  petals.instanceMatrix.needsUpdate = centers.instanceMatrix.needsUpdate = stems.instanceMatrix.needsUpdate = true;
  petals.castShadow = centers.castShadow = true;
  g.add(petals, centers, stems);
  return g;
}

export function grassTufts(count, inside, bounds = [20, 14]) {
  const geo = G.cone(0.16, 0.45, 4);
  const im = new THREE.InstancedMesh(geo, toon(C.grass2), count);
  const m = new THREE.Matrix4(); const e = new THREE.Euler();
  let placed = 0, tries = 0;
  while (placed < count && tries < count * 40) {
    tries++;
    const x = R(-bounds[0], bounds[0]), z = R(-bounds[1], bounds[1]);
    if (!inside(x, z)) continue;
    e.set(R(-0.25, 0.25), R(0, Math.PI), R(-0.25, 0.25));
    m.makeRotationFromEuler(e);
    const s = R(0.7, 1.4);
    m.scale(new THREE.Vector3(s, s, s));
    m.setPosition(x, 0.18 * s, z);
    im.setMatrixAt(placed++, m);
  }
  im.count = placed;
  im.instanceMatrix.needsUpdate = true;
  return im;
}

/* ───────────────────────── furniture & props */
export function fence(length) {
  const g = new THREE.Group();
  const n = Math.max(2, Math.round(length / 1.5) + 1);
  const step = length / (n - 1);
  const pt = woodTexture('#d9a86c', '#a87a4a');
  for (let i = 0; i < n; i++) {
    const p = mesh(RB(0.28, 1.0, 0.28, 0.1), toon('#ffffff', { map: pt }));
    p.position.set(-length / 2 + i * step, 0.5, 0);
    g.add(p);
    const cap = mesh(RB(0.34, 0.14, 0.34, 0.06), C.woodDark, { outline: false });
    cap.position.set(-length / 2 + i * step, 1.02, 0);
    g.add(cap);
  }
  for (const y of [0.4, 0.75]) {
    const rail = mesh(RB(length, 0.12, 0.1, 0.04), toon('#ffffff', { map: pt }));
    rail.position.y = y;
    g.add(rail);
  }
  g.userData.box = { w: length, d: 0.4 };
  return g;
}

/** sandy path ribbon through points */
export function path(points, width = 1.6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], 0, p[1])));
  const n = Math.max(8, Math.floor(curve.getLength() * 2));
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const nx = -tan.z, nz = tan.x;
    const w = width / 2 * (0.85 + 0.15 * Math.sin(t * 17));
    pos.push(p.x + nx * w, 0.035, p.z + nz * w, p.x - nx * w, 0.035, p.z - nz * w);
    uv.push(0, t * n * 0.4, 1, t * n * 0.4);
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, toon('#ffffff', { map: sandTexture(), roughness: 1, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}

export function lantern() {
  const g = new THREE.Group();
  const pt = woodTexture('#c98f57', '#8a5a3b');
  const post = mesh(RB(0.26, 1.5, 0.26, 0.08), toon('#ffffff', { map: pt }));
  post.position.y = 0.75;
  g.add(post);
  const cap = mesh(RB(0.52, 0.12, 0.52, 0.05), C.woodDark, { outline: false });
  cap.position.y = 1.98;
  g.add(cap);
  const lamp = mesh(RB(0.44, 0.46, 0.44, 0.08), '#ffe9a8', { extra: { emissive: '#ffc866', emissiveIntensity: 0.35 } });
  lamp.position.y = 1.68;
  g.add(lamp);
  const cage = mesh(RB(0.5, 0.06, 0.5, 0.02), C.woodDark, { outline: false });
  cage.position.y = 1.44;
  g.add(cage);
  g.userData.lamp = lamp;
  g.userData.light = null; // (real light added by the world for a few key lanterns only — keeps shader light count low)
  g.userData.collider = { r: 0.25 };
  return g;
}

export function bench() {
  const g = new THREE.Group();
  const pt = woodTexture('#d9a86c', '#a87a4a');
  const seat = mesh(RB(1.8, 0.16, 0.6, 0.06), toon('#ffffff', { map: pt }));
  seat.position.y = 0.5;
  g.add(seat);
  const back = mesh(RB(1.8, 0.5, 0.12, 0.05), toon('#ffffff', { map: pt }));
  back.position.set(0, 0.88, -0.25);
  g.add(back);
  for (const x of [-0.75, 0.75]) { const l = mesh(RB(0.16, 0.5, 0.5, 0.05), C.woodDark); l.position.set(x, 0.25, 0); g.add(l); }
  g.userData.box = { w: 2, d: 0.8 };
  return g;
}

export function picnicTable() {
  const g = new THREE.Group();
  const pt = woodTexture('#d9a86c', '#a87a4a');
  const top = mesh(RB(2.2, 0.16, 1.3, 0.06), toon('#ffffff', { map: pt }));
  top.position.y = 0.8;
  g.add(top);
  for (const [x, z] of [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]]) { const l = mesh(RB(0.14, 0.8, 0.14, 0.04), C.woodDark); l.position.set(x, 0.4, z); g.add(l); }
  const cloth = mesh(RB(1.0, 0.06, 1.4, 0.02), '#8fc9ef', { outline: false });
  cloth.position.set(0.6, 0.9, 0);
  g.add(cloth);
  const book = mesh(RB(0.5, 0.08, 0.38, 0.02), '#fff8ec'); book.position.set(-0.4, 0.92, 0.05); book.rotation.y = 0.3; g.add(book);
  const spine = mesh(RB(0.04, 0.1, 0.38, 0.01), C.leaf1, { outline: false }); spine.position.set(-0.4, 0.93, 0.05); spine.rotation.y = 0.3; g.add(spine);
  const cup = mesh(G.cyl(0.1, 0.08, 0.16, 10), '#ffffff'); cup.position.set(0.3, 0.98, -0.3); g.add(cup);
  const tea = mesh(G.cyl(0.085, 0.085, 0.02, 10), '#c78f4b', { outline: false }); tea.position.set(0.3, 1.06, -0.3); g.add(tea);
  for (const z of [-1.05, 1.05]) { const st = mesh(G.cyl(0.3, 0.32, 0.18, 12), toon('#ffffff', { map: pt })); st.position.set(0, 0.5, z); g.add(st); const leg = mesh(G.cyl(0.1, 0.12, 0.42, 8), C.woodDark); leg.position.set(0, 0.21, z); g.add(leg); }
  g.userData.box = { w: 2.6, d: 3.0 };
  return g;
}

export function barrel() {
  const g = new THREE.Group();
  const b = mesh(G.cyl(0.45, 0.4, 1.0, 14), toon('#ffffff', { map: woodTexture('#b07a48', '#7b4b27') }));
  b.position.y = 0.5;
  g.add(b);
  for (const y of [0.25, 0.75]) { const ring = mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 18), C.metal, { outline: false }); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); }
  g.userData.collider = { r: 0.5 };
  return g;
}

export function apple(scale = 1) {
  const g = new THREE.Group();
  const a = mesh(G.sphere(0.22 * scale, 10), C.red);
  a.position.y = 0.22 * scale;
  a.scale.y = 0.9;
  g.add(a);
  const stem = mesh(G.cyl(0.02, 0.02, 0.12, 5), C.woodDark, { outline: false });
  stem.position.y = 0.46 * scale;
  g.add(stem);
  const leaf = mesh(G.sphere(0.07, 6), C.leaf2, { outline: false });
  leaf.scale.set(1.6, 0.4, 0.8);
  leaf.position.set(0.08, 0.48 * scale, 0);
  g.add(leaf);
  return g;
}

export function well() {
  const g = new THREE.Group();
  const st = stoneTexture();
  const base = mesh(G.cyl(0.9, 0.95, 0.9, 14), toon('#ffffff', { map: st }));
  base.position.y = 0.45;
  g.add(base);
  const water = mesh(G.cyl(0.7, 0.7, 0.05, 14), C.water, { outline: false });
  water.position.y = 0.9;
  g.add(water);
  for (const s of [-1, 1]) { const post = mesh(RB(0.18, 1.6, 0.18, 0.05), C.woodLight); post.position.set(s * 0.75, 1.6, 0); g.add(post); }
  const beam = mesh(G.cyl(0.06, 0.06, 1.7, 8), C.woodDark, { outline: false }); beam.rotation.z = Math.PI / 2; beam.position.y = 2.1; g.add(beam);
  const roof = mesh(G.cone(1.3, 0.7, 4), C.roof); roof.rotation.y = Math.PI / 4; roof.position.y = 2.7; g.add(roof);
  const bucket = mesh(G.cyl(0.18, 0.14, 0.26, 10), C.woodLight); bucket.position.y = 1.5; g.add(bucket);
  const rope = mesh(G.cyl(0.015, 0.015, 0.5, 4), '#e0d2b4', { outline: false }); rope.position.y = 1.85; g.add(rope);
  g.userData.collider = { r: 1.0 };
  return g;
}

export function clockTower() {
  const g = new THREE.Group();
  const pt = woodTexture('#c98f57', '#8a5a3b');
  const base = mesh(RB(1.0, 0.4, 1.0, 0.1), toon('#ffffff', { map: stoneTexture() })); base.position.y = 0.2; g.add(base);
  const post = mesh(RB(0.5, 3.2, 0.5, 0.12), toon('#ffffff', { map: pt })); post.position.y = 2.0; g.add(post);
  const head = mesh(RB(1.3, 1.3, 0.7, 0.2), toon('#ffffff', { map: pt })); head.position.y = 3.9; g.add(head);
  const face = mesh(G.cyl(0.5, 0.5, 0.06, 24), '#fff4dc'); face.rotation.x = Math.PI / 2; face.position.set(0, 3.9, 0.37); g.add(face);
  const hands = new THREE.Group(); hands.position.set(0, 3.9, 0.41); g.add(hands);
  const hour = mesh(RB(0.06, 0.28, 0.02, 0.01), C.woodDark, { outline: false }); hour.position.y = 0.12; const hp = new THREE.Group(); hp.add(hour); hands.add(hp);
  const min = mesh(RB(0.05, 0.4, 0.02, 0.01), C.woodDark, { outline: false }); min.position.y = 0.18; const mp = new THREE.Group(); mp.add(min); hands.add(mp);
  const roof = mesh(G.cone(1.1, 0.8, 4), C.roof); roof.rotation.y = Math.PI / 4; roof.position.y = 4.9; g.add(roof);
  g.userData.hands = [hp, mp];
  g.userData.collider = { r: 0.7 };
  return g;
}

export function sign(text, color = '#f3d9a8') {
  const g = new THREE.Group();
  const post = mesh(RB(0.2, 1.4, 0.2, 0.06), C.woodLight); post.position.y = 0.7; g.add(post);
  const board = mesh(RB(1.6, 0.5, 0.12, 0.08), toon('#ffffff', { map: boardTexture({ w: 256, h: 80, bg: color, color: '#5a3a26', font: '800 40px Fredoka, Nunito, Arial', pad: 16, align: 'center', lines: [text] }) }));
  board.position.y = 1.3; g.add(board);
  g.userData.collider = { r: 0.2 };
  return g;
}

export function pond(rx = 2.6, rz = 2.2) {
  const g = new THREE.Group();
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = mesh(RB(0.75, 0.5, 0.55, 0.22), i % 2 ? '#e7dcc6' : '#d9cbb2');
    s.position.set(Math.cos(a) * (rx + 0.35), 0.22, Math.sin(a) * (rz + 0.35));
    s.rotation.y = -a;
    g.add(s);
  }
  g.userData.pond = { rx, rz };
  g.userData.collider = { r: Math.max(rx, rz) + 0.7 };
  return g;
}

export function lilyPad(scale = 1) {
  const g = new THREE.Group();
  const pad = mesh(G.cyl(0.4 * scale, 0.4 * scale, 0.06, 12), C.lily, { thickness: 0.025, castShadow: false });
  pad.position.y = 0.03;
  g.add(pad);
  if (rnd() < 0.6) { const fl = mesh(G.sphere(0.12 * scale, 8), C.flower1, { outline: false }); fl.position.set(0.1, 0.12, 0); g.add(fl); }
  return g;
}

export function reed() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const st = mesh(G.cyl(0.03, 0.04, 1.1 + R(0, 0.4), 5), '#6aa84f', { outline: false });
    st.position.set(R(-0.15, 0.15), 0.6, R(-0.15, 0.15)); st.rotation.z = R(-0.15, 0.15); g.add(st);
    const head = mesh(G.cyl(0.06, 0.06, 0.28, 6), '#8a5a3b', { outline: false }); head.position.set(st.position.x, 1.25, st.position.z); g.add(head);
  }
  return g;
}

export function bridge(length = 8, width = 3.2) {
  const g = new THREE.Group();
  const pt = woodTexture('#d9a86c', '#a87a4a');
  const deck = mesh(RB(width, 0.25, length, 0.08), toon('#ffffff', { map: pt }));
  deck.position.y = 0.05;
  g.add(deck);
  for (let i = 0; i < Math.floor(length / 0.7); i++) { const line = mesh(G.box(width - 0.3, 0.02, 0.04), C.woodDark, { outline: false, castShadow: false }); line.position.set(0, 0.19, -length / 2 + 0.35 + i * 0.7); g.add(line); }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= Math.floor(length / 2); i++) { const p = mesh(RB(0.26, 1.1, 0.26, 0.08), toon('#ffffff', { map: pt })); p.position.set(s * (width / 2 - 0.1), 0.6, -length / 2 + i * 2); g.add(p); const cap = mesh(RB(0.32, 0.12, 0.32, 0.05), C.woodDark, { outline: false }); cap.position.set(s * (width / 2 - 0.1), 1.18, -length / 2 + i * 2); g.add(cap); }
    const rail = mesh(RB(0.12, 0.12, length, 0.04), toon('#ffffff', { map: pt })); rail.position.set(s * (width / 2 - 0.1), 0.95, 0); g.add(rail);
  }
  return g;
}

/* ───────────────────────── big props */
export function house() {
  const g = new THREE.Group();
  const W = 9.5, D = 6.8, H = 3.4;
  const st = stoneTexture().clone(); st.needsUpdate = true; st.repeat.set(2.2, 1.2);
  const walls = mesh(RB(W, H, D, 0.18), toon('#ffffff', { map: st }));
  walls.position.y = H / 2;
  g.add(walls);
  const pt = woodTexture('#b77a44', '#7b4b27');
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) { const beam = mesh(RB(0.36, H + 0.1, 0.36, 0.08), toon('#ffffff', { map: pt })); beam.position.set(x, H / 2, z); g.add(beam); }
  const belt = mesh(RB(W + 0.3, 0.22, D + 0.3, 0.05), toon('#ffffff', { map: pt })); belt.position.y = H * 0.55; g.add(belt);
  const tri = new THREE.Shape();
  tri.moveTo(-W / 2 - 0.9, 0); tri.lineTo(W / 2 + 0.9, 0); tri.lineTo(0, 3.2); tri.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(tri, { depth: D + 1.6, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2 });
  roofGeo.translate(0, 0, -(D + 1.6) / 2);
  roofGeo.computeBoundingBox();
  const rt = roofTexture(); rt.repeat.set(1 / 1.3, 1 / 1.3);
  const roof = mesh(roofGeo, toon('#ffffff', { map: rt }));
  roof.position.y = H - 0.1;
  g.add(roof);
  const ridge = mesh(RB(0.7, 0.3, D + 1.9, 0.1), C.roofDark); ridge.position.y = H + 3.1; g.add(ridge);
  const dormer = mesh(RB(1.8, 1.4, 1.6, 0.1), toon('#ffffff', { map: st })); dormer.position.set(0, H + 1.0, D / 2 - 0.5); g.add(dormer);
  const dormerRoof = mesh(G.cone(1.45, 0.9, 4), C.roofDark); dormerRoof.rotation.y = Math.PI / 4; dormerRoof.position.set(0, H + 2.1, D / 2 - 0.5); g.add(dormerRoof);
  const dormerWin = mesh(RB(0.9, 0.7, 0.1, 0.06), C.window, { outline: false, extra: { emissive: '#ffe1a8', emissiveIntensity: 0 } }); dormerWin.position.set(0, H + 1.0, D / 2 + 0.32); g.add(dormerWin);
  g.userData.windows = [dormerWin];
  const ch = mesh(RB(1.0, 1.8, 1.0, 0.1), toon('#ffffff', { map: st })); ch.position.set(W * 0.25, H + 2.6, -D * 0.1); g.add(ch);
  const chCap = mesh(RB(1.2, 0.25, 1.2, 0.08), C.woodDark); chCap.position.set(W * 0.25, H + 3.55, -D * 0.1); g.add(chCap);
  const door = mesh(RB(1.5, 2.3, 0.25, 0.25), toon('#ffffff', { map: woodTexture('#b87b48', '#7b4b27') })); door.position.set(0, 1.15, D / 2 + 0.06); g.add(door);
  const doorFrame = mesh(RB(1.9, 2.6, 0.18, 0.2), toon('#ffffff', { map: pt })); doorFrame.position.set(0, 1.3, D / 2 - 0.02); g.add(doorFrame);
  const knob = mesh(G.sphere(0.08, 8), C.gold, { outline: false }); knob.position.set(0.45, 1.1, D / 2 + 0.22); g.add(knob);
  const steps = mesh(RB(2.4, 0.35, 1.3, 0.1), toon('#ffffff', { map: st })); steps.position.set(0, 0.17, D / 2 + 0.8); g.add(steps);
  g.userData.lights = []; g.userData.lamps = [];
  for (const sx of [-1, 1]) {
    const win = mesh(RB(1.5, 1.3, 0.16, 0.08), C.window, { outline: false, extra: { emissive: '#ffe1a8', emissiveIntensity: 0 } });
    win.position.set(sx * 3.0, 2.0, D / 2 + 0.06); g.add(win);
    g.userData.windows.push(win);
    const frame = mesh(RB(1.7, 1.5, 0.1, 0.06), toon('#ffffff', { map: pt })); frame.position.set(sx * 3.0, 2.0, D / 2 + 0.02); g.add(frame);
    const cross = mesh(G.box(0.08, 1.3, 0.18), C.woodLight, { outline: false }); cross.position.set(sx * 3.0, 2.0, D / 2 + 0.1); g.add(cross);
    const crossH = mesh(G.box(1.5, 0.08, 0.18), C.woodLight, { outline: false }); crossH.position.set(sx * 3.0, 2.0, D / 2 + 0.1); g.add(crossH);
    const fb = mesh(RB(1.6, 0.32, 0.4, 0.06), toon('#ffffff', { map: pt })); fb.position.set(sx * 3.0, 1.25, D / 2 + 0.3); g.add(fb);
    for (let i = 0; i < 3; i++) { const f = mesh(G.sphere(0.15, 8), [C.flower1, C.flower2, C.flower4][i], { outline: false }); f.position.set(sx * 3.0 - 0.5 + i * 0.5, 1.5, D / 2 + 0.32); g.add(f); }
    const sw = mesh(RB(0.16, 1.1, 1.3, 0.08), C.window, { outline: false, extra: { emissive: '#ffe1a8', emissiveIntensity: 0 } }); sw.position.set(sx * (W / 2 + 0.06), 2.0, -0.5); g.add(sw); g.userData.windows.push(sw);
    const pl = mesh(RB(0.34, 0.4, 0.34, 0.08), '#ffe9a8', { extra: { emissive: '#ffc866', emissiveIntensity: 0.15 } }); pl.position.set(sx * 1.35, 2.5, D / 2 + 0.25); g.add(pl);
    const plb = mesh(RB(0.4, 0.1, 0.4, 0.04), C.woodDark, { outline: false }); plb.position.set(sx * 1.35, 2.75, D / 2 + 0.25); g.add(plb);
    g.userData.lamps.push(pl);
    if (sx === 1) { const light = new THREE.PointLight(0xffc46b, 0, 9, 1.8); light.position.set(0, 2.6, D / 2 + 1.0); g.add(light); g.userData.lights.push(light); }
  }
  g.userData.box = { w: W + 0.5, d: D + 0.5 };
  return g;
}

export function campfire() {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = mesh(RB(0.5, 0.36, 0.4, 0.16), i % 2 ? C.rock : '#b8b1a5');
    s.position.set(Math.cos(a) * 1.05, 0.16, Math.sin(a) * 1.05);
    s.rotation.y = -a;
    g.add(s);
  }
  for (let i = 0; i < 3; i++) { const l = mesh(G.cyl(0.14, 0.14, 1.4, 7), toon('#ffffff', { map: woodTexture('#7b4b27', '#4a2a12') })); l.rotation.z = Math.PI / 2; l.rotation.y = (i / 3) * Math.PI; l.position.y = 0.22; g.add(l); }
  const flames = [];
  const cols = ['#ffb347', '#ff7a1a', '#ff4d1a'];
  for (let i = 0; i < 3; i++) {
    const f = mesh(G.cone(0.42 - i * 0.1, 1.1 - i * 0.2, 7), cols[i], { outline: false, castShadow: false, extra: { emissive: cols[i], emissiveIntensity: 0.9 } });
    f.position.y = 0.65 + i * 0.12;
    g.add(f); flames.push(f);
  }
  g.userData.flames = flames;
  const light = new THREE.PointLight(0xff8a3a, 0, 9, 1.6); light.position.y = 1.2; g.add(light);
  g.userData.light = light;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const seat = mesh(G.cyl(0.3, 0.3, 1.6, 10), toon('#ffffff', { map: woodTexture('#b77a44', '#7b4b27') }));
    seat.rotation.z = Math.PI / 2; seat.rotation.y = a + Math.PI / 2;
    seat.position.set(Math.cos(a) * 2.4, 0.3, Math.sin(a) * 2.4);
    g.add(seat);
  }
  g.userData.collider = { r: 1.3 };
  return g;
}

export function trophyStump() {
  const g = stump(1.3);
  const cup = new THREE.Group();
  const foot = mesh(G.cyl(0.3, 0.36, 0.12, 10), C.gold); foot.position.y = 0.06; cup.add(foot);
  const stem = mesh(G.cyl(0.08, 0.12, 0.3, 8), C.gold); stem.position.y = 0.27; cup.add(stem);
  const bowl = mesh(new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), C.gold); bowl.rotation.x = Math.PI; bowl.position.y = 0.82; cup.add(bowl);
  for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 10), C.gold, { outline: false }); h.position.set(s * 0.45, 0.68, 0); cup.add(h); }
  const star = mesh(G.sphere(0.1, 6), '#fff2a8', { outline: false, extra: { emissive: '#ffe27a', emissiveIntensity: 0.6 } }); star.position.y = 0.95; cup.add(star);
  cup.position.y = 0.96;
  g.add(cup);
  g.userData.cup = cup;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const pole = mesh(G.cyl(0.04, 0.04, 1.8, 5), C.woodLight, { outline: false }); pole.position.set(Math.cos(a) * 1.5, 0.9, Math.sin(a) * 1.5); g.add(pole);
    const flag = mesh(RB(0.02, 0.4, 0.6, 0.01), [C.flower1, C.flower2, C.shirt][i], { outline: false }); flag.position.set(Math.cos(a) * 1.5, 1.55, Math.sin(a) * 1.5 + 0.3); g.add(flag);
  }
  g.userData.collider = { r: 0.9 };
  return g;
}

export function mailbox() {
  const g = new THREE.Group();
  const post = mesh(RB(0.2, 1.2, 0.2, 0.06), C.woodLight); post.position.y = 0.6; g.add(post);
  const box = mesh(RB(0.7, 0.55, 1.0, 0.22), C.red); box.position.y = 1.45; g.add(box);
  const door = mesh(RB(0.5, 0.38, 0.06, 0.1), '#b83a3a'); door.position.set(0, 1.42, 0.52); g.add(door);
  const flag = mesh(RB(0.06, 0.35, 0.12, 0.02), C.flower2); flag.position.set(0.38, 1.7, 0.2); g.add(flag);
  g.userData.flag = flag;
  g.userData.collider = { r: 0.45 };
  return g;
}

export function cloud() {
  const g = new THREE.Group();
  const n = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const r = R(1.2, 2.4);
    const s = mesh(G.sphere(r, 10), C.cloud, { outline: false, castShadow: false, receiveShadow: false });
    s.position.set(i * 1.8 - (n * 1.8) / 2, R(-0.3, 0.5), R(-0.6, 0.6));
    s.scale.y = 0.6;
    g.add(s);
  }
  return g;
}

/** wooden cliff block (the tabletop frame) */
export function cliff(w, h, d, grassTop = false) {
  const g = new THREE.Group();
  const b = mesh(RB(w, h, d, 0.35), toon('#ffffff', { map: plankTexture() }), { thickness: 0.05 });
  b.position.y = h / 2;
  g.add(b);
  if (grassTop) { const top = mesh(RB(w - 0.4, 0.35, d - 0.4, 0.15), C.grass2, { outline: false }); top.position.y = h + 0.1; g.add(top); }
  return g;
}
