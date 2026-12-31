// Everything he can ride or drive, how he sits on it, and how one becomes the other: a burning edge runs up from the road and leaves the next one behind it.
import * as THREE from 'three';
import { dress, U } from './look.js';
import { clamp, lerp } from './noise.js';

const V = (x, y, z) => new THREE.Vector3(x, z, -y);                    // from the Blender file's axes to ours: left, up, ahead
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const flip = (v, k) => new THREE.Vector3(v.x * k, v.y, v.z);
export const frame = (A, D) => { const a = A.clone().normalize(), d = D.clone().addScaledVector(a, -D.dot(a)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, d, new THREE.Vector3().crossVectors(a, d))); };

/** speeds: rolling along, pedal down, sprint (metres a second); eye: how far behind and above the camera flies, and how far left it stands */
export const RIDES = {
  cycle: { eye: [3.9, 1.72, 0.42], tall: 1.0, sound: 'cycle' },
  hover: { pose: 'saddle', speeds: [10.5, 14.5, 19], eye: [4.7, 1.95, 0.7], seat: V(0, 0.13, 0.80), grip: V(0.35, -0.325, 0.762), bar: V(-0.24, -0.03, 0.065), reach: V(0.10, -0.85, -0.45), sole: V(0.205, 0.235, 0.125), tip: 0.42, knee: [0.75, 0.35, 1], bend: 0.60, float: 0.36, lean: 1.25, wheels: 0, tall: 1.1, sound: 'hover',
    look: { tint: [1.0, 1.0, 1.0], color: '{ float l = dot(diffuseColor.rgb, vec3(0.3,0.55,0.15)); vec3 w = vec3(0.88,0.87,0.84)*smoothstep(0.012,0.17,l)*1.05+0.014; diffuseColor.rgb = mix(w, vec3(0.86,0.24,0.045)*(0.25+3.2*l), smoothstep(0.30,0.36,abs(vRest.x))*step(0.45,vRest.y)*step(vRest.z,0.6)); }', rough: 'roughnessFactor = clamp(roughnessFactor*0.8, 0.22, 1.0); ' } },
  buggy: { pose: 'drive', speeds: [10, 14, 18.5], eye: [6.0, 2.35, 0.9], seat: V(0.335, 0.40, 0.60), hub: V(0.335, -0.23, 1.064), rim: 0.178, face: V(0, 0.35, 0.937), sole: V(0.12, -0.52, 0.52), tip: -0.75, knee: [0.18, 1, 0.45], bend: 0.18, lean: -0.35, wheels: 0.395, front: 'F', tall: 1.6, sound: 'motor',
    look: { glass: /white_glass/, color: 'if (true){ float y = diffuseColor.r-diffuseColor.b, g = diffuseColor.g/(diffuseColor.r+1e-3); float ye = smoothstep(0.10,0.30,y)*smoothstep(0.35,0.55,g); float l = dot(diffuseColor.rgb, vec3(0.3,0.55,0.15)); float wh = smoothstep(0.35,0.6,l)*smoothstep(0.12,0.04,y); vec3 c = mix(diffuseColor.rgb, vec3(0.80,0.79,0.76)*(0.45+0.9*l), ye); diffuseColor.rgb = mix(c, vec3(0.90,0.24,0.035)*(0.4+0.6*l), wh*step(vRest.z,3.0)*step(0.6,vRest.y)); float pk = smoothstep(0.05,0.2,diffuseColor.b-diffuseColor.g)*smoothstep(0.1,0.3,diffuseColor.r-diffuseColor.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86,0.24,0.04), pk); } if (metalness > 0.5) diffuseColor.rgb = vec3(0.30,0.265,0.235);', rough: 'if (metalness > 0.5) roughnessFactor = 0.62;' } },
  jeep: { pose: 'drive', speeds: [8.5, 12, 16], eye: [6.6, 2.75, 1.0], seat: V(0.33, 0.23, 1.20), hub: V(0.322, -0.305, 1.447), rim: 0.14, face: V(0, 0.926, 0.377), sole: V(0.12, -0.44, 0.90), tip: -0.62, knee: [0.26, 1, 0.4], bend: 0.05, lean: -0.45, wheels: 0.492, front: 'F', tall: 2.2, sound: 'motor', look: {} },
  racer: { pose: 'saddle', speeds: [11.5, 16, 21], eye: [4.4, 1.85, 0.55], seat: V(0, 0.09, 0.835), grip: V(0.375, -0.648, 1.158), bar: V(-0.24, -0.08, 0.0), reach: V(0.22, -0.84, -0.42), sole: V(0.235, -0.13, 0.345), tip: 0.10, knee: [0.45, 0.4, 1], bend: 0.82, lean: 1.5, wheels: 0.342, tall: 1.25, sound: 'racer', look: { color: '{ float y = diffuseColor.r-diffuseColor.b; float l = dot(diffuseColor.rgb, vec3(0.3,0.55,0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.026,0.070,0.052)*(0.3+2.2*l), smoothstep(0.12,0.3,y)*smoothstep(0.5,0.62,diffuseColor.g/(diffuseColor.r+1e-3))); }' } },
  car: { pose: 'drive', speeds: [10.5, 17, 27], push: 9.5, eye: [6.9, 2.3, 1.2], seat: V(0, -1.10, 0.42), hub: V(0, -1.421, 0.892), rim: 0.114, face: V(0, 1, 0), sole: V(0.085, -1.66, 0.475), tip: -0.8, knee: [0.30, 1, 0.3], bend: -0.47, lean: -0.30, wheels: 0.55, front: 'F', tall: 1.7, sound: 'electric',
    look: { glass: /glass/, color: 'if (opacity < 0.5) diffuseColor.rgb = vec3(0.012,0.016,0.020);', rough: 'if (opacity < 0.5) { float fz = 1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))); diffuseColor.a = 0.10+0.62*fz*fz*fz*fz; } else roughnessFactor = clamp(roughnessFactor*0.62, 0.16, 1.0);' } },
};
const REST = { vertexPars: 'varying vec3 vRest; uniform mat4 uPart;', transform: 'vRest = (uPart*vec4(position,1.0)).xyz;' };
export const GONE = 'uniform float uGone, uNew; uniform vec3 uRider; varying vec3 vRest; float gHem;';
export const EAT = `gHem = 0.0; if (uGone > 0.001){ vec3 w = vHaze*mat3(viewMatrix)+cameraPosition-uRider; float h = w.y+0.07*sin(w.x*21.0+w.y*9.0)*sin(w.z*17.0+w.y*13.0)+0.03*sin(w.x*57.0)*sin(w.y*49.0)*sin(w.z*61.0), k = mix(uGone, 1.0-uGone, uNew), e = k*2.5-0.2; if (mix(e-h, h-e, uNew) > 0.0) discard; gHem = smoothstep(0.085, 0.0, abs(h-e)); }`;
export const HEM = 'totalEmissiveRadiance += mix(vec3(9.0,4.2,0.9), vec3(1.6,5.0,8.0), smoothstep(0.35,0.9,mix(uGone,1.0-uGone,uNew)))*gHem*gHem;';

