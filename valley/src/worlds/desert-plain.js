// The first stretch of the red desert, metres 980 to 1290: open sand in front of the gorge. Three dunes lie across the road, the ship that came before leans over it, and a field of panels turns like sunflowers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bite } from './base.js';
import { photo } from '../look.js';
import { at } from '../land.js';
import { clamp, lerp, smooth, rng, vnoise } from '../noise.js';
/** where this world comes in, and where its first version began: from there on nothing has moved */
export const FROM = 980, OLD = 1290;
const WX = -0.70, WZ = -0.714, G = 8.2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), p = V(), q = V();

// ---------- the dunes across the road. He climbs their short side and rolls down the long one. Their tops are round: up to 11 metres a second the wheels stay on the sand, faster than that he flies. Only the first one has a sharper edge: it makes a small hop even of the usual 10, so that he sees what they are for
const BACK = 0.10;
/** metre of the top, slope of the climb, straight metres of the climb, how round the top is */
export const DUNES = [[1082, 0.160, 5.5, 9], [1123, 0.235, 4, 17], [1165, 0.270, 5, 17]];
/** height of a dune u metres past its top */
function dune(u, a, st, ROUND) {
  const c = ROUND * a, top = a * 3 + a * st + a * c / 2, b0 = -c - st;
  if (u < b0) { const k = u - b0 + 6; return k <= 0 ? 0 : a * k * k / 12; } if (u < -c) return a * 3 + a * (u - b0); if (u < ROUND * BACK) return top - u * u / (2 * ROUND);
  const h = top - BACK * BACK * ROUND / 2, l = (h - BACK * 6) / BACK, d = u - ROUND * BACK; if (d < l) return h - BACK * d; const e = 12 - (d - l); return e <= 0 ? 0 : BACK * e * e / 24;
}
/** their tops do not run straight across: they give way to the wind, and grow a little to his right */
const lean = (side, i) => 0.10 * side + 0.42 * Math.sign(side) * Math.max(0, Math.abs(side) - 4) + 1.6 * Math.sin(side * 0.09 + i * 2.1) * smooth(3, 12, Math.abs(side));
const much = (side, i) => (1 + 0.14 * smooth(-1, 4, side)) * (1 + 0.16 * vnoise(side * 0.09 + i * 9, 3.3) * smooth(3, 9, Math.abs(side)));
export function plainRise(s, side = 0) {
  if (s <= 0 || s >= OLD) return 0; let h = (0.9 * Math.sin((s - FROM) * 0.027) + 0.5 * Math.sin((s - FROM) * 0.061 + 2)) * smooth(FROM + 6, FROM + 50, s) * (1 - smooth(1262, OLD, s)) * (1 - 0.8 * smooth(1040, 1066, s) * (1 - smooth(1196, 1220, s)));
  if (s > 1040 && s < 1225) for (let i = 0; i < 3; i++) { const [c, a, st, R] = DUNES[i], d = dune(s - c - lean(side, i), a, st, R); if (d > 0) h += d * much(side, i); } return h;
}

// ---------- the large dunes beside it: [middle x, z, height, half length, width towards the wind, width behind the top, how much it winds]
const LARGE = [[-160, -392, 15, 82, 60, 42, 7], [-178, -286, 9, 52, 44, 30, 5], [-352, -398, 11, 66, 52, 34, 6], [-392, -300, 13, 70, 56, 40, 7]];
/** the ship: where its stern went into the sand, metre and metres to the side */
const SHIP = at(1147, 45, V()), LEAN = 0.70, TIP = V(0.60, 0, 0.80).normalize();
export function plainHills(x, z, n) {
  const far = n.d > 900; if (!far && n.s >= OLD || z > -150) return 0; let h = 0;
  for (const [cx, cz, A, L, Wa, Wb, wind] of LARGE) { const dx = x - cx, dz = z - cz, t = (dx * -WZ + dz * WX) / L; if (t < -1 || t > 1) continue; const b = dx * WX + dz * WZ + wind * Math.sin(t * 3.1 + cx) + 2.5 * vnoise(t * L * 0.05 + cx, 7), W = b < 0 ? Wa : Wb, k = Math.abs(b) / W; if (k > 1.02) continue; const e = clamp(1.03 - Math.sqrt(k * k + 0.0016)); h += A * (1 - t * t) ** 1.5 * e * e * (2 - e) * (1 + 0.12 * Math.sin(t * 5 + cz)); }
  // the sand has blown up against the ship on the side of the wind, and is scooped out behind it
  { const dx = x - SHIP.x, dz = z - SHIP.z, b = dx * WX + dz * WZ, a = dx * -WZ + dz * WX; if (b * b + a * a < 1600) h += 3.6 * Math.exp(-(((b + 5) / 11) ** 2) - (a / 10) ** 2) - 0.8 * Math.exp(-(((b - 13) / 7) ** 2) - (a / 8) ** 2); }
  return far ? h : h * smooth(9, 28, n.d) * (1 - smooth(1255, 1287, n.s));
}

