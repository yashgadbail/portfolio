// The lake: a real mirror of the castle and the hills, clear at the shore and deep in the middle. And the falls that feed it from the sky.
import * as THREE from 'three';
import { SUN, HAZE, U } from './look.js';
import { H, N, HALF, CELL, WATER, height } from './land.js';
import { rng } from './noise.js';
import { hidden } from './cull.js';

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ return vn(p)*0.5+vn(p*2.03+3.1)*0.25+vn(p*4.1+7.7)*0.125+vn(p*8.3+1.3)*0.0625; }`;

export class Lake {
  constructor(scene, feet) {
    const T = new THREE.DataTexture(THREE.DataUtils ? Uint16Array.from(H, (h) => THREE.DataUtils.toHalfFloat(h)) : H, N, N, THREE.RedFormat, THREE.HalfFloatType); T.minFilter = T.magFilter = THREE.LinearFilter; T.needsUpdate = true;
    this.rt = new THREE.WebGLRenderTarget(1024, 576, { type: THREE.HalfFloatType, samples: 0 }); this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(1); this.mat4 = new THREE.Matrix4();
    const g = new THREE.PlaneGeometry(460, 360, 1, 1).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, uniforms: { tH: { value: T }, tM: { value: this.rt.texture }, uM: { value: this.mat4 }, uTime: U.uTime, uWind: U.uWind, uFeet: { value: feet.map((f) => new THREE.Vector3(...f)) } },
      vertexShader: 'varying vec3 vW; varying vec4 vM; uniform mat4 uM; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vM = uM*w; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec3 vW; varying vec4 vM; uniform sampler2D tH, tM; uniform float uTime; uniform vec3 uFeet[${feet.length}]; ${NOISE} ${HAZE}
        float wave(vec2 p, float k){ return fb(p*0.55+vec2(uTime*0.35,uTime*0.22))+0.55*fb(p*1.7-vec2(uTime*0.42,-uTime*0.31))*k; }
        void main(){
          vec3 v = cameraPosition-vW; float dist = length(v); v /= dist; float k = clamp(26.0/dist, 0.08, 1.0);
          float fall = 0.0; for (int i=0;i<${feet.length};i++){ float d = distance(vW.xz, uFeet[i].xy)/uFeet[i].z; fall += exp(-d*d*0.35)*1.0; }
          vec2 e = vec2(0.09,0.0)*max(1.0,dist*0.02); float w0 = wave(vW.xz,k), wx = wave(vW.xz+e.xy,k), wz = wave(vW.xz+e.yx,k);
          vec3 n = normalize(vec3((w0-wx)/e.x*(0.16*k+0.035+0.3*fall), 1.0, (w0-wz)/e.x*(0.16*k+0.035+0.3*fall)));
          float depth = max(0.0, ${WATER.toFixed(1)}-texture2D(tH, (vW.xz+${HALF.toFixed(1)})/${(CELL * N).toFixed(1)}).r);
          vec2 uv = vM.xy/vM.w+n.xz*vec2(0.10,0.16); vec3 r = texture2D(tM, clamp(uv, 0.002, 0.998)).rgb;
          float f = 0.03+0.97*pow(1.0-max(dot(n,v),0.0), 4.2); f = clamp(f, 0.0, 0.94);
          vec3 deep = mix(vec3(0.030,0.215,0.225), vec3(0.008,0.085,0.140), smoothstep(0.6,5.0,depth));
          { vec2 bp = (vW.xz-v.xz/max(v.y,0.2)*depth*0.6)*1.5; bp += 0.5*vec2(vn(bp*0.6+uTime*0.3), vn(bp*0.6+7.0-uTime*0.3)); float w1 = 1.0; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 o = vec2(x,y), id = floor(bp)+o, pt = o+0.5+0.42*sin(uTime*1.1+6.2831*vec2(h21(id),h21(id+31.7)))-fract(bp); w1 = min(w1, dot(pt,pt)); } deep += vec3(0.62,0.78,0.60)*pow(w1, 2.4)*smoothstep(0.04,0.35,depth)*smoothstep(3.4,0.5,depth)*smoothstep(70.0,14.0,dist); }
          vec3 c = mix(deep*1.15, r, f*0.92+0.04);
          vec3 h = normalize(v+vec3(${SUN.x},${SUN.y},${SUN.z})); c += vec3(1.0,0.86,0.62)*pow(max(dot(n,h),0.0), 420.0)*9.0*smoothstep(0.35,0.75,vn(vW.xz*2.0+uTime));
          float shore = smoothstep(0.42,0.0,depth+0.16*sin(uTime*0.8+vn(vW.xz*0.22)*8.0)*0.5)*smoothstep(0.42,0.62,vn(vW.xz*1.6+uTime*0.2)+0.12);
          float foam = clamp(shore*0.55+fall*smoothstep(0.30,0.62,fb(vW.xz*0.8-uTime*0.9)+fall*0.35), 0.0, 1.0); c = mix(c, vec3(0.92,0.96,1.0), foam);
          float a = clamp(smoothstep(0.0,0.9,depth)*0.72+f*0.7+foam, 0.0, 1.0)*smoothstep(0.0,0.05,depth);
          vec3 q = vW-cameraPosition; gl_FragColor = vec4(mix(c, hazeColor(-v), hazeAmount(dist, cameraPosition.y, q.y)), a); }`,
    }));
    this.mesh.position.set(-40, WATER, -330); this.mesh.renderOrder = 3; scene.add(this.mesh); this.n = 0; this.spots = []; for (let x = -270; x <= 190; x += 18) for (let z = -510; z <= -150; z += 18) if (height(x, z) < WATER) this.spots.push(new THREE.Sphere(new THREE.Vector3(x, WATER, z), 13));
  }
  /** draws the mirrored world, but only when the lake is in view */
  reflect(renderer, scene, cam, frustum) {
    this.mesh.geometry.computeBoundingSphere(); const sp = this.mesh.geometry.boundingSphere.clone(); sp.center.add(this.mesh.position); this.drawn = false; if (!frustum.intersectsSphere(sp)) return; if (!this.spots.some((s) => frustum.intersectsSphere(s) && !hidden(s.center.x, s.center.z, 13, WATER + 0.3))) return; this.drawn = true;
    const c = this.cam, p = cam.position; c.fov = cam.fov; c.aspect = cam.aspect; c.near = 1; c.far = 12000; c.updateProjectionMatrix();
    c.matrixAutoUpdate = false; const m = new THREE.Matrix4().makeScale(1, -1, 1).premultiply(new THREE.Matrix4().makeTranslation(0, 2 * WATER, 0)); c.matrixWorld.multiplyMatrices(m, cam.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1)); c.matrix.copy(c.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.position.set(p.x, -p.y, p.z);
    this.mat4.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // keep what is under water out of the mirror
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER + 0.15).applyMatrix4(c.matrixWorldInverse), v = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), pr = c.projectionMatrix, e = pr.elements;
    const q = new THREE.Vector4((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; c.projectionMatrixInverse.copy(pr).invert();
    const sh = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget(); renderer.shadowMap.autoUpdate = false; this.mesh.visible = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(old); this.mesh.visible = true; renderer.shadowMap.autoUpdate = sh;
  }
}

