// The cards by the road. Each one is an object from the world it stands in: a seed packet, an instrument, a page of a logbook, a specimen tag, a stamped plate, a neon sign, the edge of the moon, a cinema ticket.
// All of them are the same size, sit in the same place and carry the same four things: what kind it is, its name, one sentence, one link.
import './cards.css';
const f = (n) => +n.toFixed(1), rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const svg = (w, h, body, cls = 'art') => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;

/** a sunflower as it is printed on a packet: two rings of petals, a dark heart, one leaf on the stem */
const sunflower = () => {
  const cx = 56, cy = 52, ring = (n, r0, r1, wide, turn) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832 + turn, p = (r, o) => `${f(cx + Math.cos(a + o) * r)} ${f(cy + Math.sin(a + o) * r)}`; return `M${p(r0, -wide)}Q${p((r0 + r1) / 2, -wide * 1.25)} ${p(r1, 0)}Q${p((r0 + r1) / 2, wide * 1.25)} ${p(r0, wide)}Z`; }).join('');
  const seeds = Array.from({ length: 90 }, (_, i) => { const r = 1.72 * Math.sqrt(i), a = i * 2.39996; return `<circle cx="${f(cx + Math.cos(a) * r)}" cy="${f(cy + Math.sin(a) * r)}" r=".62"/>`; }).join('');
  return svg(112, 150, `<path d="M56 60C54 92 58 118 54 152" fill="none" stroke="#3f6b36" stroke-width="5"/><path d="M56 116C74 92 98 92 108 100 98 122 74 128 55 124Z" fill="#4c7c3e"/><path d="M57 119C74 108 90 103 104 101" fill="none" stroke="#2c5129" stroke-width="1.4"/><path d="${ring(17, 15, 50, 0.17, 0.1)}" fill="#d98a12"/><path d="${ring(17, 14, 45, 0.155, 0.29)}" fill="#f4b521"/><circle cx="${cx}" cy="${cy}" r="18.5" fill="#4a2a12"/><g fill="#a8692a">${seeds}</g>`);
};
/** the wave on the instrument: a quiet sea that rises to a wall */
const swell = () => {
  const y = (x) => 46 - 3.2 * Math.sin(x * 0.085) - 1.6 * Math.sin(x * 0.19 + 1) - 34 * Math.exp(-(((x - 262) / 40) ** 2)), P = Array.from({ length: 86 }, (_, i) => `${i * 4} ${f(y(i * 4))}`), grid = Array.from({ length: 18 }, (_, i) => `M${i * 20 + 0.5} 0V60`).join('') + [15.5, 30.5, 45.5].map((v) => `M0 ${v}H340`).join('');
  return svg(340, 60, `<path d="${grid}" stroke="#7fd4e0" stroke-opacity=".13"/><path d="M0 60L${P.join('L')}L340 60Z" fill="#59c6d8" fill-opacity=".16"/><path d="M${P.join('L')}" fill="none" stroke="#8be6f2" stroke-width="1.8"/><circle cx="262" cy="${f(y(262))}" r="3.4" fill="#ffb648"/><path d="M262.5 ${f(y(262) + 6)}V60" stroke="#ffb648" stroke-dasharray="2 3"/>`);
};
/** a pressed fern */
const fern = () => {
  let d = ''; for (let i = 0; i < 15; i++) { const t = i / 15, y = 138 - t * 124, x = 42 + 15 * Math.sin(t * 1.5), L = 34 * Math.sin(Math.PI * (0.16 + t * 0.80)) + 2; for (const s of [-1, 1]) d += `M${f(x)} ${f(y)}q${f(s * L * 0.5)} ${f(-L * 0.40)} ${f(s * L)} ${f(-L * 0.34)}q${f(-s * L * 0.42)} ${f(L * 0.36)} ${f(-s * L)} ${f(L * 0.34)}Z`; }
  return svg(96, 150, `<path d="M42 148C42 100 48 60 57 12" fill="none" stroke="#3c4a22" stroke-width="1.8"/><path d="${d}" fill="#54652c" fill-opacity=".9"/>`);
};
/** the kite that flies over this stretch of the road, printed like the flower */
const kite = () => {
  const bow = (x, y, a) => `<path d="M0 0L-11-6V6ZM0 0L11-6V6Z" transform="translate(${x} ${y}) rotate(${a})"/>`;
  return svg(112, 150, `<g transform="translate(-18 -4) scale(1.24)"><path d="M52 88C60 104 38 112 46 126 51 136 64 137 60 152" fill="none" stroke="#1d3b28" stroke-width="1.6"/><g fill="#b8402c">${bow(50, 105, 24)}${bow(46, 122, -18)}</g><path d="M64 6L26 40 60 44Z" fill="#f4b521"/><path d="M64 6L60 44 98 48Z" fill="#c9472f"/><path d="M26 40L52 88 60 44Z" fill="#c9472f"/><path d="M98 48L52 88 60 44Z" fill="#f4b521"/><path d="M64 6L52 88M26 40L98 48" stroke="#4a2a12" stroke-width="1.8" stroke-linecap="round"/></g>`);
};
/** the rosette a flower show gives to the best in its class: two rows of pleats, a gold button, two tails */
const rosette = () => {
  const cx = 60, cy = 58, pleats = (n, r0, r1, a, b) => Array.from({ length: n }, (_, i) => { const w = 6.2832 / n, p = (r, o) => `${f(cx + Math.cos((i + o) * w) * r)} ${f(cy + Math.sin((i + o) * w) * r)}`; return `<path d="M${p(r0, 0)}L${p(r1, 0.06)}Q${p(r1 + 3, 0.5)} ${p(r1, 0.94)}L${p(r0, 1)}Z" fill="${i % 2 ? a : b}"/>`; }).join('');
  const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 6.2 : 14, a = i * 0.62832 - 1.5708; return `${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)}`; }).join('L');
  return svg(112, 150, `<path d="M46 84L30 152H46L53 141 59 152 66 88Z" fill="#a3321f"/><path d="M56 88L64 152 71 141 86 152 76 84Z" fill="#c9472f"/>${pleats(28, 24, 46, '#c9472f', '#a3321f')}${pleats(22, 16, 33, '#f7e3b0', '#e8c67a')}<circle cx="${cx}" cy="${cy}" r="22" fill="#e09a1c"/><circle cx="${cx}" cy="${cy}" r="18.6" fill="#f4b521"/><path d="M${star}Z" fill="#4a2a12"/>`);
};
/** the edge of a page somebody tore out: down the right side and along the bottom */
const torn = (() => { const r = rnd(4711), P = ['0 0']; for (let x = 0; x <= 100; x += 4) P.push(`${x}% ${f(r() * 1.4)}px`); for (let y = 3; y < 97; y += 3.2) P.push(`calc(100% - ${f(r() * 5 + (r() > 0.84 ? 6 : 0))}px) ${f(y)}%`); for (let x = 100; x >= 0; x -= 2.6) P.push(`${f(x)}% calc(100% - ${f(r() * 6 + (r() > 0.86 ? 8 : 0))}px)`); P.push('0 100%'); return `polygon(${P.join(',')})`; })();
const ART = { kite, rosette, seed: sunflower, gauge: swell, page: () => '', tag: () => svg(70, 60, '<path d="M23 27C2 18-6 2 14-14M23 27C6 26-12 14-4-12" fill="none" stroke="#efe6cc" stroke-width="2.2"/>', 'string') + fern(), plate: () => '<i></i><i></i><i></i><i></i>', neon: () => '<i></i>', night: () => `<img class="art" alt="" src="${import.meta.env.BASE_URL}tex/moon.webp">`, ticket: () => '<i></i>' };
export const out = (url) => (url.startsWith('http') ? ` href="${url}" target="_blank" rel="noopener"` : ` href="${url}"`);
/** fills the one card element of the page */
export function show(box, c) {
  box.dataset.look = c.look; box.setAttribute('aria-label', `${c.kind}: ${c.name}`);
  box.innerHTML = `<div class="face"${c.look === 'page' ? ` style="clip-path:${torn}"` : ''}>${ART[c.art ?? c.look]()}<p class="kind">${c.kind}</p><h2>${c.name}</h2><p class="text">${c.text}</p><a${out(c.link[1])}>${c.link[0]}</a></div>`;
}