// ---------- the ship that came before
/** sand on everything that looks up, and what the wind and the years have left on the paint */
const OLD_PAINT = { key: 'marsold', fragPars: 'float o21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float on(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(o21(i),o21(i+vec2(1,0)),f.x), mix(o21(i+vec2(0,1)),o21(i+vec2(1,1)),f.x), f.y); }',
  color: `{ vec3 w = vHaze*mat3(viewMatrix)+cameraPosition; float up = (inverse(mat3(viewMatrix))*normalize(vNormal)).y, h = max(w.y-uHd.w, 0.0), l = dot(diffuseColor.rgb, vec3(0.333)); vec2 q = vec2(w.x*0.71+w.z*0.70, w.y); float n = on(q*vec2(1.9,0.55))*0.55+on(q*vec2(5.1,1.7)+7.0)*0.30+on(q*vec2(15.0,6.0))*0.15;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l), 0.35)*vec3(0.80,0.71,0.62)*(0.62+0.62*n); float dust = clamp(0.16+0.62*smoothstep(0.05,0.85,up+0.55*(n-0.5))+0.75*exp(-h*0.30)*smoothstep(0.25,0.60,n+0.25*exp(-h*0.5)), 0.0, 0.94); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45,0.215,0.105)*(0.72+0.55*n), dust); }`, rough: 'roughnessFactor = max(roughnessFactor, 0.72);' };
