import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildShapes, randoms } from './shapes.js';
import {
  particleVertex,
  particleFragment,
  starVertex,
  starFragment,
} from '../shaders/particles.js';

/** Per-section look: colours + camera pose + noise amount */
export const SECTION_LOOKS = [
  // a/b: particle gradient, c: highlight, cam: camera pose, pos: formation offset (desktop), noise: drift
  { a: '#6a4cff', b: '#00d4ff', c: '#b9c6ff', cam: [0, 0, 9.5],    pos: [2.1, 0.2, 0],   noise: 0.18, rotY: 0.00 }, // hero – nebula
  { a: '#ff9f43', b: '#ff4d7d', c: '#ffd9b3', cam: [0, 3.4, 9],    pos: [2.2, -1.6, 0],  noise: 0.05, rotY: 0.15 }, // about – galaxy
  { a: '#00d4ff', b: '#7c5cff', c: '#c8f4ff', cam: [0, 0.4, 9.5],  pos: [3.6, 2.0, -1.5], noise: 0.10, rotY: 0.35 }, // thoughts – knot
  { a: '#ffc857', b: '#ff6a00', c: '#fff0c2', cam: [0, 0.8, 10],   pos: [3.2, 0.2, 0],   noise: 0.06, rotY: 0.20 }, // achievements – peak
  { a: '#3dff9a', b: '#00a8ff', c: '#c9ffe6', cam: [0, 0, 10.5],   pos: [4.2, 0.3, -2.5],    noise: 0.03, rotY: 0.50 }, // projects – lattice
  { a: '#ff4d7d', b: '#7c5cff', c: '#ffd1dd', cam: [0, 3.8, 8.5],  pos: [0, -1.2, 0],    noise: 0.12, rotY: 0.10 }, // contact – waves
];

export class Experience {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.timer = new THREE.Timer();
    this.progress = 0;        // 0..5 scroll-driven section progress
    this.targetProgress = 0;
    this.mouse = new THREE.Vector2(0, 0);   // NDC
    this.mouseWorld = new THREE.Vector3(99, 99, 0);
    this.mouseTarget = new THREE.Vector3(99, 99, 0);
    this.pointerActive = false;
    this.raycaster = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

    const isMobile = window.innerWidth < 768;
    this.count = isMobile ? 5500 : 14000;

