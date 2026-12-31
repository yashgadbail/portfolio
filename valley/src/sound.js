// Every sound is made here while you ride; no recording is loaded. This file holds the desk: one bus for each world, one for what he rides, one for the music, a single echo and a limiter.
// What the worlds and engines sound like: sound-worlds.js. Things that happen once: sound-cues.js. The music: sound-music.js. The raw material: sound-make.js.
// The music while he waits for the ride: sound-opening.js. Film scenes: their music sound-moods.js, their sounds and THE LIST OF ALL CUES sound-film.js. The orchestra for both: sound-band.js.
import { clamp, lerp, smooth } from './noise.js';
import { echo, make } from './sound-make.js';
import { FILM, Layer, PLACES, RIDES, SIDES } from './sound-worlds.js';
import { CUES, NOTES } from './sound-cues.js';
import { Score } from './sound-music.js';
import { cues as SCENE } from './sound-film.js';
import { Opening } from './sound-opening.js';
import { Moods } from './sound-moods.js';
const LOUD = 0.85, FULL = 90;                                            // the desk; and how many single noises may sound at once

/** a small group of nodes for one single noise. When its last source has ended it takes itself apart */
class Shot {
  constructor(S, to, { t = 0, v = 1, pan, tune = false } = {}) { this.S = S; this.tune = tune || !!to.tune; this.film = this.tune && !!S.scene && to !== S.music; this.bend = !!S.scene && !this.tune; this.t = Math.max(t, S.c.currentTime + 0.004); this.all = []; this.src = []; this.end = 0; this.out = to; if (pan !== undefined) { const p = this.add(S.c.createStereoPanner()); p.pan.value = pan; p.connect(to); this.out = p; } if (v !== 1) this.out = this.gain(v, this.out); }
  add(n) { this.all.push(n); return n; }
  gain(v, to) { return this.add(this.S.gain(v, to)); }
  filter(type, f, q = 0.7, to) { const l = this.add(this.S.c.createBiquadFilter()); l.type = type; l.frequency.value = f; l.Q.value = q; if (to) l.connect(to); return l; }
  run(n, at, len, to, from) { const a = this.t + at, e = a + len; if (to) n.connect(to); from === undefined ? n.start(a) : n.start(a, from); n.stop(n.once && this.bend ? a + len * 2.2 : e); if (e > this.end) this.end = e; this.src.push(n); return n; }
  osc(type, f, at, len, to) { const o = this.add(this.S.c.createOscillator()); o.type = type; o.frequency.value = f; if (this.bend) o.detune.value = this.S.flat; return this.run(o, at, len, to); }
  noise(name, at, len, to, { rate = 1, loop = false, from = 0 } = {}) { const s = this.add(this.S.c.createBufferSource()); s.buffer = this.S.buf(name); s.loop = loop; s.once = !loop; s.rate = rate; s.playbackRate.value = rate * (this.bend ? this.S.sink : 1); return this.run(s, at, len, to, from); }
  done() { const S = this.S; let left = this.src.length; this.tune ? S.tunes++ : S.shots++; S.nodes += this.all.length; if (this.bend) S.mine.add(this); if (this.film) S.notes.add(this); for (const n of this.src) n.onended = () => { if (!--left) this.kill(); }; }
  /** takes it apart, also before its time */
  kill() { if (this.over) return; this.over = true; const S = this.S; for (const n of this.src) n.onended = null; for (const n of this.all) n.disconnect(); this.tune ? S.tunes-- : S.shots--; S.nodes -= this.all.length; S.mine.delete(this); S.notes.delete(this); }
  /** slow motion: everything that is still sounding sinks with the picture */
  sinks() { const S = this.S, t = S.c.currentTime; for (const n of this.src) if (n.detune && n.frequency) n.detune.setTargetAtTime((n.cents ?? 0) + S.flat, t, 0.04); else if (!n.own) n.playbackRate.setTargetAtTime(n.rate * S.sink, t, 0.04); }
}

