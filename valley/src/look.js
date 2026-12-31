// The common look: one sun, one haze, one wind. Every material in the valley goes through paint(), so nothing can fall out of the picture.
import * as THREE from 'three';
import { rest } from './breath.js';

export const SUN = new THREE.Vector3(-0.74, 0.44, 0.42).normalize();        // over the rider's left shoulder at the start
export const U = {
  uTime: { value: 0 }, uWind: { value: new THREE.Vector3(0.8, 0, -0.35) }, uRider: { value: new THREE.Vector3() }, tTrail: { value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat) }, uGlow: { value: 0 }, uGust: { value: 1 }, uMorph: { value: 0 }, uDress: { value: 0 }, uClothA: { value: new THREE.Vector3(-1, 0, 0) }, uClothB: { value: new THREE.Vector3(-1, 0, 0) },
  uWorld: { value: 0 }, uRimDir: { value: new THREE.Vector3().copy(SUN) }, uRim: { value: new THREE.Color(0, 0, 0) }, uSunO: { value: new THREE.Vector3(0, 0.19, -1).normalize() },
  uHa: { value: new THREE.Color() }, uHb: { value: new THREE.Color() }, uHs: { value: new THREE.Color() }, uHd: { value: new THREE.Vector4(0.001, 0.02, 3, 0) },          // the air of any other world: horizon, above, towards the sun; density, thinning with height, glow, ground level
};
const v3 = (v) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
export const HAZE = /* glsl */`
vec3 hazeColor(vec3 d){
  float s = max(dot(d, ${v3(SUN)}), 0.0);
  vec3 c = mix(vec3(0.33,0.50,0.76), vec3(0.66,0.74,0.84), exp(-max(d.y,0.0)*6.0));
  return c + vec3(1.0,0.64,0.32)*(0.26*pow(s,2.5)+0.42*pow(s,18.0));
}
float hazeAmount(float dist, float y0, float dy){
  float k = 0.0135, a = dy*k;                                      // thinner with height: hills rise out of it
  float od = 0.00098*exp(-max(y0,0.0)*k)*dist*(abs(a) < 1e-3 ? 1.0 : (1.0-exp(-a))/a);
  return 1.0-exp(-od);
}`;
/** the air of the ocean planet: thin, cold and dark, lit from one side */
export const HAZE_O = /* glsl */`
uniform vec3 uSunO;
vec3 hazeO(vec3 d){
  float s = max(dot(normalize(vec3(d.x, d.y*0.6, d.z)), uSunO), 0.0), h = exp(-abs(d.y)*7.0);
  return mix(vec3(0.004,0.009,0.020), vec3(0.030,0.050,0.078), h) + vec3(1.0,0.50,0.22)*(0.030*pow(s,3.0)+0.10*pow(s,16.0)+0.16*pow(s,60.0))*(0.35+0.65*h);
}
float hazeAmtO(float dist, float y){ return 1.0-exp(-dist*0.00052*exp(-max(y,0.0)*0.004)); }`;
/** the air of every other world, set by numbers */
export const HAZE_G = /* glsl */`
uniform vec3 uHa, uHb, uHs; uniform vec4 uHd;
vec3 hazeG(vec3 d){ float s = max(dot(d, uSunO), 0.0); return mix(uHb, uHa, exp(-max(d.y,0.0)*4.5)) + uHs*(0.34*pow(s, uHd.z)+0.62*pow(s, uHd.z*8.0)); }
float hazeAmtG(float dist, float y0, float dy){ float k = uHd.y, a = dy*k; return 1.0-exp(-uHd.x*exp(-max(y0-uHd.w,0.0)*k)*dist*(abs(a) < 1e-3 ? 1.0 : (1.0-exp(-a))/a)); }`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vHaze;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvHaze = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vHaze; uniform float uWorld;\n#ifndef HAZE_K\n#define HAZE_K 1.0\n#endif\n${HAZE}\n${HAZE_O}\n${HAZE_G}\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ vec3 w = vHaze * mat3(viewMatrix); float dist = length(w), far = dist*HAZE_K; gl_FragColor.rgb = uWorld > 1.5 ? mix(gl_FragColor.rgb, hazeG(w/dist), hazeAmtG(far, cameraPosition.y, w.y*HAZE_K)) : uWorld > 0.5 ? mix(gl_FragColor.rgb, hazeO(w/dist), hazeAmtO(far, 4.0)) : mix(gl_FragColor.rgb, hazeColor(w/dist), hazeAmount(far, cameraPosition.y, w.y*HAZE_K)); }
#endif`;

