/** Tiny WebAudio synth: pops, steps, quacks, chimes, ambient pad. No audio files needed. */
export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.ambient = null;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this._ambient();
  }

  resume() { this.ctx?.resume?.(); }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.05);
  }

  _env(node, t0, a, d, peak = 1) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    node.connect(g);
    g.connect(this.master);
    return g;
  }

  pop(pitch = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(420 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(820 * pitch, t + 0.08);
    this._env(o, t, 0.005, 0.16, 0.5);
    o.start(t); o.stop(t + 0.2);
  }

  close() { this.pop(0.7); }

  step(run = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, 2000, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = run ? 900 : 600;
    s.connect(f);
    this._env(f, t, 0.002, 0.08, run ? 0.35 : 0.22);
    s.start(t);
  }

  quack() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      const t0 = t + i * 0.16;
      o.frequency.setValueAtTime(520, t0);
      o.frequency.exponentialRampToValueAtTime(300, t0 + 0.12);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3;
      o.connect(f);
      this._env(f, t0, 0.01, 0.14, 0.45);
      o.start(t0); o.stop(t0 + 0.2);
    }
  }

  kick(strength = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    this._env(o, t, 0.003, 0.18, Math.min(0.8, 0.3 + strength * 0.06));
    o.start(t); o.stop(t + 0.25);
  }

  chime() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      this._env(o, t + i * 0.09, 0.01, 0.5, 0.3);
      o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.6);
    });
  }

  jump() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(700, t + 0.12);
    this._env(o, t, 0.005, 0.14, 0.12);
    o.start(t); o.stop(t + 0.18);
  }

  /** BUD-E: warm curious coo — a little rising "ooo-ee?" */
  coo() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(340, t);
    o.frequency.exponentialRampToValueAtTime(720, t + 0.28);
    o.frequency.exponentialRampToValueAtTime(560, t + 0.45);
    const v = this.ctx.createOscillator(); v.type = 'sine'; v.frequency.value = 9;
    const vg = this.ctx.createGain(); vg.gain.value = 14;
    v.connect(vg); vg.connect(o.frequency);
    this._env(o, t, 0.03, 0.5, 0.4);
    o.start(t); o.stop(t + 0.6); v.start(t); v.stop(t + 0.6);
    const o2 = this.ctx.createOscillator(); o2.type = 'sine';
    o2.frequency.setValueAtTime(760, t + 0.5);
    o2.frequency.exponentialRampToValueAtTime(1050, t + 0.68);
    this._env(o2, t + 0.5, 0.02, 0.25, 0.3);
    o2.start(t + 0.5); o2.stop(t + 0.85);
  }

  /** legacy robo-duck chirp */
  beepQuack() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [880, 1320].forEach((f, i) => { const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; this._env(o, t + i * 0.09, 0.005, 0.07, 0.12); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.1); });
    const q = this.ctx.createOscillator(); q.type = 'sawtooth'; q.frequency.setValueAtTime(600, t + 0.22); q.frequency.exponentialRampToValueAtTime(300, t + 0.36);
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 4; q.connect(f);
    this._env(f, t + 0.22, 0.01, 0.16, 0.35); q.start(t + 0.22); q.stop(t + 0.45);
  }

  /** rocket launch: filtered noise swell */
  whoosh() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2.5, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1);
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(2400, t + 1.2); f.frequency.exponentialRampToValueAtTime(300, t + 2.4);
    s.connect(f);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
    f.connect(g); g.connect(this.master);
    s.start(t);
  }

  /** teleporter: rising shimmer */
  teleport() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) { const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(300 + i * 90, t); o.frequency.exponentialRampToValueAtTime(1200 + i * 200, t + 0.6); this._env(o, t + i * 0.04, 0.02, 0.55, 0.12); o.start(t + i * 0.04); o.stop(t + 0.8); }
  }

  switchClick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 1200;
    this._env(o, t, 0.001, 0.04, 0.2);
    o.start(t); o.stop(t + 0.06);
  }

  /** soft evolving pad + wind */
  _ambient() {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    g.connect(this.master);
    const chord = [130.81, 196.0, 261.63, 329.63];
    chord.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 8;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.03;
      const lg = ctx.createGain();
      lg.gain.value = 0.5;
      lfo.connect(lg);
      const og = ctx.createGain();
      og.gain.value = 0.5;
      lg.connect(og.gain);
      o.connect(og);
      og.connect(g);
      o.start(); lfo.start();
    });
    // wind noise
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 400;
    const wg = ctx.createGain();
    wg.gain.value = 0.025;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lg = ctx.createGain();
    lg.gain.value = 0.015;
    lfo.connect(lg); lg.connect(wg.gain);
    src.connect(f); f.connect(wg); wg.connect(this.master);
    src.start(); lfo.start();
    this.ambient = g;
  }
}
