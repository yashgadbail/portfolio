// The rider and the bicycle: pedals carry the feet, grips carry the hands, the body answers speed and turns. He owns more than one outfit.
import * as THREE from 'three';
import { dress, material, paint, U } from './look.js';
import { Rig } from './bones.js';
import { at, STEPS } from './land.js';
import { nearest } from './ways.js';
import { clamp, lerp, smooth } from './noise.js';
import { GONE as GONE_, EAT as EAT_, HEM as HEM_, Ride, Contact, frame, pose, mix, sitOn, apply } from './rides.js';

const V = (x, y, z) => new THREE.Vector3(x, z, -y);                    // from the Blender file's axes to ours
const BB = V(0, 0.0956, 0.285), HT0 = V(0, -0.317, 0.759), HT1 = V(0, -0.256, 0.918), CR = 0.165, CR0 = 0.480, PX = 0.1455, WHEEL = 0.355;
const GRIP = V(0.2504, -0.1890, 1.0246), BAR = V(-0.7493, -0.6612, 0.0381).normalize(), SADDLE = V(0, 0.375, 0.976);
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const flip = (v, k) => new THREE.Vector3(v.x * k, v.y, v.z);

// a front runs up the body when he crosses into another world: one outfit burns away and the next is already underneath
const WEAR = `if (true){ float red = smoothstep(0.02,0.07,diffuseColor.r-max(diffuseColor.g,diffuseColor.b))*smoothstep(0.08,0.055,diffuseColor.g/(diffuseColor.r+1e-3))*smoothstep(0.45,0.70,diffuseColor.b/(diffuseColor.g+1e-4)); vec3 w = vHaze*mat3(viewMatrix)+cameraPosition-uRider; float h = w.y+0.05*sin(w.x*21.0+w.y*9.0)*sin(w.z*17.0), e = uDress*2.7-0.2; vec3 k = h < e ? uClothB : uClothA; float l = max(diffuseColor.r, 0.02); if (k.r >= 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, k*(l/0.36), red); if (uDress > 0.001 && uDress < 0.999) gEdge = max(gEdge, smoothstep(0.075,0.0,abs(h-e))); }`;
const MORPH = { fragPars: 'uniform float uMorph, uDress; uniform vec3 uRider, uClothA, uClothB; float gEdge;', cut: (suit) => `{ vec3 w = vHaze*mat3(viewMatrix)+cameraPosition-uRider; float h = w.y+0.07*sin(w.x*21.0+w.y*9.0)*sin(w.z*17.0+w.y*13.0)+0.03*sin(w.x*57.0)*sin(w.y*49.0)*sin(w.z*61.0), e = uMorph*2.5-0.2; if (h ${suit ? '>' : '<'} e) discard; gEdge = smoothstep(0.085, 0.0, abs(h-e)); }`, glow: 'totalEmissiveRadiance += mix(vec3(9.0,4.2,0.9), vec3(1.6,5.0,8.0), smoothstep(0.35,0.9,uMorph))*gEdge*gEdge;' };

// light goes a little way into skin and comes out red at the edge of the shadow; and the low sun draws a thin line around him
const SKIN = `{ float sk = smoothstep(0.012, 0.05, diffuseColor.r-diffuseColor.g)*smoothstep(0.10, 0.22, diffuseColor.r)*smoothstep(0.16, 0.34, diffuseColor.g/(diffuseColor.r+1e-3))*smoothstep(0.80,0.62,diffuseColor.g/(diffuseColor.r+1e-3)); float nl = dot(geometryNormal, directLight.direction), wrap = saturate((nl+0.42)/1.42)-saturate(nl), thru = pow(saturate(dot(-geometryViewDir, directLight.direction)), 4.0)*saturate(0.5-nl);
  reflectedLight.directDiffuse += directLight.color*BRDF_Lambert(diffuseColor.rgb)*vec3(1.0,0.50,0.38)*(wrap*0.30+thru*0.24)*sk; }`;
