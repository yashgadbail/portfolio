import * as THREE from 'three';

/** Cozy palette */
export const C = {
  grass: '#79c256', grass2: '#63ad45', dirt: '#8a5a3b', dirt2: '#6e4529', rock: '#a9a49a', rock2: '#8d877b',
  path: '#e2cfa8', wood: '#b77a44', woodDark: '#7b4b27', woodLight: '#d9a86c',
  wall: '#fff2da', roof: '#d95f3b', roofDark: '#b94a2c', door: '#8a4b23', window: '#9fdcf2', chimney: '#9b5a3b',
  trunk: '#8d5a33', leaf1: '#3f9d5a', leaf2: '#63b86a', leaf3: '#9ccc62', leaf4: '#f2a65a',
  water: '#5cc3e8', waterDeep: '#3ea2cc', foam: '#ffffff', lily: '#4caf50',
  flower1: '#ff7b9c', flower2: '#ffd166', flower3: '#ffffff', flower4: '#c77dff',
  skin: '#f3c9a6', shirt: '#f7f4ee', pants: '#2b3350', hair: '#221612', shoe: '#3a2a20',
  duck: '#ffe04d', bill: '#ff9a1f', metal: '#6f7d8c', metalLight: '#b8c4d0', fire: '#ff7a1a',
  gold: '#f6c544', red: '#e84b4b', cream: '#fff6e3', brown: '#5a3a26', outline: '#3b2a22', lamp: '#fff1b0',
  cloud: '#ffffff', ball1: '#ff5c5c', ball2: '#ffffff', ball3: '#4f7cff',
  floor: '#c99a66', wallIn: '#f6ead8', rug: '#d96b5b', sofa: '#5b8fd9', screen: '#0e1a2b', dark: '#2b2b33',
};

/* ───────────────────────── canvas textures */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function hash(i) { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function tex(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const texCache = new Map();
export function grassTexture() {
  if (texCache.has('grass')) return texCache.get('grass');
  const [c, x] = canvas(512, 512);
  x.fillStyle = '#6fb84f'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const px = hash(i) * 512, py = hash(i + 9e3) * 512, l = 4 + hash(i + 2e4) * 10;
    const g = 150 + hash(i + 3e4) * 70, r = 80 + hash(i + 4e4) * 60;
    x.strokeStyle = `rgba(${r | 0},${g | 0},60,${0.25 + hash(i + 5e4) * 0.5})`;
    x.lineWidth = 1 + hash(i + 6e4) * 1.5;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (hash(i + 7e4) - 0.5) * 4, py - l); x.stroke();
  }
  // soft darker patches
  for (let i = 0; i < 40; i++) {
    const g = x.createRadialGradient(hash(i) * 512, hash(i + 99) * 512, 0, hash(i) * 512, hash(i + 99) * 512, 40 + hash(i + 7) * 60);
    g.addColorStop(0, 'rgba(40,110,30,0.18)'); g.addColorStop(1, 'rgba(40,110,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  }
  const t = tex(c, 1); texCache.set('grass', t); return t;
}
export function woodTexture(base = '#b77a44', dark = '#8b5a2b') {
  const k = 'wood' + base;
  if (texCache.has(k)) return texCache.get(k);
  const [c, x] = canvas(512, 512);
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  // planks
  for (let p = 0; p < 4; p++) {
    x.fillStyle = `rgba(0,0,0,${0.08 + p * 0.02})`;
    x.fillRect(0, p * 128, 512, 3);
  }
  // grain
  for (let i = 0; i < 260; i++) {
    const y = hash(i) * 512, len = 60 + hash(i + 1e3) * 300, sx = hash(i + 2e3) * 512;
    x.strokeStyle = `rgba(70,40,15,${0.08 + hash(i + 3e3) * 0.18})`;
    x.lineWidth = 1 + hash(i + 4e3) * 2;
    x.beginPath(); x.moveTo(sx, y);
    x.bezierCurveTo(sx + len * 0.3, y + (hash(i + 5e3) - 0.5) * 10, sx + len * 0.6, y + (hash(i + 6e3) - 0.5) * 10, sx + len, y);
    x.stroke();
  }
  x.fillStyle = dark; x.globalAlpha = 0.08;
  for (let i = 0; i < 30; i++) { x.beginPath(); x.ellipse(hash(i + 8e3) * 512, hash(i + 9e3) * 512, 4 + hash(i) * 6, 2 + hash(i + 1) * 3, 0, 0, 7); x.fill(); }
  x.globalAlpha = 1;
  const t = tex(c, 1); texCache.set(k, t); return t;
}
export function plasterTexture(base = '#fff2da') {
  const k = 'plaster' + base;
  if (texCache.has(k)) return texCache.get(k);
  const [c, x] = canvas(256, 256);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  const img = x.getImageData(0, 0, 256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const n = (hash(i) - 0.5) * 14; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
  x.putImageData(img, 0, 0);
  const t = tex(c, 1); texCache.set(k, t); return t;
}
export function roofTexture(base = '#d95f3b') {
  if (texCache.has('roof')) return texCache.get('roof');
  const [c, x] = canvas(256, 256);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 9; col++) {
      const ox = (row % 2) * 16, px = col * 32 + ox, py = row * 32;
      x.fillStyle = `rgba(0,0,0,${0.06 + hash(row * 31 + col) * 0.08})`;
      x.beginPath(); x.roundRect(px, py, 30, 30, 6); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.07)';
      x.fillRect(px + 2, py + 2, 26, 4);
    }
  }
  const t = tex(c, 1); texCache.set('roof', t); return t;
}
export function rugTexture() {
  if (texCache.has('rug')) return texCache.get('rug');
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#d96b5b'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#f2c9a0'; x.fillRect(16, 16, 224, 224);
  x.fillStyle = '#d96b5b'; x.fillRect(32, 32, 192, 192);
  x.fillStyle = '#f2c9a0';
  for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(128, 128, 80 - i * 14, 0, 7); x.lineWidth = 5; x.strokeStyle = i % 2 ? '#f2c9a0' : '#c75a4b'; x.stroke(); }
  const t = tex(c, 1); texCache.set('rug', t); return t;
}