/** some parts of a model in its own metres, everything of one material in one piece: [[pattern of the names, where it goes], …] */
async function melt(model, jobs) {
  model.updateMatrixWorld(true); const B = new Map(), n3 = new THREE.Matrix3(), M = new THREE.Matrix4(), L = []; model.traverse((m) => { if (m.isMesh) L.push(m); });
  for (const [name, where] of jobs) for (const m of L) { if (!name.test(m.name)) continue; await bite(); const A = m.geometry.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3); M.multiplyMatrices(where, m.matrixWorld); n3.getNormalMatrix(M); for (let i = 0; i < n; i++) { q.fromBufferAttribute(A.position, i).applyMatrix4(M).toArray(P, i * 3); q.fromBufferAttribute(A.normal, i).applyMatrix3(n3).normalize().toArray(N, i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (m.material.map && A.uv) { const T = new Float32Array(n * 2); for (let i = 0; i < n; i++) { T[i * 2] = A.uv.getX(i); T[i * 2 + 1] = A.uv.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); } g.setIndex(new THREE.BufferAttribute(new Uint32Array(m.geometry.index.array), 1)); if (!B.has(m.material)) B.set(m.material, []); B.get(m.material).push(g); }
  return [...B].map(([m, g]) => { const geo = g.length > 1 ? mergeGeometries(g) : g[0]; geo.computeBoundingSphere(); geo.computeBoundingBox(); return { geo, src: m }; });
}
const K = 1.15, SCALE = new THREE.Matrix4().makeScale(K, K, K), set = (pos, quat) => new THREE.Matrix4().compose(pos, quat, V(1, 1, 1)).multiply(SCALE);
/** a long thing that lies in the sand from a to b, `up` metres of its middle line above the ground at the place where it is highest above it: [middle line at a, direction] */
function lying(w, a, b, up) {
  a.y = w.h(a.x, a.z); b.y = w.h(b.x, b.z); let low = 0; for (let i = 0; i <= 24; i++) { q.lerpVectors(a, b, i / 24); low = Math.min(low, w.h(q.x, q.z) - q.y); } a.y += low + up; b.y += low + up; return [a, b.clone().sub(a).normalize()];
}
/** the ship leans over the road; one half of its nose and one booster have come off and lie beside it */
export async function ship(w, rocket) {
  const turn = (a) => new THREE.Quaternion().setFromAxisAngle(Y, a), to = (d) => new THREE.Quaternion().setFromUnitVectors(Y, d), jobs = [], block = (x, z, r) => w.solid.push([x, z, r]);
  { const d = V(TIP.x * Math.sin(LEAN), Math.cos(LEAN), TIP.z * Math.sin(LEAN)), foot = V(SHIP.x, w.h(SHIP.x, SHIP.z), SHIP.z).addScaledVector(d, -9.5); jobs.push([/^(core|booster_L|fairing_L)/, set(foot, to(d).multiply(turn(-2.36)))]); for (let i = 0; i < 5; i++) block(SHIP.x + d.x * i * 2.2, SHIP.z + d.z * i * 2.2, 3.4); w.first = { x: SHIP.x, z: SHIP.z, d }; }
  { const [a, d] = lying(w, at(1106, 25, V()), at(1137, 30.5, V()), 0.35); jobs.push([/^booster_R/, set(a, to(d).multiply(turn(1.2))).multiply(new THREE.Matrix4().makeTranslation(3.745, 0, 0))]); for (let i = 1; i < 14; i++) block(a.x + d.x * i * 2.45, a.z + d.z * i * 2.45, 1.9); }
  { const [a, d] = lying(w, at(1183, -13.5, V()), at(1198, -21, V()), 0.35), v = V(0, 1, 0).applyQuaternion(to(d).invert());          // the hollow side lies in the sand
    jobs.push([/^fairing_R/, set(a, to(d).multiply(turn(Math.atan2(v.z, -v.x) + 0.22))).multiply(new THREE.Matrix4().makeTranslation(0, -53.6, 0))]); for (let i = 0; i < 6; i++) block(a.x + d.x * (1 + i * 2.8), a.z + d.z * (1 + i * 2.8), 2.7); }
  const g = new THREE.Group(); for (const { geo, src } of await melt(rocket, jobs)) { const m = new THREE.Mesh(geo, photo(Object.assign(src.clone(), { emissive: new THREE.Color(0) }), { ...OLD_PAINT, side: THREE.DoubleSide })); m.name = src.name; m.material.metalness *= 0.25; m.castShadow = m.receiveShadow = true; g.add(m); } g.userData = { far: 900 }; w.root.add(g); return g;
}

// ---------- a field of panels on masts. They follow the sun; when he comes close they take him for it
export function field(w, wing, metal) {
  const R = rng(1240), L = [], n = 13, g = new THREE.Group(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = V(1, 1, 1), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)); at(1240, -19, p); const mid = p.clone().setY(0); g.position.copy(mid);
  for (let i = 0; i < n; i++) { const row = i % 3, s = 1219 + Math.floor(i / 3) * 10.5 + row * 3.6 + R() * 1.4, side = -11.5 - row * 7.4 - R() * 1.4; at(s, side, p); L.push({ x: p.x, y: w.h(p.x, p.z), z: p.z, yaw: 0, tilt: 0, up: 1.95 + 0.25 * R(), fast: 0.75 + 0.35 * R(), late: R() * 0.7 }); w.solid.push([p.x, p.z, 0.55]); }
  const mast = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.085, 3.2, 10).translate(0, -1.6, 0), metal, n), parts = wing.map(({ geo, mat }) => new THREE.InstancedMesh(geo, mat, n)); for (const m of [mast, ...parts]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  const lay = (o, i) => { M.compose(p.set(o.x - mid.x, o.y + o.up, o.z - mid.z), Q.setFromEuler(E.set(-o.tilt, o.yaw, 0)), one); for (const m of parts) m.setMatrixAt(i, M); }, sun = () => [Math.atan2(w.sunDir.x, w.sunDir.z), Math.asin(w.sunDir.y)];
  { const [a, b] = sun(); L.forEach((o, i) => { o.yaw = a; o.tilt = b; lay(o, i); mast.setMatrixAt(i, M.makeTranslation(o.x - mid.x, o.y + o.up, o.z - mid.z)); }); } g.userData = { far: 300 }; w.root.add(g); w.far.push(g);
  let told = false;
  return (dt, r) => {
    if (!g.visible) return; const [a, b] = sun(), P = r.root.position; let seen = 0, moved = false; const near = Math.abs(P.x - mid.x) + Math.abs(P.z - mid.z) < 120;
    L.forEach((o, i) => { const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz), him = near && d < 34; o.wait = him ? Math.min(1, (o.wait ?? 0) + dt / (0.25 + o.late)) : Math.max(0, (o.wait ?? 0) - dt / 2.2); const look = o.wait >= 1 || o.on && o.wait > 0; o.on = look; const ya = look ? Math.atan2(dx, dz) : a, ti = look ? 0.26 : b, e = turn(ya - o.yaw), f = ti - o.tilt; if (look && Math.abs(e) < 0.3) seen++;
      o.w = clamp(e * 2.2, -o.fast, o.fast); if (Math.abs(e) > 0.002 || Math.abs(f) > 0.002) { o.yaw += clamp(o.w * dt, -Math.abs(e), Math.abs(e)); o.tilt += clamp(clamp(f * 2, -0.4, 0.4) * dt, -Math.abs(f), Math.abs(f)); lay(o, i); moved = true; } }); if (moved) for (const m of parts) m.instanceMatrix.needsUpdate = true;
    if (seen > 4 && !told && !w.g.director?.now && !w.g.cross.now) { told = true; w.g.quest?.tell?.('The panels follow the sun. For a moment they took you for it.', 5); }
  };
}

