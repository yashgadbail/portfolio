// The scenes of the ocean planet: how far it goes, how small he is in front of the black hole, and the wave that has caught up with him.
import * as THREE from 'three';
import { U, HAZE_O } from '../look.js';
import { blackHole } from '../blackhole.js';
import { lane } from '../ocean.js';
import { clamp, lerp, smooth, rng } from '../noise.js';

/** a value that goes softly from one key to the next: [second, value], ... */
const keys = (...K) => (t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return lerp(K[i - 1][1], K[i][1], smooth(K[i - 1][0], K[i][0], t)); return K.at(-1)[1]; };
/** the same without stopping at the keys: the speed is carried over from one stretch to the next */
const glide = (...K) => (t) => { const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t >= K[i + 1][0]) i++; const m = (j) => { if (j <= 0 || j >= n - 1) return 0; const a = (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0]), b = (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }, h = K[i + 1][0] - K[i][0], k = (t - K[i][0]) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * K[i][1] + (k3 - 2 * k2 + k) * h * m(i) + (3 * k2 - 2 * k3) * K[i + 1][1] + (k3 - k2) * h * m(i + 1); };

// ---------- where the black hole stands
/** moves the light of this world for the length of a shot. a: how far left of the way, e: how high */
const _d = new THREE.Vector3();
function hole(g, a, e) { const w = g.ocean, m = w.sky.material.uniforms; _d.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); (w.away ??= _d.clone()).copy(_d); w.aim = () => U.uSunO.value.copy(w.away); w.aim(); const q = blackHole(null, _d); for (const k of ['uHoleF', 'uHoleN']) m[k].value.copy(q[k].value); }
function home(g) { const w = g.ocean; if (!Object.hasOwn(w, 'aim')) return; delete w.aim; const q = blackHole(null, w.aim()), m = w.sky.material.uniforms; for (const k of ['uHoleF', 'uHoleN']) m[k].value.copy(q[k].value); }

/** what stands between two metres of the way is put aside for a scene. Gives back a way to return it */
function clear(w, from, to, ok = () => true) { const L = w.props.filter((o) => o.userData.s >= from && o.userData.s <= to && Math.abs(o.userData.side) < 20 && ok(o)); for (const o of L) for (const c of o.children) c.visible = false; return () => { for (const o of L) for (const c of o.children) c.visible = true; }; }

// ---------- the breaking wave
const S0 = 640, SPAN = 200, OUT = 800;                                    // metres of the way it is made for; where its tunnel ends
/** One sheet of water, laid along the way. Across it runs from the foot up the face (row 0 to 1), over the top as a thrown sheet to its ragged edge (1 to 2), back on the upper side (2 to 3), and down behind (3 to 4).
 * A thrown sheet falls like a stone: the time it has been in the air decides how far it reaches. uSb: where along the way its edge meets the sea; from there it is still opening for uL metres. uSc: where it has fallen in */
