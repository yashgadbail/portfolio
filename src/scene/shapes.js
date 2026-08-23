/**
 * Each generator fills a Float32Array(count*3) with a point cloud
 * for one "formation". Index order matches the scroll sections:
 *   0 hero → sphere/nebula      3 achievements → rising peak
 *   1 about → galaxy           4 projects → lattice
 *   2 thoughts → torus knot     5 contact → signal waves
 */

// deterministic pseudo-random so every reload looks identical
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sphere(count, r = 2.6) {
  const rand = mulberry32(1);
  const a = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = rand(), v = rand();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    // 80% on the shell, 20% fuzzy interior
    const rr = rand() < 0.8 ? r * (0.96 + rand() * 0.08) : r * Math.cbrt(rand());
    a[i * 3] = rr * Math.sin(phi) * Math.cos(theta);
    a[i * 3 + 1] = rr * Math.sin(phi) * Math.sin(theta);
    a[i * 3 + 2] = rr * Math.cos(phi);
  }
  return a;
}

export function galaxy(count, arms = 3, radius = 4.2) {
  const rand = mulberry32(2);
  const a = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const arm = i % arms;
    const t = Math.pow(rand(), 0.6) * radius; // denser at centre
    const spin = t * 1.1;
    const armAngle = (arm / arms) * Math.PI * 2;
    const spread = (rand() - 0.5) * (0.35 + t * 0.18);
    const ang = armAngle + spin + spread;
    const x = Math.cos(ang) * t;
    const z = Math.sin(ang) * t;
    const y = (rand() - 0.5) * (0.25 + (radius - t) * 0.12);
    a[i * 3] = x;
    a[i * 3 + 1] = y * 0.9;
    a[i * 3 + 2] = z;
  }
  return a;
}

export function torusKnot(count, p = 2, q = 3, R = 2.1, r = 0.7) {
  const rand = mulberry32(3);
  const a = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = rand() * Math.PI * 2 * p;
    // torus-knot centreline
    const cx = (R + r * Math.cos((q * t) / p)) * Math.cos(t);
    const cy = (R + r * Math.cos((q * t) / p)) * Math.sin(t);
    const cz = r * Math.sin((q * t) / p);
    // thicken into a tube
    const tube = 0.32 * Math.sqrt(rand());
    const ang = rand() * Math.PI * 2;
    a[i * 3] = cx + Math.cos(ang) * tube;
    a[i * 3 + 1] = cz * 1.6 + Math.sin(ang) * tube;
    a[i * 3 + 2] = cy + Math.cos(ang + 1.2) * tube * 0.6;
  }
  return a;
}

export function peak(count, height = 5.2, base = 3.2) {
  const rand = mulberry32(4);
  const a = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // rising helix cone — a "summit"
    const h = Math.pow(rand(), 1.4); // 0 bottom → 1 top, denser at top
    const rr = base * (1 - h) * (0.2 + 0.8 * rand());
    const ang = h * Math.PI * 7 + (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 0.5;
    a[i * 3] = Math.cos(ang) * rr;
    a[i * 3 + 1] = h * height - height * 0.45;
    a[i * 3 + 2] = Math.sin(ang) * rr;
  }
  // a sharp little beacon at the top
  for (let i = 0; i < Math.floor(count * 0.015); i++) {
    const k = Math.floor(rand() * count);
    a[k * 3] = (rand() - 0.5) * 0.15;
    a[k * 3 + 1] = height * 0.55 + rand() * 0.5;
    a[k * 3 + 2] = (rand() - 0.5) * 0.15;
  }
  return a;
}

export function lattice(count, size = 3.8) {
  const rand = mulberry32(5);
  const a = new Float32Array(count * 3);
  const n = Math.max(3, Math.round(Math.cbrt(count / 4)));
  const step = size / (n - 1);
  for (let i = 0; i < count; i++) {
    // 75% on lattice nodes, 25% along edges for "wireframe" feel
    const ix = Math.floor(rand() * n), iy = Math.floor(rand() * n), iz = Math.floor(rand() * n);
    let x = ix * step - size / 2, y = iy * step - size / 2, z = iz * step - size / 2;
    if (rand() < 0.25) {
      const axis = Math.floor(rand() * 3);
      const d = rand() * step;
      if (axis === 0) x += d; else if (axis === 1) y += d; else z += d;
    }
    const jit = 0.04;
    a[i * 3] = x + (rand() - 0.5) * jit;
    a[i * 3 + 1] = y + (rand() - 0.5) * jit;
    a[i * 3 + 2] = z + (rand() - 0.5) * jit;
  }
  return a;
}

export function waves(count, size = 9) {
  const rand = mulberry32(6);
  const a = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * size;
    const z = (rand() - 0.5) * size;
    const d = Math.sqrt(x * x + z * z);
    const y = Math.sin(d * 2.2) * 0.35 * Math.exp(-d * 0.18) + Math.sin(x * 1.3) * 0.08;
    a[i * 3] = x;
    a[i * 3 + 1] = y - 0.6;
    a[i * 3 + 2] = z;
  }
  return a;
}

export function buildShapes(count) {
  return [
    sphere(count),
    galaxy(count),
    torusKnot(count),
    peak(count),
    lattice(count),
    waves(count),
  ];
}

export function randoms(count) {
  const rand = mulberry32(99);
  const a = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    a[i * 3] = rand();     // size
    a[i * 3 + 1] = rand(); // delay
    a[i * 3 + 2] = rand(); // colour mix
  }
  return a;
}
