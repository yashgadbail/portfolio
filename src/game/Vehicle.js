import * as THREE from 'three';
import { radialTexture } from './textures.js';

const MAX_SPEED = 42;      // units/s
const BOOST_MULT = 1.55;
const ACCEL = 28;
const BRAKE = 40;
const REVERSE_MAX = 14;
const TURN = 2.2;          // rad/s at full grip
const DRAG = 0.985;
const RADIUS = 1.5;

export class Vehicle {
  constructor(scene, city) {
    this.scene = scene;
    this.city = city;
    this.pos = city.spawn.clone();
    this.pos.y = 0;
    this.heading = Math.PI; // facing -z (towards the spawn hologram)
    this.speed = 0;
    this.vel = new THREE.Vector2(0, 0);
    this.boostMeter = 1;      // 0..1
    this.boosting = false;
    this.drifting = false;
    this.collided = 0;        // impact strength for HUD/camera shake
    this.forward = new THREE.Vector3(0, 0, -1);
    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    this.group.position.y = 0.9;
    scene.add(this.group);
    this._build();
  }

  _build() {
    const g = this.group;
    const body = new THREE.Group();
    this.body = body;
    g.add(body);

    const dark = new THREE.MeshStandardMaterial({ color: 0x14141c, metalness: 0.6, roughness: 0.35 });
    const cyan = new THREE.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false });
    const magenta = new THREE.MeshBasicMaterial({ color: 0xff2d95, toneMapped: false });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const red = new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false });
    const glass = new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.9, roughness: 0.1, emissive: 0x0a2a3a, emissiveIntensity: 0.6 });

    // main hull (wedge-ish: a box + a slanted nose)
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 4.2), dark);
    hull.position.y = 0.1;
    body.add(hull);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 1.2), dark);
    nose.position.set(0, 0.02, -2.5);
    nose.rotation.x = 0.08;
    body.add(nose);
    // cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.0), glass);
    cabin.position.set(0, 0.62, 0.1);
    body.add(cabin);
    // spoiler
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.5), dark);
    spoiler.position.set(0, 0.75, 1.9);
    body.add(spoiler);
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.3), dark);
      strut.position.set(s * 1.0, 0.55, 1.9);
      body.add(strut);
      // side neon strips
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 3.6), s < 0 ? magenta : cyan);
      strip.position.set(s * 1.12, 0.1, 0);
      body.add(strip);
      // headlights
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.1), white);
      hl.position.set(s * 0.6, 0.1, -3.1);
      body.add(hl);
      // tail lights
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.08), red);
      tl.position.set(s * 0.6, 0.2, 2.14);
      body.add(tl);
      // thrusters
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.5, 16), cyan);
      th.rotation.x = Math.PI / 2;
      th.position.set(s * 0.55, 0.0, 2.3);
      body.add(th);
    }
    // spoiler neon line
    const spoilerNeon = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.06), magenta);
    spoilerNeon.position.set(0, 0.75, 2.16);
    body.add(spoilerNeon);
    // thruster flames (scaled by throttle)
    this.flames = [];
    for (const s of [-1, 1]) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 1.6, 12),
        new THREE.MeshBasicMaterial({ color: 0x66f6ff, transparent: true, opacity: 0.55, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(s * 0.55, 0.0, 3.3);
      body.add(flame);
      this.flames.push(flame);
    }
    // under glow
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 7),
      new THREE.MeshBasicMaterial({ map: radialTexture('#00f0ff'), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -0.78;
    body.add(glow);
    this.glow = glow;

    // headlight spotlights
    this.lights = [];
    for (const s of [-1, 1]) {
      const sp = new THREE.SpotLight(0xbfefff, 60, 60, 0.45, 0.6, 1.2);
      sp.position.set(s * 0.6, 0.2, -2.9);
      sp.target.position.set(s * 0.6, -0.8, -20);
      body.add(sp, sp.target);
      this.lights.push(sp);
    }
    const under = new THREE.PointLight(0x00f0ff, 12, 10, 1.5);
    under.position.y = -0.4;
    body.add(under);
  }

  reset(pos, heading = Math.PI) {
    this.pos.set(pos.x, 0, pos.z);
    this.heading = heading;
    this.speed = 0;
    this.vel.set(0, 0);
  }

  update(dt, input, t) {
    // heading 0 faces -z; fwd = (-sin h, -cos h) in XZ
    const fwd = new THREE.Vector2(-Math.sin(this.heading), -Math.cos(this.heading));

    // boost
    const wantBoost = input.boost && this.boostMeter > 0.02 && input.throttle > 0;
    this.boosting = wantBoost;
    if (wantBoost) this.boostMeter = Math.max(0, this.boostMeter - dt * 0.45);
    else this.boostMeter = Math.min(1, this.boostMeter + dt * 0.18);
    const maxSpeed = MAX_SPEED * (wantBoost ? BOOST_MULT : 1);

    // longitudinal
    const curFwdSpeed = this.vel.dot(fwd);
    if (input.throttle > 0) {
      this.speed = Math.min(maxSpeed, curFwdSpeed + ACCEL * (wantBoost ? 1.5 : 1) * input.throttle * dt);
    } else if (input.throttle < 0) {
      if (curFwdSpeed > 0.5) this.speed = Math.max(0, curFwdSpeed - BRAKE * dt);
      else this.speed = Math.max(-REVERSE_MAX, curFwdSpeed + ACCEL * 0.7 * input.throttle * dt);
    } else {
      this.speed = curFwdSpeed * Math.pow(DRAG, dt * 60);
      if (Math.abs(this.speed) < 0.05) this.speed = 0;
    }
    if (input.brake) this.speed *= Math.pow(0.975, dt * 60);

    // steering: more effective with speed, reversed when reversing
    const speedFrac = THREE.MathUtils.clamp(Math.abs(this.speed) / MAX_SPEED, 0, 1);
    const turnAmount = input.steer * TURN * (0.35 + 0.65 * Math.min(1, speedFrac * 2)) * dt * Math.sign(this.speed || 1);
    this.heading -= turnAmount * (input.brake ? 1.35 : 1);
    fwd.set(-Math.sin(this.heading), -Math.cos(this.heading));

    // grip: velocity follows heading; less when drifting
    const grip = input.brake ? 0.05 : 0.16;
    const desired = fwd.clone().multiplyScalar(this.speed);
    this.vel.lerp(desired, 1 - Math.pow(1 - grip, dt * 60));
    this.drifting = input.brake && Math.abs(this.speed) > 10 && Math.abs(input.steer) > 0.3;

    // integrate
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;

    // collisions with buildings
    this.collided *= 0.9;
    const near = this.city.nearby(this.pos.x, this.pos.z);
    for (const c of near) {
      const cx = THREE.MathUtils.clamp(this.pos.x, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(this.pos.z, c.minZ, c.maxZ);
      let dx = this.pos.x - cx, dz = this.pos.z - cz;
      let d = Math.hypot(dx, dz);
      if (d < RADIUS) {
        if (d < 1e-4) { // inside: push out along the smallest axis
          const pl = this.pos.x - c.minX, pr = c.maxX - this.pos.x, pt = this.pos.z - c.minZ, pb = c.maxZ - this.pos.z;
          const m = Math.min(pl, pr, pt, pb);
          if (m === pl) { dx = -1; dz = 0; } else if (m === pr) { dx = 1; dz = 0; } else if (m === pt) { dx = 0; dz = -1; } else { dx = 0; dz = 1; }
          d = -m; // fully inside: push out by penetration + radius
        } else { dx /= d; dz /= d; }
        const push = RADIUS - d;
        this.pos.x += dx * push;
        this.pos.z += dz * push;
        const vn = this.vel.x * dx + this.vel.y * dz;
        if (vn < 0) {
          const impact = -vn;
          this.vel.x -= (1 + 0.35) * vn * dx;
          this.vel.y -= (1 + 0.35) * vn * dz;
          this.vel.multiplyScalar(0.6);
          this.speed = this.vel.dot(fwd);
          this.collided = Math.max(this.collided, Math.min(1, impact / 25));
        }
      }
    }
    // world bounds
    const lim = 396 / 2 + 40;
    if (Math.abs(this.pos.x) > lim) { this.pos.x = Math.sign(this.pos.x) * lim; this.vel.x *= -0.5; }
    if (Math.abs(this.pos.z) > lim) { this.pos.z = Math.sign(this.pos.z) * lim; this.vel.y *= -0.5; }

    // visuals
    this.forward.set(fwd.x, 0, fwd.y);
    const hover = 0.9 + Math.sin(t * 3.1) * 0.05 + Math.sin(t * 5.3) * 0.02;
    this.group.position.set(this.pos.x, hover, this.pos.z);
    this.group.rotation.y = this.heading;
    const slip = THREE.MathUtils.clamp((this.vel.x * -fwd.y + this.vel.y * fwd.x) / 20, -1, 1); // lateral
    const targetRoll = -input.steer * 0.22 * speedFrac - slip * 0.25;
    const targetPitch = -(input.throttle > 0 ? 0.06 : input.throttle < 0 ? -0.05 : 0) * (wantBoost ? 1.6 : 1);
    this.body.rotation.z += (targetRoll - this.body.rotation.z) * Math.min(1, dt * 8);
    this.body.rotation.x += (targetPitch - this.body.rotation.x) * Math.min(1, dt * 6);
    const flameLen = 0.25 + Math.max(0, input.throttle) * (wantBoost ? 1.0 : 0.5) + Math.abs(this.speed) / MAX_SPEED * 0.3;
    for (const f of this.flames) {
      f.scale.set(1, flameLen + Math.random() * 0.15, 1);
      f.position.z = 2.45 + (flameLen * 1.6) / 2;
      f.material.color.set(wantBoost ? 0xff4dff : 0x66f6ff);
    }
    this.glow.material.opacity = 0.3 + speedFrac * 0.2 + (wantBoost ? 0.2 : 0);
  }

  get kmh() {
    return Math.round(Math.abs(this.vel.length()) * 3.2);
  }
}