const WAVE = /* glsl */`
uniform float uF, uSb, uL, uSc, uCl, uCx, uEnd, uK, uNar, uFine, uMist, uRest, uRough;
const float BB = 10.0, AA = 12.0, UU = 6.5, GG = 9.81, LAND = 2.019;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
uniform highp sampler2D tN; float vn(vec2 p){ return textureLod(tN, p*0.015625, 0.0).r; }
float fb(vec2 p){ return vn(p)*0.5+vn(p*2.03+3.1)*0.25+vn(p*4.1+7.7)*0.125+vn(p*8.3+1.3)*0.0625; }
float edge(float s){ float p = (uSb-s)/uL+1.0; return p+((vn(vec2(s*0.09,uF*0.35))-0.5)*0.13+(vn(vec2(s*0.31,uF*0.5+7.0))-0.5)*0.022)*smoothstep(0.0,0.3,p)*smoothstep(1.25,0.95,p); }
float rowTime(float r, float te){ return r < 1.0 ? 1.8*r+0.75*r*r*r*r*r : r < 2.0 ? 2.55+(r-1.0)*te : r < 3.0 ? 2.55+(3.0-r)*te : 2.55-(r-3.0)*14.0; }
vec3 lay(float s, float X, float Y){ float q = (s-335.0)/78.0, k = 9.0/78.0*cos(q), l = sqrt(k*k+1.0); return vec3(9.0*sin(q)+X/l, Y, -s+k*X/l); }
// x: metres to the right, y: height, z: thickness
vec3 prof(float s, float r){
  float p = (uSb-s)/uL+1.0, e = clamp(edge(s), 0.0, 1.13), g = smoothstep(-1.25,0.05,p), te = e*LAND, th = 3.6*smoothstep(0.0,0.4,e), w = th; vec2 top = mix(vec2(16.0,1.5*BB), vec2(0.0,2.0*BB), g), P, N;
  if (r < 1.0){ float a = -1.5708+3.14159*r; N = vec2(cos(a),sin(a)); P = mix(vec2(-9.0+25.0*r, 1.5*BB*r*r*(3.0-2.0*r)), vec2(AA*N.x, BB+BB*N.y), g); w = mix(9.0, th, smoothstep(0.5,1.0,r)); }
  else if (r < 3.0){ float f = r < 2.0 ? r-1.0 : 3.0-r, t = f*te; P = top+vec2(-UU*t, -0.5*GG*t*t); N = normalize(vec2(-GG*t, UU)); w = th*mix(1.0, 0.03, smoothstep(0.0,1.0,f)*0.5+0.5*f)*mix(1.0, 0.12, smoothstep(0.76,0.93,f)); if (r > 2.0) P += N*w; }
  else { float q = r-3.0; N = vec2(0.0,1.0); P = vec2(top.x+118.0*pow(q,1.5), (top.y+th)*(1.0-q*q*(3.0-2.0*q))+2.6*sin(3.14159*min(q*1.8,1.0))); w = 9.0; }
  float T = rowTime(r, te)-uF, o = smoothstep(0.02,0.35,r)*g; P += N*((vn(vec2(s*0.13,T*0.55))-0.5)*1.7+(vn(vec2(s*0.42,T*0.8+5.0))-0.5)*0.55+(vn(vec2(s*1.25,T*0.9+9.0))-0.5)*0.13+uRough*((vn(vec2(s*0.30,T*1.7+2.0))-0.5)*1.5+(vn(vec2(s*0.7,T*3.6))-0.5)*0.55)*smoothstep(1.0,1.5,r)*step(r,3.0))*o;
  float c = clamp((uSc+uCl-s)/uCl, 0.0, 1.0), end = 1.0-smoothstep(uEnd, uEnd+42.0, s); float K = uK*(1.0-uNar*smoothstep(uEnd-36.0,uEnd-3.0,s)); if (r < 3.0) P *= vec2(mix(1.0,K,0.75), K); else P.y *= K; P += N*(vn(vec2(s*0.16,T*1.4+uF*0.8))-0.4)*2.4*c*step(0.02,r)+N*((vn(vec2(s*0.55,T*2.6+3.0))-0.5)*0.7+(vn(vec2(s*1.1,T*4.2))-0.5)*0.25)*smoothstep(0.0,0.35,c)*step(1.0,r)*step(r,3.0); P.y *= mix(1.0, r < 2.0 ? 0.0 : (0.13+0.10*vn(vec2(s*0.35,uF*0.9)))*uRest, c*c)*end; P.x = mix(P.x, P.x*0.8-1.0*c, c); return vec3(P.x+uCx, P.y-0.06, w); }`;
const VERT = /* glsl */`varying vec3 vW, vN; varying vec4 vM; varying vec2 vR; varying vec4 vQ; uniform mat4 uM; ${WAVE}
void main(){ float s = position.x, r = position.y; vec3 a = prof(s, r); float d = fract(r) > 0.5 ? -0.03 : 0.03; vec3 b = prof(s, r+d), c = prof(s+0.7, r); vec3 A = lay(s,a.x,a.y), B = lay(s,b.x,b.y), C = lay(s+0.7,c.x,c.y); vec3 n = cross(B-A, C-A); float l = length(n); vN = mat3(modelMatrix)*(l > 1e-6 ? n/l*sign(d) : vec3(0.0,1.0,0.0));
  float e = clamp(edge(s),0.0,1.13); vR = vec2(r, rowTime(r, e*LAND)); vQ = vec4(s, a.z, clamp((uSc+uCl-s)/uCl, 0.0, 1.0), a.y); vec4 w = modelMatrix*vec4(A,1.0); vW = w.xyz; vM = uM*vec4(w.x, modelMatrix[3][1], w.z, 1.0); gl_Position = projectionMatrix*viewMatrix*w; }`;
