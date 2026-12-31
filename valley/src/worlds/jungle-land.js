// The lie of the land in the forest: where the stream runs, where the wheel tracks hold water, and the floor of leaves, moss and mud over it.
import * as THREE from 'three';
import { NOISE } from './base.js';
import { paint, tex } from '../look.js';
import { clamp, lerp, smooth, rng, vnoise as noise2 } from '../noise.js';

const vn = (x, y) => 0.5 + 0.5 * noise2(x, y), G = (x, w) => Math.exp(-Math.pow(Math.abs(x / w), 3));
/** this world begins at FROM. The forest from OLD on stood there first: whatever its shapes and random rows count from stays at OLD, so that nothing in it moves */
export const FROM = 1500, OLD = 1770;
/** the old gate, and the giant that fell across it and the road */
export const GATE = 1742;
/** the ford: metre on the road, half its width, the water's level above this world's zero, how far the stream can be followed to each side, how deep it is */
export const FORD = { s: 1976, half: 5.6, level: -0.12, reach: 50, deep: 0.36 };
/** metres from the middle of the stream, measured along the road */
const middle = (side) => FORD.s - 0.13 * side + 4.2 * (1 - Math.cos(side * 0.083)) * (side < 0 ? 1 : -0.7) + 1.1 * Math.sin(side * 0.21) * smooth(3, 12, Math.abs(side));
/** the stream at a place: [how much of the ground belongs to it 0..1, height of the ground there] */
const out = [0, 0];
export function stream(s, side, x, z) {
  const a = Math.abs(side); out[0] = 0; if (a > FORD.reach + 6 || Math.abs(s - FORD.s) > 40) return out;
  const wild = smooth(2.2, 5, a), d = Math.abs(s - middle(side)) * 0.98 + (wild && x !== undefined ? wild * ((vn(x * 0.31 + 2, z * 0.31) - 0.5) * 2.6 + (vn(x * 0.9, z * 0.9 + 4) - 0.5) * 0.8) : 0), w = lerp(FORD.half, 4.4, smooth(14, 34, a)), t = d / w;
  const bed = t < 1 ? -FORD.deep * (1 - Math.pow(Math.max(t, 0), 2.4)) + (wild ? wild * 0.10 * (vn(x * 0.6 + 9, z * 0.6) - 0.5) : 0) : (d - w) * lerp(0.075, 0.13, wild) + wild * 0.10 * smooth(0, 0.8, d - w); out[0] = (1 - smooth(w + 1.2, w + (wild ? 5.2 : 7), d)) * (1 - smooth(FORD.reach - 5, FORD.reach + 4, a)); out[1] = FORD.level + bed; return out;
}
/** inside the water or on its bare bank, so that nothing is planted there */
export const wetland = (s, side, m = 0) => { const a = Math.abs(side); return a < FORD.reach && Math.abs(s - middle(side)) < lerp(FORD.half, 4.4, smooth(14, 34, a)) + m; };

