// The thread through all worlds: the star that runs them is burning out, and in every world he wins one of the six relics that can save it. Also shows what can be done right now, and keeps pictures for the show at the end.
import * as THREE from 'three';
import './quest.css'; import { ICON } from './icons.js'; import { BIG, RAD, RELICS, Relics, named } from './relics.js';
import { at } from './land.js';
import { clamp, lerp, smooth } from './noise.js';
import { REELS } from './reels.js'; export { REELS };
const OWN = { valley: { goal: 'Find the six relics.' }, ocean: { goal: 'Stay ahead of the wave.' } }, NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
const el = (t, c, h = '') => { const e = document.createElement(t); e.className = c; e.innerHTML = h; return e; };
const p = new THREE.Vector3(), q0 = new THREE.Vector3(), q1 = new THREE.Vector3();
export class Quest {
  constructor(g, model) {
    this.g = g; this.won = new Set(); this.photos = []; this.at = null; this.left = 0; this.loose = [];
    const K = (this.K = new Relics(model)); this.model = new THREE.Group(); for (const w of REELS) this.model.add(K.R[w]); this.model.visible = false; g.rider.root.add(this.model);      // they ride along unseen, so that every world gets to know them before they are needed
    this.hud = el('div', 'quest', `<div class="reels" role="img" aria-label="0 of 6 relics found">${REELS.map((w) => ICON[w]).join('')}</div><p class="goal"></p>`); this.goal = this.hud.querySelector('.goal'); this.icons = [...this.hud.querySelectorAll('svg')]; this.btn = el('button', 'act'); this.btn.type = 'button'; this.btn.setAttribute('aria-keyshortcuts', 'Space'); this.btn.onclick = () => this.press(); g.story.place(this); this.told = new Set();
  }
  /** what the space bar means here */
  get can() { const g = this.g, x = g.cross; if (x.now || g.director?.now || g.story.mode !== 'ride') return null; const w = x.here === 'valley' ? g.hobbies : x.worlds[x.here]; return w?.act ? w : g.counter?.act ? g.counter : null; }
  press() { const w = this.can; if (w) { w.action(this.g.rider); this.btn.classList.remove('on'); return true; } if (this.g.story.mode === 'ride' && this.g.rider.ride?.name === 'cycle') { this.g.sound?.cue?.('bell', {}); if (++this.rang === 3) this.g.teller?.ask('bell'); } return false; }
  rang = 0;
  show(text, sec = 7) { this.goal.innerHTML = text; this.left = sec; if (!/^<b>\d/.test(text)) this.g.story.say(this.goal.textContent); }
  count(i, n, noun) { if (this.quiet) return; this.show(`<b>${i} of ${n}</b> ${noun ?? ''}`, 4.5); if (i >= n) this.show(`<b>${i} of ${n}</b> ${noun ?? ''}`, 3); }
  tell(text, sec = 4) { this.g.story.tell(text, sec); }
  snap(label) { this.want = label; }
  /** right after the picture was drawn, while it still exists */
  after() {
    if (!this.want) return; const s = this.g.renderer.domElement, c = document.createElement('canvas'), A = 16 / 9, a = s.width / s.height, w = a > A ? s.height * A : s.width, h = w / A, x = c.getContext('2d'); c.width = 960; c.height = 540; if (h <= s.height) x.drawImage(s, (s.width - w) / 2, (s.height - h) * 0.42, w, h, 0, 0, 960, 540); else { x.drawImage(s, 0, 0, 960, 540); }
    this.photos.push({ canvas: c, label: this.want, world: this.g.cross.here }); if (this.photos.length > 24) this.photos.shift(); this.want = null;
  }
  copy(w) { return this.K.copy(w); }
  /** at the very start: all six of them overtake him and are gone */
  spill() { if (this.done || this.g.story.calm) return; this.done = true; const s = this.g.rider.s, L = [[0, -1.15, 11.5], [2.2, 0.35, 12.6], [4.1, 1.30, 10.6], [5.2, -0.55, 13.4], [7.6, 0.95, 12.2], [9.4, -1.30, 11.0]]; this.loose = L.map(([b, side, v], i) => { const m = this.copy(REELS[i]); this.g.scene.add(m); return { m, s: s - 5 - b, side, v, spin: i, out: 46 + i * 9, dir: side > 0 ? 1 : -1, t: 0, wob: i * 1.7 }; }); this.g.sound?.cue?.('spill', {}); }
  /** the goal of a world is reached: its relic rolls out of the verge and along the road ahead of him; with no room left before a big scene he simply has it, and during a scene it waits */
  reel(world) { if (this.won.has(world) || this.roll) return; { const D = this.g.director, x = this.g.cross, r = this.g.rider, q = D?.on && D.L.find((o) => o.kind === 'escape' && o.world === x.here && o.leg === x.leg && !D.done.has(o.id)); if (D?.now || q && r.s > q.s0 - 18) { this.owed = world; return; } if (q && r.s > q.s0 - 62) return this.give(world); } const g = this.g, r = g.rider, dir = r.side > 0.2 ? -1 : 1; const m = this.K.R[world]; g.cross.views[g.cross.here].scene.add(m); this.roll = { world, m, s: r.s + 25 * r.dir, d: r.dir, side: 4.6 * dir, dir, v: Math.max(3, r.v * 0.55), spin: 0, t: 0, wob: 0 }; this.show(`There it goes. Catch ${named(world)}.`, 6); g.sound?.cue?.('roll', {}); }
  /** won while a scene was playing: it is in his bag as soon as he can look again */
  give(world) { this.owed = null; if (this.won.has(world)) return; this.won.add(world); this.got(world); }
  /** puts a rolling relic onto the ground of the world we are in. Only the valley has a road that climbs; every other world lies flat, at the height he is riding at */
  lay(q, dt, yaw) {
    const r = this.g.rider, x = this.g.cross; r.way.at(q.s, q.side, p); const h = p.heading, y = r.way.ground(p.x, p.z, q.s, q.side) + (x.here === 'valley' ? 0 : r.y0 - r.way.base(q.s)); q.spin += q.v * dt / RAD; q.wob += dt; q.m.position.set(p.x, y + RAD * 0.985, p.z); q.m.rotation.set(0, h + (q.d < 0 ? Math.PI : 0) + yaw, 0); Relics.roll(q.m, q.spin, 0.10 * Math.sin(q.wob * 2.7) + clamp(yaw * 0.35, -0.25, 0.25)); Relics.live(q.m, q.wob); return y;
  }
  end() { const q = this.roll; this.roll = null; q.m.scale.setScalar(BIG); this.model.add(q.m); this.won.add(q.world); this.got(q.world); }
  got(w) { const n = this.won.size, T = this.g.teller; this.icons.forEach((e, i) => e.classList.toggle('won', this.won.has(REELS[i]))); this.hud.firstChild.setAttribute('aria-label', `${n} of 6 relics found`); this.show(n < 6 ? `You have ${named(w)}. Relic <b>${NUM[n]} of six</b>.` : `You have ${named(w)}. <b>All six relics</b> are here.`, 5); this.g.sound?.cue?.('reel', {}); T?.ask(`relic-${w}`, 16); if (n === 3) T?.ask('half', 45); if (n === 5) T?.ask('five', 45); }
  update(dt) {
    const g = this.g, x = g.cross, r = g.rider, on = g.story.mode === 'ride'; this.hud.classList.toggle('on', on);
    if (on && !x.now && x.here !== this.at) { const first = this.at === null; this.at = x.here; this.left = 0; const home = x.here === 'valley' && (x.leg > 0 || this.won.has('valley')), w = OWN[x.here] ?? x.worlds[x.here]?.quest; if (this.roll) this.end(); this.quiet = home; if (w?.goal && !home && !(x.here in OWN && this.won.has(x.here))) this.wait = [first && !g.teller?.due ? 2.4 : 0.6, w.goal];
      if (first && g.counter?.hello) { const n = this.won.size; g.counter.hello = false; this.wait = [0.6, n ? `Welcome back. ${n} of 6 relics are yours again.` : 'Welcome back. Your best scores are here again.']; } }
    if (this.wait && !g.teller?.due && (this.wait[0] -= dt) < 0) { this.show(this.wait[1], 8); this.wait = null; }
    if (on && !x.now && !this.roll && !g.director?.now) { if (x.here === 'valley' && r.s > 118 && r.s < 176) this.reel('valley'); if (x.here === 'ocean' && r.s > 616 && r.s < 640) this.reel('ocean'); }
    if (this.owed && on && !x.now && !g.director?.now && !this.roll) this.give(this.owed);
    this.left -= dt; this.goal.classList.toggle('on', on && this.left > 0 && !x.now); const a = this.can; if (a && a.act !== this.said) { this.said = a.act; const t = a.act[0].toUpperCase() + a.act.slice(1); this.btn.innerHTML = `<kbd aria-hidden="true">Space</kbd><span>${t}</span>`; if (!this.told.has(t)) { this.told.add(t); this.g.story.say(this.g.story.ui.classList.contains('touch') ? `${t}: button at the bottom right.` : `${t}: press the space bar.`); } } if (!a) this.said = null; this.btn.classList.toggle('on', !!a);
    for (const q of this.loose) { q.t += dt; const past = clamp(q.s - q.out, 0, 40), yaw = q.dir * -0.55 * smooth(0, 6, past); q.s += q.v * Math.cos(yaw) * dt; q.side += -Math.sin(yaw) * q.v * dt; this.lay(q, dt, yaw); q.gone = Math.abs(q.side) > 5.5 || q.t > 14; if (q.gone) q.m.removeFromParent(); } if (this.loose.length) this.loose = this.loose.filter((q) => !q.gone);
    const q = this.roll; if (!q) return; q.t += dt;
    if (q.up === undefined) {
      // it rolls the way he rides. Out in the open he may pass it: then it waits, and once he is back on the road it comes along again
      if (!r.free) { if ((q.s - r.s) * r.dir < -4) { q.s = r.s + 24 * r.dir; q.side = 4.6 * q.dir; q.t = 0; q.yaw = undefined; } q.d = r.dir; } const off = r.free && Math.abs(q.side - r.side) > 2.4, ds = (q.s - r.s) * q.d, near = smooth(20, 7, ds), want = r.side + q.dir * 1.25, free = Math.abs(want) < 1.65 ? want : r.side - q.dir * 1.25, aim = lerp(1.05 * q.dir, clamp(free, -1.65, 1.65), near), was = q.side; q.v = lerp(q.v, off && ds < 14 ? 0 : r.v * 0.42, 1 - Math.exp(-0.9 * dt)); q.side = lerp(q.side, aim, 1 - Math.exp(-(q.t < 1.2 ? 1.6 : 2.4) * dt)); q.s += q.v * q.d * dt; const yaw = -Math.atan2(q.d * (q.side - was) / Math.max(dt, 1e-4), Math.max(q.v, 1.5)); q.yaw = lerp(q.yaw ?? yaw, yaw, 1 - Math.exp(-9 * dt)); this.lay(q, dt, q.yaw + 0.42 * Math.sin(q.t * 2.1 + 0.6) * smooth(0.5, 1.6, q.t));
      const edge = x.ends(); if (!off && Math.abs(ds) < 1.25 || edge - r.s < 30) { q.up = 0; q.from = q.m.position.clone().sub(r.root.position); }
    } else {
      // it jumps off the ground, into the bag on his back
      q.up += dt / 0.62; const k = clamp(q.up), e = k * k * (3 - 2 * k), h = r.heading; q0.set(Math.sin(h) * 0.12, 1.28, Math.cos(h) * 0.12); q1.copy(q.from).lerp(q0, e); q1.y += Math.sin(k * Math.PI) * 0.42; q1.addScaledVector(p.set(-Math.cos(h), 0, Math.sin(h)), Math.sin(k * Math.PI) * -0.30 * q.dir); q.m.position.copy(r.root.position).add(q1); Relics.roll(q.m, q.spin += dt * 5 * (1 - e)); q.m.scale.setScalar(BIG * lerp(1, 0.36, smooth(0.35, 1, k))); if (k >= 1) this.end();
    }
  }
}