const FRAG = (sea, mirror) => /* glsl */`varying vec3 vW, vN; varying vec4 vM; varying vec2 vR; varying vec4 vQ; ${WAVE} ${HAZE_O} uniform float uLit;
${sea}
float lump(vec2 p){ return abs(2.0*vn(p)-1.0); }
float heap(vec2 p, float f){ p += (vec2(vn(p*1.3+3.0),vn(p*1.3+17.0))-0.5)*0.4; return lump(p)*0.26+lump(p*2.3+5.0)*0.25+lump(p*5.2+9.0)*0.24+mix(0.35,vn(p*13.7+2.0)*0.45+vn(p*29.0)*0.35,f)*0.25; }
float st(vec2 p, float f){ return vn(p)*0.46+vn(p*vec2(2.7,1.5)+3.0)*0.30+vn(p*vec2(7.3,2.2)+9.0)*0.24*f; }
vec3 sky(vec3 d){ float s = max(dot(d,uSunO),0.0); return hazeO(vec3(d.x,abs(d.y),d.z))*1.7+vec3(0.012,0.019,0.032)+vec3(1.0,0.56,0.27)*(0.35*pow(s,14.0)+2.2*pow(s,90.0)); }
void main(){ vec3 q = vW-cameraPosition; float dist = length(q); vec3 v = -q/dist, n = normalize(vN); if (dot(n,v) < 0.0) n = -n; float s = vQ.x, y = vQ.w, flow = vR.y-uF, inside = step(vR.x, 2.0), f = 1.0/(1.0+dist*0.035), hq = (s-335.0)/78.0; vec3 F = normalize(vec3(9.0/78.0*cos(hq),0.0,-1.0));
  float rim = vR.x < 1.0 ? 0.0 : vR.x < 2.0 ? vR.x-1.0 : vR.x < 3.0 ? 3.0-vR.x : 0.0, out_ = step(0.03, edge(s)), torn = rim+(vn(vec2(s*0.55,flow*3.0))-0.5)*0.034+(vn(vec2(s*1.3,flow*7.0))-0.5)*0.024+(vn(vec2(s*3.1,flow*15.0))-0.5)*0.010; float cover = 1.0; { float w = max(fwidth(torn), 0.004); if (rim > 0.80 && edge(s) > 0.10) cover = clamp((0.965-torn)/w+0.5, 0.0, 1.0); if (cover < 0.02) discard; }
  // threads of water, drawn out along the way it runs: up the face, over, and down
  float drift = vn(vec2(s*0.19,flow*0.9))*2.2+vn(vec2(s*0.6,flow*1.9+4.0))*0.5; vec2 p = vec2(s*0.62+drift, flow*0.95); float a = st(p,f), a1 = ${mirror ? 'a' : 'st(p+vec2(0.07,0.0),f)'}, a2 = ${mirror ? 'a' : 'st(p+vec2(0.0,0.06),f)'}, b = ${mirror ? 'vn(vec2(s*0.45,flow*1.7)+a*1.3)*0.94' : 'fb(vec2(s*0.45,flow*1.7)+a*1.3)'}, body = vn(vec2(s*0.10,flow*0.42)+2.0);
  n = normalize(n+F*((a1-a)*2.6+(b-0.45)*0.35)+cross(F,n)*((a2-a)*2.4+(body-0.5)*0.30)); float nv = max(dot(n,v),0.0), fr = 0.02+0.98*pow(1.0-nv,5.0); vec3 rd = reflect(-v,n);
  float deepIn = max(uSb-s,0.0), mouth = cos(atan(13.0/max(deepIn,1.0))), tube = inside*smoothstep(-0.45*uL,2.0,uSb-s), see = mix(1.0, smoothstep(mouth-0.10,mouth+0.06,dot(rd,F)), tube), far = exp(-deepIn/34.0), day = mix(1.0, 0.24+0.76*far, tube)*uLit;
  float up = clamp(y/20.0,0.0,1.0), th = vQ.y*(0.35+1.25*a*(0.5+body)); vec3 shade = mix(vec3(0.0022,0.0070,0.0098), vec3(0.0065,0.027,0.034), up)*day; vec3 c = shade*(0.55+0.9*body);
  // light that comes through where the sheet is thin
  vec3 d = -v; float sd = max(dot(d,uSunO),0.0); vec3 pass = exp(-(th+0.06)*vec3(1.55,0.50,0.40)), rear = vec3(0.012,0.024,0.036)+hazeO(d)*1.1+vec3(1.0,0.58,0.30)*(0.035*pow(sd,3.0)+0.30*pow(sd,14.0)+1.5*pow(sd,90.0)); vec3 thru = rear*pass*mix(0.18,1.0,inside)*uLit; c += thru;
  c = mix(c, mix(shade*2.4, sky(rd), see), fr*0.92);
  { vec3 h = normalize(v+uSunO); float g = max(dot(n,h),0.0); c += vec3(1.0,0.60,0.32)*(0.40*pow(g,42.0)+0.75*pow(g,300.0))*mix(1.0,far,tube)*(1.0-0.75*smoothstep(0.0,0.5,rim))*uLit; }
  // water that faces the light glows a little from within
  c += vec3(0.020,0.050,0.050)*pow(max(dot(n,uSunO)*0.5+0.5,0.0),2.0)*(0.35+0.65*up)*(0.4+0.8*body)*mix(1.0,far,tube)*max(dot(v,uSunO),0.0)*uLit;
  // foam: torn threads that come and go, thick at the edge and where everything has fallen in
  float patchy = smoothstep(0.42,0.72,vn(vec2(s*0.23+3.0,flow*0.8))*0.6+body*0.5), thread = smoothstep(0.62,0.80,vn(vec2(s*2.1+drift*2.4,flow*1.6))*0.55+vn(vec2(s*5.3+drift*4.0,flow*2.6))*0.30+b*0.30)*patchy, lace = smoothstep(0.60,0.82,b*0.95+a*0.35)*patchy;
  float foam = lace*mix(0.10,0.34,up)+thread*0.55*smoothstep(0.05,0.4,vR.x)+smoothstep(0.86,1.0,rim+(b-0.45)*0.30)*0.9*out_; if (vR.x > 2.0) foam += smoothstep(0.35,0.75,b+0.35*smoothstep(0.75,0.0,abs(vR.x-2.85)*2.2))*0.50; foam = clamp(foam*(1.0-0.45*vQ.z)+vQ.z*(thread*0.30+0.06), 0.0, 1.0);
  vec3 lit = vec3(0.060,0.084,0.112)*(0.40+0.60*up)*mix(1.0,day,0.8)+vec3(1.0,0.66,0.42)*0.40*(0.10+0.90*max(dot(n,uSunO),0.0))*mix(1.0,far,tube)*uLit+thru*0.8; c = mix(c, lit*(0.45+1.0*b), foam*0.85);
  // where it comes down it turns white, from the water upwards
  float hit = vQ.z*smoothstep(mix(8.5,11.0,uFine-1.0),1.0,y)*(vR.x > 2.0 ? smoothstep(0.25,0.75,vQ.z) : 1.0); if (hit > 0.01){ float fh = 1.0/(1.0+dist*0.012), fall = smoothstep(1.5,7.0,y); vec2 w = vec2(vW.x*1.25+vW.z*0.75, vW.y*1.05+uF*2.4), z = vec2(vW.x*1.4+vW.z*0.85, vW.y*0.85+uF*2.4);
    float h0 = mix(heap(w,fh), heap(z,fh), fall), h1 = mix(heap(w+vec2(0.06,0.20),fh), heap(z+vec2(0.08,0.14),fh), fall), big = vn(w*0.31+vec2(0.0,uF*0.3)), k = smoothstep(0.08,0.55,hit+(h0-0.32)*0.9+(big-0.5)*0.7)*smoothstep(0.01,0.16,hit);
    float cave = smoothstep(-0.16,0.54,h0)*(0.50+0.75*big), top = clamp(0.50+(h0-h1)*1.7,0.0,1.0); vec3 white = mix(vec3(0.016,0.034,0.046), vec3(0.150,0.195,0.240), cave)+vec3(1.0,0.80,0.62)*0.62*cave*top*mix(1.0,far,tube*0.8)*uLit; c = mix(c, white*mix(1.0,0.62,fall), k*0.94); }
  c = mix(c, hazeO(-v), hazeAmtO(dist, y*0.4));
  ${sea ? 'if (y < 1.3 && vR.x < 1.0 && vQ.z < 0.98){ float k = smoothstep(0.02, 0.85, y*(0.75+0.5*a)); if (k < 0.999) c = mix(seaAt(), c, k); }' : ''}
  gl_FragColor = vec4(c, cover); }`;
