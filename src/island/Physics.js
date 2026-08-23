import * as THREE from 'three';

/**
 * Tiny 2D (XZ) collision world: static circles + AABBs, plus a rounded-rect
 * island boundary. Dynamic bodies are circles.
 */
export class Physics {
  constructor() {
    this.circles = []; // {x,z,r,tag,ref}
    this.boxes = [];   // {minX,maxX,minZ,maxZ,tag,ref}
    this.island = { hw: 32, hd: 23, r: 14 }; // half width/depth, corner radius
    this.extras = [];  // additional walkable rounded rects {cx,cz,hw,hd,r} (bridge, far bank)
    this.room = null; // {cx, cz, hw, hd} when indoors
  }

  _rrect(x, z, cx, cz, hw, hd, r) {
    const qx = Math.abs(x - cx) - (hw - r), qz = Math.abs(z - cz) - (hd - r);
    const ox = Math.max(qx, 0), oz = Math.max(qz, 0);
    return Math.hypot(ox, oz) + Math.min(Math.max(qx, qz), 0) - r;
  }

  setRoom(room) { this.room = room; }

  /** signed distance to the active boundary (negative inside) */
  boundarySDF(x, z) {
    if (this.room) {
      const qx = Math.abs(x - this.room.cx) - this.room.hw, qz = Math.abs(z - this.room.cz) - this.room.hd;
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
    }
    return this.islandSDF(x, z);
  }

  addCircle(x, z, r, tag = 'static', ref = null) { const c = { x, z, r, tag, ref }; this.circles.push(c); return c; }
  addBox(cx, cz, w, d, tag = 'static', ref = null) {
    const b = { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, tag, ref };
    this.boxes.push(b);
    return b;
  }

  /** signed distance to the walkable land (island ∪ bridge ∪ bank); negative inside */
  islandSDF(x, z) {
    const { hw, hd, r } = this.island;
    let d = this._rrect(x, z, 0, 0, hw, hd, r);
    for (const e of this.extras) d = Math.min(d, this._rrect(x, z, e.cx, e.cz, e.hw, e.hd, e.r));
    return d;
  }

  /**
   * Resolve a circle body {pos:Vector3, vel:Vector2|null, r} against statics + boundary.
   * Returns { hit:boolean, normal:Vector2|null, ref }.
   */
  resolve(body, { bounce = 0, margin = 0.8, skip = null, boundary = 'auto' } = {}) {
    const sdf = boundary === 'island' ? (x, z) => this.islandSDF(x, z) : (x, z) => this.boundarySDF(x, z);
    let hit = false, normal = null, ref = null;
    const p = body.pos, r = body.r;

    // static circles
    for (const c of this.circles) {
      if (c === skip || c.ref === skip) continue;
      let dx = p.x - c.x, dz = p.z - c.z;
      let d = Math.hypot(dx, dz);
      const min = r + c.r;
      if (d < min) {
        if (d < 1e-5) { dx = 1; dz = 0; d = 1; }
        dx /= d; dz /= d;
        p.x = c.x + dx * min; p.z = c.z + dz * min;
        hit = true; normal = new THREE.Vector2(dx, dz); ref = c.ref;
        if (body.vel) this._bounce(body.vel, dx, dz, bounce);
      }
    }
    // boxes
    for (const b of this.boxes) {
      if (b === skip || b.ref === skip) continue;
      const cx = THREE.MathUtils.clamp(p.x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(p.z, b.minZ, b.maxZ);
      let dx = p.x - cx, dz = p.z - cz;
      let d = Math.hypot(dx, dz);
      if (d < r) {
        if (d < 1e-5) {
          const pl = p.x - b.minX, pr = b.maxX - p.x, pt = p.z - b.minZ, pb = b.maxZ - p.z;
          const m = Math.min(pl, pr, pt, pb);
          if (m === pl) { dx = -1; dz = 0; } else if (m === pr) { dx = 1; dz = 0; } else if (m === pt) { dx = 0; dz = -1; } else { dx = 0; dz = 1; }
          d = -m;
        } else { dx /= d; dz /= d; }
        const push = r - d;
        p.x += dx * push; p.z += dz * push;
        hit = true; normal = new THREE.Vector2(dx, dz); ref = b.ref;
        if (body.vel) this._bounce(body.vel, dx, dz, bounce);
      }
    }
    // boundary (island edge or room walls)
    const sd = sdf(p.x, p.z);
    if (sd > -margin) {
      // gradient by finite difference
      const e = 0.05;
      let gx = sdf(p.x + e, p.z) - sdf(p.x - e, p.z);
      let gz = sdf(p.x, p.z + e) - sdf(p.x, p.z - e);
      const gl = Math.hypot(gx, gz) || 1;
      gx /= gl; gz /= gl;
      const push = sd + margin;
      p.x -= gx * push; p.z -= gz * push;
      hit = true; normal = new THREE.Vector2(-gx, -gz); ref = 'edge';
      if (body.vel) this._bounce(body.vel, -gx, -gz, bounce);
    }
    return { hit, normal, ref };
  }

  _bounce(vel, nx, nz, bounce) {
    const vn = vel.x * nx + vel.y * nz;
    if (vn < 0) {
      vel.x -= (1 + bounce) * vn * nx;
      vel.y -= (1 + bounce) * vn * nz;
    }
  }
}
