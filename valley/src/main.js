import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { patient } from './again.js'; import { LEAN, nearby } from './lean.js'; import { died } from './alive.js'; import { Director } from './director.js'; import { Play } from './play.js'; import { shadowsWork } from './shade.js';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SUN, U, HAZE, loadTextures, finer, upload, lose } from './look.js';
import { buildGround, tiles } from './ground.js';
import { buildSky } from './sky.js';
import { loadRange, buildRange } from './range.js';
import { Flora, plantTrees } from './flora.js';
import { Places } from './places.js';
import { Lake } from './water.js';
import { Rider } from './rider.js';
import { Dragon } from './dragon.js';
import { Beasts } from './beasts.js';
import { Post } from './post.js';
import { Ocean } from './ocean.js'; import { prepareHole } from './blackhole.js';
import { Crossing, OCEAN, WAY } from './crossing.js';
import { Trail } from './trail.js';
import { further, single, ready as compiled, settle, taste } from './worlds/index.js';
import { Story } from './story.js';
import { Motes } from './motes.js'; import { Leaf } from './leaf.js'; import { Teller } from './teller.js';
import { Counter } from './counter.js';
import { Quest } from './quest.js';
import { Sound } from './sound.js';
import { survey, hidden, cull } from './cull.js';
import { pack } from './pack.js';
import { thin } from './thin.js';
import { at, crop, height, STEPS } from './land.js';
import { valleyWay } from './ways.js'; import { STOPS } from './stops.js';
import { clamp, lerp, smooth } from './noise.js'; import { Scatter } from './scatter.js';
patient(THREE.ImageLoader);

const canvas = document.getElementById('view'), t0 = performance.now(), say = (m) => { (window.__log ??= []).push([m, Math.round(performance.now() - t0)]); };
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
// The graphics card gave up, mostly for want of memory: once more with less, or the work without the ride
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (document.hidden) { document.addEventListener('visibilitychange', () => location.reload(), { once: true }); return; } restart(); });
let over = false; function restart() { if (over) return; over = true; died(); setTimeout(() => location.reload(), 400); }
renderer.debug.checkShaderErrors = !!import.meta.env.DEV; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffffff, 1, 10000);
const camera = new THREE.PerspectiveCamera(50, 1, 0.12, 14000);
const sun = new SunLight(new THREE.Color(1.0, 0.77, 0.50), 6.2); sun.position.copy(SUN); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.far = 130; sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2; scene.add(sun);