/** one vehicle, ready to be sat on */
export class Ride {
  constructor(name, model, parent) {
    const o = (this.o = RIDES[name]); this.name = name; this.g = new THREE.Group(); this.gone = { value: 0 }; this.fresh = { value: 0 }; this.g.visible = false; this.wheels = []; this.turn = 0; this.roll = 0; this.y = 0; this.t = 0; parent.add(this.g);
    if (model) {
      this.g.add(model); model.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(this.g.matrixWorld).invert();
      for (const part of [...model.children]) { const m = { value: new THREE.Matrix4().multiplyMatrices(inv, part.matrixWorld) }; part.traverse((q) => { if (q.isMesh && !Array.isArray(q.material)) q.material = Object.assign(q.material.clone(), { name: q.material.name }); }); const L = o.look ?? {};
        dress(part, { photo: true, key: 'ride' + name, ...REST, uniforms: { uGone: this.gone, uNew: this.fresh, uPart: m }, fragPars: GONE, color: (L.color ?? '') + EAT, glow: HEM, rough: L.rough, glass: L.glass, tint: L.tint, lit: 2 }); part.traverse((q) => { if (q.isMesh) { q.layers.enable(1); q.userData.close = true; if (o.look?.glass?.test(q.material.name)) { q.castShadow = false; q.renderOrder = 4; } } });
        if (part.name.startsWith('wheel')) this.wheels.push({ o: part, r: part.position.y, p: part.position.clone(), y: part.position.y, front: part.name[5] === 'F' }); if (part.name === 'steer') this.rimObj = part; }
    }
    if (o.pose === 'drive') { const n = (this.n = o.face.clone().normalize()); this.u = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(); if (this.rimObj) this.rq = this.rimObj.quaternion.clone(); }
    if (o.float) this.jets();
  }
  /** two blue flames and their light on the water */
  jets() {
    const m = (this.fire = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, k: { value: 1 }, uGone: this.gone }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xz; vec3 p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uTime, k, uGone; void main(){ float r = length(vU); float a = exp(-r*r*5.5)*(0.8+0.2*sin(uTime*41.0+r*9.0)); gl_FragColor = vec4((vec3(0.10,0.42,1.0)*a*1.6+vec3(0.8,0.95,1.0)*a*a*a*2.5)*k*(1.0-uGone), 1.0); }' }));
    for (const [x, y, z, sx, sz] of [[0, 0.10, 1.55, 0.34, 0.50], [0, 0.03, -0.05, 0.36, 0.62]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m); q.position.set(x, y, z); q.scale.set(sx, 1, sz); q.material.side = 2; q.renderOrder = 6; q.layers.enable(1); this.g.add(q); }
    this.glow = new THREE.PointLight(new THREE.Color(0.22, 0.55, 1.0), 5, 9, 1.9); this.glow.position.set(0, 0.0, 0.7); this.g.add(this.glow);
  }
  update(dt, r, curve) {
    const o = this.o; this.t += dt; this.turn = damp(this.turn, clamp(curve * 2.4 - r.steerA * 0.20, -0.5, 0.5), 7, dt); this.roll += r.v * dt; this.g.visible = this.gone.value < 0.999;
    for (const w of this.wheels) w.o.rotation.set((this.roll / w.r) % (Math.PI * 2), w.front ? this.turn * (o.pose === 'saddle' ? 0 : 1) : 0, 0, 'YXZ');
    if (o.pose === 'drive') { const a = r.leanA; _flat.setFromAxisAngle(_ahead, a); for (const w of this.wheels) { const y = w.o.position.y; if (y !== w.last) w.y = y; w.o.position.x = w.p.x * Math.cos(a) - w.y * Math.sin(a); w.last = w.o.position.y = w.p.x * Math.sin(a) + w.y * Math.cos(a); w.o.quaternion.premultiply(_flat); } }      // in a bend only the body leans over: the wheels stay on the ground, at the height (y) somebody else may have given them
    if (this.rimObj) this.rimObj.quaternion.setFromAxisAngle(this.n, this.turn * 1.3).multiply(this.rq);
    if (o.float) { this.y = o.float + Math.sin(this.t * 2.1) * 0.035 + Math.sin(this.t * 3.7) * 0.012 + clamp(r.v, 0, 20) * 0.006; this.g.position.y = this.y; this.g.rotation.x = -0.02 - clamp((r.acc ?? 0) * 0.012, -0.08, 0.08); this.fire.uniforms.k.value = 0.55 + r.v * 0.045; this.glow.intensity = (3 + r.v * 0.35) * (1 - this.gone.value); }
    else { const sh = o.pose === 'drive' ? clamp((r.acc ?? 0) * 0.008, -0.045, 0.045) : 0; this.g.rotation.x = damp(this.g.rotation.x, -sh, 6, dt); this.y = 0; }
    for (const q of this.g.children) q.traverse((m) => { if (m.isMesh && m.material !== this.fire) m.castShadow = this.gone.value < 0.5 && !m.material.transparent; });
  }
}

