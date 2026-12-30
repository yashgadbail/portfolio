// The further worlds arrive while he is already riding, one after the other, in the order of the way.
import { part } from '../again.js';
import * as THREE from 'three';
import { pack } from '../pack.js';
import { thin } from '../thin.js';
import { breathe } from './base.js';
import { upload } from '../look.js';

export const FURTHER = { desert: () => import('./desert.js'), jungle: () => import('./jungle.js'), scrap: () => import('./scrap.js'), city: () => import('./city.js'), cinema: () => import('./cinema.js') };
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
/** g: game, get(names): models */
export async function further(g, get, only) {
  for (const name in FURTHER) { if (only && !only.includes(name)) continue; if (g.cross.worlds[name]) continue; await single(g, get, name); }
}
export async function single(g, get, name) {
    try { const t0 = performance.now(), n = Object.keys(g.rider.rides).length, m = await part(FURTHER[name]), w = await m.build(g, get); await settle(g, w); if (g.lean && Object.keys(g.rider.rides).length > n) await vehicles(g, name); g.cross.add(name, w, m.info); w.quest = m.quest; (window.__log ??= []).push([name + ' ready', Math.round(performance.now() - t0)]); } catch (e) { console.error(name, e); (g.failed ??= {})[name] = String(e.stack ?? e); }
}
const tiny = (g) => (g.tiny ??= new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, samples: g.post.samples }));
/** compiles in the background, for the kind of target the picture is really drawn into and for every light that can be there: with and without the hover bike's lamp, and in the mirror of the water, where there is none. Otherwise the driver would do it at the first sight of it, one after the other */
const MIRROR = new THREE.PerspectiveCamera(); MIRROR.layers.set(1);
export async function ready(g, scene) {
  const all = (o, ok) => { const L = []; o.traverse((m) => { if (m.material && ok(m)) L.push(m); }); return L; }, root = g.rider.root;
  for (const lamp of [true, false]) await learn(g, scene, [...all(scene, () => true), ...all(root, () => true)], g.camera, lamp);
  await learn(g, scene, all(scene, (m) => m.isMesh && m.layers.test(MIRROR.layers)), MIRROR, false);
}
/** a few shaders at a time, and the ride goes on in between: a whole world at once would hold up the picture for seconds on a weak device */
async function learn(g, scene, L, cam, lamp) {
  const r = g.renderer, root = g.rider.root, R = g.rider.rides, seen = new Set(), bite = /ride|title/.test(g.story?.mode) ? (g.lean ? 9 : 16) : 50;
  L = L.filter((m) => { const G = m.geometry, k = [[m.material].flat().map((x) => x.uuid), m.isSkinnedMesh, m.isInstancedMesh, m.isBatchedMesh, !!m.instanceColor, !!m.morphTexture, m.receiveShadow, Object.keys(G?.attributes ?? {}), Object.keys(G?.morphAttributes ?? {})].join('|'); return !seen.has(k) && seen.add(k); });
  for (let i = 0; i < L.length;) {
    const home = root.parent, was = r.getRenderTarget(), old = Object.keys(R).map((k) => R[k].g.visible); r.setRenderTarget(tiny(g)); if (home !== scene) scene.add(root); for (const k in R) R[k].g.visible = lamp === (k === 'hover');
    const until = performance.now() + bite; do r.compile(L[i++], cam, scene); while (i < L.length && performance.now() < until);
    Object.keys(R).forEach((k, j) => { R[k].g.visible = old[j]; }); if (home !== scene) { if (home) home.add(root); else scene.remove(root); } r.setRenderTarget(was); await (bite > 20 ? new Promise((q) => setTimeout(q, 0)) : frame());
  }
  while (!r.info.programs.every((p) => p.isReady())) await new Promise((q) => setTimeout(q, 15));
}
/** draws every part of a world once, unseen, a few at a time: the driver finishes a shader only when something is really drawn with it. The rider comes along, on every vehicle, with the hover bike's lamp lit and dark.
 * `shade`: their shadows too (not for the world he is riding in, whose shadows are on the screen) */
