// How the story ends: the camera flies into the white picture on the screen and comes out of the star, back through the open frame to the whole glass sphere.
// With all six relics the star lights up again (part e), with fewer it stays an ember that breathes (part h). Both were rendered ahead of time and lie over the ride, like the opening film.
const BASE = new URL('film/', document.baseURI).href, NEW = ['webm', 'video/webm; codecs="av01.0.08M.10"'], OLD = ['mp4', 'video/mp4; codecs="avc1.640028"'];
/** seconds into the film at which the caretaker speaks */
const SAY = { e: ['win', 6.1], h: ['hold', 5.4] };
export class Finale {
  constructor(g) { this.g = g; this.v = null; this.part = ''; this.state = 'off'; }
  /** fetches the right one of the two in good time; a second call for the same one does nothing */
  async load(part) {
    if (this.part === part && this.v) return; this.drop(); this.part = part; const v = (this.v = document.createElement('video')); v.muted = v.playsInline = true; v.disablePictureInPicture = true; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.style.cssText = 'position:fixed;inset:0;z-index:5;width:100%;height:100%;object-fit:cover;opacity:0;pointer-events:none;background:#000';
    const small = Math.max(innerWidth, innerHeight) * devicePixelRatio < 1300 || navigator.connection?.saveData, W = small ? 1280 : 1920; let kinds = [NEW, OLD];
    try { const i = await Promise.race([navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: NEW[1], width: W, height: W * 9 / 16, bitrate: 3e6, framerate: 30 } }), new Promise((ok) => setTimeout(ok, 250))]); if (i && !(i.supported && i.smooth)) kinds = [OLD, NEW]; } catch { /* then the browser chooses */ }
    if (this.v !== v) return; for (const [e, t] of kinds) { const s = document.createElement('source'); s.src = `${BASE}${part}${small ? '_s' : ''}.${e}`; s.type = t; v.append(s); } v.lastElementChild.onerror = () => { v.lost = true; }; v.preload = 'auto'; v.load();
  }
  /** can it begin now without a halt? */
  get ready() { return !!this.v && !this.v.lost && this.v.readyState > 2; }
  /** the camera is so close that only white can be seen: from here on the film takes over */
  play() {
    const v = this.v; if (!this.ready) return false; this.state = 'play'; this.told = false; document.getElementById('view').after(v); v.currentTime = 0; v.style.transition = 'opacity .35s linear'; const up = () => { if (this.state === 'play') v.style.opacity = 1; };
    v.play().then(() => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(up) : up()), () => this.stop(0)); this.t = 0; this.at = -1; this.still = 0; return true;
  }
  /** true as soon as the ride below cannot be seen any more */
  get covers() { return this.state === 'play' && this.t > 0.7 && this.v.style.opacity === '1' && this.v.currentTime > 0.3; }
  /** once a picture; false when it is over */
  update(dt) {
    if (this.state !== 'play') return false; const v = this.v, T = this.g.teller; this.t += dt; if (v.currentTime !== this.at) { this.at = v.currentTime; this.still = 0; } else if (!v.ended && !document.hidden) this.still += dt; if (v.paused && !v.ended && !document.hidden && this.t > 1) v.play().catch(() => {});
    const [id, at] = SAY[this.part]; if (!this.told && v.currentTime >= at && (T?.say(id, true) !== null || v.currentTime > at + 2.5)) this.told = true; if (this.still > 4 || v.ended && !(T?.now?.id === id)) { this.stop(1.3); return false; } return true;
  }
  /** the film goes away; the page under it is black until the ride has found its place again */
  stop(secs = 0.5) { if (this.state !== 'play') return; this.state = 'out'; const v = this.v; v.style.transition = `opacity ${secs}s linear`; v.style.opacity = 0; setTimeout(() => { v.pause(); v.remove(); if (this.state === 'out') this.state = 'off'; }, secs * 1000 + 60); }
  drop() { const v = this.v; this.v = null; this.part = ''; this.state = 'off'; if (v) { v.pause(); v.remove(); v.replaceChildren(); v.load(); } }
}
