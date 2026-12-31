// The further worlds arrive while he is already riding, one after the other, in the order of the way.
import { part } from '../again.js';
import * as THREE from 'three';
import { pack } from '../pack.js';
import { thin } from '../thin.js';
import { breathe, bite, rest } from '../breath.js';
import { upload } from '../look.js';

export const FURTHER = { desert: () => import('./desert.js'), jungle: () => import('./jungle.js'), scrap: () => import('./scrap.js'), city: () => import('./city.js'), cinema: () => import('./cinema.js') };
const frame = async () => { do await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); while (window.__game?.director?.now); };
/** g: game, get(names): models */
export async function further(g, get, only) {
  // where he wants to go now comes first, the rest in the order of the way
  const L = Object.keys(FURTHER).filter((n) => !only || only.includes(n)); while (L.length) { const [name] = L.splice(Math.max(0, L.indexOf(g.cross.asked?.world)), 1); if (!g.cross.worlds[name]) await single(g, get, name); }
}
export async function single(g, get, name) {
    try { const t0 = performance.now(), n = Object.keys(g.rider.rides).length, m = await part(FURTHER[name]), w = await m.build(g, get); await settle(g, w); const fresh = Object.keys(g.rider.rides).length > n, K = Object.keys(FURTHER), last = K[K.indexOf(name) - 1] ?? 'valley'; if (fresh) await vehicles(g, name, (k) => g.lean || k === last); g.cross.add(name, w, m.info); w.quest = m.quest; await g.director?.prepare(name); if (fresh && !g.lean) await vehicles(g, name, (k) => k !== last); (window.__log ??= []).push([name + ' ready', Math.round(performance.now() - t0)]); } catch (e) { console.error(name, e); (g.failed ??= {})[name] = String(e.stack ?? e); }
}
const tiny = (g) => (g.tiny ??= new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, samples: g.post.samples }));
/** compiles in the background, for the kind of target the picture is really drawn into and for every light that can be there: with and without the hover bike's lamp, and in the mirror of the water, where there is none. Otherwise the driver would do it at the first sight of it, one after the other */
const VOID = new THREE.Group(), MIRROR = new THREE.PerspectiveCamera(); MIRROR.layers.set(1);
/** Can the hover bike's lamp ever shine here? On a phone only two worlds are there at a time, so it does so in the ocean, in the valley next to it, and in a world he jumps to from the ocean. Everywhere else half of the shaders can be left out */
const lit = (g, scene) => !g.lean || scene === g.scene || scene === g.ocean?.scene || g.cross?.here === 'ocean';
/** lamps: which of the two to prepare for, the hover bike's lamp lit and dark; mirror: also for the picture in the water */
export async function ready(g, scene, lamps = lit(g, scene) ? [true, false] : [false], mirror = true) {
  const all = (o, ok) => { const L = []; o.traverse((m) => { if (m.material && ok(m)) L.push(m); }); return L; }, root = g.rider.root;
  for (const lamp of lamps) { const L = [...all(scene, () => true), ...all(root, () => true)]; await learn(g, scene, L, g.camera, lamp); await shades(g, scene, L, lamp); }
  if (!mirror) return; const seen = (m) => m.isMesh && m.layers.test(MIRROR.layers); const L = [...all(scene, seen), ...all(root, seen)]; if (!L.length) return; await learn(g, scene, L, MIRROR, false); await shades(g, scene, [...all(scene, () => true), ...all(root, () => true)], false, MIRROR);
}
/** While he rides, no more than a few shaders are being made at once: a long queue would hold up everything else that has to pass through the graphics chip */
const calm = async (g, most = g.lean ? 2 : 3) => { if (!/ride|title/.test(g.story?.mode)) return; const L = g.renderer.info.programs; for (let i = 0; i < 400; i++) { let n = 0; for (const p of L) if (!p.isReady()) n++; if (n <= most) return; await frame(); } };
/** a few shaders at a time, and the ride goes on in between: a whole world at once would hold up the picture for seconds on a weak device */
const known = new WeakMap();
async function learn(g, scene, L, cam, lamp) {
  const r = g.renderer, root = g.rider.root, R = g.rider.rides, seen = new Set(), busy = /ride|title/.test(g.story?.mode) ? (g.lean || /ride/.test(g.story?.mode) ? 5 : 12) : 50;
  // a shader of our own that knows neither lamps nor haze is the same in every world: made again it would only replace the finished one on the screen. It is made for the first drawing, which is the one without the hover bike's lamp. `__version` tells three.js that it is up to date; otherwise the first drawing would look for one with the lamps of that moment
  const KIND = (m) => [m.isSkinnedMesh, m.isInstancedMesh, m.isBatchedMesh, !!m.instanceColor].join(); L = L.filter((m) => ![m.material].flat().every((k) => k.isShaderMaterial && !k.lights && !k.fog && (lamp || known.get(k)?.has(KIND(m)))));
  L = L.filter((m) => { const G = m.geometry, k = [[m.material].flat().map((x) => x.uuid), m.isSkinnedMesh, m.isInstancedMesh, m.isBatchedMesh, !!m.instanceColor, !!m.morphTexture, m.receiveShadow, Object.keys(G?.attributes ?? {}), Object.keys(G?.morphAttributes ?? {})].join('|'); return !seen.has(k) && seen.add(k); });
  for (let i = 0; i < L.length;) {
    await rest(); const home = root.parent, was = r.getRenderTarget(), old = Object.keys(R).map((k) => R[k].g.visible); r.setRenderTarget(tiny(g)); if (home !== scene) scene.add(root); for (const k in R) R[k].g.visible = lamp === (k === 'hover');
    const until = performance.now() + busy; do { const m = L[i++]; r.compile(m, cam, scene); for (const k of [m.material].flat()) { (known.get(k) ?? known.set(k, new Set()).get(k)).add(KIND(m)); if (k.isShaderMaterial && !k.lights && !k.fog) r.properties.get(k).__version = k.version; } } while (i < L.length && performance.now() < until);
    Object.keys(R).forEach((k, j) => { R[k].g.visible = old[j]; }); if (home !== scene) { if (home) home.add(root); else scene.remove(root); } r.setRenderTarget(was); await (busy > 20 ? new Promise((q) => setTimeout(q, 0)) : frame()); await calm(g);
  }
  while (!r.info.programs.every((p) => p.isReady())) await new Promise((q) => setTimeout(q, 15));
}
/** Shadows are drawn before the lamps of the picture are counted, with the count of the picture before. After the mirror of the water that is none, although something throws a shadow: this lamp gives no light, it only stands for that */
const LONE = new THREE.Light(0, 0); LONE.castShadow = true; LONE.layers.set(1);
/** The shaders that write shadows belong to three.js itself, which makes them at the first shadow and holds up the picture for each. Here stand-ins with the same settings are compiled in the background first; the real ones then find the finished shader.
 * They depend on how many lamps a world has, so every world has its own */
