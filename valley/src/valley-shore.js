// The new pieces of the valley: a jetty under blossom trees where the road meets the lake, a barrel that races him down to it, swans that come to whoever stops, and trees on the ridge on the way home.
import * as THREE from 'three';
import { SUN, paint, tex } from './look.js';
import { at, height, roadDist } from './land.js';
import { clamp, lerp, smooth, rng } from './noise.js';
import { Splash } from './worlds/jungle-splash.js';
import { merge } from './surprises-make.js';

const p = new THREE.Vector3(), q = new THREE.Vector3(), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** more trees of the kinds that stand there already: metre, metres to the right, size */
const TREES = { blossom: [[357, -12.5, 1.05], [417, -12.4, 1.2], [425, -9.8, 0.95], [1572, 12.5, 1.1], [1581, 16.5, 1.25], [1592, 11.5, 0.95]], oak: [[1611, 15, 1.1]] };
function plant(g) {
  for (const kind in TREES) { const s = g.flora.sets[kind], old = s.fill, L = TREES[kind].map(([m, side, k], i) => { at(m, side, p); g.way?.solids?.add(p.x, p.z, 0.42 * k); return [p.x, height(p.x, p.z) - 0.15, p.z, k, i * 2.4 + 0.7]; }), of = (v) => Math.floor(v / s.cell);
    s.fill = (R, x0, z0, c, push) => { old(R, x0, z0, c, push); for (const t of L) if (of(t[0]) === Math.round(x0 / c) && of(t[2]) === Math.round(z0 / c)) push(...t); }; for (const t of L) s.cells.delete(of(t[0]) * 4096 + of(t[2])); }
}

/** pockets in the sunflowers where meadow grows instead: metre, metres to the right, half length, half width. Right of the road the camera of the escape passes there; near the ridge a balloon stands on its ropes */
const POCKETS = [[529.5, 4.9, 8.4, 3.3], [3548, -13, 7.6, 7.6]];
function meadow(g) {
  const more = { grass: [190, 1, 0.03, (R) => 0.28 + 0.22 * R()], turf: [170, 1, 0.012, (R) => 0.095 + 0.075 * R()], daisy: [130, 0.14, 0.02, (R) => 0.9 + 0.6 * R()], poppy: [130, 0.05, 0.02, (R) => 0.9 + 0.5 * R()] };
  const L = POCKETS.map(([m, side, a, b]) => { at(m, side, p); const x0 = p.x, z0 = p.z, c = Math.cos(p.heading), n = Math.sin(p.heading); return { x: x0, z: z0, r: Math.max(a, b) + 1.6, hit: (x, z) => { const u = (x - x0) * -n - (z - z0) * c, w = (x - x0) * c - (z - z0) * n; return Math.hypot(u / a, w / (b + 0.3 * Math.sin(u * 1.3))) < 1; } }; });
  for (const k of ['sun', ...Object.keys(more)]) { const s = g.flora.sets[k], old = s.fill, m = more[k]; s.fill = (R, x0, z0, e, push) => { const o = L.find((q) => Math.hypot(x0 + e / 2 - q.x, z0 + e / 2 - q.z) < q.r + e); old(R, x0, z0, e, o && !m ? (x, y, z, ...v) => { if (!o.hit(x, z)) push(x, y, z, ...v); } : push); if (o && m) for (let i = 0; i < m[0]; i++) { const x = x0 + R() * e, z = z0 + R() * e, q = R(); if (q < m[1] && o.hit(x, z) && roadDist(x, z) > 2.3) push(x, height(x, z) - m[2], z, m[3](R), R() * 6.28, R() * 0.7); } };
    for (const o of L) for (let i = Math.floor((o.x - o.r) / s.cell); i <= Math.floor((o.x + o.r) / s.cell); i++) for (let j = Math.floor((o.z - o.r) / s.cell); j <= Math.floor((o.z + o.r) / s.cell); j++) s.cells.delete(i * 4096 + j); }
}

