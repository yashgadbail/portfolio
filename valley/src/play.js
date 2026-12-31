// Eight small games beside the road: begun by riding into them, never needed to go on. The best result of each is kept on this device.
// A round counter like the one before an old film announces a game, counts while it lasts and shows what it came to.
import './play.css';
const KEY = 'ride-best', num = (v, u) => u === 's' ? v.toFixed(1) : u === 'm' ? v.toFixed(v < 10 ? 1 : 0) : `${Math.round(v)}`, say = (v, u) => `${num(v, u)}${u ? ' ' + u : ''}`;
/** in the order of the road. part: comes with the surprises of its world, a little later than the world itself; at: the metres between which it can begin; to: where it ends; see: how far ahead it is announced; how: [with keys, with thumbs] */
export const GAMES = [
  { id: 'shore', part: true, world: 'valley', at: [315, 319], to: 384, see: 80, name: 'Beat the barrel', unit: 's', how: ['Reach the lake before it does. Hold <b>Shift</b>', 'Reach the lake before it does. Hold <b>Sprint</b>'] },
  { id: 'jump', part: true, world: 'ocean', at: [104, 262], to: 262, see: 62, name: 'Longest jump', unit: 'm', how: ['Take a wave at full speed. Hold <b>Shift</b>', 'Take a wave at full speed. Hold <b>Sprint</b>'] },
  { id: 'horses', world: 'valley', at: [896, 960], to: 1120, see: 80, name: 'Race the horses', unit: 'of 5', how: ['First one to the big oak wins. Hold <b>Shift</b>', 'First one to the big oak wins. Hold <b>Sprint</b>'] },
  { id: 'dune', world: 'desert', at: [1062, 1176], to: 1180, see: 60, name: 'Dune jump', unit: 'm', how: ['Go over the crests fast. Hold <b>Shift</b>', 'Go over the crests fast. Hold <b>Sprint</b>'] },
  { id: 'raptors', world: 'jungle', at: [1767, 1786], to: 1867, see: 75, name: 'Herd the raptors', unit: 'of 3', how: ['When one breaks away, steer to its side', 'When one breaks away, steer to its side'] },
  { id: 'sleepers', world: 'scrap', at: [2015, 2130], to: 2150, see: 30, name: 'Wake the robots', unit: 'of 10', how: ['Sound the horn beside them with <b>Space</b>', 'Sound the horn beside them'] },
  { id: 'city-slide', world: 'city', at: [2546, 2628], to: 2638, see: 60, name: 'Longest slide', unit: 'm', how: ['In the deep water, steer hard to one side', 'In the deep water, steer hard to one side'] },
  { id: 'howl', world: 'cinema', at: [3350, 3372], to: 3372, see: 0, name: 'Answer the wolves', unit: 'in a row', how: ['When the wolf goes quiet, howl back with <b>Space</b>', 'When the wolf goes quiet, howl back'] },
];
const OF = Object.fromEntries(GAMES.map((q) => [q.id, q])), clamp = (v) => Math.max(0, Math.min(1, v));
export class Play {
  constructor(g) {
    this.g = g; this.now = null; this.best = {}; this.since = 99; this.left = 0; this.on = false; try { this.best = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* no memory, then every try is the first */ }
    const e = (this.el = document.createElement('section')); e.className = 'board'; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = '<div class="dial"><svg viewBox="0 0 100 100"><circle class="face" cx="50" cy="50" r="47"/><circle class="ring" cx="50" cy="50" r="43"/><circle class="arc" cx="50" cy="50" r="43" pathLength="100"/></svg><p><b></b><span></span></p></div><div class="says"><h3></h3><p class="how"></p><p class="more"></p></div>';
    [this.nr, this.un] = e.querySelectorAll('.dial b, .dial span'); this.arc = e.querySelector('.arc'); [this.h, this.how, this.more] = e.querySelectorAll('h3, .how, .more'); this.put = {}; g.play = this; g.story.place();
  }
  /** nothing else is going on that needs his eyes */
  get clear() { const g = this.g; return g.story.mode === 'ride' && !g.cross.now && !g.cross.cut && !g.director?.now; }
  get free() { return !this.now && this.since > 4 && this.clear && !this.g.quest?.roll; }
  get played() { return GAMES.filter((q) => this.best[q.id] !== undefined).length; }
  /** o: { id, unit (when it differs), low (true when less is better) }. False when something else is going on */
  start(o) { if (!this.free) return false; const q = OF[o.id]; this.now = { ...q, ...o, name: q.name, t: 0, value: 0, k: null, note: '' }; this.g.sound?.cue?.('bell', {}); if (this.told !== o.id) this.speak(q); this.told = null; return true; }
  /** the number he sees while it lasts */
  score(value) { if (this.now) this.now.value = value; }
  /** how much of the way or the time is over, 0 to 1, and a few words that help right now */
  hint(k, note = '') { if (this.now) { this.now.k = k; this.now.note = note; } }
  /** over: what it came to, and whether that is the best so far. words: what is said about it */
  end(value = this.now?.value, words = '') {
    const n = this.now; if (!n) return; this.now = null; this.since = 0; const old = this.best[n.id], better = old === undefined || (n.low ? value < old - 0.05 : value > old + 0.05);
    if (better) { this.best[n.id] = Math.round(value * 100) / 100; try { localStorage.setItem(KEY, JSON.stringify(this.best)); } catch { /* then not */ } }
    this.past = n.id; this.left = 6.5; this.last = { n, value, words: words || (old === undefined ? 'Your first result' : better ? 'Your best so far' : `Your best is ${say(old, n.unit)}`), more: words ? old === undefined || better ? 'Your best so far' : `Your best is ${say(old, n.unit)}` : '', better };
    this.g.story.say(`${n.name}: ${say(value, n.unit)}. ${this.last.words}. ${this.last.more}`); this.g.sound?.cue?.(better ? 'found' : 'bell', {}); return better;
  }
  /** a result that had to wait until a scene was over */
  result(id, value) { if (this.now) return; this.now = { ...OF[id], t: 0, value }; this.end(value); }
  /** lost, or it came to nothing that could be counted */
  miss(words) { const n = this.now; if (!n) return; this.now = null; this.since = 0; this.past = n.id; this.left = 5; this.last = { n, value: null, words, more: 'Ride back or use the map to try again', better: false }; this.g.story.say(`${n.name}. ${words}.`); }
  /** given up, or something bigger came up: it goes away without a word */
  drop() { if (!this.now) return; this.past = this.now.id; this.now = null; this.since = 0; this.left = 0; }
  speak(q) { const how = q.how[this.g.story.ui.classList.contains('touch') ? 1 : 0].replace(/<[^>]+>/g, ''); this.g.story.say(`Game: ${q.name}. ${how}.`); }
  /** the game he is riding towards, or in whose stretch he is without having begun */
  next() {
    const g = this.g, x = g.cross, r = g.rider, s = r.s; if (this.past) { const p = OF[this.past]; if (x.here !== p.world || s < p.at[0] - 8 || s > p.to + 12) this.past = null; } if (!this.clear || r.dir < 0 || r.uturn || g.quest?.roll) return null;
    return GAMES.find((q) => q.world === x.here && q.id !== this.past && (!q.part || g.surprises?.runs?.[q.world]) && q.see && s > q.at[0] - q.see && s < q.at[1]) ?? null;
  }
  update(dt) {
    this.since += dt; const g = this.g, n = this.now; if (n) { n.t += dt; if (!this.clear || g.cross.here !== n.world) this.drop(); } this.left -= dt; this.draw(dt);
  }
  /** what the counter shows. Only what has changed is written */
  draw() {
    const g = this.g, touch = g.story.ui.classList.contains('touch') ? 1 : 0, n = this.now, s = g.rider.s, P = this.put, set = (k, v, f) => { if (P[k] !== v) { P[k] = v; f(v); } }; let q = n, mode = 'off', k = 0, a = '', b = '', how = '', more = '';
    if (n) { mode = 'play'; a = num(n.value, n.unit); b = n.unit; k = n.k ?? (s - n.at[0]) / (n.to - n.at[0]); how = n.note || n.how[touch]; }
    else if (this.left > 0 && this.last && this.clear) { const l = this.last; q = l.n; mode = l.value === null ? 'lost' : l.better ? 'won' : 'done'; a = l.value === null ? '' : num(l.value, q.unit); b = l.value === null ? '' : q.unit; k = 1; how = l.words; more = l.more; }
    else if (this.since > 4 && (q = this.next())) { const far = q.at[0] - s; mode = far > 0 ? 'soon' : 'open'; a = far > 0 ? `${Math.ceil(far / 5) * 5}` : num(0, q.unit); b = far > 0 ? 'm to go' : q.unit; k = far > 0 ? 1 - far / q.see : 0; how = q.how[touch]; const o = this.best[q.id]; more = o === undefined ? `Game ${GAMES.indexOf(q) + 1} of ${GAMES.length}` : `Your best is ${say(o, q.unit)}`; if (this.told !== q.id) { this.told = q.id; this.speak(q); } }
    this.on = mode !== 'off'; set('mode', mode, (v) => { if (v !== 'off') this.el.dataset.mode = v; this.el.classList.toggle('on', v !== 'off'); g.story.ui.classList.toggle('playing', v !== 'off'); }); if (!this.on) return;
    set('h', q.name, (v) => { this.h.textContent = v; }); set('a', a, (v) => { this.nr.textContent = v; this.nr.className = v.length > 3 ? 'long' : ''; }); set('b', b, (v) => { this.un.textContent = v; }); set('how', how, (v) => { this.how.innerHTML = v; }); set('more', more, (v) => { this.more.textContent = v; }); set('k', Math.round(clamp(k) * 200) / 2, (v) => { this.arc.style.strokeDasharray = `${v} 100`; });
  }
}