    this._initRenderer();
    this._initScene();
    this._initParticles();
    this._initStars();
    this._initPost();
    this._bind();
    this.resize();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x05060c, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05060c, 0.035);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    this.camera.position.set(0, 0, 9);
    this.cameraTarget = new THREE.Vector3(0, 0, 9.5);
    this.groupTarget = new THREE.Vector3();
    this.mouseLocal = new THREE.Vector3(99, 99, 0);
    this.group = new THREE.Group();
    this.scene.add(this.group);
  }

  _initParticles() {
    const shapes = buildShapes(this.count);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(shapes[0], 3));
    for (let i = 1; i < 6; i++) {
      geo.setAttribute(`aShape${i}`, new THREE.BufferAttribute(shapes[i], 3));
    }
    geo.setAttribute('aRandom', new THREE.BufferAttribute(randoms(this.count), 3));
    // a generous bounding sphere so frustum culling never hides the morph
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);

    const look = SECTION_LOOKS[0];
    this.uniforms = {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uSize: { value: 2.7 },
      uMouse: { value: this.mouseLocal },
      uMouseStrength: { value: 0 },
      uNoiseAmp: { value: look.noise },
      uReveal: { value: 0 },
      uColorA: { value: new THREE.Color(look.a) },
      uColorB: { value: new THREE.Color(look.b) },
      uColorC: { value: new THREE.Color(look.c) },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: particleVertex,
      fragmentShader: particleFragment,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group.add(this.points);

    // colour targets we lerp towards
    this.colA = new THREE.Color(look.a);
    this.colB = new THREE.Color(look.b);
    this.colC = new THREE.Color(look.c);
  }

  _initStars() {
    const n = 900;
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const tw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = 25 + Math.random() * 30;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      pos[i * 3 + 2] = r * Math.cos(ph);
      size[i] = 0.6 + Math.random() * 1.6;
      tw[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aTwinkle', new THREE.BufferAttribute(tw, 1));
    this.starUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      uniforms: this.starUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  _initPost() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.55, 0.25);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  _bind() {
    window.addEventListener('resize', () => this.resize());
    const onMove = (x, y) => {
      this.mouse.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
      this.pointerActive = true;
    };
    window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY), { passive: true });
    window.addEventListener('pointerleave', () => (this.pointerActive = false));
    window.addEventListener(
      'touchmove',
      (e) => onMove(e.touches[0].clientX, e.touches[0].clientY),
      { passive: true }
    );
    window.addEventListener('touchend', () => (this.pointerActive = false));
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    const pr = Math.min(window.devicePixelRatio, 2);
    this.uniforms.uPixelRatio.value = pr;
    this.starUniforms.uPixelRatio.value = pr;
    // keep the cloud fully visible on tall/narrow screens
    const fovScale = w < 768 ? 1.35 : 1;
    this.camera.fov = 50 * fovScale;
    this.camera.updateProjectionMatrix();
  }

  /** 0..5 — called by the scroll controller */
  setProgress(p) {
    this.targetProgress = THREE.MathUtils.clamp(p, 0, 5);
  }

  /** 0..1 — intro reveal */
  setReveal(v) {
    this.uniforms.uReveal.value = v;
  }

  _lerpLook(p) {
    const i0 = Math.floor(p), i1 = Math.min(i0 + 1, 5), f = p - i0;
    const A = SECTION_LOOKS[i0], B = SECTION_LOOKS[i1];
    const tmp = new THREE.Color();
    this.colA.copy(tmp.set(A.a)).lerp(new THREE.Color(B.a), f);
    this.colB.copy(tmp.set(A.b)).lerp(new THREE.Color(B.b), f);
    this.colC.copy(tmp.set(A.c)).lerp(new THREE.Color(B.c), f);
    this.uniforms.uColorA.value.lerp(this.colA, 0.08);
    this.uniforms.uColorB.value.lerp(this.colB, 0.08);
    this.uniforms.uColorC.value.lerp(this.colC, 0.08);
    this.uniforms.uNoiseAmp.value += (THREE.MathUtils.lerp(A.noise, B.noise, f) - this.uniforms.uNoiseAmp.value) * 0.06;
    this.cameraTarget.set(
      THREE.MathUtils.lerp(A.cam[0], B.cam[0], f),
      THREE.MathUtils.lerp(A.cam[1], B.cam[1], f),
      THREE.MathUtils.lerp(A.cam[2], B.cam[2], f)
    );
    this.targetRotY = THREE.MathUtils.lerp(A.rotY, B.rotY, f);
    // on narrow screens keep the formation centred (text stacks vertically)
    const k = window.innerWidth < 900 ? 0.25 : 1;
    this.groupTarget.set(
      THREE.MathUtils.lerp(A.pos[0], B.pos[0], f) * k,
      THREE.MathUtils.lerp(A.pos[1], B.pos[1], f),
      THREE.MathUtils.lerp(A.pos[2], B.pos[2], f)
    );
  }

  update() {
    this.timer.update();
    const t = this.timer.getElapsed();

    // smooth progress
    this.progress += (this.targetProgress - this.progress) * 0.06;
    this.uniforms.uProgress.value = this.progress;
    this.uniforms.uTime.value = t;
    this.starUniforms.uTime.value = t;

    this._lerpLook(this.progress);

    // mouse → world (z=0 plane)
    if (this.pointerActive) {
      this.raycaster.setFromCamera(this.mouse, this.camera);
      this.raycaster.ray.intersectPlane(this.plane, this.mouseTarget);
      this.uniforms.uMouseStrength.value += (1 - this.uniforms.uMouseStrength.value) * 0.08;
    } else {
      this.uniforms.uMouseStrength.value *= 0.94;
    }
    this.mouseWorld.lerp(this.mouseTarget, 0.12);
    // shader works in group-local space
    this.mouseLocal.copy(this.mouseWorld);
    this.group.worldToLocal(this.mouseLocal);

    // camera parallax + drift toward section pose
    const px = this.pointerActive ? this.mouse.x * 0.6 : 0;
    const py = this.pointerActive ? this.mouse.y * 0.4 : 0;
    this.camera.position.x += (this.cameraTarget.x + px - this.camera.position.x) * 0.04;
    this.camera.position.y += (this.cameraTarget.y + py - this.camera.position.y) * 0.04;
    this.camera.position.z += (this.cameraTarget.z - this.camera.position.z) * 0.04;
    this.camera.lookAt(0, 0, 0);

    // slow rotation of the formation
    const spin = this.reducedMotion ? 0 : t * 0.06;
    this.group.rotation.y += ((this.targetRotY || 0) + spin - this.group.rotation.y) * 0.05;
    this.group.rotation.x = Math.sin(t * 0.15) * 0.06;
    this.group.position.lerp(this.groupTarget, 0.04);
    this.group.updateMatrixWorld();
    this.stars.rotation.y = t * 0.01;

    this.composer.render();
  }
}
