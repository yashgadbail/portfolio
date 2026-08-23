import * as THREE from 'three';
import { rainMaterial } from './shaders.js';

export class Rain {
  constructor(scene, count = 2500, range = 60, height = 50) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * range * 2;
      pos[i * 3 + 1] = Math.random() * height;
      pos[i * 3 + 2] = (Math.random() - 0.5) * range * 2;
      speed[i] = 30 + Math.random() * 25;
      size[i] = 6 + Math.random() * 10;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.mat = rainMaterial();
    this.mat.uniforms.uRange.value = range;
    this.mat.uniforms.uHeight.value = height;
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  update(t, center, pixelRatio) {
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uCenter.value.copy(center);
    this.mat.uniforms.uPixelRatio.value = pixelRatio;
  }
}
