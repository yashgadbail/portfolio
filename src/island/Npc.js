import * as THREE from 'three';
import { loadCharacter, MODEL_HEIGHT } from './Player.js';

/**
 * Friendly villagers — Kenney Mini Characters (CC0) with a few clips.
 * mode: 'sit' | 'idle' | 'patrol' (walks between points)
 */
export class Npc {
  constructor(scene, { url, pos, heading = 0, mode = 'idle', seatY = 0, path = null, name = 'Friend', lines = [], chain = [] }) {
    this.scene = scene;
    this.pos = new THREE.Vector3(pos.x, 0, pos.z);
    this.heading = heading;
    this.mode = mode;
    this.seatY = seatY;
    this.path = path;
    this.name = name;
    this.lines = lines;
    this.chain = chain; // story beats, told once, in order
    this.chainIdx = 0;
    this.lineIdx = 0;
    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    this.group.position.y = mode === 'sit' ? seatY : 0;
    this.group.rotation.y = heading;
    scene.add(this.group);
    this.rig = null;
    this.anim = '';
    this.pathT = 0;
    this.talkT = 0;
    loadCharacter(url).then((g) => this._useRig(g)).catch((e) => console.warn('npc model failed', e));
  }

  _useRig(gltf) {
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const h = Math.max(0.01, box.max.y - box.min.y);
    root.scale.setScalar(MODEL_HEIGHT / h);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) { o.material.roughness = 0.85; o.material.metalness = 0; } } });
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    for (const n of ['emote-yes', 'emote-no', 'pick-up', 'interact-right', 'jump']) if (actions[n]) { actions[n].setLoop(THREE.LoopOnce, 1); actions[n].clampWhenFinished = true; }
    this.rig = { root, mixer, actions };
    this.group.add(root);
    this._play(this.mode === 'sit' ? 'sit' : this.mode === 'patrol' ? 'walk' : 'idle', 0);
  }

  _play(name, fade = 0.2) {
    if (!this.rig || !this.rig.actions[name] || this.anim === name) return;
    const next = this.rig.actions[name];
    const prev = this.rig.actions[this.anim];
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== next) prev.fadeOut(fade);
    this.anim = name;
  }

  /** returns the next line to say: story chain first (once, in order), then small talk */
  talk() {
    this.talkT = 2.0;
    if (this.rig) { this._play('emote-yes', 0.1); }
    if (this.chainIdx < this.chain.length) return this.chain[this.chainIdx++];
    const l = this.lines[this.lineIdx % this.lines.length];
    this.lineIdx++;
    return l;
  }

  /** true once every story beat has been heard */
  get storyDone() { return this.chainIdx >= this.chain.length; }

  update(dt, t, playerPos) {
    if (!this.rig) return;
    const R = this.rig;
    if (this.talkT > 0) {
      this.talkT -= dt;
      // face the player while talking
      if (this.mode !== 'sit') {
        const target = Math.atan2(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
        let diff = target - this.heading; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        this.heading += diff * Math.min(1, dt * 6);
      }
      if (this.talkT <= 0) this._play(this.mode === 'sit' ? 'sit' : this.mode === 'patrol' ? 'walk' : 'idle');
    } else if (this.mode === 'patrol' && this.path) {
      this.pathT += dt * 0.9;
      const n = this.path.length;
      const seg = Math.floor(this.pathT) % n, f = this.pathT - Math.floor(this.pathT);
      const a = this.path[seg], b = this.path[(seg + 1) % n];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const speedScale = 1.4 / Math.max(len, 0.1);
      const ff = Math.min(1, f * speedScale * len * 0.5 + f);
      void ff;
      this.pos.set(a[0] + (b[0] - a[0]) * f, 0, a[1] + (b[1] - a[1]) * f);
      this.heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
      this._play('walk');
      R.actions.walk && (R.actions.walk.timeScale = 1.1);
    } else if (this.mode === 'idle') {
      // occasional look-around via tiny heading wobble
      this.heading += Math.sin(t * 0.5) * 0.002;
      if (Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z) < 3.5) {
        const target = Math.atan2(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
        let diff = target - this.heading; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        this.heading += diff * Math.min(1, dt * 3);
      }
    }
    R.mixer.update(dt);
    this.group.position.set(this.pos.x, this.mode === 'sit' ? this.seatY : 0, this.pos.z);
    this.group.rotation.y = this.heading;
  }
}
