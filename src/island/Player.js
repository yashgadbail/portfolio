import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mesh, toon, C, G } from './materials.js';

/** Kenney "Mini Characters" (CC0) — rigged chibi with 32 clips */
export const CHARACTER_URL = './models/kenney/character-male-a.glb';
export const MODEL_HEIGHT = 2.0; // world units
let _loader;
export function loadCharacter(url) {
  _loader = _loader || new GLTFLoader();
  return new Promise((res, rej) => _loader.load(url, res, undefined, rej));
}

const WALK = 4.0, RUN = 7.4, JUMP_V = 7.5, GRAV = 22;
const lerp = THREE.MathUtils.lerp;

export class Player {
  constructor(scene, physics, spawn) {
    this.physics = physics;
    this.pos = new THREE.Vector3(spawn.x, 0, spawn.z);
    this.vel = new THREE.Vector2();
    this.vy = 0;
    this.y = 0;
    this.heading = 0;
    this.r = 0.45;
    this.moving = false;
    this.running = false;
    this.grounded = true;
    this.walkPhase = 0;
    this.mode = 'free'; // free | sit | sleep
    this.waveT = 0;     // >0 while waving
    this.onStep = null;
    this.onLand = null;
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ'; // heading first, then lie-down tilt
    scene.add(this.group);
    this.j = {}; // joints
    this._build();
    this.rig = null;      // { root, mixer, actions }
    this.anim = '';
    this.liftY = 0;
    loadCharacter(CHARACTER_URL).then((g) => this._useRig(g)).catch((e) => console.warn('character model failed, using procedural fallback', e));
  }

