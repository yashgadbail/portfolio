// Up, up, down, down, left, right, left, right: for half a minute the ride is a silent film, with title cards and somebody at the piano.
import { clamp } from './noise.js';
const LEN = 30, FACES = { valley: 'A cyclist rides out, in search of six lost relics.', ocean: 'The sea is one hand deep. He does not trust it.', desert: 'The red planet. Nobody has swept it for some time.', jungle: 'Something large is breathing. He pretends to admire the ferns.', scrap: 'He asks the way. The machines consider it.', city: 'Rain. He has forgotten his umbrella.', cinema: 'At the pictures, at last.' };
// a small stride of its own: [beat, note, length]; left hand and right hand
const L = [45, 52, 40, 52, 38, 50, 43, 50, 41, 48, 38, 50, 40, 47, 40, 44], R = [[0, 76], [0.5, 75], [1, 76], [1.5, 72], [2, 69], [3, 71], [3.5, 72], [4, 74], [4.5, 73], [5, 74], [5.5, 71], [6, 67], [7, 69], [7.5, 71], [8, 72], [8.5, 71], [9, 72], [9.5, 69], [10, 65], [11, 67], [11.5, 69], [12, 71], [12.5, 70], [13, 71], [13.5, 68], [14, 64], [15, 68]], BEAT = 0.29;
export function silent(g) {
  const box = document.createElement('div'); box.className = 'silent'; box.innerHTML = '<i></i><i></i><div class="card"><p></p></div>'; box.setAttribute('aria-hidden', 'true'); (document.getElementById('ui') ?? document.body).append(box); const card = box.querySelector('.card'), p = box.querySelector('p');
  const F = { on: false, t: 0, k: 0, start() { if (F.on) return false; F.on = true; F.t = 0; F.next = 0; F.beat = 0; box.classList.add('on'); return true; } }, show = (s) => { if (s === F.said) return; F.said = s; card.classList.toggle('on', !!s); if (s) { p.textContent = s; g.story.say?.(s); } };
  const grade = g.cross.grade.bind(g.cross); g.cross.grade = (post) => { grade(post); if (F.k <= 0) return; const o = post.out.uniforms, k = F.k, n = g.t; o.sat.value *= 1 - k; o.contrast.value *= 1 + 0.20 * k; o.grain.value *= 1 + 2.6 * k; o.exposure.value *= 1 + k * (0.10 + (g.story.calm ? 0 : 0.045 * Math.sin(n * 23) * Math.sin(n * 13.1) + 0.03 * Math.sin(n * 5.3))); };
  F.update = (dt) => {
    if (!F.on) { if (F.k > 0) F.k = Math.max(0, F.k - dt * 1.6); return; } F.t += dt; const t = F.t; F.k = clamp(t / 0.5);
    show(t > 1.2 && t < 5.0 ? FACES[g.cross.here] : t > 11.5 && t < 15.6 ? '“I do computer magic with AI,” he says.' : t > 16.6 && t < 19.4 ? 'Nobody can hear him.' : t > 26 && t < 29.4 ? 'To be continued, in colour.' : '');
    const S = g.sound; if (S?.c && S.on) { const now = S.c.currentTime; S.quiet = Math.max(S.quiet ?? 0, now + 1.5); while (F.beat * BEAT < t + 0.25 && F.beat * BEAT < LEN - 1.6) { const b = F.beat % 16, at = now + Math.max(0.01, 0.6 + F.beat * BEAT - t), up = F.beat >= 64 ? 12 : 0; if (F.beat % 1 === 0) { const n = L[b]; S.score.felt(n, at, 0.15, 0.55, S.near); if (b % 2) for (const q of [7, 12, 15]) S.score.felt(n - (n > 47 ? 0 : -5) + q - 5, at, 0.045, 0.35, S.near); } for (const [q, n] of R) if (q === b) S.score.felt(n + up * 0, at + (Math.random() - 0.5) * 0.012, 0.16, 0.7, S.near); F.beat += 0.5; } }
    if (t > LEN || g.cross.now && g.cross.now.t < 0.1 && t > 3) { F.on = false; show(''); box.classList.remove('on'); }
  };
  return F;
}
