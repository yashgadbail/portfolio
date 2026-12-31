// The projectionist tells the story: one short line in every world, spoken in advance (tools/voice.py) and written at the bottom while it sounds.
// He never talks over a film scene, a world change or a game, and he starts only when there is time to finish.
import TALE from './tale.json';
const KEY = 'ride-voice', HINDI = /^hi\b/i.test(navigator.language ?? '');
/** [line, leg of the road, from metre, to metre, seconds after he came into this world, also during a game] */
const PLAN = [['start', 0, 0, 100, 2.6], ['burn', 1, 0, 1e9, 2.2], ['home', 2, 0, 1e9, 2.2], ['desert', 3, 0, 1240, 2.2], ['booth', 3, 1556, 1604, 0], ['jungle', 4, 0, 1e9, 2.2], ['scrap', 5, 0, 2200, 2.2, true], ['city', 6, 0, 1e9, 1.6], ['cinema', 7, 0, 3330, 2.2], ['after', 8, 0, 1e9, 2.6]];
const parts = (t) => t.match(/[^.?!।]+[.?!।]+/g).map((s) => s.trim());
export class Teller {
  constructor(g) { this.g = g; this.said = new Set(); this.B = {}; this.now = null; this.leg = -1; this.since = 0; let v = null; try { v = localStorage.getItem(KEY); } catch { /* not remembered */ } this.mode = ['en', 'hi', 'off'].includes(v) ? v : HINDI ? 'hi' : 'en'; }
  get lang() { return this.mode === 'off' ? (HINDI ? 'hi' : 'en') : this.mode; }
  /** 'en', 'hi' or 'off': then the words are only written */
  set(mode) { if (this.now) this.stop(); this.mode = mode; try { localStorage.setItem(KEY, mode); } catch { /* not remembered */ } this.fetch(this.leg); }
  /** the recordings of this stretch of the road and of the next one */
  fetch(leg) { if (this.mode === 'off') return; for (const [id, l] of PLAN) if (l === leg || l === leg + 1) this.load(id); if (leg >= 6) { this.load('all'); this.load('some'); } }
  load(id) { const k = `${this.lang}-${id}`; return (this.B[k] ??= fetch(`${import.meta.env.BASE_URL}voice/${k}.mp3`).then((r) => { if (!r.ok) throw new Error(`${k} ${r.status}`); return r.arrayBuffer(); }).then((raw) => { this.B[k] = { raw }; }, () => { delete this.B[k]; })); }
  /** the recording, ready to sound; null while it is still coming */
  ready(id) { const c = this.g.sound.c, b = this.B[`${this.lang}-${id}`]; if (!b || !c) return null; if (b.buf) return b.buf; if (b.raw) { const raw = b.raw; b.raw = null; c.decodeAudioData(raw, (buf) => { b.buf = buf; }, () => { b.bad = true; }); } return b.bad ? 0 : null; }
  /** metres to the next film scene that may begin here */
  room() { const g = this.g, D = g.director, x = g.cross, r = g.rider; let d = x.ends() - r.s; if (D?.on) for (const q of D.L) { if (q.world !== x.here || D.done.has(q.id)) continue; const far = q.kind === 'escape', at = far ? (q.leg === x.leg ? q.s0 : 1e9) : q.at; if (at + (far ? 0 : 25) > r.s) d = Math.min(d, Math.max(0, at - r.s)); } return d; }
  get still() { const g = this.g, x = g.cross, D = g.director; return g.story.mode === 'ride' && !g.story.sheet && !x.now && !x.cut && !x.asked && !D?.now && !D?.holds() && !g.quest?.roll; }
  /** a line is about to be spoken: whatever else wants to be read waits for it */
  get due() { const x = this.g.cross; return !!this.now || x.leg === this.leg && this.g.rider.dir > 0 && PLAN.some(([id, leg, from, to, wait]) => wait && leg === x.leg && !this.said.has(id) && this.g.rider.s <= to && this.since < wait + 4); }
  /** says a line at once. wait: seconds of silence first */
  say(id, again = false) {
    if (this.now || !again && this.said.has(id)) return false; const lang = this.lang, text = TALE[id][lang], P = parts(text), S = this.g.sound, loud = this.mode !== 'off' && S.on && S.c?.state === 'running', buf = loud ? this.ready(id) : 0; if (loud && buf === null) return null;
    const len = buf ? buf.duration : 1.4 + text.length * 0.062, all = text.length; let u = 0; const L = P.map((s) => { const a = u; u += s.length / all; return [a * len, s]; }); this.now = { id, len, t: 0, L, i: -1, src: null }; this.said.add(id); this.g.story.voice = { text: '', lang, spoken: !!buf };
    if (buf) this.now.src = S.speak(buf); return true;
  }
  stop() { const n = this.now; if (!n) return; this.now = null; this.g.story.voice = null; n.src?.end(); if (n.t < n.len * 0.55 && n.id !== 'all' && n.id !== 'some') this.said.delete(n.id); }
  update(dt) {
    const g = this.g, x = g.cross, r = g.rider, n = this.now; if (g.story.mode !== 'ride') return; if (x.leg !== this.leg) { this.leg = x.leg; this.since = 0; this.fetch(x.leg); } this.since += x.now ? 0 : dt;
    if (n) { n.t += dt; if (x.now || x.cut || g.director?.now) { this.stop(); return; } let i = 0; while (i < n.L.length - 1 && n.t >= n.L[i + 1][0] - 0.05) i++; if (i !== n.i) { n.i = i; g.story.voice.text = n.L[i][1]; } if (n.t > n.len + 0.5) { this.now = null; g.story.voice = null; } return; }
    if (!this.still) return; const W = x.here === 'cinema' ? x.worlds.cinema : null; if (W?.mode === 'brake' && !this.sat) { if (this.say(g.quest.won.size === 6 ? 'all' : 'some', true)) this.sat = true; return; } if (W?.mode === 'ride' && r.s < 3430) this.sat = false;
    for (const [id, leg, from, to, wait, game] of PLAN) { if (leg !== x.leg || g.play?.now && !game || this.said.has(id) || r.s < from || r.s > to || this.since < wait || r.dir < 0 || g.quest?.can) continue; const S = g.sound, b = this.B[`${this.lang}-${id}`]?.buf, len = b?.duration ?? 5; if (this.room() < Math.max(r.v, 4) * (len + 0.6)) continue; if (this.mode !== 'off' && S.on && S.c && this.since < wait + 6 && this.ready(id) === null) continue; if (this.say(id)) return; }
  }
}