const STAND = new Map(), SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
export async function shades(g, scene, L, lamp, cam = g.camera) {
  const r = g.renderer, root = g.rider.root, R = g.rider.rides, seen = new Set(), jobs = [];
  for (const m of L) { if (!m.isMesh || !(m.castShadow || m.isSkinnedMesh || m.userData.cast)) continue; for (const k of [m.material].flat()) { if (!k || k.isShaderMaterial && !m.customDepthMaterial) continue;
    const own = m.customDepthMaterial, side = k.shadowSide ?? SIDE[k.side], cut = k.alphaToCoverage ? 0.5 : k.alphaTest, map = k.map ?? null, id = [own?.uuid, side, cut > 0, map?.channel, k.alphaMap?.channel, m.isSkinnedMesh, m.isInstancedMesh, !!m.instanceColor, m.isBatchedMesh, Object.keys(m.geometry.morphAttributes).length > 0, !!m.geometry.attributes.normal, k.wireframe].join('|'); if (seen.has(id)) continue; seen.add(id);
    if (own) { own.side = side; jobs.push([m, own]); continue; }
    // the real one is shared by everything without holes, so it is met with a picture and without
    for (const pic of cut > 0 || !map ? [map] : [map, null]) { const n = id + !!pic; let d = STAND.get(n); if (!d) { d = new THREE.MeshDepthMaterial({ side, map: pic, alphaMap: k.alphaMap ?? null, alphaTest: cut }); STAND.set(n, d); } jobs.push([m, d]); } } }
  for (let i = 0; i < jobs.length;) {
    await rest(); const home = root.parent, was = r.getRenderTarget(), old = Object.keys(R).map((k) => R[k].g.visible), fog = scene.fog; r.setRenderTarget(tiny(g)); if (home !== scene) scene.add(root); for (const k in R) R[k].g.visible = lamp === (k === 'hover'); scene.fog = null;
    const until = performance.now() + 6; do { const [m, d] = jobs[i++], k = m.material, kids = m.children; m.material = d; m.children = cam === MIRROR ? [LONE] : []; r.compile(m, cam, scene); m.material = k; m.children = kids; } while (i < jobs.length && performance.now() < until);
    scene.fog = fog; Object.keys(R).forEach((k, j) => { R[k].g.visible = old[j]; }); if (home !== scene) { if (home) home.add(root); else scene.remove(root); } r.setRenderTarget(was); await frame(); await calm(g);
  }
  while (!r.info.programs.every((p) => p.isReady())) await new Promise((q) => setTimeout(q, 15));
}
/** Waits until the graphics chip has worked off what it was given. Without this the small bites pile up there, and the ride stands still until all of them are through */
const through = async (g) => { const gl = g.renderer.getContext(), f = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return frame(); gl.flush(); for (let i = 0; i < 90; i++) { await frame(); if (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.UNSIGNALED) break; } gl.deleteSync(f); };
/** draws every part of a world once, unseen, a few at a time: the driver finishes a shader only when something is really drawn with it. The rider comes along, on every vehicle, with the hover bike's lamp lit and dark.
 * What needs a shader nobody has drawn with yet goes alone: the first drawing is the slow one. A computer takes four of those between two pictures, a phone one. In the second round only those are left that the lamp shines on.
 * `shade`: their shadows too (not for the world he is riding in, whose shadows are on the screen) */
