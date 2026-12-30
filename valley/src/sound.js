// Every sound is made here while you ride; no recording is loaded. This file holds the desk: one bus for each world, one for what he rides, one for the music, a single echo and a limiter.
// What the worlds and engines sound like: sound-worlds.js. Things that happen once: sound-cues.js. The music: sound-music.js. The raw material: sound-make.js.
import { clamp, lerp, smooth } from './noise.js';
import { echo, make } from './sound-make.js';
import { FILM, Layer, PLACES, RIDES, SIDES } from './sound-worlds.js';
import { CUES, NOTES } from './sound-cues.js';
import { Score } from './sound-music.js';
const LOUD = 0.85, FULL = 90;                                            // the desk; and how many single noises may sound at once

/** a small group of nodes for one single noise. When its last source has ended it takes itself apart */
class Shot {
  constructor(S, to, { t = 0, v = 1, pan } = {}) { this.S = S; this.t = Math.max(t, S.c.currentTime + 0.004); this.all = []; this.end = 0; this.out = to; if (pan !== undefined) { const p = this.add(S.c.createStereoPanner()); p.pan.value = pan; p.connect(to); this.out = p; } if (v !== 1) this.out = this.gain(v, this.out); }
  add(n) { this.all.push(n); return n; }
  gain(v, to) { return this.add(this.S.gain(v, to)); }
  filter(type, f, q = 0.7, to) { const l = this.add(this.S.c.createBiquadFilter()); l.type = type; l.frequency.value = f; l.Q.value = q; if (to) l.connect(to); return l; }
  run(n, at, len, to, from) { const a = this.t + at, e = a + len; if (to) n.connect(to); from === undefined ? n.start(a) : n.start(a, from); n.stop(e); if (e > this.end) { this.end = e; this.last = n; } return n; }
  osc(type, f, at, len, to) { const o = this.add(this.S.c.createOscillator()); o.type = type; o.frequency.value = f; return this.run(o, at, len, to); }
  noise(name, at, len, to, { rate = 1, loop = false, from = 0 } = {}) { const s = this.add(this.S.c.createBufferSource()); s.buffer = this.S.buf(name); s.loop = loop; s.playbackRate.value = rate; return this.run(s, at, len, to, from); }
  done() { const S = this.S, all = this.all; S.shots++; S.nodes += all.length; this.last.onended = () => { for (const n of all) n.disconnect(); S.shots--; S.nodes -= all.length; }; }
}

