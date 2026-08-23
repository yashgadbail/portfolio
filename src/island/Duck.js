import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mesh, toon, C, G } from './materials.js';

const RB = (w, h, d, r = 0.06, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2));

/**
 * BUD-E — Backyard Utility Droid, Earth-class.
 * A boxy little robot with tank treads and big binocular eyes that
 * follows you around, looks up at you, squints when happy and coos.
 * (Class kept as `Duck` so the rest of the world doesn't need to know
 * the duck grew up into a robot.)
 */
export class Duck {
  constructor(scene, physics, pos) {
    this.physics = physics;
    this.pos = new THREE.Vector3(pos.x, 0, pos.z);
    this.vel = new THREE.Vector2();
    this.heading = 0;
    this.r = 0.4;
    this.phase = 0;
    this.hop = 0;
    this.hopV = 0;
    this.happy = 0;
    this.curious = 0;
    this.blinkT = 0;
    this.wander = new THREE.Vector2(pos.x, pos.z);
    this.wanderT = 0;
    this.group = new THREE.Group();
    scene.add(this.group);
    this._build();
  }

  _build() {
    const g = this.group;
    const body = new THREE.Group();
    this.body = body;
    g.add(body);
    const hull = toon('#e8a13c', { roughness: 0.6, metalness: 0.15 });   // weathered work-bot yellow
    const hullDark = toon('#c9820f', { roughness: 0.65 });
    const dark = toon('#2b2f38', { roughness: 0.5 });
    const grey = toon('#b9c0c9', { roughness: 0.4, metalness: 0.2 });

    // boxy body with panel lines
    const torso = mesh(RB(0.78, 0.62, 0.72, 0.08), hull);
    torso.position.y = 0.62;
    body.add(torso);
    const panel = mesh(RB(0.5, 0.34, 0.05, 0.02), hullDark, { outline: false });
    panel.position.set(0, 0.56, 0.37);
    body.add(panel);
    // little solar-charge indicator
    for (let i = 0; i < 3; i++) { const bar = mesh(G.box(0.07, 0.035 + i * 0.03, 0.02), '#39ff88', { outline: false, castShadow: false, extra: { emissive: '#39ff88', emissiveIntensity: 1.2 } }); bar.position.set(-0.12 + i * 0.12, 0.52 + (0.035 + i * 0.03) / 2, 0.41); body.add(bar); }
    // hazard stripe
    const stripe = mesh(G.box(0.79, 0.06, 0.73), dark, { outline: false, castShadow: false });
    stripe.position.y = 0.36;
    body.add(stripe);
    // tank treads
    this.treads = [];
    for (const s of [-1, 1]) {
      const tread = mesh(RB(0.22, 0.42, 0.85, 0.14), dark);
      tread.position.set(s * 0.52, 0.28, 0);
      body.add(tread);
      for (const z of [-0.26, 0, 0.26]) { const wheel = mesh(G.cyl(0.11, 0.11, 0.24, 10), grey, { outline: false, castShadow: false }); wheel.rotation.z = Math.PI / 2; wheel.position.set(s * 0.52, 0.24, z); body.add(wheel); }
      this.treads.push(tread);
    }
    // little arms
    this.arms = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.42, 0.66, 0.3);
      const seg = mesh(RB(0.09, 0.09, 0.34, 0.03), grey, { outline: false });
      seg.position.z = 0.14;
      arm.add(seg);
      const hand = mesh(RB(0.12, 0.05, 0.12, 0.02), dark, { outline: false });
      hand.position.z = 0.32;
      arm.add(hand);
      body.add(arm);
      this.arms.push(arm);
    }
    // neck + head with binocular eyes
    const neck = new THREE.Group();
    neck.position.set(0, 0.9, 0.1);
    body.add(neck);
    this.neck = neck;
    const neckSeg = mesh(RB(0.1, 0.3, 0.1, 0.03), grey, { outline: false });
    neckSeg.position.y = 0.1;
    neck.add(neckSeg);
    const head = new THREE.Group();
    head.position.y = 0.3;
    neck.add(head);
    this.head = head;
    const bridge = mesh(RB(0.5, 0.16, 0.2, 0.05), dark);
    head.add(bridge);
    this.eyePods = [];
    this.pupils = [];
    for (const s of [-1, 1]) {
      const pod = new THREE.Group();
      pod.position.set(s * 0.21, 0.02, 0.06);
      const shell = mesh(RB(0.3, 0.3, 0.34, 0.11), grey);
      pod.add(shell);
      const lens = mesh(G.cyl(0.115, 0.115, 0.05, 16), dark, { outline: false });
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0, 0.18);
      pod.add(lens);
      const pupil = mesh(G.cyl(0.075, 0.075, 0.03, 14), '#bfe9ff', { outline: false, castShadow: false, extra: { emissive: '#9fdcff', emissiveIntensity: 1.6 } });
      pupil.rotation.x = Math.PI / 2;
      pupil.position.set(0, 0, 0.2);
      pod.add(pupil);
      const brow = mesh(RB(0.26, 0.05, 0.06, 0.02), dark, { outline: false, castShadow: false });
      brow.position.set(0, 0.19, 0.12);
      pod.add(brow);
      head.add(pod);
      this.eyePods.push(pod);
      this.pupils.push(pupil);
    }
    // tiny antenna
    const ant = mesh(G.cyl(0.015, 0.015, 0.22, 5), dark, { outline: false });
    ant.position.set(0.16, 0.28, -0.04);
    head.add(ant);
    this.tip = mesh(G.sphere(0.04, 8), '#ff5c8a', { outline: false, castShadow: false, extra: { emissive: '#ff5c8a', emissiveIntensity: 1.5 } });
    this.tip.position.set(0.16, 0.4, -0.04);
    head.add(this.tip);

    // heart (petting)
    const heart = new THREE.Group();
    const h1 = mesh(G.sphere(0.12, 8), '#ff5c8a', { outline: false, castShadow: false, extra: { emissive: '#ff5c8a', emissiveIntensity: 0.6 } });
    h1.position.x = -0.09;
    const h2 = h1.clone(); h2.position.x = 0.09;
    const h3 = mesh(G.cone(0.17, 0.22, 4), '#ff5c8a', { outline: false, castShadow: false, extra: { emissive: '#ff5c8a', emissiveIntensity: 0.6 } });
    h3.rotation.x = Math.PI; h3.rotation.y = Math.PI / 4; h3.position.y = -0.14;
    heart.add(h1, h2, h3);
    heart.position.y = 2.1;
    heart.visible = false;
    g.add(heart);
    this.heart = heart;
    // soft contact shadow
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    g.add(blob);
  }

  pet() {
    this.happy = 2.0;
    this.hopV = 4.2;
  }

  update(dt, t, playerPos, playerMoving) {
    const toP = new THREE.Vector2(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
    const d = toP.length();
    let target = null;
    if (d > 3.4) target = toP.clone().normalize().multiplyScalar(Math.min(4.4, d * 1.15));
    else if (d < 1.5) target = toP.clone().normalize().multiplyScalar(-1.4);
    else {
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = 2.5 + Math.random() * 3.5;
        this.wander.set(playerPos.x + (Math.random() - 0.5) * 4, playerPos.z + (Math.random() - 0.5) * 4);
        this.curious = 1.2; // tilt head when picking a new spot
      }
      const w = new THREE.Vector2(this.wander.x - this.pos.x, this.wander.y - this.pos.z);
      target = w.length() > 0.6 ? w.normalize().multiplyScalar(1.1) : new THREE.Vector2();
    }
    const k = 1 - Math.pow(0.015, dt);
    this.vel.lerp(target, k);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    this.physics.resolve({ pos: this.pos, vel: this.vel, r: this.r }, { margin: 1.2 });

    const speed = this.vel.length();
    if (speed > 0.2) {
      const tgt = Math.atan2(this.vel.x, this.vel.y);
      let diff = tgt - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 7);
    }
    if (this.hopV > 0 || this.hop > 0) {
      this.hopV -= 16 * dt;
      this.hop = Math.max(0, this.hop + this.hopV * dt);
      if (this.hop === 0) this.hopV = 0;
    }
    this.happy = Math.max(0, this.happy - dt);
    this.curious = Math.max(0, this.curious - dt);
    this.heart.visible = this.happy > 1.0;
    this.heart.position.y = 2.0 + (2.0 - this.happy) * 0.35;
    this.heart.rotation.y = t * 3;

    // body: lean into motion, treads bob
    this.body.position.y = this.hop + Math.abs(Math.sin(t * 8)) * 0.015 * Math.min(1, speed);
    this.body.rotation.x = THREE.MathUtils.lerp(this.body.rotation.x, speed * 0.06, dt * 6);
    this.body.rotation.z = THREE.MathUtils.lerp(this.body.rotation.z, -this.vel.x * 0.02, dt * 6);
    // arms sway a little
    this.arms[0].rotation.x = Math.sin(t * 6) * 0.1 * Math.min(1, speed) - 0.1;
    this.arms[1].rotation.x = -Math.sin(t * 6) * 0.1 * Math.min(1, speed) - 0.1;

    // ── the cute part: eyes track the player
    const headWorld = new THREE.Vector3();
    this.head.getWorldPosition(headWorld);
    const toPlayer = new THREE.Vector3(playerPos.x, 1.6, playerPos.z).sub(headWorld);
    const local = toPlayer.clone();
    // convert into robot-local yaw/pitch
    const yaw = Math.atan2(local.x, local.z) - this.heading;
    let nyaw = yaw; while (nyaw > Math.PI) nyaw -= Math.PI * 2; while (nyaw < -Math.PI) nyaw += Math.PI * 2;
    const dist2 = Math.hypot(toPlayer.x, toPlayer.z);
    const pitch = Math.atan2(toPlayer.y - 0.2, Math.max(dist2, 0.001));
    const lookingAtPlayer = d < 6;
    const targetYaw = lookingAtPlayer ? THREE.MathUtils.clamp(nyaw, -0.9, 0.9) : Math.sin(t * 0.6) * 0.3;
    const targetPitch = lookingAtPlayer ? THREE.MathUtils.clamp(pitch, -0.35, 0.6) : Math.sin(t * 0.9) * 0.1;
    this.head.rotation.y = THREE.MathUtils.lerp(this.head.rotation.y, targetYaw, dt * 8);
    this.head.rotation.x = THREE.MathUtils.lerp(this.head.rotation.x, targetPitch * 0.7, dt * 8);
    this.neck.rotation.x = THREE.MathUtils.lerp(this.neck.rotation.x, -targetPitch * 0.3, dt * 8);

    // emotions: happy squint + pod tilt, curious asymmetric tilt
    const squint = this.happy > 0 ? 0.45 + Math.sin(t * 20) * 0.05 : 0;
    const tiltIn = this.happy > 0 ? 0.18 : this.curious > 0 ? 0.12 : 0.04;
    this.eyePods[0].rotation.z = THREE.MathUtils.lerp(this.eyePods[0].rotation.z, -tiltIn - (this.curious > 0 ? 0.1 : 0), dt * 6);
    this.eyePods[1].rotation.z = THREE.MathUtils.lerp(this.eyePods[1].rotation.z, tiltIn, dt * 6);
    // blink
    this.blinkT -= dt;
    if (this.blinkT <= 0) this.blinkT = 2.5 + Math.random() * 3;
    const blink = this.blinkT < 0.12 ? 0.1 : 1;
    for (const p of this.pupils) { p.scale.y = Math.max(0.1, (1 - squint) * blink); p.material.emissiveIntensity = 1.3 + (this.happy > 0 ? 0.8 : 0) + Math.sin(t * 3) * 0.2; }
    this.tip.material.emissiveIntensity = 1 + Math.sin(t * 5) * 0.7;

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.heading;
  }
}
