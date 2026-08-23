import * as THREE from 'three';

const hashGLSL = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

/* ───────────────────────── Buildings (instanced, procedural windows + neon edges) */
export function buildingMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: { value: 0 } },
    ]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vLocal;
      varying vec3 vNormalW;
      varying vec3 vColor;
      varying vec3 vScale;
      varying float vSeed;
      void main(){
        vLocal = position;                       // x,z in [-.5,.5], y in [0,1]
        vColor = instanceColor;
        vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.379 + 0.5);
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec3 vLocal;
      varying vec3 vNormalW;
      varying vec3 vColor;
      varying vec3 vScale;
      varying float vSeed;
      ${hashGLSL}
      void main(){
        vec3 n = normalize(vNormalW);
        float wall = 1.0 - abs(n.y);
        bool xFace = abs(n.x) > 0.5;
        // world-unit coords across this face
        float u = (xFace ? vLocal.z * vScale.z : vLocal.x * vScale.x);
        float v = vLocal.y * vScale.y;
        float faceW = xFace ? vScale.z : vScale.x;
        float faceSign = xFace ? sign(n.x) : sign(n.z);

        // base shading: dark concrete/glass, sky light from above, faint rim from neon tint
        float skyL = 0.45 + 0.55 * max(n.y, 0.0);
        vec3 base = vec3(0.012, 0.013, 0.024) * (0.6 + skyL) + vColor * 0.012 * wall;
        vec3 col = base;

        // windows
        vec2 cell = vec2(1.6, 2.1);
        vec2 wc = vec2(u, v) / cell;
        vec2 id = floor(wc);
        vec2 f = fract(wc);
        float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.18, f.y) * step(f.y, 0.72);
        // keep windows off the edges and the ground floor
        float margin = step(0.9, abs(u) / (faceW * 0.5 + 0.0001)) ;
        win *= (1.0 - margin) * step(2.0, v) * step(v, vScale.y - 1.2);
        float h = hash21(id + vec2(vSeed * 91.0, faceSign * 7.0));
        float lit = step(0.62, h);
        float flicker = step(0.985, h) * step(0.5, fract(uTime * (2.0 + h * 4.0) + h));
        lit = max(lit - flicker, 0.0);
        float bright = 0.35 + 0.65 * hash21(id + 3.7);
        vec3 warm = vec3(1.0, 0.78, 0.5);
        vec3 cool = vec3(0.55, 0.85, 1.0);
        vec3 winCol = mix(warm, mix(cool, vColor, 0.5), step(0.55, hash21(id + 11.3)));
        col += winCol * win * lit * bright * 1.1 * wall;

        // neon: vertical edges + crown line on some buildings
        float hasNeon = step(0.3, vSeed);
        float edgeDist = (0.5 - abs(xFace ? vLocal.z : vLocal.x)) * faceW;
        float crownDist = (1.0 - vLocal.y) * vScale.y;
        float pulse = 0.85 + 0.15 * sin(uTime * 2.0 + vSeed * 20.0);
        float neon = smoothstep(0.16, 0.0, edgeDist) * step(0.55, vSeed) + smoothstep(0.22, 0.0, crownDist);
        neon *= wall * hasNeon * pulse;
        col += vColor * neon * 2.6;

        // roof: faint tint + a blinking beacon dot in the centre
        float roof = step(0.5, n.y);
        float beacon = smoothstep(0.08, 0.0, length(vLocal.xz * vScale.xz)) * step(0.5, fract(uTime * 0.7 + vSeed)) * step(28.0, vScale.y);
        col += roof * (vColor * 0.02 + vec3(1.0, 0.1, 0.1) * beacon * 3.0);

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
  });
}

