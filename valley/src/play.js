// Small challenges beside the road: begun by riding into them, never needed to go on. The best result of each is kept on this device.
const KEY = 'ride-best', say = (v, u) => u === 's' ? `${v.toFixed(1)} s` : u === 'm' ? `${v.toFixed(v < 10 ? 1 : 0)} m` : `${Math.round(v)}${u ? ' ' + u : ''}`;
export class Play {
  constructor(g) { this.g = g; this.now = null; this.best = {}; this.since = 99; try { this.best = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* no memory, then every try is the first */ } }
  /** nothing else is going on that needs his eyes */
  get free() { const g = this.g; return !this.now && this.since > 4 && g.story.mode === 'ride' && !g.cross.now && !g.cross.cut && !g.director?.now && !g.quest?.roll; }
  /** o: { id, name ('Race the horses'), unit ('s', 'm' or a word), low (true when less is better) }. False when something else is going on */
  start(o) { if (!this.free) return false; this.now = { ...o, t: 0, shown: '', value: 0 }; this.g.quest.show(o.name, 3); this.g.sound?.cue?.('bell', {}); return true; }
  /** the number he sees while it lasts; without one only the name stands there */
  score(value) { const n = this.now; if (!n) return; n.value = value; if (n.t < 1.6) return; const s = `<b>${say(value, n.unit)}</b> ${n.name}`; if (s !== n.shown && n.t - (n.last ?? 0) > 0.1) { n.shown = s; n.last = n.t; this.g.quest.show(s, 2.5); } }
  /** over: what it came to, and whether that is the best so far. words: something said instead of the name */
  end(value = this.now?.value, words) {
    const n = this.now; if (!n) return; this.now = null; this.since = 0; const old = this.best[n.id], better = old === undefined || (n.low ? value < old - 0.05 : value > old + 0.05);
    if (better) { this.best[n.id] = Math.round(value * 100) / 100; try { localStorage.setItem(KEY, JSON.stringify(this.best)); } catch { /* then not */ } } const v = `<b>${say(value, n.unit)}</b> ${words ?? n.name}`;
    this.g.quest.show(old === undefined ? v : better ? `${v}. Your best so far` : `${v}. Your best: ${say(old, n.unit)}`, 5); this.g.sound?.cue?.(better ? 'found' : 'bell', {}); return better;
  }
  /** given up, or something bigger came up: it goes away without a word */
  drop() { if (!this.now) return; this.now = null; this.since = 0; this.g.quest.left = Math.min(this.g.quest.left, 0.3); }
  update(dt) { this.since += dt; const n = this.now, g = this.g; if (!n) return; n.t += dt; if (g.cross.now || g.cross.cut || g.director?.now || g.story.mode !== 'ride') this.drop(); }
}