/** the water of this world, word for word, so that the foot of the wave is the sea itself */
function seaCode(w) {
  const src = w.sea.material.fragmentShader, i = src.indexOf('float wave(vec2 p)'), k = src.indexOf('void main()'); if (i < 0 || k < 0 || !src.includes('gl_FragColor = ')) return { code: '', u: {} };
  return { code: 'uniform sampler2D tM; uniform float uTime, uWave; uniform vec4 uRide; uniform vec3 uDir;\n' + src.slice(i, k) + src.slice(k).replace('void main()', 'vec3 seaAt()').replace(/gl_FragColor = vec4\((.*), 1\.0\);\s*}\s*$/s, 'return $1; }'), u: w.sea.material.uniforms };
}
/** soft noise, 64 squares wide and without an end: looked up instead of worked out, which is what makes this water cheap */
function noise() {
  const R = rng(4711), C = 64, N = 256, g = Float32Array.from({ length: C * C }, R), a = new Uint16Array(N * N), e = (x) => x * x * (3 - 2 * x); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / 4, y = (j + 0.5) / 4, X = Math.floor(x), Y = Math.floor(y), u = e(x - X), v = e(y - Y), q = (m, n) => g[(n % C) * C + m % C]; a[j * N + i] = THREE.DataUtils.toHalfFloat(lerp(lerp(q(X, Y), q(X + 1, Y), u), lerp(q(X, Y + 1), q(X + 1, Y + 1), u), v)); }
  const t = new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function breaker(w) {
  const rows = []; for (let i = 0; i <= 26; i++) rows.push(i / 26 * 0.9999); for (let i = 1; i <= 20; i++) rows.push(1 + i / 20 * 0.9999); for (let i = 0; i <= 14; i++) rows.push(2.0001 + i / 14 * 0.9999); for (let i = 1; i <= 12; i++) rows.push(3 + (i / 12) ** 1.4 * 0.9999);
  const nu = 300, nv = rows.length, P = new Float32Array((nu + 1) * nv * 3), I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) { const n = i * nv + j; P[n * 3] = S0 + i / nu * SPAN; P[n * 3 + 1] = rows[j]; if (i && j) I.push(n - nv - 1, n - 1, n - nv, n - nv, n - 1, n); }
  const at = new THREE.BufferAttribute(P, 3), geo = (L) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', at); g.setIndex(L); return g; }, back = []; for (let i = nu - 1; i >= 0; i--) for (let k = i * (nv - 1) * 6, e = k + (nv - 1) * 6; k < e; k++) back.push(I[k]); const ways = [geo(I), geo(back)];
  const sea = seaCode(w), own = { uF: { value: 0 }, uSb: { value: 700 }, uL: { value: 50 }, uSc: { value: 600 }, uCl: { value: 22 }, uCx: { value: 3 }, tN: { value: noise() }, uEnd: { value: OUT }, uK: { value: 1 }, uNar: { value: 0 }, uFine: { value: 1 }, uMist: { value: 0 }, uRest: { value: 1 }, uRough: { value: 0 }, uLit: { value: 1 } }, uniforms = { uSunO: U.uSunO, ...sea.u, ...own, uM: { value: w.mat4 } };
  const make = (code, layer) => { const mat = new THREE.ShaderMaterial({ side: 2, alphaToCoverage: layer === 0, uniforms, vertexShader: VERT, fragmentShader: FRAG(code, layer === 1) }); return ways.map((g) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -11; m.layers.set(layer); return m; }); };
  const front = make(sea.code, 0), mirror = make('', 1); return { u: own, all: [...front, ...mirror], uniforms, 
    /** which way the camera looks, and from which metre to which there is anything to see */
    face(back, from, to) { for (const L of [front, mirror]) { L[0].visible = !back; L[1].visible = back; } const K = (nv - 1) * 6, a = Math.floor(clamp((from - S0) / SPAN) * nu), b = Math.ceil(clamp((to - S0) / SPAN) * nu); ways[0].setDrawRange(a * K, (b - a) * K); ways[1].setDrawRange((nu - b) * K, (b - a) * K); } };
}
/** foam on the water where the sheet comes down, and soft mist above it. Nothing else flies about */
function foam(W) {
  const nu = 130, P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= 6; j++) { P.push(S0 + 20 + i / nu * (SPAN - 30), j / 6, 0); if (i && j) { const n = i * 7 + j; I.push(n - 8, n - 1, n - 7, n - 7, n - 1, n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const wash = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: W.uniforms, vertexShader: `varying vec3 vW; varying vec4 vQ; ${WAVE} void main(){ float s = position.x, e = (uSb-s)/uL+1.0, c = smoothstep(uSc+uCl,uSc,s), x = uCx-UU*LAND+mix(-5.5,6.5,position.y)-6.0*c*(1.0-position.y); vQ = vec4(s, position.y, smoothstep(0.93,1.06,e)*(1.0-smoothstep(uEnd,uEnd+10.0,s)), e); vec4 w = modelMatrix*vec4(lay(s,x,0.035),1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; varying vec4 vQ; ${WAVE} ${HAZE_O} uniform float uLit; void main(){ vec3 q = vW-cameraPosition; float d = length(q), k = 1.0-abs(vQ.y-0.42)/0.58, n = fb(vec2(vQ.x*0.9+uF*0.3,vQ.y*9.0-uF*1.1)), m = fb(vec2(vQ.x*2.4,vQ.y*17.0-uF*1.7)+n*2.0); float a = smoothstep(0.62,0.95,k*0.75+n*0.45+m*0.25)*vQ.z; if (a < 0.01) discard; vec3 c = (vec3(0.045,0.060,0.080)+vec3(1.0,0.58,0.30)*0.05*uLit)*(0.55+0.8*m); gl_FragColor = vec4(mix(c, hazeO(q/d), hazeAmtO(d,0.0)), a*0.85); }` }));
  wash.frustumCulled = false; wash.renderOrder = 3;
  const R = rng(77), n = 84, A = new Float32Array(n * 4), G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < n * 4; i++) A[i] = R(); G.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); G.instanceCount = n;
  const mist = new THREE.Mesh(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: W.uniforms, vertexShader: `attribute vec4 iP; varying vec2 vU; varying vec3 vW; varying vec3 vA; ${WAVE} void main(){ float t = fract(iP.x+uF*(0.22+0.14*iP.w)), kind = step(iP.z,0.42+0.16*uMist), born = uF-t/(0.22+0.14*iP.w); float s, x, y, k, a;
      if (kind > 0.5){ s = uSc+mix(1.2-6.0*iP.y*iP.y, 6.0-7.0*iP.y, uMist)+1.8*t; x = uCx+mix(-15.0+8.0*uRough,9.0+4.0*uMist,iP.w)-3.0*t*(1.0-0.7*uRough); y = 0.2+(2.2+0.5*uMist)*t+(1.5+0.2*uMist)*iP.y; k = (1.5+2.6*t+1.8*iP.y)*(1.0+0.10*uMist-0.30*uRough); a = 0.42+0.06*uMist-0.08*uRough; }
      else { s = uSb+6.0-46.0*iP.y; x = uCx-UU*LAND-1.0-4.0*t*iP.w+2.5*(iP.w-0.5); y = 0.5+3.6*t; k = (1.4+3.0*t)*(1.0+0.10*uMist); a = 0.26*(1.0-0.85*uRough); }
      a *= sin(3.14159*t)*(1.0-smoothstep(uEnd+2.0+18.0*uMist,uEnd+14.0+24.0*uMist,s)); vA = vec3(a, iP.z*37.0, y); vU = position.xy; vec4 w = modelMatrix*vec4(lay(s,x,y),1.0), m = viewMatrix*w; vA.x *= smoothstep(k*0.7, k*0.7+7.0, -m.z); m.xy += position.xy*k; vW = (inverse(viewMatrix)*m).xyz; vA.z = vW.y-modelMatrix[3][1]; gl_Position = projectionMatrix*m; vec4 o = projectionMatrix*vec4(m.xy, uMist > 0.9 ? min(m.z+1.3*k,-9.0) : min(m.z+0.65*k,-0.5), 1.0); gl_Position.z = o.z/o.w*gl_Position.w; /* no hard line where it meets the water */ }`,
    fragmentShader: `varying vec2 vU; varying vec3 vW, vA; ${WAVE} ${HAZE_O} uniform float uLit; void main(){ float r = length(vU), n = fb(vU*mix(1.7,3.6,uMist)+vA.y+vec2(0.0,-uF*0.9)), up = fb((vU+vec2(0.04,0.13))*3.6+vA.y+vec2(0.0,-uF*0.9)); float a = mix(smoothstep(1.0,0.0,r+(n-0.45)*1.5), smoothstep(0.0,0.80,1.0-r+(n-0.50)*1.8)*smoothstep(9.5,1.0,vA.z), uMist)*smoothstep(1.0,0.70,r)*vA.x*smoothstep(0.0,1.2,vA.z); if (a < 0.004) discard; vec3 q = vW-cameraPosition; float d = length(q); q /= d; float b = pow(max(dot(q,uSunO),0.0),4.0), side = clamp(mix(0.5+0.45*vU.y+(n-0.45)*0.9, 0.50+0.26*vU.y+(n-up)*1.9, uMist), 0.0, 1.0); gl_FragColor = vec4(mix(vec3(0.075,0.105,0.145)*(1.0+0.25*uMist)*mix(0.55+0.7*side, 0.60+1.15*side, uMist)+vec3(0.95,0.70,0.50)*((0.26+0.18*uMist)*side*max(0.6-b,0.0)+0.35*b)*uLit, hazeO(q), hazeAmtO(d,4.0)), a); }` }));
  mist.frustumCulled = false; mist.renderOrder = 7; return { wash, mist };
}

