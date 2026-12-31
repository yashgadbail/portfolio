// The thread through all worlds: six film reels rolled away, and in every world he wins one back. Also shows what can be done right now, and keeps pictures for the show at the end.
import * as THREE from 'three';
import './quest.css'; import { REEL } from './icons.js';
import { at } from './land.js';
import { paint } from './look.js';
import { clamp, lerp, smooth } from './noise.js';
import { REELS } from './reels.js'; export { REELS };
const OWN = { valley: { goal: 'Win the six films back.' }, ocean: { goal: 'Stay ahead of the wave.' } }, NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six'], BIG = 1.72, RAD = 0.21 * BIG;
const el = (t, c, h = '') => { const e = document.createElement(t); e.className = c; e.innerHTML = h; return e; };
const p = new THREE.Vector3(), q0 = new THREE.Vector3(), q1 = new THREE.Vector3();
export class Quest {
  constructor(g, model) {
    this.g = g; this.won = new Set(); this.photos = []; this.at = null; this.left = 0; this.loose = [];
    model.traverse((m) => { if (!m.isMesh) return; const f = /film/i.test(m.material.name), s = m.material; m.material = paint(new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, metalnessMap: s.metalnessMap, color: f ? 0xffffff : new THREE.Color(1.9, 1.95, 2.0), metalness: f ? 0 : 0.35, roughness: f ? 0.34 : 0.5 }), { key: 'reel' }); m.castShadow = true; m.receiveShadow = true; });
    this.model = new THREE.Group(); model.position.set(0, 0, 0); this.model.add(model); this.model.scale.setScalar(BIG); this.model.rotation.order = 'YZX'; this.model.visible = false; g.rider.root.add(this.model);      // rides along unseen, so that every world gets to know it before it is needed
    this.hud = el('div', 'quest', `<div class="reels" role="img" aria-label="0 of 6 film reels won">${REEL.repeat(6)}</div><p class="goal"></p>`); this.goal = this.hud.querySelector('.goal'); this.icons = [...this.hud.querySelectorAll('svg')]; this.btn = el('button', 'act'); this.btn.type = 'button'; this.btn.setAttribute('aria-keyshortcuts', 'Space'); this.btn.onclick = () => this.press(); g.story.place(this); this.told = new Set();
  }
  /** what the space bar means here */
  get can() { const g = this.g, x = g.cross; if (x.now || g.director?.now || g.story.mode !== 'ride') return null; const w = x.here === 'valley' ? g.hobbies : x.worlds[x.here]; return w?.act ? w : g.counter?.act ? g.counter : null; }
  press() { const w = this.can; if (w) { w.action(this.g.rider); this.btn.classList.remove('on'); return true; } if (this.g.story.mode === 'ride' && this.g.rider.ride?.name === 'cycle') this.g.sound?.cue?.('bell', {}); return false; }
  show(text, sec = 7) { this.goal.innerHTML = text; this.left = sec; if (!/^<b>\d/.test(text)) this.g.story.say(this.goal.textContent); }
  count(i, n, noun) { if (this.quiet) return; this.show(`<b>${i} of ${n}</b> ${noun ?? ''}`, 4.5); if (i >= n) this.show(`<b>${i} of ${n}</b> ${noun ?? ''}`, 3); }
  tell(text, sec = 4) { this.g.story.tell(text, sec); }
  snap(label) { this.want = label; }
  /** right after the picture was drawn, while it still exists */
  after() {
    if (!this.want) return; const s = this.g.renderer.domElement, c = document.createElement('canvas'), A = 16 / 9, a = s.width / s.height, w = a > A ? s.height * A : s.width, h = w / A, x = c.getContext('2d'); c.width = 960; c.height = 540; if (h <= s.height) x.drawImage(s, (s.width - w) / 2, (s.height - h) * 0.42, w, h, 0, 0, 960, 540); else { x.drawImage(s, 0, 0, 960, 540); }
    this.photos.push({ canvas: c, label: this.want, world: this.g.cross.here }); if (this.photos.length > 24) this.photos.shift(); this.want = null;
  }
  copy() { const m = this.model.clone(); m.rotation.order = 'YZX'; m.visible = true; m.scale.setScalar(BIG); return m; }
  /** at the very start: all six of them overtake him and are gone */
  spill() { if (this.done || this.g.story.calm) return; this.done = true; const s = this.g.rider.s, L = [[0, -1.15, 11.5], [2.2, 0.35, 12.6], [4.1, 1.30, 10.6], [5.2, -0.55, 13.4], [7.6, 0.95, 12.2], [9.4, -1.30, 11.0]]; this.loose = L.map(([b, side, v], i) => { const m = this.copy(); this.g.scene.add(m); return { m, s: s - 5 - b, side, v, spin: i, out: 46 + i * 9, dir: side > 0 ? 1 : -1, t: 0, wob: i * 1.7 }; }); this.g.sound?.cue?.('spill', {}); }
  /** the goal of a world is reached: its reel rolls out of the verge and along the road ahead of him */
  /** a reel rolls onto the road; with no room left before a big scene he simply has it, and during a scene it waits */
  reel(world) { if (this.won.has(world) || this.roll) return; { const D = this.g.director, x = this.g.cross, r = this.g.rider, q = D?.on && D.L.find((o) => o.kind === 'escape' && o.world === x.here && o.leg === x.leg && !D.done.has(o.id)); if (D?.now || q && r.s > q.s0 - 18) { this.owed = world; return; } if (q && r.s > q.s0 - 62) return this.give(world); } const g = this.g, r = g.rider, dir = r.side > 0.2 ? -1 : 1; this.model.visible = true; g.cross.views[g.cross.here].scene.add(this.model); this.roll = { world, m: this.model, s: r.s + 25 * r.dir, d: r.dir, side: 4.6 * dir, dir, v: Math.max(3, r.v * 0.55), spin: 0, t: 0, wob: 0 }; this.show('There it is. Catch the reel.', 6); g.sound?.cue?.('roll', {}); }
  /** won while a scene was playing: it is in his bag as soon as he can look again */
  give(world) { this.owed = null; if (this.won.has(world)) return; this.won.add(world); this.got(); }
  /** puts a rolling reel onto the ground of the world we are in */
  lay(q, dt, yaw) {
    const r = this.g.rider, x = this.g.cross; r.way.at(q.s, q.side, p); const h = p.heading, y = r.way.ground(p.x, p.z, q.s, q.side); q.spin += q.v * dt / RAD; q.wob += dt; q.m.position.set(p.x, y + RAD * 0.985, p.z); q.m.rotation.set(-q.spin, h + (q.d < 0 ? Math.PI : 0) + yaw + 0.05 * Math.sin(q.wob * 2.7), clamp(yaw * 0.5, -0.4, 0.4) + 0.045 * Math.sin(q.wob * 3.9)); return y;
  }
  end() { const q = this.roll; this.roll = null; this.model.visible = false; this.model.scale.setScalar(BIG); this.g.rider.root.add(this.model); this.won.add(q.world); this.got(); }
  got() { const n = this.won.size; this.icons.forEach((e, i) => e.classList.toggle('won', this.won.has(REELS[i]))); this.hud.firstChild.setAttribute('aria-label', `${n} of 6 film reels won`); this.show(n < 6 ? `Reel <b>${NUM[n]} of six</b> is yours.` : 'All six films are back.', 5); this.g.sound?.cue?.('reel', {}); }
  update(dt) {
    const g = this.g, x = g.cross, r = g.rider, on = g.story.mode === 'ride'; this.hud.classList.toggle('on', on);
    if (on && !x.now && x.here !== this.at) { const first = this.at === null; this.at = x.here; this.left = 0; const home = x.here === 'valley' && (x.leg > 0 || this.won.has('valley')), w = OWN[x.here] ?? x.worlds[x.here]?.quest; if (this.roll) this.end(); this.quiet = home; if (w?.goal && !home && !(x.here in OWN && this.won.has(x.here))) this.wait = [first && !g.teller?.due ? 2.4 : 0.6, w.goal];
      if (first && g.counter?.hello) { const n = this.won.size; g.counter.hello = false; this.wait = [0.6, n ? `Welcome back. ${n} of 6 reels are yours again.` : 'Welcome back. Your best scores are here again.']; } }
    if (this.wait && !g.teller?.due && (this.wait[0] -= dt) < 0) { this.show(this.wait[1], 8); this.wait = null; }
    if (on && !x.now && !this.roll && !g.director?.now) { if (x.here === 'valley' && r.s > 118 && r.s < 176) this.reel('valley'); if (x.here === 'ocean' && r.s > 616 && r.s < 640) this.reel('ocean'); }
    if (this.owed && on && !x.now && !g.director?.now && !this.roll) this.give(this.owed);
    this.left -= dt; this.goal.classList.toggle('on', on && this.left > 0 && !x.now); const a = this.can; if (a && a.act !== this.said) { this.said = a.act; const t = a.act[0].toUpperCase() + a.act.slice(1); this.btn.innerHTML = `<kbd aria-hidden="true">Space</kbd><span>${t}</span>`; if (!this.told.has(t)) { this.told.add(t); this.g.story.say(this.g.story.ui.classList.contains('touch') ? `${t}: button at the bottom right.` : `${t}: press the space bar.`); } } if (!a) this.said = null; this.btn.classList.toggle('on', !!a);
    for (const q of this.loose) { q.t += dt; const past = clamp(q.s - q.out, 0, 40), yaw = q.dir * -0.55 * smooth(0, 6, past); q.s += q.v * Math.cos(yaw) * dt; q.side += -Math.sin(yaw) * q.v * dt; this.lay(q, dt, yaw); q.gone = Math.abs(q.side) > 5.5 || q.t > 14; if (q.gone) q.m.removeFromParent(); } if (this.loose.length) this.loose = this.loose.filter((q) => !q.gone);
    const q = this.roll; if (!q) return; q.t += dt;
    if (q.up === undefined) {
      // it rolls the way he rides. Out in the open he may pass it: then it waits, and once he is back on the road it comes along again
      if (!r.free) { if ((q.s - r.s) * r.dir < -4) { q.s = r.s + 24 * r.dir; q.side = 4.6 * q.dir; q.t = 0; q.yaw = undefined; } q.d = r.dir; } const off = r.free && Math.abs(q.side - r.side) > 2.4, ds = (q.s - r.s) * q.d, near = smooth(20, 7, ds), want = r.side + q.dir * 1.25, free = Math.abs(want) < 1.65 ? want : r.side - q.dir * 1.25, aim = lerp(1.05 * q.dir, clamp(free, -1.65, 1.65), near), was = q.side; q.v = lerp(q.v, off && ds < 14 ? 0 : r.v * 0.42, 1 - Math.exp(-0.9 * dt)); q.side = lerp(q.side, aim, 1 - Math.exp(-(q.t < 1.2 ? 1.6 : 2.4) * dt)); q.s += q.v * q.d * dt; const yaw = -Math.atan2(q.d * (q.side - was) / Math.max(dt, 1e-4), Math.max(q.v, 1.5)); q.yaw = lerp(q.yaw ?? yaw, yaw, 1 - Math.exp(-9 * dt)); this.lay(q, dt, q.yaw + 0.42 * Math.sin(q.t * 2.1 + 0.6) * smooth(0.5, 1.6, q.t));
      const edge = x.ends(); if (!off && Math.abs(ds) < 1.25 || edge - r.s < 30) { q.up = 0; q.from = q.m.position.clone().sub(r.root.position); q.rot = q.m.rotation.clone(); }
    } else {
      // it jumps off the ground, into the bag on his back
      q.up += dt / 0.62; const k = clamp(q.up), e = k * k * (3 - 2 * k), h = r.heading; q0.set(Math.sin(h) * 0.12, 1.28, Math.cos(h) * 0.12); q1.copy(q.from).lerp(q0, e); q1.y += Math.sin(k * Math.PI) * 0.42; q1.addScaledVector(p.set(-Math.cos(h), 0, Math.sin(h)), Math.sin(k * Math.PI) * -0.30 * q.dir); q.m.position.copy(r.root.position).add(q1); q.m.rotation.set(q.rot.x - e * 4.4, q.rot.y, q.rot.z + e * 0.5); q.m.scale.setScalar(BIG * lerp(1, 0.42, smooth(0.45, 1, k))); if (k >= 1) this.end();
    }
  }
}