/** in warm light his skin would turn red: a third of its colour goes towards an even tone. Hair and jacket are left alone */
const TAN = `{ float gr = diffuseColor.g/(diffuseColor.r+1e-3), sk = smoothstep(0.012, 0.05, diffuseColor.r-diffuseColor.g)*smoothstep(0.10, 0.22, diffuseColor.r)*smoothstep(0.16, 0.34, gr)*smoothstep(0.80, 0.62, gr)*smoothstep(0.10, 0.20, diffuseColor.b/(diffuseColor.r+1e-3)); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.30,0.59,0.11))*vec3(1.14,0.99,0.88), 0.36*sk); }`;
const RIM = `{ vec3 rv = normalize(vViewPosition), rl = normalize((viewMatrix*vec4(uRimDir,0.0)).xyz); float fr = pow(1.0-saturate(dot(normal, rv)), 3.2)*smoothstep(0.9, 0.25, length(fwidth(normal))); totalEmissiveRadiance += uRim*fr*(0.18+0.82*saturate(dot(normal, rl)*0.6+0.45))*(0.35+0.65*saturate(1.2-roughnessFactor*0.6)); }`;
/** somebody who can sit on this bicycle: any skeleton will do once its bones have our names */
class Body {
  constructor(parent, model, o) {
    this.o = o; this.node = new THREE.Group(); this.node.add(model); parent.add(this.node); this.rig = new Rig(this.node, o.names); const g = this.rig;
    model.traverse((x) => { if (!x.isMesh) return; x.frustumCulled = false; x.castShadow = x.receiveShadow = true; x.layers.enable(1); x.material = paint(x.material.clone(), { key: 'body' + o.suit, fragPars: MORPH.fragPars + ' uniform vec3 uRim, uRimDir;', color: MORPH.cut(o.suit) + (o.suit ? '' : WEAR + TAN) + (o.tone ?? ''), glow: MORPH.glow + RIM, light: o.suit ? '' : SKIN }); if (o.finish) o.finish(x.material); });
    this.hand = ['L', 'R'].map((s, i) => {
      const k = i ? -1 : 1, h = g.b['hand' + s].p; let { A, D, off } = o.grip?.[i] ?? {};
      if (!A) {                                                         // fingers with bones: read the hand, then close it
        const at = (n) => g.b[`${n}_01_${s}`].p; D = at('middle').clone().sub(h).normalize(); A = at('index').clone().sub(at('pinky')); A.addScaledVector(D, -A.dot(D)).normalize(); const N = new THREE.Vector3().crossVectors(A, D).multiplyScalar(k);
        off = D.clone().multiplyScalar(0.098).addScaledVector(N, -0.036); const ax = A.clone().multiplyScalar(-k); o.curl.forEach((c, j) => { for (const f of ['index', 'middle', 'ring', 'pinky']) g.spin(`${f}_0${j + 1}_${s}`, ax, c); });
        const C = h.clone().add(off), to = (d, a, n) => C.clone().addScaledVector(D, d).addScaledVector(A, a).addScaledVector(N, n), th = [1, 2, 3].map((j) => g.b[`thumb_0${j}_${s}`].p), tip = th[2].clone().multiplyScalar(2).sub(th[1]);
        g.aim(`thumb_01_${s}`, th[1], to(-0.034, 0.052, 0.002)); g.aim(`thumb_02_${s}`, th[2], to(-0.022, 0.058, -0.028)); g.aim(`thumb_03_${s}`, tip, to(0.018, 0.046, -0.033));   // the thumb meets them from underneath
      }
      return { A, D, off };
    });
    g.bake(); const b = g.b; this.pelvis = new THREE.Vector3(0, SADDLE.y + b.pelvis.p.y - o.crotch, SADDLE.z - 0.055);
    this.foot = ['L', 'R'].map((s) => b['foot' + s].p.clone().sub(new THREE.Vector3(lerp(b['foot' + s].p.x, b['toe' + s].p.x, 0.6), 0, b['toe' + s].p.z)));
    this.wrist = this.hand.map((h, i) => { const k = i ? -1 : 1; return this.hold(i, flip(GRIP, k), flip(BAR, k), flip(o.reach, k)); }); this.b = b; this.held = {}; this.P = [pose(), pose(), pose()];
  }
  /** how this hand must turn so that it closes around a bar, and where the wrist ends up */
  hold(i, at, bar, reach) { const h = this.hand[i], q = frame(bar, reach).multiply((h.inv ??= frame(h.A, h.D).invert())); return { q, p: at.clone().sub(h.off.clone().applyQuaternion(q)) }; }
}
const HIKER = {
  suit: 0, crotch: 0.885, reach: new THREE.Vector3(0.59, -0.42, 0.69), lean: 1,
  grip: [{ off: new THREE.Vector3(0.0054, -0.1115, 0.0303), A: new THREE.Vector3(-0.020, 0.071, 0.997), D: new THREE.Vector3(0.26, -0.93, 0.27) }, { off: new THREE.Vector3(-0.0178, -0.1082, 0.0286), A: new THREE.Vector3(0.014, 0.057, 0.998), D: new THREE.Vector3(-0.23, -0.94, 0.25) }],
};
const SUIT = {
  suit: 1, crotch: 0.945, reach: new THREE.Vector3(0.59, -0.42, 0.69), lean: 0.92, curl: [1.05, 1.15, 0.7],
};

