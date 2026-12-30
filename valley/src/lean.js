// Phones, and Safari everywhere, close a page that takes too much memory ("A problem repeatedly occurred"). All seven worlds in full size need about 3 GB, so there the ride carries less:
//   1  only the world he is in and the one that comes next are in memory, the others are fetched again when he gets there
//      and the models come with smaller pictures (public/lite, made by tools/lite.py); sky, mountains and ground stay sharp
//   2  phones: every picture is a smaller one, and the shadows too
//   3  the page has crashed here before: also the plainest scenery
import * as THREE from 'three';
import list from './lite.json';
import { crashes, forgive } from './alive.js';
import { vehicles } from './worlds/index.js';
const A = navigator.userAgent, ask = new URLSearchParams(location.search).get('lean');
const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 && /Macintosh/.test(A), safari = /AppleWebKit/.test(A) && !/Chrome|Chromium|Android/.test(A);
const small = touch || safari, died = crashes();
export const LEAN = ask !== null ? +ask : small ? (died ? 3 : touch ? 2 : 1) : died > 1 ? 2 : 0;
// a computer that was only switched off in the middle of a ride is soon forgiven
if (!small) setTimeout(forgive, 24e4);
if (LEAN) { const L = new Set(LEAN > 1 ? list : list.filter((n) => n.startsWith('models/'))); THREE.DefaultLoadingManager.setURLModifier((u) => { const [p, q] = u.split('?'), m = /(?:^|\/)((?:models|tex)\/[^/]+)$/.exec(p); return m && L.has(m[1]) ? `${p.slice(0, -m[1].length)}lite/${m[1]}${q ? '?' + q : ''}` : u; }); }

/** everything the graphics card holds for the sake of this part of a scene */
function reach(r, root, S = new Set()) {
  const tex = (t) => { if (!t?.isTexture || S.has(t)) return; S.add(t); if (t.source) S.add(t.source); if (t.renderTarget) S.add(t.renderTarget); }, uni = (U) => { for (const k in U ?? {}) { const v = U[k]?.value; if (Array.isArray(v)) v.forEach(tex); else tex(v); } };
  const mat = (m) => { if (!m || S.has(m)) return; S.add(m); for (const k in m) tex(m[k]); uni(m.uniforms); uni(r.properties.get(m)?.uniforms); };
  root.traverse((o) => { if (o.isScene) { tex(o.environment); tex(o.background); } if (o.geometry) S.add(o.geometry); for (const m of [o.material ?? []].flat()) mat(m); mat(o.customDepthMaterial); if (o.isInstancedMesh || o.isBatchedMesh) S.add(o); if (o.skeleton) { S.add(o.skeleton); tex(o.skeleton.boneTexture); } if (o.shadow?.map) { S.add(o.shadow.map); } if (o.isLight) S.add(o); });
  return S;
}
/** the targets a world draws into for itself: mirrors, ripples */
function targets(o, S, deep = 0, seen = new Set()) { if (!o || typeof o !== 'object' || seen.has(o) || deep > 3) return S; seen.add(o); if (o.isWebGLRenderTarget) { S.add(o); return S; } if (o.isObject3D || o.isMaterial || o.isBufferGeometry || o.isTexture || o.renderer || o.story || ArrayBuffer.isView(o)) return S; for (const v of Array.isArray(o) ? o.slice(0, 40) : Object.values(o)) targets(v, S, deep + 1, seen); return S; }
/** lets a world go. What the valley, the rider or another world also uses stays */
export function unload(g, name) {
  const x = g.cross, w = x.worlds[name]; if (!w || x.now || x.cut || x.here === name) return false; const r = g.renderer, keep = reach(r, g.scene); reach(r, g.rider.root, keep); if (g.quest?.model) reach(r, g.quest.model, keep); for (const n in x.worlds) if (n !== name) reach(r, x.worlds[n].scene, keep); targets(g.post, keep); keep.add(g.tiny);
  w.leave?.(); delete x.worlds[name]; delete x.views[name]; delete x.ways[name]; g.surprises?.forget(name); if (name === 'ocean') g.ocean = null;
  const gone = targets(w, reach(r, w.scene)); let n = 0; for (const o of gone) if (!keep.has(o) && !(o.isTexture && keep.has(o.source)) && !o.isMaterial && o.dispose) { o.dispose(); n++; } r.renderLists?.dispose(); g.lost?.(keep); (window.__log ??= []).push([`${name} let go (${n})`, Math.round(performance.now())]); return true;
}
/** keeps the world he is in and the next one on his way, and nothing else. build(name) makes one */
export async function nearby(g, WAY, build) {
  const x = g.cross, wait = (ms) => new Promise((r) => setTimeout(r, ms)), L = WAY.length;
  for (;;) {
    if (x.now || x.cut) { await wait(300); continue; }
    const d = g.rider.dir, want = [x.here]; if (x.asked) want.push(x.asked.world); else for (let k = 1; k < L && want.length < 2; k++) { const n = WAY[(x.leg + d * k + L * 2) % L][0]; if (n !== 'valley' && n !== x.here && !g.failed?.[n]) want.push(n); }
    const old = Object.keys(x.worlds).find((n) => !want.includes(n)); if (old) { await wait(x.since > 1.5 && unload(g, old) ? 60 : 250); continue; }          // first one goes, then one comes: never three at a time
    const next = want.find((n) => n !== 'valley' && !x.views[n] && !g.failed?.[n]); if (next) { const n = Object.keys(g.rider.rides).length; await build(next); if (Object.keys(g.rider.rides).length > n) await vehicles(g, next); } else await wait(500);
  }
}
