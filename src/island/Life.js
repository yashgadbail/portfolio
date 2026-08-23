import * as THREE from 'three';
import { mesh, toon, G } from './materials.js';

/** Small living things that make the island feel alive. */
export class Life {
  constructor(scene, { quality = 'high', pond, chimney, cup } = {}) {
    this.scene = scene;
    this.q = quality;
    this.t = 0;
    this.items = [];
    this._butterflies(quality === 'high' ? 14 : 7);
    this._birds(quality === 'high' ? 6 : 3);
    if (pond) this._fish(pond, 5);
    this._fireflies(quality === 'high' ? 90 : 40);
    if (chimney) this._smoke(chimney);
    if (cup) this._steam(cup);
    this._stars();
  }

  _stars() {
    this.stars = [];
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.CylinderGeometry(0.02, 0.14, 7, 6);
      geo.rotateZ(Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xfff4cf, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false;
      this.scene.add(m);
      this.stars.push({ m, t: -1, next: 6 + i * 9 });
    }
  }

  /** fire a shooting star right now (used when a visitor makes a wish) */
  wishStar() {
    const s = this.stars?.find((x) => x.t < 0) || this.stars?.[0];
    if (s) { s.t = 0; s.force = true; }
  }

  _butterflies(n) {
    const wingGeo = new THREE.PlaneGeometry(0.26, 0.2);
    wingGeo.translate(0.13, 0, 0);
    const cols = ['#ff7bb8', '#ffd166', '#9fd8ff', '#ffffff', '#c77dff'];
    this.butterflies = [];
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide, roughness: 0.8 });
      const l = new THREE.Mesh(wingGeo, mat); l.rotation.y = Math.PI; l.castShadow = false;
      const r = new THREE.Mesh(wingGeo, mat);
      const body = mesh(G.cyl(0.02, 0.02, 0.22, 5), '#3b2a22', { outline: false, castShadow: false }); body.rotation.x = Math.PI / 2;
      g.add(l, r, body);
      g.userData = { l, r, cx: (Math.random() - 0.5) * 34, cz: (Math.random() - 0.5) * 22, ph: Math.random() * 100, sp: 0.4 + Math.random() * 0.5, rad: 1.5 + Math.random() * 3 };
      this.scene.add(g);
      this.butterflies.push(g);
    }
  }

  _birds(n) {
    this.birds = [];
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const body = mesh(G.sphere(0.14, 8), '#3b2a22', { outline: false, castShadow: false }); body.scale.set(1, 0.7, 1.6); g.add(body);
      const wingGeo = new THREE.PlaneGeometry(0.55, 0.18); wingGeo.translate(0.27, 0, 0);
      const wm = new THREE.MeshStandardMaterial({ color: '#3b2a22', side: THREE.DoubleSide });
      const l = new THREE.Mesh(wingGeo, wm); l.rotation.y = Math.PI; const r = new THREE.Mesh(wingGeo, wm);
      g.add(l, r);
      g.userData = { l, r, ph: i * 1.2, rad: 18 + i * 2.5, h: 14 + i * 1.2, sp: 0.18 + i * 0.02 };
      this.scene.add(g);
      this.birds.push(g);
    }
  }

  _fish(pond, n) {
    this.fish = [];
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const body = mesh(G.sphere(0.14, 8), i % 2 ? '#ff9a1f' : '#ffffff', { outline: false, castShadow: false }); body.scale.set(0.7, 0.6, 1.4); g.add(body);
      const tail = mesh(G.cone(0.1, 0.2, 6), i % 2 ? '#ff7a1a' : '#ffd166', { outline: false, castShadow: false }); tail.rotation.x = Math.PI / 2; tail.position.z = -0.24; g.add(tail);
      g.userData = { pond, ph: Math.random() * 6.28, r: 0.3 + Math.random() * 0.5, sp: 0.5 + Math.random() * 0.6, dir: Math.random() < 0.5 ? 1 : -1 };
      this.scene.add(g);
      this.fish.push(g);
    }
  }

  _fireflies(n) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3); const ph = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 40; pos[i * 3 + 1] = 0.5 + Math.random() * 2.5; pos[i * 3 + 2] = (Math.random() - 0.5) * 28; ph[i] = Math.random() * 100; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    this.fireMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
      vertexShader: /* glsl */ `attribute float aPhase; uniform float uTime; varying float vA; void main(){ vec3 p = position; p.x += sin(uTime * 0.7 + aPhase) * 0.8; p.y += sin(uTime * 1.1 + aPhase * 1.3) * 0.35; p.z += cos(uTime * 0.6 + aPhase) * 0.8; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 14.0 * (20.0 / -mv.z); vA = 0.5 + 0.5 * sin(uTime * 3.0 + aPhase * 7.0); }`,
      fragmentShader: /* glsl */ `uniform float uNight; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float a = smoothstep(0.5, 0.05, d) * vA * uNight; gl_FragColor = vec4(1.0, 0.95, 0.55, a); }`,
    });
    this.fireflies = new THREE.Points(geo, this.fireMat);
    this.fireflies.frustumCulled = false;
    this.scene.add(this.fireflies);
  }

  _smoke(origin) {
    this.smoke = [];
    const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xe9e4da, transparent: true, opacity: 0.5, depthWrite: false }));
      s.userData = { origin, t: i / 10 };
      this.scene.add(s);
      this.smoke.push(s);
    }
    this.smokeTex = tex;
  }

  _steam(origin) {
    this.steam = [];
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
      s.userData = { origin, t: i / 5 };
      this.scene.add(s);
      this.steam.push(s);
    }
  }

  update(dt, t, night) {
    // butterflies
    for (const b of this.butterflies) {
      const u = b.userData;
      const a = t * u.sp + u.ph;
      b.position.set(u.cx + Math.cos(a) * u.rad, 0.9 + Math.sin(t * 2.3 + u.ph) * 0.3 + Math.sin(a * 2) * 0.2, u.cz + Math.sin(a * 1.3) * u.rad);
      b.rotation.y = -a + Math.PI / 2;
      const flap = Math.sin(t * 18 + u.ph) * 0.9;
      u.l.rotation.y = Math.PI - flap; u.r.rotation.y = flap;
      b.visible = night < 0.7;
    }
    // birds
    for (const bd of this.birds) {
      const u = bd.userData;
      const a = t * u.sp + u.ph;
      bd.position.set(Math.cos(a) * u.rad, u.h + Math.sin(t * 0.8 + u.ph) * 0.8, Math.sin(a) * u.rad * 0.7);
      bd.rotation.y = -a - Math.PI / 2;
      const flap = Math.sin(t * 9 + u.ph) * 0.7;
      u.l.rotation.z = flap; u.r.rotation.z = -flap;
      bd.visible = night < 0.6;
    }
    // fish
    for (const f of this.fish || []) {
      const u = f.userData;
      const a = t * u.sp * u.dir + u.ph;
      f.position.set(u.pond.x + Math.cos(a) * u.pond.rx * u.r, -0.12 + Math.sin(t * 3 + u.ph) * 0.05, u.pond.z + Math.sin(a) * u.pond.rz * u.r);
      f.rotation.y = -a + (u.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    // shooting stars (night — or whenever someone makes a wish)
    for (const s of this.stars || []) {
      if (s.t < 0) {
        s.next -= dt;
        if (s.next <= 0 && night > 0.5) { s.t = 0; s.force = false; s.next = 10 + Math.random() * 18; }
      } else {
        s.t += dt;
        const u = s.t / 1.1;
        if (u >= 1) { s.t = -1; s.m.visible = false; if (s.force) s.next = 10 + Math.random() * 18; }
        else {
          if (!s.m.visible) {
            s.ax = (Math.random() - 0.5) * 60; s.ay = 26 + Math.random() * 8; s.az = -30 - Math.random() * 20;
            s.dx = -14 - Math.random() * 10; s.dy = -7 - Math.random() * 3;
          }
          s.m.visible = true;
          s.m.position.set(s.ax + s.dx * u, s.ay + s.dy * u, s.az);
          s.m.rotation.z = Math.atan2(s.dy, s.dx);
          s.m.material.opacity = Math.sin(u * Math.PI) * (s.force ? 0.95 : 0.55 + night * 0.4);
        }
      }
    }
    // fireflies
    this.fireMat.uniforms.uTime.value = t;
    this.fireMat.uniforms.uNight.value = night;
    // smoke / steam
    for (const s of this.smoke || []) {
      const u = s.userData; u.t += dt * 0.18; if (u.t > 1) u.t -= 1;
      const k = u.t;
      s.position.set(u.origin.x + Math.sin(k * 6 + t) * 0.3 * k, u.origin.y + k * 3.2, u.origin.z + Math.cos(k * 5) * 0.3 * k);
      const sc = 0.4 + k * 1.4; s.scale.set(sc, sc, 1);
      s.material.opacity = (1 - k) * 0.45 * (0.6 + night * 0.4);
    }
    for (const s of this.steam || []) {
      const u = s.userData; u.t += dt * 0.5; if (u.t > 1) u.t -= 1;
      const k = u.t;
      s.position.set(u.origin.x + Math.sin(k * 8 + t * 2) * 0.05, u.origin.y + k * 0.8, u.origin.z);
      const sc = 0.15 + k * 0.35; s.scale.set(sc, sc, 1);
      s.material.opacity = (1 - k) * 0.35;
    }
  }
}