const hall = (rate) => { const e = echo(rate), ir = new AudioBuffer({ numberOfChannels: 2, length: e[0].length, sampleRate: rate }); e.forEach((d, i) => ir.copyToChannel(d, i)); return ir; };
export class Sound {
  constructor() {
    try { this.on = localStorage.getItem('ride-muted') !== '1'; } catch { this.on = true; }
    this.t = 0; this.shots = this.nodes = this.open = 0; this.soon = []; this.B = {}; this.raw = new Map(); this.quiet = this.hush = this.beat = this.duck = this.way = this.off = 0; this.here = null; this.heard = {};
    this.m = { v: 0, q: 0, load: 0, cycle: 1, wheel: 0, off: 0, coast: false, dt: 0 }; this.score = new Score(this); this.sides = {}; for (const n in SIDES) this.sides[n] = { until: 0, o: null };      // notes from the game are kept here even before there is any sound
    try { const w = new Worker(new URL('./sound.worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { if (data) { if (!this.B[data[0]]) this.raw.set(data[0], data); } else w.terminate(); }; w.onerror = () => w.terminate(); } catch { /* then each of them is made when it is needed */ }
  }
  /** while the title is showing: what the worker has finished is laid ready, one piece at a time, so that the first key press costs nothing */
  ahead() { if (this.c) return false; if (!this.idle) { try { this.idle = new (window.AudioContext || window.webkitAudioContext)(); this.idle.suspend(); } catch { this.idle = {}; } return true; } if (!this.ir) { this.ir = hall(this.idle.sampleRate ?? 48000); return true; } const n = this.raw.keys().next().value; if (!n) return false; this.buf(n); return true; }
  /** needs a click or a key first; browsers insist on that */
  start(ctx) {
    this.asked = true; if (this.c) { if (this.on && this.c.state === 'suspended') this.c.resume(); return; } if (!this.on && !ctx) return;
    const c = (this.c = ctx ?? (this.idle?.resume ? this.idle : new (window.AudioContext || window.webkitAudioContext)())); this.offline = !!ctx; if (!ctx && c === this.idle) c.resume();
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 10; lim.ratio.value = 7; lim.attack.value = 0.004; lim.release.value = 0.22;
    const lid = c.createWaveShaper(); lid.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.45 ? a : 0.45 + 0.24 * Math.tanh((a - 0.45) / 0.24)); });      // nothing ever gets past -3 dB
    this.out = this.gain(0); this.out.connect(lim).connect(lid).connect(c.destination); this.out.gain.setTargetAtTime(this.on ? LOUD : 0, c.currentTime, 0.5);
    this.room = c.createConvolver(); this.room.buffer = this.ir?.sampleRate === c.sampleRate ? this.ir : hall(c.sampleRate); this.room.connect(this.gain(1, this.out));
    this.near = this.gain(1, this.out); this.wet = this.gain(0.5, this.room); this.near.connect(this.wet); this.far = this.gain(0.8, this.room); this.music = this.gain(0.62, this.out); this.music.connect(this.room); this.ride = this.gain(0, this.out); this.film = this.gain(1, this.out);
    this.places = {}; for (const n in PLACES) this.places[n] = new Layer(this, PLACES[n], this.out); this.rides = {}; for (const n in RIDES) this.rides[n] = new Layer(this, RIDES[n], this.ride); for (const n in SIDES) this.sides[n] = Object.assign(new Layer(this, SIDES[n], this.near), this.sides[n]); this.tear = new Layer(this, FILM, this.film);
    this.t = this.last = c.currentTime; this.score.next = c.currentTime + 0.6;
  }
  mute(m) { this.on = !m; try { localStorage.setItem('ride-muted', m ? '1' : '0'); } catch { /* not remembered */ } const c = this.c; if (!c) { if (this.on && this.asked) this.start(); return; } if (this.on && c.state === 'suspended') c.resume(); this.out.gain.setTargetAtTime(m ? 0 : LOUD, c.currentTime, 0.06); if (m) this.off = c.currentTime; }
  // ---------- tools
  gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  buf(name) { return (this.B[name] ??= (() => { const w = this.raw.get(name), { R, d } = w ? { R: w[1], d: w[2] } : make(name), b = new AudioBuffer({ numberOfChannels: 1, length: d.length, sampleRate: R }); b.copyToChannel(d, 0); this.raw.delete(name); return b; })()); }
  /** glides a dial to a value, and says nothing when it is there already */
  to(p, v, k = 0.08, near = 0.012) { const o = p.goal; if (o !== undefined && Math.abs(v - o) <= Math.abs(o) * near + 2e-5) return; p.goal = v; p.setTargetAtTime(v, this.t, k); }
  /** the same for left and right */
  turn(p, v, k = 0.2) { if (p.goal !== undefined && Math.abs(v - p.goal) < 0.015) return; p.goal = v; p.setTargetAtTime(v, this.t, k); }
  shot(to, o) { return new Shot(this, to, o); }
  tone(f, t, len, v, to, { type = 'sine', attack = 0.005, slide, pan } = {}) { const k = this.shot(to, { t, pan }), g = k.gain(0, k.out), T = k.t; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + attack); g.gain.exponentialRampToValueAtTime(Math.max(1e-5, v * 0.0015), T + len); const o = k.osc(type, f, 0, len + 0.02, g); if (slide) { o.frequency.setValueAtTime(f, T); o.frequency.exponentialRampToValueAtTime(slide, T + len); } k.done(); }
  puff(t, len, v, f0, f1, to, pan = 0, q = 0.7) { const k = this.shot(to, { t, pan }), g = k.gain(0, k.out), l = k.filter('bandpass', f0, q, g), T = k.t; l.frequency.setValueAtTime(f0, T); l.frequency.exponentialRampToValueAtTime(f1, T + len); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + len * 0.35); g.gain.linearRampToValueAtTime(0, T + len); k.noise('pink', 0, len + 0.02, l, { loop: true, from: Math.random() * 6 }); k.done(); }
  /** a sound that is still to come waits here, so that no single picture has to build a whole song */
  later(t, f) { const q = this.soon; let i = q.length; while (i && q[i - 1][0] > t) i--; q.splice(i, 0, [t, f]); }
  /** something made beforehand, once */
  play(name, { v = 0.2, pan = 0, rate = 1, top = 9000, at = 0, to = this.near } = {}) { if (v < 0.0015) return; const b = this.buf(name), k = this.shot(to, { t: this.c.currentTime + 0.008 + at, v, pan }); k.noise(name, 0, b.duration / rate, k.filter('lowpass', top, 0.5, k.out), { rate }); k.done(); }
  /** the dragon: a throat the size of a cart, a rough low tone through three resonances */
  cry(t, v, pan) {
    const len = 2.1, k = this.shot(this.near, { t, pan }), g = k.gain(0, k.out), T = k.t, sh = k.add(this.c.createWaveShaper()); sh.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.6)); const rough = k.gain(130), n = k.noise('pink', 0, len + 0.05, k.gain(0.9, sh), { loop: true }); n.connect(rough);
    for (const m of [1, 1.493]) { const f = k.osc('sawtooth', 74 * m, 0, len + 0.05, sh).frequency; f.setValueAtTime(74 * m, T); f.linearRampToValueAtTime(148 * m, T + 0.35); f.linearRampToValueAtTime(112 * m, T + 1.1); f.exponentialRampToValueAtTime(52 * m, T + len); rough.connect(f); }
    g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.28); g.gain.setValueAtTime(v, T + 1.1); g.gain.linearRampToValueAtTime(0, T + len); for (const [f, q, a] of [[310, 3, 1], [760, 4, 0.7], [1650, 4, 0.25]]) { const l = k.filter('bandpass', f, q, k.gain(a, g)); sh.connect(l); l.frequency.setValueAtTime(f * 0.8, T); l.frequency.linearRampToValueAtTime(f * 1.15, T + 0.5); l.frequency.linearRampToValueAtTime(f * 0.7, T + len); } k.done();
  }
  /** where something is, seen from the camera: how loud, left or right, how far */
  place(p, ref) { const e = this.g?.camera?.matrixWorld?.elements; if (!e || !Number.isFinite(p?.x)) return [1, 0, 0]; const x = p.x - e[12], y = (p.y ?? e[13]) - e[13], z = p.z - e[14], d = Math.hypot(x, y, z) || 1; return [1 / (1 + (d / ref) ** 2), clamp((x * e[0] + y * e[1] + z * e[2]) / d, -1, 1) * 0.8, d]; }
  /** the same without its height: things in the further worlds are measured from their own ground */
  spot(p, ref) { const e = this.g?.camera?.matrixWorld?.elements; if (!e || !Number.isFinite(p?.x)) return [1, 0, 0]; const x = p.x - e[12], z = p.z - e[14], d = Math.hypot(x, z) || 1, h = p.distance ?? d; return [1 / (1 + (h / ref) ** 2), clamp((x * e[0] + z * e[2]) / Math.max(d, 4), -1, 1) * 0.8, h]; }
  /** something happens in the game. Names nobody knows are let go */
  cue(name, o) { o ??= {}; const t = this.c?.currentTime ?? 0; if (Object.hasOwn(NOTES, name)) { NOTES[name](this, o, t); return; } if (!Object.hasOwn(CUES, name) || !this.c || !this.on || this.shots > FULL || (!this.offline && this.c.state !== 'running') || t - (this.heard[name] ?? -1) < 0.03) return; this.heard[name] = t; CUES[name](this, o, t + 0.008); }
  // ---------- once for every picture
  /** how he moves, in the words an engine understands */
  feel(g, t) {
    const m = this.m, r = g.rider, i = g.input ?? {}, a = r.ride?.name ?? ((r.wet ?? 0) > 0.5 ? 'hover' : 'cycle'), b = r.next?.name, k = b ? clamp(r.k ?? 0, 0, 1) : 0, is = (n) => (a === n ? 1 - k : 0) + (b === n ? k : 0); m.dt = clamp(t - this.last, 0, 0.1); this.last = t; m.v = Math.abs(r.v ?? 0); m.q = clamp(m.v / 14, 0, 1.2); m.ride = a; m.next = b; m.k = k; m.cycle = is('cycle'); m.wheel = 1 - m.cycle - is('hover'); m.off = clamp(r.off ?? 0, 0, 1); m.coast = (i.pedal < 0.05 || !!r.rest) && m.v > 0.8; this.way += m.v * m.dt;
    const sp = r.ride?.o?.speeds ?? [7, 9, 12], want = i.brake || !i.pedal || r.rest ? 0 : i.sprint ? sp[2] : i.pedal > 0.9 ? sp[1] : sp[0], push = want ? clamp(0.26 + (want - m.v) * 0.32 + (r.pitch ?? 0) * 2.2, 0.05, 1) : 0; m.load = lerp(m.load, push, 1 - Math.exp(-m.dt * 6));
  }
  update(g) {
    this.g = g; const c = this.c; if (!c) return; if (!this.on && !this.offline) { if (c.state === 'running' && c.currentTime > this.off + 0.6) c.suspend(); return; } const t = (this.t = c.currentTime), x = g.cross, n = x.now, half = Math.PI / 2; this.feel(g, t); const m = this.m; if (this.raw.size) this.buf(this.raw.keys().next().value);      // one a picture, so that no world has to wait for its own
    this.duck = Math.max(t < this.hush ? 1 : 0, this.duck - m.dt * 0.6); if (t >= this.beat) { const p = this.ride.gain; this.beat = t + 0.25; p.cancelScheduledValues(t); p.setTargetAtTime(1, t, 0.15); p.setTargetAtTime(0, t + 0.9, 0.25); }      // the picture stands still: so do the wheels
    // where he is, or suddenly is
    if (n && this.now !== n) { this.tone(96, t, 2.8, 0.46, this.film, { slide: 29, attack: 0.03 }); this.tone(48.5, t + 0.05, 3.6, 0.35, this.near, { slide: 31, attack: 0.4 }); this.score.cross(n.to, t); this.here = n.to; } else if (!n && this.here !== x.here) { if (this.here === null) this.score.fresh(x.here); else { this.soon.length = 0; this.score.jump(x.here, t); } this.here = x.here; } this.now = n;
    const into = n ? smooth(0.4, 3.2, n.t) : 0; for (const w in this.places) { const a = x.here === w, b = n?.to === w, v = a ? (b ? 1 : Math.cos(into * half)) : b ? Math.sin(into * half) : 0; this.places[w].run(g, v < 1e-3 ? 0 : v * (PLACES[w].level?.(g) ?? 1), a || b); }
    for (const w in this.rides) { const a = m.ride === w, b = m.next === w, v = a ? (b ? 1 : Math.cos(m.k * half)) : b ? Math.sin(m.k * half) : 0; this.rides[w].run(g, v < 1e-3 ? 0 : v, a || b); }
    for (const w in this.sides) { const L = this.sides[w], on = t < L.until && x.here === (w === 'projector' ? 'cinema' : 'valley'); L.run(g, on ? 1 : 0, on); } this.tear.run(g, 1, !!n);
    this.to(this.wet.gain, PLACES[this.here]?.echo ?? 0.5, 0.8); for (let k = 0; k < 6 && this.soon.length && this.soon[0][0] < t + (k ? 0.05 : 0.25); k++) this.soon.shift()[1](); this.score.update(g, t);
  }
}
