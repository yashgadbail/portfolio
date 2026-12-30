// Things that happen beside the road, and things that wait to be found. Every world gets its own as soon as it stands; nothing here is needed to finish the ride.
import * as THREE from 'three';
import './surprises.css';
import { ready } from './worlds/index.js';
import { CASTLE } from './land.js';
import { CUES } from './sound-cues.js';
import { MORE } from './surprises-sound.js';
import { silent } from './surprises-film.js';

const KEY = 'ride-secrets', PARTS = { valley: () => import('./surprises-valley.js'), ocean: () => import('./surprises-ocean.js'), desert: () => import('./surprises-desert.js'), jungle: () => import('./surprises-jungle.js'), scrap: () => import('./surprises-scrap.js'), city: () => import('./surprises-city.js'), cinema: () => import('./surprises-cinema.js') };
/** every secret there is, from the first find on; a part that could not be built takes its own away again */
const OF = { valley: ['crow', 'gate'], ocean: ['chair'], desert: ['morse'], jungle: ['trap'], scrap: ['robot'], city: ['bits'], cinema: ['play'] }, SECRETS = new Set(['film', 'bell', 'back', ...Object.values(OF).flat()]);
const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'];
// not yet judged in a picture: only with ?eggs=all. Take a name out of this list to switch it on for everybody
if (!/eggs=all/.test(location.search)) for (const n of ['desert', 'jungle', 'cinema']) { for (const k of OF[n]) SECRETS.delete(k); delete PARTS[n]; }
const frame = () => new Promise((r) => setTimeout(r, 16)), v = new THREE.Vector3();