// ---- puddles: long lenses in the two wheel tracks, drawn once into a strip along the road; the same strip tells the wheels when they are in one
export const POOL = { from: 1350, to: 2400, half: 2.56, w: 3072, h: 64 };
const track = (s) => -0.16 * Math.sin((s - 1770) * 0.061);
function pools() {
  const { w, h } = POOL, D = new Uint8Array(w * h), R = rng(61), L = []; for (let s = 1722; s < 2392; s += lerp(6, 21, R())) { const both = R() < 0.42, k = R() < 0.5 ? -1 : 1, len = lerp(2.6, 7.6, R()); if (Math.abs(s - FORD.s) < 15) continue; L.push([s, k * 0.79, len, lerp(0.26, 0.42, R())]); if (both) L.push([s + lerp(-2, 2, R()), -k * 0.79, len * lerp(0.5, 1.1, R()), lerp(0.24, 0.40, R())]); if (both && R() < 0.5) L.push([s, 0, len * 0.5, 0.55]); }
  { const Q = rng(1561); for (let s = 1452; s < 1690; s += lerp(7, 23, Q())) { const k = Q() < 0.5 ? -1 : 1, len = lerp(2.4, 7.2, Q()); L.push([s, k * 0.79, len, lerp(0.26, 0.42, Q())]); if (Q() < 0.4) L.push([s + lerp(-2, 2, Q()), -k * 0.79, len * lerp(0.5, 1.1, Q()), lerp(0.24, 0.40, Q())]); } }
  for (let i = 0; i < w; i++) { const s = lerp(POOL.from, POOL.to, i / w), near = L.filter((a) => Math.abs(a[0] - s) < a[2] * 1.6); if (!near.length) continue; for (let j = 0; j < h; j++) { const side = ((j + 0.5) / h * 2 - 1) * POOL.half; let v = 0; for (const [a, c, len, wide] of near) v = Math.max(v, Math.exp(-Math.pow(Math.abs((s - a) / len), 2.6)) * Math.exp(-Math.pow(Math.abs((side - c - track(s)) / wide), 2.2)) * (0.72 + 0.5 * vn(s * 0.9 + 3, side * 1.6))); D[j * w + i] = clamp(v, 0, 1) * 255; } }
  const t = new THREE.DataTexture(D, w, h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
let strip; export const poolTex = () => (strip ??= pools());
/** how much of a puddle there is at a place on the road, 0..1 */
export const pool = (s, side) => { const i = Math.round((s - POOL.from) / (POOL.to - POOL.from) * POOL.w), j = Math.floor((side / POOL.half * 0.5 + 0.5) * POOL.h); return i < 0 || i >= POOL.w || j < 0 || j >= POOL.h ? 0 : smooth(0.42, 0.62, poolTex().image.data[j * POOL.w + i] / 255); };

/** the floor. rip: { uniforms, glsl } of the water that moves (jungle-water.js); from: the metre where aRoad counts from */
export function floor(rip, from, far) {
  const t = (n) => ({ value: tex(n) }), m = paint(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'jfloor' + (far ? 1 : 0), uniforms: { tL: t('jungle-litter'), tLN: t('jungle-litter_n'), tM: t('mud'), tMN: t('mud_n'), tG: t('ground'), tC: t('jungle-spray'), tPool: { value: poolTex() }, ...rip.uniforms },
    vertexPars: 'attribute vec2 aRoad; varying vec3 vW, vN, vWw; varying vec2 vRd;', transform: 'vW = position; vN = normal; vRd = aRoad; vWw = (modelMatrix*vec4(position,1.0)).xyz;',
    fragPars: /* glsl */`varying vec3 vW, vN, vWw; varying vec2 vRd; uniform sampler2D tL, tLN, tM, tMN, tG, tC, tPool; uniform float uTime; float gR, gW, gSky; vec3 gD; ${NOISE} ${rip.glsl}
      float roof(vec2 k, float l){ return smoothstep(0.25,0.6,textureLod(tC, fract(k)*0.47+0.015, l).a); }
      vec2 grad(float v, vec2 q){ vec2 a = dFdx(q), b = dFdy(q); float d = a.x*b.y-a.y*b.x, va = dFdx(v), vb = dFdy(v); return abs(d) < 1e-9 ? vec2(0.0) : clamp(vec2(va*b.y-vb*a.y, vb*a.x-va*b.x)/d, vec2(-1.5), vec2(1.5)); }`,
    color: /* glsl */`{ gR = 0.9; gSky = 1.0; vec3 n0 = normalize(vN); float dist = length(vHaze), side = vRd.x, s = vRd.y-${(OLD - from).toFixed(1)}, as = abs(side); vec2 q = vW.xz; bool onroad = vRd.y > -200.0;
      float big = fb(q*0.11+4.0), mid = fb(q*0.47), fine = vn(q*3.1);
      /* the same floor laid twice, turned and shifted, one showing through the other in patches: no repeat to be seen */
      vec2 u1 = q*0.385, u2 = mat2(0.74,-0.67,0.67,0.74)*q*0.31+0.37; float w = smoothstep(0.42,0.58, vn(q*0.62+7.0)*0.7+fine*0.3); vec3 l1 = texture2D(tL, u1).rgb, l2 = texture2D(tL, u2).rgb; vec4 n1 = texture2D(tLN, u1), n2 = texture2D(tLN, u2); float h = mix(n1.b, n2.b, w); vec3 lit = mix(l1, l2, w); vec2 r1 = n1.xy*2.0-1.0, r2 = n2.xy*2.0-1.0; r2 = vec2(0.74*r2.x-0.67*r2.y, 0.67*r2.x+0.74*r2.y); vec2 rel = mix(r1, r2, w);
      lit *= mix(vec3(1.55,1.42,1.30), vec3(2.45,2.10,1.75), smoothstep(0.30,0.62,big))*mix(0.72, 1.18, mid);
      /* moss and low green in drifts, thickest between the leaves */
      vec3 gr = texture2D(tG, q*0.42).rgb; float gl = dot(gr, vec3(0.3,0.6,0.1)); float moss = smoothstep(0.50,0.66, mid*0.62+big*0.50+(0.42-h)*0.16)*smoothstep(1.5,2.6,as); vec3 green = mix(vec3(0.040,0.072,0.016), vec3(0.115,0.150,0.036), smoothstep(0.15,0.55,gl))*(0.55+1.1*gl)*(0.7+0.6*fine); vec3 c = mix(lit, green, moss*0.88*(1.0-0.55*smoothstep(0.32,0.5,h))); rel *= 1.0-0.35*moss;
      /* the track: mud pressed smooth in two ruts, crumbs and leaves between and beside them */
      float cx = side+0.16*sin(s*0.061), x = abs(cx)-0.79, rut = exp(-pow(abs(x/0.27),4.0)), path = onroad ? 1.0-smoothstep(1.25,2.15, as+(mid-0.5)*1.5+(h-0.35)*0.5) : 0.0; vec3 md = texture2D(tM, q*0.52).rgb, md2 = texture2D(tM, q.yx*0.143+0.3).rgb; vec2 mr = texture2D(tMN, q*0.52).xy*2.0-1.0; float ml = dot(md, vec3(0.4,0.4,0.2)); vec3 mud = vec3(0.098,0.066,0.040)*(0.30+2.6*ml)*(0.55+1.5*dot(md2,vec3(0.333)));
      float strew = smoothstep(0.30,0.52,h)*smoothstep(0.34,0.60, mid*0.6+vn(q*1.3+3.0)*0.5)*(1.0-0.80*rut); float bare = path*(1.0-0.92*strew); c = mix(c, mud, bare); rel = mix(rel, mr*1.15, bare);
      float mane = path*smoothstep(0.42,0.10,abs(cx))*smoothstep(0.44,0.62,mid*0.55+fine*0.45); c = mix(c, green*1.05, mane*0.7);
      /* blocks of the tyres pressed into the ruts */
      float tx = x/0.115, tr = smoothstep(0.10,0.24,abs(fract(s*7.5+0.5*step(0.0,x)+abs(tx)*0.42)-0.5))*smoothstep(1.25,0.95,abs(tx))*smoothstep(0.08,0.22,abs(tx)), keep = path*smoothstep(0.38,0.70,vn(vec2(s*0.55,sign(cx)*3.0))*0.75+0.35*mid)*smoothstep(16.0,6.0,dist)*(0.6+0.6*fine); c *= 1.0-0.34*rut*path; c *= 1.0-0.13*tr*keep; gR = mix(mix(0.92,0.80,moss), mix(0.62,0.44,rut), bare);
      /* ground slope of the ruts */
      vec2 across = grad(side, q); float wall = -x/0.27*rut*pow(abs(x/0.27),2.0)*sign(cx); gD = vec3(rel.x, 0.0, -rel.y)*(1.0-0.75*smoothstep(26.0,60.0,dist)); gD.xz += across*wall*0.85*path; { float e = 0.02; vec2 along = vec2(-across.y, across.x); float t2 = smoothstep(0.10,0.24,abs(fract((s+e)*7.5+0.5*step(0.0,x)+abs(tx)*0.42)-0.5))*smoothstep(1.25,0.95,abs(tx))*smoothstep(0.08,0.22,abs(tx)); gD.xz += along*(t2-tr)*0.45*keep; }
      /* everything is darker and smoother where it is wet: near the stream, under it, round the puddles */
      vec2 bed = land(vWw.xz); float above = vWw.y-uLevel, soak = bed.y*smoothstep(0.42,0.06,above+0.10*(mid-0.5)); float under = bed.y*smoothstep(0.02,-0.02,above);
      vec4 pl = texture2D(tPool, vec2((s+${(OLD - POOL.from).toFixed(1)})/${(POOL.to - POOL.from).toFixed(1)}, side/${(POOL.half * 2).toFixed(3)}+0.5)); float pv = onroad ? pl.r*step(as,${POOL.half.toFixed(2)})-0.16*(h-0.30)-0.10*(ml-0.25) : 0.0; gW = smoothstep(0.38,0.70,pv)*(1.0-bed.y); float damp = max(soak, smoothstep(0.10,0.46,pv));
      c = mix(c, c*c*2.2+c*0.26, damp*0.72); gR = mix(gR, 0.30, damp*0.8); gD *= 1.0-0.35*damp; if (under > 0.0) c *= mix(vec3(1.0), vec3(0.80,0.78,0.55), under)*(1.0+under*sparkle(vWw.xz));
      if (gW > 0.0){ vec2 g = ripple(vWw.xz)+vec2(sin(q.x*7.0+uTime*0.9)+sin(q.y*11.0-uTime*1.1), sin(q.y*9.0+uTime*0.8)+sin(q.x*13.0+uTime))*0.0012; c = mix(c, c*0.55+vec3(0.022,0.018,0.010), gW); gR = mix(gR, 0.035, smoothstep(0.2,0.7,gW)); gD = mix(gD, vec3(-g.x,0.0,-g.y), gW);
        vec3 rv = reflect(normalize(vHaze*mat3(viewMatrix)), normalize(vec3(-g.x*1.6,1.0,-g.y*1.6))); vec2 k = rv.xz/(abs(rv.y)+0.22)*0.62+vW.xz*0.045; float lv = 3.2+dist*0.06; gSky = mix(1.0, mix(0.46, 1.08, (1.0-roof(k,lv))*(1.0-0.75*roof(k.yx*0.73+0.37,lv))), gW); }
      diffuseColor = vec4(c, 1.0); }`,
    rough: 'roughnessFactor = clamp(gR, 0.03, 1.0);', normalMap: '{ vec3 n = normalize(vN); normal = normalize((viewMatrix*vec4(normalize(n+gD*0.95),0.0)).xyz); }' });
  const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nfloat f90_ = material.specularF90, r_ = material.roughness; material.roughness = max(r_, 0.30); material.specularF90 *= 0.10; material.specularColorBlended *= 0.55;').replace('#include <lights_fragment_maps>', 'material.roughness = r_; material.specularF90 = f90_;\n#include <lights_fragment_maps>\nradiance *= gSky;'); }; return m;
}