// ---------- where the wheels touch the ground no light gets in: a soft dark patch under each wheel and a faint one under the body
export class Contact {
  constructor(parent) {
    const u = (this.u = { uW: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uB: { value: new THREE.Vector4(0.2, 0.7, 0, 0) }, uK: { value: 0 } });
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, toneMapped: false,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec2 vP; uniform vec4 uW[4], uB; uniform float uK; void main(){ vec2 b = vec2(vP.x/uB.x, (vP.y-uB.z)/uB.y); b *= b; float a = 1.0-uB.w*exp(-b.x*b.x-b.y*b.y); for (int i=0;i<4;i++){ vec2 d = (vP-uW[i].xy)/(uW[i].z*vec2(0.62,0.95)); a *= 1.0-uW[i].w*exp(-dot(d,d)); } a = (1.0-a)*uK; if (a < 0.004) discard; gl_FragColor = vec4(0.0,0.0,0.0,a); }' }));
    this.m.position.y = 0.045; this.m.renderOrder = -5; this.m.frustumCulled = false; parent.add(this.m);
  }
  /** a: the vehicle, k: how much of it there is, up: how high it is above the ground */
  update(a, k, up, pitch) {
    const o = a.o, u = this.u; k *= (o.float ? 0 : 1) * Math.exp(-Math.max(0, up) * 3.5); u.uK.value = k; this.m.visible = k > 0.01; if (!this.m.visible) return; this.m.position.y = 0.045 - Math.max(0, up); this.m.rotation.x = pitch; if (this.of === a) return; this.of = a;
    const L = a.wheels.length ? a.wheels.map((w) => [-w.p.x, -w.p.z, w.r]) : [[0, 0.565, 0.355], [0, -0.57, 0.355]], drive = o.pose === 'drive', z = L.map((q) => q[1]), far = Math.max(...z), near = Math.min(...z);
    u.uW.value.forEach((v, i) => { const q = L[i]; if (q) v.set(q[0], q[1], drive ? q[2] : q[2] * 0.62, drive ? 0.84 : 0.66); else v.set(0, 0, 1, 0); }); u.uB.value.set(drive ? Math.max(...L.map((q) => Math.abs(q[0]))) * 1.02 : 0.20, (far - near) / 2 + (drive ? 0.45 : 0.15), (far + near) / 2, drive ? 0.64 : 0.30);
  }
}

