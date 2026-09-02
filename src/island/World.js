import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Physics } from './Physics.js';
import { Player } from './Player.js';
import { Duck } from './Duck.js';
import { Ball } from './Ball.js';
import { toon } from './materials.js';
import * as P from './Island.js';
import { buildInterior, updateInterior, ROOM } from './Interior.js';
import * as SF from './SciFi.js';
import { memories, films } from '../content.js';
import { Life } from './Life.js';
import { Npc } from './Npc.js';

/* ───────────── shaders */
const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const SKY_FRAG = /* glsl */ `
  uniform float uNight; uniform float uTime; varying vec3 vDir;
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  void main(){
    float h = clamp(vDir.y, -1.0, 1.0);
    vec3 dayTop = vec3(0.32, 0.58, 0.95), dayHor = vec3(0.78, 0.88, 0.98), dayBot = vec3(0.62, 0.78, 0.95);
    vec3 nightTop = vec3(0.03, 0.04, 0.12), nightHor = vec3(0.18, 0.12, 0.30), nightBot = vec3(0.08, 0.07, 0.16);
    vec3 top = mix(dayTop, nightTop, uNight), hor = mix(dayHor, nightHor, uNight), bot = mix(dayBot, nightBot, uNight);
    vec3 col = h > 0.0 ? mix(hor, top, pow(h, 0.6)) : mix(hor, bot, pow(-h, 0.5));
    vec3 sunDir = normalize(vec3(0.5, 0.55, -0.6));
    float sd = dot(vDir, sunDir);
    col += vec3(1.0, 0.95, 0.7) * smoothstep(0.9975, 0.9995, sd) * (1.0 - uNight);
    vec3 moonDir = normalize(vec3(-0.5, 0.5, 0.6));
    float md = dot(vDir, moonDir);
    col += vec3(0.95, 0.95, 1.0) * smoothstep(0.9975, 0.9992, md) * uNight;
    vec2 sp = vDir.xz / (abs(vDir.y) + 0.2) * 40.0;
    float s = step(0.996, hash(floor(sp))) * smoothstep(0.05, 0.4, h);
    col += s * uNight * (0.5 + 0.5 * sin(uTime * 3.0 + hash(floor(sp)) * 20.0));
    gl_FragColor = vec4(col, 1.0);
  }
`;
// river water: ripples + foam where water meets land
const WATER_VERT = /* glsl */ `
  uniform float uTime; varying vec3 vWorld;
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.0);
    wp.y += sin(wp.x * 1.6 + uTime * 1.4) * 0.03 + cos(wp.z * 1.9 + uTime * 1.1) * 0.03;
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const WATER_FRAG = /* glsl */ `
  uniform float uTime; uniform float uNight; uniform vec3 uColor; uniform vec3 uDeep;
  uniform vec4 uIsland;  // hw, hd, r
  uniform vec4 uBank;    // cx, cz, hw, hd
  uniform vec4 uBridge;  // cx, cz, hw, hd
  uniform float uInvert; // 1 for ponds (water inside the shape)
  uniform vec2 uCenter;
  varying vec3 vWorld;
  float rrect(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  void main(){
    vec2 p = vWorld.xz - uCenter;
    float d = rrect(p, uIsland.xy, uIsland.z);
    d = min(d, rrect(p - uBank.xy, uBank.zw, 1.5));
    d = min(d, rrect(p - uBridge.xy, uBridge.zw, 0.4));
    if (uInvert > 0.5) d = -d;
    float n = vnoise(p * 0.8 + uTime * 0.25) * 0.6 + vnoise(p * 2.1 - uTime * 0.2) * 0.4;
    vec3 col = mix(uDeep, uColor, smoothstep(0.0, 6.0, d));
    col += vec3(0.22) * smoothstep(0.62, 0.78, n) * 0.6;
    float foam = smoothstep(1.2, 0.2, d + sin(p.x * 2.0 + p.y * 1.3 + uTime * 2.0) * 0.2);
    foam = max(foam, smoothstep(0.3, 0.15, abs(d - 1.6 - sin(uTime * 1.5 + p.x) * 0.15)) * 0.22);
    col = mix(col, vec3(1.0), foam * 0.9);
    col = mix(col, col * vec3(0.35, 0.4, 0.7), uNight);
    gl_FragColor = vec4(col, 0.94);
  }
`;
// final grade: vignette + soft saturation + tiny warm tint
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uNight: { value: 0 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uNight; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, 1.12);
      c.rgb *= vec3(1.02, 1.0, 0.97);
      vec2 q = vUv - 0.5; float v = 1.0 - smoothstep(0.35, 0.95, dot(q, q) * 1.9) * (0.35 + uNight * 0.25);
      c.rgb *= v;
      gl_FragColor = c;
    }`,
};

export class World {
  constructor(canvas, { quality = 'high' } = {}) {
    this.canvas = canvas;
    this.quality = quality;
    this.timer = new THREE.Timer();
    this.t = 0;
    this.night = 0;
    this.nightTarget = 0;
    this.cineT = -1;
    this.shot = null;
    this.interactables = [];
    this.lanterns = [];
    this.zoom = 1.45;
    this.camYaw = 0;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.inside = false;
    this.intro = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'high', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality === 'high' ? 1.75 : 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xcfe4f7, 90, 230);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
    this.baseFov = 36;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    this.physics = new Physics();
    this.physics.island = { hw: 20, hd: 14, r: 6 };
    // bridge strip overlaps deep into both banks so the union never pinches
    this.physics.extras = [{ cx: 0, cz: 16, hw: 1.7, hd: 9.0, r: 0.3 }, { cx: 0, cz: 24, hw: 6, hd: 3.5, r: 2 }];

