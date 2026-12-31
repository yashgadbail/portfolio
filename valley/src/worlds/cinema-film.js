// What runs on the big screen: leader, a chapter for every relic with the pictures of the ride, the star, and the end credits. Drawn letter by letter here, projected with the small faults of real film.
import * as THREE from 'three';
import { paint } from '../look.js';
import { me, projects, credits } from '../content.js';
import { clamp, lerp, smooth, rng } from '../noise.js';
import { named } from '../relics.js';

export const W = 1280, H = 768;                                          // the screen is ten metres by six
const REELS = [['valley', 'Sunflower valley', 'Agro 3D'], ['ocean', 'Ocean planet', 'Numerical'], ['desert', 'Red desert', 'Gemini'], ['jungle', 'Dinosaur jungle', 'Object Tracking'], ['scrap', 'Robot scrapyard', 'Swarm'], ['city', 'Rainy city', 'Aadmi']];
const NARROW = 'extra-condensed', num = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** one line of text; returns its width. o: size, weight, stretch, align, alpha, max (shrinks the letters until they fit) */
function type(x, text, px, py, { size = 40, weight = 500, stretch = 'normal', align = 'left', alpha = 1, max = 1e9, track = 0 } = {}) {
  if ('letterSpacing' in x) x.letterSpacing = track + 'px'; const set = (s) => { x.font = `${weight} ${s}px Archivo, "Arial Narrow", sans-serif`; x.fontStretch = stretch; }; set(size); let w = x.measureText(text).width; if (w > max) { size *= max / w; set(size); w = max; } x.textAlign = align; x.fillStyle = `rgba(255,255,255,${alpha})`; x.fillText(text, px, py); return w;
}
const wrap = (x, text, size, weight, max) => { x.font = `${weight} ${size}px Archivo, "Arial Narrow", sans-serif`; x.fontStretch = 'normal'; const L = ['']; for (const w of text.split(' ')) { const t = (L.at(-1) + ' ' + w).trim(); if (x.measureText(t).width > max && L.at(-1)) L.push(w); else L[L.length - 1] = t; } return L; };