export async function taste(g, scene, shade = true, lamps = [0, 1], alone = false, cam = g.camera) {
  const r = g.renderer, rt = tiny(g), root = g.rider.root, R = g.rider.rides, W = [], M = []; scene.traverse((m) => { if (m.isMesh || m.isPoints || m.isLine) W.push(m); }); root.traverse((m) => { if (m.isMesh || m.isPoints || m.isLine) M.push(m); });
  const L = [...new Set([...(alone ? [] : W), ...M])].filter((m) => cam !== MIRROR || m.layers.test(MIRROR.layers));
  const P = r.properties, met = new Set(), sort = (m, lamp) => [m.material].flat().map((k) => (P.get(k).currentProgram?.id ?? k.uuid) + (P.get(k).needsLights === false ? '' : ':' + lamp)).join() + '|' + Object.entries(m.geometry.attributes).map(([n, a]) => n + a.itemSize + (a.array ?? a.data?.array)?.constructor.name).join() + !!(m.castShadow || m.userData.cast) + !!m.isInstancedMesh;
  for (const lamp of lamps) for (let i = 0, Q = lamp === lamps[0] ? L : L.filter((m) => !met.has(sort(m, lamp))); i < Q.length;) {
    await rest(); const home = root.parent, was = L.map((m) => m.visible), rides = Object.keys(R).map((k) => R[k].g.visible), auto = r.shadowMap.autoUpdate, reel = g.quest?.model, seen = reel?.visible; for (const m of L) m.visible = false; const shut = []; for (const o of [scene, root]) o.traverse((m) => { if (!m.visible && !m.isMesh && !m.isPoints && !m.isLine && !m.isLight) { shut.push(m); m.visible = true; } });
    if (home !== scene) scene.add(root); if (reel) reel.visible = true; for (const k in R) R[k].g.visible = !!lamp || k !== 'hover'; r.shadowMap.autoUpdate = shade; r.setRenderTarget(rt); r.compile(VOID, cam, scene); const slow = /ride/.test(g.story?.mode), until = performance.now() + (slow ? (g.lean ? 3 : 5) : 7); let left = g.lean ? 1 : 4;
    while (i < Q.length && performance.now() < until) { const c = []; let fresh = false; for (; i < Q.length && c.length < (slow ? (g.lean ? 10 : 24) : 4) && !fresh; ) { const k = sort(Q[i], lamp); if (!met.has(k)) { if (c.length) break; fresh = slow; met.add(k); } else if (lamp !== lamps[0]) { i++; continue; } c.push(Q[i++]); } if (!c.length) break; const f = c.map((m) => [m.frustumCulled, m.castShadow, m.count]); for (const m of c) { m.visible = true; if (m.isSkinnedMesh && !m.frustumCulled && m.boundingSphere === null) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); m.boundingSphere = m.geometry.boundingSphere.clone(); } m.frustumCulled = false; if (m.isSkinnedMesh || m.userData.cast) m.castShadow = true; if (m.isInstancedMesh && !m.count) m.count = 1; } r.render(scene, cam); c.forEach((m, j) => { m.visible = false; m.frustumCulled = f[j][0]; m.castShadow = f[j][1]; if (m.isInstancedMesh && f[j][2] === 0) m.count = 0; }); if (fresh && --left < 1) break; }
    r.setRenderTarget(null); r.shadowMap.autoUpdate = auto; for (const m of shut) m.visible = false; L.forEach((m, j) => { m.visible = was[j]; }); Object.keys(R).forEach((k, j) => { R[k].g.visible = rides[j]; }); if (reel) reel.visible = seen; if (home !== scene) { if (home) home.add(root); else scene.remove(root); } await (slow ? through(g) : frame());
  }
}
/** a vehicle that has just been loaded is seen in the light of the world he comes from first (on the map he can come from any other: they follow later, `which`): with the hover bike's lamp still on, without it, and in the mirror of the water */
export async function vehicles(g, name, which = () => true) {
  const L = []; g.rider.root.traverse((m) => { if (m.material) L.push(m); });
  for (const [, w] of [['valley', g], ...Object.entries(g.cross.worlds)].filter(([k]) => k !== name && which(k))) { const lamp = g.lean ? lit(g, w.scene) : w === g || w === g.ocean; { if (lamp) await learn(g, w.scene, L, g.camera, true); if (w.reflect) await learn(g, w.scene, L.filter((m) => m.layers.test(MIRROR.layers)), MIRROR, false); } await learn(g, w.scene, L, g.camera, false); await taste(g, w.scene, false, lamp ? [0, 1] : [0], true); if (w.reflect) await taste(g, w.scene, false, [0], true, MIRROR); }
}
/** the pictures that our own additions to a shader bring along: they are known only once it has been made. They are added to T */
const late = (r, L, T) => { const more = []; for (const m of L) for (const k of [m.material].flat()) { const u = r.properties.get(k).uniforms; for (const n in u ?? {}) { const t = u[n]?.value; if (t?.isTexture && !T.has(t)) { T.add(t); more.push(t); } } } return more; };
/** things a film scene brings along: learned and drawn once, unseen, together with nothing else of that world */
export async function extras(g, scene, root, shade) {
  const r = g.renderer, L = [], T = new Set(), shut = []; root.traverse((m) => { if (!m.material || m.userData.alone) return; L.push(m); for (const k of [m.material].flat()) { for (const n in k) if (k[n]?.isTexture) T.add(k[n]); for (const n in k.uniforms ?? {}) if (k.uniforms[n].value?.isTexture) T.add(k.uniforms[n].value); } }); if (!L.length) return;
  await upload(r, [...T]); await learn(g, scene, L, g.camera, false); if (lit(g, scene)) await learn(g, scene, L, g.camera, true); const cam = g.camera, rt = tiny(g), twin = L.filter((m) => m.isMesh && m.layers.test(MIRROR.layers)); if (twin.length) await learn(g, scene, twin, MIRROR, false); await upload(r, late(r, L, T));
  const slow = /ride/.test(g.story?.mode), N = slow && g.lean ? 2 : 6; for (let i = 0; i < L.length; i += N) { await rest(); shut.length = 0; const hide = (o) => { if (o.visible && !o.isLight) { o.visible = false; shut.push(o); } }; for (let p = root; p !== scene && p.parent; p = p.parent) for (const c of p.parent.children) if (c !== p) hide(c); const now = L.slice(i, i + N), f = L.map((m) => [m.layers.mask, m.frustumCulled, m.visible, m.count]), lost = []; root.traverse((o) => { if (o !== root && !o.visible && !o.material) { lost.push(o); o.visible = true; } }); for (const m of L) { m.frustumCulled = false; m.visible = true; if (m.isInstancedMesh && !m.count) m.count = 1; if (!now.includes(m)) m.layers.mask = 0; }
    const auto = r.shadowMap.autoUpdate, was = r.getRenderTarget(), shown = root.visible; root.visible = true; r.shadowMap.autoUpdate = !!shade; r.setRenderTarget(rt); r.render(scene, cam); if (now.some((m) => twin.includes(m))) { r.shadowMap.autoUpdate = false; r.render(scene, MIRROR); } r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; L.forEach((m, j) => { [m.layers.mask, m.frustumCulled, m.visible] = f[j]; if (f[j][3] === 0) m.count = 0; }); for (const o of lost) o.visible = false; root.visible = shown; for (const o of shut) o.visible = true; await (slow ? through(g) : frame()); }
  if (g.lean) drop(r, T);
}
/** the graphics card has these pictures now, so the unpacked copy in the page's own memory can go */
function drop(r, T) { for (const t of T) { const s = t.source, b = s?.data; if (typeof ImageBitmap === 'undefined' || !(b instanceof ImageBitmap) || r.properties.get(t).__version !== t.version) continue; s.data = { width: b.width, height: b.height, gone: true }; b.close(); } }
/** everything the graphics card has to learn about a world, in small bites, so that the ride does not stutter. keep: a list that takes the last step, the unseen drawing, for a moment when the opening film stands still */
export async function settle(g, w, done, keep) {
  const r = g.renderer, clock = [performance.now()], tock = () => clock.push(performance.now()); if (!done) { if (!/nopack/.test(location.search)) await pack(w.scene); if (g.level > 2) await thin(w.scene); } await breathe(); const T = new Set(); await bite(); w.scene.traverse((m) => { for (const k of [m.material ?? []].flat()) { for (const n in k) if (k[n]?.isTexture) T.add(k[n]); for (const n in k.uniforms ?? {}) if (k.uniforms[n].value?.isTexture) T.add(k.uniforms[n].value); } });
  tock(); await upload(r, [...T]);
  tock(); await ready(g, w.scene, done ? [false] : undefined); tock(); const L = []; w.scene.traverse((m) => { if (m.material) L.push(m); }); await upload(r, late(r, L, T)); tock();
  if (done) await window.__lead?.rest?.();                                                     // the first drawing holds up every picture for half a second: it waits for the moment in which the opening stands still
  const last = async () => { await taste(g, w.scene, true, done || !lit(g, w.scene) ? [0] : [0, 1]); if (w.reflect) await taste(g, w.scene, false, [0], false, MIRROR); tock(); if (g.lean) drop(r, T); (window.__log ??= []).push(['  pack, pictures, shaders, late pictures, unseen drawing: ' + clock.slice(1).map((t, i) => Math.round(t - clock[i])).join(' '), Math.round(performance.now())]); if (!done && g.cross) g.cross.views[g.cross.here].begin(); };
  if (keep) keep.push(last); else await last();
}
