import * as THREE from 'three';
import { mesh, C, G } from './materials.js';

/** A pet duck that waddles after the player and quacks when petted. */
export class Duck {
  constructor(scene, physics, pos) {
    this.physics = physics;
    this.pos = new THREE.Vector3(pos.x, 0, pos.z);
    this.vel = new THREE.Vector2();
    this.heading = 0;
    this.r = 0.35;
    this.phase = 0;
    this.hop = 0;
    this.hopV = 0;
    this.happy = 0;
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
    const torso = mesh(G.sphere(0.42, 10), C.duck);
    torso.scale.set(1, 0.85, 1.25);
    torso.position.y = 0.45;
    body.add(torso);
    const tail = mesh(G.cone(0.16, 0.35, 6), C.duck, { outline: false });
    tail.rotation.x = -Math.PI / 2 - 0.5;
    tail.position.set(0, 0.6, -0.5);
    body.add(tail);
    const head = new THREE.Group();
    head.position.set(0, 0.95, 0.3);
    body.add(head);
    this.head = head;
    const skull = mesh(G.sphere(0.27, 10), C.duck);
    head.add(skull);
    const bill = mesh(G.box(0.24, 0.1, 0.3), C.bill);
    bill.position.set(0, -0.05, 0.33);
    head.add(bill);
    for (const s of [-1, 1]) {
      const eye = mesh(G.sphere(0.045, 6), '#1a1a1a', { outline: false });
      eye.position.set(s * 0.14, 0.06, 0.2);
      head.add(eye);
    }
    // wings
    this.wings = [];
    for (const s of [-1, 1]) {
      const w = mesh(G.sphere(0.2, 8), '#f6d63b', { outline: false });
      w.scale.set(0.5, 0.7, 1.1);
      w.position.set(s * 0.38, 0.5, 0);
      body.add(w);
      this.wings.push(w);
    }
    // feet
    this.feet = [];
    for (const s of [-1, 1]) {
      const f = mesh(G.box(0.16, 0.04, 0.26), C.bill, { outline: false });
      f.position.set(s * 0.14, 0.02, 0.05);
      body.add(f);
      this.feet.push(f);
    }
    // heart (shown when petted)
    const heart = new THREE.Group();
    const h1 = mesh(G.sphere(0.12, 8), '#ff5c8a', { outline: false, castShadow: false });
    h1.position.x = -0.09;
    const h2 = h1.clone(); h2.position.x = 0.09;
    const h3 = mesh(G.cone(0.17, 0.22, 4), '#ff5c8a', { outline: false, castShadow: false });
    h3.rotation.x = Math.PI; h3.rotation.y = Math.PI / 4; h3.position.y = -0.14;
    heart.add(h1, h2, h3);
    heart.position.y = 1.7;
    heart.visible = false;
    g.add(heart);
    this.heart = heart;
  }

  pet() {
    this.happy = 1.6;
    this.hopV = 4.5;
  }

  update(dt, t, playerPos, playerMoving) {
    const toP = new THREE.Vector2(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
    const d = toP.length();
    let target = null;
    if (d > 3.2) target = toP.clone().normalize().multiplyScalar(Math.min(4.2, d * 1.2));
    else if (d < 1.4) target = toP.clone().normalize().multiplyScalar(-1.5);
    else {
      // wander a little near the player
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = 2 + Math.random() * 3;
        this.wander.set(playerPos.x + (Math.random() - 0.5) * 4, playerPos.z + (Math.random() - 0.5) * 4);
      }
      const w = new THREE.Vector2(this.wander.x - this.pos.x, this.wander.y - this.pos.z);
      target = w.length() > 0.6 ? w.normalize().multiplyScalar(1.2) : new THREE.Vector2();
    }
    const k = 1 - Math.pow(0.01, dt);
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
      this.heading += diff * Math.min(1, dt * 8);
    }
    // hop / happy
    if (this.hopV > 0 || this.hop > 0) {
      this.hopV -= 18 * dt;
      this.hop = Math.max(0, this.hop + this.hopV * dt);
      if (this.hop === 0) this.hopV = 0;
    }
    this.happy = Math.max(0, this.happy - dt);
    this.heart.visible = this.happy > 0;
    this.heart.position.y = 1.6 + (1.6 - this.happy) * 0.4;
    this.heart.rotation.y = t * 3;

    // waddle animation
    this.phase += dt * (2 + speed * 4);
    const waddle = Math.sin(this.phase) * Math.min(1, speed / 2) * 0.25;
    this.body.rotation.z = waddle;
    this.body.position.y = Math.abs(Math.sin(this.phase)) * 0.05 * Math.min(1, speed) + this.hop;
    this.feet[0].rotation.x = Math.sin(this.phase) * 0.6 * Math.min(1, speed);
    this.feet[1].rotation.x = -Math.sin(this.phase) * 0.6 * Math.min(1, speed);
    this.head.rotation.x = speed < 0.3 ? Math.sin(t * 2.5) * 0.15 : 0;
    this.head.rotation.y = speed < 0.3 ? Math.sin(t * 0.7) * 0.5 : 0;
    const flap = this.happy > 0 ? Math.sin(t * 30) * 0.8 : 0;
    this.wings[0].rotation.z = 0.3 + flap;
    this.wings[1].rotation.z = -0.3 - flap;

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.heading;
  }
}
