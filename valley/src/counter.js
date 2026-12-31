// The ticket counter: a free ticket to the show whenever he likes, with a code that brings his relics and best scores back, the voice of the storyteller, and a place to buy Yash a coffee.
// It opens at the two booths by the road (worlds/booth.js), from the map, and after the show.
import './counter.css';
import { ICON } from './icons.js';
import { REELS } from './reels.js';
import { lower, pack, unpack } from './code.js';
import { coffee, me } from './content.js';
import { out } from './cards.js';
const KEY = 'ride-ticket', REACH = [13, 7], el = (t, c, h = '') => { const e = document.createElement(t); e.className = c; e.innerHTML = h; return e; };
const VOICES = [['en', 'English', 'en'], ['hi', 'हिन्दी', 'hi'], ['off', 'Written only', 'en']], NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
/** where the booths stand: [world, metre, metres to the right] */
export const BOOTHS = { cinema: [3410, -4.5] };
export class Counter {
  constructor(g) {
    this.g = g; const S = g.story, s = (this.sheet = S.sheet_('Tickets', `<div class="admit"><div class="body"><p class="for">Admit one</p><p class="show">The last show</p><div class="won" role="img">${REELS.map((w) => ICON[w]).join('')}</div></div><div class="stub"><b>Free</b><span class="date"></span></div></div>
      <p class="state"></p><div class="acts"><button type="button" class="big show-me">Ride to the show</button><button type="button" class="big ghost stay">Keep exploring</button></div>
      <div class="pay" hidden><h3>Buy me a coffee</h3><p>The ride and the show are free, and they stay free. If you enjoyed them, a coffee makes my day.</p><div class="ways"></div></div>
      <h3>Your ticket code</h3><p>It brings your relics and best scores back, here or on another device. You can write it down or copy a link.</p><p class="code" translate="no"></p><div class="acts"><button type="button" class="copy">Copy the link</button><button type="button" class="old" hidden></button></div>
      <form><label for="t-code">Have a code already?</label><div class="row"><input id="t-code" name="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"><button>Use it</button></div><p class="told" role="status"></p></form>
      <h3>The storyteller</h3>`)), $ = (q) => s.querySelector(q);
    this.$ = $; S.ui.append(s); s.append(this.voices()); $('.stay').onclick = () => S.close(); $('.show-me').onclick = () => this.show(); $('.copy').onclick = (e) => this.copy(e.currentTarget); $('.old').onclick = () => this.use(this.last); $('form').onsubmit = (e) => { e.preventDefault(); this.use($('input').value); };
    for (const n of ['keydown', 'keyup']) $('input').addEventListener(n, (e) => { if (!/^(Escape|Tab)$/.test(e.key)) e.stopPropagation(); });      // typing is not riding
    try { this.last = localStorage.getItem(KEY); } catch { /* not remembered */ }
    const b = el('div', 'acts to-tickets', '<button type="button">Ticket counter</button>'); b.firstChild.onclick = () => this.open(); S.trip.querySelector('.sum').after(b); S.help.append(el('h3', '', 'The storyteller'), this.voices());
    const h = /[#&]ticket=([\w-]+)/.exec(location.hash); if (h) { history.replaceState(null, '', location.pathname + location.search); if (this.take(h[1])) this.hello = true; }
  }
  /** who tells the story, and in which language */
  voices() { const box = el('div', 'voices', VOICES.map(([id, name, lang]) => `<button type="button" data-v="${id}" lang="${lang}">${name}</button>`).join('')); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'The storyteller'); box.onclick = (e) => { const v = e.target.closest('button')?.dataset.v; if (v) { this.g.teller?.set(v); this.mark(); } }; (this.boxes ??= []).push(box); return box; }
  mark() { for (const b of this.boxes) for (const q of b.children) q.setAttribute('aria-pressed', String(q.dataset.v === this.g.teller?.mode)); }
  /** what the space bar does at a booth */
  get act() { const g = this.g, x = g.cross, B = BOOTHS[x.here], r = g.rider; if (!B || !this.stands?.[x.here] || x.now || g.play?.now) return null; const d = B[0] - r.s; return d < REACH[0] && d > -REACH[1] && Math.abs(r.side - B[1]) < 11 ? 'Get a ticket' : null; }
  action() { this.open(this.g.quest.btn); }
  get code() { return pack(this.g.quest?.won ?? [], this.g.play?.best); }
  open(from) { window.__count?.('ticket'); this.draw(); this.g.story.open(this.sheet, from); }
  draw() {
    const { $, g } = this, won = g.quest?.won ?? new Set(), n = won.size, x = g.cross, code = this.code; $('.won').setAttribute('aria-label', `${n} of 6 relics`); [...$('.won').children].forEach((e, i) => e.classList.toggle('on', won.has(REELS[i]))); $('.date').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); $('.code').textContent = code; $('.told').textContent = ''; $('input').value = '';
    $('.state').textContent = n === 6 ? 'You found all six relics. The show can begin.' : n ? `You have ${NUM[n]} of six relics. The show plays without the others too.` : 'You have no relics yet. The show plays anyway.'; $('.show-me').textContent = this.close_() ? 'On to the show' : 'Ride to the show';
    const lost = !!x.lost?.('cinema'); $('.show-me').disabled = lost; if (lost) $('.state').textContent = 'The cinema did not load. Reload the page to see the show.';
    const L = this.last && this.last !== code ? unpack(this.last) : null, more = L && (L.won.some((w) => !won.has(w)) || Object.keys(L.best).some((k) => g.play?.best[k] === undefined)); $('.old').hidden = !more; if (more) $('.old').textContent = L.won.length ? `Bring back my last ticket, ${L.won.length} of 6 relics` : 'Bring back my last ticket'; else if (n || Object.keys(g.play?.best ?? {}).length) this.keep(code); this.mark(); this.coffee();
  }
  keep(code) { this.last = code; try { localStorage.setItem(KEY, code); } catch { /* not remembered */ } }
  /** he stands before the screen already */
  close_() { const x = this.g.cross; return x.here === 'cinema' && !x.now && this.g.rider.dir > 0 && this.g.rider.s < 3462 && this.g.story.mode === 'ride'; }
  show() { const S = this.g.story; if (this.close_()) { S.close(); return; } S.travel('cinema'); }
  async copy(b) { const link = `${location.origin}${location.pathname}#ticket=${this.code}`; let ok = true; try { await navigator.clipboard.writeText(link); } catch { ok = false; } if (!ok) { const r = document.createRange(); r.selectNodeContents(this.$('.code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } this.keep(this.code); b.textContent = ok ? 'Link copied' : 'Copy the marked code'; clearTimeout(this.back); this.back = setTimeout(() => { b.textContent = 'Copy the link'; }, 2600); }
  /** what a code holds is added to what he has; nothing he won is ever taken away */
  take(text) {
    const t = unpack(text); if (!t) return null; const { quest: q, play: p } = this.g; for (const w of t.won) q?.won.add(w); q?.icons.forEach((e, i) => e.classList.toggle('won', q.won.has(REELS[i]))); q?.hud.firstChild.setAttribute('aria-label', `${q.won.size} of 6 relics found`);
    if (p) { for (const k in t.best) { const a = p.best[k], b = t.best[k]; if (a === undefined || (lower[k] ? b < a : b > a)) p.best[k] = b; } try { localStorage.setItem('ride-best', JSON.stringify(p.best)); } catch { /* not remembered */ } } this.keep(this.code); return t;
  }
  use(text) { const t = this.take(text ?? ''), $ = this.$; if (!t) { $('.told').textContent = text ? 'That is not a ticket code. Please check the letters.' : 'Type the code from your ticket first.'; $('input').focus(); return; } this.draw(); $('.told').textContent = t.won.length ? `Welcome back. ${t.won.length} of 6 relics are yours again.` : 'Welcome back. Your best scores are here again.'; }
  /** only what is filled in in content.js is offered */
  async coffee() {
    const box = this.$('.pay'), { page, upi } = coffee; if (this.paid || !page && !upi) return; this.paid = true; const W = box.querySelector('.ways'); if (page) W.append(el('p', '', `<a${out(page)}>Buy Me a Coffee</a><br>With a card, from anywhere.`));
    if (upi) { const link = `upi://pay?pa=${encodeURIComponent(upi).replace('%40', '@')}&pn=${encodeURIComponent(me.name)}&cu=INR`, { qr } = await import('./qr.js'); W.append(el('div', 'upi', `${qr(link, 'QR code to pay with a UPI app')}<p><b>GPay or any UPI app</b><br>Scan the code, or pay to <span translate="no">${upi}</span>.<br><a class="byhand" href="${link}">Open my UPI app</a></p>`)); } box.hidden = false;
  }
}
