// Simplex 3D noise (Ashima / Ian McEwan) — used for organic drift
const simplex3d = /* glsl */ `
vec3 mod289(vec3 x){return x - floor(x * (1.0/289.0)) * 289.0;}
vec4 mod289(vec4 x){return x - floor(x * (1.0/289.0)) * 289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

export const particleVertex = /* glsl */ `
${simplex3d}

// shape targets (position = shape 0)
attribute vec3 aShape1;
attribute vec3 aShape2;
attribute vec3 aShape3;
attribute vec3 aShape4;
attribute vec3 aShape5;
attribute vec3 aRandom; // x: size, y: phase/delay, z: color mix

uniform float uTime;
uniform float uProgress;     // 0..5 (section index, fractional while morphing)
uniform float uPixelRatio;
uniform float uSize;
uniform vec3  uMouse;        // mouse in world space (on z=0 plane)
uniform float uMouseStrength;
uniform float uNoiseAmp;
uniform float uReveal;       // 0..1 intro reveal

varying float vAlpha;
varying float vMix;
varying float vDepth;

vec3 pickShape(int i){
  if(i <= 0) return position;
  if(i == 1) return aShape1;
  if(i == 2) return aShape2;
  if(i == 3) return aShape3;
  if(i == 4) return aShape4;
  return aShape5;
}

float easeInOut(float t){ return t*t*(3.0-2.0*t); }

void main(){
  float p   = clamp(uProgress, 0.0, 5.0);
  int   i0  = int(floor(p));
  int   i1  = min(i0 + 1, 5);
  float f   = fract(p);

  // per-particle staggered morph: each particle starts/ends at slightly different times
  float delay = aRandom.y * 0.35;
  float t = clamp((f - delay) / (1.0 - 0.35), 0.0, 1.0);
  t = easeInOut(t);

  vec3 from = pickShape(i0);
  vec3 to   = pickShape(i1);

  // arc outward while travelling (makes the morph feel explosive, not linear)
  vec3 mid = normalize(from + to + 0.001) * (length(from) + length(to)) * 0.5;
  float bulge = sin(t * 3.14159) * 0.9;
  vec3 pos = mix(from, to, t) + normalize(mid + 0.0001) * bulge;

  // organic drift
  float n = snoise(pos * 0.55 + uTime * 0.12);
  float n2 = snoise(pos * 1.3 - uTime * 0.08 + 10.0);
  pos += vec3(n, n2, n * n2) * uNoiseAmp;

  // intro reveal — particles fly in from a scattered cloud
  vec3 scattered = pos * (2.5 + aRandom.x * 4.0) + vec3(n2, n, n2) * 2.0;
  pos = mix(scattered, pos, easeInOut(clamp(uReveal * 1.3 - aRandom.y * 0.3, 0.0, 1.0)));

  // mouse repulsion
  vec3 toMouse = pos - uMouse;
  float d = length(toMouse);
  float influence = smoothstep(2.2, 0.0, d) * uMouseStrength;
  pos += normalize(toMouse + 0.0001) * influence * 1.4;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  float size = uSize * (0.5 + aRandom.x * 1.2) * uPixelRatio;
  size *= (1.0 + influence * 1.5);           // glow near cursor
  size *= (1.0 + bulge * 0.35);               // pop while morphing
  gl_PointSize = size * (8.0 / -mv.z);

  vDepth = smoothstep(18.0, 2.0, -mv.z);
  vAlpha = (0.25 + 0.75 * aRandom.x) * (0.35 + 0.65 * vDepth);
  vAlpha *= (0.5 + 0.5 * uReveal);
  vMix = aRandom.z + influence * 0.6 + bulge * 0.3;
}
`;

export const particleFragment = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;

varying float vAlpha;
varying float vMix;
varying float vDepth;

void main(){
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if(d > 0.5) discard;

  // soft core + faint halo
  float core = smoothstep(0.5, 0.05, d);
  float glow = pow(core, 4.0);
  float alpha = (core * 0.4 + glow * 0.75) * vAlpha;

  vec3 col = mix(uColorA, uColorB, clamp(vMix, 0.0, 1.0));
  col = mix(col, uColorC, glow * 0.25);

  gl_FragColor = vec4(col, alpha);
}
`;

// Background starfield
export const starVertex = /* glsl */ `
attribute float aSize;
attribute float aTwinkle;
uniform float uTime;
uniform float uPixelRatio;
varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.6 + 0.4 * sin(uTime * (0.5 + aTwinkle) + aTwinkle * 20.0);
  gl_PointSize = aSize * uPixelRatio * tw * (40.0 / -mv.z);
  vA = tw;
}
`;

export const starFragment = /* glsl */ `
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  if(d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d) * vA * 0.8;
  gl_FragColor = vec4(vec3(0.85, 0.9, 1.0), a);
}
`;