/* ───────────────────────── Ground (roads, neon lane edges, wet sheen) */
export function groundMaterial({ cell, road, offset }) {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uCar: { value: new THREE.Vector3() },
        uCell: { value: cell },
        uRoad: { value: road },
        uOffset: { value: offset },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uCar;
      uniform float uCell;
      uniform float uRoad;
      uniform float uOffset;
      varying vec3 vWorld;
      ${hashGLSL}
      void main(){
        vec2 p = vWorld.xz;
        vec2 m = mod(p + uOffset, uCell);
        float roadX = step(m.x, uRoad);   // strip running along z
        float roadZ = step(m.y, uRoad);   // strip running along x
        float onRoad = max(roadX, roadZ);

        vec3 asphalt = vec3(0.010, 0.011, 0.018);
        vec3 pave = vec3(0.018, 0.018, 0.028);
        vec3 col = mix(pave, asphalt, onRoad);
        float grain = hash21(floor(p * 3.0));
        col *= 0.8 + 0.4 * grain;

        // wet puddles reflecting the sky glow
        float pud = smoothstep(0.58, 0.72, vnoise(p * 0.12)) * onRoad;
        col += pud * vec3(0.10, 0.06, 0.16);

        // neon kerb lines: cyan on z-roads, magenta on x-roads
        float lx = min(abs(m.x), abs(m.x - uRoad));
        float lz = min(abs(m.y), abs(m.y - uRoad));
        float edgeX = smoothstep(0.22, 0.0, lx) * roadX * (1.0 - roadZ);
        float edgeZ = smoothstep(0.22, 0.0, lz) * roadZ * (1.0 - roadX);
        col += vec3(0.0, 0.85, 1.0) * edgeX * 1.3 + vec3(1.0, 0.15, 0.6) * edgeZ * 1.3;

        // dashed centre lines
        float cx = abs(m.x - uRoad * 0.5);
        float cz = abs(m.y - uRoad * 0.5);
        float dashX = step(0.5, fract(p.y / 5.0));
        float dashZ = step(0.5, fract(p.x / 5.0));
        col += vec3(1.0, 0.85, 0.35) * (smoothstep(0.1, 0.0, cx) * dashX * roadX * (1.0 - roadZ)
                                     + smoothstep(0.1, 0.0, cz) * dashZ * roadZ * (1.0 - roadX)) * 0.45;

        // pavement tile grid on blocks
        vec2 tile = abs(fract(p / 3.0) - 0.5);
        float tl = smoothstep(0.02, 0.0, 0.5 - max(tile.x, tile.y));
        col += tl * (1.0 - onRoad) * 0.015;

        // hover-car under-glow pooling on the ground
        float d = length(p - uCar.xz);
        col += vec3(0.0, 0.8, 1.0) * smoothstep(5.5, 0.0, d) * 0.22;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
  });
}

/* ───────────────────────── Hologram (scanlines + flicker) */
export function hologramMaterial(map, color = '#00f0ff', opacity = 1) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: map },
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main(){
        vUv = uv;
        vec3 p = position;
        // subtle wobble
        p.x += sin(uTime * 3.0 + uv.y * 12.0) * 0.03;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      ${hashGLSL}
      void main(){
        vec4 t = texture2D(uMap, vUv);
        float scan = 0.82 + 0.18 * sin(vUv.y * 240.0 - uTime * 12.0);
        float flick = 0.9 + 0.1 * hash11(floor(uTime * 18.0));
        float glitch = step(0.985, hash11(floor(uTime * 7.0))) * step(0.5, fract(vUv.y * 6.0 + uTime));
        vec2 uv = vUv + vec2(glitch * 0.02, 0.0);
        t = texture2D(uMap, uv);
        float edge = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
        vec3 col = t.rgb * (0.55 + 0.45 * uColor) + uColor * 0.06;
        float a = (t.a * 0.9 + 0.08) * scan * flick * edge * uOpacity;
        gl_FragColor = vec4(col * 1.4, a);
      }
    `,
  });
}

/* ───────────────────────── Vertical light beam */
export function beamMaterial(color = '#00f0ff') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uTime; uniform float uFade; varying vec2 vUv;
      void main(){
        float a = pow(1.0 - vUv.y, 1.8) * 0.32 * uFade;
        a *= 0.8 + 0.2 * sin(vUv.y * 40.0 - uTime * 6.0);
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

/* ───────────────────────── Rain (GPU-animated streaks that follow the camera) */
export function rainMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uRange: { value: 60 },
      uHeight: { value: 50 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSpeed;
      attribute float aSize;
      uniform float uTime; uniform vec3 uCenter; uniform float uRange; uniform float uHeight; uniform float uPixelRatio;
      varying float vA;
      void main(){
        vec3 p = position;
        float span = uRange * 2.0;
        // keep the drop inside a box around the camera (world-stable wrap)
        p.x = p.x + span * floor((uCenter.x - p.x) / span + 0.5);
        p.z = p.z + span * floor((uCenter.z - p.z) / span + 0.5);
        p.y = mod(p.y - uTime * aSpeed, uHeight);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = -mv.z;
        gl_PointSize = aSize * uPixelRatio * (60.0 / max(dist, 1.0));
        vA = smoothstep(uRange, uRange * 0.2, length(p.xz - uCenter.xz)) * 0.55;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main(){
        vec2 uv = gl_PointCoord - 0.5;
        float streak = smoothstep(0.08, 0.0, abs(uv.x)) * smoothstep(0.5, 0.1, abs(uv.y));
        gl_FragColor = vec4(vec3(0.6, 0.8, 1.0), streak * vA);
      }
    `,
  });
}