  /** swap the procedural body for the rigged model */
  _useRig(gltf) {
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const h = Math.max(0.01, box.max.y - box.min.y);
    root.scale.setScalar(MODEL_HEIGHT / h);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) { o.material.roughness = 0.85; o.material.metalness = 0; } } });
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    // one-shots
    for (const n of ['jump', 'die', 'emote-yes', 'emote-no', 'pick-up', 'interact-right']) if (actions[n]) { actions[n].setLoop(THREE.LoopOnce, 1); actions[n].clampWhenFinished = true; }
    this.rig = { root, mixer, actions, scale: MODEL_HEIGHT / h };
    this.body.visible = false;
    this.group.add(root);
    this.anim = '';
    this._play('idle', { fade: 0 });
  }

  _play(name, { fade = 0.18, timeScale = 1, restart = false } = {}) {
    const R = this.rig; if (!R) return;
    const next = R.actions[name]; if (!next) return;
    if (this.anim === name && !restart) { next.timeScale = timeScale; return; }
    const prev = R.actions[this.anim];
    next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== next) prev.fadeOut(fade);
    this.anim = name;
  }

  _build() {
    const g = this.group;
    const body = new THREE.Group();
    this.body = body;
    g.add(body);
    const J = this.j;

    // torso (hoodie)
    const torso = mesh(new RoundedBoxGeometry(0.82, 0.74, 0.52, 5, 0.2), C.shirt);
    torso.position.y = 0.95;
    body.add(torso);
    const hood = mesh(G.sphere(0.26, 10), '#e9e4da', { outline: false });
    hood.scale.set(1.2, 0.6, 0.8);
    hood.position.set(0, 1.3, -0.22);
    body.add(hood);
    const pocket = mesh(new RoundedBoxGeometry(0.5, 0.22, 0.08, 3, 0.04), '#e9e4da', { outline: false, castShadow: false });
    pocket.position.set(0, 0.72, 0.27);
    body.add(pocket);
    const zip = mesh(G.box(0.03, 0.5, 0.03), '#d0cbc0', { outline: false, castShadow: false });
    zip.position.set(0, 1.05, 0.28);
    body.add(zip);
    // neck
    const neck = mesh(G.cyl(0.14, 0.16, 0.14, 10), C.skin, { outline: false });
    neck.position.y = 1.38;
    body.add(neck);

    // head
    const head = new THREE.Group();
    head.position.y = 1.46;
    body.add(head);
    this.head = head;
    J.head = head;
    const skull = mesh(new RoundedBoxGeometry(1.0, 0.96, 0.96, 6, 0.42), C.skin);
    skull.position.y = 0.46;
    head.add(skull);
    // hair: cap + tufts
    const hairCap = mesh(new RoundedBoxGeometry(1.06, 0.55, 1.02, 6, 0.4), C.hair);
    hairCap.position.set(0, 0.72, -0.04);
    head.add(hairCap);
    for (const [x, y, z, s] of [[-0.25, 1.02, 0.2, 0.2], [0.05, 1.08, 0.1, 0.22], [0.3, 1.0, 0.25, 0.18], [-0.05, 0.98, 0.42, 0.17]]) {
      const tuft = mesh(G.sphere(s, 8), C.hair, { outline: false });
      tuft.position.set(x, y, z);
      head.add(tuft);
    }
    // ears
    for (const s of [-1, 1]) {
      const ear = mesh(G.sphere(0.1, 8), C.skin, { outline: false });
      ear.position.set(s * 0.5, 0.42, 0.02);
      head.add(ear);
    }
    // eyes: white + pupil, glasses
    for (const s of [-1, 1]) {
      const white = mesh(G.sphere(0.11, 10), '#ffffff', { outline: false, castShadow: false });
      white.scale.set(1, 1.2, 0.5);
      white.position.set(s * 0.2, 0.42, 0.47);
      head.add(white);
      const pupil = mesh(G.sphere(0.055, 8), '#1a1a1a', { outline: false, castShadow: false });
      pupil.position.set(s * 0.2, 0.42, 0.52);
      head.add(pupil);
      const ring = mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 16), '#2b2b33', { outline: false, castShadow: false });
      ring.position.set(s * 0.2, 0.42, 0.5);
      head.add(ring);
      const blush = mesh(G.cyl(0.08, 0.08, 0.01, 10), '#f59aa3', { outline: false, castShadow: false });
      blush.rotation.x = Math.PI / 2;
      blush.position.set(s * 0.34, 0.28, 0.47);
      head.add(blush);
    }
    const bridge = mesh(G.box(0.12, 0.025, 0.02), '#2b2b33', { outline: false, castShadow: false });
    bridge.position.set(0, 0.43, 0.5);
    head.add(bridge);
    const smile = mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12, Math.PI), '#7a3b2e', { outline: false, castShadow: false });
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.22, 0.49);
    head.add(smile);
    this.smile = smile;

    // arms (pivot at shoulder)
    this.arms = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.52, 1.22, 0);
      const upper = mesh(new RoundedBoxGeometry(0.24, 0.62, 0.24, 3, 0.1), C.shirt);
      upper.position.y = -0.26;
      pivot.add(upper);
      const hand = mesh(G.sphere(0.13, 8), C.skin, { outline: false });
      hand.position.y = -0.62;
      pivot.add(hand);
      body.add(pivot);
      this.arms.push(pivot);
    }
    // legs (pivot at hip)
    this.legs = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.2, 0.6, 0);
      const leg = mesh(new RoundedBoxGeometry(0.27, 0.5, 0.27, 3, 0.09), C.pants);
      leg.position.y = -0.22;
      pivot.add(leg);
      const shoe = mesh(new RoundedBoxGeometry(0.3, 0.16, 0.42, 3, 0.07), C.shoe);
      shoe.position.set(0, -0.5, 0.06);
      pivot.add(shoe);
      const lace = mesh(G.box(0.2, 0.03, 0.1), '#ffffff', { outline: false, castShadow: false });
      lace.position.set(0, -0.42, 0.18);
      pivot.add(lace);
      body.add(pivot);
      this.legs.push(pivot);
    }
    // contact shadow blob
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    g.add(blob);
    this.blob = blob;
    // zzz (sleep)
    this.zzz = new THREE.Group();
    this.zzz.visible = false;
    g.add(this.zzz);
  }

  reset(spawn) {
    this.pos.set(spawn.x, 0, spawn.z);
    this.vel.set(0, 0);
    this.y = 0; this.vy = 0;
    this.mode = 'free';
  }

  wave() { this.waveT = 2.2; }

  /** sit at a spot (world pos + facing heading) */
  sitAt(pos, heading, sleep = false) {
    this.pos.set(pos.x, 0, pos.z);
    this.vel.set(0, 0);
    this.heading = heading;
    this.mode = sleep ? 'sleep' : 'sit';
    this.seatY = pos.y ?? 0;
  }
  standUp() { this.mode = 'free'; }

  update(dt, { moveX, moveY, run, jump }, camYaw, t) {
    const len = Math.hypot(moveX, moveY);
    const wantsMove = len > 0.01;
    if (this.mode !== 'free' && (wantsMove || jump)) this.standUp();

    let dx = 0, dz = 0;
    if (wantsMove && this.mode === 'free') {
      const nx = moveX / Math.max(len, 1), ny = moveY / Math.max(len, 1);
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
      const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
      dx = fx * ny + rx * nx;
      dz = fz * ny + rz * nx;
    }
    this.moving = wantsMove && this.mode === 'free';
    this.running = run && this.moving;
    const maxS = (this.running ? RUN : WALK) * Math.min(len, 1);
    const k = 1 - Math.pow(0.001, dt * (this.moving ? 1 : 1.6));
    this.vel.x += (dx * maxS - this.vel.x) * k;
    this.vel.y += (dz * maxS - this.vel.y) * k;

    if (this.mode === 'free') {
      if (jump && this.grounded) { this.vy = JUMP_V; this.grounded = false; }
      if (!this.grounded) {
        this.vy -= GRAV * dt;
        this.y += this.vy * dt;
        if (this.y <= 0) { this.y = 0; this.vy = 0; this.grounded = true; this.onLand?.(); }
      }
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.y * dt;
      this.physics.resolve({ pos: this.pos, vel: this.vel, r: this.r }, { bounce: 0, margin: 0.7 });
    } else {
      this.vel.set(0, 0);
    }

    // facing
    const speed = this.vel.length();
    if (speed > 0.3 && this.mode === 'free') {
      const target = Math.atan2(this.vel.x, this.vel.y);
      let diff = target - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 12);
    }

    // ── pose targets
    const sf = THREE.MathUtils.clamp(speed / RUN, 0, 1);
    const P = { l0: 0, l1: 0, a0x: 0, a1x: 0, a0z: 0.1, a1z: -0.1, bodyY: 0, bodyRX: 0, bodyRZ: 0, headRX: 0, headRY: 0, headRZ: 0, groupRX: 0, hipY: 0, blend: 10 };
    if (this.mode === 'sit') {
      P.l0 = P.l1 = -1.45; P.a0x = P.a1x = -0.5; P.a0z = 0.25; P.a1z = -0.25; P.hipY = -0.1 + (this.seatY || 0); P.headRX = 0.05; P.blend = 8;
      P.headRY = Math.sin(t * 0.8) * 0.25; P.bodyY = Math.sin(t * 2) * 0.01;
    } else if (this.mode === 'sleep') {
      P.l0 = P.l1 = -0.3; P.a0x = -0.6; P.a1x = -0.4; P.a0z = 0.3; P.a1z = -0.4; P.groupRX = this.rig ? 0 : -Math.PI / 2; P.hipY = 0; P.headRX = 0.15; P.blend = 6;
      P.bodyY = Math.sin(t * 1.5) * 0.02;
    } else if (!this.grounded) {
      P.l0 = -0.7; P.l1 = -0.25; P.a0x = P.a1x = -2.7; P.a0z = 0.4; P.a1z = -0.4; P.blend = 12;
    } else if (speed > 0.3) {
      const rate = 6 + sf * 8;
      const prev = this.walkPhase;
      this.walkPhase += dt * rate;
      if (Math.floor(prev / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) this.onStep?.();
      const sw = Math.sin(this.walkPhase) * (0.4 + sf * 0.6);
      P.l0 = sw; P.l1 = -sw; P.a0x = -sw * 0.9; P.a1x = sw * 0.9;
      P.a0z = 0.12 + sf * 0.15; P.a1z = -0.12 - sf * 0.15;
      P.bodyY = Math.abs(Math.sin(this.walkPhase)) * 0.07 * (0.5 + sf);
      P.bodyRX = sf * 0.22; P.bodyRZ = Math.sin(this.walkPhase) * 0.03 * sf;
      P.headRZ = Math.sin(this.walkPhase) * 0.04 * sf; P.headRX = -sf * 0.1;
      P.blend = 18;
    } else {
      // idle: breathe + look around
      this.walkPhase += (Math.round(this.walkPhase / Math.PI) * Math.PI - this.walkPhase) * Math.min(1, dt * 10);
      P.bodyY = Math.sin(t * 2.2) * 0.015;
      P.headRX = Math.sin(t * 1.3) * 0.04; P.headRY = Math.sin(t * 0.45) * 0.35;
      P.a0x = Math.sin(t * 2.2) * 0.03; P.a1x = -Math.sin(t * 2.2) * 0.03;
      P.blend = 6;
    }
    // wave overrides right arm
    if (this.waveT > 0) {
      this.waveT -= dt;
      P.a1x = -2.6; P.a1z = -0.5 + Math.sin(t * 14) * 0.35; P.headRZ = -0.08; P.blend = 14;
    }

    // ── rigged model: pick a clip from the same state
    if (this.rig) {
      const R = this.rig;
      if (this.mode === 'sleep') { this._play('die', { fade: 0.3 }); }
      else if (this.mode === 'sit') { this._play('sit', { fade: 0.25 }); }
      else if (!this.grounded) { this._play(this.vy > 0 ? 'jump' : 'fall', { fade: 0.1 }); }
      else if (speed > 0.3) { const run = speed > (WALK + RUN) / 2; this._play(run ? 'sprint' : 'walk', { fade: 0.15, timeScale: run ? speed / RUN * 1.1 : speed / WALK * 1.0 }); }
      else if (this.waveT > 0) { this._play('emote-yes', { fade: 0.15 }); }
      else this._play('idle', { fade: 0.25 });
      R.mixer.update(dt);
      // squash/stretch + lift are applied to the root instead of the procedural body
      const st = this.grounded ? 1 : 1 + THREE.MathUtils.clamp(this.vy / JUMP_V, -0.25, 0.25) * 0.25;
      R.root.scale.set(R.scale / Math.sqrt(st), R.scale * st, R.scale / Math.sqrt(st));
    }

    const kb = 1 - Math.pow(0.001, dt * (P.blend / 10));
    this.legs[0].rotation.x = lerp(this.legs[0].rotation.x, P.l0, kb);
    this.legs[1].rotation.x = lerp(this.legs[1].rotation.x, P.l1, kb);
    this.arms[0].rotation.x = lerp(this.arms[0].rotation.x, P.a0x, kb);
    this.arms[1].rotation.x = lerp(this.arms[1].rotation.x, P.a1x, kb);
    this.arms[0].rotation.z = lerp(this.arms[0].rotation.z, P.a0z, kb);
    this.arms[1].rotation.z = lerp(this.arms[1].rotation.z, P.a1z, kb);
    this.body.position.y = lerp(this.body.position.y, P.bodyY + P.hipY, kb);
    this.body.rotation.x = lerp(this.body.rotation.x, P.bodyRX, kb);
    this.body.rotation.z = lerp(this.body.rotation.z, P.bodyRZ, kb);
    this.head.rotation.x = lerp(this.head.rotation.x, P.headRX, kb);
    this.head.rotation.y = lerp(this.head.rotation.y, P.headRY, kb);
    this.head.rotation.z = lerp(this.head.rotation.z, P.headRZ, kb);
    this.group.rotation.x = lerp(this.group.rotation.x, P.groupRX, kb);

    // jump squash/stretch
    const stretch = this.grounded ? 1 : 1 + THREE.MathUtils.clamp(this.vy / JUMP_V, -0.25, 0.25) * 0.35;
    this.body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));

    const lift = this.mode === 'sleep' ? (this.seatY || 0) : (this.mode === 'sit' && this.rig ? (this.seatY || 0) : 0);
    this.liftY = lerp(this.liftY || 0, lift, Math.min(1, dt * 8));
    this.group.position.set(this.pos.x, this.y + this.liftY, this.pos.z);
    this.group.rotation.y = this.heading;
    this.blob.position.y = -this.y + 0.02;
    this.blob.scale.setScalar(THREE.MathUtils.clamp(1 - this.y * 0.18, 0.5, 1));
    this.blob.visible = this.mode !== 'sleep';
  }

  get forward() {
    return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
  }
}