export const WIND = /* glsl */`
uniform float uTime; uniform vec3 uWind; uniform vec3 uRider; uniform float uGlow; uniform float uGust; uniform sampler2D tTrail;
float trail(vec2 p){ return distance(p, uRider.xz) < 60.0 ? texture2D(tTrail, p/128.0).r : 0.0; }            // 1 where he has ridden through
float gust(vec2 p){                                                  // bands of wind that wander over the fields
  vec2 q = p*0.045 - uWind.xz*uTime*0.30;
  float a = sin(q.x*1.3+sin(q.y*1.7+uTime*0.13)*1.4)*0.5+0.5;
  float b = sin(q.y*2.1-q.x*0.8+sin(q.x*0.9)*1.9)*0.5+0.5;
  return (0.35+0.9*a*b)*uGust;
}`;

const ROUGH = ['path', 'ground', 'cliff', 'wood', 'bark'];                  // surfaces whose shine was photographed too
const loader = new THREE.TextureLoader();
const cache = new Map(), kin = new Map(), BASE = new Set();                                  // the scans, and their copies with another tile size
export async function loadTextures(tick, small) {
  const names = ['stone', 'roof', 'slate', 'clay', 'wood', 'leather', 'bark', 'cliff', 'ground', 'path', 'scan', 'fence'];
  await Promise.all([...names.map((n) => [n, true]), ...names.map((n) => [n + '_n', false]), ...ROUGH.map((n) => [n + '_r', false]), ['sky', true], ['twig', true]].map(async ([n, srgb]) => {
    const t = await loader.loadAsync(`tex/${n}${small && n === 'sky' ? '_s' : ''}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false;
    cache.set(n, t); BASE.add(n); tick?.();
  }));
}
/** hands a picture to the graphics card already unpacked. Otherwise the browser unpacks it in the middle of the upload, and everything on screen waits */
// Safari's ImageBitmap forgets the colour of see-through points, and leaves get a dark edge: there such a picture goes up as it is
const APPLE = 'GestureEvent' in globalThis, seeThrough = async (b) => { const h = new Uint8Array(await b.slice(0, 32).arrayBuffer()), kind = String.fromCharCode(...h.subarray(12, 16)); return kind === 'VP8X' ? !!(h[20] & 16) : kind === 'VP8L' && !!(h[24] & 16); };
export async function upload(renderer, list) {
  const by = new Map(); for (const t of [list].flat()) if (t?.image && !t.isRenderTargetTexture) (by.get(t.source) ?? by.set(t.source, []).get(t.source)).push(t);
  for (const [source, L] of by) {
    const img = source.data; let bmp = null;
    if (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement && /^http/.test(img.src)) { try { const blob = await (await fetch(img.src, { cache: 'force-cache' })).blob(); if (!(APPLE && await seeThrough(blob))) bmp = await createImageBitmap(blob, { imageOrientation: L[0].flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { bmp = null; } }
    for (const t of L) { await rest(); if (bmp) source.data = bmp; renderer.initTexture(t); source.data = img; await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); }
    bmp?.close();
  }
}
/** more scans, for a world that is still to come */
/** what only a world that was let go had needed is forgotten here too. keep: what is still in use */
export function lose(keep) { for (const [n, t] of cache) if (!BASE.has(n) && !keep.has(t) && !keep.has(t.source) && !(kin.get(n) ?? []).some((c) => keep.has(c))) { cache.delete(n); kin.delete(n); } for (const [n, L] of kin) kin.set(n, L.filter((c) => keep.has(c) || BASE.has(n))); }
export async function moreTextures(names) {
  await Promise.all(names.filter((n) => !cache.has(n)).map(async (n) => { const t = await loader.loadAsync(`tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; t.colorSpace = /_[nr]$/.test(n) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = false; cache.set(n, t); }));
}
/** the closest surfaces again in full size, for strong graphics cards: each one is swapped between two pictures, while the ride goes on */
export async function finer(renderer, names, still) {
  for (const n of names) for (const s of ['', '_n']) {
    const t = cache.get(n + s); if (!t) continue; let bmp; try { const r = await fetch(`tex/fine/${n + s}.webp`); if (!r.ok) continue; bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { continue; }
    while (still && !still()) await new Promise((r) => setTimeout(r, 120));
    await new Promise((r) => requestAnimationFrame(r)); const all = [t, ...(kin.get(n + s) ?? [])]; for (const x of all) x.dispose(); t.source.data = bmp; t.source.needsUpdate = true; for (const x of all) { x.needsUpdate = true; renderer.initTexture(x); }
  }
}
/** a loaded scan; `size` is how many metres one tile covers when the model's coordinates are in metres */
export function tex(name, size = 1) {
  const t = cache.get(name); if (!t) throw new Error('texture not loaded: ' + name);
  if (size === 1) return t;
  const c = t.clone(); c.repeat.set(1 / size, 1 / size); c.needsUpdate = true; (kin.get(name) ?? kin.set(name, []).get(name)).push(c); return c;
}

/** patches a built-in material. o: vertexPars, transform, normal, fragPars, color, normalMap, rough, glow, trans (light through leaves) */
export function paint(m, o = {}) {
  m.customProgramCacheKey = () => 'v' + (o.key ?? '') + JSON.stringify([o.trans ?? 0]);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms ?? {});
    const V = (a, b) => { if (!s.vertexShader.includes(a)) throw new Error('no ' + a); s.vertexShader = s.vertexShader.replace(a, b); };
    const F = (a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('no ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); };
    if (o.vertexPars) V('#include <common>', '#include <common>\n' + o.vertexPars);
    if (o.normal) V('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.normal);
    if (o.transform) V('#include <begin_vertex>', '#include <begin_vertex>\n' + o.transform);
    if (o.fragPars) F('#include <common>', '#include <common>\n' + o.fragPars);
    if (o.color) F('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.rough) F('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.normalMap) F('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normalMap);
    if (o.glow) F('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.glow);
    if (o.trans || o.light) {
      const chunk = THREE.ShaderChunk.lights_fragment_begin, i = chunk.indexOf('getSunShadow('), k = chunk.indexOf('RE_Direct( directLight', i), e = chunk.indexOf(';', k) + 1;
      F('#include <lights_fragment_begin>', chunk.slice(0, e) + `
        ${o.light ?? ''}
        ${o.trans ? `{ float back = saturate(dot(-geometryNormal, directLight.direction)*0.75+0.25), halo = pow(saturate(dot(-geometryViewDir, directLight.direction)), 6.0);
          reflectedLight.directDiffuse += directLight.color*BRDF_Lambert(pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.82)))*back*(${o.trans.toFixed(2)}+halo*0.9); }` : ''}` + chunk.slice(e));
    }
  };
  return m;
}

// ---------- the materials the Blender models ask for by name
const std = (p) => new THREE.MeshStandardMaterial(p);
const T = { stone: 7, trim: 9, slate: 4, roof: 6, clay: 3, wood: 2.2, rock: 22, grass: 8, leather: 0.6, bark: 1.4, scan: 1 };
const made = new Map();
export function material(name, vertexColors = true, tiles = T) {
  const id = name + vertexColors + (tiles[name] ?? 1); if (made.has(id)) return made.get(id);
  const vc = { vertexColors }, map = (t, n, tint, rough, k = 1, ns = 1) => { const sz = tiles[name] ?? 1; const m = std({ ...vc, map: tex(t, sz), normalMap: tex(t + '_n', sz), roughnessMap: ROUGH.includes(t) ? tex(t + '_r', sz) : null, color: new THREE.Color(...tint), roughness: rough, metalness: 0 }); m.normalScale.set(ns, ns); return paint(m); };
  const plain = (c, rough, metal = 0, p = {}) => paint(std({ ...vc, color: new THREE.Color(...c), roughness: rough, metalness: metal, ...p }));
  const m = {
    stone: () => pale(map('stone', 0, [2.9, 2.75, 2.45], 0.92), 0.55), trim: () => pale(map('stone', 0, [3.3, 3.15, 2.8], 0.9, 1, 0.7), 0.7), slate: () => map('slate', 0, [1.1, 1.1, 1.12], 0.85),
    roof: () => map('roof', 0, [0.42, 0.62, 0.92], 0.62), clay: () => map('clay', 0, [1.15, 0.92, 0.80], 0.8), wood: () => pale(map('wood', 0, [2.6, 2.05, 1.45], 0.88), 0.55), leather: () => map('leather', 0, [1, 1, 1], 0.62),
    bark: () => map('bark', 0, [1.1, 1.05, 1.0], 0.95), rock: () => pale(map('cliff', 0, [2.0, 1.92, 1.78], 0.95, 1, 1.4), 0.72), grass: () => map('ground', 0, [0.55, 0.95, 0.30], 1), scan: () => map('scan', 0, [1.15, 1.12, 1.05], 0.9),
    plaster: () => plain([0.86, 0.72, 0.52], 0.95), gold: () => plain([1.0, 0.70, 0.26], 0.26, 1), brass: () => plain([0.95, 0.64, 0.28], 0.26, 1), chrome: () => plain([0.82, 0.83, 0.85], 0.16, 1), iron: () => plain([0.05, 0.05, 0.055], 0.45, 0.8),
    glass: () => plain([0.9, 0.5, 0.2], 0.15, 0, { emissive: new THREE.Color(1.0, 0.52, 0.16), emissiveIntensity: 0.55 }), lamp: () => plain([1, 0.9, 0.7], 0.1, 0, { emissive: new THREE.Color(1, 0.75, 0.4), emissiveIntensity: 1.4 }),
    cloth: () => plain([0.86, 0.80, 0.66], 0.85, 0, { side: 2 }), flag: () => plain([0.03, 0.34, 0.40], 0.8, 0, { side: 2 }), dark: () => plain([0.012, 0.012, 0.016], 0.7), paint: () => plain([0.02, 0.20, 0.26], 0.35),
    lacquer: () => paint(new THREE.MeshPhysicalMaterial({ ...vc, color: new THREE.Color(0.80, 0.68, 0.46), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 })),
    rubber: () => plain([0.02, 0.019, 0.019], 0.8), red: () => plain([0.6, 0.012, 0.01], 0.15, 0, { emissive: new THREE.Color(0.5, 0.01, 0.01), emissiveIntensity: 0.5 }),
    linen: () => weave([0.84, 0.75, 0.60], 900, 0.10), trouser: () => weave([0.060, 0.085, 0.125], 700, 0.16), vest: () => weave([0.20, 0.070, 0.034], 420, 0.10), felt: () => weave([0.034, 0.050, 0.180], 520, 0.12), blanket: () => weave([0.50, 0.060, 0.045], 240, 0.28),
    boot: () => plain([0.15, 0.062, 0.026], 0.42), glove: () => plain([0.20, 0.088, 0.036], 0.5), skin: () => plain([0.70, 0.38, 0.25], 0.5), hair: () => plain([0.14, 0.036, 0.012], 0.42),
    leaf: () => paint(std({ ...vc, roughness: 0.6, side: 2 }), { trans: 0.75 }),
    hide: () => scales(vc), horn: () => plain([1, 1, 1], 0.4), eye: () => plain([1, 1, 1], 0.06, 0), wing: () => paint(std({ ...vc, roughness: 0.5, side: 2 }), { trans: 1.0 }),
  }[name];
  if (!m) throw new Error('unknown material ' + name);
  const r = m(); r.name = name; made.set(id, r); return r;
  /** takes some of the scan's own colour out, so our light decides the mood */
  function pale(mt, k) { return paint(mt, { key: 'pale' + k, color: `{ float l = dot(diffuseColor.rgb, vec3(0.30,0.55,0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l)*vec3(1.03,1.0,0.94), ${k.toFixed(2)}); }` }); }
  function weave(c, k, a) {        // threads, seen only from close by
    return paint(std({ ...vc, color: new THREE.Color(...c), roughness: 0.95 }), { key: 'weave' + k, vertexPars: 'varying vec3 vRest;', transform: 'vRest = position;', fragPars: 'varying vec3 vRest;',
      color: `{ vec3 q = vRest*${k.toFixed(1)}; float f = 1.0/(1.0+length(fwidth(q))*1.2), w = sin(q.y*2.0+sin(q.x+q.z)*0.6)*sin((q.x+q.z)*2.0); diffuseColor.rgb *= 1.0+w*${(a * 2.2).toFixed(2)}*f; }`,
      rough: `roughnessFactor = 0.95;` });
  }
  function scales(v) {
    return paint(new THREE.MeshPhysicalMaterial({ ...v, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 }), { key: 'scales', color: 'diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.92));' });
  }
}
/** a photographed or hand-painted skin that came with its model: keeps the picture, takes our light and haze */
const shots = new Map();
export function photo(m, o = {}) {
  const id = m.uuid; if (shots.has(id)) return shots.get(id);
  const n = std({ map: m.map, normalMap: m.normalMap ?? null, roughnessMap: m.roughnessMap ?? null, metalnessMap: m.metalnessMap ?? null, aoMap: m.aoMap ?? null, roughness: m.roughness ?? 0.95, metalness: m.metalness ?? 0, side: o.side ?? m.side, color: new THREE.Color(...(o.tint ?? [1, 1, 1])) });
  if (m.normalScale) n.normalScale.copy(m.normalScale); for (const t of [n.map, n.normalMap, n.roughnessMap]) if (t) t.anisotropy = 12; n.name = m.name; if (o.glass?.test(m.name)) Object.assign(n, { transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0, depthWrite: false }); if (o.lit && m.emissive && (m.emissiveMap || m.emissive.getHex())) { n.emissive.copy(m.emissive); n.emissiveMap = m.emissiveMap; n.emissiveIntensity = o.lit * (m.emissiveIntensity || 1); } if (!m.map && m.color) n.color.copy(m.color).multiply(new THREE.Color(...(o.tint ?? [1, 1, 1])));
  paint(n, { key: 'photo' + (o.key ?? ''), color: o.color, rough: o.rough, trans: o.trans, glow: o.glow, uniforms: o.uniforms, vertexPars: o.vertexPars, transform: o.transform, fragPars: o.fragPars }); shots.set(id, n); return n;
}
export function dress(root, o = {}) {
  root.traverse((x) => { if (!x.isMesh) return; const f = (m) => m.name.startsWith('photo') || o.photo ? photo(m, o) : material(m.name, !!x.geometry.attributes.color, { ...T, ...o.tiles }); x.material = Array.isArray(x.material) ? x.material.map(f) : f(x.material); x.castShadow = o.cast ?? true; x.receiveShadow = true; if (o.reflect) x.layers.enable(1); });
  return root;
}