// ---------- the escape. The wave stands over him, he races along inside it, the hole opens where the tunnel ends, and he leaps through
/** TURN: the hole opens. HIT: he is in it. UP to DOWN: he is in the air */
const TURN = 4.75, HIT = TURN + 1.3, UP = TURN + 0.72, DOWN = TURN + 2.12, HIGH = 1.7, LEN = 10.3, CUT = [2.2, 4.4];
const V = keys([0, 10.5], [4.2, 14.5], [6.5, 14.5], [8.6, 7.5]);
const run = (() => { const n = LEN * 100, D = [0]; for (let i = 0; i < n; i++) D.push(D[i] + V((i + 0.5) / 100) / 100); return (t) => { const u = clamp(t, 0, LEN) * 100, i = Math.min(n - 1, Math.floor(u)); return lerp(D[i], D[i + 1], u - i); }; })();
const LINE = keys([0, 0.2], [2.2, -0.5], [3.3, 0.7], [4.6, -0.3], [HIT, -0.5], [LEN, 0.4]);
/** the shape of the wave, seen from where he is: where its edge meets the sea, over how many metres it is still open, where it has fallen in, how far to the right its foot stands, how wide it still is. A new picture may begin with another shape */
const at = (...S) => (t) => S[t < CUT[0] ? 0 : t < CUT[1] ? 1 : 2](t);
const land = at(glide([0, -34], [2.2, -12]), glide([2.2, 4], [3.3, 34], [4.4, 24]), glide([4.4, 34], [LEN, 40])), open = at(() => 46, keys([2.2, 50], [4.4, 26]), () => 46), fell = at(glide([0, -90], [2.2, -60]), () => -40, glide([4.4, -36], [HIT, -24], [DOWN, -16], [LEN, -14])), foot = keys([0, 15], [2.4, 4], [3.4, 2.6], [LEN, 2.6]), wide = at(() => 1, keys([2.2, 1], [3.2, 0.92], [4.4, 0.60]), keys([4.4, 0.90], [HIT, 0.74], [LEN, 0.70]));