const hall = (rate) => { const e = echo(rate), ir = new AudioBuffer({ numberOfChannels: 2, length: e[0].length, sampleRate: rate }); e.forEach((d, i) => ir.copyToChannel(d, i)); return ir; };
export class Sound {
  constructor() {
    try { this.on = localStorage.getItem('ride-muted') !== '1'; } catch { this.on = true; }
    this.t = 0; this.shots = this.tunes = this.nodes = this.open = 0; this.sink = 1; this.flat = 0; this.mine = new Set(); this.notes = new Set(); this.own = {}; this.moves = []; this.scene = null; this.opening = null; this.stage = 'ride'; this.fall = 99; this.moods = new Moods(this); this.soon = []; this.B = {}; this.raw = new Map(); this.talk = this.quiet = this.hush = this.beat = this.duck = this.way = this.off = 0; this.here = null; this.heard = {};
    this.m = { v: 0, q: 0, load: 0, cycle: 1, wheel: 0, off: 0, coast: false, dt: 0 }; this.score = new Score(this); this.sides = {}; for (const n in SIDES) this.sides[n] = { until: 0, o: null };      // notes from the game are kept here even before there is any sound
    try { const w = (this.hand = new Worker(new URL('./sound.worker.js', import.meta.url), { type: 'module' })), end = () => { w.terminate(); this.hand = null; }; w.onmessage = ({ data }) => { if (data) { if (!this.B[data[0]]) this.raw.set(data[0], data); } else end(); }; w.onerror = end; } catch { /* then each of them is made when it is needed */ }
  }
  /** while the title is showing: what the worker has finished is laid ready, one piece at a time, so that the first key press costs nothing */
  ahead() { if (this.c) return false; if (!this.idle && window.__lead?.ctx) this.idle = window.__lead.ctx; if (!this.idle) { try { this.idle = new (window.AudioContext || window.webkitAudioContext)(); this.idle.suspend(); } catch { this.idle = {}; } return true; } if (!this.ir) { this.ir = hall(this.idle.sampleRate ?? 48000); return true; } const n = this.raw.keys().next().value; if (!n) return false; this.buf(n); return true; }
  /** needs a click or a key first; browsers insist on that */
  start(ctx) {
    this.asked = true; if (this.c) { if (this.on && !this.offline) this.wake(); return; } if (!this.on && !ctx || window.__fail) return;
    const c = (this.c = ctx ?? window.__lead?.ctx ?? (this.idle?.resume ? this.idle : new (window.AudioContext || window.webkitAudioContext)())); this.offline = !!ctx; if (!ctx) this.wake();
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 10; lim.ratio.value = 7; lim.attack.value = 0.004; lim.release.value = 0.22;
    const lid = c.createWaveShaper(); lid.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.45 ? a : 0.45 + 0.24 * Math.tanh((a - 0.45) / 0.24)); });      // nothing ever gets past -3 dB
    this.out = this.gain(0); this.out.connect(lim).connect(lid).connect(c.destination); this.out.gain.setTargetAtTime(this.on ? LOUD : 0, c.currentTime, 0.5);
    this.room = c.createConvolver(); this.room.buffer = this.ir?.sampleRate === c.sampleRate ? this.ir : hall(c.sampleRate); this.room.connect(this.gain(1, this.out));
    this.world = c.createBiquadFilter(); this.world.type = 'lowpass'; this.world.frequency.value = 20000; this.world.Q.value = 0.4; this.step = this.gain(1, this.out); this.world.connect(this.step); this.voice = this.gain(1.15, this.out); this.voice.connect(this.gain(0.05, this.room)); this.airs = this.gain(1, this.world); this.motor = this.gain(1, this.world);      // the world itself, all but its music: slow motion closes it
    // props, below: what the cues of a film scene make, so that all of it can be gone at the cut
    this.under = this.gain(0.80, this.out); this.under.connect(this.gain(0.75, this.room)); this.veil = c.createBiquadFilter(); this.veil.type = 'lowpass'; this.veil.frequency.value = 16000; this.veil.Q.value = 0.4; this.veil.connect(this.under); this.epic = this.gain(1, this.veil); this.epic.tune = true;      // the orchestra
    this.near = this.gain(1, this.world); this.wet = this.gain(0.5, this.room); this.near.connect(this.wet); this.props = this.gain(1, this.near); this.far = this.gain(0.8, this.room); this.music = this.gain(0.62, this.out); this.music.tune = true; this.music.connect(this.room); this.ride = this.gain(0, this.motor); this.rip = this.gain(1, this.out);
    this.places = {}; for (const n in PLACES) this.places[n] = new Layer(this, PLACES[n], this.airs); this.rides = {}; for (const n in RIDES) this.rides[n] = new Layer(this, RIDES[n], this.ride); for (const n in SIDES) this.sides[n] = Object.assign(new Layer(this, SIDES[n], this.near), this.sides[n]); this.tear = new Layer(this, FILM, this.rip);
    this.t = this.last = c.currentTime; this.score.next = c.currentTime + 0.6; if (this.stage !== 'ride') { this.opening = new Opening(this); if (!ctx) this.clock = setInterval(() => this.tick(), 160); }
  }
  /** a phone may take the sound away, for a call or in the background, and gives it back only when it is asked, sometimes only at the next touch */
  wake() { const c = this.c; if (c && c.state !== 'running' && c.state !== 'closed' && !document.hidden) c.resume()?.catch?.(() => { /* at the next touch, then */ }); }
  /** while the ride is still loading nobody draws a picture, and the page may stand still for seconds: the opening looks after itself, far ahead. After the fanfare of the climbing text (overture.js) it does not begin with nothing at all, but with the third bar */
  tick() {
    const c = this.c, o = this.opening; if (!o) { clearInterval(this.clock); return; } if (window.__fail) { this.opening = null; this.out.gain.setTargetAtTime(0, c.currentTime, 0.4); setTimeout(() => c.suspend(), 2500); return; }
    if (!this.on) { if (this.stage === 'load' && c.state === 'running' && c.currentTime > this.off + 0.6) c.suspend(); return; } if (window.__lead?.busy) { o.bar = 2; return; } if (c.state === 'running' && this.ready('bow38') && this.ready('bow50')) o.run(c.currentTime, this.stage === 'load' ? 8 : 1.6);
  }
  /** whether a piece of raw material is there, or will never come from the worker */
  ready(name) { return !!this.B[name] || this.raw.has(name) || !this.hand; }
  /** the camera comes down over the valley: what the opening plays turns to major */
  land() { this.opening?.land(); }
  /** he rides */
  go() { this.stage = 'ride'; this.fall = 99; this.opening?.leave(); }
  mute(m) { this.on = !m; try { localStorage.setItem('ride-muted', m ? '1' : '0'); } catch { /* not remembered */ } const c = this.c; if (!c) { if (this.on && this.asked) this.start(); return; } if (this.on) this.wake(); this.out.gain.setTargetAtTime(m ? 0 : LOUD, c.currentTime, 0.06); if (m) this.off = c.currentTime; }
  // ---------- tools
  gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  buf(name) { return (this.B[name] ??= (() => { const w = this.raw.get(name), { R, d } = w ? { R: w[1], d: w[2] } : make(name), b = new AudioBuffer({ numberOfChannels: 1, length: d.length, sampleRate: R }); b.copyToChannel(d, 0); this.raw.delete(name); return b; })()); }
  /** glides a dial to a value, and says nothing when it is there already */
  to(p, v, k = 0.08, near = 0.012) { if (p.pitch) { p.base = v; v *= this.sink; } const o = p.goal; if (o !== undefined && Math.abs(v - o) <= Math.abs(o) * near + 2e-5) return; p.goal = v; p.setTargetAtTime(v, this.t, k); }
  /** the same for left and right */
  turn(p, v, k = 0.2) { if (p.goal !== undefined && Math.abs(v - p.goal) < 0.015) return; p.goal = v; p.setTargetAtTime(v, this.t, k); }
  shot(to, o) { return new Shot(this, to, o); }
  tone(f, t, len, v, to, { type = 'sine', attack = 0.005, slide, pan } = {}) { const k = this.shot(to, { t, pan }), g = k.gain(0, k.out), T = k.t; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + attack); g.gain.exponentialRampToValueAtTime(Math.max(1e-5, v * 0.0015), T + len); const o = k.osc(type, f, 0, len + 0.02, g); if (slide) { o.frequency.setValueAtTime(f, T); o.frequency.exponentialRampToValueAtTime(slide, T + len); } k.done(); }
  puff(t, len, v, f0, f1, to, pan = 0, q = 0.7) { const k = this.shot(to, { t, pan }), g = k.gain(0, k.out), l = k.filter('bandpass', f0, q, g), T = k.t; l.frequency.setValueAtTime(f0, T); l.frequency.exponentialRampToValueAtTime(f1, T + len); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + len * 0.35); g.gain.linearRampToValueAtTime(0, T + len); k.noise('pink', 0, len + 0.02, l, { loop: true, from: Math.random() * 6 }); k.done(); }
  /** a sound that is still to come waits here, so that no single picture has to build a whole song */
  later(t, f0) { const N = this.near, f = N && N === this.props ? () => this.on_(f0) : f0, q = this.soon; let i = q.length; while (i && q[i - 1][0] > t) i--; q.splice(i, 0, [t, f]); }
  /** does something with the bus of the scene in place of the one of the world */
  on_(f) { const N = this.near; this.near = this.props; try { f(); } finally { this.near = N; } }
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
  // ---------- film scenes
  /** a scene begins (q), or it is over (null; cut: he skipped it) */
  film(q, cut) {
    this.soon.length = 0; if (!this.c) { this.scene = q; return; } const t = this.c.currentTime, g = this.props.gain; g.cancelScheduledValues(t); if (q) { for (const k of [...this.mine]) k.kill(); g.setValueAtTime(1, t); this.scene = q; this.moods.begin(q); return; }
    // the world change that follows an escape shall fall into silence; after other scenes everything may ring out
    const gone = cut || this.scene?.kind === 'escape'; this.moods.end(cut); this.scene = null; this.moves.length = 0; if (gone) { g.setValueAtTime(1, t); g.setTargetAtTime(0, t, cut ? 0.05 : 0.09); this.later(t + 0.9, () => { for (const k of [...this.mine]) k.kill(); }); }
  }
  /** f: how fast the film runs. The world sinks in pitch and grows dull, the music stays in tune */
  slow(f) {
    const x = clamp((f - 0.3) / 0.7, 0, 1), s = lerp(0.56, 1, x); if (Math.abs(s - this.sink) < 0.004 && (s < 1 || this.sink === 1)) return; this.sink = s; this.flat = 1200 * Math.log2(s); this.to(this.world.frequency, 850 * (20000 / 850) ** (x ** 0.6), 0.05);
    for (const G of [this.places, this.rides, this.sides]) for (const n in G) if (G[n].on) for (const p of G[n].tones) { p.setTargetAtTime(p.base * s, this.t, 0.04); p.goal = p.base * s; } for (const k of this.mine) k.sinks();
  }
  /** a sound that moves: run() once for every picture until it has ended */
  follow(m) { this.moves.push(m); }
  /** somebody speaks: the world and the music step back until he has finished */
  speak(buf) { const c = this.c, s = c.createBufferSource(), g = this.gain(1, this.voice), over = () => { if (this.talks === s) { this.talks = null; this.talk = 0; } g.disconnect(); }; s.buffer = buf; s.connect(g); s.start(c.currentTime + 0.22); s.onended = over; this.talks = s; this.talk = 1; return { end: () => { const t = c.currentTime; if (this.talks === s) { this.talks = null; this.talk = 0; } g.gain.setTargetAtTime(0, t, 0.07); try { s.stop(t + 0.45); } catch { /* over already */ } } }; }
  /** the music makes room for something large. much: 0 to 1, for so many seconds */
  give(much, t, sec) { const g = this.under.gain; g.setTargetAtTime(0.80 * (1 - much), t, 0.03); g.setTargetAtTime(0.80, t + sec, 0.35); }
  /** what the orchestra still had to play in a scene that is over */
  hushed() { for (const k of [...this.notes]) k.kill(); }
  /** a sound that a film scene brings along */
  learn(name, f) { this.own[name] = f; }
  /** something happens in the game. Names nobody knows are let go */
  cue(name, o) { o ??= {}; const t = this.c?.currentTime ?? 0; if (Object.hasOwn(NOTES, name)) { NOTES[name](this, o, t); return; } const f = Object.hasOwn(this.own, name) ? this.own[name] : this.scene && o.call === undefined && Object.hasOwn(SCENE, name) ? SCENE[name] : Object.hasOwn(CUES, name) ? CUES[name] : Object.hasOwn(SCENE, name) ? SCENE[name] : null; if (!f || !this.c || !this.on || this.shots > FULL || (!this.offline && this.c.state !== 'running') || t - (this.heard[name] ?? -1) < 0.03) return; this.heard[name] = t; this.scene ? this.on_(() => f(this, o, t + 0.008)) : f(this, o, t + 0.008); }
  // ---------- once for every picture
  /** how he moves, in the words an engine understands */
  feel(g, t) {
    const m = this.m, r = g.rider, i = g.input ?? {}, a = r.ride?.name ?? ((r.wet ?? 0) > 0.5 ? 'hover' : 'cycle'), b = r.next?.name, k = b ? clamp(r.k ?? 0, 0, 1) : 0, is = (n) => (a === n ? 1 - k : 0) + (b === n ? k : 0); m.dt = clamp(t - this.last, 0, 0.1); this.last = t; m.v = Math.abs(r.v ?? 0); m.q = clamp(m.v / 14, 0, 1.2); m.ride = a; m.next = b; m.k = k; m.cycle = is('cycle'); m.wheel = 1 - m.cycle - is('hover'); m.off = clamp(r.off ?? 0, 0, 1); m.coast = (i.pedal < 0.05 || !!r.rest) && m.v > 0.8; this.way += m.v * m.dt;
    const sp = r.ride?.o?.speeds ?? [7, 9, 12], want = i.brake || !i.pedal || r.rest ? 0 : i.sprint ? sp[2] : i.pedal > 0.9 ? sp[1] : sp[0], push = want ? clamp(0.26 + (want - m.v) * 0.32 + (r.pitch ?? 0) * 2.2, 0.05, 1) : 0; m.load = lerp(m.load, push, 1 - Math.exp(-m.dt * 6));
  }
  update(g) {
    this.g = g; const c = this.c; if (!c || g.post?.hidden) return;                  // hidden: a world change is only being practised, behind the opening (post.js, warm)
    if (!this.on && !this.offline) { if (c.state === 'running' && c.currentTime > this.off + 0.6) c.suspend(); return; } const t = (this.t = c.currentTime), x = g.cross, n = x.now, half = Math.PI / 2; this.feel(g, t); const m = this.m, lift = this.stage === 'title' ? 0.7 * smooth(0.5, 6, this.fall) : 1; if (this.raw.size) this.buf(this.raw.keys().next().value);      // one a picture, so that no world has to wait for its own
    this.to(this.step.gain, this.talk ? 0.50 : 1, this.talk ? 0.10 : 0.45); this.duck = Math.max(t < this.hush ? 1 : 0, this.duck - m.dt * 0.6); if (t >= this.beat) { const p = this.ride.gain; this.beat = t + 0.25; p.cancelScheduledValues(t); p.setTargetAtTime(1, t, 0.15); p.setTargetAtTime(0, t + 0.9, 0.25); }      // the picture stands still: so do the wheels
    // where he is, or suddenly is
    if (this.carry && (!n || n.t > 1.35)) { this.score.cross(this.carry, t); this.carry = null; }          // in the middle of an escape the chord waits until he goes through the hole
    if (n && this.now !== n) { this.tone(96, t, 2.8, 0.46, this.rip, { slide: 29, attack: 0.03 }); this.tone(48.5, t + 0.05, 3.6, 0.35, this.near, { slide: 31, attack: 0.4 }); if (this.scene) this.carry = n.to; else this.score.cross(n.to, t); this.here = n.to; } else if (!n && this.here !== x.here) { if (this.here === null) this.score.fresh(x.here); else { this.soon.length = 0; this.score.jump(x.here, t); } this.here = x.here; } this.now = n;
    const into = n ? smooth(0.4, 3.2, n.t) : 0; for (const w in this.places) { const a = x.here === w, b = n?.to === w, v = lift * (a ? (b ? 1 : Math.cos(into * half)) : b ? Math.sin(into * half) : 0); this.places[w].run(g, v < 1e-3 ? 0 : v * (PLACES[w].level?.(g) ?? 1), a || b); }
    for (const w in this.rides) { const a = m.ride === w, b = m.next === w, v = lift * (a ? (b ? 1 : Math.cos(m.k * half)) : b ? Math.sin(m.k * half) : 0); this.rides[w].run(g, v < 1e-3 ? 0 : v, a || b); }
    for (const w in this.sides) { const L = this.sides[w], on = t < L.until && x.here === (w === 'projector' ? 'cinema' : 'valley'); L.run(g, on ? 1 : 0, on); } this.tear.run(g, 1, !!n);
    this.to(this.wet.gain, PLACES[this.here]?.echo ?? 0.5, 0.8); for (let k = 0; k < 6 && this.soon.length && this.soon[0][0] < t + (k ? 0.05 : 0.25); k++) this.soon.shift()[1](); this.score.update(g, t); this.opening?.run(t, 1.6); this.moods.sweep(t); if (this.moves.length) this.moves = this.moves.filter((o) => { o.run(); return t < o.end(); });
  }
}