export async function taste(g, scene, shade = true, lamps = [0, 1], alone = false) {
  const r = g.renderer, rt = tiny(g), root = g.rider.root, R = g.rider.rides, W = [], M = []; scene.traverse((m) => { if (m.isMesh || m.isPoints || m.isLine) W.push(m); }); root.traverse((m) => { if (m.isMesh || m.isPoints || m.isLine) M.push(m); });
  const L = [...new Set([...(alone ? [] : W), ...M])]; let last = performance.now();
  for (const lamp of lamps) for (let i = 0; i < L.length;) {
    const home = root.parent, was = L.map((m) => m.visible), rides = Object.keys(R).map((k) => R[k].g.visible), auto = r.shadowMap.autoUpdate, reel = g.quest?.model, seen = reel?.visible; for (const m of L) m.visible = false; const shut = []; for (const o of [scene, root]) o.traverse((m) => { if (!m.visible && !m.isMesh && !m.isPoints && !m.isLine && !m.isLight) { shut.push(m); m.visible = true; } });
    if (home !== scene) scene.add(root); if (reel) reel.visible = true; for (const k in R) R[k].g.visible = !!lamp || k !== 'hover'; r.shadowMap.autoUpdate = shade; r.setRenderTarget(rt); const until = performance.now() + 7;
    while (i < L.length && performance.now() < until) { const c = L.slice(i, i + 4), f = c.map((m) => [m.frustumCulled, m.castShadow]); i += 4; for (const m of c) { m.visible = true; m.frustumCulled = false; if (m.isSkinnedMesh) m.castShadow = true; } r.render(scene, g.camera); c.forEach((m, j) => { m.visible = false; m.frustumCulled = f[j][0]; m.castShadow = f[j][1]; }); }
    r.setRenderTarget(null); r.shadowMap.autoUpdate = auto; for (const m of shut) m.visible = false; L.forEach((m, j) => { m.visible = was[j]; }); Object.keys(R).forEach((k, j) => { R[k].g.visible = rides[j]; }); if (reel) reel.visible = seen; if (home !== scene) { if (home) home.add(root); else scene.remove(root); } await frame();
  }
}
/** a vehicle that has just been loaded is seen in the light of the world he comes from first: with the hover bike's lamp still on, without it, and in the mirror of the water */
export async function vehicles(g, name) {
  const L = []; g.rider.root.traverse((m) => { if (m.material) L.push(m); });
  for (const w of [g, ...Object.keys(g.cross.worlds).filter((n) => n !== name).map((n) => g.cross.worlds[n])]) { if (g.lean) { await learn(g, w.scene, L, g.camera, true); if (w.reflect) await learn(g, w.scene, L.filter((m) => m.layers.test(MIRROR.layers)), MIRROR, false); } await learn(g, w.scene, L, g.camera, false); await taste(g, w.scene, false, g.lean ? [0, 1] : [0], true); }
}
/** the graphics card has these pictures now, so the unpacked copy in the page's own memory can go */
function drop(r, T) { for (const t of T) { const s = t.source, b = s?.data; if (typeof ImageBitmap === 'undefined' || !(b instanceof ImageBitmap) || r.properties.get(t).__version !== t.version) continue; s.data = { width: b.width, height: b.height, gone: true }; b.close(); } }
/** everything the graphics card has to learn about a world, in small bites, so that the ride does not stutter */
export async function settle(g, w, done) {
  const r = g.renderer; if (!done) { if (!/nopack/.test(location.search)) pack(w.scene); if (g.level > 2) await thin(w.scene); } await breathe(); const T = new Set(); w.scene.traverse((m) => { for (const k of [m.material ?? []].flat()) { for (const n in k) if (k[n]?.isTexture) T.add(k[n]); for (const n in k.uniforms ?? {}) if (k.uniforms[n].value?.isTexture) T.add(k.uniforms[n].value); } });
  await upload(r, [...T]);
  await ready(g, w.scene); await taste(g, w.scene, true, done ? [0] : [0, 1]); if (g.lean) drop(r, T); if (!done && g.cross) g.cross.views[g.cross.here].begin();
}
