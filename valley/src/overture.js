// The sound of the opening, long before the ride and its own sound are there: a fanfare, the caretaker, a click. Made beforehand (tools/opening-sound.js, tools/voice.py opening), so all of it can be handed over in advance and keeps time however busy the page is.
// A browser is silent until somebody has pressed something, so nothing here sounds before begin().
import LINES from './opening.json';
const FIRST = ['fanfare', 'now', 'why', 'who', 'wait', 'away'], ALL = [...FIRST, 'film1', 'film2', 'film3', 'title', 'film4', 'film5'], base = new URL('voice/', document.baseURI).href, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const B = {}, live = new Set(); let c = null, out = null, desk = null, laid = null, on = false, speaks = true;
/** what is handed to the loudspeaker never goes over the top */
const lid = (from, room) => { const s = c.createWaveShaper(); s.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return Math.sign(x) * (a < from ? a : from + room * Math.tanh((a - from) / room)); }); return s; };
const make = () => { if (c) return true; try { c = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; } out = lid(0.8, 0.18); out.connect(c.destination);
  // his voice goes through the same press as later on the ride (src/sound.js), so it is just as loud there
  desk = c.createGain(); desk.gain.value = 0.98; const p = c.createDynamicsCompressor(); p.threshold.value = -14; p.knee.value = 10; p.ratio.value = 7; p.attack.value = 0.004; p.release.value = 0.22; desk.connect(p).connect(lid(0.45, 0.24)).connect(out); return true; };
const load = (n) => fetch(`${base}open-${n}.mp3`).then((r) => { if (!r.ok) throw new Error(`${n} ${r.status}`); return r.arrayBuffer(); }).then((raw) => new Promise((ok, no) => { c.decodeAudioData(raw, ok, no); })).then((b) => { B[n] = b; }).catch(() => { /* then this one stays silent */ });
/** a moment of the page's clock (performance.now()) on the clock of the sound; early by as long as the sound takes to reach the ear */
const clock = (ms) => c.currentTime + (ms - performance.now()) / 1000 - Math.min(0.3, c.outputLatency || c.baseLatency || 0);
export const sound = {
  get on() { return on; }, get ctx() { return c; }, get speaks() { return on && speaks; }, words: LINES,
  /** while he is still making up his mind: everything is fetched and unpacked */
  ready() { if (laid || !make()) return; const a = Promise.all(FIRST.map(load)); laid = a; a.then(() => Promise.all(ALL.slice(FIRST.length).map(load))); },
  /** inside his click. Resolves when it can start, after a second and a half at the latest */
  async begin(yes) {
    on = false; if (!yes || !make()) return; this.ready(); try { speaks = localStorage.getItem('ride-voice') !== 'off'; } catch { /* he speaks */ } try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only a few know this: he asked for sound, so the little switch at the side of an iPhone does not matter */ }
    await Promise.race([Promise.all([c.resume(), laid]), wait(1500)]).catch(() => {}); on = c.state === 'running';
  },
  /** plays one of them at a moment of the page's clock. Too late by a little: it joins in where it should be */
  play(name, at = performance.now(), v = 1) {
    const b = B[name], voice = name in LINES; if (!on || !b || voice && !speaks) return null; let t = clock(at), from = 0; const n = c.currentTime + 0.004; if (t < n) { from = n - t; t = n; if (from > (voice ? 0.35 : b.duration - 0.1)) return null; }
    const s = c.createBufferSource(), g = c.createGain(), f = c.createGain(); s.buffer = b; g.gain.value = v; s.connect(g).connect(f).connect(voice ? desk : out); s.start(t, from);
    const me = { name, at, long: b.duration * 1000, gone: false, begun: () => !me.gone && performance.now() > at + 250,
      /** steps back while somebody speaks */
      duck(ms, k, sec) { g.gain.setTargetAtTime(k, Math.max(c.currentTime, clock(ms)), sec / 3); return me; },
      /** falls silent at that moment; without one, now */
      stop(ms = performance.now(), fade = 0.012) { const e = Math.max(c.currentTime, clock(ms)); if (ms <= at) me.gone = true; f.gain.cancelScheduledValues(e); f.gain.setValueAtTime(1, e); f.gain.linearRampToValueAtTime(0, e + fade); try { s.stop(e + fade + 0.01); } catch { /* it is over */ } return me; },
      /** runs away faster and faster, like a tape */
      rush(ms = performance.now()) { const e = Math.max(c.currentTime, clock(ms)); s.playbackRate.cancelScheduledValues(e); s.playbackRate.setValueAtTime(1, e); s.playbackRate.exponentialRampToValueAtTime(3.6, e + 0.75); g.gain.cancelScheduledValues(e); g.gain.setTargetAtTime(v * 0.8, e, 0.03); f.gain.cancelScheduledValues(e); f.gain.setValueAtTime(1, e); f.gain.setValueAtTime(1, e + 0.35); f.gain.linearRampToValueAtTime(0, e + 0.85); s.stop(e + 0.9); return me; } };
    live.add(me); s.onended = () => { live.delete(me); f.disconnect(); }; return me;
  },
  /** everything that sounds or is still to come goes away */
  clear(fade = 0.15) { for (const m of live) m.stop(undefined, fade); },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.clear(0.08); });
