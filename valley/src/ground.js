// The ground itself: hills with scanned earth and rock, the gravel road with its two worn tracks.
import * as THREE from 'three';
import { N, CELL, HALF, H, D, STEPS, ROAD_HALF, at, height, crop, lakeD } from './land.js';
import { paint, tex, SUN } from './look.js';
import { smooth, clamp, vnoise } from './noise.js';

export const TINT = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
vec3 meadow(vec2 p){                                                  // the green of this spot; ground and grass blades share it
  float a = vn(p*0.021), b = vn(p*0.13+7.0), c = vn(p*0.9+3.0);
  vec3 g = mix(vec3(0.070,0.132,0.026), vec3(0.158,0.222,0.050), a);
  g = mix(g, vec3(0.270,0.255,0.095), smoothstep(0.66,0.97,b)*0.45);
  return g*(0.82+0.36*c);
}`;

export let maskTex;
export const tiles = [];                                              // pieces of the land, so that what lies behind a hill can be left out
export function buildGround(scene, trees) {
  // what grows here, plus the shade of trees painted ahead of time for the parts the shadow maps do not reach
  const mask = new Uint8Array(N * N * 4), shade = new Float32Array(N * N);
  for (const t of trees) {
    const rx = t.r, h = t.h, ox = -SUN.x / SUN.y * h * 0.62, oz = -SUN.z / SUN.y * h * 0.62, k = Math.ceil((rx + 3) / CELL);
    const ci = Math.round((t.x + ox + HALF) / CELL), cj = Math.round((t.z + oz + HALF) / CELL);
    for (let j = cj - k; j <= cj + k; j++) for (let i = ci - k; i <= ci + k; i++) if (i >= 0 && j >= 0 && i < N && j < N) { const d = Math.hypot(i * CELL - HALF - t.x - ox, j * CELL - HALF - t.z - oz); const n = j * N + i; shade[n] = Math.max(shade[n], smooth(rx + 1.5, rx * 0.45, d)); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const n = j * N + i, c = crop(i * CELL - HALF, j * CELL - HALF), k = n * 4; mask[k] = c.sun * 255; mask[k + 1] = c.lavender * 255; mask[k + 2] = clamp(D[n] / 25) * 255; mask[k + 3] = 255 - shade[n] * 175; }
  maskTex = new THREE.DataTexture(mask, N, N); maskTex.minFilter = maskTex.magFilter = THREE.LinearFilter; maskTex.needsUpdate = true;

  const nrm = (i, j) => { const a = H[j * N + Math.max(0, i - 1)], b = H[j * N + Math.min(N - 1, i + 1)], c = H[Math.max(0, j - 1) * N + i], d = H[Math.min(N - 1, j + 1) * N + i], x = a - b, z = c - d, l = Math.hypot(x, 2 * CELL, z); return [x / l, 2 * CELL / l, z / l]; };
  const mat = paint(new THREE.MeshStandardMaterial({ roughness: 1 }), {
    key: 'ground', uniforms: { tMask: { value: maskTex }, tGround: { value: tex('ground') }, tGroundN: { value: tex('ground_n') }, tCliff: { value: tex('cliff') }, tCliffN: { value: tex('cliff_n') }, tGroundR: { value: tex('ground_r') }, tCliffR: { value: tex('cliff_r') } },
    vertexPars: 'varying vec3 vW; varying vec3 vN;', transform: 'vW = position; vN = normal;',
    fragPars: `varying vec3 vW; varying vec3 vN; uniform sampler2D tMask, tGround, tGroundN, tCliff, tCliffN, tGroundR, tCliffR; ${TINT}
      vec3 gN, gX, gY; float gRock;
      vec4 tri(sampler2D t, vec3 p, vec3 n, float k){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x+w.y+w.z; return textureGrad(t, p.zy*k, gX.zy*k, gY.zy*k)*w.x + textureGrad(t, p.xz*k, gX.xz*k, gY.xz*k)*w.y + textureGrad(t, p.xy*k, gX.xy*k, gY.xy*k)*w.z; }`,
    color: /* glsl */`
      gX = dFdx(vW); gY = dFdy(vW);
      { vec4 mk = texture2D(tMask, (vW.xz+${HALF.toFixed(1)})/${(CELL * N).toFixed(1)} + ${(0.5 / N).toFixed(6)}); vec3 n = normalize(vN); float far = length(vHaze);
        vec3 g = meadow(vW.xz), e = texture2D(tGround, vW.xz*0.31).rgb, e2 = texture2D(tGround, vW.xz*0.047).rgb;
        float lum = dot(e, vec3(0.333)), lum2 = dot(e2, vec3(0.333));
        vec3 grass = g*(0.55+2.6*lum)*(0.75+1.5*lum2)*0.92;
        float bush = smoothstep(0.56,0.74, vn(vW.xz*0.17+3.0)*0.55+vn(vW.xz*0.61)*0.45), herb = vn(vW.xz*0.38+11.0)*vn(vW.xz*1.27);          // from far away: bushes, herbs, paler dry grass
        grass *= mix(1.0, mix(1.16, 0.46, bush)*(0.78+0.75*herb), smoothstep(45.0,150.0,far));
        vec3 soil = mix(e*vec3(1.05,0.80,0.52), vec3(0.20,0.125,0.065), 0.35);
        float in_ = mk.r;                                              // sunflower field: soil close by, a sea of gold from far away
        float row = vn(vW.xz*0.55)*0.6+vn(vW.xz*1.7)*0.4;
        vec3 gold = mix(vec3(0.16,0.20,0.025), vec3(0.98,0.58,0.030), smoothstep(0.36,0.66,row));
        vec3 c = mix(grass, mix(soil*0.75+g*0.22, gold, smoothstep(110.0,260.0,far)), smoothstep(0.35,0.7,in_));
        vec3 lav = mix(vec3(0.10,0.16,0.06), vec3(0.34,0.20,0.62), smoothstep(0.30,0.62,row));
        c = mix(c, mix(soil*0.6+g*0.3, lav, smoothstep(30.0,120.0,far)), smoothstep(0.35,0.7,mk.g));
        float wet = smoothstep(1.7, 0.25, vW.y+vn(vW.xz*0.5)*0.5);
        c = mix(c, vec3(0.42,0.34,0.22)*(0.5+1.7*lum), wet*0.92); c *= mix(1.0, 0.45, smoothstep(0.45,-0.35,vW.y));
        gRock = smoothstep(0.80, 0.62, n.y+(vn(vW.xz*0.35)-0.5)*0.16);
        vec3 r = c; if (gRock > 0.003) { r = tri(tCliff, vW, n, 0.085).rgb; r = mix(r, vec3(dot(r, vec3(0.3,0.55,0.15))), 0.72)*vec3(1.75,1.68,1.55)*(0.55+1.4*tri(tCliff, vW, n, 0.021).g); }
        c = mix(c, r, gRock);
        diffuseColor.rgb = c*mix(mk.a, 1.0, smoothstep(60.0,20.0,far)*0.85);
        vec3 t1 = texture2D(tGroundN, vW.xz*0.31).xyz*2.0-1.0; vec3 t2 = gRock > 0.003 ? tri(tCliffN, vW, n, 0.085).xyz*2.0-1.0 : vec3(0.0);
        float k = smoothstep(160.0, 10.0, far); vec2 b = mix(t1.xy*0.9, t2.xy*1.5, gRock)*mix(k, 1.0, gRock); gN = normalize(n+vec3(b.x,0.0,-b.y)); }`,
    rough: `{ float wet = smoothstep(1.1, 0.15, vW.y+vn(vW.xz*0.5)*0.4); roughnessFactor = mix(clamp(mix(texture2D(tGroundR, vW.xz*0.31).g, gRock > 0.003 ? tri(tCliffR, vW, normalize(vN), 0.085).g : 0.0, gRock)*1.10+0.04, 0.35, 1.0), 0.16, wet*0.85); }`,
    normalMap: 'normal = normalize((viewMatrix*vec4(gN,0.0)).xyz);',
  });
  const T = 24, per = (N - 1) / T;                                   // tiles, so what is behind the rider costs nothing
  for (let tj = 0; tj < T; tj++) for (let ti = 0; ti < T; ti++) {
    const i0 = ti * per, j0 = tj * per, mx = (i0 + per / 2) * CELL - HALF, mz = (j0 + per / 2) * CELL - HALF, st = Math.hypot(mx + 20, mz + 170) > 430 ? 2 : 1, m = per / st + 1, V = [], Q = [], I = [];
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = i0 + i * st, b = j0 + j * st; V.push(a * CELL - HALF, H[b * N + a], b * CELL - HALF); Q.push(...nrm(a, b)); if (i && j) { const n = j * m + i; I.push(n - m - 1, n - 1, n - m, n - m, n - 1, n); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I);
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.layers.enable(1); scene.add(mesh); let top = -99; for (let i = 1; i < V.length; i += 3) top = Math.max(top, V[i]); mesh.userData.tile = true; tiles.push({ mesh, x: mx, z: mz, r: per * CELL * 0.71, top });
  }

  // ---- the road: a ribbon with a worn crown, wheel tracks and ragged grassy edges
  const cols = 17, W = 2.7, V = [], Q = [], I = [], p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let s = 0; s <= STEPS; s++) for (let c = 0; c < cols; c++) {
    const side = (c / (cols - 1) * 2 - 1) * W; at(s, side, p);
    const y = p.y + 0.035 - 0.035 * Math.exp(-((Math.abs(side) - 0.78) ** 2) / 0.05) + 0.012 * vnoise(s * 0.9, side * 2), e = smooth(ROAD_HALF - 0.1, W, Math.abs(side));
    V.push(p.x, y * (1 - e) + (height(p.x, p.z) - 0.03) * e, p.z); Q.push(side, s);
    if (s && c) { const n = s * cols + c; I.push(n - cols - 1, n - cols, n - 1, n - cols, n, n - 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); g.computeVertexNormals();
  const rm = paint(new THREE.MeshStandardMaterial({ roughness: 0.95, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), {
    key: 'road', uniforms: { tPath: { value: tex('path') }, tPathN: { value: tex('path_n') }, tPathR: { value: tex('path_r') }, tMask: { value: maskTex } }, vertexPars: 'varying vec2 vR; varying vec3 vW; varying vec3 vN;', transform: 'vR = uv; vW = position; vN = normal;',
    fragPars: `varying vec2 vR; varying vec3 vW; varying vec3 vN; uniform sampler2D tPath, tPathN, tPathR, tMask; ${TINT} vec3 gN;`,
    color: /* glsl */`
      { vec2 u = vW.xz*0.36; vec3 e = texture2D(tPath, u).rgb, e2 = texture2D(tPath, u*0.17+0.3).rgb; float lum = dot(e, vec3(0.333));
        float side = abs(vR.x)+(vn(vW.xz*1.9)-0.5)*0.55+(vn(vW.xz*7.0)-0.5)*0.22;
        float track = exp(-pow((abs(vR.x)-0.78)/0.34, 2.0));
        vec3 gravel = mix(vec3(0.62,0.45,0.27), vec3(0.78,0.62,0.42), vn(vW.xz*0.4))*(0.35+1.55*lum)*(0.72+0.9*dot(e2, vec3(0.333)));
        float peb = vn(vW.xz*26.0)*vn(vW.xz*61.0+5.0); gravel *= 0.82+0.75*peb*smoothstep(8.0,2.5,length(vHaze));
        gravel *= mix(0.92, 1.18, track);
        float tuft = smoothstep(0.52,0.66,vn(vW.xz*2.3+9.0))*smoothstep(0.42,0.12,abs(vR.x))*0.75 + smoothstep(1.35,1.9,side)*0.8;
        vec3 c = mix(gravel, meadow(vW.xz)*(0.5+1.8*lum), clamp(tuft,0.0,0.9));
        diffuseColor = vec4(c*mix(texture2D(tMask, (vW.xz+${HALF.toFixed(1)})/${(CELL * N).toFixed(1)}).a, 1.0, smoothstep(60.0,20.0,length(vHaze))), smoothstep(2.35, 1.75, side));
        vec3 t = texture2D(tPathN, u).xyz*2.0-1.0; gN = normalize(normalize(vN)+vec3(t.x,0.0,-t.y)*0.9*smoothstep(90.0,8.0,length(vHaze))); }`,
    rough: 'roughnessFactor = clamp(texture2D(tPathR, vW.xz*0.36).g*1.05+0.05, 0.4, 1.0);',
    normalMap: 'normal = normalize((viewMatrix*vec4(gN,0.0)).xyz);',
  });
  const rd = new THREE.Mesh(g, rm); rd.receiveShadow = true; rd.renderOrder = 1; scene.add(rd);
}
