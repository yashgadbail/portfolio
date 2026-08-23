import * as THREE from 'three';

/** Smooth chase camera with speed-based FOV, shake, and building avoidance. */
export class CameraRig {
  constructor(camera, city) {
    this.camera = camera;
    this.city = city;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.shake = 0;
    this.baseFov = 62;
    this.mode = 'chase'; // chase | orbit (intro)
    this.orbitT = 0;
  }

  snapTo(vehicle) {
    const f = vehicle.forward;
    this.pos.set(vehicle.pos.x - f.x * 9, 4, vehicle.pos.z - f.z * 9);
    this.look.set(vehicle.pos.x, 1.2, vehicle.pos.z);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
  }

  update(dt, vehicle, t) {
    const f = vehicle.forward;
    const speed = vehicle.vel.length();
    const sf = THREE.MathUtils.clamp(speed / 42, 0, 1.5);

    let targetPos, targetLook;
    if (this.mode === 'orbit') {
      this.orbitT += dt;
      const a = this.orbitT * 0.25;
      targetPos = new THREE.Vector3(vehicle.pos.x + Math.sin(a) * 16, 6 + Math.sin(this.orbitT * 0.5) * 1.5, vehicle.pos.z + Math.cos(a) * 16);
      targetLook = new THREE.Vector3(vehicle.pos.x, 3, vehicle.pos.z);
    } else {
      const dist = 9.5 + sf * 3.5;
      const height = 4.2 + sf * 1.2;
      targetPos = new THREE.Vector3(vehicle.pos.x - f.x * dist, height, vehicle.pos.z - f.z * dist);
      targetLook = new THREE.Vector3(vehicle.pos.x + f.x * 6, 1.0 + sf * 0.4, vehicle.pos.z + f.z * 6);
      // keep the camera out of buildings: walk from car towards target and stop at the first collider
      const near = this.city.nearby(vehicle.pos.x, vehicle.pos.z);
      const from = new THREE.Vector3(vehicle.pos.x, 1.5, vehicle.pos.z);
      const dir = targetPos.clone().sub(from);
      const len = dir.length();
      dir.normalize();
      let tHit = len;
      for (const c of near) {
        if (c.h < height) continue;
        const th = rayAABB(from, dir, c);
        if (th !== null && th < tHit) tHit = th;
      }
      if (tHit < len) {
        targetPos.copy(from).addScaledVector(dir, Math.max(2.5, tHit - 1.0));
        targetPos.y = Math.max(targetPos.y, 2.5);
      }
    }

    const k = 1 - Math.pow(0.001, dt);  // frame-rate independent smoothing
    this.pos.lerp(targetPos, k * 0.9);
    this.look.lerp(targetLook, k);

    // shake: collisions + boost rumble
    this.shake = Math.max(this.shake * 0.9, vehicle.collided * 0.6);
    const rumble = vehicle.boosting ? 0.04 : 0;
    const sx = (Math.random() - 0.5) * (this.shake + rumble);
    const sy = (Math.random() - 0.5) * (this.shake + rumble);

    this.camera.position.set(this.pos.x + sx, this.pos.y + sy, this.pos.z + sx);
    this.camera.lookAt(this.look);
    const targetFov = this.baseFov + sf * 10 + (vehicle.boosting ? 6 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 4);
    this.camera.updateProjectionMatrix();
  }
}

/** ray vs 2D AABB (XZ) extruded to height h; returns t or null */
function rayAABB(o, d, c) {
  let tmin = -Infinity, tmax = Infinity;
  const axes = [['x', c.minX, c.maxX], ['z', c.minZ, c.maxZ], ['y', 0, c.h]];
  for (const [ax, lo, hi] of axes) {
    const dd = d[ax], oo = o[ax];
    if (Math.abs(dd) < 1e-6) { if (oo < lo || oo > hi) return null; continue; }
    let t1 = (lo - oo) / dd, t2 = (hi - oo) / dd;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmax < 0 ? null : Math.max(tmin, 0);
}
