// The map: the whole way on one strip of film. Every stretch is a frame, the road runs through all of them, and every stop is a button.
import './map.css';
import { STOPS } from './stops.js';
import { WAY } from './crossing.js';
import { cards } from './content.js';
import { ICON } from './icons.js'; import { named } from './relics.js'; import { GAMES } from './play.js';
const REELS = ['valley', 'ocean', 'desert', 'jungle', 'scrap', 'city'];
const f = (n) => +n.toFixed(1), rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** a row of hills from left to right, closed at the bottom of a 360 x 120 picture */
const hills = (y, a, k, p, c, q = 0) => { let d = `M0 120L0 ${f(y + a * Math.sin(p))}`; for (let x = 12; x <= 360; x += 12) d += `L${x} ${f(y + a * Math.sin(x * k + p) + q * Math.sin(x * k * 2.7 + p * 2))}`; return `<path d="${d}L360 120Z" fill="${c}"/>`; };
const many = (n, seed, one) => { const r = rnd(seed); return Array.from({ length: n }, () => one(r)).join(''); };
const flowers = (seed) => many(70, seed, (r) => { const y = 92 + r() * 28; return `<circle cx="${f(r() * 360)}" cy="${f(y)}" r="${f(0.8 + (y - 90) * 0.055)}" fill="${r() > 0.2 ? '#f3b32a' : '#d8641f'}"/>`; });
/** what each world looks like from far away; the left third stays quiet, the words stand there */
const ART = {
  valley0: () => `<path d="M170 72l22-34 16 16 21-32 24 34 16-14 26 30h65v48H0V88z" fill="#6f93a0"/><path d="M236 45c10-4 58-5 72 0-3 12-14 22-24 40-6 8-13 7-18-1-9-16-25-24-30-39Z" fill="#6b5a4a"/><path d="M232 45c14-7 66-7 80 0-14 5-66 5-80 0Z" fill="#6d9a4c"/><path d="M252 42V27l3-5 3 5v4h5V17l4-8 4 8v10h5v-7l3-5 3 5v22z" fill="#d8d0c0"/><path d="M262 50c-1 18 0 32 1 48" stroke="#dcecf0" stroke-width="2.4" fill="none"/>${hills(88, 5, 0.021, 0.4, '#5f8a45')}${hills(97, 3, 0.03, 2, '#49752f')}${flowers(11)}`,
  valley1: () => `<path d="M150 80l30-26 18 12 28-34 30 30 22-18 34 32h48v44H0V92z" fill="#7597a2"/>${hills(84, 6, 0.018, 2.4, '#6a944c')}${hills(95, 3, 0.028, 1, '#4d7a33')}<path d="M232 100l19-27 21 27z" fill="#d07a2c"/><path d="M251 73l21 27h-9z" fill="#a5561b"/><path d="M251 82l-6 18h12z" fill="#2f2415"/><path d="M291 101c-6-6-1-10 1-17 5 6 9 11 4 17z" fill="#ffc04a"/><path d="M283 102h20" stroke="#4a3018" stroke-width="3"/>${flowers(23)}`,
  valley2: () => `<path d="M140 84l40-20 26 10 34-30 26 24 34-16 60 28v40H0V94z" fill="#7b95a6"/>${hills(86, 5, 0.02, 4, '#678f4a')}<path d="M226 99V52l44-10 44 10v47z" fill="#22302c"/><path d="M233 94V58l37-8 37 8v36z" fill="#3f2a4e"/><path d="M243 57l-9 37h26zM297 57l9 37h-26z" fill="#ffd98a" fill-opacity=".45"/><path d="M222 99h96v6h-96z" fill="#141d1a"/>${hills(102, 2, 0.03, 1, '#4d7a33')}${flowers(37)}`,
  ocean: () => `<circle cx="318" cy="26" r="15" fill="#c9dfe6" fill-opacity=".85"/>${many(34, 5, (r) => `<circle cx="${f(120 + r() * 240)}" cy="${f(r() * 46)}" r="${f(0.5 + r() * 0.6)}" fill="#d6e8ee"/>`)}<path d="M0 88C90 84 140 80 186 58 214 44 236 30 268 31c26 1 34 16 22 23-12-5-24 0-24 11 1 14 34 22 94 24v31H0z" fill="#2c7183"/><path d="M186 58C214 44 236 30 268 31c26 1 34 16 22 23-6-10-22-14-40-9-22 6-38 13-64 13Z" fill="#a9dbe2"/>${hills(97, 2.4, 0.06, 1, '#1b5364', 1)}${hills(107, 2, 0.08, 3, '#12404f', 1)}`,
  desert: () => `<circle cx="196" cy="34" r="9" fill="#ffe3bd"/><path d="M170 88V62l8-6h34l7 7v12h13V48l9-8h52l9 9v20h14l8 8v14z" fill="#8f3f20"/><path d="M212 56l7 7v25h-9zM293 40l9 9v39h-11z" fill="#6d2c16"/><path d="M335 92V52l5-13 5 13v40z" fill="#eee2d2"/><path d="M335 80l-6 12h6zM345 80l6 12h-6z" fill="#b9a894"/>${hills(92, 4, 0.022, 1, '#b2542a')}${hills(102, 4, 0.031, 3, '#8e3d1e')}`,
  jungle: () => `${hills(56, 9, 0.034, 1, '#24573f', 4)}<path d="M214 92V66h8v-8h8v-8h28v8h8v8h8v26z" fill="#6d7a5c"/><path d="M236 92V72h14v20z" fill="#182a1e"/><path d="M166 27c10-7 19-6 25 0 6-7 17-9 27-3-10-1-16 3-20 8l-6 4-8-4c-4-4-10-7-18-5Z" fill="#0e2a1e"/>${hills(86, 6, 0.045, 3, '#1a4430', 3)}${[[318, 118, 1], [148, 122, 0.8], [350, 124, 0.9]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="#0f3222" stroke-width="5" stroke-linecap="round">${[-68, -46, -24, 0, 24, 46, 68].map((a) => `<path d="M0 0Q0-34 0-46" transform="rotate(${a})"/>`).join('')}</g>`).join('')}${hills(108, 3, 0.05, 0, '#0f3222', 2)}`,
  scrap: () => `<path d="M206 98V20h5v78zM170 24h112v4H170zM208 8l-36 16M208 8l70 16M256 28v26" stroke="#4a3a2e" stroke-width="2.4" fill="#4a3a2e"/><path d="M250 54h12v7h-12z" fill="#4a3a2e"/><path d="M118 104l22-20 12 5 14-16 20 12 16-10 26 18 22-24 18 9 20-16 26 22 22-6 24 26z" fill="#7a4a2c"/><path d="M226 104l26-18 18 5 20-13 30 20 40-3v14z" fill="#5a3520"/><path d="M296 70h16v13h-16z" fill="#c8c4ba"/><path d="M299 74h10v3h-10z" fill="#62d4ea"/>${hills(103, 2, 0.05, 1, '#46301f', 1)}`,
  city: () => { const r = rnd(77); let d = '', w = ''; for (let x = 132; x < 360;) { const b = 16 + r() * 20, h = 34 + r() * 62; d += `M${f(x)} 104V${f(104 - h)}h${f(b)}V104z`; for (let y = 104 - h + 6; y < 96; y += 8) for (let q = x + 4; q < x + b - 4; q += 6) if (r() > 0.62) w += `<path d="M${f(q)} ${f(y)}h3v4h-3z" fill="${r() > 0.25 ? '#ffce7a' : '#9fe3ee'}"/>`; x += b + 1.5; } return `<path d="${d}" fill="#1a1c2c"/>${w}<path d="M236 52h5v30h-5z" fill="#ff4f8b"/><path d="M0 104h360v16H0z" fill="#101019"/><path d="M236 106h5v11h-5z" fill="#ff4f8b" fill-opacity=".5"/><path d="M160 107h40M262 111h50" stroke="#ffce7a" stroke-opacity=".5" stroke-width="2"/>`; },
  cinema: () => `${many(16, 9, (r) => `<circle cx="${f(130 + r() * 230)}" cy="${f(r() * 40)}" r=".8" fill="#fff"/>`)}<style>@media (max-width:640px){.pale{fill:#5d5766}}</style><circle class="pale" cx="193" cy="36" r="18" fill="#efe6d2"/><path d="M181 30c4-6 10-5 13-2 3 4-2 7-7 7s-8-1-6-5ZM198 34c5-3 9 0 8 5-1 4-7 4-9 0-1-2 0-4 1-5ZM182 41c3-1 6 0 6 2s-3 4-5 2-2-3-1-4Z" fill="#c3bcb0"/>${hills(80, 7, 0.03, 2, '#2b2746', 3)}<path d="M218 24h96v52h-96z" fill="#15131f"/><path class="pale" d="M222 28h88v44h-88z" fill="#f6ead0"/><path d="M232 76v26M300 76v26" stroke="#15131f" stroke-width="4"/><path d="M160 104l62-76v44z" fill="#f6ead0" fill-opacity=".20"/><path d="M156 108l9-23 8-4 4-14 10-3 18 0 8 6 3 12 9 6 8 20z" fill="#100e19"/><path transform="translate(193 65) scale(.82)" d="M-3.1 -29.4L-3.5 -27.2L-4.8 -27.7L-4.9 -26.9L-3.7 -25.7L-3 -23.3L-3.4 -21.9L-5.5 -19.7L-6 -17.6L-6.2 -15.5L-5.9 -13L-5 -10.7L-3.3 -8.2L-6.1 -4.1L-7.6 -.9L-8.4 1H14.4L14.2 -.6L11.4 -3.6L10.7 -6.5L8.4 -9.9L7.1 -12L5.3 -13.6L4.5 -16.9L2.4 -20.2L3.5 -22L4 -24.5L2.3 -26.7L.3 -27.7L-1.1 -30Z" fill="#100e19"/>${hills(98, 2, 0.04, 1, '#1c1a30')}${[186, 204, 238, 256, 274, 292, 326].map((x) => `<path d="M${x} 116v-13h9v13M${x} 110h9" stroke="#0c0b14" stroke-width="2.2" fill="none"/>`).join('')}`,
};
/** the stretches of the way, with the stops that lie in them */
const LEGS = WAY.map(([world, from, to], i) => { const n = WAY.slice(0, i).filter((w) => w[0] === world).length; return { world, from, to, art: ART[world === 'valley' ? `valley${n}` : world], stops: STOPS.filter((s) => s.world === world && s.s >= from && s.s < to).sort((a, b) => a.s - b.s) }; }).filter((l) => l.stops.length);
for (const c of cards) { const l = LEGS.find((q) => q.world === c.at[0] && c.at[1] >= q.from && c.at[1] < q.to); if (l) { const s = [...l.stops].reverse().find((q) => q.s <= c.at[1] + 12) ?? l.stops[0]; (s.cards ??= []).push(c); } }
/** the games stand at the last stop before them */
for (const q of GAMES) { const l = LEGS.find((o) => o.world === q.world && q.at[0] >= o.from && q.at[0] < o.to); if (l) ([...l.stops].reverse().find((o) => o.s <= q.at[0]) ?? l.stops[0]).game = q; }

export class Journey {
  constructor(story) {
    this.story = story; const el = (this.el = document.createElement('div')); el.className = 'strip';
    el.innerHTML = `<ol>${LEGS.map((l, i) => `<li class="frame w-${l.world}" data-leg="${i}"><svg class="scene" viewBox="0 0 360 120" aria-hidden="true">${l.art()}</svg><ul>${l.stops.map((s) => `<li><button type="button" data-stop="${s.id}"><span class="spot">${s.world0 && REELS.includes(s.world) ? ICON[s.world] : '<i></i>'}</span><span class="name">${s.name}</span><span class="note"></span></button></li>`).join('')}</ul></li>`).join('')}</ol><svg class="road" aria-hidden="true"><path class="edge"/><path class="way"/><path class="mid"/></svg><div class="me" aria-hidden="true"></div>`;
    this.all = [...el.querySelectorAll('button')]; this.stop = new Map(this.all.map((b) => [b, STOPS.find((s) => s.id === b.dataset.stop)]));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) story.travel(this.stop.get(b).id); });
    el.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1, Home: -99, End: 99 }[e.key]; if (!d) return; const L = this.all.filter((b) => !b.disabled), i = L.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); L[Math.max(0, Math.min(L.length - 1, i + d))].focus(); });
    addEventListener('resize', () => { if (story.sheet?.contains(el)) this.draw(); });
  }
  /** which stop he passed last */
  get now() { const g = this.story.g, w = g.cross?.here ?? 'valley', s = g.rider?.s ?? 0, leg = LEGS.find((l) => l.world === w && s >= l.from && s < l.to) ?? LEGS.find((l) => l.world === w) ?? LEGS[0]; return { leg, s, stop: [...leg.stops].reverse().find((q) => q.s <= s + 1) ?? leg.stops[0] }; }
  /** the words, the relics and what can be chosen: also while more worlds arrive */
  refresh() {
    const { g, seen } = this.story, won = g.quest?.won ?? new Set(), here = this.now;
    for (const [b, s] of this.stop) {
      const ready = !!g.cross?.views?.[s.world] || !!g.lean && !!window.__ready && !g.failed?.[s.world], has = s.world0 && REELS.includes(s.world), left = (s.cards ?? []).filter((c) => !seen.has(c)), note = [];
      if (!ready) note.push('Still loading'); else { if (has) note.push(`${named(s.world, 'a').replace(/^./, (c) => c.toUpperCase())}: ${won.has(s.world) ? 'found' : 'not found yet'}`); if (left.length) note.push(`Not seen yet: ${left.map((c) => c.name).join(', ')}`); else if (s.cards?.length && !has) note.push('Seen'); }
      if (ready && s.game) { const b = g.play?.best[s.game.id]; note.push(`Game: ${s.game.name}, ${b === undefined ? 'not played yet' : `best ${Number.isInteger(b) ? b : b.toFixed(1)} ${s.game.unit}`}`); }
      const t = note.join('. '); if (b.lastChild.textContent !== t) b.lastChild.textContent = t; b.disabled = !ready; b.classList.toggle('won', won.has(s.world)); if (here.stop === s) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
    }
    const n = REELS.filter((w) => won.has(w)).length; return n === 6 ? 'All six relics are found. Choose a place to ride there again.' : `${n} of 6 relics found. Choose a place and you ride on from there.`;
  }
  /** the road through all frames, and him on it */
  draw() {
    const el = this.el, B = el.getBoundingClientRect(), svg = el.querySelector('.road'), H = el.scrollHeight, spot = this.all[0].firstChild.getBoundingClientRect(), mid = spot.left - B.left + spot.width / 2, amp = spot.width * 0.30, at = []; svg.setAttribute('viewBox', `0 0 ${B.width} ${H}`); svg.style.height = H + 'px';
    const F = [...el.querySelectorAll('.frame')].map((e) => { const r = e.getBoundingClientRect(); return [r.top - B.top, r.bottom - B.top]; });
    LEGS.forEach((l, i) => { at.push([l.from, F[i][0], l]); for (const [b, s] of this.stop) if (l.stops.includes(s)) { const r = b.firstChild.getBoundingClientRect(); const y = r.top - B.top + r.height / 2; at.push([s.s, y, l], [s.s + 3, y + 23, l]); } at.push([l.to - 0.01, F[i][1], l]); });
    // the road swings from one stop to the next; every stop lies at the end of a swing
    const nodes = [...this.stop.keys()].map((b) => { const r = b.firstChild.getBoundingClientRect(); return r.top - B.top + r.height / 2; }), x = (y) => { let i = 0; while (i < nodes.length && y > nodes[i]) i++; const a = nodes[i - 1] ?? nodes[0] - 60, b = nodes[i] ?? nodes.at(-1) + 60, k = (y - a) / (b - a); return mid + amp * (i % 2 ? 1 : -1) * Math.cos(k * Math.PI); };
    let d = ''; for (let y = 0; y <= H; y += 4) d += `${d ? 'L' : 'M'}${x(y).toFixed(1)} ${y}`; for (const p of svg.children) p.setAttribute('d', d);
    this.all.forEach((b, i) => { b.firstChild.style.setProperty('--x', (x(nodes[i]) - mid).toFixed(1) + 'px'); });
    const { s, leg } = this.now, seg = at.filter((q) => q[2] === leg); let y = seg[0][1]; for (let i = 1; i < seg.length; i++) if (s >= seg[i - 1][0]) y = seg[i - 1][1] + (seg[i][1] - seg[i - 1][1]) * Math.min(1, (s - seg[i - 1][0]) / Math.max(1, seg[i][0] - seg[i - 1][0])); const me = el.querySelector('.me'); me.style.translate = `${x(y).toFixed(1)}px ${y.toFixed(1)}px`; this.y = y;
  }
}