/** once round him, 0 to 1: at the same speed nearly all the way, so that it never whirls. The way back to the ride does the last of it */
const AROUND = (t) => { const a = HIT + 0.15, b = LEN + 0.35, e = 0.9, u = clamp(t, a, b) - a, T = b - a, V = 1 / (T - e); return u < e ? V * u * u / (2 * e) : u > T - e ? 1 - V * (T - u) ** 2 / (2 * e) : V * (u - e / 2); };

export const scenes = [
  // one breath without a cut: the lens lets go of him until the whole sea lies there under the black hole, then it sinks to the water, draws back along the light and grows long, and the hole stands behind him like a gate
  { id: 'small', kind: 'moment', at: 462, len: 8.6, in: 2.0, out: 1.8, v: (t) => lerp(10.5, 7, smooth(0, 3.2, t)), side: (t, a) => lerp(a, 0.5, smooth(0, 2.5, t)), when: (g) => !g.rider.fly && (g.play?.since ?? 9) > 4,
    start(S, c) { S.g = c.g; const w = c.g.ocean; S.env = w.scene.environmentIntensity; S.fill = w.fill.intensity; },
    update(t, dt, S) { const w = S.g.ocean, k = smooth(2.3, 5.0, t) * smooth(8.55, 6.9, t); hole(S.g, 0.2, lerp(0.205, 0.105, k)); w.scene.environmentIntensity = S.env * lerp(1, 0.22, k); w.fill.intensity = S.fill * lerp(1, 0.1, k); },
    stop(S) { const w = S.g.ocean; home(S.g); w.scene.environmentIntensity = S.env; w.fill.intensity = S.fill; },
    act(t, a) { a.back = -0.35 * smooth(0.7, 1.4, t) * smooth(3.2, 2.5, t); a.crouch = 0.4 * smooth(3.6, 4.4, t) * smooth(7.2, 6.4, t); }, cues: [[0.2, 'whoosh', { size: 0.35, gain: 0.35, len: 2.2 }]], music: [[0, 'awe']],
    shots: [{ cam(c, S, t) { const k = smooth(2.3, 5.2, t), D = lerp(33, 19 + 2.6 * (t - 3.0), k), a = lerp(c.tall ? 0.15 : 0.02, 0.2, k), P = c.r.root.position, up = lerp(6.6, 0.55, smooth(2.2, 4.9, t)), pitch = lerp(0.115, 0, k); c.p.set(P.x + Math.sin(a) * D, c.r.gy + up, P.z + Math.cos(a) * D);
      c.l.set(P.x, c.r.gy + lerp(up + Math.tan(pitch) * D, 1.85, smooth(2.4, 5.0, t)), P.z); c.f = lerp(62, 24, k); c.low = 0.14; c.hand = 0.2; } }] },
  { id: 'curl', kind: 'escape', to: 'valley', len: LEN, turn: TURN, out: 1.2, v: V, side: (t, a) => lerp(a, LINE(t), smooth(0, 1.2, t)), hole: (S) => [S.s0 + run(HIT), LINE(HIT), 1.5],
    slow: (t) => 1 - 0.62 * smooth(HIT - 0.42, HIT - 0.22, t) * smooth(HIT + 0.62, HIT + 0.30, t),
    async build(g, w) { const root = new THREE.Group(), W = breaker(w), F = foam(W); root.add(...W.all, F.wash, F.mist);
      // once the fire has gone over him and the lens, nothing of the sea may come back between the hills: a dark shell closes the old world, and the hole has long taken all of it
      const shell = new THREE.Mesh(new THREE.SphereGeometry(20, 20, 12), new THREE.MeshBasicMaterial({ color: 0, side: 2, fog: false })); shell.frustumCulled = false; shell.renderOrder = -20; root.add(shell); return { root, W, F, g, w, shell, n: F.mist.geometry.instanceCount }; },
    start(S, c, n) { S.w.apart = true; S.w.D = 0; S.s0 = n.s0; S.t = 0; S.pic = 0; S.back = null; const w = S.w, slow = S.g.level > 1, mirror = Object.getPrototypeOf(w).reflect;
      // while the valley opens, the water shows what the wave throws back: on slow machines a new picture of it every third time is enough, and none once it has burnt away
      w.reflect = function (...a) { if (S.t > HIT + 0.75 || slow && S.t > TURN && S.pic++ % 3) return; mirror.apply(this, a); }; hole(S.g, 0.03, 0.125); S.shut = clear(S.w, 640, 860); const q = S.g.quest; S.reel = Object.hasOwn(q, 'reel'); if (!S.reel) q.reel = () => {}; S.sun = S.w.sun.intensity; S.env = S.w.scene.environmentIntensity; S.fill = S.w.fill.intensity; },
    update(t, dt, S, c) { S.t = t;
      // inside the tunnel nobody sees the sky, the big wave far out, the lanterns: not drawn from the moment the hole opens
      if (t > TURN) { const w = S.w; S.back ??= [w.sky, ...w.root.children.filter((o) => o !== S.root && o !== w.sea && !o.isLight)].map((o) => [o, o.visible]); for (const [o] of S.back) o.visible = false; }
      S.shell.visible = t > TURN + 2.65; S.shell.position.copy(c.r.root.position).sub(S.w.root.position); const u = S.W.u, s = c.r.act?.s ?? c.r.s, front = t < CUT[0] || t >= CUT[1]; u.uF.value = t; u.uSb.value = Math.min(s + land(t), OUT - 1); u.uL.value = open(t); u.uSc.value = s + fell(t); u.uCl.value = lerp(22, 15, smooth(CUT[1], HIT, t)); u.uCx.value = foot(t); u.uK.value = wide(t); u.uNar.value = 0; u.uFine.value = 1; u.uRest.value = 1; u.uRough.value = 0; u.uLit.value = t < CUT[1] ? 1 : 2.4; u.uMist.value = t < CUT[0] ? 0 : t < CUT[1] ? 0 : 1; S.F.mist.geometry.instanceCount = t < CUT[1] ? S.n : S.n * 0.6 | 0; S.W.face(front, front ? s - 70 : s - 15, front ? s + 18 : s + 90);
      const dark = smooth(1.6, 3.0, t) * (t < CUT[1] ? 1 : 0.7); S.w.sun.intensity = S.sun * lerp(1, 0.22, dark); S.w.scene.environmentIntensity = S.env * lerp(1, 0.40, dark); S.w.fill.intensity = S.fill * lerp(1, 0.3, dark);
      if (S.shell.visible) { S.w.sea.visible = false; for (const o of S.root.children) o.visible = o === S.shell; }          // nothing of the sea can be seen any more, so nothing of it is drawn
    },
    stop(S) { S.w.apart = false; S.w.D = 0; for (const [o, v] of S.back ?? []) o.visible = v; S.back = null; S.w.sea.visible = true; for (const o of S.root.children) o.visible = true; delete S.w.reflect; home(S.g); S.shut(); if (!S.reel) delete S.g.quest.reel; S.w.sun.intensity = S.sun; S.w.scene.environmentIntensity = S.env; S.w.fill.intensity = S.fill; },
    act(t, a) {
      const k = clamp((t - UP) / (DOWN - UP)), hit = t > DOWN ? Math.exp(-(t - DOWN) * 4) : 0; a.up = 4 * HIGH * k * (1 - k); a.pitch = 0.26 * (1 - 2 * k) * smooth(UP - 0.12, UP + 0.12, t) * smooth(DOWN + 0.10, DOWN - 0.12, t);
      a.back = -smooth(0.2, 0.7, t) * smooth(1.9, 1.4, t) - 0.8 * smooth(DOWN + 0.35, DOWN + 0.75, t) * smooth(LEN - 0.9, LEN - 1.4, t); a.duck = 0.9 * smooth(2.4, 2.9, t) * smooth(4.0, 3.4, t) + 0.3 * hit; a.crouch = 0.6 * smooth(UP - 0.5, UP - 0.1, t) * smooth(UP + 0.3, UP, t) + 0.6 * hit; a.stand = 0.45 * smooth(UP, UP + 0.3, t) * smooth(DOWN + 0.1, DOWN - 0.1, t); a.sprint = t < DOWN ? 1 : 0; a.roll = 0.14 * smooth(2.5, 3.0, t) * smooth(3.8, 3.2, t) - 0.10 * smooth(3.6, 4.1, t) * smooth(UP, 4.6, t);
    },
    cues: [[0, 'waveroll', { gain: 1, len: 6 }], [0.3, 'breathin', {}], [CUT[0], 'whoosh', { size: 1, len: 1.6, pan: 0.3 }], [3.0, 'heart', { len: 2 }], [UP - 0.05, 'launch', { gain: 0.8 }], [HIT - 0.15, 'wavebreak', (S, c) => c.at(c.r.act.s - 12, 0, 3)], [HIT, 'whoosh', { size: 0.8 }], [DOWN, 'land', { size: 0.4, gain: 0.7 }]], music: [[0, 'dread'], [CUT[0], 'chase']],
    shots: [
      { to: CUT[0], cam(c) { c.me(-2.3, 0.62, lerp(8.8, 7.0, c.k), c.p); c.me(1.5, lerp(2.0, 2.6, c.k), 0, c.l); c.f = 44; } },
      { to: CUT[1], cam(c) { c.me(lerp(-2.4, -1.2, c.k), lerp(0.6, 1.0, c.k), lerp(-5.6, -8.6, c.k), c.p); c.me(lerp(1.0, -1.0, c.k), lerp(3.4, 2.5, c.k), 9, c.l); c.f = lerp(64, 46, c.k); c.shake = lerp(0.006, 0.012, c.k); } },
      // to the end without a cut: ahead of him, the wave falling in behind; then once round him, and the fields open
      { cam(c, S, t) { const k = AROUND(t), a = lerp(lerp(0.62, 0.42, smooth(CUT[1], HIT + 0.3, t)), Math.PI - 0.30, k), d = lerp(lerp(7.4, 6.4, smooth(CUT[1], HIT, t)), 4.8, k), up = c.r.act?.up ?? 0; c.me(-Math.sin(a) * d, lerp(0.75, 2.0, smooth(0, 0.5, k)) + 0.35 * up, Math.cos(a) * d, c.p); c.me(lerp(lerp(2.0, 1.2, smooth(HIT, DOWN, t)), 0, k), lerp(1.9, 1.5, k) + 0.55 * up, lerp(-2, 6, smooth(0.35, 1, k)) * (c.tall ? 1 - 0.72 * Math.abs(Math.sin(a)) * smooth(0, 0.2, k) : 1), c.l); c.f = lerp(50, 54, k); c.shake = 0.010 * smooth(HIT + 0.3, HIT, t) + 0.03 * Math.exp(-Math.max(0, t - DOWN) * 7) * (t > DOWN); } },
    ] },
];
