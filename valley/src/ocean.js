// The second world: a planet covered by a hand's breadth of water, a black hole for a sun, and a wave as high as a cathedral.
import { ahead } from './sky.js';
import * as THREE from 'three';
import { pmrem } from './breath.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { U, HAZE_O, photo, material } from './look.js';
import { blackHole, HOLE } from './blackhole.js';
import { fenceMaterial, postGeometry } from './fence.js';
import { clamp, lerp, smooth, rng } from './noise.js';
import { Solids } from './ways.js'; import { Swell, swell } from './ocean-swell.js';

export const FROM = 35, OLD = 335, LEAVE = 815;                      // metres along the road: where he comes in, where the first land began, where it ends. All shapes are measured from OLD
/** There is no road out here, only a line of lanterns: nearly straight, so that the sky can stand still. `side` metres to the right of it */
const BEND = 9, WAVE = 78;
export function lane(s, side, out) { const q = (s - OLD) / WAVE, x = BEND * Math.sin(q), k = BEND / WAVE * Math.cos(q), l = Math.hypot(k, 1); out.set(x + side / l, 0, -s + k * side / l); out.heading = Math.atan2(-k, 1); out.slope = 0; return out; }
const at = lane;
/** from which metre to which the wave comes round in front of him, and where it stands then: how far to the right of the way its shoulder ends, how much it is turned towards him (radians), which part of it is shoulder. For a wide screen, and for a tall one, which sees much less to the side */
const COME = [455, 684], SHOW = [[0.07, 0.36, 0.50], [-0.13, 0.62, 0.35]];
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ return vn(p)*0.5+vn(p*2.03+3.1)*0.25+vn(p*4.1+7.7)*0.125+vn(p*8.3+1.3)*0.0625; }`;
const STARS = /* glsl */`
uniform sampler2D tStars; uniform mat3 uGal;
float h33(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 points(vec3 d, float k, float many, float more){ // single stars, as fine as the screen allows
  vec3 a = abs(d); vec2 u; float f; if (a.x >= a.y && a.x >= a.z){ u = d.yz/a.x; f = d.x > 0.0 ? 1.0 : 2.0; } else if (a.y >= a.z){ u = d.xz/a.y; f = d.y > 0.0 ? 3.0 : 4.0; } else { u = d.xy/a.z; f = d.z > 0.0 ? 5.0 : 6.0; }
  u *= k; vec2 c = floor(u), w = fwidth(u); float px = max(w.x,w.y); if (px > 0.6) return vec3(0.0); vec2 gx = dFdx(u), gy = dFdy(u); float calm = smoothstep(0.10,0.42,abs(gx.x*gy.y-gx.y*gy.x)/(px*px)); /* a star drawn out into an arc fades */ float r = h33(vec3(c, f)); if (r > many*more*4.0) return vec3(0.0); float r2 = h33(vec3(c.yx+7.0, f+9.0)), r3 = h33(vec3(c+31.0, f+3.0)); vec2 q = fract(u)-(0.25+0.5*vec2(r2,r3)); float s = 0.80*px; float b = pow(h33(vec3(c+77.0, f)), 5.0);
  return mix(vec3(1.0,0.72,0.50), vec3(0.62,0.78,1.0), r3)*(0.035+4.2*b*b)*exp(-dot(q,q)/(s*s))*calm; }
vec3 stars(vec3 d){ vec3 g = uGal*d; vec2 uv = vec2(atan(g.x, -g.z)/6.2831853+0.5, asin(clamp(g.y,-1.0,1.0))/3.14159265+0.5); vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x+0.5); dy.x -= floor(dy.x+0.5);
  vec3 c = textureGrad(tStars, uv, dx*3.0+vec2(0.0022,0.0), dy*3.0+vec2(0.0,0.0044)).rgb; float l = dot(c, vec3(0.333)); c = pow(c, vec3(1.18))*(1.5+4.5*l)*vec3(0.92,0.98,1.14); return c+points(g, 210.0, 0.0105, 1.4+6.0*l)*0.46+points(g.yzx, 74.0, 0.0050, 1.0)*1.7; }`;
/** the wreck: where it lies (metres of the way, metres to the side), how it is turned, leans and rolls, how high its middle is above the sea; half its length, and how thick */
const HULL = { s: 180, side: -14, turn: -0.75, lean: 0.075, roll: 0.5, y: -0.15, long: 12.4, r: 1.2 }, n4 = (x) => x.toFixed(4);
const v = new THREE.Vector3(), w3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class Ocean {
  constructor(renderer, M, tStars, H = null) {
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xffffff, 1, 10000); const S = this.scene, root = (this.root = new THREE.Group()); S.add(root); this.t = 0; this.D = 1100;
    tStars.wrapS = THREE.RepeatWrapping; tStars.colorSpace = THREE.SRGBColorSpace; tStars.anisotropy = 4;
    // ---- sky
    this.gal0 = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.30, 2.62, 0.98, 'ZXY')));
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSunO: U.uSunO, tStars: { value: tStars }, uGal: { value: this.gal0 }, uSoft: { value: 0 }, uMirror: { value: 0 }, uTime: U.uTime, ...blackHole(renderer, this.aim()) },
      vertexShader: 'varying vec3 vD; void main(){ vD = mat3(modelMatrix)*position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w*0.999999; }',
      fragmentShader: /* glsl */`varying vec3 vD; uniform float uSoft, uMirror, uTime; ${NOISE} ${STARS} ${HAZE_O} ${HOLE}
        void main(){ vec3 d = normalize(vD), from; vec4 bh = hole(d, uTime, from); vec3 st = stars(from); if (uMirror > 0.5) st = min(st*0.5, vec3(0.10)); vec3 c = st*bh.w+bh.rgb;
          { float g = length(d/max(dot(d,uHoleF),0.2)-uHoleF); c += vec3(1.0,0.56,0.28)*0.020*exp(-g*5.0)*smoothstep(0.066,0.20,g)*step(0.0,dot(d,uHoleF)); } vec2 hz = normalize(d.xz);
          float cl = smoothstep(0.42,0.86, fb(hz*4.2+vec2(d.y*3.0+uTime*0.003, d.y*24.0))*0.55+fb(hz*9.0+vec2(4.0, d.y*40.0))*0.5)*exp(-pow((d.y-0.07)*15.0,2.0)); c = mix(c, hazeO(d)*1.6+vec3(0.006,0.010,0.018), cl*0.85);
          c = mix(c, hazeO(d), clamp(exp(-max(d.y,0.0)*17.0)*0.97+0.02, 0.0, 1.0)); if (d.y < 0.0) c = hazeO(vec3(d.x,0.0,d.z)); if (uSoft > 0.5) c = min(c, vec3(9.0)); gl_FragColor = vec4(c,1.0); }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.sky.layers.enable(1); S.add(this.sky); this.renderer = renderer; this.tStars = tStars;
    // light from this sky
    const tmp = new THREE.Scene(), dome = this.sky.clone(); dome.material = this.sky.material.clone(); for (const k of ['tPath', 'tGas', 'tStars']) dome.material.uniforms[k].value = this.sky.material.uniforms[k].value; dome.material.uniforms.uSoft.value = 1; dome.scale.setScalar(0.01); tmp.add(dome); S.environmentIntensity = 3.4; this.light = async () => { await ahead(renderer, tmp); S.environment = pmrem(renderer).fromScene(tmp, 0.03, 0.1, 100).texture; };
    this.sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.62, 0.34), 3.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 90 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02; S.add(this.sun, this.sun.target);
    this.fill = new THREE.DirectionalLight(new THREE.Color(0.40, 0.58, 1.0), 0.55); S.add(this.fill, this.fill.target);
    this.way = { at: lane, base: () => 0, ground: (x, z) => swell(x, z), roam: 170, road: false, soft: 0 };
    this.water(); this.swell = new Swell(this); this.giant(); this.things(M); this.first(M);
  }
  /** where the black hole stands: a little to the left of the way, and it stays there */
  aim() { const a = 0.20, e = 0.205; return U.uSunO.value.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }
  water() {
    this.rt = new THREE.WebGLRenderTarget(1280, 720, { type: THREE.HalfFloatType }); this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(1); this.mat4 = new THREE.Matrix4();
    const g = new THREE.CircleGeometry(8500, 96).rotateX(-Math.PI / 2);
    this.sea = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uSunO: U.uSunO, uTime: U.uTime, tM: { value: this.rt.texture }, uM: { value: this.mat4 }, uRide: { value: new THREE.Vector4() }, uDir: { value: new THREE.Vector3() }, uWave: { value: 0 }, uHull: { value: new THREE.Vector4(0, 9e3, 1, 0) } },
      vertexShader: 'varying vec3 vW; varying vec4 vM; uniform mat4 uM; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vM = uM*w; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec3 vW; varying vec4 vM; uniform sampler2D tM; uniform float uTime, uWave; uniform vec4 uRide; uniform vec3 uDir; ${NOISE} ${HAZE_O}
        float wave(vec2 p){ return fb(p*0.9+vec2(uTime*0.22,uTime*0.13))*0.6+fb(p*2.7-vec2(uTime*0.30,-uTime*0.21))*0.28; }
        // what a machine leaves on calm water: two low, smooth ridges that run apart and die away
        float wake(vec2 p){ vec2 q = p-uRide.xy; float b = -dot(q, uDir.xy)+0.9; if (b < 0.0) return 0.0; float l = abs(q.x*uDir.y-q.y*uDir.x), k = 0.18+0.21*b, w = 0.10+0.055*b, e = (l-k)/w, u = (l-k*0.45)/(w*1.3); return (exp(-e*e)-0.55*exp(-u*u))*0.020*smoothstep(0.0,1.6,b)*exp(-b*0.075)*min(1.0, uRide.z*0.12); }
        // the water laps round the wreck: a thin, torn line of foam that comes and goes. y: how high the water stands there
        uniform vec4 uHull; float lap(vec2 p, float y){ vec2 q = p-uHull.xy; if (dot(q,q) > 210.0) return 0.0; float l = dot(q,uHull.zw), h = ${n4(HULL.y)}+${n4(Math.tan(HULL.lean))}*l-y, w = ${n4(HULL.r ** 2)}-h*h; if (w < 0.0) return 0.0; vec2 o = vec2(abs(q.x*uHull.w-q.y*uHull.z)-sqrt(w), abs(l)-${n4(HULL.long)}); float d = o.y > 0.0 ? length(max(o,0.0)) : o.x; if (d > 1.5) return 0.0;
          float b = 0.5+0.5*sin(uTime*0.9+l*0.4+3.0*vn(p*0.5)), k = vn(p*3.1+vec2(uTime*0.25,0.0))*0.6+vn(p*8.7-vec2(0.0,uTime*0.4))*0.4, a = 1.0-smoothstep(0.02,0.30+0.75*b,d); return smoothstep(0.34,0.80,a*0.72+k*0.55*a+0.02)*0.85; }
        void main(){ vec3 e3 = cameraPosition-vW; float dist = length(e3); vec3 v = e3/dist; float near = clamp(14.0/dist, 0.03, 1.0); vec2 e = vec2(0.03+0.012*dist*0.2, 0.0);
          float w0 = wave(vW.xz), wx = wave(vW.xz+e.xy), wz = wave(vW.xz+e.yx), am = (0.020+0.05*uWave)*mix(0.30,1.0,near); vec2 n2 = vec2(w0-wx, w0-wz)/e.x*am;
          if (dist < 60.0){ vec2 ee = vec2(0.03,0.0); float k0 = wake(vW.xz), kx = wake(vW.xz+ee.xy), kz = wake(vW.xz+ee.yx); n2 += vec2(k0-kx, k0-kz)/ee.x*0.9; }
          vec3 n = normalize(vec3(n2.x,1.0,n2.y)); vec2 uv = vM.xy/vM.w+n2*vec2(0.55,0.9)*mix(0.35,1.0,near); float st = (0.004+0.030*(1.0-near))*(0.6+0.8*w0); vec3 r = vec3(0.0); float ws = 0.0, jig = (h21(gl_FragCoord.xy+fract(uTime*7.13)*431.0)-0.5)*smoothstep(1.4,5.5,e3.y);  // seen from high up seven sharp copies would show as rings: there every point looks somewhere else
          for (int i=-3;i<=3;i++){ float k = 1.0-abs(float(i))/4.0; vec3 c = texture2D(tM, clamp(uv+vec2(0.0,(float(i)+jig)*st), vec2(0.002), vec2(0.998))).rgb; r += min(c, vec3(18.0))*k; ws += k; } r /= ws;
          float f = 0.022+0.978*pow(1.0-max(dot(n,v),0.0), 4.6); f = clamp(f, 0.0, 0.985);
          vec2 sp = vW.xz-v.xz/max(v.y,0.12)*0.045; float fz = 1.0/(1.0+dist*dist*0.012), rip = mix(0.5, sin(sp.x*21.0+sin(sp.y*2.3)*1.6+vn(sp*1.7)*7.0)*0.5+0.5, fz), gr = mix(0.3, vn(sp*37.0)*0.35+vn(sp*83.0)*0.25, fz); vec3 sand = vec3(0.050,0.046,0.044)*(0.35+0.55*rip+gr)*(0.35+1.5*max(uSunO.y,0.0)); float ct = uTime*0.55; vec2 wq = sp*3.4+0.6*vec2(vn(sp*1.3+ct*0.4), vn(sp*1.3+9.0-ct*0.4)); float w1 = 1.0; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 o = vec2(x,y), id = floor(wq)+o, pt = o+0.5+0.42*sin(ct*1.6+6.2831*vec2(h21(id),h21(id+31.7)))-fract(wq); w1 = min(w1, dot(pt,pt)); } float cau = pow(w1, 2.6); sand += vec3(0.22,0.17,0.13)*cau*near*fz;
          vec3 c = mix(sand*vec3(0.62,0.92,1.0)*mix(1.0,0.15,smoothstep(4.0,30.0,dist)), r*vec3(0.90,0.95,1.0), f); float wash = lap(vW.xz, 0.0); if (wash > 0.0) c = mix(c, vec3(0.105,0.120,0.140)+vec3(0.16,0.10,0.06)*pow(max(dot(-v,uSunO),0.0),2.0), wash);
          vec3 q = vW-cameraPosition; gl_FragColor = vec4(mix(c, hazeO(-v), hazeAmtO(dist, 0.0)), 1.0); }` }));
    this.sea.frustumCulled = false; this.root.add(this.sea);
  }
  giant() {
    const nu = 300, nv = 54, P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = i / nu * 2 - 1; P.push(Math.sign(a) * Math.abs(a) ** 1.7, j / nv, 0); if (i && j) { const n = i * (nv + 1) + j; I.push(n - nv - 2, n - 1, n - nv - 1, n - nv - 1, n - 1, n); } }
    const g = new THREE.BufferGeometry(), uTip = (this.tip = { value: new THREE.Vector2(9e3, 1) }); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const shape = /* glsl */`uniform float uTime; uniform vec2 uTip; float tip(float x){ return smoothstep(-uTip.x, -uTip.x+uTip.y, x+90.0*(vn(vec2(x*0.013,uTime*0.06))-0.5)+30.0*(vn(vec2(x*0.050,uTime*0.10))-0.5)); }
      float crest(float x){ return 128.0*(0.80+0.34*vn(vec2(x*0.0021+3.0, uTime*0.02))+0.16*vn(vec2(x*0.011, uTime*0.05))+0.045*vn(vec2(x*0.047, uTime*0.10+4.0))+0.022*vn(vec2(x*0.17, uTime*0.2)))*smoothstep(5200.0,2600.0,abs(x))*tip(x); }
      vec3 body(float x, float t){ float H = crest(x), s = vn(vec2(x*0.006+9.0, uTime*0.03)); float y, z; // t: 0 far behind, 0.42 the crest, 1 the foot in front
        if (t < 0.42){ float k = t/0.42; y = H*k*k*(3.0-2.0*k); z = -430.0*(1.0-k); } else { float k = (t-0.42)/0.58; y = H*pow(1.0-k, 1.55); z = H*(0.20*sin(min(k*5.2,3.14159))*(0.5+s)*exp(-k*3.0) + 1.10*pow(k, 3.2)+0.05*k); }
        z += 26.0*(vn(vec2(x*0.0045, 5.0+uTime*0.02))-0.5)*2.0; return vec3(x, y-1.5, z); }`;
    this.wall = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: 2, uniforms: { uSunO: U.uSunO, uTime: U.uTime, uTip },
      vertexShader: `varying vec3 vW; varying vec2 vT; varying vec3 vN; ${NOISE} ${shape} void main(){ float x = position.x*5200.0; vec3 p = body(x, position.y), a = body(x+6.0, position.y), b = body(x, min(position.y+0.008,1.0)), b0 = body(x, max(position.y-0.008,0.0)); vN = normalize(mat3(modelMatrix)*cross(b-b0, a-p)); vT = vec2(x, position.y); vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */`varying vec3 vW; varying vec2 vT; varying vec3 vN; uniform float uTime; ${NOISE} ${HAZE_O}
        void main(){ vec3 q = vW-cameraPosition; float dist = length(q); vec3 v = -q/dist, n = normalize(vN); if (dot(n,v) < 0.0) n = -n; float k = (vT.y-0.42)/0.58, up = clamp(1.0-k,0.0,1.0);
          float pull = uTime*0.10; vec2 p = mat2(0.84,0.54,-0.54,0.84)*vec2(vT.x*0.030, k*7.0+pull*2.0); float a = fb(p*vec2(1.0,0.75)+vn(p*0.6)*1.4), b = fb(p*vec2(3.1,2.1)+a*1.6+7.0), c0 = fb(p*vec2(9.0,5.2)+b*1.3+3.0), fa = 1.0/(1.0+dist*0.0022); n = normalize(n+vec3(a-0.45, (b-0.45)*1.3, (c0-0.45)*fa)*0.50);
          float fr = 0.03+0.97*pow(1.0-max(dot(n,v),0.0),4.0); vec3 rd = reflect(-v,n); vec3 sky = hazeO(vec3(rd.x,abs(rd.y),rd.z))*1.5+vec3(0.010,0.016,0.028);
          float thin = pow(up, 5.0), back = pow(max(dot(-v,uSunO),0.0), 2.0); vec3 deep = mix(vec3(0.0035,0.0095,0.0125), vec3(0.008,0.030,0.034), up*up); vec3 c = mix(deep*(0.7+0.9*a), sky, fr*0.75); c += vec3(0.05,0.17,0.15)*thin*(0.25+1.4*back)*(0.5+b);
          vec3 h = normalize(v+uSunO); c += vec3(0.80,0.62,0.48)*pow(max(dot(n,h),0.0), 44.0)*0.15*(0.4+up);
          float much = fb(p*vec2(0.55,0.42)+a*1.5+11.0), run = vn(vec2(vT.x*0.21+a*3.0, k*4.0+pull*3.0))*0.5+vn(vec2(vT.x*0.55+b*4.0, k*7.0+pull*5.0))*0.3+mix(0.1,vn(vec2(vT.x*1.7+b*6.0, k*17.0+pull*9.0))*0.2,min(1.0,fa*2.0)); c *= 0.70+0.62*run;
          float lace = smoothstep(0.40,1.02,much*0.80+c0*0.42+run*0.26+0.30*pow(up,7.0)-0.10*(1.0-up)), lip = smoothstep(0.86,0.99,up+0.16*(run-0.5)+0.06*(b-0.4)), foam = clamp(lace*mix(0.10,1.0,pow(up,4.0))+lip, 0.0, 1.0); c = mix(c, (vec3(0.066,0.088,0.112)*(1.0+0.7*lip)+vec3(0.24,0.21,0.19)*(0.04+0.7*back)*(0.3+up))*(0.55+0.9*run), foam*0.85);
          c = mix(c, vec3(0.05,0.065,0.085), smoothstep(0.80,1.0,k)*0.7); gl_FragColor = vec4(mix(c, hazeO(-v), hazeAmtO(dist, vW.y*0.4)), 1.0); }` }));
    this.wall.frustumCulled = false; this.wall.layers.enable(1); this.root.add(this.wall);
    // spray torn from the crest, and mist at the foot
    const R = rng(31), n = 620, A = [], g2 = new THREE.InstancedBufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g2.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < n; i++) { const a = R() * 2 - 1; A.push(Math.sign(a) * Math.abs(a) ** 1.8 * 4200, i % 3 ? 0 : 1, R(), 0.6 + R()); } g2.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
    this.mist = new THREE.Mesh(g2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uSunO: U.uSunO, uTime: U.uTime, uTip },
      vertexShader: `attribute vec4 iP; varying vec2 vU; varying float vA, vS; varying vec3 vW; ${NOISE} ${shape} void main(){ float t = fract(iP.z+uTime*(0.05+0.03*iP.w)); vec3 p = iP.y < 0.5 ? body(iP.x, 0.44)+vec3(12.0*t, 6.0+16.0*sin(t*3.1), -90.0*t) : body(iP.x, 0.98)+vec3(0.0, 6.0+16.0*t, 26.0*t); float s = (iP.y < 0.5 ? 24.0 : 34.0)*iP.w*(0.4+1.1*t); vA = sin(t*3.14159)*(iP.y < 0.5 ? 0.42 : 0.17)*smoothstep(4200.0,2600.0,abs(iP.x))*smoothstep(0.55,1.0,tip(iP.x)); vS = iP.z*17.0; vU = position.xy; vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; vec4 m = viewMatrix*w; vA *= smoothstep(70.0, 230.0, length(m.xyz)-s); m.xy += position.xy*s; gl_Position = projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vU; varying float vA, vS; varying vec3 vW; uniform float uTime; ${NOISE} ${HAZE_O} void main(){ float r = length(vU), n = fb(vU*1.9+vS+uTime*0.06); float a = smoothstep(1.0,0.0,r+(n-0.45)*1.3)*smoothstep(1.0,0.72,r)*vA; vec3 q = vW-cameraPosition; float d = length(q); q /= d; float b = pow(max(dot(q,uSunO),0.0),3.0); gl_FragColor = vec4(mix(vec3(0.060,0.078,0.105)+vec3(0.62,0.44,0.32)*b*0.42, hazeO(q), hazeAmtO(d,40.0)), a); }` }));
    this.mist.frustumCulled = false; this.mist.renderOrder = 6; this.root.add(this.mist);
  }
  /** what people left here */
  things(M) {
    this.props = []; const put = (o, s, side, y, turn, k, tilt = [0, 0]) => { const g = new THREE.Group(); g.add(o); o.scale.multiplyScalar(k); o.rotation.set(tilt[0], 0, tilt[1]); g.userData = { s, side, y, turn }; this.root.add(g); this.props.push(g); g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.layers.enable(1); } }); return g; };
    const own = (o, tint) => { o.traverse((m) => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map((x) => keep(x, tint)) : keep(m.material, tint); }); return o; };
    if (M.lander) put(own(M.lander), 478, -13.5, 0, 0.7, 1.0); if (M.habitat) { put(own(M.habitat), 500, -27, -0.35, 1.9, 1.0, [0, 0.10]); }
    if (M.rover) put(own(M.rover), 424, 6.4, -0.02, 2.5, 1.0); if (M.satellite) put(own(M.satellite), 585, 11, -1.1, 0.4, 1.0, [0.55, 0.62]);
    if (M.rocket) this.rocket = put(own(M.rocket), 660, -150, 0, 0, 1.0);
    // the same lanterns as at home, standing in the water: the way through every world
    if (M.props) { let lamp, post; M.props.traverse((x) => { if (x.name === 'lamp') lamp = x; }); if (lamp) for (let s = OLD - 9 - 37 * 7; s < LEAVE + 60; s += 37) { const o = lamp.clone(true); let wood; o.traverse((m) => { if (m.isMesh) { if (m.material.name === 'wood') wood = m; else m.material = material(m.material.name, true, { wood: 1.1, stone: 1.6 }); } }); if (wood) { const q = new THREE.InstancedMesh((post ??= [postGeometry(), fenceMaterial()])[0], post[1], 1); q.setMatrixAt(0, new THREE.Matrix4()); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; wood.parent.add(q); wood.removeFromParent(); } const side = Math.round(s / 37) % 2 ? 3.4 : -3.4; put(o, s, side, -0.18, side > 0 ? Math.PI / 2 : -Math.PI / 2, 1); } }
    if (M.manta) { this.rays = [0, 1, 2, 3].map((i) => { const o = clone(M.manta); o.traverse((m) => { if (m.isMesh) { m.material = photo(m.material); m.frustumCulled = false; m.castShadow = true; m.layers.enable(1); } }); const mix = new THREE.AnimationMixer(o), c = M.manta.animations.find((a) => /swim/i.test(a.name)) ?? M.manta.animations[0]; if (c) { const p = mix.clipAction(c); p.play(); p.time = i * 0.7; } this.root.add(o); return { o, mix, i }; }); }
    this.lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight(new THREE.Color(1.0, 0.60, 0.26), 9, 16, 1.8); this.root.add(l); return l; });
  }
  /** the first part, metres 35 to 335: somebody was here long before him. One tank of their rocket lies in the shallows next to the way, half sunk, and a lamp on it still blinks. The water goes round it, and the rollers wash over it */
  first(M) {
    const tube = this.rocket?.children[0]?.getObjectByName('booster_L')?.clone(true); if (!tube) return; const g = new THREE.Group(), lie = new THREE.Group(), box = new THREE.Box3(), P = HULL;
    tube.position.set(0, 0, 0); tube.rotation.set(0, 0, 0); tube.updateMatrixWorld(true); box.setFromObject(tube).getCenter(v); tube.position.sub(v); tube.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.layers.enable(1); } }); lie.add(tube); lie.rotation.set(P.lean - Math.PI / 2, P.roll, 0); lie.position.y = P.y; g.add(lie);
    g.name = 'wreck'; g.userData = { s: P.s, side: P.side, y: 0, turn: P.turn }; this.root.add(g); this.props.push(g);
    const lamp = (this.lampRed = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), fog: false }))), l = P.long * 0.62; lamp.layers.enable(1); lamp.position.set(0, P.y + Math.sin(P.lean) * l + P.r + 0.01, -Math.cos(P.lean) * l); g.add(lamp);
    // where it meets the water, for the foam round it; and what he cannot ride through
    const h = at(P.s, P.side, v).heading + P.turn, dx = -Math.sin(h), dz = -Math.cos(h); this.sea.material.uniforms.uHull.value.set(v.x, v.z, dx, dz); const L = []; for (const [s, side, r] of [[424, 6.4, 1.7], [478, -13.5, 4.2], [500, -27, 5]]) { at(s, side, w3); L.push([w3.x, w3.z, r]); } for (let k = -3; k <= 3; k++) L.push([v.x + dx * k * 3.8, v.z + dz * k * 3.8, 2.1]); this.way.solids = new Solids(L);
  }
  /** the lamp on the wreck: one flash every three seconds. `call`, seconds since somebody answered: three quick ones */
  signal(t) { const m = this.lampRed; if (!m) return; const one = (x) => smooth(0, 0.10, x) * smooth(0.55, 0.14, x), c = this.call ?? 99, k = c < 7 ? one(c - 1.2) + one(c - 1.9) + one(c - 2.6) : one(t % 3); m.material.color.setRGB(9 * k + 0.05, 1.5 * k + 0.006, 0.45 * k + 0.004); }
  /** starts the visit from the beginning */
  begin() { this.t = 0; this.late = 0; this.D = 1570; this.lift = 0; this.up = 0; this.swell.begin(); }
  /** its air, set just before this world is drawn */
  air(r) { U.uWorld.value = 1; this.aim(); U.uRim.value.setRGB(1.25, 0.60, 0.24); U.uRimDir.value.copy(U.uSunO.value); }
  update(dt, t, r) {
    this.t += dt; if (r.s > OLD || this.t > 90) this.late = (this.late ?? 0) + dt; this.aim(); const p = r.root.position, h = r.heading, dx = -Math.sin(h), dz = -Math.cos(h), y = r.y0 + 0.028; this.root.position.y = y; this.sea.position.set(p.x, 0, p.z); const u = this.sea.material.uniforms; u.uRide.value.set(p.x, p.z, r.v, 0); u.uDir.value.set(dx, dz, 0); this.sky.position.set(p.x, y, p.z); this.sky.rotation.y = 0;
    this.sun.position.copy(p).addScaledVector(U.uSunO.value, 40); this.sun.target.position.copy(p); this.fill.position.copy(p).add(v.set(-dx * 20 + dz * 14, 16, -dz * 20 - dx * 14)); this.fill.target.position.copy(p);
    // the wave comes in from the right; how close depends on how long you take. In the first part it is no more than a line on the horizon. Over the last stretch it swings round until it stands in front of him, to the right of the black hole. `apart`: a scene has a wave of its own
    const prog = clamp((r.s - OLD) / (LEAVE - OLD), 0, 1), late = clamp((this.late ?? 0) / 85, 0, 1.2), k = clamp(Math.max(prog, 0.55 * prog + 0.45 * late), 0, 1), goal = 960 * (1 - k) ** 1.35 + 188 + 430 * smooth(OLD, FROM + 30, r.s) * (1 - k), swell = 1 + 0.45 * smooth(0.45, 1, k), near = this.apart ? 0 : smooth(...COME, r.s), aimD = lerp(goal, 250, near); this.D = this.D ? lerp(this.D, aimD, 1 - Math.exp(-0.8 * dt)) : aimD; this.k = k; at(r.s, 0, v); const hh = 0, rx = Math.cos(hh), rz = -Math.sin(hh); this.wall.position.set(p.x + rx * this.D, 0, p.z + rz * this.D); const tall = (window.__game?.camera?.aspect ?? 1.6) < 1, [end, turn, part] = SHOW[+tall], bend = lerp(0.16 + 0.42 * smooth(0.45, 1, k), -turn, near), E = 1 / lerp(1 / 9000, Math.sin(end + turn) / (250 * Math.cos(end)), near ** 3); this.wall.rotation.y = hh - Math.PI / 2 - bend; this.tip.value.set(E, near > 0 ? E * part : 1); this.wall.scale.y = swell; this.mist.position.copy(this.wall.position); this.mist.rotation.copy(this.wall.rotation); this.mist.scale.y = swell; u.uWave.value = smooth(0.35, 1, k);
    this.swell.update(dt, r); this.signal(t);
    for (const g of this.props) { const q = g.userData; g.visible = this.all || Math.abs(q.s - r.s) < 420; if (!g.visible) continue; at(q.s, q.side, v); g.position.set(v.x, q.y + (q.float ?? 0), v.z); g.rotation.y = v.heading + q.turn; q.rock?.(g); }
    if (this.rocket) { const g = this.rocket; if (r.s > 575 && this.lift === 0) this.lift = 0.001; if (this.lift > 0) { this.lift += dt; this.up += Math.max(0, this.lift - 2.2) * 4.2 * dt; g.position.y += this.up * 1.0 + Math.max(0, this.lift - 2.2) ** 2 * 2.0; } }
    if (this.rays) for (const m of this.rays) { m.mix.update(dt * 0.9); const s0 = 545 + m.i * 7, ph = clamp((r.s - (s0 - 70)) / 120, 0, 1), side = lerp(34, -46, ph) + m.i * 4; at(s0 + 6 + 10 * ph + m.i * 3, side, v); at(s0 + 6 + 10 * (ph + 0.01) + m.i * 3, side - 1, w3); m.o.visible = ph > 0 && ph < 1; m.o.position.set(v.x, 2.4 + 2.2 * Math.sin(ph * 6 + m.i * 1.7) + m.i * 0.8, v.z); m.o.rotation.set(-0.12 * Math.cos(ph * 6 + m.i * 1.7), Math.atan2(w3.x - v.x, w3.z - v.z), 0.25 * Math.sin(t * 0.6 + m.i), 'YXZ'); }
    { const near = this.props.filter((g) => g.children[0]?.name === 'lamp' || g.children[0]?.name?.startsWith('lamp')).sort((a, b) => Math.abs(a.userData.s - r.s - 12) - Math.abs(b.userData.s - r.s - 12)); this.lamps.forEach((l, i) => { const g = near[i]; if (g) l.position.set(g.position.x, 2.1, g.position.z).addScaledVector(v.set(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y)), 0.42); }); }
  }
  /** the world upside down in the water */
  reflect(renderer, cam) {
    const c = this.cam, p = cam.position, W = this.root.position.y; c.fov = cam.fov; c.aspect = cam.aspect; c.near = 0.3; c.far = 12000; c.updateProjectionMatrix(); c.matrixAutoUpdate = false;
    const m = new THREE.Matrix4().makeScale(1, -1, 1).premultiply(new THREE.Matrix4().makeTranslation(0, 2 * W, 0)); c.matrixWorld.multiplyMatrices(m, cam.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1)); c.matrix.copy(c.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.position.set(p.x, 2 * W - p.y, p.z);
    this.mat4.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -W + 0.01).applyMatrix4(c.matrixWorldInverse), q4 = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), pr = c.projectionMatrix, e = pr.elements, q = new THREE.Vector4((Math.sign(q4.x) + e[8]) / e[0], (Math.sign(q4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); q4.multiplyScalar(2 / q4.dot(q)); e[2] = q4.x; e[6] = q4.y; e[10] = q4.z + 1; e[14] = q4.w; c.projectionMatrixInverse.copy(pr).invert();
    const old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const mir = this.sky.material.uniforms.uMirror; this.sea.visible = false; mir.value = 1; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, c); renderer.setRenderTarget(old); this.sea.visible = true; mir.value = 0; renderer.shadowMap.autoUpdate = sh;
  }
}
/** a model's own material, taken over with its glow and its windows */
function keep(m, tint) { const n = photo(m, { tint }); if (m.emissive && (m.emissiveMap || m.emissive.getHex())) { n.emissive.copy(m.emissive); n.emissiveMap = m.emissiveMap; n.emissiveIntensity = Math.min(6, (m.emissiveIntensity || 1) * 2.0); } if (!m.map && m.color) n.color.copy(m.color); return n; }