const _flat = new THREE.Quaternion(), _ahead = new THREE.Vector3(0, 0, 1);

// ---------- how he sits: a set of goals for the body, which can be mixed
const BONES = ['pelvis', 'spine', 'chest', 'chest2', 'neck', 'head'];
export const pose = () => ({ at: new THREE.Vector3(), t: new Float32Array(18), foot: [0, 1].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), k: new THREE.Vector3() })), hand: [0, 1].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), k: new THREE.Vector3() })) });
export function mix(out, a, b, k) {
  out.at.lerpVectors(a.at, b.at, k); for (let i = 0; i < 18; i++) out.t[i] = lerp(a.t[i], b.t[i], k);
  for (const w of ['foot', 'hand']) for (const i of [0, 1]) { out[w][i].p.lerpVectors(a[w][i].p, b[w][i].p, k); out[w][i].q.slerpQuaternions(a[w][i].q, b[w][i].q, k); out[w][i].k.lerpVectors(a[w][i].k, b[w][i].k, k); } return out;
}
const set = (P, i, x, y, z) => { P.t[i * 3] = x; P.t[i * 3 + 1] = y; P.t[i * 3 + 2] = z; };
/** hands and feet that stay where the vehicle holds them */
export function sitOn(ride, B, P, r, t) {
  const o = ride.o, k0 = B.o.lean, br = Math.sin(t * 1.7) * 0.5 + 0.5, wob = Math.sin(t * 5.1) * 0.006 + Math.sin(t * 8.3) * 0.004, sp = Math.min(1, r.v / 12); ride.g.updateMatrix(); const M = ride.g.matrix, inv = _q.setFromRotationMatrix(M).clone();
  P.at.copy(o.seat); P.at.y += B.b.pelvis.p.y - B.o.crotch + (o.pose === 'drive' ? 0.055 : 0) + wob * sp * 1.4; P.at.z -= o.pose === 'drive' ? 0 : 0.03; P.at.applyMatrix4(M);
  const l = o.bend + (o.pose === 'saddle' ? 0.10 * r.tuck : -0.02 * r.tuck), g = Math.max(-1, Math.min(1, (r.acc ?? 0) / 8)) * -0.03, roll = -r.leanA * (o.pose === 'drive' ? 0.6 : 0.25);
  if (o.pose === 'saddle') { set(P, 0, l * 0.44 * k0, 0, 0); set(P, 1, l * 0.26 * k0 + g, 0, roll * 0.3); set(P, 2, l * 0.20 * k0 + br * 0.012, 0, roll * 0.4); set(P, 3, l * 0.10 * k0, 0, 0); } else { set(P, 0, l + g, 0, roll * 0.3); set(P, 1, 0.05 - l * 0.12, 0, roll * 0.4); set(P, 2, 0.06 - l * 0.15 + br * 0.012, 0, roll * 0.3); set(P, 3, 0.05 - l * 0.12, 0, 0); }
  let up = 0; for (let i = 0; i < 4; i++) up += P.t[i * 3]; up = -up * (o.pose === 'saddle' ? 0.90 : 0.85) + 0.03 + wob; set(P, 4, up * 0.46, r.look * 0.35, 0); set(P, 5, up * 0.50 + (r.lookUp ?? 0), r.look * 0.65, -r.leanA * 0.4);
  for (const i of [0, 1]) {
    const k = i ? -1 : 1, F = P.foot[i], H = P.hand[i], cx = o.seat.x; _q.setFromAxisAngle(X, o.tip + (o.pose === 'drive' && !i ? 0.05 * Math.sin(t * 0.7) : 0)); _b.set(cx + k * (o.sole.x), o.sole.y, o.sole.z); F.p.copy(B.foot[i]).applyQuaternion(_q).add(_b).applyMatrix4(M); F.q.copy(inv).multiply(_q); F.k.set(k * o.knee[0], o.knee[1], o.knee[2]);
    if (o.pose === 'saddle') { const w = (B.held[ride.name] ??= [0, 1].map((j) => B.hold(j, flip(o.grip, j ? -1 : 1), flip(o.bar, j ? -1 : 1), flip(o.reach, j ? -1 : 1))))[i]; H.p.copy(w.p).applyMatrix4(M); H.q.copy(inv).multiply(w.q); H.k.set(k * 0.8, -0.62, -0.25); }
    else { // ten to two on the wheel; the hands go round with it
      const a = (i ? 2.62 : 0.52) - ride.turn * 1.3, c = Math.cos(a), s = Math.sin(a); _a.copy(o.hub).addScaledVector(X, c * o.rim).addScaledVector(ride.u, s * o.rim); _c.set(0, 0, 0).addScaledVector(X, -s * k).addScaledVector(ride.u, c * k); const w = B.hold(i, _a, _c, _b.copy(ride.n).multiplyScalar(-1).addScaledVector(X, -k * 0.30).addScaledVector(ride.u, 0.15).clone()); H.p.copy(w.p).applyMatrix4(M); H.q.copy(inv).multiply(w.q); H.k.set(k * 0.75, -0.85, -0.15); }
  }
  return P;
}
export function apply(B, P) {
  const g = B.rig; g.reset(); g.place('pelvis', P.at); BONES.forEach((n, i) => g.turn(n, P.t[i * 3], P.t[i * 3 + 1], P.t[i * 3 + 2]));
  ['L', 'R'].forEach((s, i) => { g.turn('clav' + s, 0, (i ? 1 : -1) * 0.12, 0); const F = P.foot[i], H = P.hand[i]; g.reach('thigh' + s, 'shin' + s, 'foot' + s, F.p, F.k, F.q); g.reach('arm' + s, 'fore' + s, 'hand' + s, H.p, H.k, H.q); });
}
