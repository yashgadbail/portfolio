// The opening, the words on the picture, the cards by the road and the panels. The worlds themselves know nothing of this.
import { forgive } from './alive.js';
import './ui.css';
import { me, cards, work, lines, controls, credits } from './content.js';
import { lerp, smooth } from './noise.js';
import { above } from './leaf.js';
import { show, out } from './cards.js';
import { bake } from './bake.js';
import { Journey } from './map.js';
const el = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; }, button = (cls, html) => { const b = el('button', cls, html); b.type = 'button'; return b; };
const link = ([words, url]) => `<a${out(url)}>${words}</a>`, view = document.getElementById('view'), wide = matchMedia('(min-width: 1100px) and (min-height: 501px)'), finger = matchMedia('(pointer: coarse)');
/** My work, as a page: also what is left when the ride cannot run here */
const workPage = () => `<p>${me.about}</p><p class="links">${me.links.map(link).join('')}</p>${work.map(([head, list]) => `<h3>${head}</h3><ul class="entries">${list.map((p) => `<li><h4>${p.name}</h4>${p.when ? `<p class="when">${p.when}</p>` : ''}<p>${p.text}</p>${p.tech ? `<p class="when">${p.tech}</p>` : ''}${p.also ? `<p class="links">${link(p.link)}${link(p.also)}</p>` : p.link ? link(p.link) : ''}</li>`).join('')}</ul>`).join('')}`;
/** the way to him: a mail program where there is one, the address to copy where there is none */
const address = (name) => me.links.find(([n]) => n === name)[1], letterPage = () => `<p>Tell me how you liked the ride, or what you would like to build.</p><p class="code mail" translate="no">${address('Email').replace('mailto:', '')}</p><div class="acts"><a class="big"${out(address('Email') + '?subject=' + encodeURIComponent('About your bicycle ride'))}>Write an email</a><button type="button" class="big ghost copy">Copy the address</button><a class="big ghost"${out(address('LinkedIn'))}>Message me on LinkedIn</a></div>`;
/** no WebGL, or the models did not arrive: his work is still here */
function rescue(why) { const again = !!window.__why; why = window.__why ?? why; const ui = document.getElementById('ui'), s = el('main', 'sheet on plain', `<h1>${me.name}</h1><p class="why">${why} Here is my work instead.</p>${workPage()}`); if (again) { const b = document.createElement('button'); b.type = 'button'; b.className = 'again'; b.textContent = 'Try the ride again'; b.onclick = () => { forgive(); location.reload(); }; s.querySelector('.why').after(b); } ui.replaceChildren(s); view.inert = true; }
setTimeout(() => { if (!window.__game) rescue('The ride needs WebGL 2, which this browser does not offer.'); }, 0);
const WAIT = ['', 0, 0, 'The next world is still loading.'], COMES = ['', 0, 0, 'That world is loading. You go there as soon as it is ready.'];
export class Story {
  constructor(game) {
    this.g = game; this.mode = 'load'; this.t = 0; game.sound.stage = 'load'; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.seen = new Set(); this.press = {}; const ui = (this.ui = document.getElementById('ui')), snd = game.sound;
    this.title = el('div', 'title', `<h1>${me.name}</h1><p>${me.line}<br>${me.ride}</p><div class="go"><button type="button">Start riding</button><span class="orkey">or press the up arrow</span><button type="button" class="plain">See my work</button></div>`);
    this.nav = el('nav', 'nav', ['Map', 'My work', 'Controls', 'Credits', 'Mute'].map((n) => `<button type="button">${n}</button>`).join('')); this.nav.setAttribute('aria-label', 'Ride');
    this.left = el('div', 'left'); this.low = el('div', 'low'); this.slot = el('div', 'slot'); this.line = el('p', 'line'); this.ticket = el('section', 'ticket'); this.live = el('p', 'hush'); this.tab = button('tab', ''); this.tab.setAttribute('aria-expanded', 'false'); this.tab.onclick = () => { this.stay = 12; }; this.fold = button('fold', '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4L16 16M16 4L4 16"/></svg>'); this.fold.setAttribute('aria-label', 'Close this card'); this.fold.onclick = () => { this.stay = 0; }; this.live.setAttribute('role', 'status');
    this.call = button('call', 'Call the dragon'); this.call.onclick = () => game.dragon?.call(game.rider); this.wheel = el('div', 'wheel', '<span>Drag to steer</span><i></i>'); this.wheel.setAttribute('aria-hidden', 'true'); this.slot.append(this.call, this.wheel);
    this.pads = el('div', 'pads'); for (const [k, n] of [['brake', 'Brake'], ['sprint', 'Sprint']]) this.pads.append(this.pad(k, n));
    this.keys = el('p', 'keys', '<b>Left</b> and <b>right</b> steer, also off the road<br><b>Up</b> pedals, <b>Shift</b> sprints, <b>down</b> brakes<br><b>R</b> turns round. More under Controls');
    // ---- the panels
    this.map = new Journey(this); this.trip = this.sheet_('Map', '<p class="sum"></p>'); this.trip.append(this.map.el); this.work = this.sheet_('My work', workPage());
    this.help = this.sheet_('Controls', `<p>He rides on by himself. Steer against the edge of the road to leave it and ride freely through the fields. Near the road he joins it again, in either direction.</p><dl class="how">${controls.map(([what, key, hand]) => `<div${hand ? '' : ' class="nohand"'}><dt>${what}</dt><dd class="bykey">${key}</dd><dd class="byhand">${hand}</dd></div>`).join('')}</dl>`);
    this.cred = this.sheet_('Credits', `<p>This ride stands on the work of these people. Their models were resized, recoloured and simplified to run in a browser. CC BY 4.0 is the <a${out('https://creativecommons.org/licenses/by/4.0/')}>Creative Commons Attribution licence</a>. Thank you to Poly Haven, Grab3D and Tevy, who give their work away freely.</p><p>Visits to this site are counted as totals only, without cookies or personal data.</p><ul class="names">${credits.map(([w, who, u, l]) => `<li><a${out(u)}>${w}</a><br>${who}, ${l}</li>`).join('')}</ul>`);
    this.letter = this.sheet_('Write to me', letterPage()); { const b = this.letter.querySelector('.copy'), c = this.letter.querySelector('.mail'); let back = 0; b.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(c.textContent); } catch { ok = false; const r = document.createRange(), q = getSelection(); r.selectNodeContents(c); q.removeAllRanges(); q.addRange(r); } b.textContent = ok ? 'Address copied' : 'Copy the marked address'; clearTimeout(back); back = setTimeout(() => { b.textContent = 'Copy the address'; }, 2600); }; }
    ui.append(this.title, this.nav, this.left, this.ticket, this.low, this.slot, this.pads, this.keys, this.trip, this.work, this.help, this.cred, this.letter, this.live); this.place(); for (const m of [wide, finger]) m.addEventListener('change', () => this.place()); addEventListener('resize', () => { this.place(); if (this.halt) requestAnimationFrame(() => this.g.step?.(0)); });
    // ---- buttons. A click with the mouse leaves the keyboard with the ride, so that Space still means what the picture says
    const [go, see] = this.title.querySelectorAll('button'), [a, w, h, c, m] = this.nav.children, hush = (v) => { snd.mute(v); m.textContent = v ? 'Unmute' : 'Mute'; }, L = window.__lead; if (L) { L.desk = snd; L.chosen = (yes) => { hush(!yes); snd.start(); }; if (L.choice !== undefined) snd.on = L.choice; } m.textContent = snd.on ? 'Mute' : 'Unmute'; m.onclick = () => { hush(snd.on); snd.start(); }; go.onclick = () => this.ride();
    for (const [b, s] of [[see, this.work], [a, this.trip], [w, this.work], [h, this.help], [c, this.cred]]) b.onclick = () => this.open(s); for (const b of [this.nav, this.slot, this.low]) b.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    { let w; addEventListener('resize', () => { clearTimeout(w); w = setTimeout(() => { const f = this.ticket.querySelector('.face'), c = f?.querySelector('.paper'); if (c && Math.abs(c.width / c.height - f.offsetWidth / f.offsetHeight) > 0.02) this.shows = null; }, 260); }); }
    // the first touch, click or key anywhere wakes the sound, whatever else it was meant for: the opening music plays while the ride is loading. On a phone only the lifted finger counts, and a call or another app can take the sound away again, so every later touch asks once more
    for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, () => snd.start(), { capture: true, passive: true }); if (navigator.userActivation?.hasBeenActive) snd.start(); else for (const ms of [500, 1200]) setTimeout(() => snd.on && snd.ahead(), ms); addEventListener('visibilitychange', () => { if (snd.c) document.hidden ? snd.c.suspend() : snd.on && snd.wake(); });
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.hand(true); if (this.sheet && !this.sheet.contains(e.target) && !e.target.closest?.('.lead')) setTimeout(() => this.close(), 0); }, true);
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyM') hush(snd.on); if (e.key === 'Escape') this.close(); if (e.key === 'Tab') this.trap(e); if (/^(Arrow|Key[WASD]|Shift|Space)/.test(e.code)) this.hand(false);
      if (/^(Arrow|KeyW)/.test(e.code)) this.down = e.code; if (this.mode === 'title' && this.t > this.due && !this.sheet && (/^(Arrow|Key[WASD])/.test(e.code) || /^(Enter|Space)$/.test(e.code) && !e.target.closest?.('button, a'))) this.ride();
    });
    addEventListener('keyup', (e) => { if (e.code === this.down) this.down = null; }); addEventListener('blur', () => { this.down = null; }); const w0 = setInterval(() => { if (window.__open) clearInterval(w0); else if (window.__fail) { clearInterval(w0); rescue('The ride could not be loaded.'); } else if (performance.now() > 45000) this.nav.classList.add('on', 'early'); }, 1000);      // the film is not to be talked over; only whoever has seen all of it and still waits can read meanwhile
  }
  // ---- pieces
  sheet_(name, html) { const s = el('section', 'sheet', `<button type="button" class="shut">Close</button><h2 id="h-${name.replace(/ /g, '')}">${name}</h2>${html}`); s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-labelledby', s.querySelector('h2').id); s.inert = true; s.querySelector('.shut').onclick = () => this.close(); return s; }
  /** a pad that works for as long as a thumb rests on it */
  pad(key, name) { const b = button('pad', name), set = (v) => { this.press[key] = v; b.classList.toggle('down', !!v); const w = this.g.cross?.worlds[this.g.cross.here]; if (v && key === 'sprint' && w && 'wanted' in w) w.wanted = true; }; b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); set(1); }; for (const n of ['onpointerup', 'onpointercancel', 'onlostpointercapture']) b[n] = () => set(0); b.oncontextmenu = (e) => e.preventDefault(); return b; }
  /** fingers or keys, whatever was used last */
  hand(on) { if (this.ui.classList.contains('touch') === on) return; this.isHand = on; this.place(); }
  /** where things stand: on a large screen the card is bottom left and the prompt in the middle; on phones and tablets the middle is his, everything else keeps to the edges */
  place(q = this.g.quest) {
    const u = this.ui, touch = this.isHand ?? finger.matches, W = innerWidth, H = innerHeight, tight = touch || !wide.matches, tall = W < 600 && H > W; u.classList.toggle('touch', touch); u.classList.toggle('tight', tight); u.classList.toggle('tall', tall); u.classList.toggle('small', tight && (W < 600 || H < 500)); const act = q?.btn, put = (p, ...L) => { L = L.filter(Boolean); if (L.some((e, i) => p.children[i] !== e)) p.prepend(...L); };
    const board = this.g.play?.el; if (tight) put(this.left, q?.hud, board, this.tab, this.ticket, tall && this.line); else { put(this.left, q?.hud); if (board && board.parentNode !== u) this.left.after(board); if (this.ticket.parentNode !== u) this.left.after(this.ticket); } if (touch) put(this.slot, act); put(this.low, !tall && this.line, !touch && act);
  }
  /** for those who listen: one thing at a time, never more often than every four seconds, the newest wins */
  say(text) { if (!text || text === this.spoken) return; clearTimeout(this.later); this.later = setTimeout(() => { this.live.textContent = this.spoken = text; this.free = performance.now() + 4000; }, Math.max(0, (this.free ?? 0) - performance.now())); }
  load(p, text) { this.p = Math.max(this.p ?? 0, p); window.__lead?.at(this.p, text); }
  // ---- panels: while one is open nothing else can be reached, and the ride waits
  open(s, from) {
    if (this.sheet === s) return; if (s === this.letter) window.__count?.('write'); const a = document.activeElement; if (this.sheet) this.close(true); else this.from = from ?? (a && a !== document.body ? a : view); this.sheet = s; if (s === this.trip) this.chart(); for (const e of [...this.ui.children, view]) e.inert = e !== s && e !== this.live; s.classList.add('on'); this.ui.classList.add('busy'); s.scrollTop = 0;
    if (this.mode === 'ride' && !this.g.paused) this.g.paused = this.halt = true; s.querySelector('.shut').focus({ preventScroll: true });
    if (s === this.trip) { this.map.draw(); s.scrollTop = Math.max(0, this.map.el.offsetTop + this.map.y - s.clientHeight * 0.55); this.tick = setInterval(() => this.chart(), 1000); }
  }
  close(on) {
    const s = this.sheet; if (!s) return; clearInterval(this.tick); this.sheet = null; s.classList.remove('on'); for (const e of [...this.ui.children, view]) e.inert = e.classList.contains('sheet'); this.ui.classList.remove('busy'); if (on) return; if (this.halt) this.halt = this.g.paused = false;
    const f = this.from; (f?.isConnected && f.getClientRects().length && getComputedStyle(f).visibility !== 'hidden' ? f : view).focus({ preventScroll: true });
  }
  trap(e) { const s = this.sheet; if (!s) return; const L = [...s.querySelectorAll('a[href], button:not(:disabled), input')].filter((e) => e.getClientRects().length), a = document.activeElement, i = L.indexOf(a), n = e.shiftKey ? (i <= 0 ? L.length - 1 : -1) : i === L.length - 1 || i < 0 ? 0 : -1; if (n >= 0) { e.preventDefault(); L[n].focus(); } }
  chart() { const t = this.map.refresh(), p = this.trip.querySelector('.sum'); if (p.textContent !== t) p.textContent = t; }
  /** a stop on the map was chosen */
  travel(id) { this.close(); view.focus({ preventScroll: true }); this.told = null; this.g.travel?.(id); }
  // ---- the ride
  /** everything that will ever be written over the picture is painted once, unseen, while the film still plays: the first time takes the browser a third of a second */
  dry() {
    if (this.dried) return; this.dried = true; const u = this.ui, L = this.line, was = L.textContent; show(this.ticket, cards[0]); bake(this.ticket); L.textContent = was || 'Ready'; u.classList.add('dry'); setTimeout(() => { u.classList.remove('dry'); L.textContent = was; if (this.mode === 'title') this.shows = null; }, 900);
  }
  begin() { this.dry(); this.mode = 'title'; this.g.sound.stage = 'title'; this.t = 0; this.due = window.__lead ? 1e9 : 0; window.__lead?.open((s) => { this.due = this.t + s; }); if (this.calm) this.due = 0; this.g.cross.hold = true; const L = document.querySelector('.lead'); if (L && !L.querySelector('video, .crawl') && !L.classList.contains('gone')) { this.due = this.t; L.classList.add('gone'); setTimeout(() => L.remove(), 700); } if (!this.sheet) this.nav.classList.remove('on', 'early'); for (const e of [this.pads, this.call, this.wheel, this.ticket, this.tab, this.line]) e.classList.remove('on'); }
  ride() { if (this.mode !== 'title') return; this.mode = 'ride'; window.__count?.('ride'); this.g.rider.rest = false; this.g.rider.stop = undefined; this.high = this.far ?? 0; this.fell = this.fall ?? 99; this.g.sound.go(); if (navigator.userActivation?.isActive ?? true) this.g.sound.start(); this.t = 0; this.title.classList.add('gone'); this.g.cross.hold = false; view.focus({ preventScroll: true }); this.g.quest?.spill(); }
  /** a line at the bottom, for a few seconds */
  tell(text, sec) { this.told = [text, sec]; }
  update(dt) {
    const g = this.g, r = g.rider, x = g.cross, ui = this.ui; this.t += dt; const t = this.t; if (this.mode === 'load') return;
    this.lens = this.mode === 'title' ? 1 : 1 - smooth(0, 2.6, t);
    if (this.mode === 'title') { if ((this.lay = (this.lay ?? 0) + dt) > 0.12) { this.lay = 0; g.sound.ahead?.(); } if (x.here !== 'valley') x.put('valley'); this.fall = g.sound.fall = this.calm ? 99 : t - this.due; if (this.fall >= 0) g.sound.land(); this.far = this.calm ? 0 : above(this.fall); const down = this.calm ? 0.4 : 5.4; this.title.classList.toggle('on', this.fall > down); this.nav.classList.remove('early'); this.nav.classList.toggle('on', this.fall > down + 0.7 || !!this.sheet); if (this.down && !this.sheet && this.fall > 0) this.ride();
      if (this.mode === 'title') { if (r.s > 50) { r.rest = true; r.stop = lerp(5, 0.5, smooth(0.3, 2.6, r.v)); } return; } }                // he rides a little way, then puts a foot down and waits, however long the title stays
    this.far = (this.high ?? 0) * (1 - smooth(0, 2.2, t)); this.fall = (this.fell ?? 99) + t;   // he may set off while the camera is still coming down: it finishes its way without a jump
   
    // the thumbs have the last word, just before he moves
    const i = g.input, P = this.press; if (P.brake) { i.brake = 1; i.pedal = 0; i.sprint = 0; this.held = true; } else if (P.sprint) { i.sprint = 1; i.pedal = 1; i.brake = 0; this.held = true; } else if (this.held) { this.held = false; i.brake = i.sprint = 0; i.pedal = 0.62; }
    const touch = ui.classList.contains('touch'), act = !!g.quest?.btn.classList.contains('on'), over = !!x.worlds[x.here]?.panel, home = x.here === 'valley' && !x.now, dragon = touch && home && !act && t > 12 && !(g.dragon?.swoop >= 0); this.nav.classList.add('on'); ui.classList.toggle('over', over);
    this.pads.classList.toggle('on', touch && !over && t > 0.8); this.call.classList.toggle('on', dragon); this.wheel.classList.toggle('on', touch && !act && !dragon && !over && t > 0.8); if (touch) this.wheel.style.setProperty('--turn', (i.steer ?? 0).toFixed(2));
    const s = r.s, w = x.now?.to && x.now.t > 1.5 ? x.now.to : x.here, busy = !!this.g.play?.now || !!this.g.play?.on && ui.classList.contains('tight'), l = busy ? null : lines.find((q) => q[0] === w && s >= q[1] && s <= q[2]), vo = this.voice?.text ? this.voice : null, told = this.told && (vo || (this.told[1] -= dt) > 0) ? this.told : null; if (vo) this.past = l; const now = vo ?? told ?? (x.asked && !x.views[x.asked.world] ? COMES : x.waits ? WAIT : l !== this.past ? l : null) ?? null, words = !now ? null : vo ? vo.text : told ? told[0] : now[3]; if (words && this.wrote !== words) { this.line.textContent = words; this.line.lang = vo?.lang ?? 'en'; if (!vo?.spoken) this.say(words); } this.wrote = words; this.line.classList.toggle('on', !!now);
    const c = busy ? null : cards.find((q) => q.at[0] === w && s >= q.at[1] && s <= q.at[2]) ?? null; if (c && this.shows !== c) { if (this.shows !== null) this.stay = this.seen.has(c) ? 0 : 6.5; show(this.ticket, c); this.ticket.append(this.fold); bake(this.ticket); this.tab.innerHTML = `<span>${c.name}</span>`; this.tab.dataset.look = c.look; this.shows = c; if (!this.seen.has(c)) this.say(`${c.name}. ${c.text}`); this.seen.add(c); }
    // on a phone the card would stand in the way: it stays a few seconds and folds into a small tab, which opens it again. One he has seen before comes as a tab
    const small = ui.classList.contains('tight'), read = this.ticket.contains(document.activeElement); if (c && this.stay > 0 && !read && !g.director?.now) this.stay -= dt; const full = !!c && (!small || this.stay > 0); this.ticket.classList.toggle('on', full); this.tab.classList.toggle('on', !!c && !full);
    this.keys.classList.toggle('on', !touch && t > 1.2 && t < 11);
  }
}