/* ───────────────────────── Sky dome */
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec3 vDir;
      ${hashGLSL}
      void main(){
        float h = clamp(vDir.y, -0.1, 1.0);
        vec3 horizon = vec3(0.11, 0.025, 0.16);
        vec3 mid = vec3(0.035, 0.015, 0.07);
        vec3 top = vec3(0.005, 0.004, 0.012);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, top, smoothstep(0.2, 0.8, h));
        // distant city glow bands
        float ang = atan(vDir.z, vDir.x);
        col += vec3(0.9, 0.2, 0.6) * smoothstep(0.06, 0.0, abs(h - 0.02)) * (0.18 + 0.12 * vnoise(vec2(ang * 4.0, 0.0)));
        col += vec3(0.0, 0.6, 0.9) * smoothstep(0.03, 0.0, abs(h - 0.01)) * 0.2;
        // huge moon
        vec3 moonDir = normalize(vec3(-0.45, 0.38, -0.8));
        float md = dot(vDir, moonDir);
        col += vec3(0.9, 0.75, 1.0) * smoothstep(0.985, 0.995, md) * 1.6;
        col += vec3(0.5, 0.3, 0.8) * smoothstep(0.92, 0.995, md) * 0.35;
        // stars
        vec2 sp = vDir.xz / (vDir.y + 0.3) * 60.0;
        float s = step(0.995, hash21(floor(sp))) * smoothstep(0.1, 0.5, h);
        col += s * (0.6 + 0.4 * sin(uTime * 2.0 + hash21(floor(sp)) * 30.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/* ───────────────────────── Final post pass: vignette, chromatic aberration, grade, scanlines */
export const CyberShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAberration: { value: 0.0011 },
    uVignette: { value: 0.9 },
    uSpeed: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uAberration; uniform float uVignette; uniform float uSpeed;
    varying vec2 vUv;
    void main(){
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      float ab = uAberration * (1.0 + uSpeed * 1.5) * (0.4 + r2 * 2.5);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ab).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ab).b;
      // teal / magenta grade
      col = mix(col, col * vec3(0.95, 1.0, 1.08), 0.5);
      col += vec3(0.02, 0.0, 0.04) * (1.0 - r2 * 2.0);
      // scanlines + vignette
      col *= 0.96 + 0.04 * sin(uv.y * 900.0);
      col *= 1.0 - smoothstep(0.25, 1.1, r2 * 2.2) * uVignette;
      // speed lines at the edges when boosting
      float edge = smoothstep(0.18, 0.5, r2) * uSpeed;
      col += edge * vec3(0.2, 0.6, 1.0) * 0.25;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