const NAME = (() => { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })();
const WANT = new URLSearchParams(location.search).get('level');   // for tests: 0 to 4, or best
/** 2: a strong graphics card, 1: anything else */
const CARD = /RTX|RX [5-9]\d{3}|RX 9\d{2}\b|Arc\b.*[AB]\d{3}|Apple M(1 (Pro|Max|Ultra)|[2-9])/i.test(NAME) && !matchMedia('(pointer: coarse)').matches && (!WANT || WANT === 'best') ? 2 : 1; Scatter.room = CARD > 1 ? 1.75 : 1;
// on a strong card a shadow's edge is felt out with twelve touches instead of five scattered ones: no more dots on petals and leaves
if (CARD > 1) { const C = THREE.ShaderChunk, a = C.shadowmap_pars_fragment, i = a.indexOf('float phi = interleavedGradientNoise'), k = a.indexOf(') * 0.2;', i); if (i > 0 && k > i) C.shadowmap_pars_fragment = a.slice(0, i) + 'shadow = 0.0; for (int i = 0; i < 12; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 12, 0.7) * radius * 1.15, shadowCoord.z)); shadow /= 12.0;' + a.slice(k + 8); }
if (LEAN) { const ok = shadowsWork(renderer) && new URLSearchParams(location.search).get('shadow') !== '0'; if (!ok) renderer.shadowMap.enabled = false; say(`shadows ${ok ? 'work' : 'left out'}, the wall is ${shadowsWork.said}`); }
const game = { card: CARD, lean: LEAN, sound: new Sound(), cull, t: 0, input: { pedal: 0.62, brake: 0, steer: 0, sprint: 0 }, camOff: null, paused: false, q: 1 };
const story = (game.story = new Story(game)); let part = 0; const did = (n = 1, text) => story.load((part += n) / 54, text);
async function start() {
  const draco = new DRACOLoader().setDecoderPath('draco/'), ktx = new KTX2Loader().setTranscoderPath('basis/').detectSupport(renderer), gl = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder), glb = unpacker(gl, draco, ktx), M = {}, names = ['sunflower', 'wild', 'oak', 'blossom', 'poplar', 'rocks', 'props', 'keep', 'island', 'mill', 'roadster', 'hiker', 'astronaut', 'hover', 'wyvern', 'horse', 'stag', 'swan', 'relics'];
  const get = async (names) => Object.fromEntries(await Promise.all(names.map(async (n) => { const f = await glb(`models/${n}.glb`); f.scene.animations = f.animations; return [n, f.scene]; }))); game.get = get;
  const deep = (N = M) => Promise.all([...['lander', 'habitat', 'rover', 'satellite', 'rocket', 'manta'].map(async (n) => { const f = await glb(`models/${n}.glb`); N[n] = f.scene; N[n].animations = f.animations; }), new THREE.TextureLoader().loadAsync('tex/stars.webp')]);
  const small = firstLevel() > 1; let alps;
  await Promise.all([loadTextures(null, small), ...names.map(async (n) => { const f = await glb(`models/${n}.glb`); M[n] = f.scene; M[n].animations = f.animations; did(); }), loadRange('alps', small).then((r) => { alps = r; })]);
  say('loaded'); const sea = deep(); sea.catch(() => 0);                                     // the ocean planet waits until the valley is here: on a slow line the title comes sooner
  await tick(6, 'Raising the Dolomites'); const trees = plantTrees(); buildGround(scene, trees); game.hills = await buildRange(scene, alps, { r0: 590, r1: 8600, x: -20, z: -170, haze: 0.52, green: true, shape: (h, r) => lerp(Math.min(h, 14), h, smooth(740, 1150, r)) }); say('ground'); await tick(4, 'Planting the sunflowers');
  const sky = await buildSky(scene, renderer); await tick(0); const flora = new Flora(scene, M, trees); await tick(0); const places = new Places(scene, M), lake = new Lake(scene, places.falls.feet), rider = new Rider(scene, M), hover = rider.bring('hover', M.hover), dragon = new Dragon(scene, M), beasts = new Beasts(scene, M, flora.stones), motes = new Motes(scene), leaf = (game.leaf = new Leaf(scene)), post = new Post(renderer); say('built'); await tick(8, 'Waking the dragon');
  game.lost = lose; Object.assign(game, { setLevel: (l) => { setLevel(l); resize(); }, cross: null, scene, camera, renderer, sky, flora, places, lake, rider, dragon, beasts, motes, post, sun, U, at, height, STEPS, trees, THREE });
  game.way = valleyWay(trees); game.trail = new Trail(); game.quest = new Quest(game, M.relics); game.teller = new Teller(game); game.cross = new Crossing(game); game.director = new Director(game); game.play = new Play(game); game.counter = new Counter(game); setLevel(firstLevel()); resize(); game.passes = post.prepare(); addEventListener('resize', resize); rider.update(1 / 60, game.input, 0); for (const k in flora.sets) flora.sets[k].warm = true; follow(1, true); camera.updateMatrixWorld(true); fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); flora.update(camera, fr, 1); const roomy = /nopack/.test(location.search); if (!roomy) game.packed = await pack(scene); if (game.level > 2) await slim(); say('planted'); await compiled(game, scene, [false]); say('compiled'); await tick(8, 'Letting the light in'); await settle(game, { scene }, true); shades(); say('settled'); step(0); say('step'); renderer.getContext().finish(); for (const k in flora.sets) flora.sets[k].warm = false; say('first');
  story.load(1); await tick(0); last = performance.now(); story.begin(); if (/skip/.test(location.search)) { story.ride(); story.t = 20; } renderer.setAnimationLoop(loop); if (window.__lead?.busy) { await tick(0); await prepareHole(renderer).catch(() => 0); await tick(0); } window.__lead?.did?.(); window.__open = true; void hover; const lost = (e) => { console.error('ocean', e); (game.failed ??= {}).ocean = String(e.stack ?? e); game.cross.hold = story.mode === 'title'; }; await later((await sea.catch(() => deep())).at(-1), M).catch(lost); await import('./worlds/cinema-hobbies.js').then((m) => m.hobbies(game, get)).then(async (h) => { game.hobbies = h; await compiled(game, scene); if (game.practise) unseen.push(() => taste(game, scene, false)); else await taste(game, scene, false); say('hobbies'); await game.director.prepare('valley'); }).catch((e) => { console.error('hobbies', e); (game.failed ??= {}).hobbies = String(e.stack ?? e); }); if (game.practise) { const f = game.practise; await (window.__lead?.quietly ? window.__lead.quietly(f) : f()).catch(lost); } window.__ready = true; const only = new URLSearchParams(location.search).get('worlds'); game.further = LEAN ? nearby(game, WAY, async (n) => { if (only && !only.split(',').includes(n)) { (game.failed ??= {})[n] = 'left out'; return; } if (n !== 'ocean') return single(game, get, n); try { const N = { ...M }; await later((await deep(N)).at(-1), N, false); } catch (e) { console.error('ocean', e); (game.failed ??= {}).ocean = String(e.stack ?? e); } }) : further(game, get, only?.split(',')); Promise.resolve(game.further).catch(() => 0).then(() => { if (CARD > 1) game.fineReady = finer(renderer, ['ground', 'bark', 'stone', 'mud', 'asphalt', 'face'], () => !game.cross.now).then(() => say('finer')); return game.fineReady; }).then(() => setTimeout(() => { game.settled = true; }, 3000)); if (LEAN < 3) Object.values(import.meta.glob('./surprises.js'))[0]?.().then((m) => m.surprises(game, get)).then((q) => { game.surprises = q; say('surprises'); }).catch((e) => { console.error('surprises', e); (game.failed ??= {}).surprises = String(e.stack ?? e); });
}
/** loads a model. Every helper that unpacks shapes keeps the room it needed for the largest one: where memory is short there are fewer of them, and they go home when nothing is left to do */
function unpacker(gl, draco, ktx) {
  let busy = 0, idle = 0; if (LEAN) { draco.setWorkerLimit(2); ktx.setWorkerLimit(1); }
  const home = () => { if (busy) return; for (const w of draco.workerPool) w.terminate(); draco.workerPool.length = 0; };
  return async (url) => { busy++; clearTimeout(idle); try { return await gl.loadAsync(url); } finally { if (!--busy && LEAN) idle = setTimeout(home, 400); } };
}
/** every kind of plant throws its shadow once now, so that no shader is made in the middle of the ride */
function shades() {
  const L = [], r = renderer, rt = new THREE.WebGLRenderTarget(16, 16); for (const k in game.flora.sets) for (const m of [...game.flora.sets[k].meshes, ...game.flora.sets[k].shades]) if (m.castShadow) { L.push([m, m.visible, m.userData.n, m.userData.shade]); m.visible = true; m.userData.n = m.userData.shade = 1; }
  r.setRenderTarget(rt); r.render(scene, camera); r.setRenderTarget(null); rt.dispose(); for (const [m, v, n, s] of L) { m.visible = v; m.userData.n = n; m.userData.shade = s; }
}
const tick = (n, text) => { if (n || text) did(n, text); return new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); };
/** the second world. practise: one hidden crossing, so that the real one does not stutter. It holds up every picture for a moment, so it is done where the opening film stands still (lead.js, quietly) */
const unseen = [];
async function later(stars, M, first = true) {
  const g = game;
const x = g.cross, o = (await prepareHole(renderer), Object.assign(stars, { wrapS: THREE.RepeatWrapping, colorSpace: THREE.SRGBColorSpace, anisotropy: 4 }), await upload(renderer, stars), new Ocean(renderer, M, stars)); await o.light(); g.ocean = o; o.update(1 / 60, 0, g.rider); say('ocean built'); if (first) await compiled(game, scene, [true], false);      // the hover bike's lamp shines into the valley at the first crossing at the earliest: preparing for it must not hold up the title
  await settle(g, o, false, first ? unseen : undefined); say('ocean ready'); await g.passes; x.add('ocean', o, OCEAN); if (!first) return g.director.prepare('ocean'); g.practise = async () => { for (const f of unseen.splice(0)) await f(); say('drawn unseen'); await g.director.prepare('ocean'); x.hold = true; o.all = true; await g.post.warm(x, step); o.all = false; x.hold = story.mode === 'title'; say('crossing ready'); };
}
/** a strong card draws this many points and lets the browser shrink them: edges and leaves come out finer than the screen itself */
const FINE = 3.3;                    // million points
function resize() { const w = innerWidth, h = innerHeight, dpr = CARD > 1 ? clamp(Math.sqrt((game.scale ?? FINE) * 1e6 / (w * h)), 0.7, Math.max(2, devicePixelRatio)) : Math.min(devicePixelRatio, 1.5) * (game.scale ?? 1); renderer.setPixelRatio(1); renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false); canvas.style.width = '100%'; canvas.style.height = '100%'; camera.aspect = w / h; camera.updateProjectionMatrix(); game.post.size(Math.round(w * dpr), Math.round(h * dpr)); }

