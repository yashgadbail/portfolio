// A few long rollers that cross the way in the first part of the ocean: the big wave sends them ahead. They rise over a flat bank, run towards him and die away again.
// In water this shallow a wave is a single hump on a level sea, so nothing ever lies lower than the sea itself. Whoever rides slowly is lifted and set down. Whoever is fast leaves the crest.
import * as THREE from 'three';
import { U } from './look.js';
import { smooth } from './noise.js';

/** metres of the way: where they begin to rise and are full, where they begin to sink and are gone; LONG from crest to crest, FAST towards him, HIGH the crests in turn, THIN how narrow a hump is, WIDE how far they reach to both sides */
const A0 = 104, A1 = 142, B1 = 236, B0 = 272, LONG = 37, FAST = 1.6, HIGH = [1.10, 0.62, 1.32, 0.85], THIN = 0.15, WIDE = 185, N = HIGH.length, ROUND = LONG * N;
const now = () => (U.uTime.value * FAST) % ROUND;
/** height of the water above the level sea, at a place of this world (metres) */
export function swell(x, z, ph = now()) {
  const u = -z, e = smooth(A0, A1, u) * smooth(B0, B1, u) * smooth(WIDE, WIDE * 0.35, Math.abs(x)); if (e <= 0) return 0;
  const q = (u + 0.26 * x + 5 * Math.sin(x * 0.023 + 0.6) + ph) / LONG, i = Math.floor(q), c = Math.cosh((q - i - 0.5) * LONG * THIN); return e * HIGH[((i % N) + N) % N] * Math.max(0, 1 / (c * c) - 0.0154) / 0.9846;
}
const f = (v) => v.toFixed(4), GLSL = /* glsl */`uniform float uPh;
float hump(vec2 p){ float u = -p.y, e = smoothstep(${f(A0)},${f(A1)},u)*(1.0-smoothstep(${f(B1)},${f(B0)},u))*(1.0-smoothstep(${f(WIDE * 0.35)},${f(WIDE)},abs(p.x))); float q = (u+0.26*p.x+5.0*sin(p.x*0.023+0.6)+uPh)/${f(LONG)}, i = floor(q), c = cosh((q-i-0.5)*${f(LONG * THIN)}); i = mod(i, ${f(N)}); float a = ${HIGH.slice(0, -1).map((h, k) => `i < ${k + 0.5} ? ${f(h)} : `).join('')}${f(HIGH.at(-1))}; return e*a*max(0.0, 1.0/(c*c)-0.0154)/0.9846; }
vec3 swell(vec2 p){ float h = hump(p); return vec3(h, hump(p+vec2(0.12,0.0))-h, hump(p+vec2(0.0,0.12))-h)*vec3(1.0, 8.3333, 8.3333); }`;

