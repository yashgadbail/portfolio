import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { City } from './City.js';
import { Vehicle } from './Vehicle.js';
import { CameraRig } from './CameraRig.js';
import { Rain } from './Rain.js';
import { skyMaterial, CyberShader } from './shaders.js';

export class World {
  constructor(canvas, { quality = 'high' } = {}) {
    this.canvas = canvas;
    this.quality = quality;
    this.timer = new THREE.Timer();
    this.elapsed = 0;

    const pr = Math.min(window.devicePixelRatio, quality === 'high' ? 2 : 1.25);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(pr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x07040f);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a0514, quality === 'high' ? 0.007 : 0.009);

    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);

    // lighting — mostly emissive city; a little ambient so the car reads
    this.scene.add(new THREE.HemisphereLight(0x3a2a6a, 0x0a0612, 0.9));
    const key = new THREE.DirectionalLight(0x9d7cff, 0.6);
    key.position.set(-60, 90, -40);
    this.scene.add(key);

    // sky dome
    this.skyMat = skyMaterial();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), this.skyMat);
    this.scene.add(sky);

    this.city = new City(this.scene);
    this.vehicle = new Vehicle(this.scene, this.city);
    this.rig = new CameraRig(this.camera, this.city);
    this.rain = new Rain(this.scene, quality === 'high' ? 2600 : 1200);

    this._post();
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.rig.snapTo(this.vehicle);
  }

  _post() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), this.quality === 'high' ? 0.62 : 0.5, 0.5, 0.72);
    this.composer.addPass(this.bloom);
    this.cyber = new ShaderPass(CyberShader);
    this.composer.addPass(this.cyber);
    this.composer.addPass(new OutputPass());
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloom.setSize(w / 2, h / 2);
  }

  update(input, { paused = false } = {}) {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    this.elapsed += dt;
    const t = this.elapsed;

    if (!paused) this.vehicle.update(dt, input, t);
    else this.vehicle.update(dt, { throttle: 0, steer: 0, brake: true, boost: false }, t);
    this.rig.update(dt, this.vehicle, t);
    this.city.update(t, dt, this.vehicle.pos);
    this.rain.update(t, this.camera.position, this.renderer.getPixelRatio());
    this.skyMat.uniforms.uTime.value = t;

    const sf = THREE.MathUtils.clamp(this.vehicle.vel.length() / 42, 0, 1.5);
    this.cyber.uniforms.uTime.value = t;
    this.cyber.uniforms.uSpeed.value = this.vehicle.boosting ? 0.6 + sf * 0.3 : Math.max(0, sf - 0.8) * 0.5;

    this.composer.render();
    return dt;
  }
}