const cp = new THREE.Vector3(), look = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q0 = new THREE.Vector3(), q1 = new THREE.Vector3(); let ready = false, open = 0, swing = 0, rise = 0;
/** the picture is carried over into the other world, together with what the camera was doing */
game.carry = (T, turn) => { cp.applyMatrix4(T); look.applyMatrix4(T); swing += turn; open = 0; };
function follow(dt, snap) {
  const r = game.rider, W = r.way, D = r.dir, v = r.v, back = r.of((o) => o.eye[0]) + 0.075 * v, wide = r.of((o) => o.eye[2]), up = r.of((o) => o.eye[1]) + 0.02 * v, P = r.root.position, home = W.name === 'valley', hug = camera.aspect < 0.8 ? 0.95 : 0.55; if (game.snap) { snap = true; game.snap = false; ready = false; }
  // on the line the camera rides the line too; in the open it follows him and swings round behind his back
  open = snap ? +r.free : lerp(open, +r.free, 1 - Math.exp(-2.2 * dt)); { const e = r.heading - swing; swing = snap ? r.heading : swing + Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-(2.6 + 0.10 * v) * dt)); }
  W.at(r.s - back * D, r.side * hug + wide * D, a); a.y = home ? Math.max(a.y, r.gy - 0.5) : W.ground(a.x, a.z, r.s - back * D, r.side * hug); W.at(r.s + 9 * D, r.side * 0.5, b); b.y = home ? b.y : W.ground(b.x, b.z, r.s + 9 * D, r.side * 0.5);
  if (open > 0.001) { const tall = home ? crop(P.x, P.z).sun : 0; rise = snap ? tall : lerp(rise, tall, 1 - Math.exp(-1.6 * dt)); const sx = -Math.sin(swing), sz = -Math.cos(swing), hx = -Math.sin(r.heading), hz = -Math.cos(r.heading); q0.set(P.x - sx * back - sz * wide, r.gy, P.z - sz * back + sx * wide); q1.set(P.x + hx * 9, 0, P.z + hz * 9); q1.y = lerp(r.gy, W.ground(q1.x, q1.z, r.s + 9 * Math.cos(r.heading - r.p.heading), r.side), 0.6); a.lerp(q0, open); b.lerp(q1, open); }
  const over = rise * open; a.y = home ? Math.max(a.y + up + 1.05 * over, height(a.x, a.z) + 0.8 + 1.9 * over) : Math.max(a.y, r.gy - 0.4) + up - 0.30; b.y += home ? 1.35 : 1.70;
  const k = snap ? 1 : 1 - Math.exp(-5.5 * dt), k2 = snap ? 1 : 1 - Math.exp(-4 * dt); if (!ready) { cp.copy(a); look.copy(b); ready = true; } cp.lerp(a, k); look.lerp(b, k2);
  const l = story.lens ?? 0; if (l > 0.001) { const h = r.heading, sx = Math.cos(h), sz = -Math.sin(h), fx = -Math.sin(h), fz = -Math.cos(h); const A = camera.aspect, d = -1.42 * clamp(A / 1.7, 0.08, 1.1), z = A < 1 ? 4.6 : 3.35, up = A < 1 ? 1.15 : 0; a.set(P.x + sx * d - fx * z, r.gy + 0.92 + up * 0.5, P.z + sz * d - fz * z); b.set(P.x + sx * d * 0.92 + fx * 6, r.gy + 1.78 - up, P.z + sz * d * 0.92 + fz * 6); const e = story.far ?? 0; if (e > 1e-4) { at(r.s - 3.35 - 84 * e, 0, q0); at(r.s - 3.35, 0, q1); a.add(q0).sub(q1); a.y = Math.max(a.y, height(a.x, a.z) + 0.8) + 47 * e; b.y += 21 * e; } q0.copy(cp).lerp(a, l); q1.copy(look).lerp(b, l); } else { q0.copy(cp); q1.copy(look); }
  camera.position.copy(q0); camera.position.y += Math.sin(game.t * 0.9) * 0.008; if (game.shake > 1e-4) { const k = game.shake, n = game.t; camera.position.x += Math.sin(n * 71) * k; camera.position.y += Math.sin(n * 83 + 1) * k; } camera.up.set(Math.sin(r.leanA * -0.12), 1, 0); camera.lookAt(q1); camera.fov = lerp(camera.fov, 50 + 10 * smooth(4, 15, v) + 11 * smooth(17, 28, v) + 24 * (story.far ?? 0), snap || story.far ? 1 : 1 - Math.exp(-2 * dt)); camera.updateProjectionMatrix(); game.leaf?.update(story.fall ?? 99, camera);
}
/** where a crossing sets him down in the valley, riding on or riding back */
const HOME = [603, 557, 1287, 1556, 1834];
const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
function step(dt) {
  const film = game.director; dt = film ? film.before(dt) : dt; game.t += dt; const t = game.t, g = game, x = g.cross, d1 = Math.max(dt, 1e-4); U.uTime.value = t; x.update(dt); story.update(dt); g.rider.update(d1, film?.now ? film.input : g.input, t); x.move(d1); U.uRider.value.copy(g.rider.root.position); g.teller.update(d1); g.quest.update(d1); g.play.update(d1); const valley = x.shows('valley');
  if (valley) x.as('valley', () => { g.dragon.update(d1, t); g.beasts.update(d1, t, g.rider); g.places.update(t, dt); g.motes.update(d1, g.rider, camera); g.hobbies?.update(d1, t, g.rider); }); for (const n in x.worlds) if (x.shows(n)) x.as(n, () => x.worlds[n].update(d1, t, g.rider)); g.surprises?.update(d1, t, g.rider); film?.play(d1);
  if (g.shot) { camera.position.set(...g.shot.p); camera.up.set(0, 1, 0); camera.lookAt(...g.shot.l); camera.fov = g.shot.f ?? 50; camera.updateProjectionMatrix(); } else if (film?.now) film.film(d1, follow); else follow(dt);
  camera.updateMatrixWorld(true); renderer.info.reset(); const sees = () => fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (g.blind) return;                 // tests: everything moves, nothing is drawn
  if (g.covered?.()) { g.sound.update(g); return; }      // the ending lies over the whole page: nothing below it has to be drawn
  if (!valley) g.flora.ahead(HOME);
  if (valley) x.as('valley', () => { sees(); g.trail.update(g.rider, camera); x.views.valley.begin(); survey(camera.position); for (const l of tiles) l.mesh.visible = !hidden(l.x, l.z, l.r, l.top); g.sky.update(camera, dt); g.flora.update(camera, fr, g.q, x.now && g.level > 1 ? g.lod * 0.7 : g.lod); shady(g); if (x.drawn('valley') && !(x.here === 'valley' && x.bare > 900) && ++g.mirror >= MIRROR[g.level]) { g.mirror = 0; g.lake.reflect(renderer, scene, camera, fr); } }); for (const n in x.worlds) if (x.drawn(n)) x.as(n, () => { const w = x.worlds[n]; sees(); w.sift?.(camera, Math.sqrt(g.lod)); if (w.reflect && !(n === x.here && x.bare > (w.gleam ?? 900))) { x.views[n].begin(); w.reflect(renderer, camera, fr); } });
  g.sound.update(g); g.post.out.uniforms.speed.value.x = film?.now ? film.c.blur : smooth(8, 17, g.rider.v) * 0.8; x.grade(g.post); g.post.draw(x.views[x.here], camera, t, x.seen && x.views[x.now.to], x); g.quest.after();
}
// the lake's mirror is redrawn every frame on fast machines, every third one on slow ones
const MIRROR = [2, 1, 2, 3, 3];
/** animals far away need no shadow of their own */
function shady(g) { if (!g.casters) { g.casters = []; g.scene.traverse((m) => { if (!m.isSkinnedMesh || !m.castShadow) return; let q = m; while (q && q !== g.rider.root) q = q.parent; if (!q) g.casters.push(m); }); } const p = g.camera.position, far = (70 * Math.sqrt(g.lod)) ** 2; for (const m of g.casters) { const e = m.matrixWorld.elements; m.castShadow = (e[12] - p.x) ** 2 + (e[13] - p.y) ** 2 + (e[14] - p.z) ** 2 < far; } }
// five steps from everything to the essentials: [pixels, samples, plants, distance of detail, mist, contact shading, shadow size, motes]
const LEVELS = [[1, 4, 1, 1, 1, 1, 2048, 1500], [0.86, 4, 0.9, 0.8, 1, 1, 2048, 1200], [0.74, 2, 0.7, 0.58, 0, 1, 1024, 700], [0.66, 2, 0.60, 0.48, 0, 0, 1024, 400], [0.58, 2, 0.50, 0.40, 0, 0, 1024, 250]], pace = [];
function firstLevel() { if (WANT) return +WANT || 0; if (LEAN > 2) return 3; const n = NAME; return /UHD|HD Graphics|SwiftShader|Basic Render/i.test(n) ? 3 : /Iris|Mali|Adreno|PowerVR/i.test(n) || matchMedia('(pointer: coarse)').matches ? 2 : 0; }
/** l: 0 to 4. fine: on a strong card level 0 has more of everything. px: a finer or coarser picture than the level asks for */
function setLevel(l, fine = CARD > 1 && l === 0, px) {
  const g = game, [scale, samples, q, lod, mist, ao, size, motes] = LEVELS[(g.level = clamp(l, 0, LEVELS.length - 1))], map = fine ? 3072 : size; g.fine = fine; g.mirror = 9; g.lake.rt.setSize(...(l > 2 ? [640, 360] : fine ? [1600, 900] : [1024, 576]));
  g.scale = px ?? (CARD > 1 ? FINE : scale); g.q = q; g.lod = fine ? 1.3 : lod; g.post.samples = samples; g.post.useMist = !!mist; g.post.useAO = !!ao; g.motes.count = motes; g.hills?.thin?.([1, 0.85, 0.6, 0.34, 0.16][g.level] ?? 0.16); if (sun.shadow.mapSize.x !== map) { sun.shadow.mapSize.set(map, map); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}
/** once, and only on machines that need it */
async function slim() { if (game.slim) return; game.slim = true; for (const B of game.rider.bodies) B.node.traverse((m) => { m.userData.close = true; }); game.thinned = await thin(...(game.ocean ? [game.ocean.scene] : []), scene, game.rider.root); }
// The way down when the machine cannot keep up, and back up again: [level, fine, pixels]. A strong card gives up pixels first and keeps its scenery
const LADDER = CARD > 1 ? [[0, true, FINE], [0, true, 2.6], [0, true, 2.0], [1, false, 2.0], [1, false, 1.5], [2, false, 1.5], [3, false, 1.1], [3, false, 0.8]] : LEVELS.map(([px], i) => [i, false, px]).slice(firstLevel());
/** Slower than about 45 pictures a second twice in a row: one step down. Fast for nine seconds: one step up. A step that was too much is tried again later, each time after a longer wait */
const FIXED = !!WANT, again = {}, best = CARD > 1 ? { city: 2 } : {};      // best: the step each world ran well on, so that a heavy one starts there the next time
let crawl = 0, calm = 0, slow = 0, rung = 0, span = 0, was = null;
function go(n) { n = Math.max(0, Math.min(n, LADDER.length - 1)); rung = n; calm = slow = 0; pace.length = 0; setLevel(...LADDER[n]); resize(); if (game.level > 2) slim(); }
function adapt(ms) {
  if (FIXED || document.hidden || game.level === undefined) return;
  // one long picture says nothing, five in a row do: then the machine is far too slow for this step. Still so on the lowest one: start again with less, as after a crash
  if (ms > 400) { crawl++; if (rung < LADDER.length - 1) { if (crawl >= 5) { crawl = 0; go(rung + 2); } } else if (story.mode === 'ride' && crawl >= (game.cross?.now || !game.settled ? 45 : 20)) restart(); return; } crawl = 0; const here = game.cross?.here; if (here !== was) { if (was) best[was] = rung; was = here; calm = slow = 0; pace.length = 0; span = 0; const k = best[here]; if (k >= 0 && k !== rung) go(k); return; }
  pace.push(ms); span += ms; if (pace.length < 60 && !(span > 900 && pace.length > 14)) return; const m = pace.sort((x, y) => x - y)[Math.floor(pace.length * 0.64)], t = performance.now(), busy = game.cross?.now || game.director?.now || !game.settled; pace.length = 0; span = 0;
  // not the average: a world that is just being loaded holds up single pictures, and that says nothing about this machine
  if (m > (busy ? 42 : 22.5)) { calm = 0; if (++slow < 2 || rung >= LADDER.length - 1) return; const o = (again[rung] ??= { n: 0, t: 0 }); o.t = t + 30000 * 2 ** Math.min(o.n++, 3); go(Math.min(rung + (m > 44 && !busy ? 2 : 1), LADDER.length - 1)); return; }
  slow = 0; if (m < 17.6 && rung > 0 && !busy && t > (again[rung - 1]?.t ?? 0)) { calm += m * 60; if (calm > (m < 12 ? 5000 : 9000)) go(rung - 1); } else calm = 0;
}
/* A fast screen would be fed 144 pictures a second: the laptop grows hot, slows its own graphics card down and the ride begins to stutter. So about 60 to 80 even ones while he rides,
   and half as many while he only stands at the title and nobody touches anything. raw: how often this screen can show one */
let last = 0, prev = 0, raw = 16.7; function loop(now) {
  const gap = now - prev; prev = now; if (gap > 2) raw = Math.min(raw * 1.002, gap, 40); const idle = story.mode === 'title' && story.t - story.due > 14, want = idle ? 27 : 13; if (now - last < want - raw / 2) return; if (!idle) adapt(now - last); const dt = Math.min(story.mode === 'title' ? 0.12 : 0.05, (now - last) / 1000 || 0.016); last = now; if (!game.paused && !(story.mode === 'title' && story.due - story.t > 2.6)) step(dt); else if (!game.paused) story.t += dt; (game.dts ??= []).push(now); if (game.dts.length > 600) game.dts.shift(); }
const keys = {}; const map = () => { const k = keys, i = game.input, go = k.KeyW || k.ArrowUp; i.pedal = k.KeyS || k.ArrowDown ? 0 : go || k.ShiftLeft || k.ShiftRight ? 1 : 0.62; i.brake = k.KeyS || k.ArrowDown ? 1 : 0; i.steer = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0); i.sprint = k.ShiftLeft || k.ShiftRight ? 1 : 0; };
addEventListener('keydown', (e) => { keys[e.code] = 1; map(); if (e.code === 'KeyE' && !e.repeat) game.dragon?.call(game.rider); if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && story.mode === 'ride' && !game.cross?.now && !game.director?.now) game.rider?.turnRound(); const typed = e.target.closest?.('button, a, .sheet'); if (/^Arrow/.test(e.code) && !typed || e.code === 'Space' && !typed) e.preventDefault(); if (e.code === 'Space' && !e.repeat && !typed) game.quest?.press(); }); addEventListener('keyup', (e) => { keys[e.code] = 0; map(); }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; map(); });
{ // one finger steers, pulled down it brakes and then turns him round, a second one sprints
  const F = new Map(); let x0 = 0, y0 = 0; canvas.style.touchAction = 'none'; const set = () => { const i = game.input, f = [...F.values()][0], down = f && f[1] - y0 > 64; i.steer = f === undefined ? 0 : clamp((f[0] - x0) / 70, -1, 1); if (Math.abs(i.steer) < 0.12) i.steer = 0; i.brake = down ? 1 : 0; i.sprint = F.size > 1 ? 1 : 0; i.pedal = down ? 0 : F.size > 1 || f && game.rider?.rest ? 1 : 0.62; };
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; if (!F.size) { x0 = e.clientX; y0 = e.clientY; } F.set(e.pointerId, [e.clientX, e.clientY]); set(); }); canvas.addEventListener('pointermove', (e) => { if (F.has(e.pointerId)) { F.set(e.pointerId, [e.clientX, e.clientY]); set(); } }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { F.delete(e.pointerId); const f = [...F.values()][0]; x0 = f?.[0] ?? 0; y0 = f?.[1] ?? 0; set(); });
}
/** the map: to any stop, whatever he is doing */
game.stops = STOPS; game.travel = (id) => { const s = STOPS.find((q) => q.id === id); if (!s || !game.cross) return false; game.teller.ask('jump', 25); if (story.mode === 'title') { story.ride(); story.t = Math.max(story.t ?? 0, 20); } return game.cross.travel(s); };
window.__game = game; game.step = step;
start().catch((e) => { window.__fail = String(e.stack ?? e); console.error(e); });
