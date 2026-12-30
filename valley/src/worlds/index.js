// The further worlds arrive while he is already riding, one after the other, in the order of the way.
import * as THREE from 'three';
import { pack } from '../pack.js';
import { thin } from '../thin.js';
import { breathe } from './base.js';
import { upload } from '../look.js';

export const FURTHER = { desert: () => import('./desert.js'), jungle: () => import('./jungle.js'), scrap: () => import('./scrap.js'), city: () => import('./city.js'), cinema: () => import('./cinema.js') };
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
/** g: game, get(names): models */
export async function further(g, get, only) {
  for (const name in FURTHER) {
    if (only && !only.includes(name)) continue; if (g.cross.worlds[name]) continue;
    try { const t0 = performance.now(), m = await FURTHER[name](), w = await m.build(g, get); await settle(g, w); g.cross.add(name, w, m.info); w.quest = m.quest; (window.__log ??= []).push([name + ' ready', Math.round(performance.now() - t0)]); } catch (e) { console.error(name, e); (g.failed ??= {})[name] = String(e.stack ?? e); }
  }
}
const tiny = (g) => (g.tiny ??= new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, samples: g.post.samples }));
/** compiles in the background, for the kind of target the picture is really drawn into and for every light that can be there: with and without the hover bike's lamp, and in the mirror of the water, where there is none. Otherwise the driver would do it at the first sight of it, one after the other */
const MIRROR = new THREE.PerspectiveCamera(); MIRROR.layers.set(1);
export async function ready(g, scene) {
  const r = g.renderer, was = r.getRenderTarget(), root = g.rider.root, home = root.parent, R = g.rider.rides, seen = Object.fromEntries(Object.keys(R).map((k) => [k, R[k].g.visible])); r.setRenderTarget(tiny(g)); scene.add(root);
  for (const lamp of [1, 0]) { for (const k in R) R[k].g.visible = !!lamp === (k === 'hover'); r.compile(scene, g.camera); }
  const L = []; scene.traverse((m) => { if (m.isMesh && m.layers.test(MIRROR.layers)) L.push(m); }); for (const m of L) r.compile(m, MIRROR, scene);
  for (const k in R) R[k].g.visible = seen[k]; home?.add(root); r.setRenderTarget(was); while (!r.info.programs.every((p) => p.isReady())) await new Promise((q) => setTimeout(q, 15));
}
/** everything the graphics card has to learn about a world, in small bites, so that the ride does not stutter */
export async function settle(g, w, done) {
  const r = g.renderer; if (!done) { if (!/nopack/.test(location.search)) pack(w.scene); if (g.level > 2) await thin(w.scene); } await breathe(); const T = new Set(); w.scene.traverse((m) => { for (const k of [m.material ?? []].flat()) { for (const n in k) if (k[n]?.isTexture) T.add(k[n]); for (const n in k.uniforms ?? {}) if (k.uniforms[n].value?.isTexture) T.add(k.uniforms[n].value); } });
  await upload(r, [...T]);
  await ready(g, w.scene);
  const rt = tiny(g), L = []; w.scene.traverse((m) => { if (m.isMesh || m.isPoints || m.isLine) L.push([m, m.frustumCulled, m.visible]); }); for (const l of L) l[0].visible = false; const shade = r.shadowMap.enabled;
  for (let i = 0; i < L.length; i += 10) { const c = L.slice(i, i + 10); for (const l of c) { l[0].visible = true; l[0].frustumCulled = false; } r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.render(w.scene, g.camera); r.setRenderTarget(null); r.shadowMap.autoUpdate = true; for (const l of c) { l[0].visible = false; l[0].frustumCulled = l[1]; } await frame(); }
  for (const l of L) l[0].visible = l[2]; r.shadowMap.enabled = shade; if (g.cross) g.cross.views[g.cross.here].begin();
}
