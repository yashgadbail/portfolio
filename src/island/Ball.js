import * as THREE from 'three';
import { mesh, C } from './materials.js';

function beachBallTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  const cols = [C.ball1, C.ball2, C.ball3, C.ball2, '#ffd166', C.ball2];
  const w = c.width / cols.length;
  cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(i * w, 0, w + 1, c.height); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Kickable rolling ball */
export class Ball {
  constructor(scene, physics, pos) {
    this.physics = physics;
    this.pos = new THREE.Vector3(pos.x, 0, pos.z);
    this.vel = new THREE.Vector2();
    this.r = 0.5;
    this.y = 0;
    this.vy = 0;
    this.onKick = null;
    this.onBounce = null;
    const geo = new THREE.SphereGeometry(this.r, 16, 12);
    this.mesh = mesh(geo, new THREE.MeshStandardMaterial({ map: beachBallTexture(), roughness: 0.6 }));
    this.spin = new THREE.Quaternion();
    scene.add(this.mesh);
    this.home = pos;
  }

  kickFrom(from, strength) {
    const d = new THREE.Vector2(this.pos.x - from.x, this.pos.z - from.z);
    if (d.length() < 1e-3) d.set(1, 0);
    d.normalize();
    this.vel.addScaledVector(d, strength);
    this.vy = Math.min(6, strength * 0.35);
    this.onKick?.(strength);
  }

  update(dt, player) {
    // player collision → kick
    const dx = this.pos.x - player.pos.x, dz = this.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    const min = this.r + player.r;
    if (d < min && player.y < 1.0) {
      const ps = player.vel.length();
      this.kickFrom(player.pos, 3 + ps * 1.1);
      const push = (min - d);
      this.pos.x += (dx / (d || 1)) * push;
      this.pos.z += (dz / (d || 1)) * push;
    }
    // integrate
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    const fr = Math.pow(0.35, dt); // rolling friction
    this.vel.multiplyScalar(fr);
    if (this.vel.length() < 0.03) this.vel.set(0, 0);
    // vertical bounce
    if (this.vy !== 0 || this.y > 0) {
      this.vy -= 22 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; if (this.vy < -2) { this.vy *= -0.45; this.onBounce?.(); } else this.vy = 0; }
    }
    const res = this.physics.resolve({ pos: this.pos, vel: this.vel, r: this.r }, { bounce: 0.75, margin: 1.0, skip: this, boundary: 'island' });
    if (res.hit && this.vel.length() > 1.5) this.onBounce?.();

    // rolling rotation: axis = up × vel
    const speed = this.vel.length();
    if (speed > 0.01) {
      const axis = new THREE.Vector3(this.vel.y, 0, -this.vel.x).normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(axis, (speed * dt) / this.r);
      this.spin.premultiply(q);
      this.mesh.quaternion.copy(this.spin);
    }
    this.mesh.position.set(this.pos.x, this.r + this.y, this.pos.z);
  }
}