export class Rider {
  constructor(scene, M) {
    this.root = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean); scene.add(this.root);
    const r = M.roadster; this.rides = {}; const twin = r.clone(true); this.spare = () => { const o = twin.clone(true); o.traverse((x) => { if (x.isMesh) x.material = r.getObjectByName(x.name)?.material ?? this.cycle.getObjectByName(x.name)?.material ?? x.material; }); return o; }; const R0 = (this.rides.cycle = new Ride('cycle', null, this.lean)); dress(r, { photo: true, key: 'ridecycle', vertexPars: 'varying vec3 vRest;', transform: 'vRest = position*1.0;', uniforms: { uGone: R0.gone, uNew: R0.fresh }, fragPars: GONE_, color: EAT_, glow: HEM_ }); r.traverse((x) => { if (x.isMesh) x.layers.enable(1); }); const get = (n) => r.getObjectByName(n);
    this.bike = new THREE.Group(); this.lean.add(this.bike); this.cycle = new THREE.Group(); this.bike.add(this.cycle); this.bike.rotation.y = Math.PI;     // the models look along +z, we ride along -z
    this.fork = new THREE.Group(); const axis = new THREE.Vector3().subVectors(HT1, HT0).normalize(); this.fork.position.copy(HT0); this.fork.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis); this.cycle.add(this.fork); this.steer = new THREE.Group(); this.fork.add(this.steer);
    const pedals = r.children.filter((c) => c.name.startsWith('pedal')), bar = get('steer'), front = get('wheelF'); this.cycle.add(get('frame'), get('wheelR'), get('crank'), ...pedals, bar, front); this.root.updateMatrixWorld(true);
    this.steer.attach(bar); this.steer.attach(front);
    this.wr = this.bike.getObjectByName('wheelR'); this.wf = this.bike.getObjectByName('wheelF'); this.crank = this.bike.getObjectByName('crank'); this.pedals = pedals.sort((a, b) => b.position.x - a.position.x); this.crank.position.copy(BB);
    this.crank0 = this.crank.quaternion.clone();
    R0.g = this.cycle; R0.update = () => { this.cycle.visible = R0.gone.value < 0.999; }; this.ride = R0; this.next = null; this.k = 0; this.acc = 0; this.hiker = new Body(this.bike, M.hiker, HIKER); this.suit = new Body(this.bike, M.astronaut, SUIT); this.bodies = [this.hiker, this.suit]; this.morph = 0;
    this.contact = new Contact(this.root); this.actor = null;      // somebody else who places him for a while: on the bench of the cinema
    for (const B of this.bodies) for (const w of B.wrist) w.at = this.steer.worldToLocal(this.bike.localToWorld(w.p.clone()));
    this.s = 0; this.side = 0.55; this.v = 0; this.turn = 0; this.phase = 0; this.leanA = 0; this.steerA = 0; this.stand = 0; this.p = new THREE.Vector3(); this.t = 0; this.look = 0; this.bump = 0; this.tuck = 0; this.coast = 0; this.wet = 0; this.y0 = 0; this.wide = 2.9; this.hop = 0; this.up = 0; this.gy = 0; this.curve = 0; this.grade = 0; this.off = 0; this.fly = 0; this.vy = 0; this.flown = 0; this.thud = 0; this.landed = null;
    // where he is headed: along the line forwards (1) or back (-1), or anywhere he likes (free)
    this.dir = 1; this.free = false; this.heading = 0; this.fix = 0; this.push = 0; this.idle = 9; this.still = 0; this.rest = false; this.uturn = null; this.boot = 0; this.way = { name: 'valley', at, roam: 5, soft: 1, ground: (x, z, s, side) => at(s, side, _n).y, base: (s) => at(s, 0, _n).y };
  }
  /** a new vehicle, once its model has arrived */
  bring(name, model) { return (this.rides[name] ??= new Ride(name, model, this.bike)); }
  /** starts turning what he rides into something else; k then goes from 0 to 1 */
  change(name) { const n = this.rides[name]; if (!n || n === this.ride) { this.next = null; return; } this.next = n; n.gone.value = 1; n.fresh.value = 1; this.ride.fresh.value = 0; n.g.visible = true; }
  shift(k) { if (!this.next) { this.k = 0; return; } this.k = smooth(0.12, 0.88, k); this.ride.gone.value = k; this.next.gone.value = 1 - k; this.hop = Math.sin(Math.PI * this.k) * 0.12; if (k >= 1) this.mount(this.next.name); }
  /** sits on it at once */
  mount(name) { const n = this.rides[name]; if (!n) return; for (const q in this.rides) { this.rides[q].gone.value = 1; this.rides[q].g.visible = false; } n.gone.value = 0; n.g.visible = true; this.ride = n; this.next = null; this.k = 0; this.hop = 0; }
  /** a number of the vehicle, half way between two while one becomes the other */
  of(f) { const a = f(this.ride.o); return this.next ? lerp(a, f(this.next.o), this.k) : a; }
  /** starts a tight turn on the spot he is, towards the side with more room */
  turnRound() { if (this.uturn || this.stop) return; const k = this.dir * this.side > 0 ? 1 : -1; this.uturn = { k, to: this.heading + Math.PI * k, t: 0 }; this.leave(); this.rest = false; }
  /** from the line into the open */
  /** off a ramp, upwards with so many metres a second; he comes down by himself. landed(seconds in the air) is called when he is back on the ground */
  launch(vy, landed) { if (this.act || this.fly > 0 || vy < 0.5) return false; this.vy = vy; this.fly = 1e-3; this.flown = 0; this.landed = landed ?? null; return true; }
  leave() { if (this.free) return; this.free = true; this.idle = 0; this.fix = 0; }
  /** back onto the line, in whichever direction he is looking */
  join(dir) { this.free = false; this.dir = dir; this.push = 0; this.steerA = 0; this.p.copy(this.way.at(this.s, this.side, _n)); this.fix = turnOf(this.heading - _n.heading - (dir < 0 ? Math.PI : 0)); }
  /** put down somewhere else at once */
  place(s, side = 0.55, dir = 1) { this.s = s; this.side = side; this.dir = dir; this.free = false; this.uturn = null; this.fix = 0; this.push = 0; this.still = 0; this.rest = false; this.settle(); }
  /** position, height and direction for the metre he is at */
  settle() { const W = this.way; W.at(this.s, this.side, this.p); this.heading = this.p.heading + (this.dir < 0 ? Math.PI : 0); this.y0 = W.base(this.s); this.gy = W.ground(this.p.x, this.p.z, this.s, this.side); this.up = this.gy - this.y0; this.root.position.set(this.p.x, this.gy, this.p.z); this.root.rotation.set(0, this.heading, 0); }
  /** pedal, brake -1..1 keys; steer -1 (left) .. 1 (right); sprint for standing on the pedals */
  update(dt, input, t) {
    this.t = t; const W = this.way, turning = this.uturn; let pedal = input.pedal, brake = input.brake, steer = input.steer, sprint = input.sprint;
    // S stops him; he then waits until he is asked to go on, and turns round if S stays down
    if (brake && this.v < 0.12) { this.rest = true; this.still += dt; if (this.still > 0.7 && !turning) this.turnRound(); } else if (!brake) this.still = 0;
    if (this.rest) { if (!brake && (pedal > 0.9 || sprint || steer)) this.rest = false; else if (!turning) pedal = 0; }
    if (turning) { pedal = 0.5; sprint = 0; brake = this.v > 3.4 ? 0.6 : 0; }
    const slope = this.grade, off = this.off, push = pedal * (sprint ? 5.2 : 3.0) / (1 + this.v * 0.10), drag = 0.055 * this.v + 0.0135 * this.v * this.v + off * W.soft * 0.17 * this.v;
    const v0 = this.v, rough0 = 1 - 0.28 * off * (W.road === false ? 0 : 1), legs = Math.max(pedal && slope > 0 ? Math.min(1.3, this.v) : 0, this.v + (push - drag - slope * (W.name === 'valley' ? 7.0 : 0) - brake * 7.5) * dt), go = (o) => { if (!o.speeds) return legs; const w = brake ? 0 : sprint ? o.speeds[2] : pedal > 0.9 ? o.speeds[1] : pedal > 0 ? (turning ? 3.2 : o.speeds[0]) : 0; return Math.max(0, this.v + clamp((w * (this.limit ?? 1) * rough0 - this.v) * 1.1, brake ? -11 : -4.5, o.push ?? 4.6) * dt); };
    this.v = this.of(go); if (this.limit < 1) this.v = Math.min(this.v, damp(v0, this.limit * 8, 1.6, dt)); if (!pedal && this.v < 0.08) this.v = 0; const act = this.act; if (act) { this.v = act.v; this.rest = false; } if (this.stop) this.v = damp(this.v, 0, this.stop, dt); this.acc = damp(this.acc, (this.v - v0) / dt, 5, dt);
    this.steerA = damp(this.steerA, turning ? 0 : steer, 5, dt); this.idle = steer ? 0 : this.idle + dt; const h0 = this.heading; let lateral = 0, near = 1;
    if (!this.free) {
      // ---- on the line: it carries him along, he chooses the side
      const D = this.dir, side1 = this.side; lateral = this.steerA * Math.min(this.ride.o.speeds ? 4.2 : 2.6, this.v * 0.42); this.side = clamp(this.side + D * lateral * dt, -this.wide, this.wide); this.s += D * this.v * dt; if (act) { lateral = clamp((act.side - side1) / Math.max(dt, 1e-3), -12, 12); this.side = act.side; this.s = act.s; } W.at(this.s, this.side, this.p); this.fix *= Math.exp(-3.2 * dt); this.heading = this.p.heading + (D < 0 ? Math.PI : 0) - Math.atan2(lateral, Math.max(1.5, this.v)) + this.fix;
      const out = steer * D * this.side > 0 && Math.abs(this.side) > this.wide - 0.12; this.push = out ? this.push + dt : 0; if (this.push > 0.22 && W.roam > this.wide + 1.5 && !W.fence?.(this.s, Math.sign(this.side), STEPS)) this.leave();
    } else {
      // ---- in the open: he goes where he looks
      const rate = lerp(1.55, 0.72, smooth(2.5, 15, this.v)) * smooth(0, 1.0, this.v); let w = -this.steerA * rate; const D = Math.cos(this.heading - this.p.heading) >= 0 ? 1 : -1, along = this.p.heading + (D < 0 ? Math.PI : 0), far = Math.abs(this.side), k = Math.sign(this.side) || 1;
      if (turning) { turning.t += dt; const e = turnOf(turning.to - this.heading); w = turning.k * this.v / lerp(1.9, 2.7, this.ride.o.speeds ? 1 : 0); if (Math.abs(e) < 0.30 || turning.t > 6) this.uturn = null; }
      else {
        const fx = -Math.sin(this.heading), fz = -Math.cos(this.heading), outward = (fx * Math.cos(this.p.heading) - fz * Math.sin(this.p.heading)) * k;       // 1: straight away from the line
        // the edge of this world turns him back, gently at first
        const edge = smooth(W.roam - Math.min(16, W.roam * 0.4), W.roam, far); if (edge > 0 && outward > -0.35) { const home = this.p.heading + k * Math.PI / 2, e = turnOf(home - this.heading); w += clamp(e, -1, 1) * edge * 2.2 * smooth(0, 1.5, this.v); if (far > W.roam) near = 0.5; }
        // trees, walls, water: he looks where he is going
        const L = 1.6 + this.v * 0.62, ax = this.root.position.x + fx * L, az = this.root.position.z + fz * L; W.solids?.near(ax, az, 0.9, (o, d, nx, nz) => { const sideways = fx * nz - fz * nx; w += (sideways > 0 ? -1 : 1) * 1.5 * (1 - Math.max(d, 0) / 0.9) * smooth(0.4, 2, this.v); });
        if (W.wet) { const a = W.wet(this.root.position.x + fx * (L + 2), this.root.position.z + fz * (L + 2)); if (a < 0.45) { const l = W.wet(ax + fz * 4, az - fx * 4), q = W.wet(ax - fz * 4, az + fx * 4); w += (l > q ? 1 : -1) * 2.4 * smooth(0.45, 0.05, a); near = Math.min(near, 0.45); } }
        // close to the road and going its way: it takes him along again
        if (this.idle > 0.35 && far < 7.5 && Math.abs(turnOf(along - this.heading)) < 0.95) w += clamp(turnOf(along + clamp(D * this.side * 0.16, -0.55, 0.55) - this.heading) * 2.0, -0.9, 0.9);
      }
      if (near < 1 && this.v > 9 * near) this.v = damp(this.v, 9 * near, 2, dt);
      this.heading += w * dt; const fx = -Math.sin(this.heading), fz = -Math.cos(this.heading); this.p.x = this.root.position.x + fx * this.v * dt; this.p.z = this.root.position.z + fz * this.v * dt;
      W.solids?.near(this.p.x, this.p.z, 0.42, (o, d, nx, nz) => { this.p.x += nx * (0.42 - d); this.p.z += nz * (0.42 - d); const hit = -(fx * nx + fz * nz); if (hit > 0.3) this.v = damp(this.v, 1.6, 9 * hit, dt); });
      const px = this.p.x, pz = this.p.z, side0 = this.side; nearest(W, px, pz, this.s, _w); let side = _w.side; const f = W.fence?.(_w.s, Math.sign(side) || 1, STEPS); this.s = _w.s; W.at(this.s, 0, this.p);
      if (f && Math.abs(side) > f - 0.55 && Math.abs(side) < f + 0.55 && !turning) { const to = (Math.abs(side0) < f ? f - 0.55 : f + 0.55) * Math.sign(side); W.at(this.s, to, this.p); side = to; const e = turnOf(this.p.heading + (D < 0 ? Math.PI : 0) - this.heading); this.heading += e * Math.min(1, 6 * dt); } else { this.p.x = px; this.p.z = pz; }
      this.side = side; const e = Math.abs(turnOf(along - this.heading)); if (!this.uturn && this.idle > 0.15 && Math.abs(side) < Math.min(1.75, this.wide) && e < 0.5) this.join(D);
    }
    this.off = damp(this.off, smooth(1.75, 3.0, Math.abs(this.side)) * (W.road === false ? 0 : 1), 6, dt);
    const x = this.p.x, z = this.p.z, y = W.ground(x, z, this.s, this.side); this.y0 = W.base(this.s); this.gy = y; this.up = y - this.y0;
    const hx = -Math.sin(this.heading), hz = -Math.cos(this.heading), D = this.free ? 1 : this.dir, ds = 0.9 * (this.free ? Math.cos(this.heading - this.p.heading) : D), g1 = W.ground(x + hx * 0.9, z + hz * 0.9, this.s + ds, this.side), g0 = W.ground(x - hx * 0.9, z - hz * 0.9, this.s - ds, this.side);
    // only the valley climbs with the line of the road. The other worlds lie level on it and are lifted along with him, so that slope is not one he can see
    const lift = W.name === 'valley' ? 0 : W.base(this.s + ds) - W.base(this.s - ds); this.grade = damp(this.grade, clamp((g1 - g0 - lift) / 1.8, -0.7, 0.7), 14, dt);
    let curve; if (this.free) curve = turnOf(this.heading - h0) / Math.max(dt, 1e-4) / Math.max(this.v, 1.6); else { W.at(this.s + 2.2 * D, this.side, _n); curve = turnOf(_n.heading - this.p.heading) / 2.2; } curve = this.curve = damp(this.curve, clamp(curve, -0.6, 0.6), this.free ? 7 : 30, dt);
    const loose = this.off * (0.4 + 0.6 * W.soft), rough = lerp(1, 0.35, this.wet); this.bump = damp(this.bump, (Math.sin(this.s * 9.1) * 0.35 + Math.sin(this.s * 23.7) * 0.25) * 0.006 * Math.min(1, this.v / 5) * (1 + loose * 2.2) * rough, 40, dt);
    if (this.fly > 0) { if (act) this.fly = this.vy = 0; else { this.vy -= 8.2 * dt; this.fly += this.vy * dt; this.flown += dt; if (this.fly <= 0) { this.fly = 0; this.thud = Math.min(1, -this.vy / 7); this.vy = 0; const f = this.landed; this.landed = null; f?.(this.flown); } } } this.thud *= Math.exp(-5 * dt);
    const air = (act?.up ?? 0) + this.fly; this.root.position.set(x, y + this.bump * smooth(0.05, 0, air) + this.hop * 0.25 + air, z); this.root.rotation.set(0, this.heading, 0);
    const want = clamp((curve * this.v * this.v) / 9.81 + this.steerA * -0.10 * Math.min(1, this.v / 3), -0.42, 0.42); const most = this.of((o) => (o.pose === 'drive' ? 0.085 : 0.7)); this.leanA = damp(this.leanA, clamp(want * this.of((o) => o.lean ?? 1), -most, most), 4.5, dt);
    this.pitch = damp(this.pitch ?? 0, Math.atan(this.grade), 6, dt); this.stand = damp(this.stand, sprint && pedal ? 1 : 0, 4, dt); this.tuck = damp(this.tuck, smooth(6, 13, this.v), 2, dt); this.coast = damp(this.coast, pedal ? 0 : 1, 6, dt);
    this.ride.update(dt, this, curve); this.next?.update(dt, this, curve); const roll = this.v * dt / WHEEL; this.wr.rotation.x += roll; this.wf.rotation.x += roll;
    if (pedal) this.phase += Math.max(this.v, 0.8) * dt / WHEEL / 2.55; const rock = Math.sin(this.phase) * 0.10 * this.stand; this.tip = damp(this.tip ?? 0, this.fly > 0 ? Math.max(-0.22, Math.min(0.26, this.vy * 0.045)) : 0, 7, dt); this.lean.rotation.set(this.pitch + this.tip + (act?.pitch ?? 0), act?.yaw ?? 0, this.leanA + rock * (this.ride.o.pose ? 0 : 1) + (act?.roll ?? 0), 'YXZ');
    { const on = this.next && this.k > 0.5 ? this.next : this.ride; this.contact.update(on, this.next ? Math.abs(this.k * 2 - 1) : 1, air, this.pitch); }
    this.steer.rotation.y = clamp(curve * 1.1 * 0.9 - this.steerA * 0.10 - rock * 0.8 + (this.v < 2 && !this.actor ? Math.sin(t * 2.1) * 0.05 * smooth(2, 0.3, this.v) : 0), -0.6, 0.6);
    this.lean0 = this.lean.rotation.z; this.pose(dt, t, curve); if (this.actor) { this.boot = 1; this.actor.pose(dt, t); return; } this.boot = clamp(this.boot + (this.rest && this.v < 0.05 && !this.next && this.ride.name === 'cycle' ? dt / 0.5 : -dt / 0.35)); if (this.boot > 0) stand(this, smooth(0, 1, this.boot), t);
  }
  /** he changes his place between two pictures: the next one already shows him there */
  anew(t) { this.lean.rotation.z = this.lean0 ?? 0; this.pose(0, t, 0); if (this.actor) this.actor.pose(0, t); else if (this.boot > 0) stand(this, smooth(0, 1, this.boot), t); }
  pose(dt, t, curve) {
    const ph = this.phase; U.uMorph.value = this.morph; this.crank.quaternion.setFromAxisAngle(_x, ph - CR0).multiply(this.crank0);
    const ahead = clamp(curve * 7, -0.55, 0.55); this.look = lerp(this.look, ahead + (this.lookAt ?? 0), 1 - Math.exp(-3 * dt));
    this.pedals.forEach((p, i) => { const a = ph + (i ? Math.PI : 0); p.position.set((i ? -1 : 1) * PX, BB.y + Math.sin(a) * CR, BB.z - Math.cos(a) * CR); });
    for (const B of this.bodies) { B.node.visible = B.o.suit ? this.morph > 0 : this.morph < 1; if (B.node.visible) this.sit(B, t); }
  }
  sit(B, t) {
    const A = this.poseOf(this.ride, B, B.P[0], t), P = this.next && this.k > 0 ? mix(B.P[2], A, this.poseOf(this.next, B, B.P[1], t), this.k) : A; if (this.hop) { P.at.y += this.hop; for (const i of [0, 1]) { P.foot[i].p.y += this.hop * 0.8; P.hand[i].p.y += this.hop * 0.7; } } B.last = P; if (this.act) this.stretch(B, P); else apply(B, P);
  }
  /** how far hands and feet are from where they should be, in centimetres: [hand, foot] */
  loose(B = this.bodies.find((q) => q.node.visible)) { const P = B.last, g = B.rig, v = _s, d = (n, q) => g.now(n, v).distanceTo(q.p) * 100; return [Math.max(d('handL', P.hand[0]), d('handR', P.hand[1])), Math.max(d('footL', P.foot[0]), d('footR', P.foot[1]))]; }
  /** the pose of a scene, as far as his arms and legs reach: nobody lets go of the bar */
  stretch(B, P) {
    const T = (B.t0 ??= P.t.slice()), at = (B.at0 ??= P.at.clone()); T.set(P.t); at.copy(P.at); let hip = 1, k = 1;
    const off = (i) => { P.t.set(T); P.at.copy(at); perform(P, this.act, this.ride.o.pose, k, hip); apply(B, P); return this.loose(B)[i]; };
    // first the hips, for the feet; then the back, for the hands
    const find = (i, set) => { set(1); if (off(i) < 0.8) return; set(0); const most = Math.max(0.8, off(i) + 0.3); let a = 0, b = 1; for (let n = 0; n < 9; n++) { const m = (a + b) / 2; set(m); if (off(i) < most) a = m; else b = m; } set(a); off(i); };
    find(1, (m) => { hip = m; }); find(0, (m) => { k = m; });
  }
  poseOf(ride, B, P, t) { return ride.o.pose ? sitOn(ride, B, P, this, t) : this.pedal(B, P, t); }
  /** on the bicycle: feet go round with the pedals, hands turn with the bar */
  pedal(B, P, t) {
    const ph = this.phase, st = this.stand, br = Math.sin(t * 1.7) * 0.5 + 0.5, go = 1 - this.coast, k0 = B.o.lean, S = (i, x, y, z) => { P.t[i * 3] = x; P.t[i * 3 + 1] = y; P.t[i * 3 + 2] = z; };
    P.at.copy(B.pelvis); P.at.y += 0.13 * st + Math.abs(Math.sin(ph)) * 0.004 * go; P.at.z += 0.15 * st; P.at.x += Math.sin(ph) * 0.010 * go + rockX(this) * st;
    const bend = 0.22 * this.tuck + 0.16 * st + Math.sin(ph * 2) * 0.010, up = -(0.44 * k0 + bend * 0.85);
    S(0, 0.20 * k0 + 0.05 * this.tuck, Math.sin(ph) * 0.03 * go, Math.sin(ph) * 0.040 * go); S(1, 0.13 * k0 + bend * 0.45, 0, -Math.sin(ph) * 0.028 * go); S(2, 0.11 * k0 + bend * 0.40 + br * 0.014, -Math.sin(ph) * 0.02 * go, -this.leanA * 0.22); S(3, 0.07 * k0 + bend * 0.15, 0, 0); S(4, up * 0.42, this.look * 0.35, 0); S(5, up * 0.45 + (this.lookUp ?? 0), this.look * 0.65, -this.leanA * 0.5);
    for (const i of [0, 1]) {
      const a = ph + (i ? Math.PI : 0), k = i ? -1 : 1, tip = 0.22 * Math.sin(a) + 0.12, F = P.foot[i], H = P.hand[i], w = B.wrist[i]; F.q.setFromAxisAngle(_x, tip); F.p.copy(B.foot[i]).applyQuaternion(F.q).add(_b.set(k * PX, BB.y + Math.sin(a) * CR + 0.011, BB.z - Math.cos(a) * CR)); F.k.set(k * 0.10, 0.25, 1);
      H.p.copy(w.at); this.steer.updateWorldMatrix(true, false); this.steer.localToWorld(H.p); this.bike.worldToLocal(H.p); H.q.setFromAxisAngle(_y, this.steer.rotation.y * 0.9).multiply(w.q); H.k.set(k * 0.72, -0.75, -0.30);
    }
    return P;
  }
}
/** what a scene asks of his body, on top of how he sits. Hands and feet stay where the vehicle holds them.
 * duck 0..1: flat over the bars; back -1..1: looks over his left (1) or right (-1) shoulder; stand 0..1: out of the saddle; crouch 0..1: low and ready, legs take the blow; lean -1..1: back or forwards; brace 0..1: shoulders up, head in; tilt -1..1: body leans to the right */
