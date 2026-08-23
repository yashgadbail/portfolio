import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mesh, toon, C, G } from './materials.js';

/**
 * QUACK-E — a cute AI robo-duck that hovers after the player,
 * blinks its LED eyes and beeps when petted.
 */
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
    const shell = toon('#f4f6f8', { roughness: 0.35, metalness: 0.15 });
    const dark = toon('#232733', { roughness: 0.5 });
    const accent = '#ffb020';
    // body shell
    const torso = mesh(new RoundedBoxGeometry(0.84, 0.7, 1.05, 5, 0.3), shell);
    torso.position.y = 0.55;
    body.add(torso);
    // belly plate + seam lines
    const belly = mesh(new RoundedBoxGeometry(0.6, 0.45, 0.7, 4, 0.2), toon('#dfe5ec', { roughness: 0.4 }), { outline: false });
    belly.position.set(0, 0.42, 0.12);
    body.add(belly);
    const seam = mesh(G.box(0.86, 0.03, 1.0), dark, { outline: false, castShadow: false });
    seam.position.set(0, 0.62, 0);
    body.add(seam);
    // tail fin
    const tail = mesh(new RoundedBoxGeometry(0.3, 0.18, 0.36, 3, 0.08), accent, { outline: false });
    tail.position.set(0, 0.72, -0.6);
    tail.rotation.x = -0.5;
    body.add(tail);
    // head
    const head = new THREE.Group();
    head.position.set(0, 1.02, 0.32);
    body.add(head);
    this.head = head;
    const skull = mesh(new RoundedBoxGeometry(0.6, 0.56, 0.6, 5, 0.26), shell);
    head.add(skull);
    // visor + LED eyes
    const visor = mesh(new RoundedBoxGeometry(0.48, 0.26, 0.1, 3, 0.06), dark, { outline: false });
    visor.position.set(0, 0.04, 0.28);
    head.add(visor);
    this.eyes = [];
    for (const s of [-1, 1]) {
      const e = mesh(new RoundedBoxGeometry(0.12, 0.1, 0.03, 2, 0.03), '#5ff0ff', { outline: false, castShadow: false, extra: { emissive: '#5ff0ff', emissiveIntensity: 2.2 } });
      e.position.set(s * 0.13, 0.05, 0.34);
      head.add(e);
      this.eyes.push(e);
    }
    // bill (speaker grille)
    const bill = mesh(new RoundedBoxGeometry(0.34, 0.12, 0.34, 3, 0.05), accent);
    bill.position.set(0, -0.1, 0.46);
    head.add(bill);
    for (let i = 0; i < 3; i++) { const slot = mesh(G.box(0.2, 0.015, 0.02), dark, { outline: false, castShadow: false }); slot.position.set(0, -0.07 - i * 0.03, 0.63); head.add(slot); }
    // antenna + blinking tip
    const ant = mesh(G.cyl(0.02, 0.02, 0.32, 6), dark, { outline: false });
    ant.position.set(0, 0.42, -0.05);
    head.add(ant);
    this.tip = mesh(G.sphere(0.06, 8), '#ff5c8a', { outline: false, castShadow: false, extra: { emissive: '#ff5c8a', emissiveIntensity: 1.5 } });
    this.tip.position.set(0, 0.6, -0.05);
    head.add(this.tip);
    // wing panels
    this.wings = [];
    for (const s of [-1, 1]) {
      const w = mesh(new RoundedBoxGeometry(0.12, 0.34, 0.6, 3, 0.06), toon('#dfe5ec', { roughness: 0.4 }), { outline: false });
      w.position.set(s * 0.46, 0.58, -0.02);
      body.add(w);
      const stripe = mesh(G.box(0.13, 0.05, 0.4), accent, { outline: false, castShadow: false });
      stripe.position.set(s * 0.465, 0.66, -0.02);
      body.add(stripe);
      this.wings.push(w);
    }
    // hover pads + glow
    this.feet = [];
    for (const s of [-1, 1]) {
      const pad = mesh(G.cyl(0.16, 0.12, 0.08, 12), dark, { outline: false });
      pad.position.set(s * 0.22, 0.12, 0.05);
      body.add(pad);
      const glow = mesh(G.cyl(0.13, 0.13, 0.02, 12), '#5ff0ff', { outline: false, castShadow: false, extra: { emissive: '#5ff0ff', emissiveIntensity: 1.4, transparent: true, opacity: 0.85 } });
      glow.position.set(s * 0.22, 0.07, 0.05);
      body.add(glow);
      this.feet.push(pad);
    }
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.18, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.02;
    g.add(halo);
    this.halo = halo;
    // heart (shown when petted)
    const heart = new THREE.Group();
    const h1 = mesh(G.sphere(0.12, 8), '#ff5c8a', { outline: false, castShadow: false, extra: { emissive: '#ff5c8a', emissiveIntensity: 0.6 } });
    h1.position.x = -0.09;
    const h2 = h1.clone(); h2.position.x = 0.09;
    const h3 = mesh(G.cone(0.17, 0.22, 4), '#ff5c8a', { outline: false, castShadow: false, extra: { emissive: '#ff5c8a', emissiveIntensity: 0.6 } });
    h3.rotation.x = Math.PI; h3.rotation.y = Math.PI / 4; h3.position.y = -0.14;
    heart.add(h1, h2, h3);
    heart.position.y = 1.9;
    heart.visible = false;
    g.add(heart);
    this.heart = heart;
  }

  pet() {
    this.happy = 1.8;
    this.hopV = 4.5;
  }

  update(dt, t, playerPos, playerMoving) {
    const toP = new THREE.Vector2(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
    const d = toP.length();
    let target = null;
    if (d > 3.2) target = toP.clone().normalize().multiplyScalar(Math.min(4.6, d * 1.2));
    else if (d < 1.4) target = toP.clone().normalize().multiplyScalar(-1.5);
    else {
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
    if (this.hopV > 0 || this.hop > 0) {
      this.hopV -= 18 * dt;
      this.hop = Math.max(0, this.hop + this.hopV * dt);
      if (this.hop === 0) this.hopV = 0;
    }
    this.happy = Math.max(0, this.happy - dt);
    this.heart.visible = this.happy > 0;
    this.heart.position.y = 1.8 + (1.8 - this.happy) * 0.4;
    this.heart.rotation.y = t * 3;

    // hover bob + bank into turns + wing wiggle
    this.phase += dt * (3 + speed * 2);
    const bob = Math.sin(t * 3.2) * 0.06 + Math.sin(t * 5.1) * 0.02;
    this.body.position.y = 0.18 + bob + this.hop;
    this.body.rotation.z = -this.vel.x * 0.04 + Math.sin(this.phase) * 0.03 * Math.min(1, speed / 2);
    this.body.rotation.x = this.vel.y * 0.03;
    this.head.rotation.x = speed < 0.3 ? Math.sin(t * 2.5) * 0.12 : 0.05;
    this.head.rotation.y = speed < 0.3 ? Math.sin(t * 0.7) * 0.5 : 0;
    const flap = this.happy > 0 ? Math.sin(t * 30) * 0.5 : Math.sin(t * 2) * 0.05;
    this.wings[0].rotation.z = 0.15 + flap;
    this.wings[1].rotation.z = -0.15 - flap;
    // LED blink + antenna pulse
    const blink = Math.sin(t * 2.7) > 0.95 ? 0.15 : 1;
    for (const e of this.eyes) e.scale.y = blink;
    this.tip.material.emissiveIntensity = 1 + Math.sin(t * 5) * 0.8;
    this.halo.material.opacity = 0.14 + Math.sin(t * 6) * 0.04;

    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.heading;
  }
}