export class Film {
  /** g: game; geo: the plane it is projected on */
  constructor(g) {
    this.g = g; this.calm = !!g.story?.calm; this.words = sheet(W, H); this.tW = this.map(this.words); this.roll = this.draw(); this.tR = this.map(this.roll); this.none = this.map(sheet(4, 4)); this.photos = [];
    this.u = { tPic: { value: this.none }, tWords: { value: this.tW }, uMode: { value: 0 }, uRoll: { value: new THREE.Vector2(-H, this.roll.height) }, uSweep: { value: 0 }, uZoom: { value: new THREE.Vector4(1, 1, 0, 0) }, uWeave: { value: new THREE.Vector2() }, uLamp: { value: 0 }, uFade: { value: 1 }, uShade: { value: 0 }, uFrame: { value: 0 }, uCloth: { value: new THREE.Color(0.2, 0.2, 0.25) }, uStar: { value: 0 } };
    // uMode: 0 nothing in the gate, 1 leader, 2 picture and words, 3 rolling credits
    this.mat = paint(new THREE.MeshBasicMaterial({ color: 0xffffff }), { key: 'cinfilm', uniforms: this.u, vertexPars: 'varying vec2 vF;', transform: 'vF = uv;',
      fragPars: /* glsl */`varying vec2 vF; uniform sampler2D tPic, tWords; uniform float uMode, uSweep, uLamp, uFade, uShade, uFrame, uStar; uniform vec2 uRoll, uWeave; uniform vec4 uZoom; uniform vec3 uCloth;
        float hf(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }`,
      color: /* glsl */`{ vec2 q = (vF-0.5)/vec2(0.972,0.966)+0.5, gate = q; q += uWeave; vec2 e = smoothstep(vec2(-0.002), vec2(0.0045), gate)*smoothstep(vec2(-0.002), vec2(0.0045), 1.0-gate); float open = e.x*e.y;      // the soft edge of the gate
        vec2 c2 = gate-0.5; float r2 = dot(c2, c2);
        vec3 pic = texture2D(tPic, (q-0.5)*uZoom.xy+0.5+uZoom.zw).rgb; float py = uRoll.x+(1.0-q.y)*${H.toFixed(1)}; vec2 wq = uMode > 2.5 ? vec2(q.x, 1.0-py/uRoll.y) : q; vec4 wd = texture2D(tWords, wq); float ink = wd.a*(uMode > 2.5 ? step(0.0, py)*step(py, uRoll.y) : 1.0);
        vec3 film = vec3(0.0);
        if (uMode > 0.5 && uMode < 1.5) { vec2 k = (q-0.5)*vec2(1.6667,1.0); float a = atan(k.x, k.y)/6.2831853; a = a < 0.0 ? a+1.0 : a; film = vec3(0.50,0.485,0.45)*mix(1.0, 0.50, step(a, uSweep)); film = mix(film, vec3(0.012), ink); }
        else if (uMode > 1.5) { vec3 b = uMode > 2.5 ? vec3(0.0) : pic; float low = smoothstep(0.62, 0.0, q.y); b *= mix(1.0, 1.0-0.80*low, uShade); film = mix(b, vec3(1.0,0.965,0.90), ink); }
        film = film*uFade*vec3(1.0,0.955,0.87)+vec3(0.0150,0.0105,0.0075)*step(0.5,uMode);                        // black film still lets a little lamp light through
        film *= 1.0-1.05*r2; float gr = hf(floor(gate*vec2(640.0,384.0))+fract(uFrame*0.371)*97.0)-0.5; film *= 1.0+gr*0.13;
        film = mix(film, vec3(9.0,8.6,8.0), uStar*uStar);                                                              // the star itself: nothing but light
        diffuseColor.rgb = uCloth*(0.94+0.06*sin(vF.y*3.0)) + film*open*uLamp*1.25; }` });
    this.reset();
  }
  map(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  reset() { this.t = -1; this.i = -1; this.on = false; this.lum = 0; this.light = new THREE.Color(0, 0, 0); this.u.uMode.value = 0; this.u.uLamp.value = 0; this.u.tPic.value = this.none; this.show = []; this.over = false; this.ending = false; this.waits = false; this.u.uStar.value = 0; }
  /** how bright the picture is that stands on the cloth before the show, 0..1 */
  idle = 0;
  /** the reel is put together at the moment it starts, from what this visitor brought along */
  start() {
    const q = this.g.quest, won = q?.won instanceof Set ? q.won : null, shots = (q?.photos ?? []).filter((p) => p?.canvas?.width), S = [], add = (kind, last, o = {}) => S.push({ kind, last, ...o }); this.free();
    add('dark', 1.6); for (const n of [5, 4, 3, 2]) add('count', 1, { n }); add('dark', 0.9);
    add('title', 3.4, { big: 'The last star', small: won ? (won.size === 6 ? 'All six relics are here' : `${num[won.size] ?? won.size} of six relics found`.replace(/^./, (c) => c.toUpperCase())) : 'All the worlds at once' });
    let left = 12; for (const [i, [w, name, key]] of REELS.entries()) { const p = projects.find((k) => k.name.includes(key)), mine = shots.filter((k) => k.world === w).slice(0, 3), o = { big: name, small: p?.name ?? '', world: w, reel: `Relic ${i + 1}, ${named(w)}${won && !won.has(w) ? ', still out there' : ''}` }; add('title', mine.length ? 3.6 : 2.7, { ...o, shot: mine[0] }); for (const m of mine.slice(1)) if (left-- > 0) add('photo', 3.0, { shot: m, world: w }); }
    for (const m of shots.filter((k) => !REELS.some((r) => r[0] === k.world)).slice(0, 4)) add('photo', 3.0, { shot: m }); add('dark', 1.0); add('star', 1e6);
    add('roll', (this.roll.height + H * 0.62) / 104); add('end', 1e9); let t = 0; for (const s of S) { s.at = t; t += s.last; } this.show = S; this.t = 0; this.i = -1; this.on = true;
  }
  get kind() { return this.show[this.i]?.kind; }
  /** the world whose chapter is on the screen */
  get chapter() { return this.on ? this.show[this.i]?.world : undefined; }
  /** the star has been seen: on with the credits */
  next() { const s = this.show[this.i + 1]; if (s) this.t = s.at; this.u.uStar.value = 0; }
  free() { for (const t of this.photos) t.dispose(); this.photos = []; this.u.tPic.value = this.none; }
  picture(shot) { const t = this.map(shot.canvas); this.photos.push(t); this.u.tPic.value = t; const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.canvas.width = x.canvas.height = 4; let c = [0.3, 0.3, 0.3]; try { x.drawImage(shot.canvas, 0, 0, 4, 4); const d = x.getImageData(0, 0, 4, 4).data; c = [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < 64; i += 4) s += (d[i] / 255) ** 2.2; return s / 16; }); } catch { /* a picture from elsewhere cannot be read */ } this.tone = c; const a = shot.canvas.width / shot.canvas.height / (W / H); this.crop = a > 1 ? [1 / a, 1] : [1, a]; }
  cut(s) {
    const x = this.words.getContext('2d'), u = this.u; x.clearRect(0, 0, W, H); u.uShade.value = 0; this.tone = [0.012, 0.010, 0.008]; u.uFade.value = 1; u.tWords.value = this.tW;
    if (s.kind === 'wait') { u.uMode.value = 1; u.uSweep.value = 0; this.tone = [0.36, 0.34, 0.31]; type(x, 'The last show', W / 2, H / 2 + 50, { size: 236, weight: 640, stretch: NARROW, align: 'center', max: W - 200, track: -1 }); type(x, 'Starts when you get here', W / 2, H / 2 + 148, { size: 56, weight: 520, align: 'center' }); }
    if (s.kind === 'dark' || s.kind === 'star') { u.uMode.value = 2; u.tPic.value = this.none; }
    if (s.kind === 'count') { u.uMode.value = 1; this.tone = [0.36, 0.34, 0.31]; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.moveTo(W / 2, 0); x.lineTo(W / 2, H); x.stroke(); x.lineWidth = 8; for (const r of [292, 258]) { x.beginPath(); x.arc(W / 2, H / 2, r, 0, 7); x.stroke(); } x.textBaseline = 'middle'; x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(W / 2, H / 2, 150, 0, 7); x.fill(); x.restore(); type(x, String(s.n), W / 2, H / 2 + 22, { size: 400, weight: 640, stretch: NARROW, align: 'center' }); x.textBaseline = 'alphabetic'; }
    if (s.shot) { this.picture(s.shot); u.uMode.value = 2; } else if (s.kind === 'title') { u.uMode.value = 2; u.tPic.value = this.none; }
    if (s.kind === 'title') { const y = H - 92; u.uShade.value = s.shot ? 1 : 0; const sz = 172; if (s.reel) type(x, s.reel, 78, y - (s.small ? 68 : 0) - sz * 0.86, { size: 34, weight: 560 }); type(x, s.big, 72, y - (s.small ? 62 : 0), { size: sz, weight: 640, stretch: NARROW, max: W - 150, track: -1 }); if (s.small) type(x, s.small, 78, y, { size: 38, weight: 460, max: W - 160 }); }
    if (s.kind === 'photo') { u.uShade.value = s.shot.label ? 0.75 : 0; if (s.shot.label) type(x, s.shot.label, 78, H - 78, { size: 44, weight: 560, max: W - 160 }); }
    if (s.kind === 'roll') { u.uMode.value = 3; u.tWords.value = this.tR; u.tPic.value = this.none; this.tone = [0.055, 0.052, 0.046]; }
    if (s.kind === 'end') { u.uMode.value = 2; u.tPic.value = this.none; this.over = true; type(x, me.name, W / 2, H / 2 + 34, { size: 178, weight: 640, stretch: NARROW, align: 'center', max: W - 200 }); type(x, 'Thank you for riding along.', W / 2, H / 2 + 108, { size: 36, weight: 460, align: 'center' }); this.tone = [0.03, 0.028, 0.025]; }
    this.tW.needsUpdate = true;
  }
  /** dt: seconds. Returns true in the moment a new picture starts */
  update(dt, t) {
    const u = this.u, still = !this.on && !this.show.length, lamp = this.on ? 1 : still ? this.idle : 0; if (still && this.idle > 0 && !this.waits) { this.waits = true; this.cut({ kind: 'wait' }); } u.uLamp.value += clamp(lamp - u.uLamp.value, -dt * 1.4, dt * 0.9); let fresh = false;
    if (this.on) {
      this.t += dt; let i = Math.max(0, this.i); while (i < this.show.length - 1 && this.t >= this.show[i + 1].at) i++; if (i !== this.i) { this.i = i; this.cut(this.show[i]); fresh = true; }
      const s = this.show[this.i], k = this.t - s.at, f = Math.min(1, k / s.last); if (s.kind === 'count') u.uSweep.value = k % 1; if (s.kind === 'roll') { u.uRoll.value.x = -H * 0.80 + k * 104; }
      this.ending = s.kind === 'roll' || s.kind === 'end'; if (s.kind === 'end') u.uFade.value = smooth(0, 1.6, k); else if (s.kind === 'title' && !s.shot) u.uFade.value = smooth(0, 0.35, k);
      if (s.shot) { const z = this.calm ? 1 : 1 - 0.055 * f, c = this.crop; u.uZoom.value.set(c[0] * z, c[1] * z, (this.i % 2 ? 1 : -1) * 0.008 * f * (this.calm ? 0 : 1), 0.004 * f); }
    }
    // the film jumps a hair from picture to picture, 18 times a second, and the lamp breathes slowly
    const n = (this.frame = Math.floor(t * 18)), j = (a) => { const v = Math.sin(n * 12.9898 + a) * 43758.5453; return v - Math.floor(v) - 0.5; }, live = this.calm ? 0 : 1; u.uFrame.value = n % 997; u.uWeave.value.set(j(1) * 0.0005 + Math.sin(t * 1.1) * 0.0007, j(2) * 0.0009 + Math.sin(t * 0.83 + 1) * 0.0008).multiplyScalar(live);
    const br = 1 + live * (0.020 * Math.sin(t * 11.0) + 0.018 * Math.sin(t * 6.7 + 1.3)); const L = this.light, T = this.tone ?? [0, 0, 0], q = u.uLamp.value * br, sweep = u.uMode.value === 1 ? 1 - 0.5 * u.uSweep.value : 1; for (const [a, b] of [['r', 0], ['g', 1], ['b', 2]]) L[a] = lerp(L[a], T[b] * q * sweep * u.uFade.value, 1 - Math.exp(-16 * dt)); u.uFade.value *= 1; this.br = br; return fresh;
  }
  /** the end credits on one long strip */
  draw() {
    const probe = sheet(8, 8).getContext('2d'), out = [], put = (h, f) => out.push([h, f]), mid = W / 2, gap = (h) => put(h, null), head = (t) => { gap(96); put(66, (x, y) => type(x, t, mid, y + 48, { size: 58, weight: 640, stretch: NARROW, align: 'center' })); gap(22); };
    gap(40); put(190, (x, y) => type(x, me.name, mid, y + 150, { size: 196, weight: 640, stretch: NARROW, align: 'center', max: W - 120, track: -1 })); put(54, (x, y) => type(x, me.line, mid, y + 38, { size: 36, weight: 500, align: 'center' })); gap(40);
    for (const l of wrap(probe, me.about, 31, 420, 900)) put(42, (x, y) => type(x, l, mid, y + 30, { size: 31, weight: 420, align: 'center', alpha: 0.82 }));
    head('The work'); for (const p of projects) { put(52, (x, y) => type(x, p.name, mid, y + 40, { size: 41, weight: 640, align: 'center', max: W - 160 })); for (const l of wrap(probe, p.text, 28, 420, 860)) put(37, (x, y) => type(x, l, mid, y + 27, { size: 28, weight: 420, align: 'center', alpha: 0.78 })); gap(26); }
    head('Write to me'); for (const [n, url] of me.links) { const s = url.replace(/^mailto:|^https?:\/\/(www\.)?|\/$/g, ''); put(50, (x, y) => { type(x, n, mid - 22, y + 36, { size: 32, weight: 420, align: 'right', alpha: 0.72 }); type(x, s, mid + 22, y + 36, { size: 32, weight: 600, max: mid - 90 }); }); }
    head('With the work of'); for (const [w, who, , lic] of credits) { const a = wrap(probe, w, 27, 420, mid - 120), b = wrap(probe, who, 27, 600, mid - 120), n = Math.max(a.length, b.length); put(n * 34 + 34, (x, y) => { a.forEach((l, i) => type(x, l, mid - 22, y + 28 + i * 34, { size: 27, weight: 420, align: 'right', alpha: 0.78 })); b.forEach((l, i) => type(x, l, mid + 22, y + 28 + i * 34, { size: 27, weight: 600 })); type(x, lic, mid + 22, y + 28 + b.length * 34 - 6, { size: 19, weight: 420, alpha: 0.6 }); }); }
    gap(60); const full = out.reduce((a, b) => a + b[0], 0), k = Math.min(1, 4096 / full), c = sheet(W, Math.min(4096, Math.ceil(full))), x = c.getContext('2d'); if (k < 1) { x.translate(W / 2 * (1 - k), 0); x.scale(k, k); } let y = 0; for (const [h, f] of out) { f?.(x, y); y += h; } this.squeeze = k; return c;
  }
}

