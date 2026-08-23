import * as THREE from 'three';
import { buildingMaterial, groundMaterial, hologramMaterial, beamMaterial } from './shaders.js';
import { signTexture, radialTexture, ringTexture, NEON } from './textures.js';

export const CELL = 36;      // block + road
export const ROAD = 12;
export const BLOCK = CELL - ROAD;
export const N = 11;         // cells per side
export const EXTENT = N * CELL; // 396
export const OFFSET = EXTENT / 2;

// deterministic RNG
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** District pads — cell coords + section key */
export const DISTRICTS = [
  { key: 'about',        label: 'About',        cell: [2, 3],  color: '#ff9f43' },
  { key: 'thoughts',     label: 'Thoughts',     cell: [8, 2],  color: '#00f0ff' },
  { key: 'achievements', label: 'Achievements', cell: [9, 7],  color: '#ffe600' },
  { key: 'projects',     label: 'Work',         cell: [2, 8],  color: '#39ff88' },
  { key: 'contact',      label: 'Contact',      cell: [6, 9],  color: '#ff2d95' },
];
const SPAWN_CELL = [5, 5];

export const cellOrigin = (i) => -OFFSET + i * CELL;          // road starts here
export const blockCenter = (i) => cellOrigin(i) + ROAD + BLOCK / 2;

const SIGN_WORDS = [
  ['YASH', 'GADBAIL'], ['AI', 'MAGIC'], ['AUTOMATE', 'EVERYTHING'], ['AR / VR'], ['研究', 'RESEARCH'],
  ['ネオン', 'NEON'], ['EQUATIONS', 'WORK'], ['GATE', "'24"], ['AZURE', 'OPENAI'], ['LLM', 'AGENTS'],
  ['PUNE', '18.52°N'], ['TINKER', 'STREAM'], ['HPC'], ['VECTOR', 'DB'], ['SWARM'], ['OCR', 'GEMINI'],
  ['EMPLOYEE', 'OF THE YEAR'], ['BUILD', 'TO LEARN'], ['9.9', 'CGPA'], ['200+', 'STUDENTS'],
  ['COMPUTER', 'MAGIC'], ['NIGHT', 'CITY'], ['科技'], ['光'], ['DRIFT'], ['BOOST'],
];

export class City {
  constructor(scene) {
    this.scene = scene;
    this.rand = rng(1337);
    this.colliders = [];        // {minX,maxX,minZ,maxZ}
    this.cellColliders = new Map(); // "i,j" -> colliders[]
    this.animated = [];         // materials with uTime
    this.districts = [];        // runtime district objects
    this.traffic = [];
    this.group = new THREE.Group();
    scene.add(this.group);

    this._ground();
    this._buildings();
    this._streetLights();
    this._districts();
    this._spawnPlaza();
    this._traffic();
  }

  get spawn() {
    return new THREE.Vector3(blockCenter(SPAWN_CELL[0]), 0, blockCenter(SPAWN_CELL[1]));
  }

  isSpecial(i, j) {
    if (i === SPAWN_CELL[0] && j === SPAWN_CELL[1]) return true;
    return DISTRICTS.some((d) => d.cell[0] === i && d.cell[1] === j);
  }

  _addCollider(c) {
    this.colliders.push(c);
    const i0 = Math.floor((c.minX + OFFSET) / CELL), i1 = Math.floor((c.maxX + OFFSET) / CELL);
    const j0 = Math.floor((c.minZ + OFFSET) / CELL), j1 = Math.floor((c.maxZ + OFFSET) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = `${i},${j}`;
      if (!this.cellColliders.has(k)) this.cellColliders.set(k, []);
      this.cellColliders.get(k).push(c);
    }
  }

