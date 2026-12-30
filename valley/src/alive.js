// Notices when the page died the last time instead of being left: then it comes back with less, and after the third time without the ride at all.
const KEY = 'ride-alive', get = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, put = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* no memory: then every visit is the first */ } };
let n = null, last = 0;
/** how often it has died here lately */
export function crashes() {
  if (n !== null) return n; const o = get(), now = Date.now(); n = now - (o.last ?? 0) < 14 * 864e5 ? o.n ?? 0 : 0; last = o.last ?? 0;
  if (o.on && now - o.on < 6 * 36e5) { n++; last = now; }                       // it was running and never said goodbye
  const say = (on) => put({ n, last: n ? last : 0, on: on ? Date.now() : 0 }); say(!document.hidden);
  addEventListener('pagehide', () => say(false)); addEventListener('pageshow', () => say(true)); document.addEventListener('visibilitychange', () => say(!document.hidden)); return n;
}
/** the graphics card gave up without taking the page along */
export function died() { n = (n ?? 0) + 1; last = Date.now(); put({ n, last, on: 0 }); }
/** he wants to try it once more */
export function forgive() { n = 0; put({ n: 0, last: 0, on: document.hidden ? 0 : Date.now() }); }
