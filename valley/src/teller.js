// The caretaker of the star tells the story in many short lines, spoken in advance (tools/voice.py) and written at the bottom while they sound.
// He never talks over a film scene or a world change, and he starts only when there is time to finish.
import TALE from './tale.json';
const KEY = 'ride-voice', HINDI = /^hi\b/i.test(navigator.language ?? '');
/** lines that belong to a place: [line, leg of the road, from metre, to metre, seconds after he came into this world, also during a game] */
const PLAN = [
  ['start', 0, 0, 130, 2.6], ['valley', 0, 250, 440, 0], ['ocean', 1, 0, 1e9, 2.2], ['ocean2', 1, 330, 640, 0], ['home', 2, 0, 1e9, 2.2], ['home2', 2, 760, 1010, 0], ['holiday', 2, 960, 1160, 0], ['desert', 3, 0, 1240, 2.2], ['desert2', 3, 1300, 1540, 0],
  ['jungle', 4, 0, 1e9, 2.2], ['jungle2', 4, 1880, 2120, 0], ['scrap', 5, 0, 2200, 2.2, true], ['scrap2', 5, 2360, 2560, 0], ['city', 6, 0, 1e9, 1.6], ['city2', 6, 2760, 2990, 0], ['cinema', 7, 0, 3260, 2.2], ['cinema2', 7, 3276, 3345, 0], ['after', 8, 0, 1e9, 2.6]];