  /** colliders near a world position (3x3 cells) */
  nearby(x, z) {
    const ci = Math.floor((x + OFFSET) / CELL), cj = Math.floor((z + OFFSET) / CELL);
    const out = [];
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const a = this.cellColliders.get(`${i},${j}`);
      if (a) out.push(...a);
    }
    return out;
  }

  _ground() {
    const size = EXTENT + 200;
    const geo = new THREE.PlaneGeometry(size, size, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.groundMat = groundMaterial({ cell: CELL, road: ROAD, offset: OFFSET });
    this.animated.push(this.groundMat);
    const ground = new THREE.Mesh(geo, this.groundMat);
    ground.position.y = 0;
    this.group.add(ground);
  }

  _buildings() {
    const rand = this.rand;
    const specs = []; // {x,z,w,d,h,color}
    const center = (N - 1) / 2;

    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (this.isSpecial(i, j)) continue;
      const bx = cellOrigin(i) + ROAD, bz = cellOrigin(j) + ROAD; // block origin
      const distC = Math.hypot(i - center, j - center) / center; // 0 centre → 1 edge
      const tallBonus = (1 - distC) * 55;
      const layout = rand();
      const margin = 1.6;
      const sub = [];
      if (layout < 0.22) sub.push([0, 0, 1, 1]);
      else if (layout < 0.55) {
        if (rand() < 0.5) sub.push([0, 0, 0.5, 1], [0.5, 0, 0.5, 1]);
        else sub.push([0, 0, 1, 0.5], [0, 0.5, 1, 0.5]);
      } else sub.push([0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]);

      for (const [fx, fz, fw, fd] of sub) {
        if (rand() < 0.08) continue; // occasional empty lot
        const w = fw * BLOCK - margin * 2, d = fd * BLOCK - margin * 2;
        const x = bx + fx * BLOCK + margin + w / 2, z = bz + fz * BLOCK + margin + d / 2;
        const h = 10 + rand() * 26 + tallBonus * (0.4 + rand() * 0.8);
        const color = NEON[Math.floor(rand() * NEON.length)];
        specs.push({ x, z, w, d, h, color });
        this._addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
        // setback tower on top
        if (h > 30 && rand() < 0.5) {
          const w2 = w * (0.45 + rand() * 0.3), d2 = d * (0.45 + rand() * 0.3);
          specs.push({ x: x + (rand() - 0.5) * (w - w2) * 0.6, z: z + (rand() - 0.5) * (d - d2) * 0.6, w: w2, d: d2, h: h + 8 + rand() * 30, color });
        }
        // antenna spire
        if (h > 55 && rand() < 0.5) {
          specs.push({ x, z, w: 0.8, d: 0.8, h: h + 40 + rand() * 25, color });
        }
      }
    }

    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    this.buildingMat = buildingMaterial();
    this.animated.push(this.buildingMat);
    const mesh = new THREE.InstancedMesh(geo, this.buildingMat, specs.length);
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    specs.forEach((s, k) => {
      m.makeScale(s.w, s.h, s.d);
      m.setPosition(s.x, 0, s.z);
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, col.set(s.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.buildingSpecs = specs;

    this._billboards(specs);
  }

  _billboards(specs) {
    const rand = this.rand;
    const candidates = specs.filter((s) => s.w > 6 && s.h > 18);
    const count = Math.min(90, candidates.length);
    this.signs = [];
    const pickedTex = SIGN_WORDS.map((lines, i) =>
      signTexture({ lines, color: NEON[i % NEON.length] })
    );
    for (let k = 0; k < count; k++) {
      const s = candidates[Math.floor(rand() * candidates.length)];
      const texIdx = Math.floor(rand() * pickedTex.length);
      const tex = pickedTex[texIdx];
      const color = NEON[texIdx % NEON.length];
      const face = Math.floor(rand() * 4); // 0 +x, 1 -x, 2 +z, 3 -z
      const wFace = face < 2 ? s.d : s.w;
      const sw = Math.min(wFace * 0.8, 6 + rand() * 8);
      const sh = sw * 0.5;
      const y = 6 + rand() * (s.h - sh - 8);
      const holo = rand() < 0.35;
      const mat = holo
        ? hologramMaterial(tex, color, 0.9)
        : new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide });
      if (holo) this.animated.push(mat);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
      const off = holo ? 1.2 : 0.08;
      if (face === 0) { plane.position.set(s.x + s.w / 2 + off, y + sh / 2, s.z); plane.rotation.y = Math.PI / 2; }
      if (face === 1) { plane.position.set(s.x - s.w / 2 - off, y + sh / 2, s.z); plane.rotation.y = -Math.PI / 2; }
      if (face === 2) { plane.position.set(s.x, y + sh / 2, s.z + s.d / 2 + off); }
      if (face === 3) { plane.position.set(s.x, y + sh / 2, s.z - s.d / 2 - off); plane.rotation.y = Math.PI; }
      this.group.add(plane);
      this.signs.push(plane);
    }
  }

  _streetLights() {
    // neon posts along road edges
    const rand = this.rand;
    const positions = [];
    for (let i = 0; i <= N; i++) {
      const x0 = cellOrigin(i);
      for (let z = -OFFSET + 6; z < OFFSET; z += 18) {
        if (rand() < 0.5) positions.push([x0 - 0.5, z, 0]);
        else positions.push([x0 + ROAD + 0.5, z, 0]);
      }
      for (let x = -OFFSET + 6; x < OFFSET; x += 18) {
        if (rand() < 0.5) positions.push([x, x0 - 0.5, 1]);
        else positions.push([x, x0 + ROAD + 0.5, 1]);
      }
    }
    const geo = new THREE.BoxGeometry(0.18, 5, 0.18);
    geo.translate(0, 2.5, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const mesh = new THREE.InstancedMesh(geo, mat, positions.length);
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    positions.forEach((p, k) => {
      m.makeTranslation(p[0], 0, p[1]);
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, c.set(p[2] ? '#ff2d95' : '#00f0ff').multiplyScalar(0.9));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    this.group.add(mesh);
  }

  _districts() {
    for (const d of DISTRICTS) {
      const x = blockCenter(d.cell[0]), z = blockCenter(d.cell[1]);
      const g = new THREE.Group();
      g.position.set(x, 0, z);

      // landing pad ring
      const ring = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 16),
        new THREE.MeshBasicMaterial({ map: ringTexture(d.color), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      g.add(ring);
      // glow pool
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(22, 22),
        new THREE.MeshBasicMaterial({ map: radialTexture(d.color), transparent: true, depthWrite: false, opacity: 0.35, blending: THREE.AdditiveBlending })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.03;
      g.add(pool);

      // light beam
      const beamMat = beamMaterial(d.color);
      this.animated.push(beamMat);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.8, 90, 16, 1, true), beamMat);
      beam.position.y = 45;
      g.add(beam);

      // hologram sign
      const tex = signTexture({ lines: [d.label.toUpperCase(), 'DISTRICT'], color: d.color, width: 640, height: 256 });
      const holoMat = hologramMaterial(tex, d.color, 1);
      this.animated.push(holoMat);
      const holo = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.6), holoMat);
      holo.position.y = 9;
      g.add(holo);

      // four neon pylons at plaza corners
      const pylGeo = new THREE.BoxGeometry(0.6, 7, 0.6);
      pylGeo.translate(0, 3.5, 0);
      const pylMat = new THREE.MeshBasicMaterial({ color: d.color, toneMapped: false });
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = new THREE.Mesh(pylGeo, pylMat);
        p.position.set(sx * (BLOCK / 2 - 1.2), 0, sz * (BLOCK / 2 - 1.2));
        g.add(p);
        this._addCollider({ minX: x + sx * (BLOCK / 2 - 1.2) - 0.4, maxX: x + sx * (BLOCK / 2 - 1.2) + 0.4, minZ: z + sz * (BLOCK / 2 - 1.2) - 0.4, maxZ: z + sz * (BLOCK / 2 - 1.2) + 0.4, h: 7 });
      }

      this.group.add(g);
      this.districts.push({ ...d, x, z, group: g, ring, holo, beamMat, radius: 7.5, visited: false });
    }
  }

  _spawnPlaza() {
    const x = blockCenter(SPAWN_CELL[0]), z = blockCenter(SPAWN_CELL[1]);
    const tex = signTexture({ lines: ['YASH GADBAIL', 'NEON DISTRICT // DRIVE TO EXPLORE'], color: '#00f0ff', width: 1024, height: 320 });
    const mat = hologramMaterial(tex, '#00f0ff', 1);
    this.animated.push(mat);
    const holo = new THREE.Mesh(new THREE.PlaneGeometry(22, 6.9), mat);
    holo.position.set(x, 12, z - 10);
    this.group.add(holo);
    this.spawnHolo = holo;
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 26),
      new THREE.MeshBasicMaterial({ map: radialTexture('#7c5cff'), transparent: true, depthWrite: false, opacity: 0.14, blending: THREE.AdditiveBlending })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.03, z);
    this.group.add(pool);
  }

  _traffic() {
    // flying cars: glowing streaks on lanes above the roads
    const rand = this.rand;
    const count = 40;
    const geo = new THREE.BoxGeometry(3.2, 0.35, 1.1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const alongX = rand() < 0.5;
      const lane = Math.floor(rand() * (N + 1));
      const laneCoord = cellOrigin(lane) + ROAD / 2 + (rand() - 0.5) * 4;
      this.traffic.push({
        alongX,
        laneCoord,
        pos: -OFFSET + rand() * EXTENT,
        y: 35 + rand() * 45,
        speed: (18 + rand() * 22) * (rand() < 0.5 ? 1 : -1),
      });
      mesh.setColorAt(k, c.set(rand() < 0.5 ? '#ff5c5c' : '#ffffff'));
    }
    mesh.instanceColor.needsUpdate = true;
    this.trafficMesh = mesh;
    this.group.add(mesh);
  }

  update(t, dt, carPos) {
    for (const m of this.animated) m.uniforms.uTime.value = t;
    this.groundMat.uniforms.uCar.value.copy(carPos);

    // districts: spin rings, face holo to player
    for (const d of this.districts) {
      d.ring.rotation.z = t * 0.25;
      const dd = Math.hypot(carPos.x - d.x, carPos.z - d.z);
      d.beamMat.uniforms.uFade.value = THREE.MathUtils.smoothstep(dd, 4, 22) * 0.9 + 0.1;
      d.holo.lookAt(carPos.x, d.holo.position.y + d.group.position.y, carPos.z);
      d.holo.position.y = 9 + Math.sin(t * 1.5 + d.x) * 0.3;
    }
    if (this.spawnHolo) this.spawnHolo.lookAt(carPos.x, this.spawnHolo.position.y, carPos.z);

    // traffic
    const m = new THREE.Matrix4();
    this.traffic.forEach((tr, k) => {
      tr.pos += tr.speed * dt;
      if (tr.pos > OFFSET + 20) tr.pos = -OFFSET - 20;
      if (tr.pos < -OFFSET - 20) tr.pos = OFFSET + 20;
      if (tr.alongX) {
        m.makeRotationY(0);
        m.setPosition(tr.pos, tr.y, tr.laneCoord);
      } else {
        m.makeRotationY(Math.PI / 2);
        m.setPosition(tr.laneCoord, tr.y, tr.pos);
      }
      this.trafficMesh.setMatrixAt(k, m);
    });
    this.trafficMesh.instanceMatrix.needsUpdate = true;
  }
}
