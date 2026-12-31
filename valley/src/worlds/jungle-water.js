// The stream across the track: a skin of water that remembers what went through it. Wheels and feet push it, rings run to the banks and come back, foam and stirred mud drift off with the flow.
import * as THREE from 'three';
import { NOISE, bite } from './base.js';
import { U, HAZE_G, tex } from '../look.js';
import { clamp, lerp, smooth } from '../noise.js';
import { at } from '../land.js';
import { FORD, POOL, stream, pool, poolTex } from './jungle-land.js';
import { Splash } from './jungle-splash.js';

const SPAN = 26, STEP = 1 / 60, SPEED = 2.0, SRC = 18, p = new THREE.Vector3(), q = new THREE.Vector3();
export class Water {
  constructor(w, g, small) {
    this.w = w; this.g = g; this.live = !small; this.N = g.level > 0 ? 256 : 384; this.org = new THREE.Vector2(); this.src = []; this.due = 0; this.rain = 0; this.idle = 99; this.wheels = [0, 1, 2, 3].map(() => ({ p: new THREE.Vector3(), in: 0, was: 0, wet: 0 })); this.feet = new Map(); this.near = false;
    // ---- where there is water at all: depth (metres, red) and how much of the ground is stream bed (green), seen from above
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let s = -26; s <= 26; s += 4) for (let d = -FORD.reach - 6; d <= FORD.reach + 6; d += 6) { at(FORD.s + s, d, p); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const M = 512, D = new Uint16Array(M * M * 2), H = THREE.DataUtils.toHalfFloat, W = x1 - x0, L = z1 - z0; this.box = [x0, z0, W, L]; this.soak = async () => { for (let j = 0; j < M; j++, await bite()) for (let i = 0; i < M; i++) { const x = x0 + (i + 0.5) / M * W, z = z0 + (j + 0.5) / M * L, n = w.near(x, z), k = n.d < 60 ? stream(n.s, n.side, x, z)[0] : 0; D[(j * M + i) * 2] = H(k > 0.001 ? FORD.level - w.h(x, z) : -1); D[(j * M + i) * 2 + 1] = H(k); } map.needsUpdate = true; };
    const map = new THREE.DataTexture(D, M, M, THREE.RGFormat, THREE.HalfFloatType); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true; this.map = map;
    at(FORD.s, 0, p); const h = p.heading; this.c = new THREE.Vector3(p.x, FORD.level, p.z); this.flow = new THREE.Vector2(Math.cos(h), -Math.sin(h)).multiplyScalar(0.55);          // it runs from left to right
    this.u = { tRip: { value: null }, uOrg: { value: this.org }, tBed: { value: map }, uBox: { value: new THREE.Vector4(x0, z0, 1 / W, 1 / L) }, uLevel: { value: 0 }, uLive: { value: this.live ? 1 : 0 }, uFlow: { value: this.flow }, uTexel: { value: SPAN / this.N } };
    /** what the floor needs to know: the slope of the moving water, the bed, the light that dances on it */
    this.rip = { uniforms: this.u, glsl: /* glsl */`uniform sampler2D tRip, tBed; uniform vec2 uOrg, uFlow; uniform vec4 uBox; uniform float uLevel, uLive, uTexel;
      vec4 rip(vec2 w){ vec2 u = (w-uOrg)/${SPAN.toFixed(1)}; vec2 b = abs(u-0.5); return max(b.x,b.y) > 0.497 || uLive < 0.5 ? vec4(0.0) : texture2D(tRip, u); }
      vec2 ripple(vec2 w){ float e = uTexel; vec2 u = abs((w-uOrg)/${SPAN.toFixed(1)}-0.5); return vec2(rip(w+vec2(e,0.0)).r-rip(w-vec2(e,0.0)).r, rip(w+vec2(0.0,e)).r-rip(w-vec2(0.0,e)).r)/(2.0*e)*smoothstep(0.495,0.44,max(u.x,u.y)); }
      vec2 land(vec2 w){ vec2 u = (w-uBox.xy)*uBox.zw; return u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0 ? vec2(-1.0,0.0) : texture2D(tBed, u).rg; }
      float sparkle(vec2 w){ float e = uTexel*2.0; vec4 c = rip(w); float l = rip(w+vec2(e,0.0)).r+rip(w-vec2(e,0.0)).r+rip(w+vec2(0.0,e)).r+rip(w-vec2(0.0,e)).r-4.0*c.r; vec2 q = (w-uFlow*uTime*0.55)*1.7+0.35*vec2(vn(w*1.3+uTime*0.5), vn(w*1.3+7.0-uTime*0.45)); float m = 1.0; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 o = vec2(x,y), id = floor(q)+o, d = o+0.5+0.40*sin(uTime*0.9+6.2831*vec2(h21(id),h21(id+31.7)))-fract(q); m = min(m, dot(d,d)); } return clamp(pow(m,1.6)*1.7-0.12-l*9.0, -0.4, 1.6); }` };
    if (this.live) this.engine(); this.surface(); this.splash = new Splash(w, this, small);
  }
  /** the memory of the water: height now, height before, foam, mud */
  engine() {
    const N = this.N, o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(N, N, o)); this.u.tRip.value = this.rt[0].texture; const c2 = (SPEED * STEP / (SPAN / N)) ** 2; this.S = new Float32Array(SRC * 4);
    this.sim = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tP: { value: null }, uShift: { value: new THREE.Vector2() }, uS: { value: Array.from({ length: SRC }, () => new THREE.Vector4(0, 0, 1, 0)) }, uK: { value: Array.from({ length: SRC }, () => new THREE.Vector2()) }, ...this.u }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
      fragmentShader: /* glsl */`varying vec2 vU; uniform sampler2D tP, tBed; uniform vec2 uShift, uOrg, uFlow; uniform vec4 uBox, uS[${SRC}]; uniform vec2 uK[${SRC}];
        float dep(vec2 w){ vec2 u = (w-uBox.xy)*uBox.zw; return u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0 ? -1.0 : texture2D(tBed, u).r; }
        void main(){ vec2 uv = vU+uShift, e = vec2(1.0/${N.toFixed(1)}, 0.0), w = uOrg+vU*${SPAN.toFixed(1)}; vec2 m = abs(uv-0.5); if (max(m.x,m.y) > 0.4985){ gl_FragColor = vec4(0.0); return; } float dx = ${(SPAN / N).toFixed(5)}; vec4 c = texture2D(tP, uv); float d0 = dep(w);
          vec4 L = texture2D(tP, uv-e.xy), R = texture2D(tP, uv+e.xy), D = texture2D(tP, uv-e.yx), T = texture2D(tP, uv+e.yx); float k = 0.955;
          if (d0 > 0.0){ /* in the stream the banks throw the rings back */ k = mix(0.975, 0.9935, smoothstep(0.0,0.10,d0)); if (dep(w-vec2(dx,0.0)) <= 0.0) L.r = c.r; if (dep(w+vec2(dx,0.0)) <= 0.0) R.r = c.r; if (dep(w-vec2(0.0,dx)) <= 0.0) D.r = c.r; if (dep(w+vec2(0.0,dx)) <= 0.0) T.r = c.r; }
          float sum = L.r+R.r+D.r+T.r, h = c.r+(c.r-c.g)*k+${c2.toFixed(5)}*(sum-4.0*c.r); h = mix(h, sum*0.25, 0.012); vec2 fl = uFlow*${STEP.toFixed(5)}/${SPAN.toFixed(1)}*step(0.0,d0); vec4 a = texture2D(tP, uv-fl), b = (texture2D(tP, uv-fl+e.xy*1.3)+texture2D(tP, uv-fl-e.xy*1.3)+texture2D(tP, uv-fl+e.yx*1.3)+texture2D(tP, uv-fl-e.yx*1.3))*0.25;
          float foam = mix(a.b, b.b, 0.10)*0.982, silt = mix(a.a, b.a, 0.30)*0.9955;
          for (int i=0;i<${SRC};i++){ vec4 s = uS[i]; if (s.w == 0.0) continue; vec2 r = (w-s.xy)/s.z; float g = exp(-dot(r,r)); h += s.w*g; foam += uK[i].x*g; silt += uK[i].y*g; }
          foam += 0.30*smoothstep(0.026,0.070,abs(h-c.r))*smoothstep(0.0,0.05,d0); float edge = smoothstep(0.498,0.46,max(m.x,m.y)); h *= mix(0.9,1.0,edge); gl_FragColor = vec4(clamp(h,-0.30,0.30), clamp(c.r,-0.30,0.30), min(foam,0.80), min(silt,1.0)); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sim); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad); this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  /** a push into the water: where, how wide, how strong (metres in one step), foam, mud */
  push(x, z, r, v, foam = 0, silt = 0) { if (this.src.length < 90) this.src.push([x, z, r, v, foam, silt]); }
  surface() {
    // the net of the water lies on the very corners of the net of the ground, so that both meet in the same line at the bank
    const w = this.w, C = 0.75, P = [], D = [], I = [], ix = new Map(), [x0, z0, W, L] = this.box, v = (i, j) => { const k = i * 8192 + j; let n = ix.get(k); if (n !== undefined) return n; n = P.length / 3; const x = i * C, z = j * C; P.push(x, FORD.level, z); D.push(FORD.level - w.h(x, z)); ix.set(k, n); return n; };
    for (let j = Math.floor(z0 / C); j * C < z0 + L; j++) for (let i = Math.floor(x0 / C); i * C < x0 + W; i++) { const n = w.near((i + 0.5) * C, (j + 0.5) * C); if (n.d > 58 || stream(n.s, n.side, (i + 0.5) * C, (j + 0.5) * C)[0] < 0.55) continue; let deep = -9; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) deep = Math.max(deep, FORD.level - w.h((i + a) * C, (j + b) * C)); if (deep < 0) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), e = v(i + 1, j + 1); I.push(a, c, b, b, c, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); g.computeBoundingSphere();
    this.mirror = this.live && this.g.level < 2; if (this.mirror) { this.mt = new THREE.WebGLRenderTarget(this.g.level ? 576 : 704, this.g.level ? 324 : 396, { type: THREE.HalfFloatType, generateMipmaps: false }); this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(1); this.cam.matrixAutoUpdate = false; }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, uniforms: { ...this.u, uTime: U.uTime, uSunO: U.uSunO, uHa: U.uHa, uHb: U.uHb, uHs: U.uHs, uHd: U.uHd, tM: { value: this.mt?.texture ?? null }, uM: { value: (this.mm = new THREE.Matrix4()) }, uMir: { value: 0 }, tC: { value: tex('jungle-spray') } },
      vertexShader: 'attribute float aDepth; varying float vD; varying vec3 vW; varying vec4 vM; uniform mat4 uM; void main(){ vD = aDepth; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vM = uM*w; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`#define LIVE ${this.live ? 1 : 0}
        varying float vD; varying vec3 vW; varying vec4 vM; uniform float uTime, uMir; uniform vec3 uSunO; uniform sampler2D tM, tC; ${NOISE} ${HAZE_G} ${this.rip.glsl}
        float roof(vec2 k, float l){ return smoothstep(0.25,0.6,textureLod(tC, fract(k)*0.47+0.015, l).a); }
        void main(){ vec3 v = cameraPosition-vW; float dist = length(v); v /= dist; vec2 w = vW.xz; vec4 r = rip(w); vec2 g = ripple(w); g /= 1.0+0.9*length(g);
          /* the water's own small waves, drawn out along the flow, livelier where it is shallow */
          vec2 f = normalize(uFlow), a = vec2(dot(w,f), dot(w,vec2(-f.y,f.x))); float shal = smoothstep(0.30,0.05,vD), t = uTime; vec2 q1 = vec2(a.x*1.5-t*1.0, a.y*2.9), q2 = vec2(a.x*4.1-t*2.1+sin(a.y*2.0), a.y*7.3), q3 = vec2(a.x*0.8+t*0.35, a.y*1.4+t*0.12); float e = 0.06, near = smoothstep(46.0,10.0,dist);
          #define WV(o) (vn(q1+o*vec2(1.5,2.9))*0.030+vn(q3+o*vec2(0.8,1.4))*0.040+vn(q2+o*vec2(4.1,7.3))*(0.006+0.010*shal)*near)
          float w0 = WV(vec2(0.0)); vec2 s = (vec2(WV(vec2(e,0.0)), WV(vec2(0.0,e)))-w0)/e; g += f*s.x+vec2(-f.y,f.x)*s.y; 
#if LIVE
 { /* where it was churned it stays rough for a while */ vec2 cq = (w-uFlow*t)*9.0; float c0 = vn(cq)+0.5*vn(cq*2.3+3.0); g += (vec2(vn(cq+vec2(0.25,0.0))+0.5*vn(cq*2.3+vec2(3.57,3.0)), vn(cq+vec2(0.0,0.25))+0.5*vn(cq*2.3+vec2(3.0,3.57)))-c0)*1.5*smoothstep(0.03,0.6,r.b)*near; }
#endif
 vec3 n = normalize(vec3(-g.x, 1.0, -g.y)); float nv = max(dot(n,v),0.0), F = 0.02+0.98*pow(1.0-nv,4.6); F = min(F, 0.92);
          vec3 rv = reflect(-v, n); rv.y = abs(rv.y); vec3 sky = hazeG(rv); vec2 k = rv.xz/(rv.y+0.22)*0.62+w*0.045; float lv = 1.0+dist*0.05, gap = (1.0-roof(k,lv))*(1.0-0.9*roof(k.yx*0.73+0.37,lv)); vec3 c = sky*mix(0.16, 1.0, gap*smoothstep(0.08,0.5,rv.y)+0.35*smoothstep(0.25,0.05,rv.y));
          if (uMir > 0.0){ vec2 u = vM.xy/vM.w+vec2(dot(n.xz,vec2(viewMatrix[0][0],viewMatrix[2][0])), abs(dot(n.xz,vec2(viewMatrix[0][2],viewMatrix[2][2])))*1.4)*vec2(0.16,0.30)*mix(1.0,0.45,smoothstep(8.0,40.0,dist)); c = mix(c, min(texture2D(tM, clamp(u, 0.003, 0.997)).rgb, vec3(1.15)), uMir); }
          float deep = max(vD+r.r*0.6, 0.0), way = deep/max(v.y,0.22), silt = clamp(r.a*1.2, 0.0, 1.0), T = exp(-way*mix(1.15, 7.0, silt)); vec3 lit = hazeG(vec3(0.0,1.0,0.0))*0.55+uHs*0.10, body = mix(vec3(0.052,0.058,0.022), vec3(0.150,0.108,0.060), silt)*lit*2.0;
          /* foam: a net of bubbles that tears as it ages */
          float fm = clamp(r.b,0.0,1.0);
#if LIVE
 { vec2 fq = (w-uFlow*uTime)*2.6; float n0 = vn(fq*1.7+3.0), l1 = 1.0-abs(vn(fq*2.6+n0*1.6)*2.0-1.0), l2 = 1.0-abs(vn(fq*6.1+n0*2.0+9.0)*2.0-1.0), l3 = vn(fq*17.0); float lace = l1*l1*0.45+l2*l2*0.42+l3*0.22; fm = smoothstep(1.04-0.95*fm, 1.30-0.75*fm, lace+0.10*n0)*smoothstep(0.01,0.18,fm); }
#endif
 fm = max(fm, smoothstep(0.06,0.0,vD)*smoothstep(0.52,0.72,fb((w-uFlow*uTime*0.3)*3.1+3.0))*0.40);
          float sunny = smoothstep(0.7,2.0,dot(c,vec3(0.3,0.6,0.1))); vec3 hv = normalize(v+uSunO); vec3 spark = vec3(1.0,0.90,0.66)*(pow(max(dot(n,hv),0.0),900.0)*20.0+pow(max(dot(n,hv),0.0),160.0)*0.12)*sunny;
          float A = 1.0-T*(1.0-F); vec3 o = c*F+body*(1.0-F)*(1.0-T)+spark; o = mix(o, lit*vec3(1.05,1.03,0.92)*mix(0.75, 1.45, vn((w-uFlow*uTime)*31.0)), fm*0.62); A = mix(A, 1.0, fm*0.62); float edge = smoothstep(0.0,0.035,vD+r.r*0.35); vec3 d = -v; float hz = hazeAmtG(dist, cameraPosition.y, vW.y-cameraPosition.y); o = mix(o, hazeG(d)*A, hz); gl_FragColor = vec4(o*edge, A*edge); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.renderOrder = 2; this.mesh.name = 'water'; w.root.add(this.mesh); this.m = m; this.ball = new THREE.Sphere();
  }
  begin() { this.fresh = true; this.src.length = 0; this.splash.begin(); for (const o of this.wheels) { o.in = o.was = o.wet = 0; o.hot = false; } }
  /** depth of the water at a place of this world: the stream's, or the few centimetres of a puddle */
  depth(x, z) { const n = this.w.near(x, z); if (n.d > 60) return 0; const s = n.s, side = n.side, d = Math.abs(s - FORD.s) < 24 ? FORD.level - this.w.h(x, z) : 0; return d > 0.01 ? d : Math.abs(side) < POOL.half ? pool(s, side) * 0.07 : 0; }
  update(dt, t, r) {
    const w = this.w, y0 = w.root.position.y, calm = this.g.story?.calm ? 0.55 : 1, P = r.root.position; this.u.uLevel.value = y0 + FORD.level; const dist = Math.hypot(P.x - this.c.x, P.z - this.c.z); this.near = dist < 85; this.t = t;
    // ---- the wheels
    const R = r.rides?.jeep, on = r.ride === R && !r.next; this.hold = (this.hold ?? 0) + dt; const span = this.hold, go = span >= STEP * 0.98; if (go) this.hold = 0; /* on fast screens two or three pictures share one push */
    if (R?.wheels.length) R.wheels.forEach((o, i) => { const c = this.wheels[i]; if (!c) return; o.o.getWorldPosition(p); if (!c.hot) { c.p.copy(p); (c.q ??= new THREE.Vector3()).copy(p); c.hot = true; } const v = Math.min(18, Math.hypot(p.x - c.p.x, p.z - c.p.z) / Math.max(dt, 1e-3)); const d = on ? this.depth(p.x, p.z) : 0; c.v = v; c.was = c.in; c.in = d; c.front = o.front; c.side = Math.sign((p.x - P.x) * Math.cos(r.heading) - (p.z - P.z) * Math.sin(r.heading)); c.wet = d > 0.02 ? 1 : Math.max(0, c.wet - dt / 6);
      const deep = smooth(0.02, 0.22, d); if (go && d > 0.01 && v > 0.25) { const fx = -Math.sin(r.heading), fz = -Math.cos(r.heading), n = Math.min(4, Math.max(1, Math.round(span / STEP))), k = Math.min(1, span / STEP / n) * calm, f = Math.min(v, 14) / 14, wh = smooth(1.2, 7, v); for (let u = 0; u < n; u++) { const b = (u + 1) / n, X = lerp(c.q.x, p.x, b), Z = lerp(c.q.z, p.z, b), n1 = 0.35 + 1.3 * Math.random(), n2 = 0.35 + 1.3 * Math.random(), j = (Math.random() - 0.5) * 0.16;
          this.push(X + fx * 0.32, Z + fz * 0.32, 0.25, ((0.0010 + 0.0125 * f) * deep + 0.0012 * f) * k * n1, 0.030 * f * n2 * wh * k, 0.03 * deep * k); this.push(X - fx * 0.30 + fz * j, Z - fz * 0.30 - fx * j, 0.24, -((0.0010 + 0.0135 * f) * deep + 0.0012 * f) * k * n2, 0.10 * f * (0.25 + 0.75 * deep) * n1 * wh * k, 0.045 * deep * k); } }
      this.splash.wheel(i, p.x, d > 0.055 ? y0 + FORD.level : p.y - 0.47, p.z, r.heading, v, c.side, o.front, (d > 0.055 ? smooth(0.05, 0.20, d) : smooth(0.01, 0.06, d) * 0.42) * smooth(1.9, 6.5, v) * calm); if (d > 0.02 && c.was <= 0.02 && v > 1.2 && on) this.enter(i, p, v, d); c.p.copy(p); if (go) c.q.copy(p); });
    this.sound(dt, r, dist);
    // ---- whoever wades through on his own feet
    const Z = w.zoo; if (this.live && Z && this.near) for (const [b, k] of [...Z.pack.map((b) => [b, 0.6]), [Z.cow, 1.3], [Z.calf, 0.5]]) if (b.body.visible) for (const l of b.legs) { const was = this.feet.get(l) ?? 0, d = Math.max(0, FORD.level - w.h(l.now.x, l.now.z)) * (Math.hypot(l.now.x - this.c.x, l.now.z - this.c.z) < 50 ? 1 : 0), low = d > 0.02 && l.now.y < FORD.level + 0.05; if (low) { const v = Math.min(9, b.v); this.push(l.now.x, l.now.z, 0.16 + 0.10 * k, (l.air > 0 ? 0.010 : -0.004) * k * (0.4 + v * 0.22), 0.10 * smooth(1, 7, v), 0.03); if (!was) { this.push(l.now.x, l.now.z, 0.26 * k + 0.1, -0.035 * k * (0.4 + v * 0.14), 0.5, 0.2); this.splash.foot(l.now.x, y0 + FORD.level, l.now.z, b.yaw + Math.PI, v, k); this.g.sound?.cue?.('wade', { x: l.now.x, y: y0, z: l.now.z, gain: 0.35 * k * (0.4 + v * 0.1), foot: true }); } } this.feet.set(l, low ? 1 : 0); }
    // ---- drops from the leaves
    this.rain -= dt; if (this.rain < 0) { this.rain = 0.10 + Math.random() * 0.45; const a = Math.random() * 6.28, d = 2 + 9 * Math.sqrt(Math.random()); this.push(P.x - Math.sin(r.heading) * 6 + Math.cos(a) * d, P.z - Math.cos(r.heading) * 6 + Math.sin(a) * d, 0.09, -0.016 - 0.016 * Math.random()); }
    this.splash.update(dt, t, r); this.due = Math.min(this.due + dt, STEP * 3);
  }
  enter(i, P, v, d) { const k = smooth(1, 14, v) * (d > 0.06 ? 1 : 0.4); this.last ??= -9; if (this.t - this.last > 0.16) { this.last = this.t; this.g.sound?.cue?.('splash', { x: P.x, y: P.y, z: P.z, gain: 0.25 + 0.75 * k, deep: d > 0.06 }); } this.push(P.x, P.z, 0.42, -0.05 * k, 0.5 * k, 0.2); }
  sound(dt, r, dist) { this.wade = (this.wade ?? 0) - dt; const deep = Math.max(...this.wheels.map((o) => (o.v > 0.6 ? o.in : 0))); if (deep > 0.02 && this.wade < 0) { const v = r.v; this.wade = lerp(0.30, 0.13, smooth(1, 12, v)); this.g.sound?.cue?.('wade', { gain: (0.18 + 0.82 * smooth(0.5, 13, v)) * (deep > 0.06 ? 1 : 0.4), speed: v }); } this.brook = (this.brook ?? 0) - dt; if (dist < 48 && this.brook < 0) { this.brook = 2.3; this.g.sound?.cue?.('brook', { x: this.c.x, y: r.root.position.y, z: this.c.z, gain: smooth(48, 8, dist) }); } this.leak = (this.leak ?? 1) - dt; if (this.leak < 0) { this.leak = 0.7 + Math.random() * 2.6; const a = Math.random() * 6.28, P = r.root.position; this.g.sound?.cue?.('plink', { x: P.x + Math.cos(a) * 7, y: P.y, z: P.z + Math.sin(a) * 7, gain: 0.5 + 0.5 * Math.random() }); } }
  /** just before the picture: the water moves on, then the stream looks up at the trees */
  draw(renderer, cam, frustum) {
    const old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate, ac = renderer.autoClear; renderer.shadowMap.autoUpdate = false; this.mesh.visible = this.near;
    if (this.live && this.rt) {
      const r = this.g.rider.root.position, h = this.g.rider.heading, C = SPAN / this.N, ox = Math.round((r.x - Math.sin(h) * 5.5 - SPAN / 2) / C) * C, oz = Math.round((r.z - Math.cos(h) * 5.5 - SPAN / 2) / C) * C, u = this.sim.uniforms, wet = this.near || this.src.length > 0; if (wet) this.idle = 0; else this.idle += this.due;
      if (this.fresh) { this.fresh = false; for (const t of this.rt) { renderer.setRenderTarget(t); renderer.clear(); } this.org.set(ox, oz); }
      let steps = Math.floor(this.due / STEP + 1e-3); this.due -= steps * STEP; if (this.idle > 4) { steps = 0; this.src.length = 0; } const S = this.src.splice(0), per = Math.ceil(S.length / Math.max(1, steps)); if (!steps) this.src.push(...S.slice(-30));
      for (let i = 0; i < steps; i++) { const sx = i ? 0 : (ox - this.org.x) / SPAN, sz = i ? 0 : (oz - this.org.y) / SPAN; if (!i) this.org.set(ox, oz); u.uShift.value.set(sx, sz); for (let k = 0; k < SRC; k++) { const a = k < per ? S[i * per + k] : null; if (a) { u.uS.value[k].set(a[0], a[1], a[2], a[3] || 1e-6); u.uK.value[k].set(a[4], a[5]); } else u.uS.value[k].w = 0; } u.tP.value = this.rt[0].texture; renderer.autoClear = false; renderer.setRenderTarget(this.rt[1]); renderer.render(this.sc, this.ortho); this.rt.reverse(); }
      this.u.tRip.value = this.rt[0].texture;
    }
    this.m.uniforms.uMir.value = 0; if (this.mirror && this.near) { this.ball.copy(this.mesh.geometry.boundingSphere).applyMatrix4(this.mesh.matrixWorld); this.ball.radius = 14; this.ball.center.set(this.c.x, this.w.root.position.y + FORD.level, this.c.z); const seen = frustum.intersectsSphere(this.ball), k = smooth(62, 50, cam.position.distanceTo(this.ball.center)); if (seen && k > 0) { this.m.uniforms.uMir.value = k; this.look(renderer, cam); } }
    renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh;
  }
  look(renderer, cam) {
    const c = this.cam, Y = this.w.root.position.y + FORD.level; c.fov = cam.fov; c.aspect = cam.aspect; c.near = 0.3; c.far = 9500; c.updateProjectionMatrix(); c.matrixWorld.multiplyMatrices(M1.makeScale(1, -1, 1).premultiply(M2.makeTranslation(0, 2 * Y, 0)), cam.matrixWorld).multiply(M2.makeScale(1, -1, 1)); c.matrix.copy(c.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.position.set(cam.position.x, 2 * Y - cam.position.y, cam.position.z);
    this.mm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = PL.setComponents(0, 1, 0, -Y + 0.03).applyMatrix4(c.matrixWorldInverse), v = V4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements, o = V5.set((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(o)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.mesh.visible = false; const dome = this.w.dome.position; q.copy(dome); dome.copy(c.position); this.w.dome.updateMatrixWorld(); renderer.autoClear = true; renderer.setRenderTarget(this.mt); renderer.clear(); renderer.render(this.w.scene, c); dome.copy(q); this.w.dome.updateMatrixWorld(); this.mesh.visible = true;
  }
}
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), PL = new THREE.Plane(), V4 = new THREE.Vector4(), V5 = new THREE.Vector4();