/** lines that answer something he does: the leg from which on they may be needed */
const ANY = { idle1: 0, turn: 0, free: 0, bell: 0, jump: 0, egg: 0, good: 0, poor: 0, horses: 0, idle2: 1, half: 2, idle3: 3, five: 4, all: 6, some: 6, none: 6, win: 6, hold: 6 };
const REST = 9, parts = (t) => t.match(/[^.?!।]+[.?!।]+/g).map((s) => s.trim());                  // seconds of silence between two lines
export class Teller {
  constructor(g) { this.g = g; this.said = new Set(); this.B = {}; this.now = null; this.leg = -1; this.since = 0; this.quiet = 99; this.idle = 0; this.Q = []; let v = null; try { v = localStorage.getItem(KEY); } catch { /* not remembered */ } this.mode = ['en', 'hi', 'off'].includes(v) ? v : HINDI ? 'hi' : 'en'; }
  get lang() { return this.mode === 'off' ? (HINDI ? 'hi' : 'en') : this.mode; }
  /** 'en', 'hi' or 'off': then the words are only written */
  set(mode) { if (this.now) this.stop(); this.mode = mode; try { localStorage.setItem(KEY, mode); } catch { /* not remembered */ } this.fetch(this.leg); }
  /** the recordings of this stretch of the road and of the next one */
  fetch(leg) { if (this.mode === 'off') return; for (const [id, l] of PLAN) if (l === leg || l === leg + 1) this.load(id); if (leg < 0) return; for (const id in ANY) if (ANY[id] <= leg) this.load(id); const w = this.g.cross?.here; if (TALE[`relic-${w}`] && !this.g.quest?.won.has(w)) this.load(`relic-${w}`); }
  load(id) { const k = `${this.lang}-${id}`; return (this.B[k] ??= fetch(`${import.meta.env.BASE_URL}voice/${k}.mp3`).then((r) => { if (!r.ok) throw new Error(`${k} ${r.status}`); return r.arrayBuffer(); }).then((raw) => { this.B[k] = { raw }; }, () => { delete this.B[k]; })); }
  /** the recording, ready to sound; null while it is still coming */
  ready(id) { const c = this.g.sound.c, b = this.B[`${this.lang}-${id}`]; if (!b || !c) return null; if (b.buf) return b.buf; if (b.raw) { const raw = b.raw; b.raw = null; c.decodeAudioData(raw, (buf) => { b.buf = buf; }, () => { b.bad = true; }); } return b.bad ? 0 : null; }
  /** metres to the next film scene that may begin here */
  room() { const g = this.g, D = g.director, x = g.cross, r = g.rider; let d = x.ends() - r.s; if (D?.on) for (const q of D.L) { if (q.world !== x.here || D.done.has(q.id)) continue; const far = q.kind === 'escape', at = far ? (q.leg === x.leg ? q.s0 : 1e9) : q.at; if (at + (far ? 0 : 25) > r.s) d = Math.min(d, Math.max(0, at - r.s)); } return d; }
  /** is there time for this line before the next scene */
  fits(id) { const r = this.g.rider; return this.room() >= Math.max(r.v, 4) * ((this.B[`${this.lang}-${id}`]?.buf?.duration ?? 5) + 0.6); }
  get still() { const g = this.g, x = g.cross, D = g.director; return g.story.mode === 'ride' && !g.story.sheet && !x.now && !x.cut && !x.asked && !D?.now && !D?.holds() && !g.quest?.roll; }
  /** a line is about to be spoken: whatever else wants to be read waits for it */
  get due() { const x = this.g.cross; return !!this.now || x.leg === this.leg && this.g.rider.dir > 0 && PLAN.some(([id, leg, from, to, wait]) => wait && leg === x.leg && !this.said.has(id) && this.g.rider.s <= to && this.since < wait + 4); }
  /** something has happened that he wants to say something about, if he finds the time within so many seconds. Every line only once */
  ask(id, secs = 9, again = false) { if (!TALE[id] || !again && this.said.has(id) || this.Q.some((q) => q.id === id)) return; if (this.mode !== 'off') this.load(id); this.Q[id.startsWith('relic-') ? 'unshift' : 'push']({ id, left: secs, again }); }
  /** says a line at once */
  say(id, again = false) {
    if (this.now || !again && this.said.has(id)) return false; const lang = this.lang, text = TALE[id][lang], P = parts(text), S = this.g.sound, loud = this.mode !== 'off' && S.on && S.c?.state === 'running', buf = loud ? this.ready(id) : 0; if (loud && buf === null) { this.load(id); return null; }
    const len = buf ? buf.duration : 1.4 + text.length * 0.062, all = text.length; let u = 0; const L = P.map((s) => { const a = u; u += s.length / all; return [a * len, s]; }); this.now = { id, len, t: 0, L, i: -1, src: null }; this.said.add(id); this.g.story.voice = { text: '', lang, spoken: !!buf };
    if (buf) this.now.src = S.speak(buf); return true;
  }
  stop() { const n = this.now; if (!n) return; this.now = null; this.quiet = 0; this.g.story.voice = null; n.src?.end(); if (n.t < n.len * 0.55 && !['all', 'some', 'none', 'win', 'hold'].includes(n.id)) this.said.delete(n.id); }
  /** the line that is being spoken: its words follow the voice. In the ending he may talk while the camera is in the film */
  run(dt) { const n = this.now, g = this.g; n.t += dt; let i = 0; while (i < n.L.length - 1 && n.t >= n.L[i + 1][0] - 0.05) i++; if (i !== n.i) { n.i = i; g.story.voice.text = n.L[i][1]; } if (n.t > n.len + 0.5) { this.now = null; this.quiet = 0; g.story.voice = null; } }
  update(dt) {
    const g = this.g, x = g.cross, r = g.rider; if (g.story.mode === 'title') { const S = g.sound, n = window.__lead?.told ?? 0, id = n ? 'hello2' : 'hello'; if (n > 1) PLAN[0][0] = 'start2'; if (this.now) this.run(dt); else if (this.mode !== 'off' && S.on && S.c?.state === 'running' && !this.greeted && !g.story.sheet && g.story.fall > 4) { this.load(id); if ((this.greet = (this.greet ?? 0) + dt) > 2.4 && this.say(id)) this.greeted = true; } return; }   // what the opening has already told him aloud is not told again
    if (g.story.mode !== 'ride') return; if (this.now?.id.startsWith('hello')) this.stop(); if (x.leg !== this.leg) { this.leg = x.leg; this.since = 0; this.fetch(x.leg); } this.since += x.now ? 0 : dt; this.quiet += dt;
    if (this.now) { if (x.now || x.cut || g.director?.now) this.stop(); else this.run(dt); return; }
    const W = x.here === 'cinema' ? x.worlds.cinema : null; this.watch(dt, W); for (const q of this.Q) q.left -= dt; this.Q = this.Q.filter((q) => q.left > 0);
    if (!this.still) return; if (W?.mode === 'brake' && !this.sat) { const n = g.quest.won.size; if (this.say(n === 6 ? 'all' : n ? 'some' : 'none', true)) this.sat = true; return; } if (W?.mode === 'ride' && r.s < 3430) this.sat = false; if (W && W.mode !== 'ride' || g.quest?.can) return;
    if (!g.play?.now && this.quiet > 1.2) for (const q of this.Q) { if (this.quiet < (q.id.startsWith('relic-') ? 1.2 : 5) || !this.fits(q.id)) continue; const did = this.say(q.id, q.again); if (did !== null) this.Q.splice(this.Q.indexOf(q), 1); return; }
    for (const [id, leg, from, to, wait, game] of PLAN) { if (leg !== x.leg || g.play?.now && !game || this.said.has(id) || r.s < from || r.s > to || this.since < wait || r.dir < 0 || this.quiet < (wait ? 2.6 : REST)) continue; const S = g.sound; if (!this.fits(id)) continue; if (this.mode !== 'off' && S.on && S.c && this.since < wait + 6 && this.ready(id) === null) continue; if (this.say(id)) return; }
  }
  /** what he does without being asked: standing about, turning round, riding over the lawn, finishing a game */
  watch(dt, W) {
    const g = this.g, r = g.rider, x = g.cross, idle = r.v < 0.3 && this.still && !g.play?.now && (!W || W.mode === 'ride'); this.idle = idle ? this.idle + dt : 0; if (this.idle > 12) { const id = ['idle1', 'idle2', 'idle3'].find((q) => !this.said.has(q)); this.idle = -26; if (id) this.ask(id, 6); }
    if (r.uturn && this.since > 6) this.ask('turn', 7); if (r.free && x.here === 'valley' && !x.now) { this.lawn = (this.lawn ?? 0) + dt; if (this.lawn > 1.5) this.ask('free', 8); }
    const P = g.play, L = P?.last; if (L && L !== this.heard) { const first = this.heard === undefined && !this.played; this.heard = L; this.played = true; if (L.n.id === 'horses' && L.better) this.ask('horses', 9); else if (L.better && !first) this.ask('good', 8); else if (!L.better) this.ask('poor', 8); }
  }
}
