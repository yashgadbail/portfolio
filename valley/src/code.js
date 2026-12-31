// A ticket code: the reels he has won and his best scores, in a few letters that can be written down. No server: everything is in the code itself.
import { REELS } from './reels.js';
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', FORM = 1;
/** [score, bits, steps in one unit, true when less is better]. Only ever add to the end of this list, and then raise FORM */
const SCORES = [['shore', 11, 10, true], ['horses', 3, 1], ['jump', 11, 10], ['dune', 11, 10], ['raptors', 4, 1], ['sleepers', 4, 1], ['city-slide', 12, 10], ['howl', 5, 1]];
const sum = (B) => { let h = 0x2d5; for (const b of B) h = ((h << 1 | h >> 9) ^ (b ? 0x25b : 0x11)) & 1023; return h; };
/** won: the worlds whose reel he has, best: { name of a game: his best } */
export function pack(won, best = {}) {
  const B = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) B.push(v >> i & 1); }; put(FORM, 2); for (const r of REELS) put([...won].includes(r) ? 1 : 0, 1); const has = SCORES.map(([id]) => Number.isFinite(best[id])); for (const h of has) put(h ? 1 : 0, 1);
  SCORES.forEach(([id, n, k], i) => { if (has[i]) put(Math.max(0, Math.min(2 ** n - 1, Math.round(best[id] * k))), n); }); put(sum(B), 10); while (B.length % 5) B.push(0); let s = ''; for (let i = 0; i < B.length; i += 5) s += ABC[B[i] << 4 | B[i + 1] << 3 | B[i + 2] << 2 | B[i + 3] << 1 | B[i + 4]];
  return s.replace(/(.{4})(?=.)/g, '$1-');
}
/** what is in a code, or null when it is not one: { won: [], best: {} } */
export function unpack(text) {
  const s = text.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); if (!s || s.length > 40) return null; const B = []; for (const c of s) { const v = ABC.indexOf(c); if (v < 0) return null; for (let i = 4; i >= 0; i--) B.push(v >> i & 1); }
  let at = 0; const get = (n) => { let v = 0; while (n--) v = v << 1 | (B[at++] ?? 0); return v; }; if (get(2) !== FORM) return null; const won = REELS.filter(() => get(1)), has = SCORES.map(() => get(1)), best = {}; SCORES.forEach(([id, n, k], i) => { if (has[i]) best[id] = get(n) / k; }); const end = at, k = get(10); return at <= B.length && B.length - at < 5 && !B.slice(at).some(Boolean) && k === sum(B.slice(0, end)) ? { won, best } : null;
}
export const lower = Object.fromEntries(SCORES.map(([id, , , l]) => [id, !!l]));