// ---------- the jump: nothing but the shape of the sand and his speed. Where the ground falls away faster than he does, he flies
export function jumps(w) {
  const h = (x, z) => w.h(x, z), dust = (r, k) => { const H = r.heading, sx = Math.cos(H), sz = -Math.sin(H), P = r.root.position, j = () => Math.random() - 0.5; for (let i = 0; i < 16; i++) { const e = i % 2 ? 1 : -1, b = i % 4 < 2 ? 1.1 : -1.15; w.dust.emit(P.x + sx * e * 0.85 + Math.sin(H) * b + j() * 0.3, r.up + 0.08, P.z + sz * e * 0.85 + Math.cos(H) * b + j() * 0.3, sx * e * (1.2 + 1.6 * Math.random()) * k - Math.sin(H) * r.v * 0.12, (0.5 + 0.9 * Math.random()) * k, sz * e * (1.2 + 1.6 * Math.random()) * k - Math.cos(H) * r.v * 0.12, 1.2 + Math.random() * 0.9); } };
  const GAME = { id: 'dune', name: 'Dune jump', unit: 'm' }; let air = null, best = 0, since = 0, on = false, sag = 0, sink = 0, late = 0, wait = 0, told = false;
  const wheels = (r) => { for (const o of r.rides.buggy?.wheels ?? []) o.o.position.y = o.r - sag + sink; }, over = (last) => { if (on && w.g.play?.now?.id === 'dune') { if (best >= 3) { late = best; wait = last ? 1.3 : 0; } w.g.play.drop(); } on = false; best = 0; };          // after the last dune the film scene may begin: then he is told his result when it is over
  return (dt, r) => {          // w.flying: no dust from wheels that do not touch the ground
    const g = w.g; w.flying = false; if (g.director?.now || g.cross.now || g.cross.cut || r.ride?.name !== 'buggy') { if (sag || sink) { sag = sink = 0; wheels(r); } air = null; on = false; best = 0; if (g.cross.now) late = 0; return; }
    if (r.s < 1040) told = false; else if (!told && r.s < 1118 && g.story.mode === 'ride' && !g.play?.now && r.dir > 0) { told = true; g.quest?.show('Dunes ahead. The faster you are, the further you fly.', 5); }
    if (late && (wait -= dt) <= 0 && g.play && !g.play.now && g.story.mode === 'ride') { g.play.now = { ...GAME, t: 0, value: late }; g.play.end(late); late = 0; }
    const fx = -Math.sin(r.heading), fz = -Math.cos(r.heading), P = r.root.position, here = r.s > 1050 && r.s < 1215 && Math.abs(r.side) < 40, slope = (d = 0) => (h(P.x + fx * (d + 0.4), P.z + fz * (d + 0.4)) - h(P.x + fx * (d - 0.4), P.z + fz * (d - 0.4))) / 0.8;
    if (!air) {
      if (here && r.v > 6) r.pitch = lerp(r.pitch, Math.atan(slope()), 1 - Math.exp(-22 * dt));          // at this speed he has to follow the crest at once, or the wheels would leave the sand
      if (here && r.fly === 0 && r.v > 9 && !r.uturn) { const a = slope(); if (a > 0.07) { const y = (T) => r.up + a * r.v * T - G / 2 * T * T - h(P.x + fx * r.v * T, P.z + fz * r.v * T); if (y(0.14) > 0.012 && y(0.28) > 0.07 && r.launch(Math.max(a * r.v, 0.5), () => {
        const o = air; air = null; if (!o) return; const l = Math.hypot(P.x - o.x, P.z - o.z), k = clamp(-o.rel / 5, 0.25, 1); sink = 0.10 * k; dust(r, k); g.sound?.cue?.('land', { of: r.root, size: k }); if (on) { best = Math.max(best, l); since = 0; g.play.score(best); } })) {
          air = { x: P.x, z: P.z, y: r.up, vy: a * r.v, t: 0, rel: 0 }; since = 0; if (!on && g.play?.start({ ...GAME })) { on = true; best = 0; } } } }
    }
    if (air) { air.t += dt; air.vy -= G * dt; air.y += air.vy * dt; const a = slope(); air.rel = air.vy - a * r.v; r.fly = Math.max(air.y - r.up, air.t < 0.22 ? 0.004 : 1e-4); r.vy = air.t < 0.22 ? Math.max(air.rel, 0.2) : air.rel; }
    w.flying = !!air; sag = lerp(sag, air ? 0.12 : 0, 1 - Math.exp(-(air ? 9 : 16) * dt)); sink *= Math.exp(-6 * dt); if (sag > 1e-4 || sink > 1e-4) wheels(r);
    if (on) { since += dt; { const l = Math.max(best, air ? Math.hypot(P.x - air.x, P.z - air.z) : 0); if (l > 1) g.play.score(l); } const last = r.s > 1180 && !air; if (since > 5 || last || r.v < 3) over(last); }
  };
}
