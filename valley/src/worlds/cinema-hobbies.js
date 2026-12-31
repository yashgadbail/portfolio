// Three places beside the valley road where he is at home: a camp with a small fire, a camera waiting for the best view, and a stage in the sunflowers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, paint, photo, tex, moreTextures } from '../look.js';
import { at, height, CASTLE, STEPS } from '../land.js';
import { NOISE } from './base.js';
import { award } from '../content.js';
import { clamp, smooth, rng } from '../noise.js';

export const CAMP = 1072, PHOTO = 1156, STAGE = 1750, LOOP = STEPS;
const p = new THREE.Vector3(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

/** adds the three places to the valley. get: the loader of the game (names of models without their ending) */
export async function hobbies(g, get) {
  const [M] = await Promise.all([get(['hob_tent', 'hob_fire', 'hob_guitar', 'hob_tripod', 'hob_camera', 'hob_stage', 'hob_drums', 'hob_electric', 'hob_mics', 'cin_lantern']), moreTextures(['cinema_wood', 'cinema_wood_n'])]), root = new THREE.Group(), H = { root, act: null, groups: [] }, R = rng(7), small = g.level > 1; root.name = 'hobbies';
  const spot = (s, side) => { at(s, side, p); return new THREE.Vector3(p.x, height(p.x, p.z), p.z); }, group = (s, side, far) => { const o = new THREE.Group(); o.userData = { c: spot(s, side), far }; root.add(o); H.groups.push(o); return o; };
  const wear = (o, look = {}) => { o.traverse((m) => { if (!m.isMesh || m.userData.done) return; m.userData.done = true; m.material = photo(m.material, { lit: 1, ...look }); m.castShadow = m.receiveShadow = true; }); return o; };
  const put = (parent, o, pos, ry, { y = 0, k = 1, tilt = 0, roll = 0 } = {}) => { o.position.copy(pos); o.position.y += y; o.rotation.set(tilt, ry, roll, 'YXZ'); o.scale.multiplyScalar(k); parent.add(o); return o; }, face = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  const lantern = (parent, pos, ry, k = 1) => { const o = M.cin_lantern.clone(true); o.traverse((m) => { if (!m.isMesh) return; const f = m.material.name === 'flame'; m.material = f ? new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9), fog: false }) : photo(m.material, { glass: /glass/i }); m.castShadow = !f && !/glass/i.test(m.material.name); m.receiveShadow = true; }); return put(parent, o, pos, ry, { k }); };

  for (const n of ['hob_stage', 'hob_drums', 'hob_electric', 'hob_mics', 'hob_tripod', 'hob_camera']) M[n] = fuse(M[n]);

  // ---- the camp: tent, fire, a log with the guitar
  const camp = group(CAMP, -8, 260), fire = spot(CAMP, -6.7), log0 = spot(CAMP + 1.75, -7.0), tent = spot(CAMP - 0.4, -10.6); at(CAMP, 0, p); const hc = p.heading;
  put(camp, wear(M.hob_tent, { trans: 0.25 }), tent, face(tent, spot(CAMP - 1.5, 0)), { k: 1.12 });
  const heat = { uFireAt: { value: fire } }; put(camp, wear(M.hob_fire, { key: 'embers', uniforms: { ...heat, uTime: U.uTime }, vertexPars: 'varying vec3 vFp; uniform vec3 uFireAt;', transform: 'vFp = (modelMatrix*vec4(position,1.0)).xyz-uFireAt;', fragPars: `varying vec3 vFp; uniform float uTime; ${NOISE}`, glow: '{ float r = length(vFp.xz), e = smoothstep(0.30,0.05,r)*smoothstep(0.48,0.72,fb(vFp.xz*21.0+vFp.y*17.0+uTime*0.05))*(0.75+0.25*sin(uTime*1.7+vFp.x*30.0)); totalEmissiveRadiance += vec3(3.4,0.62,0.09)*e+diffuseColor.rgb*vec3(1.6,0.62,0.18)*smoothstep(0.48,0.12,r); }' }), fire, 0.6);
  { const L = 1.7, geo = new THREE.CylinderGeometry(0.185, 0.20, L, 28, 14, true).rotateZ(Math.PI / 2), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(y, z), k = 1 + 0.05 * Math.sin(a * 3 + x * 2.1) + 0.035 * Math.sin(a * 5 - x * 4.3 + 1) + 0.02 * Math.sin(a * 11 + x * 9); P.setXYZ(i, x, y * k, z * k); } geo.computeVertexNormals(); const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.0, u.getY(i) * 1.5);
    const bark = paint(new THREE.MeshStandardMaterial({ map: tex('bark', 1), normalMap: tex('bark_n', 1), roughness: 0.95, color: new THREE.Color(1.25, 1.05, 0.86) }), { key: 'hoblog' }), o = new THREE.Group(), body = new THREE.Mesh(geo, bark); o.add(body);
    for (const e of [-1, 1]) { const cap = new THREE.CircleGeometry(0.202, 28).rotateY(e * Math.PI / 2), m = new THREE.Mesh(cap, paint(new THREE.MeshStandardMaterial({ roughness: 0.9 }), { key: 'hobring', vertexPars: 'varying vec2 vC;', transform: 'vC = position.yz;', fragPars: `varying vec2 vC; ${NOISE}`, color: '{ float r = length(vC)*(1.0+0.10*vn(vC*14.0)), a = 0.5+0.5*sin(r*310.0+3.0*vn(vC*22.0)); float crack = smoothstep(0.05,0.0,abs(sin(atan(vC.y,vC.x)*2.5+vn(vC*30.0)*0.7))-0.01)*smoothstep(0.03,0.12,r); diffuseColor.rgb = mix(vec3(0.30,0.19,0.10), vec3(0.50,0.36,0.21), a)*(0.75+0.4*vn(vC*60.0))*(1.0-0.55*crack)*smoothstep(0.208,0.188,r); }' })); m.position.x = e * L / 2; o.add(m); }
    o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); const ry = hc + 0.16; put(camp, o, log0, ry, { y: 0.150 }); H.log = o;
    // the guitar stands on the grass and leans against the log, strings towards the road he comes from
    const f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), side = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)), lean = 0.40, foot = log0.clone().addScaledVector(f, 0.205 + 0.07 + Math.tan(lean) * 0.30).addScaledVector(side, 0.42); foot.y = height(foot.x, foot.z); H.neck = foot; put(camp, wear(M.hob_guitar), foot, ry - 0.06, { tilt: -lean, y: 0.012 }); }
  lantern(camp, spot(CAMP - 1.75, -9.1), 1); H.flames = flames(fire, small); camp.add(H.flames); if (!small) camp.add((H.smoke = smoke(fire)));

  // ---- the camera on its tripod, looking over the road and the flowers to the castle
  const cam = group(PHOTO, 6, 150), stand = spot(PHOTO, 6.4), goal = v.copy(CASTLE).clone(), ry = face(stand, goal); put(cam, wear(M.hob_tripod), stand, ry); { const o = wear(M.hob_camera), top = new THREE.Vector3(0, 1.372, 0.10).applyAxisAngle(Y, ry).add(stand); put(cam, o, top, ry, { tilt: -0.16, k: 1.35 }); }
  H.eye = stand.clone().add(new THREE.Vector3(0, 1.52, 0)).addScaledVector(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), 0.55);

  // ---- the stage
  await document.fonts?.load?.('800 100px Archivo').catch(() => 0);
  const words = (() => {                                                                                  // what the screen says: four picture points for every lamp of it
    const c = document.createElement('canvas'), W = (c.width = 996), h = (c.height = 564), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const line = (t, size, weight, y, max) => { do { x.font = `${weight} ${size}px Archivo, "Arial Narrow", sans-serif`; size -= 2; } while (x.measureText(t).width > max); x.fillText(t, W / 2, y); };
    line(award.name, 110, 800, 122, W * 0.88); line(`${award.at}, ${award.when}`, 58, 700, 194, W * 0.8); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; })();
  const stage = group(STAGE, 17.5, 560), st = spot(STAGE, 17.5); at(STAGE, 17.5, p); const rs = p.heading - Math.PI / 2 + 0.25, sf = new THREE.Vector3(Math.sin(rs), 0, Math.cos(rs)), sr = new THREE.Vector3(Math.cos(rs), 0, -Math.sin(rs)), on = (x, z, y = 0) => st.clone().addScaledVector(sr, x).addScaledVector(sf, z).setY(st.y + y);
  { const a = on(-8, 5), b = on(8, 5); st.y = Math.min(height(a.x, a.z), height(b.x, b.z)) + 0.02; } const deck = 1.6; put(stage, wear(M.hob_stage, { lit: 1 }), on(0, 0), rs); H.lamps = []; M.hob_stage.traverse((m) => { if (m.isMesh && m.material.emissiveMap) { m.material = m.material.clone(); m.material.emissive.setRGB(1, 0.56, 0.24); m.castShadow = false; H.lamps.push(m.material); } });
  { const o = new THREE.Mesh(new THREE.PlaneGeometry(9.96, 5.66), paint(new THREE.MeshBasicMaterial({ color: 0xffffff }), { key: 'hobwall', uniforms: { uTime: U.uTime, uB: (H.wall = { value: 1 }), tW: { value: words } }, vertexPars: 'varying vec2 vU;', transform: 'vU = uv;', fragPars: `varying vec2 vU; uniform float uTime, uB; uniform sampler2D tW; ${NOISE}`, color: /* glsl */`{ vec2 px = vec2(249.0,141.0), c = vU*px, q = (floor(c)+0.5)/px, f = fract(c)-0.5; float fw = max(fwidth(c.x), fwidth(c.y)); float t = uTime*0.12; vec2 k = (q-0.5)*vec2(1.76,1.0);
      vec3 sky = mix(vec3(1.15,0.44,0.09), vec3(0.24,0.045,0.075), smoothstep(0.05,0.95,q.y+0.10*sin(q.x*2.4+t))); float d = length(k-vec2(0.20*sin(t*0.7), -0.13+0.03*sin(t))); float sun = smoothstep(0.215,0.200,d); vec3 w = mix(sky, vec3(1.9,1.02,0.30), sun)+vec3(0.9,0.34,0.06)*exp(-d*4.2)*(0.6+0.4*uB);
      for (int i = 0; i < 4; i++){ float n = float(i), h = 0.40-0.095*n+0.045*sin(q.x*(5.0+n*2.0)+uTime*(0.20+0.07*n)+n*2.1)+0.030*sin(q.x*(11.0+n*3.0)-uTime*(0.31-0.04*n)); w = mix(w, mix(vec3(0.50,0.115,0.055), vec3(0.055,0.012,0.022), n/3.0), smoothstep(0.004,-0.004,q.y-h)); }
      w = mix(w, vec3(1.75,1.60,1.32), mix(textureLod(tW, q, 1.6).r, texture2D(tW, vU).r, smoothstep(0.25,0.75,fw)));
      float led = smoothstep(0.46,0.30,length(f))*1.75; w *= mix(led, 1.0, smoothstep(0.25,0.75,fw)); diffuseColor.rgb = w*mix(0.55,1.0,uB)*0.78+vec3(0.012); }` })); o.position.copy(on(0, -4.282, 5.42)); o.rotation.y = rs; stage.add(o); }
  const kit = group(STAGE, 17.4, 170); put(kit, wear(M.hob_drums), on(0.3, -1.2), rs, { y: deck }); put(kit, wear(M.hob_electric), on(-3.3, 0.6), rs + 0.35, { y: deck }); put(kit, wear(M.hob_mics), on(1.4, 2.6), rs, { y: deck });

  // ---- nothing grows through a tent or a stage
  const near = (o, r) => (x, z) => (x - o.x) ** 2 + (z - o.z) ** 2 < r * r, T0 = near(tent, 1.95), F0 = near(fire, 0.95), box = (x, z, a0, a1, b0, b1) => { const dx = x - st.x, dz = z - st.z, a = dx * sr.x + dz * sr.z, b = dx * sf.x + dz * sf.z; return a > a0 && a < a1 && b > b0 && b < b1; }, L0 = (x, z) => { const o = log0, dx = x - o.x, dz = z - o.z, a = dx * Math.cos(hc + 0.16) - dz * Math.sin(hc + 0.16), b = dx * Math.sin(hc + 0.16) + dz * Math.cos(hc + 0.16); return Math.abs(a) < 0.95 && Math.abs(b) < 0.24; };
  const S0 = near(stand, 0.5), lane = at(PHOTO, 0, new THREE.Vector3()).clone(), way = lane.clone().sub(stand).setY(0).normalize(), free = (x, z) => { const dx = x - stand.x, dz = z - stand.z, a = dx * way.x + dz * way.z, b = Math.abs(-dx * way.z + dz * way.x); return a > -1.1 && a < 6 && b < 1.5 + Math.max(0, a) * 0.95; };
  clear(g, [{ c: tent, r: 14, hit: (x, z, n) => (n === 'grass' ? T0(x, z) || F0(x, z) || L0(x, z) || Math.hypot(x - H.neck.x, z - H.neck.z) < 0.42 : n === 'sun' ? near(tent, 7)(x, z) : T0(x, z) || F0(x, z) || L0(x, z)) }, { c: stand, r: 12, hit: (x, z, n) => (n === 'sun' ? free(x, z) : n === 'grass' ? false : S0(x, z)) }, { c: st, r: 26, hit: (x, z, n) => box(x, z, -8.3, 8.3, -6.2, 5.2) || n === 'sun' && (box(x, z, -11.5, 11.5, -7.5, 9) || box(x, z, -5, 5, 0, 16)) }]);
  root.updateMatrixWorld(true); root.traverse((o) => { if (o.isMesh) o.matrixAutoUpdate = false; }); g.scene.add(root); await g.renderer.compileAsync(root, g.camera, g.scene);

  // ---- every frame of the valley
  const gone = (r) => ((r.s % LOOP) + LOOP) % LOOP, best = PHOTO - 1.2, look = new THREE.Vector3(); let shot = null, cue = 0, near2 = false;
  H.action = (r) => { if (H.act) { H.act = null; H.wait = 0; } };
  H.view = () => { const A = g.camera.aspect; look.copy(goal).setY(CASTLE.y + 4).sub(H.eye).normalize(); at(best, 0, p); const him = v.set(p.x, p.y + 1.0, p.z).sub(H.eye).normalize(), l = look.lerp(him, 0.40).normalize(); return { p: H.eye.toArray(), l: H.eye.clone().addScaledVector(l, 10).toArray(), f: A < 1 ? 74 : 54 }; };
  H.update = (dt, t, r) => {
    const c = g.camera.position, s = gone(r); for (const o of H.groups) { const d = Math.hypot(o.userData.c.x - c.x, o.userData.c.z - c.z); o.visible = d < o.userData.far * (o === stage ? 1 : Math.sqrt(g.lod ?? 1)); o.userData.d = d; }
    const d0 = Math.hypot(fire.x - c.x, fire.z - c.z); if (camp.visible) { H.flames.visible = d0 < 120; if (H.smoke) H.smoke.visible = d0 < 160 && g.level < 2; }
    if (stage.visible) { const b = 0.72 + 0.28 * Math.sin(t * 0.55) * Math.sin(t * 0.31 + 1); H.lamps.forEach((m) => { m.emissiveIntensity = 7 * b; }); if (H.wall) H.wall.value = b; }
    if ((cue -= dt) < 0) { cue = 0.25; const ds = Math.hypot(st.x - c.x, st.z - c.z), in2 = ds < 110; if (in2 || near2) g.sound?.cue?.('stage', { distance: in2 ? ds : Infinity, x: st.x, y: st.y + 3, z: st.z }); near2 = in2; if (d0 < 30) g.sound?.cue?.('fire', { distance: d0, x: fire.x, y: fire.y, z: fire.z }); }
    // the visitor asks for a picture; the camera waits until he is where he looks best
    if (shot) { shot.t += dt; shot.n++; if (shot.n === 3) { g.quest?.snap?.('My photo'); g.sound?.cue?.('shutter', {}); } if (shot.t > 1.15) { if (g.shot === shot.v) g.shot = shot.old; shot = null; H.taken = true; } }
    else if (H.wait !== undefined) { H.wait += dt; if (s >= best - r.v * 0.05 || H.wait > 3.5) { H.wait = undefined; if (Math.abs(s - best) < 9 && !g.cross?.now) { shot = { t: 0, n: 0, v: H.view(), old: g.shot ?? null }; g.shot = shot.v; } } }
    H.act = !shot && H.wait === undefined && s > best - 24 && s < best + 0.5 && r.v > 0.3 ? 'Take a photo' : null;
  };
  H.hold = () => shot; void clamp; void R; void smooth; return H;
}
/** takes flowers, grass and stones away from certain places and lets the valley grow the rest again */
function clear(g, list) {
  for (const n of ['sun', 'grass', 'poppy', 'daisy', 'lavender']) { const s = g.flora.sets[n], old = s.fill; s.fill = (R, x0, z0, c, push) => { const L = list.filter((o) => Math.abs(x0 + c / 2 - o.c.x) < o.r + c && Math.abs(z0 + c / 2 - o.c.z) < o.r + c); old(R, x0, z0, c, L.length ? (x, y, z, ...a) => { for (const o of L) if (o.hit(x, z, n)) return; push(x, y, z, ...a); } : push); }; for (const k of [...s.cells.keys()]) { const j = ((k + 2048) % 4096 + 4096) % 4096 - 2048, i = (k - j) / 4096, x = (i + 0.5) * s.cell, z = (j + 0.5) * s.cell; if (list.some((o) => Math.abs(x - o.c.x) < o.r + s.cell && Math.abs(z - o.c.z) < o.r + s.cell)) s.cells.delete(k); } }
  for (const o of g.flora.stones ?? []) for (let i = 0; i < o.n; i++) { const k = i * 16, S = o.all; if (list.some((q) => q.hit(S[k + 12], S[k + 14], 'daisy'))) for (let c = 0; c < 11; c++) S[k + c] = 0; }
}
/** small flames: three thin sheets that turn to the eye, each with its own rhythm */
function flames(o, small) {
  const n = small ? 2 : 4, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0); g.index = q.index; for (const k of ['position', 'uv']) g.setAttribute(k, q.attributes[k]); const K = new Float32Array(n * 4); [[0, 0, 0.56, 0.52], [0.09, 0.07, 0.42, 0.36], [-0.09, 0.05, 0.44, 0.42], [0.01, -0.10, 0.38, 0.30]].slice(0, n).forEach((a, i) => K.set(a, i * 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(K, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime }, vertexShader: 'attribute vec4 iK; varying vec2 vU; varying float vS; void main(){ vU = uv; vS = iK.x*31.0+iK.y*17.0+iK.z*5.0; vec3 c = (modelMatrix*vec4(iK.x,0.02,iK.y,1.0)).xyz; vec3 e = cameraPosition-c; vec2 r = normalize(vec2(e.z,-e.x)); vec3 w = c+vec3(r.x,0.0,r.y)*position.x*iK.z+vec3(0.0,position.y*iK.w,0.0); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); }',
    fragmentShader: `varying vec2 vU; varying float vS; uniform float uTime; ${NOISE} void main(){ float X = (vU.x*2.0-1.0)*1.15, Y = vU.y*1.05, t = uTime+vS*7.0, S = vS; float sway = (vn(vec2(Y*1.4-t*1.1+S, S))-0.5)*0.5*Y*Y, rough = sqrt(Y+0.02); sway += (vn(vec2(X*3.0+S, Y*5.0-t*3.4))-0.5)*0.24*rough+(vn(vec2(X*7.0-S, Y*10.0-t*5.6))-0.5)*0.12*rough; float heat = 0.0;
      for (int i = 0; i < 6; i++){ vec3 T = i == 0 ? vec3(0.0,0.86,0.32) : i == 1 ? vec3(-0.24,0.60,0.25) : i == 2 ? vec3(0.22,0.66,0.26) : i == 3 ? vec3(-0.44,0.36,0.20) : i == 4 ? vec3(0.43,0.40,0.20) : vec3(0.07,0.50,0.27); float k = float(i)*3.7+S, hh = T.y*(0.62+0.50*vn(vec2(t*(1.5+0.23*float(i))+k, k))), y = Y/hh; if (y >= 1.0) continue;
        float dx = (vn(vec2(Y*2.6-t*2.1+k, k*1.3))-0.5)*0.75*Y, prof = T.z*pow(max(y+0.10,1e-3),0.30)*pow(max(1.0-y,1e-3),0.85); heat = 1.0-(1.0-heat)*(1.0-clamp(1.0-abs(X-T.x*(1.0-0.35*Y)-dx-sway)/max(prof,1e-3),0.0,1.0)*(0.95-0.35*y)); }
      heat = max(heat-(vn(vec2(X*4.6+S, Y*4.0-t*3.0))-0.35)*0.42*rough, 0.0); float body = smoothstep(0.03,0.52,heat)*smoothstep(0.0,0.07,Y), core = smoothstep(0.50,1.0,heat)*clamp(1.0-1.25*Y,0.0,1.0); vec3 c = vec3(1.05+1.25*core, 0.17+0.34*heat*heat+0.62*core, 0.010+0.03*heat+0.16*core*core); gl_FragColor = vec4(c*1.15, body*(0.80-0.40*Y)); if (gl_FragColor.a < 0.004) discard; }` }));
  m.position.copy(o); m.frustumCulled = false; m.renderOrder = 6; m.updateMatrix(); return m;
}
/** a thread of smoke, only just visible, carried off by the wind */
function smoke(o) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 12).translate(0, 0.5, 0), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uWind: U.uWind ?? { value: new THREE.Vector3(1, 0, 0.3) } }, vertexShader: 'varying vec2 vU; uniform float uTime; void main(){ vU = uv; float y = position.y; vec3 c = (modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz, e = cameraPosition-c; vec2 r = normalize(vec2(e.z,-e.x)); float w = 0.22+1.15*y; vec3 p = c+vec3(0.0,0.30+y*5.5,0.0)+vec3(r.x,0.0,r.y)*position.x*w; p.xz += vec2(0.8,0.45)*(y*y*2.0+0.16*y*sin(uTime*0.6-y*4.0)); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }',
    fragmentShader: `varying vec2 vU; uniform float uTime; ${NOISE} void main(){ float x = vU.x*2.0-1.0, y = vU.y; float n = fb(vec2(x*0.9+3.0, y*3.6-uTime*0.42)), n2 = fb(vec2(x*2.1-uTime*0.05, y*7.0-uTime*0.75)); float b = smoothstep(1.0,0.0,abs(x+(n-0.47)*1.3)*1.35); float a = b*smoothstep(0.30,0.72,n*0.6+n2*0.45+0.05)*smoothstep(0.0,0.07,y)*pow(max(1.0-y,0.0),1.3)*0.26; gl_FragColor = vec4(vec3(0.62,0.66,0.72), a); }` }));
  m.position.copy(o); m.frustumCulled = false; m.renderOrder = 5; m.updateMatrix(); return m;
}
/** everything of one material in one piece, in the model's own metres */
function fuse(root) {
  root.updateMatrixWorld(true); const by = new Map(), out = new THREE.Group(), nm = new THREE.Matrix3(); root.traverse((m) => { if (!m.isMesh) return; const s = m.geometry, n = s.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), a = s.attributes; nm.getNormalMatrix(m.matrixWorld); for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3); T[i * 2] = a.uv?.getX(i) ?? 0; T[i * 2 + 1] = a.uv?.getY(i) ?? 0; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(s.index ? Array.from(s.index.array) : Array.from({ length: n }, (_, i) => i)); if (m.matrixWorld.determinant() < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } const mt = Array.isArray(m.material) ? m.material[0] : m.material; (by.get(mt) ?? by.set(mt, []).get(mt)).push(g); });
  for (const [mt, L] of by) { const m = new THREE.Mesh(mergeGeometries(L), mt); m.name = mt.name; out.add(m); } return out;
}
