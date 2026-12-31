// How far people ride, as totals only: public/riders/totals.php adds them up, /riders/ shows them. A single word is sent and nothing about the visitor; a page that is loaded again counts once.
// Only on yashgb.com itself, never for test browsers, and never on a device whose owner switched it off on /riders/.
const KEY = 'ride-told', OFF = 'ride-untold'; let on = /^(www\.)?yashgb\.com$/.test(location.hostname) && !navigator.webdriver, told = new Set();
try { if (localStorage.getItem(OFF)) on = false; told = new Set((sessionStorage.getItem(KEY) ?? '').split(' ')); } catch { /* then every loading counts */ }
export function count(...words) {
  const L = words.filter((w) => w && !told.has(w)); if (!on || !L.length) return; for (const w of L) told.add(w); try { sessionStorage.setItem(KEY, [...told].join(' ').trim()); } catch { /* not remembered */ }
  try { navigator.sendBeacon(new URL('riders/totals.php', document.baseURI), L.join(' ')); } catch { /* the ride goes on without it */ }
}