/** all photos of the ride on one sheet, ready to keep */
export function contact(shots) {
  const n = shots.length, cols = n > 6 ? 3 : n > 1 ? 2 : 1, w = cols === 1 ? 1600 : cols === 2 ? 960 : 720, h = Math.round(w * 9 / 16), m = 56, cap = 58, rows = Math.ceil(n / cols), c = sheet(m + cols * (w + m), 250 + rows * (h + cap + 26) + 40), x = c.getContext('2d'); x.fillStyle = '#12261c'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#ffc42e'; x.font = '640 150px Archivo, "Arial Narrow", sans-serif'; x.fontStretch = NARROW; x.fillText('My ride', m - 4, 176); x.fontStretch = 'normal';
  shots.forEach((s, i) => { const X = m + (i % cols) * (w + m), Y = 232 + Math.floor(i / cols) * (h + cap + 26), a = s.canvas.width / s.canvas.height, b = w / h, sw = a > b ? s.canvas.height * b : s.canvas.width, sh = a > b ? s.canvas.height : s.canvas.width / b; x.drawImage(s.canvas, (s.canvas.width - sw) / 2, (s.canvas.height - sh) / 2, sw, sh, X, Y, w, h); x.fillStyle = '#fbfbf4'; x.font = '500 30px Archivo, "Arial Narrow", sans-serif'; x.fontStretch = 'normal'; x.fillText(s.label ?? '', X, Y + h + 40, w); });
  return c;
}
export const standin = (label, world, hue) => { const c = sheet(960, 540), x = c.getContext('2d'), R = rng(hue + 3), g = x.createLinearGradient(0, 0, 0, 540); g.addColorStop(0, `hsl(${hue} 45% 62%)`); g.addColorStop(0.62, `hsl(${(hue + 35) % 360} 65% 78%)`); g.addColorStop(1, `hsl(${hue} 40% 20%)`); x.fillStyle = g; x.fillRect(0, 0, 960, 540); for (let k = 0; k < 4; k++) { x.fillStyle = `hsl(${hue} ${30 - k * 4}% ${42 - k * 9}%)`; x.beginPath(); x.moveTo(0, 540); for (let i = 0; i <= 24; i++) x.lineTo(i * 40, 300 + k * 52 + Math.sin(i * 0.6 + k * 2) * 26 + R() * 22); x.lineTo(960, 540); x.fill(); } return { canvas: c, label, world }; };