/** falls: each { top, dir (outwards), width } drops in one clear arc to the lake */
export class Falls {
  constructor(scene, list) {
    this.feet = [];
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: 2, uniforms: { uTime: U.uTime },
      vertexShader: 'attribute float aSeed; varying vec2 vU; varying vec3 vW; varying float vS; void main(){ vU = uv; vS = aSeed; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec2 vU; varying vec3 vW; varying float vS; uniform float uTime; ${NOISE} ${HAZE}
        void main(){ float t = vU.y, x = vU.x*2.0-1.0, sp = uTime*(1.1);                 // t: 0 at the lip, 1 at the lake; threads stretch as they speed up
          float y = sqrt(t+0.02)*9.0-sp*2.6; float a = vn(vec2(vU.x*13.0+vS*7.0, y*1.0)), b = vn(vec2(vU.x*34.0+vS*3.0, y*2.3+4.0)), c = vn(vec2(vU.x*4.0+vS, y*0.45));
          float body = a*0.5+b*0.28+c*0.42; float edge = 1.0-smoothstep(0.62-0.25*t, 1.0, abs(x)+(b-0.5)*0.35);
          float al = edge*mix(0.96, smoothstep(0.30,0.78,body+0.10), smoothstep(0.02,0.55,t))*mix(1.0,0.72,t);
          vec3 col = mix(vec3(0.40,0.62,0.76), vec3(1.10,1.10,1.06), smoothstep(0.28,0.82,body)); vec3 q = vW-cameraPosition; float d = length(q);
          gl_FragColor = vec4(mix(col, hazeColor(q/d), hazeAmount(d, cameraPosition.y, q.y)), al); }`,
    });
    const puff = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: U.uTime },
      vertexShader: `attribute vec4 iP; attribute vec2 iQ; uniform float uTime; varying vec2 vU; varying float vA; varying vec3 vW;
        void main(){ float t = fract(iQ.x+uTime*iQ.y); vec3 c = iP.xyz+vec3(sin(iQ.x*40.0)*t*7.0, t*(7.0+6.0*fract(iQ.x*7.0)), cos(iQ.x*31.0)*t*7.0); float s = iP.w*(0.35+1.25*t); vA = sin(t*3.14159)*(1.0-0.35*t); vU = position.xy;
          vec4 m = viewMatrix*vec4(c,1.0); m.xy += position.xy*s; vW = c; gl_Position = projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vU; varying float vA; varying vec3 vW; uniform float uTime; ${NOISE} ${HAZE} void main(){ float r = length(vU); float n = fb(vU*1.7+vW.xz*0.13+uTime*0.12); float a = smoothstep(1.0,0.1,r+(n-0.45)*0.9)*vA*0.30; vec3 q = vW-cameraPosition; float d = length(q); gl_FragColor = vec4(mix(vec3(0.95,0.98,1.02), hazeColor(q/d), hazeAmount(d,cameraPosition.y,q.y)), a); }`,
    });
    const R = rng(3);
    list.forEach(({ top, dir, width }, k) => {
      for (const [w, off, seed] of [[width, 0, k], [width * 0.72, 0.5, k + 5.5]]) {
        const P = [], Q = [], Sd = [], I = [], n = 64, m = 8, fall = top.y - WATER, sx = -dir.z, sz = dir.x;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, x = (j / m - 0.5) * w * (1 + 0.55 * t), out = 9.5 * Math.sqrt(t) + off - 4 * (i === 0) + Math.cos((j / m - 0.5) * 3) * 0.7, y = top.y - fall * t + (i === 0 ? 0.35 : 0); P.push(top.x + dir.x * out + sx * x, y, top.z + dir.z * out + sz * x); Q.push(j / m, t); Sd.push(seed); if (i && j) { const a = i * (m + 1) + j; I.push(a - m - 2, a - 1, a - m - 1, a - m - 1, a - 1, a); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(Sd, 1)); g.setIndex(I);
        const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = 4; mesh.layers.enable(1); scene.add(mesh);
      }
      const fx = top.x + dir.x * 9.5, fz = top.z + dir.z * 9.5; this.feet.push([fx, fz, width * 1.5]);
      const n = 34, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const A = [], B = []; for (let i = 0; i < n; i++) { A.push(fx + (R() - 0.5) * width * 1.3, WATER + 0.4, fz + (R() - 0.5) * width * 1.3, width * (0.45 + 0.5 * R())); B.push(R(), 0.10 + 0.10 * R()); }
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(B), 2)); const mesh = new THREE.Mesh(g, puff); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh);
    });
  }
}