class Surprises {
  constructor(g, get) {
    this.g = g; this.get = get; this.parts = {}; this.runs = {}; this.asked = new Set(); this.was = {}; this.lines = []; this.gap = 0; this.t = 0; this.found = new Set(); this.r = g.rider; this.dt = 0; this.queue = Promise.resolve(); this.rings = []; this.back = 0; this.code = 0; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.ball = new THREE.Sphere();
    try { for (const k of JSON.parse(localStorage.getItem(KEY) ?? '[]')) this.found.add(k); } catch { /* no memory, then every visit is the first */ }
    for (const k in MORE) CUES[k] ??= MORE[k];
    this.film = silent(g); addEventListener('keydown', (e) => { if (e.repeat || g.story.mode !== 'ride') return; this.code = e.code === CODE[this.code] ? this.code + 1 : e.code === CODE[0] ? (this.code === 2 ? 2 : 1) : 0; if (this.code === CODE.length) { this.code = 0; if (this.film.start()) this.secret('film', null, 0.8); } });
    // the bell is rung where nothing else is to be done
    const q = g.quest, press = q.press.bind(q); q.press = () => { const did = press(); if (!did && g.story.mode === 'ride' && g.rider.ride?.name === 'cycle' && g.cross.here === 'valley' && !g.cross.now) this.ring(); return did; };
  }
  get total() { return SECRETS.size; }
  names() { return [...SECRETS].join(' '); }
  /** a secret was found: its line, then how many there are. Told once; found again it stays quiet */
  secret(id, text, wait = 0) {
    if (this.found.has(id)) return false; this.found.add(id); try { localStorage.setItem(KEY, JSON.stringify([...this.found])); } catch { /* then not */ }
    const n = [...this.found].filter((k) => SECRETS.has(k)).length, all = n >= SECRETS.size; if (text) this.say(text, 5.5, wait); this.say(all ? `All ${n} secrets. Whoever looks this closely should write to me.` : `${n} of ${SECRETS.size} secrets`, all ? 7 : 3.4, text ? 0 : wait); this.g.sound?.cue?.('found', {}); return true;
  }
  say(text, sec = 5, wait = 0) { this.lines.push([text, sec, wait]); }
  /** is this place in the picture */
  sees(x, y, z, r = 1) { this.ball.center.set(x, y, z); this.ball.radius = r; return this.fr.intersectsSphere(this.ball); }
  far(x, z) { const p = this.g.rider.root.position; return Math.hypot(p.x - x, p.z - z); }
  /** shows something new to the graphics card before anybody sees it */
  async bring(scene, parent, group) {
    const g = this.g; group.visible = false; parent.add(group); const T = new Set(); group.traverse((m) => { for (const k of [m.material ?? []].flat()) for (const n in k) if (k[n]?.isTexture && k[n].image) T.add(k[n]); }); for (const t of T) { g.renderer.initTexture(t); await frame(); } await ready(g, scene); group.visible = true;
  }
  async build(n) { try { const w = n === 'valley' ? { scene: this.g.scene, root: this.g.scene } : this.g.cross.worlds[n]; if (!w) return; const p = await (await PARTS[n]()).build(this, w); if (n !== 'valley' && this.g.cross.worlds[n] !== w) return; this.parts[n] = p; this.runs[n] = () => p.update(this.dt, this.g.t, this.g.rider); (window.__log ??= []).push([n + ' surprises', Math.round(performance.now())]); } catch (e) { if (n !== 'valley' && !this.g.cross.worlds[n]) return; for (const k of OF[n]) SECRETS.delete(k); console.error('surprises', n, e); } }
  /** for tests: when everything asked for stands */
  async built() { this.ask(); await this.queue; }
  ask() { const x = this.g.cross; for (const n in PARTS) if (!this.asked.has(n) && (n === 'valley' ? this.g.hobbies || this.g.failed?.hobbies : x.worlds[n])) { this.asked.add(n); this.queue = this.queue.then(() => this.build(n)); } }
  /** a world was let go, and its surprises with it */
  forget(n) { if (!this.asked.has(n)) return; this.queue = this.queue.then(() => { delete this.parts[n]; delete this.runs[n]; this.was[n] = false; this.asked.delete(n); }); delete this.runs[n]; delete this.parts[n]; }
  ring() {
    const t = this.t, p = this.g.rider.root.position; if (Math.hypot(p.x - CASTLE.x, p.z - CASTLE.z) > 330) return; this.rings = this.rings.filter((q) => t - q < 7); this.rings.push(t); if (this.rings.length < 3 || this.answer > t) return; this.rings.length = 0; this.answer = t + 24; for (let i = 0; i < 3; i++) this.toll.push(t + 1.6 + i * 3.1);
    this.say('The castle has a bell, too.', 5, 2.4); this.secret('bell', null, 9);
  }
  toll = [];
  update(dt, t, r) {
    const g = this.g, x = g.cross; this.t += dt; this.dt = dt; if ((this.tick = (this.tick ?? 0) + 1) % 60 === 1) this.ask(); g.camera.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse));
    for (const n in this.parts) { const on = x.shows(n); if (on) { if (!this.was[n]) this.parts[n].begin?.(r); x.as(n, this.runs[n]); } this.was[n] = on; }
    while (this.toll.length && this.toll[0] <= this.t) { this.toll.shift(); if (x.here === 'valley') { v.copy(CASTLE); g.sound?.cue?.('toll', v); this.parts.valley?.startle(); } }
    if (x.now || g.story.mode !== 'ride') this.back = 0; else if (r.dir < 0 && !r.free) { this.back += r.v * dt; if (this.back > 70) this.secret('back', 'This way round, every good story ends somewhere ordinary.'); } else if (!r.free) this.back = 0;
    this.film.update(dt);
    if (this.gap > 0) this.gap -= dt; else if (this.lines.length && !x.now && !this.film.on) { const l = this.lines[0]; if (l[2] > 0) l[2] -= dt; else { this.lines.shift(); g.quest.tell(l[0], l[1]); this.gap = l[1] + 0.4; } }
  }
}
export async function surprises(g, get) { return new Surprises(g, get); }