// ---------- wood: the same weathered boards as the fences; one strip of the picture for every piece
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function colour(g, f) { const P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) C.set(f(P.getX(i), P.getY(i), P.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g.index ? g.toNonIndexed() : g; }
/** a sawn board along x, its grain running with it */
function plank(len, h, w, R) { const g = new THREE.BoxGeometry(len, h, w, 1, 1, 1), P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, k = Math.floor(R() * 8), u0 = R(); for (let i = 0; i < P.count; i++) { const y = Math.abs(N.getY(i)) > 0.5, e = Math.abs(N.getX(i)) > 0.5, a = y ? P.getZ(i) / w : P.getY(i) / h; T.setXY(i, u0 + (P.getX(i) + (e ? P.getZ(i) * 0.2 : 0)) / 2.56, (k + 0.5 + a * 0.84 * (y ? 1 : Math.min(1, h / w * 1.6))) / 8); } return g; }
const wood = () => paint(new THREE.MeshStandardMaterial({ map: tex('fence'), normalMap: tex('fence_n'), roughness: 0.88, vertexColors: true }), { key: 'shorewood', color: '{ float l = dot(diffuseColor.rgb, vec3(0.30,0.55,0.15)); diffuseColor.rgb = pow(mix(diffuseColor.rgb, vec3(l)*vec3(1.05,1.0,0.90), 0.30), vec3(0.80))*1.55; }' });
/** a jetty along -z from the bank, its deck at y = 0; bed(z) is the ground below it, down to where the posts reach */
function jettyGeometry(len, level, bed) {
  const R = rng(31), L = [], w = 1.9; for (let z = 0.1, i = 0; z < len; i++) { const b = 0.19 + 0.05 * R(), g = plank(w + 0.10 * (R() - 0.5), 0.045, b, R); g.rotateY((R() - 0.5) * 0.022).rotateX((R() - 0.5) * 0.02).translate((R() - 0.5) * 0.05, -0.0225 + 0.006 * R(), -z - b / 2); const c = 0.80 + 0.36 * R(); L.push(colour(g, () => [c, c, c * 0.97])); z += b + 0.012 + 0.010 * R(); }
  for (const s of [-1, 1]) { for (let z = 0; z < len - 0.4; z += 3.1) L.push(colour(plank(Math.min(3.1, len - z), 0.17, 0.09, R).rotateY(Math.PI / 2).translate(s * 0.72, -0.13, -z - Math.min(3.1, len - z) / 2), () => [0.62, 0.61, 0.58])); }
  // the piles: dark and green where the water has been
  for (let z = 1.6, i = 0; z < len + 0.2; z += 2.75, i++) for (const s of [-1, 1]) { const top = z > len - 2.5 ? 0.72 : i % 2 ? 0.02 : 0.34, foot = Math.max(-5, bed(z)) - 0.5, h = top - foot, r = 0.085 + 0.015 * R(), g = new THREE.CylinderGeometry(r * 0.95, r * 1.05, h, 14, 14), T = g.attributes.uv, k = Math.floor(R() * 8); for (let j = 0; j < T.count; j++) T.setXY(j, T.getY(j) * h / 2.56, (k + 0.1 + 0.8 * Math.abs(T.getX(j) * 2 - 1)) / 8); g.rotateZ((R() - 0.5) * 0.05).translate(s * (w / 2 + r * 0.9), top - h / 2, -Math.min(z, len - 0.12)); L.push(colour(g, (x, y) => { const e = smooth(0.42, 0.10, y + level), m = lerp(0.86, 0.30, e); return [m, m * lerp(1, 1.10, e), m * lerp(0.97, 0.72, e)]; })); }
  return merge(L);
}
/** a barrel, 94 centimetres long: twenty staves with a belly, six iron hoops, two sunken heads. It lies on y = 0 and turns round x */
const RAD = 0.37, HALF = 0.47;
function barrelGeometry() {
  const R = rng(8), P = [], N = [], T = [], C = [], belly = (x) => RAD - 0.085 * (x / HALF) ** 2, a = V(), b = V(), c = V();
  const tri = (L, n, col) => { a.fromArray(L[0]); b.fromArray(L[1]).sub(a); c.fromArray(L[2]).sub(a); const f = b.cross(c).dot(n) < 0 ? [0, 2, 1] : [0, 1, 2]; for (const i of f) { const q = L[i]; P.push(q[0], q[1], q[2]); N.push(q[5] ?? n.x, q[6] ?? n.y, q[7] ?? n.z); T.push(q[3], q[4]); C.push(...col(i)); } };
  /** a band round the axis: radius of(x), from x0 to x1, a0 to a1 */
  const band = (x0, x1, a0, a1, of, uv, col, seg) => { for (let i = 0; i < seg; i++) { const xa = lerp(x0, x1, i / seg), xb = lerp(x0, x1, (i + 1) / seg), pt = (x, w) => { const r = of(x), sl = -(of(x + 0.01) - of(x - 0.01)) / 0.02, l = Math.hypot(1, sl); return [x, Math.cos(w) * r, Math.sin(w) * r, ...uv(x, w), sl / l, Math.cos(w) / l, Math.sin(w) / l]; }, m = (a0 + a1) / 2, n = V(0, Math.cos(m), Math.sin(m)), A = pt(xa, a0), B = pt(xb, a0), D = pt(xb, a1), E = pt(xa, a1); tri([A, B, D], n, (k) => col([a0, a0, a1][k])); tri([A, D, E], n, (k) => col([a0, a1, a1][k])); } };
  const n = 20; for (let i = 0; i < n; i++) { const k = Math.floor(R() * 8), u0 = R(), tone = 0.66 + 0.40 * R(), w0 = i / n * Math.PI * 2, d = Math.PI * 2 / n, g = d * 0.10; for (const [x, y] of [[0, g], [g, d / 2], [d / 2, d - g], [d - g, d]]) band(-HALF, HALF, w0 + x, w0 + y, belly, (q, w) => [u0 + q / 1.9, (k + 0.12 + 0.76 * (w - w0) / d) / 8], (w) => { const e = Math.min(w - w0, d - w + w0) < g * 0.5 ? 0.22 : tone; return [e, e * 0.90, e * 0.76]; }, 9); }
  for (const x of [-0.445, -0.30, -0.135, 0.135, 0.30, 0.445]) { const h = 0.021, iron = () => [0.17, 0.135, 0.11], x0 = x - h, x1 = x + h; for (let i = 0; i < 40; i++) { const p0 = i / 40 * Math.PI * 2, p1 = (i + 1) / 40 * Math.PI * 2; band(x0, x1, p0, p1, (q) => belly(q) + 0.007, (q, w) => [w * 0.4, (2.2 + (q - x0) / (2 * h) * 0.5) / 8], iron, 1); for (const [e, sg] of [[x0, -1], [x1, 1]]) { const r = belly(e), z = r + 0.007, nn = V(sg, 0, 0), f = (w, q) => [e, Math.cos(w) * q, Math.sin(w) * q, w * 0.4, 0.3]; tri([f(p0, r), f(p1, r), f(p1, z)], nn, iron); tri([f(p0, r), f(p1, z), f(p0, z)], nn, iron); } } }
  // the ends: the rim of the staves, its inner side, and boards across, three centimetres in
  for (const sg of [-1, 1]) { const r1 = belly(HALF), r0 = r1 - 0.026, x = sg * HALF, xi = sg * (HALF - 0.032), nn = V(sg, 0, 0), rim = () => [0.72, 0.64, 0.52], ins = () => [0.34, 0.29, 0.23]; for (let i = 0; i < 40; i++) { const p0 = i / 40 * Math.PI * 2, p1 = (i + 1) / 40 * Math.PI * 2, f = (w, q, e) => [e, Math.cos(w) * q, Math.sin(w) * q, w * 0.3, (5.2 + (q - r0) * 8) / 8], m = (p0 + p1) / 2; tri([f(p0, r0, x), f(p1, r0, x), f(p1, r1, x)], nn, rim); tri([f(p0, r0, x), f(p1, r1, x), f(p0, r1, x)], nn, rim); const inn = V(0, -Math.cos(m), -Math.sin(m)); tri([f(p0, r0, x), f(p1, r0, x), f(p1, r0, xi)], inn, ins); tri([f(p0, r0, x), f(p1, r0, xi), f(p0, r0, xi)], inn, ins); }
    for (let i = 0; i < 6; i++) { const z0 = lerp(-r0, r0, i / 6), z1 = lerp(-r0, r0, (i + 1) / 6), k = Math.floor(R() * 8), u0 = R(), t = 0.62 + 0.34 * R(); for (let j = 0; j < 5; j++) { const za = lerp(z0, z1, j / 5), zb = lerp(z0, z1, (j + 1) / 5), f = (z, e) => { const y = e * Math.sqrt(Math.max(0, r0 * r0 - z * z)); return [xi, y, z, u0 + y / 2.56, (k + 0.1 + 0.8 * (z - z0) / (z1 - z0)) / 8]; }, col = () => { const q = j === 0 ? t * 0.55 : t; return [q, q * 0.92, q * 0.78]; }; tri([f(za, -1), f(zb, -1), f(zb, 1)], nn, col); tri([f(za, -1), f(zb, 1), f(za, 1)], nn, col); } } }
  const g = new THREE.BufferGeometry(); for (const [k, L, z] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(L, z)); return g;
}

const POST = 339, GO = 315, GOAL = 384, JETTY = 386, OUT = -2.55;
export async function shore(S, root) {
  const g = S.g, small = g.level > 1, W = g.way, mat = wood(); plant(g); meadow(g);
  // ---- the jetty: it starts level with the bank and runs straight out
  at(JETTY, -16.3, p); const J = { x: p.x, z: p.z, h: p.heading + Math.PI / 2, y: 0, len: 15.5 }, jx = -Math.sin(J.h), jz = -Math.cos(J.h); J.y = clamp(height(p.x, p.z) + 0.05, 0.75, 1.5);
  const jetty = new THREE.Mesh(jettyGeometry(J.len, J.y, (z) => height(J.x + jx * z, J.z + jz * z) - J.y), mat); jetty.position.set(J.x, J.y, J.z); jetty.rotation.y = J.h; jetty.castShadow = jetty.receiveShadow = true; jetty.layers.enable(1); root.add(jetty); for (const d of [0.4, 1.8, 3.2, 4.6]) W?.solids?.add(J.x + jx * d, J.z + jz * d, 1.05);
  // ---- the barrel beside the road, a piece of wood under it
  const chock = new THREE.Mesh(colour(plank(0.62, 0.075, 0.11, rng(4)), () => [0.7, 0.66, 0.58]), mat); at(POST + 0.21, OUT, p); chock.position.set(p.x, height(p.x, p.z) + 0.035, p.z); chock.rotation.y = p.heading; chock.castShadow = chock.receiveShadow = true; root.add(chock);
  const w = { o: new THREE.Group(), l: new THREE.Group(), m: new THREE.Mesh(barrelGeometry(), mat) }; w.m.castShadow = w.m.receiveShadow = true; w.m.layers.enable(1); w.m.position.y = RAD; w.l.add(w.m); w.o.add(w.l); root.add(w.o);
  const splash = new Splash({ scene: root, root: { position: { y: 0 } } }, null, small, { force: 1.12, wide: 0.42, tyres: 1, skin: false, mist: 1, n: small ? 260 : 950 });
  // the shared air belongs to whichever other world stands ready; here the water has the light of the valley, and no mist
  Object.assign(splash.u, { uHa: { value: new THREE.Color(0.62, 0.74, 0.84) }, uHb: { value: new THREE.Color(0.30, 0.46, 0.72) }, uHs: { value: new THREE.Color(0.80, 0.72, 0.58) }, uHd: { value: new THREE.Vector4(0.001, 0.02, 3, 0) }, uSunO: { value: SUN } }); if (splash.mist) { root.remove(splash.mist); splash.mist.geometry.dispose(); splash.mist = null; }
  const flat = () => Math.atan2(height(w.x + Math.cos(w.h) * 0.42, w.z - Math.sin(w.h) * 0.42) - height(w.x - Math.cos(w.h) * 0.42, w.z + Math.sin(w.h) * 0.42), 0.84);
  const put = () => { w.o.position.set(w.x, w.y, w.z); w.o.rotation.y = w.h; w.l.rotation.z = w.lean; w.m.rotation.x = -w.spin; };
  const rest = () => { Object.assign(w, { mode: 'wait', s: POST, side: OUT, v: 0, lean: 0, spin: 0.4, x: 0, y: 0, z: 0, h: 0, vy: 0, hop: 0, t: 0, on: 0, wet: 0, race: false, still: 0 }); at(w.s, w.side, p); w.x = p.x; w.z = p.z; w.y = height(p.x, p.z) - 0.015; w.h = p.heading; w.lean = flat(); put(); }; rest();
  // ---- swans of its own for the jetty
  const swans = (g.beasts?.swans ?? []).slice(0, 3).map(({ o }, i) => { const c = o.clone(true); c.scale.setScalar(1.12 + 0.06 * i); root.add(c); const d = J.len + 5 + i * 3.4, side = [2.5, -5, 6][i], x = J.x + jx * d - jz * side, z = J.z + jz * d + jx * side; return { o: c, hx: x, hz: z, x, z, h: i * 2.1, v: 0.2, k: i * 2.2 }; }); let call = 0, still = 0, rung, was = 0;
  /** who slows down or stops at the lake looks at it: the camera of the ride swings round behind his far shoulder until jetty, swans and water lie before both of them. On an upright phone, where the lake would never be in the picture, it turns a little even when he rides by */
  const cam = g.camera, own = THREE.PerspectiveCamera.prototype.updateMatrixWorld, C = V(), T = V(), UP = V(0, 1, 0), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), lx = J.x + jx * 9, lz = J.z + jz * 9; let eye = 0, slow = false, beta = 0;
  const lens = function (force) { if (force === true && eye > 0 && !g.shot && !g.director?.now && g.cross.here === 'valley') turn(eye * eye * (3 - 2 * eye)); own.call(this, force); };
  const turn = (k) => { const r = g.rider, P = r.root.position, h = r.heading, tall = cam.aspect < 0.8, sg = Math.sign(beta) || 1, b = clamp(Math.abs(beta), 0.40, 1.50), y = h + sg * b, D = tall ? 5.4 : 6.3, fx = -Math.sin(y), fz = -Math.cos(y), off = Math.abs(Math.sin(b)) * D; C.set(P.x - fx * D, r.gy + 2.15 + 1.0 * smooth(2.0, 3.6, off), P.z - fz * D); C.y = Math.max(C.y, height(C.x, C.z) + 1.6); const a = y + sg * (tall ? lerp(0.13, 0.06, smooth(0.7, 1.4, b)) : 0.24); T.set(C.x - Math.sin(a) * 20, C.y - 20 * (tall ? 0.115 : 0.135), C.z - Math.cos(a) * 20); M4.lookAt(C, T, UP); Q4.setFromRotationMatrix(M4); cam.position.lerp(C, k); cam.quaternion.slerp(Q4, k); cam.fov = lerp(cam.fov, tall ? 54 : 46, k); cam.updateProjectionMatrix(); };
  const watch = (dt, r) => { const s = r.s, on = !g.director?.now && g.story.mode === 'ride' && !g.story.sheet && !g.story.calm && !r.free && !w.race && !g.cross.now && s > 344 && s < 414; slow = r.v < (slow ? 4.2 : 3.0); const want = on ? slow ? 1 : cam.aspect < 0.8 && r.dir > 0 ? 0.34 : 0 : 0; eye = want > eye ? Math.min(want, eye + dt / 4.2) : Math.max(want, eye - dt / 3.0); if (eye > 0) { const P = r.root.position, e = wrap(Math.atan2(-(lx - P.x), -(lz - P.z)) - r.heading); beta = beta && Math.abs(e - beta) < 1 ? damp(beta, e, 3, dt) : e; if (cam.updateMatrixWorld !== lens) cam.updateMatrixWorld = lens; } else { beta = 0; if (cam.updateMatrixWorld === lens) delete cam.updateMatrixWorld; } };

  return {
    barrel: w, J, swans, rest,
    get eye() { return eye; },
    begin(s) { if (w.race) g.play?.drop(); rest(); was = s; splash.begin(); },
    update(dt, t, r) {
      const s = r.s, P = g.play, far = S.far(J.x, J.z); jetty.visible = far < 420; chock.visible = S.far(chock.position.x, chock.position.z) < 90;
      // ---- the race: he comes near, it rocks over the wood that held it, and it is faster than it looks
      const step = Math.abs(s - was); was = s; watch(dt, r);
      if (w.mode === 'wait') { if (r.dir > 0 && !r.free && s >= GO && s < GO + 4 && r.v > 3 && P?.free) { w.mode = 'roll'; w.race = P.start({ id: 'shore', low: true }); w.t = w.road = w.still = 0; g.sound?.cue?.('wood', { x: w.x, y: w.y + 1, z: w.z }); } }
      else if (w.mode !== 'float' || far < 260) this.roll(dt, t, r);
      // only a ride from one end to the other counts: whoever turns round, leaves the road, stands still or is suddenly somewhere else has given up
      if (w.race) { if (P?.now?.id !== 'shore') w.race = false; else { w.t += dt; w.road += step; w.still = r.v < 0.8 ? w.still + dt : 0; P.score(w.t); P.hint(null, w.t < 2.4 ? '' : w.mode === 'float' || w.s > s + 1.5 ? 'The barrel is ahead of you' : s > w.s + 1.5 ? 'You are ahead' : ''); if (step > 3 || w.t > 40 || w.still > 2.5 || r.dir < 0 || r.free) { P.drop(); w.race = false; } else if (s >= GOAL) { if (w.t > 3 && w.road > GOAL - GO - 6) P.end(w.t, w.mode === 'roll' ? 'You beat the barrel' : 'The barrel was faster'); else P.drop(); w.race = false; } } }
      // it lies in its old place again as soon as he is back before the start and sees neither it nor that place
      if (w.mode !== 'wait' && !w.race && (far > 330 || s < GO - 1 && s > 60 && !S.sees(w.x, w.y + 0.4, w.z, 0.7) && !S.sees(chock.position.x, chock.position.y + 0.4, chock.position.z, 0.9))) rest(); w.o.visible = S.far(w.x, w.z) < 260; splash.update(dt, t, r);
      // ---- the swans
      if (swans.length) { const near = far < 190; for (const o of swans) o.o.visible = near; if (near) { const b = S.rings.at(-1); if (b !== rung) { rung = b; if (b !== undefined && far < 60) call = 22; } still = r.v < 1.2 && far < 46 ? still + dt : 0; if (still > 1) call = Math.max(call, 8); call = Math.max(0, call - dt); this.glide(dt, t, r); } }
    },
    roll(dt, t, r) {
      if (w.mode === 'roll') {        // down the road, round the bend, never where he rides
        w.on += dt; if (w.on < 0.45) w.v = -0.42 * Math.sin(w.on / 0.45 * Math.PI); else { const top = lerp(lerp(10.0, 8.6, smooth(362, 380, w.s)), clamp(0.94 * r.v, 6, 10), smooth(11, 17, w.s - r.s)); w.v = Math.max(w.v, 0) + clamp(top - w.v, -1.2, 3.6) * dt; }
        w.s += w.v * dt; const gap = Math.abs(r.s - w.s), k = smooth(POST + 1, POST + 9, w.s), want = gap < 6 && r.side < -0.5 ? 1.3 : this.line(r), o = w.side; w.side = lerp(w.side, lerp(OUT, want, k), 1 - Math.exp(-(gap < 6 ? 2.6 : 1.5) * k * dt)); at(w.s, w.side, p); w.x = p.x; w.z = p.z; w.h = p.heading - Math.atan2((w.side - o) / Math.max(dt, 1e-3), Math.max(w.v, 1.5));
        // a barrel does not roll quietly over gravel: small stones lift it, and it falls back
        const over = w.s - POST - 0.21; w.hop += w.vy * dt; w.vy -= 9.8 * dt; if (w.hop <= 0) { w.hop = 0; w.vy = w.v > 4 && Math.floor(w.s / 3.7) !== Math.floor((w.s - w.v * dt) / 3.7) ? 0.35 + 0.45 * Math.abs(Math.sin(w.s * 1.7)) : 0; } w.y = W.ground(p.x, p.z, w.s, w.side) - 0.012 + w.hop + 0.07 * Math.exp(-over * over / 0.03); w.lean = damp(w.lean, (w.side < -1.9 ? flat() : 0) + (w.hop > 0 ? 0.05 * Math.sin(w.s * 2.3) : 0), 9, dt); w.spin += w.v * dt / RAD;
        if (w.s >= GOAL + 2) { w.mode = 'off'; w.h0 = p.heading; w.y += 0; w.vy = 0; w.on = 0; }
      } else if (w.mode === 'off') {   // straight on would be the fields: it takes the bank instead
        w.on += dt; w.h += 0.62 * smooth(0, 0.35, w.on) * smooth(1.02, 0.80, wrap(w.h - w.h0)) * dt; w.x -= Math.sin(w.h) * w.v * dt; w.z -= Math.cos(w.h) * w.v * dt; w.spin += w.v * dt / RAD; const y0 = w.y, gr = height(w.x, w.z) - 0.015; w.vy -= 9.8 * dt; w.y += w.vy * dt; if (w.y < gr) { const up = (gr - y0) / Math.max(dt, 1e-3), hit = up - w.vy; w.y = gr; w.vy = clamp(up + (hit > 1.2 ? 0.30 * hit : 0), -6, 2.0); w.lean = damp(w.lean, flat(), 14, dt); }
        if (w.y < -0.20) { w.mode = 'float'; w.wet = 0; w.vy = clamp(w.vy, -2.5, 0); g.sound?.cue?.('splash', { x: w.x, y: 0, z: w.z, gain: 1, deep: true }); }
      } else {                         // the water stops it; it goes under a little, comes up and stays afloat
        w.wet += dt; w.v *= Math.exp(-(w.wet < 3 ? 1.7 : 0.7) * dt); w.x -= Math.sin(w.h) * w.v * dt; w.z -= Math.cos(w.h) * w.v * dt; w.spin += (w.v * Math.exp(-w.wet * 0.9) / RAD + 0.10 * Math.sin(t * 0.7) * smooth(1, 4, w.wet)) * dt; const rest = -0.27 + 0.012 * Math.sin(t * 1.3); w.vy += ((rest - w.y) * 21 - w.vy * 3.0) * dt; w.y += w.vy * dt; w.lean = damp(w.lean, 0.03 * Math.sin(t * 1.1 + 1) + 0.10 * Math.sin(w.wet * 3.6) * Math.exp(-w.wet * 0.9), 6, dt); w.h += 0.03 * dt * smooth(0, 4, w.wet);
        if (w.wet < 2) splash.wheel(0, w.x, 0.02, w.z, w.h, 13, 0, 1, w.wet < 0.26 ? 1 - 1.5 * w.wet : 0);
      }
      put();
    },
    /** how far beside the road it rolls: just so far that he does not hide it from the camera behind him, on a narrow picture too */
    line(r) { const c = cam.position, P = r.root.position, l = Math.hypot(P.x - c.x, P.z - c.z) || 1, ux = (P.x - c.x) / l, uz = (P.z - c.z) / l; at(w.s, 0, q); const x = q.x - c.x, z = q.z - c.z, d = x * ux + z * uz; return d < 4 ? -1.7 : clamp(Math.min((-Math.max(1.3, 0.15 * d) - (z * ux - x * uz)) / Math.max(0.5, Math.cos(q.heading) * -uz - Math.sin(q.heading) * ux), r.side - 1.35), -3.0, -1.15); },
    /** each swims where it looks, and only turns as fast as a swan can */
    glide(dt, t, r) {
      const R = r.root.position; swans.forEach((a, i) => { let tx, tz; if (call > 0) { const d = 7.5 + i * 2.1, side = [2.6, -2.7, 3.6][i]; tx = J.x + jx * d - jz * side; tz = J.z + jz * d + jx * side; } else { const k = a.k + t * 0.05; tx = a.hx + Math.cos(k) * 4; tz = a.hz + Math.sin(k) * 3; }
        const dx = tx - a.x, dz = tz - a.z, l = Math.hypot(dx, dz), there = call > 0 && l < 0.7, want = there ? Math.atan2(R.x - a.x, R.z - a.z) : Math.atan2(dx, dz), e = wrap(want - a.h); a.v = damp(a.v, there ? 0 : Math.min(call > 0 ? 1.05 : 0.32, l * 0.6) * (0.35 + 0.65 * Math.max(0, Math.cos(e))), 1.1, dt); a.h += clamp(e, -1, 1) * (there ? 0.5 : 0.75) * dt; const nx = a.x + Math.sin(a.h) * a.v * dt, nz = a.z + Math.cos(a.h) * a.v * dt; if (height(nx, nz) < -0.55) { a.x = nx; a.z = nz; } else a.v *= 0.9; if (there && i === 0 && S.far(a.x, a.z) < 34 && /\bswans\b/.test(S.names())) S.secret('swans', 'They come to anybody who stops.', 0.6);
        a.o.position.set(a.x, -0.40 + 0.010 * Math.sin(t * 0.8 + a.k * 3), a.z); a.o.rotation.set(0.008 * Math.sin(t * 0.7 + i), a.h, 0.010 * Math.sin(t * 0.55 + i * 2), 'YXZ'); });
    },
  };
}
