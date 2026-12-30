// A server hiccups now and then. One failed picture must not cost a visitor a whole world, so everything is asked for up to four times before it counts as missing.
const PAUSE = [700, 2400, 6000], wait = (ms) => new Promise((r) => setTimeout(r, ms)), real = window.fetch.bind(window);
window.fetch = async (what, how) => {
  const plain = (how?.method ?? what?.method ?? 'GET') === 'GET'; for (let n = 0; ; n++) {
    try { const r = await real(what instanceof Request ? what.clone() : what, how); if (r.ok || !plain || n >= PAUSE.length || !(r.status >= 500 || r.status === 429)) return r; } catch (e) { if (!plain || n >= PAUSE.length || e.name === 'AbortError') throw e; } await wait(PAUSE[n]); }
};
/** the same for pictures: L is the ImageLoader of three */
export function patient(L) {
  const load = L.prototype.load; L.prototype.load = function (url, ok, prog, bad) { let n = 0; const go = () => load.call(this, n ? `${url}?again=${n}` : url, ok, prog, (e) => { if (/^(blob|data):/.test(url) || n >= PAUSE.length) bad?.(e); else setTimeout(go, PAUSE[n++]); }); return go(); };
}
/** and for a piece of the program. A browser remembers that a file failed, so it is asked for under another name */
export const part = (get) => get().catch(async (e) => { const u = /https?:\/\/\S+?\.js/.exec(e?.message ?? '')?.[0]; if (!u) throw e; await wait(1500); return import(/* @vite-ignore */ `${u}?again=1`); });