function perform(P, a, sits, k, hip) {
  const T = P.t, add = (i, x, y, z) => { T[i * 3] += x; T[i * 3 + 1] += y; T[i * 3 + 2] += z; }, room = (sits === 'drive' ? 0.45 : 1) * k, d = a.duck, b = a.back, c = a.crouch, e = a.brace, l = a.lean, y = b * k, seat = sits === 'drive' ? 0.2 : 1, rest = b * (1 - k);
  P.at.y += (0.13 * a.stand + 0.05 * c - 0.02 * d) * seat * hip; P.at.z += (0.14 * a.stand - 0.10 * c - 0.09 * d + 0.03 * l) * seat * hip; P.at.x += 0.07 * a.tilt * room * hip;
  add(0, (0.40 * d + 0.20 * c + 0.10 * a.stand + 0.16 * l) * room, 0.16 * y, -0.10 * a.tilt * room); add(1, (0.26 * d + 0.10 * c + 0.05 * e + 0.12 * l) * room, 0.20 * y, -0.10 * a.tilt * room); add(2, (0.16 * d + 0.06 * c + 0.06 * e + 0.09 * l) * room, 0.26 * y, -0.08 * a.tilt * room); add(3, (0.10 * d + 0.05 * e) * room, 0.24 * y, 0);
  add(4, (-0.10 * d - 0.17 * c - 0.10 * a.stand - 0.18 * l) * room + 0.10 * e, 0.38 * b + 0.18 * rest, 0.10 * a.tilt * room); add(5, (-0.14 * d - 0.16 * c - 0.08 * a.stand - 0.16 * l) * room + 0.06 * e - 0.05 * Math.abs(b), 0.42 * b + 0.16 * rest, 0.10 * a.tilt * room);
}
/** how he waits: the bicycle leans a little against the leg that stands on the ground (metres, radians) */
const STAND = { lean: 0.15, x: 0.055, y: -0.085, z: 0.20, hip: -0.03, back: 0.10, fx: 0.27, fz: 0.17 };
export function stand(r, k, t) {
  const B = r.hiker, P = B.P[0]; if (r.next || !B.node.visible) return; const ph = r.phase, want = Math.ceil((ph - 0.25) / (Math.PI * 2)) * Math.PI * 2 + 0.25; if (k < 0.98) r.phase += (want - ph) * Math.min(1, k * 0.12);
  const o = STAND, lean = o.lean * k; r.lean.rotation.z += lean; P.at.x += o.x * k; P.at.y += o.y * k; P.at.z += o.z * k; P.t[2] += o.hip * k; P.t[3] += -o.back * k; P.t[8] += -o.hip * 0.7 * k; P.t[6] += Math.sin(t * 1.25) * 0.008 * k;
  const F = P.foot[0], q1 = new THREE.Quaternion().setFromAxisAngle(_x, 0.03 * k), g1 = new THREE.Vector3(o.fx, o.fx * Math.tan(lean) + 0.004, o.fz), goal = B.foot[0].clone().applyQuaternion(q1).add(g1), arc = Math.sin(Math.PI * k) * 0.05; F.p.lerp(goal, k); F.p.y += arc; F.p.x += arc; F.q.slerp(q1, k); F.k.lerp(new THREE.Vector3(0.35, 0.15, 1), k); apply(B, P);
}
const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a)), _w = { s: 0, side: 0 };
const rockX = (r) => Math.sin(r.phase) * -0.03;
const _s = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0), _y = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