export class Swell {
  /** o: the ocean, whose water is already there. The rollers are the same water, word for word, only that it leans */
  constructor(o) {
    this.o = o; const nu = 118, nx = 84, P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nx; j++) { const a = j / nx * 2 - 1; P.push(Math.sign(a) * Math.abs(a) ** 1.5 * WIDE, 0, -(A0 + (B0 - A0) * i / nu)); if (i && j) { const n = i * (nx + 1) + j; I.push(n - nx - 2, n - nx - 1, n - 1, n - nx - 1, n, n - 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); let s = o.sea.material.fragmentShader; const put = (a, b) => { if (!s.includes(a)) throw new Error('the water has changed: ' + a); s = s.replace(a, () => b); };
    put('void main(){', `uniform mat4 uM; ${GLSL} void main(){ vec3 G = swell(vW.xz); if (G.x < 0.004) discard; float high = G.x;`);
    // what it mirrors: the picture knows the sea as a level mirror, so the ray is sent on for a while and looked up where it gets to
    put('vec3 n = normalize(vec3(n2.x,1.0,n2.y)); vec2 uv = vM.xy/vM.w+', 'vec3 N = normalize(vec3(-G.y,1.0,-G.z)), n = normalize(vec3(n2.x-G.y,1.0,n2.y-G.z)), R0 = reflect(-v,N); R0.y = max(R0.y,0.004); vec4 mm = uM*vec4(vW+R0*clamp(dist*2.0,5.0,240.0),1.0); vec2 uv = mm.xy/max(mm.w,0.01)+');
    put('r /= ws;', 'r /= ws; { vec2 o = abs(uv-0.5)*2.0; r = mix(r, hazeO(R0)*0.8, smoothstep(0.86,0.99,max(o.x,o.y))); }');          // past the edge of that picture: plain sky
    put('vec3 sand = vec3(0.050,0.046,0.044)*', 'vec3 sand = exp(-high*vec3(3.2,2.0,1.6))*vec3(0.050,0.046,0.044)*'); put('*cau*near*fz', '*cau*near*fz*exp(-high*vec3(4.2,3.0,2.8))');
    // light from behind goes through where the water is thin, right under the crest
    put('vec3 q = vW-cameraPosition;', 'float thin = smoothstep(0.30,1.25,high), face = clamp(dot(vec3(-G.y,0.0,-G.z),v)*7.0,0.0,1.0); c += vec3(0.012,0.050,0.047)*thin*face*(0.05+1.6*pow(max(dot(-v,uSunO),0.0),3.0))*(0.6+0.8*w0)*(1.0-f); vec3 q = vW-cameraPosition;');
    put('lap(vW.xz, 0.0)', 'lap(vW.xz, high)');
    this.u = { uPh: { value: 0 } }; this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...o.sea.material.uniforms, ...this.u }, vertexShader: `varying vec3 vW; varying vec4 vM; uniform mat4 uM; ${GLSL} void main(){ vec4 w = modelMatrix*vec4(position.x, hump(position.xz)-0.003, position.z, 1.0); vW = w.xyz; vM = uM*w; gl_Position = projectionMatrix*viewMatrix*w; }`, fragmentShader: s }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -11; o.root.add(this.mesh);          // before the sea, which then has nothing to do underneath
    this.h = null; this.last = 0; this.air = null;
  }
  begin() { this.air = null; this.last = 0; this.h = null; }
  update(dt, r) {
    this.u.uPh.value = now(); this.mesh.visible = this.o.all || r.s > A0 - 420 && r.s < B0 + 240 || r.way !== this.o.way; const g = window.__game, P = r.root.position, x = P.x, z = P.z, h = swell(x, z), w = this.h === null || dt < 1e-3 ? 0 : (h - this.h) / dt; if (dt < 1e-3) return; this.h = h;
    if (g?.cross?.now || g?.cross?.cut || r.act || r.uturn || r.next) { this.air = null; this.last = 0; return; }
    const vx = -Math.sin(r.heading) * r.v, vz = -Math.cos(r.heading) * r.v, ahead = (t) => swell(x + vx * t, z + vz * t, now() + FAST * t);
    if (this.air) {
      // in the air his height counts from the water below him, and that sinks away: his own arc is kept here
      const a = this.air; if (r.fly <= 0) { this.air = null; this.last = 0; return; } a.w -= 8.2 * dt; a.y += a.w * dt; a.far += r.v * dt; r.fly = Math.max(1e-3, a.y - h); r.vy = (a.y + a.w * dt - ahead(dt) - r.fly) / dt; this.up = r.fly;
    } else {
      // where the water under him has stopped rising faster: only a real crest, taken fast, throws him off
      this.calm = Math.max(0, (this.calm ?? 0) - dt); if (!this.calm && w < this.last && this.last > 1.2 && r.v > 12.6 && r.fly <= 0) { const vy = this.last * 1.4; let y = h, q = vy, over = 0, t = 0; for (; t < 2; t += 1 / 30) { q -= 8.2 / 30; y += q / 30; const d = y - ahead(t + 1 / 30); if (d <= 0) break; over = Math.max(over, d); }
        if (t > 0.45 && over > 0.15) { const a = { y: h, w: vy, far: 0 }; if (r.launch(vy, (sec) => { this.air = null; this.last = 0; this.calm = 0.4; this.landed?.(a.far, sec, r); })) { this.air = a; r.vy = (a.y + a.w * dt - ahead(dt)) / dt; this.jumped?.(r); } } }
      this.last = w;
    }
  }
}
export const ZONE = [A0, A1, B1, B0];