/** generic "text on a board" texture */
export function boardTexture({ w = 512, h = 256, bg = '#ffffff', lines = [], color = '#333', font = '600 28px Nunito, Arial', pad = 24, align = 'left', draw = null }) {
  const [c, x] = canvas(w, h);
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  draw?.(x, w, h);
  x.fillStyle = color; x.font = font; x.textAlign = align; x.textBaseline = 'top';
  let y = pad;
  for (const l of lines) {
    const size = parseInt(font.match(/(\d+)px/)[1], 10);
    if (typeof l === 'object') { x.fillStyle = l.color || color; x.font = l.font || font; x.fillText(l.text, align === 'center' ? w / 2 : pad, y); y += (parseInt((l.font || font).match(/(\d+)px/)[1], 10)) * 1.35; x.fillStyle = color; x.font = font; }
    else { x.fillText(l, align === 'center' ? w / 2 : pad, y); y += size * 1.35; }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ───────────────────────── materials */
const cache = new Map();
/** Cached standard material by colour (+ optional extra props) */
export function toon(color, extra = {}) {
  const key = color + JSON.stringify(Object.keys(extra).length ? Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, v?.isTexture ? v.uuid : v])) : {});
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.0, ...extra });
  cache.set(key, m);
  return m;
}
export const mat = toon;

export const outlineMat = new THREE.MeshBasicMaterial({ color: C.outline, side: THREE.BackSide });

/**
 * Build a mesh + inverted-hull outline of constant world thickness.
 * Geometry should be centred on its origin (we scale the hull about the centre).
 */
export function mesh(geometry, color, { outline = true, thickness = 0.035, castShadow = true, receiveShadow = true, extra } = {}) {
  const m = new THREE.Mesh(geometry, typeof color === 'string' ? toon(color, extra) : color);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  if (outline) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const s = new THREE.Vector3();
    geometry.boundingBox.getSize(s);
    const o = new THREE.Mesh(geometry, outlineMat);
    o.scale.set(1 + (thickness * 2) / Math.max(s.x, 0.05), 1 + (thickness * 2) / Math.max(s.y, 0.05), 1 + (thickness * 2) / Math.max(s.z, 0.05));
    o.castShadow = false;
    o.receiveShadow = false;
    o.userData.outline = true;
    m.add(o);
  }
  return m;
}

/** Shared geometries */
export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  sphere: (r, s = 14) => new THREE.SphereGeometry(r, s, Math.max(8, Math.round(s * 0.75))),
  cyl: (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s),
  cone: (r, h, s = 8) => new THREE.ConeGeometry(r, h, s),
};
