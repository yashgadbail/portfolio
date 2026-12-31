// The route board beyond the screen: the show is over, the road is not. It hangs over the road between two posts, so that nobody misses it, on an upright phone either.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, tex } from '../look.js';
import { clamp, rng } from '../noise.js';
import { piece } from './cinema-seat.js';

/** W, H: the board; LOW: how high its lower edge hangs over the road; N: bulbs; SPAN: from the middle of the road to a post */
const W = 3.3, H = 1.98, LOW = 3.05, N = 7, TOP = LOW + H + 0.10, OUT = 0.26, SPAN = 3.45, NARROW = 'extra-condensed';
/** the road after the show: what stands there, and how far it is from the board */
const ROUTE = [['Balloon', '50 m'], ['The stage', '90 m'], ['Sunflower valley', '180 m'], ['A secret', '? m']];
/** the painted front. glow: the same picture as the bulbs above light it */
function front(small) {
  const c = document.createElement('canvas'), k = small ? 0.6 : 1; c.width = Math.round(1350 * k); c.height = Math.round(810 * k); const g = c.getContext('2d'), R = rng(3480); g.scale(k, k);
  g.fillStyle = '#0a5a3a'; g.fillRect(0, 0, 1350, 810); for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(${R() > 0.5 ? '190,255,215' : '0,16,8'},${(0.02 + R() * 0.05).toFixed(3)})`; g.fillRect(0, i * 162, 1350, 162); }
  const cream = '#f5f1e2', sun = '#ffc42e'; g.strokeStyle = cream; g.lineWidth = 11; g.beginPath(); g.roundRect(30, 30, 1290, 750, 34); g.stroke(); g.textBaseline = 'alphabetic';
  const line = (t, x, y, size, weight, room, right) => { let s = size; do { g.font = `${weight} ${s}px Archivo, "Arial Narrow", sans-serif`; g.fontStretch = NARROW; s -= 2; } while (g.measureText(t).width > room); g.textAlign = right ? 'right' : 'left'; g.fillText(t, x, y); };
  // straight on, and what comes when: metres from where the board hangs
  g.fillStyle = sun; line('Not the end', 92, 232, 190, 800, 900); g.beginPath(); for (const [x, y] of [[1190, 72], [1272, 164], [1218, 164], [1218, 238], [1162, 238], [1162, 164], [1108, 164]]) g.lineTo(x, y); g.fill(); g.fillStyle = cream; g.fillRect(92, 274, 1166, 7);
  ROUTE.forEach(([name, far], i) => { const y = 392 + i * 116; line(name, 92, y, 122, 700, 800); line(far, 1258, y, 122, 700, 420, true); });
  // years of weather: the joints of the five boards, and paint that has come off along the grain
  g.globalCompositeOperation = 'multiply'; for (let i = 1; i < 5; i++) { g.fillStyle = 'rgba(30,14,8,0.85)'; g.fillRect(0, i * 162 - 2, 1350, 4); g.fillStyle = 'rgba(60,34,22,0.35)'; g.fillRect(0, i * 162 + 2, 1350, 5); }
  for (let i = 0; i < 420; i++) { const x = R() * 1350, y = R() * 810, l = 14 + R() * R() * 170; g.fillStyle = `rgba(70,46,32,${(0.10 + R() * 0.30).toFixed(3)})`; g.fillRect(x, y, l, 0.8 + R() * 1.6); } g.globalCompositeOperation = 'source-over';
  // what each bulb throws down the front
  const e = document.createElement('canvas'); e.width = c.width >> 1; e.height = c.height >> 1; const h = e.getContext('2d'); h.drawImage(c, 0, 0, e.width, e.height); h.globalCompositeOperation = 'multiply'; const L = document.createElement('canvas'); L.width = 270; L.height = 162; const o = L.getContext('2d'); o.fillStyle = '#17110c'; o.fillRect(0, 0, 270, 162); o.globalCompositeOperation = 'lighter';
  for (let i = 0; i < N; i++) { const x = 270 * (0.5 + (i - (N - 1) / 2) * 0.142), q = o.createRadialGradient(x, -4, 4, x, -4, 190); q.addColorStop(0, 'rgba(255,196,120,0.62)'); q.addColorStop(0.45, 'rgba(255,186,108,0.34)'); q.addColorStop(1, 'rgba(255,176,96,0)'); o.fillStyle = q; o.fillRect(0, 0, 270, 162); } h.drawImage(L, 0, 0, e.width, e.height);
  return [c, e].map((q) => { const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
}
/** o: its foot on the ground, yaw: which way it looks. bulbs: where the bulbs hang; night(k) turns their light up */
export async function board(o, yaw, ground, small) {
  await document.fonts?.load?.('800 100px Archivo').catch(() => 0);
  const root = new THREE.Group(); root.position.copy(o); root.rotation.y = yaw; root.updateMatrixWorld(true);
  const wood = paint(new THREE.MeshStandardMaterial({ map: tex('cinema_wood'), normalMap: tex('cinema_wood_n'), roughness: 0.78, color: new THREE.Color(0.80, 0.70, 0.60) }), { key: 'cintable' }), bits = [];
  // posts and beam as thick as the poles of the light bulbs are high; the board hangs from the beam on four irons
  for (const x of [-1, 1]) { const f = root.localToWorld(new THREE.Vector3(x * SPAN, 0, 0)), y = ground(f.x, f.z) - o.y - 0.4, up = TOP + 0.62; bits.push(piece(x * SPAN, (y + up) / 2, 0, 0.15, up - y, 0.15)); const b = piece(0, 0, 0, 0.07, 0.95, 0.07); b.rotateZ(x * 0.785); b.translate(x * (SPAN - 0.40), TOP + 0.10, 0); bits.push(b); }
  bits.push(piece(0, TOP + 0.50, 0, SPAN * 2 + 0.7, 0.16, 0.13)); for (let i = 0; i < 5; i++) bits.push(piece(0, LOW + H * (i + 0.5) / 5, 0, W, H / 5 - 0.004, 0.036)); bits.push(piece(0, TOP + 0.02, 0.09, W + 0.16, 0.028, 0.44)); for (const x of [-1.2, 0, 1.2]) bits.push(piece(x, TOP - 0.03, 0.08, 0.045, 0.06, 0.36));
  const body = new THREE.Mesh(mergeGeometries(bits), wood); body.castShadow = body.receiveShadow = true; root.add(body);
  { const iron = new THREE.Mesh(mergeGeometries([-1.35, 1.35].flatMap((x) => [-0.012, 0.05].map((z) => new THREE.CylinderGeometry(0.011, 0.011, 0.46, 8).translate(x, TOP + 0.24, z)))), new THREE.MeshStandardMaterial({ color: 0x24211d, metalness: 0.7, roughness: 0.5 })); iron.castShadow = true; root.add(iron); }
  const [map, glow] = front(small), mat = paint(new THREE.MeshStandardMaterial({ map, roughness: 0.62, emissive: new THREE.Color(1, 1, 1), emissiveMap: glow, emissiveIntensity: 0 }), { key: 'cinboard' }), face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat); face.position.set(0, LOW + H / 2, 0.0205); face.receiveShadow = true; root.add(face); root.updateMatrixWorld(true);
  return { root, posts: [-1, 1].map((x) => root.localToWorld(new THREE.Vector3(x * SPAN, 0, 0))), bulbs: Array.from({ length: N }, (_, i) => root.localToWorld(new THREE.Vector3((i - (N - 1) / 2) * 0.142 * W, TOP - 0.01, OUT))), night: (k) => { mat.emissiveIntensity = 0.10 + 2.1 * clamp(k, 0, 1); } };
}
