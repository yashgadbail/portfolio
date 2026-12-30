// Plants by the hundred thousand. The valley is cut into cells; every frame only the cells in view are gathered, each plant at the detail its distance deserves.
import * as THREE from 'three';
import { hidden } from './cull.js';
import { paint, WIND, SUN } from './look.js';
import { rng } from './noise.js';

export const PLACE = /* glsl */`
attribute vec4 iA; attribute vec4 iB;                 // position + size, turn + seed + two free values
${WIND}
vec3 turnY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x+s*v.z, v.y, -s*v.x+c*v.z); }`;

/** the shadow of a plant; with `cut` its leaves are cut out of a picture, and wood is marked by a coordinate left of -1 */
const dark = (name, sway, pars, cut) => { const m = paint(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, ...(cut ? { map: cut, alphaTest: 0.38 } : {}) }), { key: name + 'd' + !!cut, vertexPars: (sway.includes('color') ? 'attribute vec4 color;\n' : '') + PLACE + pars, transform: sway }); if (cut) { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (vMapUv.x < -1.0) diffuseColor.a = 1.0;'); }; } return m; };

export class Scatter {
  /** more room in every buffer, for machines that show plants further out */
  static room = 1;
  /** lods: [{ geo, mat, far, keep, grow, shadow }] nearest first; fill(rand, x0, z0, size, push(x,y,z,size,turn,a,b)) */
  constructor(scene, { name, cell = 12, lods, fill, sway, normal, extraPars = '', seed = 1, bound = 3, reflect = false, shade = [], soft = null, sun = null }) {
    if (Scatter.room !== 1) for (const L of [...lods, ...shade]) L.max = Math.ceil(L.max * Scatter.room);
    Object.assign(this, { cell, lods, fill, seed, bound, name, soft, light: sun });
    this.cells = new Map(); this.reach = lods.at(-1).far;
    this.meshes = lods.map((l) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = l.geo.index; for (const k in l.geo.attributes) g.setAttribute(k, l.geo.attributes[k]);
      const a = new THREE.InstancedBufferAttribute(new Float32Array(l.max * 4), 4).setUsage(THREE.DynamicDrawUsage), b = new THREE.InstancedBufferAttribute(new Float32Array(l.max * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iA', a); g.setAttribute('iB', b); g.instanceCount = 0;
      const o = { key: name + (l.key ?? ''), vertexPars: PLACE + extraPars, normal: normal ?? 'objectNormal = turnY(objectNormal, iB.x);', transform: sway, trans: l.trans ?? 0, fragPars: l.fragPars, color: l.color, glow: l.glow };
      const mats = [].concat(l.mat).map((m) => paint(m, { ...o, trans: m.userData.trans ?? o.trans, color: m.userData.color ?? o.color, key: o.key + (m.userData.key ?? '') }));
      const mesh = new THREE.Mesh(g, mats.length > 1 ? mats : mats[0]);
      if (mats.length > 1) l.geo.groups.forEach((x) => g.addGroup(x.start, x.count, x.materialIndex));
      mesh.frustumCulled = false; mesh.receiveShadow = l.receive ?? true; mesh.castShadow = !!l.shadow; mesh.name = name; scene.add(mesh);
      if (l.shadow) {
        mesh.customDepthMaterial = dark(name, sway, extraPars, l.cut);
        mesh.onBeforeRender = () => { g.instanceCount = mesh.userData.n; }; mesh.onBeforeShadow = () => { g.instanceCount = mesh.userData.shade; };
      }
      mesh.userData = { n: 0, shade: 0 }; if (reflect && (l === lods.at(-1) || l.mirror)) mesh.layers.enable(1);
      return mesh;
    });
    // stand-ins that are only ever drawn into the shadow maps
    this.shade = shade; this.shades = shade.map((l) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = l.geo.index; for (const k in l.geo.attributes) g.setAttribute(k, l.geo.attributes[k]);
      for (const k of ['iA', 'iB']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(l.max * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial(l.cut ? { map: l.cut, alphaTest: 0.38 } : {}));   // three reads the cut-out from this one
      m.frustumCulled = false; m.castShadow = true; m.userData = { n: 0 }; m.onBeforeRender = () => { g.instanceCount = 0; }; m.onBeforeShadow = (_, o, c, sc) => { g.instanceCount = l.cast === undefined || !sun || sun.shadow.getCamera(l.cast) === sc ? m.userData.n : 0; };
      m.customDepthMaterial = dark(name, sway, extraPars, l.cut); scene.add(m); return m;
    });
    this.sphere = new THREE.Sphere(); this.total = 0;
  }
  get(i, j) {
    const k = i * 4096 + j; let c = this.cells.get(k); if (c) return c;
    const list = [], r = rng((i * 73856093) ^ (j * 19349663) ^ (this.seed * 83492791)); let lo = 1e9, hi = -1e9;
    this.fill(r, i * this.cell, j * this.cell, this.cell, (x, y, z, s, t, a = 0, b = 0) => { list.push(x, y, z, s, t, a, b); lo = Math.min(lo, y); hi = Math.max(hi, y); });
    c = { a: Float32Array.from(list), n: list.length / 7, x: (i + 0.5) * this.cell, z: (j + 0.5) * this.cell, y: (lo + hi) / 2, r: Math.hypot(this.cell * 0.71, (hi - lo) / 2) + this.bound };
    this.cells.set(k, c); return c;
  }
  /** lets things grow around a place he will come to; stops when the time is up. True when all is there */
  ahead(x, z, until) {
    const c = this.cell, R = this.reach + 34, i1 = Math.floor((x + R) / c), j1 = Math.floor((z + R) / c), j0 = Math.floor((z - R) / c);
    for (let i = Math.floor((x - R) / c); i <= i1; i++) for (let j = j0; j <= j1; j++) { if (this.cells.has(i * 4096 + j) || Math.hypot((i + 0.5) * c - x, (j + 0.5) * c - z) > R + c) continue; this.get(i, j); if (performance.now() > until) return false; }
    return true;
  }
  /** fills the buffers for this view; plants just outside the picture still cast their shadows into it */
  update(cam, frustum, q = 1) {
    const { cell, lods, meshes } = this, px = cam.position.x, pz = cam.position.z, R = this.reach, i0 = Math.floor((px - R) / cell), i1 = Math.floor((px + R) / cell), j0 = Math.floor((pz - R) / cell), j1 = Math.floor((pz + R) / cell);
    const near = [], A = meshes.map((m) => m.geometry.attributes.iA.array), B = meshes.map((m) => m.geometry.attributes.iB.array), n = meshes.map(() => 0), extra = meshes.map(() => []);
    this.made = 0; const many = this.warm ? 1e9 : this.lots ? 420 : 24;                                                    // `lots`: he has just been set down somewhere else
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const cx = (i + 0.5) * cell, cz = (j + 0.5) * cell, d = Math.hypot(cx - px, cz - pz); if (d > R + cell) continue;
      const known = this.cells.has(i * 4096 + j); if (!known && this.made > many) continue; if (!known) this.made++;
      const c = this.get(i, j); if (!c.n) continue;
      this.sphere.center.set(cx, c.y, cz); this.sphere.radius = c.r;
      const seen = frustum.intersectsSphere(this.sphere) && !(d > 45 && hidden(cx, cz, cell * 0.71 + this.bound * 0.5, c.y + c.r));
      if (!seen && d > 34 + cell) continue;
      near.push(c, d, seen);
    }
    const put = (l, a, k, s, u = 0) => { const w = n[l]; if (w >= lods[l].max) return; const o = w * 4, P = A[l], Q = B[l]; P[o] = a[k]; P[o + 1] = a[k + 1]; P[o + 2] = a[k + 2]; P[o + 3] = a[k + 3] * s; Q[o] = a[k + 4]; Q[o + 1] = (k * 0.6180339) % 1; Q[o + 2] = a[k + 5] + u; Q[o + 3] = a[k + 6]; n[l] = w + 1; };
    const sc = this.scale ?? 1, pick = (d) => { let l = 0; while (l < lods.length && d > lods[l].far * (l < lods.length - 1 ? sc : 1)) l++; return l; };
    // small plants are looked at one by one where a cell is only partly in the picture
    const small = this.bound < 4, F = frustum.planes, up = this.bound * 0.4, rad = this.bound * 0.75, inside = (x, y, z, r) => { for (let i = 0; i < 6; i++) { const p = F[i], m = p.normal; if (m.x * x + m.y * y + m.z * z + p.constant < -r) return false; } return true; };
    const whole = (c, cx, cz) => { for (let i = 0; i < 6; i++) { const p = F[i], m = p.normal; if (m.x * cx + m.y * c.y + m.z * cz + p.constant < c.r) return false; } return true; };
    if (this.soft) this.gather(near, put, pick, inside, whole, cam, q, sc, A, B, n);
    else for (let e = 0; e < near.length; e += 3) {
      const c = near[e], d = near[e + 1], seen = near[e + 2], a = c.a, h = cell * 0.71, l0 = pick(Math.max(0, d - h)), l1 = pick(d + h), sift = small && seen && d < 40 && !whole(c, c.x, c.z);
      if (l0 === l1) { if (l0 >= lods.length) continue; const L = lods[l0], m = Math.floor(c.n * L.keep * q) * 7; if (seen) { for (let k = 0; k < m; k += 7) if (!sift || inside(a[k], a[k + 1] + up, a[k + 2], rad)) put(l0, a, k, L.grow ?? 1); } else extra[l0].push(c, m); continue; }
      for (let k = 0, q0 = 0; k < a.length; k += 7, q0++) { const l = pick(Math.hypot(a[k] - px, a[k + 2] - pz)); if (l >= lods.length || q0 >= c.n * lods[l].keep * q || (sift && !inside(a[k], a[k + 1] + up, a[k + 2], rad))) continue; if (seen) put(l, a, k, lods[l].grow ?? 1); else extra[l].push(c, -k - 1); }
    }
    // shadows: a plant is needed where its shadow falls into the picture, and only in the shadow map that this part of the picture reads
    const E = cam.matrixWorld.elements, fx = -E[8], fy = -E[9], fz = -E[10], cd = this.light?.shadow._cascadeData, tall = this.bound * 0.8, z0 = (cd?.[0].y || 34.6) + tall * 2, z1 = (cd?.[1].x || 31) - tall * 2, sl = Math.hypot(SUN.x, SUN.z), run = tall * sl / SUN.y * 0.5, sx = -SUN.x / sl * run, sz = -SUN.z / sl * run, sr = Math.hypot(run, tall * 0.5) + 0.5;
    this.shades.forEach((m, k) => {
      const L = this.shade[k], lo = L.from ?? (k ? this.shade[k - 1].far : -1), X = m.geometry.attributes.iA.array, Y = m.geometry.attributes.iB.array, one = this.light && L.cast !== undefined, h = cell * 0.71; let w = 0;
      for (let e = 0; e < near.length; e += 3) { const c = near[e], d = near[e + 1]; if (one ? d + h <= lo * sc || d - h > L.far * sc : d <= lo * sc || d > L.far * sc) continue; const a = c.a, z = Math.floor(c.n * L.keep) * 7;
        for (let k = 0; k < z && w < L.max; k += 7) { const x = a[k], y = a[k + 1], zz = a[k + 2];
          if (one) { const dp = (x - px) * fx + (y - cam.position.y) * fy + (zz - pz) * fz; if (L.cast ? dp < z1 : dp > z0) continue; const dd = Math.hypot(x - px, zz - pz); if (dd <= lo * sc || dd > L.far * sc || !inside(x + sx, y + tall * 0.4, zz + sz, sr)) continue; }
          const u = w * 4; X[u] = x; X[u + 1] = y; X[u + 2] = zz; X[u + 3] = a[k + 3]; Y[u] = a[k + 4]; Y[u + 1] = (k * 0.6180339) % 1; Y[u + 2] = a[k + 5]; Y[u + 3] = a[k + 6]; w++; } }
      m.userData.n = w; m.visible = w > 0; for (const at of [m.geometry.attributes.iA, m.geometry.attributes.iB]) { at.clearUpdateRanges(); at.addUpdateRange(0, w * 4); at.needsUpdate = true; }
    });
    this.total = 0;
    meshes.forEach((m, l) => {
      m.userData.n = n[l]; this.total += n[l];
      if (lods[l].shadow) for (let e = 0; e < extra[l].length; e += 2) { const a = extra[l][e].a, k = extra[l][e + 1]; if (k < 0) put(l, a, -k - 1, lods[l].grow ?? 1); else for (let w = 0; w < k; w += 7) put(l, a, w, lods[l].grow ?? 1); }
      m.userData.shade = lods[l].shadow ? n[l] : 0; m.geometry.instanceCount = m.userData.n; m.visible = n[l] > 0;
      for (const at of [m.geometry.attributes.iA, m.geometry.attributes.iB]) { at.clearUpdateRanges(); at.addUpdateRange(0, n[l] * 4); at.needsUpdate = true; }
    });
  }
  /** the quiet way: with distance the plants of a cell go one by one, each shrinking before it is gone, while the others grow a little; every plant changes its detail at a slightly different distance.
      soft: [[distance, how many of them, size], ...]; seen from above, where the ground shows between them, all of them stay */
  gather(near, put, pick, inside, whole, cam, q, sc, A, B, n) {
    const T = this.soft, px = cam.position.x, py = cam.position.y, pz = cam.position.z, h = this.cell * 0.71, up = this.bound * 0.4, rad = this.bound * 0.75, N = this.lods.length, FADE = 0.07, far2 = this.lods.map((l, i) => (l.far * (i < this.lods.length - 1 ? sc : 1)) ** 2);
    for (let e = 0; e < near.length; e += 3) {
      if (!near[e + 2]) continue; const c = near[e], d = near[e + 1], a = c.a, u = d / sc; let i = 0; while (i < T.length - 2 && u > T[i + 1][0]) i++;
      const t = Math.min(1, Math.max(0, (u - T[i][0]) / (T[i + 1][0] - T[i][0]))), high = Math.min(1, Math.max(0, ((py - c.y - 5) / Math.max(d, 1) - 0.10) / 0.25)) * Math.min(1, Math.max(0, (230 - d) / 90)), k0 = T[i][1] + (T[i + 1][1] - T[i][1]) * t, keep = (k0 + (Math.max(k0, 0.9 - 0.4 * Math.min(1, d / 260)) - k0) * high) * q * (1 + FADE), g0 = T[i][2] + (T[i + 1][2] - T[i][2]) * t, grow = g0 + (1 - g0) * high;
      const m = Math.min(c.n, Math.ceil(c.n * keep)), l0 = pick(Math.max(0, d - h) * 0.9), l1 = pick((d + h) * 1.1), sift = d < 60 && !whole(c, c.x, c.z); if (l0 >= N) continue; const full = c.n * (keep - FADE);
      if (l0 === l1 && !sift) {                     // most cells are far away: straight through
        const P = A[l0], Q = B[l0], M = Math.min(m, this.lods[l0].max - n[l0]); let o = n[l0] * 4; n[l0] += Math.max(0, M);
        for (let j = 0, k = 0; j < M; j++, k += 7, o += 4) { P[o] = a[k]; P[o + 1] = a[k + 1]; P[o + 2] = a[k + 2]; P[o + 3] = a[k + 3] * (j < full ? grow : grow * (keep - j / c.n) / FADE); Q[o] = a[k + 4]; Q[o + 1] = (k * 0.6180339) % 1; Q[o + 2] = high; Q[o + 3] = 0; }
        continue;
      }
      for (let j = 0, k = 0; j < m; j++, k += 7) {
        if (sift && !inside(a[k], a[k + 1] + up, a[k + 2], rad)) continue; let l = l0;
        if (l0 !== l1) { const x = a[k] - px, z = a[k + 2] - pz, f = 0.9 + 0.2 * ((j * 0.7548777) % 1), dd = (x * x + z * z) * f * f; while (l < N && dd > far2[l]) l++; if (l >= N) continue; }
        put(l, a, k, j < full ? grow : grow * (keep - j / c.n) / FADE, high);
      }
    }
  }
}
