// What floats in the light: pollen and dandelion seeds over the fields, petals under the blossom trees, a little dust behind the wheel.
import * as THREE from 'three';
import { U, SUN, HAZE } from './look.js';
import { STEPS } from './land.js';
import { smooth, rng } from './noise.js';
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export class Motes {
  constructor(scene) {
    const R = rng(77), n = 1500, A = [], g = quad(); for (let i = 0; i < n; i++) A.push(R(), R(), R(), R()); g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); this.off = new THREE.Vector3(); this.count = n;
    this.air = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { uOff: { value: this.off }, uEye: { value: new THREE.Vector3() }, uGround: { value: 0 }, uPetal: { value: 0 }, uTime: U.uTime },
      vertexShader: /* glsl */`attribute vec4 iS; varying vec2 vU; varying vec4 vC; varying vec3 vW; varying float vK; uniform vec3 uOff, uEye; uniform float uGround, uPetal, uTime;
        void main(){ vec3 box = vec3(26.0, 9.0, 26.0); bool petal = iS.w < uPetal*0.55; vec3 p = iS.xyz*box+uOff*(petal ? vec3(1.0,1.0,1.0) : vec3(0.6,0.0,0.6)); p += vec3(sin(uTime*0.7+iS.x*40.0), sin(uTime*0.5+iS.y*50.0)*0.6, cos(uTime*0.6+iS.z*40.0))*0.35; if (petal) p.y -= uTime*0.75;
          vec3 c = vec3(uEye.x, uGround+box.y*0.5-0.2, uEye.z); p = mod(p-c+box*0.5, box)-box*0.5+c; vec3 q = p-uEye; float d = length(q); float edge = smoothstep(13.0, 8.0, length(q.xz))*smoothstep(0.35, 1.2, d);
          float seed = step(0.93, iS.w); float s = petal ? 0.021+0.012*iS.x : seed > 0.5 ? 0.020 : 0.0035+0.0045*iS.y; vK = petal ? 1.0 : seed > 0.5 ? 2.0 : 0.0; vU = position.xy; vW = p; vec3 dir = q/max(d,1e-3); float f = pow(max(dot(dir, vec3(${SUN.x},${SUN.y},${SUN.z})), 0.0), 3.0);
          vC = petal ? vec4(vec3(0.95,0.50,0.58)*(0.75+0.7*f), edge) : vec4(vec3(1.0,0.90,0.66)*(0.45+2.4*f), edge*(seed > 0.5 ? 0.75 : 0.60));
          vec3 right, up; if (petal){ float a = uTime*(1.0+iS.x*2.0)+iS.y*30.0, b = uTime*(0.7+iS.z)+iS.x*20.0; right = vec3(cos(a),sin(b)*0.6,sin(a)); right = normalize(right); up = normalize(cross(right, vec3(sin(b),cos(b),0.4))); } else { right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); }
          gl_Position = projectionMatrix*viewMatrix*vec4(p+(right*position.x+up*position.y*(petal ? 0.72 : 1.0))*s, 1.0); }`,
      fragmentShader: /* glsl */`varying vec2 vU; varying vec4 vC; varying vec3 vW; varying float vK; void main(){ float r = length(vU), a; if (vK > 1.5){ float an = atan(vU.y,vU.x); a = smoothstep(1.0,0.2,r)*(0.25+0.75*pow(abs(cos(an*7.0)), 6.0))+smoothstep(0.25,0.0,r); } else if (vK > 0.5){ vec2 q = vU; q.x *= 1.0+0.45*q.y; a = smoothstep(1.0,0.86,length(q))*(1.0-smoothstep(0.10,0.0,abs(vU.x))*step(0.72,vU.y)); } else a = smoothstep(1.0,0.0,r); a *= vC.a; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a); }` }));
    // dust behind the wheel
    const m = 70, h = quad(); this.dust = Array.from({ length: m }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), a: 9 })); this.da = new THREE.InstancedBufferAttribute(new Float32Array(m * 4), 4).setUsage(THREE.DynamicDrawUsage); h.setAttribute('iP', this.da);
    this.cloud = new THREE.Mesh(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 iP; varying vec2 vU; varying float vA, vS; varying vec3 vW; void main(){ float t = iP.w; vU = position.xy; vA = t > 1.0 ? 0.0 : (1.0-t)*(1.0-t)*smoothstep(0.0,0.10,t); vS = fract(iP.x*3.7); vW = iP.xyz; vec4 q = viewMatrix*vec4(iP.xyz,1.0); q.xy += position.xy*(0.05+0.34*t); gl_Position = projectionMatrix*q; }', fragmentShader: `varying vec2 vU; varying float vA, vS; varying vec3 vW; ${HAZE} float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); } void main(){ float a = smoothstep(1.0,0.1,length(vU)+(vn(vU*2.2+vS*30.0)-0.5)*0.8)*vA*0.16; if (a < 0.003) discard; gl_FragColor = vec4(vec3(0.74,0.60,0.43), a); }` }));
    for (const o of [this.air, this.cloud]) { o.frustumCulled = false; o.renderOrder = 7; scene.add(o); } this.next = 0; this.acc = 0;
  }
  update(dt, r, cam) {
    const u = this.air.material.uniforms, s = ((r.s % STEPS) + STEPS) % STEPS; this.off.x += dt * 0.75; this.off.z -= dt * 0.33; u.uEye.value.copy(cam.position); u.uGround.value = r.y0; u.uPetal.value = smooth(800, 835, s) * (1 - smooth(985, 1030, s)); this.air.geometry.instanceCount = this.count;
    this.acc += dt * (r.wet < 0.5 && r.v > 2.5 ? r.v * 2.2 : 0); const h = r.heading, dx = -Math.sin(h), dz = -Math.cos(h), P = r.root.position, a = this.da.array;
    while (this.acc > 1) { this.acc -= 1; const d = this.dust[(this.next = (this.next + 1) % this.dust.length)]; d.p.set(P.x - dx * 0.62 + (Math.random() - 0.5) * 0.08, r.y0 + 0.05, P.z - dz * 0.62 + (Math.random() - 0.5) * 0.08); d.v.set(dx * r.v * 0.22 + 0.25 + (Math.random() - 0.5) * 0.4, 0.25 + Math.random() * 0.35, dz * r.v * 0.22 - 0.1 + (Math.random() - 0.5) * 0.4); d.a = 0; d.l = 1.1 + Math.random() * 0.9; }
    this.dust.forEach((d, i) => { d.a += dt; d.v.multiplyScalar(1 - 1.6 * dt); d.p.addScaledVector(d.v, dt); a[i * 4] = d.p.x; a[i * 4 + 1] = d.p.y; a[i * 4 + 2] = d.p.z; a[i * 4 + 3] = d.a / (d.l ?? 1); }); this.da.needsUpdate = true;
  }
}