    this._lights();
    this._sky();
    this._island();
    this._actors();
    this._post();
    this._applyNight(0);
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this._updateCamera(1, true);
  }

  _lights() {
    this.hemi = new THREE.HemisphereLight(0xbfe3ff, 0x8fbf6a, 0.55);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 1.9);
    this.sun.position.set(18, 40, 16);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    const size = this.quality === 'high' ? 2048 : 1024;
    s.mapSize.set(size, size);
    s.camera.near = 5; s.camera.far = 120;
    s.camera.left = -34; s.camera.right = 34; s.camera.top = 30; s.camera.bottom = -30;
    s.bias = -0.0004; s.normalBias = 0.03; s.radius = 3;
    this.scene.add(this.sun, this.sun.target);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.12);
    this.scene.add(this.ambient);
  }

  _sky() {
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uNight: { value: 0 }, uTime: { value: 0 } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, fog: false });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), this.skyMat));
    // a ringed planet that fades in at night
    const planet = new THREE.Group();
    const pm = new THREE.MeshBasicMaterial({ color: 0xc9b8ff, transparent: true, opacity: 0, fog: false });
    const rm = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), pm);
    const ringP = new THREE.Mesh(new THREE.RingGeometry(12, 17, 40), rm);
    ringP.rotation.x = Math.PI / 2.6;
    planet.add(ball, ringP);
    planet.position.set(-95, 62, -140);
    this.scene.add(planet);
    this.planet = { pm, rm, g: planet };
    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      const c = P.cloud();
      const a = (i / 12) * Math.PI * 2;
      const rad = 60 + Math.random() * 40;
      c.position.set(Math.cos(a) * rad, 26 + Math.random() * 10, Math.sin(a) * rad);
      c.scale.setScalar(1.4 + Math.random() * 1.6);
      c.userData.speed = 0.3 + Math.random() * 0.5;
      this.scene.add(c);
      this.clouds.push(c);
    }
  }

  _post() {
    const w = window.innerWidth, h = window.innerHeight;
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.quality === 'high' ? 4 : 0 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (this.quality === 'high') {
      this.gtao = new GTAOPass(this.scene, this.camera, w, h);
      this.gtao.output = GTAOPass.OUTPUT.Default;
      this.gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1, thickness: 1, scale: 1.3, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
      this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 12 });
      this.gtao.blendIntensity = 1.0;
      this.composer.addPass(this.gtao);
    }
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    // sprites / points / additive holograms must not write into the AO depth+normal passes
    // (they'd be treated as solid quads and leave dark blobs) — hide them whenever an override material is active
    const soft = [];
    this.scene.traverse((o) => { if (o.isSprite || o.isPoints || (o.material && o.material.blending === THREE.AdditiveBlending)) soft.push(o); });
    this.softObjects = soft;
    this.scene.onBeforeRender = (renderer, scene) => {
      const hide = !!scene.overrideMaterial;
      for (const o of this.softObjects) { if (hide) { o.userData._vis = o.visible; o.visible = false; } else if (o.userData._vis !== undefined) { o.visible = o.userData._vis; o.userData._vis = undefined; } }
    };
  }

  /* ───────────── layout */
  _island() {
    const ph = this.physics;
    const { hw, hd, r } = ph.island;
    this._occ = [];
    const occupy = (x, z, rad) => this._occ.push({ x, z, r: rad });
    this._occupied = (x, z) => this._occ.some((o) => Math.hypot(o.x - x, o.z - z) < o.r);
    const inside = (x, z) => ph.islandSDF(x, z) < -1.2 && !this._occupied(x, z);
    const place = (obj, x, z, rotY = 0, tag = 'static') => {
      obj.position.set(x, 0, z);
      obj.rotation.y = rotY;
      this.scene.add(obj);
      if (obj.userData.collider) { ph.addCircle(x, z, obj.userData.collider.r, tag, obj); occupy(x, z, obj.userData.collider.r + 0.9); }
      if (obj.userData.box) {
        const swap = Math.abs(Math.sin(rotY)) > 0.7;
        const bw = swap ? obj.userData.box.d : obj.userData.box.w, bd = swap ? obj.userData.box.w : obj.userData.box.d;
        ph.addBox(x, z, bw, bd, tag, obj); occupy(x, z, Math.max(bw, bd) / 2 + 1.0);
      }
      return obj;
    };

    // ground platforms: island + far bank, bridge across the river
    this.scene.add(P.platform(hw * 2, hd * 2, r, { height: 2.4 }));
    const bank = P.platform(12, 7, 2, { height: 2.4 }); bank.position.set(0, 0, 24); this.scene.add(bank);
    const br = P.bridge(9, 3.4); br.position.set(0, 0, 17.5); this.scene.add(br);
    this._water();
    this._frame();

    // south lawn of the cinema islet — clear of the screen so the player is visible on arrival
    this.spawn = new THREE.Vector3(-1.6, 0, 25.6);
    occupy(0, 23, 3); occupy(0, 17.5, 3); occupy(0, 13, 2);

    // house (north-centre)
    this.house = place(P.house(), 0, -7.5, 0);
    this.doorPos = new THREE.Vector3(0, 0, -7.5 + 3.4 + 1.6);
    this.addInteract('enter', 'Front door — go inside', this.doorPos, 2.2);
    // paths
    this.scene.add(P.path([[0, 13.5], [0, 8], [0.2, 2], [0, -2.6]], 1.9));
    this.scene.add(P.path([[0, 8.5], [-4, 7], [-8, 6.5]], 1.3));
    this.scene.add(P.path([[0.2, 4], [4.5, 4.5], [8, 2]], 1.3));
    place(P.sign("Yash's"), 2.3, 11.5, -0.2);

    // picnic table (sit & read)
    place(P.picnicTable(), -6.5, 3.5, 0.1);
    this.addInteract('picnic', 'Picnic table — sit & read', new THREE.Vector3(-6.5, 0, 5.4), 1.8, null, null, { sit: { x: -6.5, z: 4.55, y: 0.45, heading: Math.PI } });
    // pond with stone ring
    place(P.pond(2.6, 2.2), 7.5, 2.5);
    this.pondPos = { x: 7.5, z: 2.5, rx: 2.6, rz: 2.2 };
    this._pondWater();
    for (let i = 0; i < 4; i++) { const lp = P.lilyPad(0.9 + Math.random() * 0.4); const a = Math.random() * 6.28, rr = 0.3 + Math.random() * 0.5; lp.position.set(7.5 + Math.cos(a) * 2.6 * rr, 0.1, 2.5 + Math.sin(a) * 2.2 * rr); this.scene.add(lp); }
    for (let i = 0; i < 3; i++) { const rd = P.reed(); const a = 0.6 + i * 1.2; rd.position.set(7.5 + Math.cos(a) * 3.3, 0, 2.5 + Math.sin(a) * 2.9); this.scene.add(rd); }
    // mailbox → contact
    this.mailbox = place(P.mailbox(), 2.6, 5.2, -0.3);
    this.addInteract('contact', 'Mailbox — Contact', new THREE.Vector3(2.6, 0, 5.2), 1.9);
    // trophy stump → achievements
    this.trophy = place(P.trophyStump(), 14.5, 4.5, 0.3);
    this.addInteract('achievements', 'Trophy stump — Achievements', new THREE.Vector3(14.5, 0, 4.5), 2.6);
    // campfire → thoughts
    this.fire = place(P.campfire(), -13.5, 5.5, 0);
    this.addInteract('thoughts', 'Campfire — Thoughts', new THREE.Vector3(-13.5, 0, 5.5), 3.2);
    // decor
    this.clock = place(P.clockTower(), -9.5, -9.5, 0.3);
    this.well = place(P.well(), 9.5, -9, -0.2);
    this.addInteract('wishes', 'Wishing well — make a wish', new THREE.Vector3(9.5, 0, -9), 2.2);
    place(P.barrel(), -7.5, -11.5, 0.4);
    place(P.barrel(), -6.6, -11.2, 1.2);
    for (const [x, z] of [[-8.2, -1.5], [12, -4.5], [5.2, 8.2], [-15, -2], [16.5, -7]]) { const ap = P.apple(0.9 + Math.random() * 0.3); ap.position.set(x, 0, z); this.scene.add(ap); }
    place(P.stump(1.0), -12.5, -4.5, 0.5);
    place(P.bench(), 6.0, 9.5, 0.2);
    place(P.bench(), -2.8, -1.0, Math.PI + 0.25);
    this.addInteract('bench', 'Bench — sit', new THREE.Vector3(6.0, 0, 10.3), 1.5, null, null, { sit: { x: 6.0, z: 9.55, y: 0.45, heading: Math.PI } });
    // lanterns (one toggles day/night)
    this.lamp = place(P.lantern(), 1.6, 8.8, 0);
    this.lanterns.push(this.lamp);
    // two real lights for the path lanterns near the spawn (the rest glow emissively)
    this.lanternLights = [];
    for (const [x, z] of [[1.6, 8.8], [-1.7, 8.8]]) { const l = new THREE.PointLight(0xffc46b, 0, 7, 1.8); l.position.set(x, 1.7, z); this.scene.add(l); this.lanternLights.push(l); }
    this.addInteract('lamp', 'Lantern — toggle day / night', new THREE.Vector3(1.6, 0, 8.8), 1.8, () => this.toggleNight());
    for (const [x, z] of [[-1.7, 8.8], [-1.7, 1.5], [1.7, 1.5], [-4.2, -3.5], [5.2, -3.2], [-10, 0.5], [10.5, 0.3], [-14, 10.5], [14, 10.5], [-2.2, 14.6], [2.2, 14.6], [-2.2, 20.4], [2.2, 20.4], [-18, -8], [18, -8]]) {
      this.lanterns.push(place(P.lantern(), x, z, 0));
    }
    // fences
    place(P.fence(9), -9.5, 12.2, 0);
    place(P.fence(9), 9.5, 12.2, 0);
    place(P.fence(6), -16.5, 8, Math.PI / 2);
    place(P.fence(6), 16.5, 8, Math.PI / 2);
    place(P.fence(5), -12.5, -12, 0);
    // hedges + bushes
    for (const [x, z, w, ry] of [[-12, 11, 2.2, 0], [12, 11, 2.2, 0], [-5.5, -11.5, 2.0, 0], [5.8, -12, 2.2, 0]]) place(P.hedge(w, 1.1, 1.1), x, z, ry);
    this._scifi(place);
    for (let i = 0; i < 14; i++) {
      const x = (Math.random() - 0.5) * 38, z = (Math.random() - 0.5) * 26;
      if (ph.islandSDF(x, z) < -1.6 && !this._occupied(x, z)) { const b = P.bush(0.8 + Math.random() * 0.5); b.position.set(x, 0, z); this.scene.add(b); occupy(x, z, 0.9); }
    }
    // trees around the edge + a few inside
    const spots = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.1;
      const x = Math.cos(a) * (hw - 2.2), z = Math.sin(a) * (hd - 2.2);
      if (z > 10 && Math.abs(x) < 5) continue;
      if (ph.islandSDF(x, z) < -1.4 && !this._occupied(x, z)) spots.push([x, z]);
    }
    spots.push([-11.5, -5.5], [12.5, -7.5], [-17, 4], [17, 1.5]);
    spots.forEach(([x, z], i) => { if (!this._occupied(x, z)) place(P.tree(i % 3, 0.85 + Math.random() * 0.4), x, z, Math.random() * Math.PI); });
    place(P.tree(0, 0.9), 4.6, 25, 1.2);
    // flowers + grass
    this.scene.add(P.daisies(this.quality === 'high' ? 110 : 60, inside));
    this.scene.add(P.grassTufts(this.quality === 'high' ? 260 : 130, inside));
  }

  /* ───────────── sci-fi garden + movie easter eggs */
  _scifi(place) {
    const S = { holos: [], teleporters: [], drones: [] };
    this.sf = S;
    const egg = (id, label, pos, radius, line, extra = {}) => this.addInteract('egg:' + id, label, pos, radius, null, extra.posFn || null, { line, ...extra });

    // rocket pad (launchable)
    S.rocketPad = place(SF.rocketPad(), -15.5, -8.5, 0);
    egg('rocket', 'Launch pad — press to launch', new THREE.Vector3(-15.5, 0, -8.5), 3.0, 'T-minus 3… 2… 1. Science the heck out of it. 🚀', { rocket: true });
    // teleporters (garden ↔ far bank)
    const tpA = place(SF.teleporter('#5ff0ff'), 16.5, -9.5, 0); S.teleporters.push(tpA); S.holos.push(...tpA.userData.holo);
    const tpB = place(SF.teleporter('#ff7bb8'), -4.2, 23.5, 0); S.teleporters.push(tpB); S.holos.push(...tpB.userData.holo);
    this.addInteract('teleport', 'Teleporter — energize', new THREE.Vector3(16.5, 0, -9.5), 1.6, null, null, { to: new THREE.Vector3(-4.2, 0, 23.5) });
    this.addInteract('teleport', 'Teleporter — energize', new THREE.Vector3(-4.2, 0, 23.5), 1.6, null, null, { to: new THREE.Vector3(16.5, 0, -9.5) });
    // holo globe, dish, solar, monolith
    S.globe = place(SF.holoGlobe(), -10.5, -1.5, 0); S.holos.push(...S.globe.userData.holo);
    this.addInteract('globe', 'Holo-globe — where the code runs', new THREE.Vector3(-10.5, 0, -1.5), 1.8, null, null, { toastOnly: 'A hologram of the planet, ringed with the places Yash’s code has run. Mostly Pune. Also the cloud. ☁️' });
    S.dish = place(SF.satelliteDish(), 17.5, -3, -0.4);
    egg('contact', 'Satellite dish — listening', new THREE.Vector3(17.5, 0, -3), 2.0, 'Listening to the sky. If it is just us out here… it seems like an awful waste of space. 📡');
    place(SF.solarPanels(3), 12.5, -12.3, 0);
    S.monolith = place(SF.monolith(), -17.5, -2.5, 0.2);
    egg('monolith', 'A black monolith. Touch it?', new THREE.Vector3(-17.5, 0, -2.5), 1.9, 'Smooth. Black. Humming. Somewhere a bone spins into a spaceship. 🦴🛰️');
    // hover car + hoverboard
    S.car = place(SF.hoverCar(), 12.2, 8.6, 0.35);
    egg('delorean', 'Hover car — plate says OUTATIME', new THREE.Vector3(12.2, 0, 8.6), 3.2, 'Roads? Where we are going, we don’t need roads. (We do need 1.21 gigawatts though.) ⚡');
    const hb = SF.hoverboard(); hb.position.set(5.6, 0, -3.4); hb.rotation.y = 0.3; this.scene.add(hb);
    egg('hoverboard', 'A pink hoverboard', new THREE.Vector3(5.6, 0, -3.4), 1.4, 'Pink, floaty and useless on water. Unless you have POWER. 🛹');
    // police box → portal into the house
    S.phoneBox = place(SF.phoneBox(), -13.5, -10.5, 0.15);
    egg('tardis', 'Police box — open the door', new THREE.Vector3(-13.5, 0, -10.5 + 1.6), 1.8, 'It is… bigger on the inside. (It is literally your house now.) 🔵', { enter: true });
    // droid on patrol
    S.droid = SF.droid(); S.droid.userData.center = { x: 7.5, z: 2.5 }; S.droid.userData.rad = new THREE.Vector2(5.0, 3.9); this.scene.add(S.droid);
    egg('droid', 'Little droid — beep?', null, 1.6, 'Bweeep-boop. (You have a very good feeling about this.) 🤖', { posFn: () => S.droid.position });
    // spinning top on the picnic table, towel on the bench
    S.top = SF.spinningTop(); S.top.position.set(-6.25, 0.88, 3.2); this.scene.add(S.top);
    egg('top', 'A spinning top… still spinning', new THREE.Vector3(-6.5, 0, 5.4), 1.6, 'Still spinning. Still… spinning. Is this real? (Yes. Probably.) 🌀');
    const tw = SF.towel(); tw.position.set(5.6, 0, 9.55); this.scene.add(tw);
    egg('42', 'A neatly folded towel', new THREE.Vector3(6.0, 0, 10.3), 1.5, 'A towel. Always know where your towel is. The answer, by the way, is 42. 🧣');
    // patrol drones
    for (const c of [{ x: 0, z: 1 }, { x: -9, z: 6 }]) { const d = SF.patrolDrone(c.x < 0 ? '#ff7bb8' : '#5ff0ff'); d.userData.center = c; this.scene.add(d); S.drones.push(d); }
    // open-air cinema on the far bank
    S.cinema = place(SF.cinema(films.map((f) => f.title)), 2.2, 23.2, 0);
    S.holos.push(...S.cinema.userData.holo);
    this.addInteract('films', 'Open-air cinema — now showing', new THREE.Vector3(2.2, 0, 25.4), 2.4);
    // golden memory sparks — first-person notes woven into the world
    S.sparks = [];
    // keep sparks clear of other interact zones (nearest-wins makes overlaps flicker)
    const sparkSpots = { firstMachine: [2.6, -1.6], grind: null, trophy: [10.4, 3.0], teaching: [-4.6, 7.3], whysci: [-1.2, 24.8], island: [-13.2, -6.3] };
    for (const mem of memories) {
      const spot = sparkSpots[mem.key];
      let pos;
      if (mem.key === 'grind') pos = new THREE.Vector3(this.interiorOrigin?.x ?? 0, 0, 0); // placed after interior exists
      if (!spot && mem.key !== 'grind') continue;
      const sp = SF.memorySpark();
      if (spot) { sp.position.set(spot[0], 0, spot[1]); pos = new THREE.Vector3(spot[0], 0, spot[1]); }
      this.scene.add(sp);
      S.sparks.push(sp);
      if (spot) this.addInteract('mem:' + mem.key, 'A small golden spark', pos, 1.5, null, null, { mem });
      else sp.userData.pending = mem;
    }

    // villagers — each carries a short story chain (told once, in order), then small talk
    // TODO(yash): these are drafted lore lines — rewrite any that don't sound like your island
    this.npcs = [
      new Npc(this.scene, { url: './models/kenney/character-male-e.glb', pos: { x: -6.4, z: 2.45 }, heading: 0, mode: 'sit', seatY: 0.6, name: 'Aarav',
        chain: [
          'Oh! A visitor. I’m Aarav — one of the two hundred. Yash taught our batch RAG pipelines, and my retriever finally retrieves. 📚',
          'You know what he told me when my code broke for the ninth time? “The Martian didn’t quit at eight potatoes.” I still don’t know if that’s from the film.',
          'Between us — I’m building my own little thing now. Don’t tell him yet. I want it to work first, like his did.',
        ],
        lines: ['He keeps saying “measure first”. Annoyingly correct.', 'Have you found all six golden memories? The one at the trophy made me sniffle.'] }),
      new Npc(this.scene, { url: './models/kenney/character-female-c.glb', pos: { x: 4.2, z: 8.3 }, heading: -0.6, mode: 'idle', name: 'Mira',
        chain: [
          'Shh — debugging a vector DB. Yash says the bug is always in the chunking. 🎧',
          'It was in the chunking. Of course it was in the chunking. Don’t look at me like that.',
          'He does this thing where he fixes your bug by asking you questions until YOU fix it. Rude. Effective. I’m stealing it.',
        ],
        lines: ['Deployed it! Zero errors for a whole hour. A personal best.', 'If you toss a wish in the well, it actually reaches him. I wished for faster embeddings. Twice.'] }),
      new Npc(this.scene, { url: './models/kenney/character-female-a.glb', pos: { x: -3, z: 8.5 }, heading: 0, mode: 'patrol', name: 'Tara', path: [[-3, 8.5], [-8.5, 8.0], [-11, 2.5], [-8.5, -2.5], [-3, -1.5], [-1.2, 4]],
        chain: [
          'Beautiful day for an AR demo! 🥽 I walk the island every day to map it. Yash says the best datasets are the ones you love.',
          'Want the BUD-E story? Yash watched WALL·E, went quiet for a week, and then there was a robot in the garden with those eyes. That’s the whole story. It’s a good story.',
          'The far bank cinema plays his favourites on loop. Sit on a log some night. The projector hums the way old rockets do.',
        ],
        lines: ['Have you met BUD-E? Big eyes, bigger heart. Yash built him. Obviously.', 'Twelve film references on this island. I’ve found eleven. The last one is driving me quietly insane.'] }),
    ];
    this.npcs.forEach((n, i) => this.addInteract('npc:' + i, `Talk to ${n.name}`, null, 2.2, null, () => n.pos, { npc: n }));

    // life
    this.life = new Life(this.scene, { quality: this.quality, pond: { x: 7.5, z: 2.5, rx: 2.6, rz: 2.2 }, chimney: new THREE.Vector3(2.4, 7.0, -8.2), cup: new THREE.Vector3(-6.2, 1.1, 3.2) });
  }

  launchRocket() { if (this.sf.rocketPad.userData.launch === 0) this.sf.rocketPad.userData.launch = 0.01; }

  _water() {
    const { hw, hd, r } = this.physics.island;
    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 }, uNight: { value: 0 },
        uColor: { value: new THREE.Color('#4dbfe6') }, uDeep: { value: new THREE.Color('#2a93c4') },
        uIsland: { value: new THREE.Vector4(hw, hd, r, 0) },
        uBank: { value: new THREE.Vector4(0, 24, 6, 3.5) },
        uBridge: { value: new THREE.Vector4(0, 17.5, 1.9, 5.5) },
        uInvert: { value: 0 }, uCenter: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(110, 90, 1, 1), this.waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -1.25;
    this.scene.add(water);
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(110, 90), toon('#1f4d66'));
    bed.rotation.x = -Math.PI / 2;
    bed.position.y = -2.3;
    bed.receiveShadow = true;
    this.scene.add(bed);
  }

  /** the tabletop frame: chunky wooden cliffs around the moat */
  _frame() {
    const { hw, hd } = this.physics.island;
    const gap = 7.5;
    const ring = [];
    for (let x = -hw - 14; x <= hw + 14; x += 6.2) {
      ring.push([x + (Math.random() - 0.5), -hd - gap - 4, 5.6, 3 + Math.random() * 5, 7]);
      if (Math.abs(x) > 8.5) ring.push([x + (Math.random() - 0.5), hd + gap + 10.5 + (Math.random() - 0.5), 5.6, 3 + Math.random() * 5, 7]);
    }
    for (let z = -hd - 12; z <= hd + 16; z += 6.2) {
      ring.push([-hw - gap - 4, z + (Math.random() - 0.5), 7, 3 + Math.random() * 6, 5.6]);
      ring.push([hw + gap + 4, z + (Math.random() - 0.5), 7, 3 + Math.random() * 6, 5.6]);
    }
    for (let x = -hw - 24; x <= hw + 24; x += 7) {
      ring.push([x, -hd - gap - 11.5, 6.5, 7 + Math.random() * 6, 7]);
      ring.push([x, hd + gap + 18, 6.5, 7 + Math.random() * 6, 7]);
    }
    for (let z = -hd - 20; z <= hd + 24; z += 7) {
      ring.push([-hw - gap - 11.5, z, 7, 7 + Math.random() * 6, 6.5]);
      ring.push([hw + gap + 11.5, z, 7, 7 + Math.random() * 6, 6.5]);
    }
    for (const [x, z, w, h, d] of ring) {
      const c = P.cliff(w, h, d, Math.random() < 0.6);
      c.position.set(x, -1.3, z);
      c.rotation.y = (Math.random() - 0.5) * 0.15;
      this.scene.add(c);
    }
    const table = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), toon('#5a3a20'));
    table.rotation.x = -Math.PI / 2;
    table.position.y = -6;
    this.scene.add(table);
  }

  _pondWater() {
    const { x, z, rx, rz } = this.pondPos;
    const bed = new THREE.Mesh(new THREE.CircleGeometry(1, 32), toon('#2f7fa6'));
    bed.rotation.x = -Math.PI / 2; bed.scale.set(rx + 0.2, rz + 0.2, 1); bed.position.set(x, 0.03, z);
    this.scene.add(bed);
    this.pondMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 }, uNight: { value: 0 },
        uColor: { value: new THREE.Color('#6fd0ef') }, uDeep: { value: new THREE.Color('#3ba8d6') },
        uIsland: { value: new THREE.Vector4(rx - 0.2, rz - 0.2, Math.min(rx, rz) - 0.4, 0) },
        uBank: { value: new THREE.Vector4(999, 999, 0.1, 0.1) },
        uBridge: { value: new THREE.Vector4(999, 999, 0.1, 0.1) },
        uInvert: { value: 1 }, uCenter: { value: new THREE.Vector2(x, z) },
      },
      vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
    });
    const w = new THREE.Mesh(new THREE.CircleGeometry(1, 40), this.pondMat);
    w.rotation.x = -Math.PI / 2; w.scale.set(rx, rz, 1); w.position.set(x, 0.08, z);
    this.scene.add(w);
  }

  _actors() {
    this.interiorOrigin = new THREE.Vector3(0, 0, -150);
    this.interior = buildInterior(this.scene, this.physics, this.interiorOrigin, (...a) => this.addInteract(...a));
    this.player = new Player(this.scene, this.physics, this.spawn);
    this.duck = new Duck(this.scene, this.physics, { x: 0.4, z: 26.4 });
    this.ball = new Ball(this.scene, this.physics, { x: -2.5, z: 9 });
    this.addInteract('duck', 'Say hi to BUD-E', null, 1.9, () => this.duck.pet(), () => this.duck.pos);
    // the 'grind' memory spark lives inside, near the bed
    const pend = this.sf.sparks.find((s) => s.userData.pending);
    if (pend) { const m = pend.userData.pending; pend.position.set(this.interiorOrigin.x - ROOM.w / 2 + 5.0, 0, this.interiorOrigin.z - 2.6); this.addInteract('mem:' + m.key, 'A small golden spark', pend.position.clone(), 1.5, null, null, { mem: m }); pend.userData.pending = null; }
  }

  addInteract(key, label, pos, radius, action = null, posFn = null, opts = {}) {
    this.interactables.push({ key, label, pos, radius, action, posFn, ...opts });
  }

  /* ───────────── inside / outside */
  enterHouse() {
    this.inside = true;
    this.physics.setRoom({ cx: this.interiorOrigin.x, cz: this.interiorOrigin.z, hw: ROOM.w / 2 - 0.3, hd: ROOM.d / 2 - 0.3 });
    this.player.reset(this.interior.entry);
    this.player.heading = Math.PI;
    this.duck.pos.set(this.interior.entry.x - 1.5, 0, this.interior.entry.z + 0.5);
    this._updateCamera(1, true);
  }
  exitHouse() {
    this.inside = false;
    this.physics.setRoom(null);
    const out = this.doorPos.clone().add(new THREE.Vector3(0, 0, 1.6));
    this.player.reset(out);
    this.player.heading = 0;
    this.duck.pos.set(out.x + 1.5, 0, out.z + 1);
    this._updateCamera(1, true);
  }
  startIntro() { this.intro = 1; }

  /* title-sequence flyover: slow orbit high above the island */
  startCinematic() { this.cineT = 0; }
  stopCinematic() { this.cineT = -1; }

  /* ── shot system: temporary framed camera moves (push-ins, dolly zooms) */
  /** ease to a close-up of a point and hold there until endShot() */
  shotAt(x, z, { dist = 5.6, height = 3.0, fov = 26, dur = 1.1, dolly = false, subjectY = 1.05, swing = 0.55 } = {}) {
    const subj = new THREE.Vector3(x, subjectY, z);
    const flat = this.camPos.clone().sub(subj); flat.y = 0;
    if (flat.lengthSq() < 0.01) flat.set(0, 0, 1);
    flat.normalize();
    // swing the approach off the player's axis so the close-up shoots past their shoulder
    const cs = Math.cos(swing), sn = Math.sin(swing);
    const dir = new THREE.Vector3(flat.x * cs - flat.z * sn, 0, flat.x * sn + flat.z * cs);
    if (dolly) {
      // Vertigo shot: hard cut to a low angle, then the world stretches behind the subject
      const from = subj.clone().add(dir.clone().multiplyScalar(7));
      from.y = subjectY + 0.9;
      this.camPos.copy(from);
      this.camLook.copy(subj);
      this.shot = { t: 0, dur, dolly: true, subj, fromFov: this.baseFov, toFov: fov, fromPos: from.clone(), fromLook: subj.clone() };
      return;
    }
    const pos = subj.clone().add(dir.multiplyScalar(dist)); pos.y = height;
    this.shot = { t: 0, dur, subj, toPos: pos, fromFov: this.camera.fov, toFov: fov, fromPos: this.camPos.clone(), fromLook: this.camLook.clone() };
  }

  endShot() { this.shot = null; }

  /** whip pan: yaw hard right, run fn (reposition the player) at the blur peak, yaw back in */
  whipTo(fn) { this.whipS = { t: 0, fn, done: false }; }

  _updateShot(dt) {
    const s = this.shot;
    s.t = Math.min(1, s.t + dt / s.dur);
    const e = 1 - Math.pow(1 - s.t, 3);
    this.camera.fov = s.fromFov + (s.toFov - s.fromFov) * e;
    if (s.dolly) {
      // keep framing: distance follows fov so the subject's screen size stays constant
      const d0 = s.fromPos.distanceTo(s.subj);
      const w = 2 * d0 * Math.tan(THREE.MathUtils.degToRad(s.fromFov) / 2);
      const d = w / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
      const dir = s.fromPos.clone().sub(s.subj).normalize();
      this.camPos.copy(s.subj.clone().add(dir.multiplyScalar(d)));
      this.camLook.lerpVectors(s.fromLook, s.subj, Math.min(1, s.t * 2.5));
    } else {
      this.camPos.lerpVectors(s.fromPos, s.toPos, e);
      this.camLook.lerpVectors(s.fromLook, s.subj, e);
    }
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  /* ───────────── day / night */
  toggleNight() { this.nightTarget = this.nightTarget > 0.5 ? 0 : 1; }
  _applyNight(n) {
    this.skyMat.uniforms.uNight.value = n;
    this.waterMat.uniforms.uNight.value = n;
    this.pondMat.uniforms.uNight.value = n;
    if (this.grade) this.grade.uniforms.uNight.value = n;
    this.sun.intensity = THREE.MathUtils.lerp(1.9, 0.25, n);
    this.sun.color.setHex(0xfff1d6).lerp(new THREE.Color(0x8fa6ff), n);
    this.hemi.intensity = THREE.MathUtils.lerp(0.55, 0.2, n);
    this.ambient.intensity = THREE.MathUtils.lerp(0.12, 0.06, n);
    this.scene.fog.color.setHex(0xcfe4f7).lerp(new THREE.Color(0x141426), n);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.35, 0.1, n);
    this.planet.pm.opacity = n * 0.85;
    this.planet.rm.opacity = n * 0.5;
    for (const l of this.lanterns) l.userData.lamp.material.emissiveIntensity = 0.35 + n * 1.8;
    for (const l of this.lanternLights) l.intensity = n * 7;
    this.house.userData.lights.forEach((l) => (l.intensity = n * 8));
    this.house.userData.lamps.forEach((l) => (l.material.emissiveIntensity = 0.15 + n * 1.6));
    this.house.userData.windows.forEach((w) => (w.material.emissiveIntensity = n * 1.2));
    this.fire.userData.light.intensity = 6 + n * 24;
    this.interior.anim.lamps.forEach((l) => { if (n > 0.5 && !l.on) l.on = true; });
  }

  /* ───────────── camera: high cozy diorama view */
  _updateCamera(dt, snap = false) {
    if (this.cineT >= 0) {
      this.cineT += dt;
      const a = this.cineT * 0.05; // starts due south, over the sea
      const pos = new THREE.Vector3(Math.sin(a) * 22, 19 + Math.sin(this.cineT * 0.13) * 2, 6 + Math.cos(a) * 22);
      const look = new THREE.Vector3(0, 1, 2);
      const k = snap ? 1 : 1 - Math.pow(0.02, dt);
      this.camPos.lerp(pos, k);
      this.camLook.lerp(look, k);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }
    if (this.shot) { this._updateShot(dt); return; }
    if (Math.abs(this.camera.fov - this.baseFov) > 0.05) {
      // shot just ended — glide the lens back to the stock focal length
      this.camera.fov += (this.baseFov - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();
    }
    const p = this.player.pos;
    const z = this.zoom;
    if (this._snapNext) { snap = true; this._snapNext = false; }
    const off = new THREE.Vector3(0, 14.5 * z + 1.5, 8.5 * z + 1.2);
    const target = new THREE.Vector3(p.x, 0, p.z).add(off);
    const look = new THREE.Vector3(p.x, 0.8 + this.player.y * 0.3, p.z - 1.2);
    if (this.intro > 0) {
      this.intro = Math.max(0, this.intro - dt / 3.0);
      const e = 1 - Math.pow(1 - this.intro, 3);
      target.lerp(new THREE.Vector3(p.x + 0.01, 40, p.z + 0.6), e);
      look.lerp(new THREE.Vector3(p.x, 1, p.z), e);
      this.camPos.copy(target); this.camLook.copy(look);
    } else if (snap) { this.camPos.copy(target); this.camLook.copy(look); }
    else {
      const k = 1 - Math.pow(0.0005, dt);
      this.camPos.lerp(target, k);
      this.camLook.lerp(look, k);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (this.whipS) {
      const w = this.whipS;
      w.t += dt;
      const T = 0.44, half = T / 2;
      if (!w.done && w.t >= half) {
        this.whipS = null; // fn may re-enter _updateCamera (enterHouse/exitHouse snap)
        w.fn();
        w.done = true;
        this._snapNext = true;
        this.whipS = w;
      }
      const k = w.t < half ? w.t / half : Math.max(0, 1 - (w.t - half) / half);
      this.camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), (w.done ? 1 : -1) * k * k * 0.85);
      if (w.t >= T) this.whipS = null;
    }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.baseFov = w < 700 ? 46 : 36;
    if (!this.shot) this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.gtao?.setSize(w, h);
  }

  nearestInteract() {
    const p = this.player.pos;
    let best = null, bd = Infinity;
    for (const it of this.interactables) {
      const pos = it.posFn ? it.posFn() : it.pos;
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < it.radius && d < bd) { best = it; bd = d; }
    }
    return best;
  }

  update(controls, paused) {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    this.t += dt;
    const t = this.t;

    if (!paused) this.player.update(dt, controls, this.camYaw, t);
    else this.player.update(dt, { moveX: 0, moveY: 0, run: false, jump: false }, this.camYaw, t);
    this.duck.update(dt, t, this.player.pos, this.player.moving);
    this.ball.update(dt, this.player);
    this._updateCamera(dt);

    this.sun.position.set(this.player.pos.x + 18, 40, this.player.pos.z + 16);
    this.sun.target.position.set(this.player.pos.x, 0, this.player.pos.z);
    this.sun.target.updateMatrixWorld();

    this.skyMat.uniforms.uTime.value = t;
    this.waterMat.uniforms.uTime.value = t;
    this.pondMat.uniforms.uTime.value = t;
    this.fire.userData.flames.forEach((f, i) => { f.scale.y = 0.85 + Math.sin(t * 12 + i * 2) * 0.18; f.scale.x = f.scale.z = 0.9 + Math.cos(t * 9 + i) * 0.12; f.rotation.y = t * (1 + i); });
    this.fire.userData.light.intensity = (6 + this.night * 24) * (0.85 + Math.sin(t * 17) * 0.15);
    this.trophy.userData.cup.rotation.y = t * 0.8;
    this.trophy.userData.cup.position.y = 0.96 + Math.sin(t * 2) * 0.04;
    this.mailbox.userData.flag.rotation.x = Math.sin(t * 1.5) * 0.1;
    const now = new Date();
    this.clock.userData.hands[0].rotation.z = -((now.getHours() % 12) / 12 + now.getMinutes() / 720) * Math.PI * 2;
    this.clock.userData.hands[1].rotation.z = -(now.getMinutes() / 60) * Math.PI * 2;
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 110) c.position.x = -110; }
    this.planet.g.rotation.y = t * 0.02;
    updateInterior(this.interior.anim, t, dt, this.night);
    SF.updateSciFi(this.sf, t, dt, this.night, this.player.pos);
    this.life.update(dt, t, this.night);
    for (const n of this.npcs) n.update(dt, t, this.player.pos);

    if (Math.abs(this.night - this.nightTarget) > 0.001) {
      this.night += (this.nightTarget - this.night) * Math.min(1, dt * 2.5);
      this._applyNight(this.night);
    }

    this.composer.render();
    return dt;
  }

  project(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight, visible: p.z < 1 };
  }
}
