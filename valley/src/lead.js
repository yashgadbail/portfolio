// What a visitor sees first: the opening film. It was rendered ahead of time and comes in three parts, so it can wait for the ride without anyone noticing:
//   a  out of the dark, low over the glass, back to the whole sphere, where the camera comes to rest
//   l  the sphere at rest, a loop that lasts as long as the ride is still loading
//   b  through the open frame into the star, until everything is white; the white clears over the valley
// Between a, l and b the camera stands in the same place, only the lights on the rings travel on. Every change is a short dissolve, at any moment, so nothing has to wait for the end of the loop.
import { part } from './again.js'; import { crashes } from './alive.js';
import './lead.css';
const q = matchMedia('(prefers-reduced-motion: reduce)'), FILL = 'position:absolute;inset:0;width:100%;height:100%;';   // what decides whether the film lies on the page or fills it stands on the elements themselves: it must not depend on a stylesheet that comes late
const el = (t, c, x = '', css = '') => { const e = document.createElement(t); e.className = c; e.textContent = x; e.style.cssText = css; return e; };
const box = el('div', 'lead', '', 'position:fixed;inset:0;z-index:5;overflow:hidden;background:#000'), reel = el('div', 'reel', '', FILL + 'background:center / cover no-repeat'), words = el('p', 'note', 'Loading the ride'), tale = el('p', 'tale'), skip = el('button', '', 'Skip the opening'), base = new URL('film/', document.baseURI).href;
const small = Math.max(innerWidth, innerHeight) * devicePixelRatio < 1300 || navigator.connection?.saveData, size = small ? '_s' : ''; words.setAttribute('role', 'status'); skip.hidden = true; skip.type = 'button';
const WHITE = 4.9, still = `url(${base}hold.webp)`, NEW = ['webm', 'video/webm; codecs="av01.0.08M.10"'], OLD = ['mp4', 'video/mp4; codecs="avc1.640028"']; let due = null, open = false, dead = false, now = null, ride = null, top = 0, quiet = q.matches || /skip/.test(location.search);
/** what the opening tells, once the picture moves: [from second, to second, words]. Whoever waits longer hears a little more; as soon as the ride is ready no new line begins */
const TALE = [[1.6, 5.6, 'Welcome to the world we live in.'], [6.4, 11.4, "It's a simulation, and the star that runs it is burning out."], [12.4, 16.6, "Please don't lean on the edges. They aren't finished."], [19, 23.4, 'Six relics could save it. Somebody would have to go and find them.'], [26, 30, 'Somebody with a bicycle, for example.']];
const tell = () => { const t0 = performance.now(); let n = -1; const f = () => { const t = (performance.now() - t0) / 1000, i = TALE.findIndex(([a, b]) => t >= a && t < b), over = dead || quiet || box.classList.contains('white'); if (over || i < 0 || open && i !== n) { if (n >= 0 || over) tale.classList.remove('on'); n = over ? n : i < 0 ? -1 : n; } else if (i !== n) { n = i; tale.textContent = TALE[i][2]; tale.classList.add('on'); } if (!over && t < 31) setTimeout(f, 120); }; f(); };
const go = () => { ride ??= part(() => import('./main.js')).catch((e) => { console.error(e); words.textContent = 'The ride could not be loaded. Please reload the page.'; }); };
const land = () => { due?.(0); due = null; };   // from here on the camera comes down over the valley
const leave = (ms) => { if (dead) return; dead = true; box.style.transition = `opacity ${ms}ms cubic-bezier(.45,0,.35,1)`; box.style.pointerEvents = 'none'; void box.offsetWidth; box.classList.add('gone'); box.style.opacity = 0; setTimeout(() => { box.remove(); for (const v of reel.querySelectorAll('video')) { v.pause(); v.replaceChildren(); v.load(); } }, ms + 60); };
/** the first pictures of the ride can hold everything up for a moment: whatever dissolves waits until they are through, or it would be a hard cut */
const calm = (then) => { const from = performance.now(); let t = from, n = 0; const f = () => { const x = performance.now(); n = x - t < 50 ? n + 1 : 0; t = x; n > 4 || x - from > 2500 ? then() : requestAnimationFrame(f); }; requestAnimationFrame(f); };
/** without a film: the still picture, then a plain fade */
const plain = () => { if (dead) return; if (!box.still) { box.still = true; quiet = true; reel.style.backgroundImage = still; reel.replaceChildren(); go(); } if (open) { box.style.opacity = 1; box.classList.add('gone'); calm(() => { land(); leave(700); }); } };
/** the new format where this machine plays it without effort, else the one every machine has a chip for */
const order = async () => { try { const i = await Promise.race([navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: NEW[1], width: small ? 1280 : 1920, height: small ? 720 : 1080, bitrate: 3e6, framerate: 30 } }), new Promise((ok) => setTimeout(ok, 250))]); if (i && !(i.supported && i.smooth)) return [OLD, NEW]; } catch {} return [NEW, OLD]; };
const clip = (n) => { const v = el('video', '', '', FILL + 'object-fit:cover;opacity:0'); v.muted = v.playsInline = true; v.preload = 'none'; v.disablePictureInPicture = true; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.loop = n === 'l'; v.part = n; reel.append(v); return v; };
const fill = (v, kinds) => { for (const [e, t] of kinds) { const s = document.createElement('source'); s.src = `${base}${v.part}${size}.${e}`; s.type = t; v.append(s); } v.lastElementChild.onerror = () => { v.lost = true; if (v.part !== 'l') plain(); }; v.preload = 'auto'; v.load(); };
const film = async () => {
  const a = clip('a'), l = clip('l'), b = clip('b'), rank = [null, a, l, b]; window.__film = { a, l, b, get at() { return now?.part ?? ''; } };
  const show = (v, ms) => { if (dead || quiet || rank.indexOf(now) >= rank.indexOf(v)) return; now = v; v.style.transition = `opacity ${ms}ms linear`; v.style.zIndex = ++top; void v.offsetWidth; v.style.opacity = 1; };
  /** plays a part and brings it up only once its first picture is really there */
  const play = (v, ms) => { const p = v.play(); if (v.readyState > 2) { show(v, ms); return p; } return p.then(() => new Promise((ok) => { setTimeout(ok, 600); v.requestVideoFrameCallback?.(ok); })).then(() => show(v, ms)); };
  const last = () => { if (b.asked || dead || quiet) return; b.asked = true; const see = () => { if (dead || quiet) return; if (b.currentTime >= WHITE || b.ended) { box.style.background = '#fff'; box.classList.add('white'); land(); leave(1500); } else requestAnimationFrame(see); }; play(b, 700).then(see, plain); };
  a.onended = () => { reel.classList.add('push'); open ? last() : l.lost || play(l, 900).catch(() => {}); }; window.__next = () => { if (a.ended || now === l) calm(last); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && now?.paused && !now.ended && !dead) now.play().catch(() => {}); });
  // once the ride is ready nobody waits for a film that stands still: after three seconds without a new picture it gives way to the valley
  let at = -1, since = 0; const watch = setInterval(() => { if (dead || quiet) return clearInterval(watch); const v = b.asked && now !== b ? b : now ?? a, t = v.currentTime + (v === b ? 1e3 : 0), n = performance.now(); if (!open || document.hidden || t !== at) { at = t; since = n; } else if (n - since > 3000) { land(); leave(900); } }, 400);
  const kinds = await order(); fill(a, kinds); a.addEventListener('playing', () => { fill(l, kinds); fill(b, kinds); }, { once: true });
  play(a, 900).then(() => { tell(); setTimeout(go, 500); }).catch(plain); setTimeout(go, 4000);   // the ride follows as soon as the picture moves
};
// it has died on this device again and again, whatever it left out: then the work is shown without the ride, until he asks for it once more
const tired = crashes() > 2; if (tired) { window.__why = 'The ride needs more memory than this device can give it.'; dead = true; import('./story.js'); }
else { box.append(reel, tale, words, skip); document.body.append(box); if (quiet) plain(); else film(); }
skip.onclick = () => { land(); leave(700); };
/** p 0..1, and what is being made at the moment */
window.__lead = { at(p, text) { if (!dead && text) words.textContent = text; }, open(then) { due = then; open = true; words.classList.add('off'); if (/skip/.test(location.search)) { land(); dead = true; box.remove(); return; } if (quiet) return plain(); skip.hidden = false; box.classList.add('through'); window.__next?.(); }, fail(text) { words.textContent = text; } };
