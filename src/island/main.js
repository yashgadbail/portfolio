import { World } from './World.js';
import { Input } from '../game/Input.js';
import { Audio } from './Audio.js';
import { PANELS } from '../game/panels.js';
import { profile, sections } from '../content.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
const lowPower = isTouch || navigator.hardwareConcurrency <= 4;
document.body.classList.toggle('is-touch', isTouch);
$$('[data-name]').forEach((el) => (el.textContent = profile.name));
$$('[data-first]').forEach((el) => (el.textContent = profile.firstName));

let world, input, audio;
let state = 'loading'; // loading | title | play | panel | help | fade
const visited = new Set();
const ORDER = ['about', 'projects', 'skills', 'education', 'notes', 'achievements', 'thoughts', 'wishes', 'films', 'contact'];
const EGGS_TOTAL = 12;
const eggs = new Set();
const EGG_NAMES = { rocket: 'Launch pad 🚀', contact: 'Satellite dish 📡', monolith: 'Black monolith', delorean: 'Hover car (88 mph)', hoverboard: 'Pink hoverboard', tardis: 'Blue police box', droid: 'Beeping droid', top: 'Spinning top', 42: 'The towel', hal: 'Red eye on the rack', pills: 'Red pill / blue pill', tars: 'Walking slab robot' };
function renderEggList() {
  const el = $('[data-egg-list]'); if (!el) return;
  el.innerHTML = Object.entries(EGG_NAMES).map(([k, name]) => `<li class="${eggs.has(k) ? 'is-found' : ''}">${eggs.has(k) ? '🎬 ' + name : '❔ ???'}</li>`).join('');
  const c = $('[data-eggs-help]'); if (c) c.textContent = `${eggs.size}/${EGGS_TOTAL}`;
}
let sleeping = false;

// ── boot
const loader = $('.loader');
// film-leader countdown: 3 → 2 → 1, looping until the world is ready
const countTick = setInterval(() => {
  const el = document.querySelector('[data-count-num]');
  if (el) el.textContent = el.textContent === '1' ? '3' : String(+el.textContent - 1);
}, 1000);
requestAnimationFrame(() => {
  try {
    world = new World($('#game'), { quality: lowPower ? 'low' : 'high' });
    if (import.meta.env.DEV) { window.__world = world; window.__dbg = () => ({ state, throttle: input?.throttle, steer: input?.steer, enabled: input?.enabled, keys: [...(input?.keys || [])] }); window.__input = () => input; }
  } catch (e) {
    console.error(e);
    loader.innerHTML = `<div class="loader__card"><h2>Oops</h2><p>Your browser couldn't start the 3D island.</p><a class="btn" href="./classic.html">Open the classic version →</a></div>`;
    return;
  }
  input = new Input();
  audio = new Audio();
  world.player.onStep = () => audio.step(world.player.running);
  world.player.onLand = () => audio.step(true);
  world.ball.onKick = (s) => audio.kick(s);
  world.ball.onBounce = () => audio.pop(0.6);
  let n = 0;
  const warm = () => { world.update({ moveX: 0, moveY: 0, run: false, jump: false }, true); if (++n < 3) requestAnimationFrame(warm); else ready(); };
  requestAnimationFrame(warm);
});

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function ready() {
  clearInterval(countTick);
  loader.classList.add('is-done');
  if (!reducedMotion) world.startCinematic();
  loop();
  let seen = false;
  try { seen = sessionStorage.getItem('yi-preroll') === '1'; } catch {}
  if (seen || reducedMotion) showMenu();
  else runPreroll();
}

/** final title card: name + start button over the flyover */
function showMenu() {
  $('.preroll').classList.remove('is-on');
  const cine = $('.cine');
  cine.classList.add('is-on');
  cine.classList.remove('is-credits');
  $$('.cine__card').forEach((c) => c.classList.toggle('is-show', c.dataset.cine === 'menu'));
  input.clearPressed();
  state = 'title';
}

/** letterboxed opening credits over the flyover (click or any key skips) */
function runCredits() {
  state = 'cutscene';
  $('.preroll').classList.remove('is-on');
  const cine = $('.cine');
  cine.classList.add('is-on', 'is-credits');
  const cards = $$('.cine__card').filter((c) => c.dataset.cine !== 'menu');
  const beats = [[0, 0], [1, 3400], [2, 6000], [3, 8600]];
  const timers = [];
  for (const [i, at] of beats) {
    timers.push(setTimeout(() => {
      cards.forEach((c) => c.classList.toggle('is-show', c.dataset.cine === String(i)));
    }, at));
  }
  timers.push(setTimeout(done, 10600));
  function done() {
    if (state !== 'cutscene') return;
    timers.forEach(clearTimeout);
    cine.removeEventListener('click', done);
    window.removeEventListener('keydown', done);
    showMenu();
  }
  cine.addEventListener('click', done);
  window.addEventListener('keydown', done);
}

/** ratings band → studio ident (click or any key skips) */
function runPreroll() {
  state = 'preroll';
  try { sessionStorage.setItem('yi-preroll', '1'); } catch {}
  const el = $('.preroll');
  const band = $('.preroll__card--band');
  const ident = $('.preroll__card--ident');
  el.classList.add('is-on');
  requestAnimationFrame(() => band.classList.add('is-show'));
  const timers = [
    setTimeout(() => { band.classList.remove('is-show'); ident.classList.add('is-show'); }, 2700),
    setTimeout(done, 5400),
  ];
  function done() {
    if (state !== 'preroll') return;
    timers.forEach(clearTimeout);
    el.removeEventListener('click', done);
    window.removeEventListener('keydown', done);
    input.clearPressed();
    runCredits();
  }
  el.addEventListener('click', done);
  window.addEventListener('keydown', done);
}

// ── UI wiring
$('[data-start]').addEventListener('click', start);
$('[data-help]').addEventListener('click', () => (state === 'help' ? closeHelp() : openHelp()));
$('[data-help-close]').addEventListener('click', closeHelp);
$('[data-sound]').addEventListener('click', () => { audio.init(); audio.setMuted(!audio.muted); $('[data-sound]').classList.toggle('is-muted', audio.muted); });
$('.popup__close').addEventListener('click', closePanel);
$('.popup').addEventListener('click', (e) => { if (e.target === $('.popup')) closePanel(); });
$$('[data-go]').forEach((b) => b.addEventListener('click', () => goTo(b.dataset.go)));
window.addEventListener('wheel', (e) => { if (world && state === 'play') world.zoom = Math.min(2.4, Math.max(0.8, world.zoom + e.deltaY * 0.0009)); }, { passive: true });

function start() {
  if (state !== 'title') return;
  audio.init(); audio.resume(); audio.pop(1.2);
  const cine = $('.cine');
  cine.classList.add('is-off'); // letterbox bars retract, cards fade
  setTimeout(() => cine.classList.remove('is-on', 'is-off'), 1000);
  $('.hud').classList.add('is-on');
  world.stopCinematic(); // camera swoops from the flyover down to the player
  state = 'play';
  input.enabled = true;
  input.clearPressed();
  setTimeout(() => {
    if (state !== 'play' || $('.toast').classList.contains('is-on')) return; // never stomp active dialogue
    world.player.wave();
    toast(`Hi, I'm ${profile.firstName}! Walk up to things and press <kbd>E</kbd>. BUD-E will tag along — and there are 12 movie references and 6 golden memories hidden around. 🎬`);
  }, 2600);
}
function openHelp() { if (state !== 'play') return; state = 'help'; renderEggList(); $('.help').classList.add('is-on'); audio.pop(); }
function closeHelp() { if (state !== 'help') return; state = 'play'; $('.help').classList.remove('is-on'); input.clearPressed(); audio.close(); }

function openPanel(key) {
  if (!PANELS[key]) return;
  $('.popup__body').innerHTML = PANELS[key]();
  $('.popup').dataset.key = key;
  $('.popup').classList.add('is-on');
  $('.popup__body').scrollTop = 0;
  if (key === 'wishes') wireWishForm();
  state = 'panel';
  input.enabled = false;
  audio.pop(1.1);
  if (ORDER.includes(key) && !visited.has(key)) {
    visited.add(key);
    $$(`[data-dot="${key}"]`).forEach((d) => d.classList.add('is-done'));
    $('[data-count]').textContent = `${visited.size}/${ORDER.length}`;
    if (visited.size === ORDER.length) finaleQueued = true; // credits roll after this panel closes
  }
}
function closePanel() {
  if (state !== 'panel') return;
  $('.popup').classList.remove('is-on');
  world.endShot(); // camera glides back out of the close-up
  bars(false);
  state = 'play';
  input.enabled = true;
  input.clearPressed();
  audio.close();
  if (finaleQueued && !finaleDone) setTimeout(creditsRoll, 700);
}

/* ── finale: every chapter seen → the end credits roll */
let finaleQueued = false, finaleDone = false;

function creditsRoll() {
  if (finaleDone || state !== 'play') return;
  finaleDone = true;
  state = 'credits';
  input.enabled = false;
  audio.chime();
  const el = document.createElement('div');
  el.className = 'credits';
  const scenes = ORDER.map((k, i) => `<p class="credits__scene"><span>${String(i + 1).padStart(2, '0')}</span>${sections[k]?.slug || k}</p>`).join('');
  el.innerHTML = `
    <div class="credits__roll">
      <p class="credits__kicker">and that was</p>
      <p class="credits__title">${profile.name}<br>— THE ISLAND —</p>
      <p class="credits__head">cast</p>
      <p class="credits__row"><b>BUD-E</b> as himself</p>
      <p class="credits__row"><b>Tara</b> — cartographer of small worlds</p>
      <p class="credits__row"><b>Mira</b> — bug whisperer</p>
      <p class="credits__row"><b>Aarav</b> — one of the two hundred</p>
      <p class="credits__row"><b>the koi</b> — background artist</p>
      <p class="credits__row"><b>you</b> — the visitor who stayed</p>
      <p class="credits__head">scenes</p>
      ${scenes}
      <p class="credits__head">crew</p>
      <p class="credits__row">casting by <b>kenney.nl</b> (CC0)</p>
      <p class="credits__row">music by <b>Web Audio oscillators</b></p>
      <p class="credits__row">second unit <b>TARS</b> · stunts <b>Wilhelm</b></p>
      <p class="credits__row">doors <b>HAL 9000</b> (declined to open them)</p>
      <p class="credits__row">towels by <b>Don't Panic Supply Co.</b></p>
      <p class="credits__row">monolith appears courtesy of <b>the monolith</b></p>
      <p class="credits__row">shot entirely on location, in a browser near you</p>
      <p class="credits__head">written, built &amp; lived by</p>
      <p class="credits__name">${profile.name}</p>
      <p class="credits__end">THE ISLAND will return</p>
      <p class="credits__soft">🌠 make a wish before you go — the well knows the way<br><a href="mailto:${profile.email}">${profile.email}</a></p>
    </div>
    <p class="credits__skip">click to skip</p>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-on'));
  const done = () => {
    if (state !== 'credits') return;
    el.classList.remove('is-on');
    window.removeEventListener('keydown', done);
    setTimeout(() => el.remove(), 700);
    state = 'play';
    input.enabled = true;
    input.clearPressed();
    toast(`✨ Thank you for watching the whole thing. Truly. — <a href="mailto:${profile.email}">say hi</a>`, 7000);
  };
  el.addEventListener('click', done);
  window.addEventListener('keydown', done);
  el.querySelector('.credits__roll').addEventListener('animationend', done);
  if (import.meta.env.DEV) window.__creditsDone = done;
}
if (import.meta.env.DEV) window.__credits = () => { finaleQueued = true; finaleDone = false; creditsRoll(); };

/** screen fade for transitions */
function fade(fn, ms = 420) {
  const el = $('.fade');
  const prev = state;
  state = 'fade';
  input.enabled = false;
  el.classList.add('is-on');
  setTimeout(() => {
    fn();
    setTimeout(() => { el.classList.remove('is-on'); state = prev === 'fade' ? 'play' : 'play'; input.enabled = true; input.clearPressed(); }, 120);
  }, ms);
}

/** quick travel (help menu) */
function goTo(key) {
  const it = world.interactables.find((i) => i.key === key);
  if (!it) return;
  const pos = it.posFn ? it.posFn() : it.pos;
  const indoor = Math.abs(pos.z - world.interiorOrigin.z) < 20;
  if (state === 'help') closeHelp();
  state = 'fade';
  input.enabled = false;
  $('#game').classList.add('is-whip');
  setTimeout(() => $('#game').classList.remove('is-whip'), 340);
  world.whipTo(() => {
    if (indoor && !world.inside) world.enterHouse();
    if (!indoor && world.inside) world.exitHouse();
    // land well inside the target's radius, close enough that it wins nearest-interact
    world.player.reset({ x: pos.x, z: pos.z + Math.max(0.9, it.radius - 0.85) });
    world.player.heading = Math.PI;
  });
  setTimeout(() => { if (state === 'fade') { state = 'play'; input.enabled = true; input.clearPressed(); } }, 520);
  audio.whoosh();
}

/** a handwritten note from Yash */
function memoryToast(mem) {
  const el = $('.toast');
  el.innerHTML = `<span class="toast__note"><b>· a memory, ${mem.place} ·</b>${mem.text}</span>`;
  el.classList.add('is-on', 'is-note');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on', 'is-note'), 9000);
}

/** the wishing well form → lands in Yash's inbox (FormSubmit relay) */
function wireWishForm() {
  const form = $('[data-wish-form]');
  if (!form) return;
  const status = $('[data-wish-status]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // form.name is the <form>'s own name attribute, so read inputs via elements
    const val = (n) => (form.elements[n]?.value || '').trim();
    const msg = val('message');
    if (!msg) return;
    status.textContent = 'Tossing the coin…';
    form.querySelector('.wish__send').disabled = true;
    try {
      const payload = { _subject: '🌠 A wish from the island', wish: msg, from: val('name') || 'Anonymous wisher', _template: 'table', _captcha: 'false' };
      if (val('reply')) { payload.reply = val('reply'); payload._replyto = val('reply'); }
      const res = await fetch('https://formsubmit.co/ajax/' + profile.email, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const out = await res.json().catch(() => ({}));
      // FormSubmit answers 200 even when it didn't accept the wish (e.g. pending activation)
      if (!res.ok || String(out.success) !== 'true') throw new Error('relay said no');
      status.textContent = '✨ Splash. Your wish is in the well — it will find me.';
      form.message.value = '';
      audio.chime();
      world.life.wishStar();
      setTimeout(() => { closePanel(); toast('🌠 Look up — that one is yours.'); }, 900);
    } catch {
      status.innerHTML = 'The well is sleepy. Send it directly: <a href="mailto:' + profile.email + '?subject=' + encodeURIComponent('🌠 A wish from the island') + '&body=' + encodeURIComponent(msg) + '">email your wish</a>.';
    }
    form.querySelector('.wish__send').disabled = false;
  });
}

let toastTimer;
function toast(html, ms = 4200) {
  const el = $('.toast');
  el.classList.remove('is-sub');
  el.innerHTML = html;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on', 'is-sub'), ms);
}

/** dialogue line styled like a film subtitle (sits above the letterbox bar) */
function subtitle(html, ms) {
  toast(html, ms);
  $('.toast').classList.add('is-sub');
}

/** scene slate: black card with a screenplay slugline during a transition */
let sceneNo = 1;
function slateTo(fn, slug, ms = 560) {
  const el = $('.slate');
  sceneNo++;
  el.querySelector('.slate__no').textContent = `SCENE ${String(sceneNo).padStart(2, '0')}`;
  el.querySelector('.slate__slug').textContent = slug;
  state = 'fade';
  input.enabled = false;
  el.classList.add('is-on');
  setTimeout(fn, ms);
  setTimeout(() => {
    el.classList.remove('is-on');
    state = 'play';
    input.enabled = true;
    input.clearPressed();
  }, ms + 1050);
}

function wakeUp() {
  if (!sleeping) return;
  sleeping = false;
  world.player.standUp();
  world.nightTarget = 0;
  $('.zzz').classList.remove('is-on');
  toast('Good morning! ☀️');
}

function interact(it) {
  switch (it.key) {
    case 'enter':
      audio.pop(0.8);
      slateTo(() => { world.enterHouse(); toast('Welcome in — this is where the computer magic happens. 🏠'); }, 'INT. THE HOUSE — COMPUTER MAGIC');
      return;
    case 'exit':
      audio.pop(0.8);
      slateTo(() => world.exitHouse(), 'EXT. THE ISLAND — CONTINUOUS');
      return;
    case 'duck':
      it.action();
      talkShot(it, { html: budeLine(), dur: 4600, fov: 26, subjectY: 0.8, sound: () => audio.coo() });
      return;
    case 'lamp':
      it.action(); audio.switchClick(); toast(world.nightTarget ? 'Good night 🌙' : 'Good morning ☀️');
      return;
    case 'lampIn':
      it.action(); audio.switchClick();
      return;
    case 'teleport':
      audio.teleport();
      slateTo(() => { world.player.reset({ x: it.to.x, z: it.to.z + 1.9 }); world.player.heading = Math.PI; world._updateCamera(1, true); toast('✨ Energized.'); }, it.to.z > 15 ? 'EXT. SCI-FI GARDEN — LATER' : 'EXT. THE ISLAND — MEANWHILE');
      return;
    case 'globe':
      audio.pop(1.3); toast(it.toastOnly);
      return;
    case 'sleep':
      if (world.player.mode === 'sleep') { wakeUp(); return; }
      world.player.sitAt(it.sleep, it.sleep.heading, true);
      world.nightTarget = 1;
      sleeping = true;
      $('.zzz').classList.add('is-on');
      audio.pop(0.5);
      toast('Zzz… (move to wake up)');
      return;
    case 'sofa':
      if (world.player.mode === 'sit') world.player.standUp();
      else { world.player.sitAt(it.sit, it.sit.heading); audio.pop(0.7); toast('Ahh. Comfy. (move to get up)'); }
      return;
    default:
      if (it.key.startsWith('mem:')) { audio.chime(); memoryToast(it.mem); return; }
      if (it.key === 'egg:monolith') { monolithShot(it); return; }
      if (it.key.startsWith('egg:')) { foundEgg(it); return; }
      if (it.key.startsWith('npc:')) { talkShot(it, { html: `<b>${it.npc.name}:</b> ${it.npc.talk()}`, subjectY: 1.35, sound: () => audio.pop(1.5) }); return; }
      if (it.sit && world.player.mode !== 'sit') { world.player.sitAt(it.sit, it.sit.heading); audio.pop(0.7); }
      if (PANELS[it.key]) openShot(it);
  }
}

const bars = (on) => {
  $('.shotbars').classList.toggle('is-on', on);
  $('.hud').classList.toggle('is-shot', on); // lifts dialogue above the bottom bar
};

let shotSeq = 0; // invalidates a released shot's pending timers

function releaseShot() {
  shotSeq++;
  world.endShot();
  bars(false);
  if (state === 'shot') { state = 'play'; input.enabled = true; input.clearPressed(); }
  if (finaleQueued && !finaleDone) setTimeout(creditsRoll, 900);
}

/** every chapter opens like a scene: bars in, camera pushes in, then the panel */
function openShot(it) {
  state = 'shot';
  input.enabled = false;
  bars(true);
  const seq = ++shotSeq;
  const pos = it.posFn ? it.posFn() : it.pos;
  world.shotAt(pos.x, pos.z, { fov: 24, dur: 0.9 });
  setTimeout(() => { if (seq === shotSeq && state === 'shot') { if (PANELS[it.key]) openPanel(it.key); else releaseShot(); } }, 480);
}

/** BUD-E's friendship arc: four beats told once, then contented beeping */
const BUDE_CHAIN = [
  'BUD-E: <b>brrp?</b> 🤖 <i>(he scans you. twice. you appear to pass.)</i>',
  'BUD-E: <b>ooo—EE!</b> ✨ <i>(he shows you a bottle cap he has been keeping. it is his favourite thing.)</i>',
  'BUD-E: <b>ooo—EE? ❤️</b> <i>(he knows your face now. you are friends.)</i>',
  'BUD-E: <b>—EE.</b> ❤️❤️ <i>(imprint complete. he will follow you anywhere. especially indoors.)</i>',
];
const BUDE_TALK = [
  'BUD-E: <b>bip.</b> <i>(contentment, probably.)</i>',
  'BUD-E: <b>wrrr—ooo.</b> 🎬 <i>(he is humming the WALL·E theme. close enough.)</i>',
  'BUD-E: <b>EE—ooo!</b> 🌠 <i>(he aims his antenna at the wishing well. he knows things.)</i>',
];
let budeChainIdx = 0, budeTalkIdx = 0;
function budeLine() {
  if (budeChainIdx < BUDE_CHAIN.length) return BUDE_CHAIN[budeChainIdx++];
  return BUDE_TALK[budeTalkIdx++ % BUDE_TALK.length];
}

/** dialogue as a scene: two-shot framing, line shown as a movie subtitle */
function talkShot(it, { html, dur = 5400, fov = 30, subjectY = 1.35, sound } = {}) {
  const pos = it.posFn ? it.posFn() : it.pos;
  state = 'shot';
  input.enabled = false;
  bars(true);
  const seq = ++shotSeq;
  world.shotAt(pos.x, pos.z, { fov, dist: 6.4, height: 3.1, dur: 0.8, subjectY, swing: 0.95 });
  sound?.();
  subtitle(html, dur - 250);
  setTimeout(() => { if (seq === shotSeq) releaseShot(); }, dur);
}

/** the monolith gets the Vertigo treatment: dolly out, zoom in, world stretches */
function monolithShot(it) {
  const pos = it.posFn ? it.posFn() : it.pos;
  state = 'shot';
  input.enabled = false;
  bars(true);
  const seq = ++shotSeq;
  world.shotAt(pos.x, pos.z, { dolly: true, fov: 15, dur: 2.6, subjectY: 1.5 });
  audio.whoosh();
  setTimeout(() => foundEgg(it), 1500);
  setTimeout(() => { if (seq === shotSeq) releaseShot(); }, 3200);
}

/** movie easter eggs — collectible film-buff track */
function foundEgg(it) {
  const id = it.key.slice(4);
  if (it.rocket) { world.launchRocket(); audio.whoosh(); }
  if (it.enter) { audio.teleport(); fade(() => { world.enterHouse(); }); }
  const fresh = !eggs.has(id);
  eggs.add(id);
  if (fresh) { audio.chime(); $('[data-eggs]').textContent = `${eggs.size}/${EGGS_TOTAL}`; $('.film').classList.add('is-pop'); setTimeout(() => $('.film').classList.remove('is-pop'), 600); }
  else audio.pop(1.2);
  toast(`${fresh ? '🎬 <b>Film reference found!</b> ' : ''}${it.line}`, fresh ? 6500 : 4500);
  if (fresh && eggs.size === EGGS_TOTAL) setTimeout(() => toast('🏆 You found every movie reference. Certified film buff. Yash would like to be your friend.', 8000), 1500);
}

// ── loop
const promptEl = $('.prompt');
const promptLabel = $('.prompt span');
let currentTarget = null;

function loop() {
  requestAnimationFrame(loop);
  input.update();

  if (state === 'title' && (input.pressed('Enter') || input.pressed('Space'))) { start(); return; }
  if (input.pressed('Escape')) {
    if (state === 'panel') closePanel();
    else if (state === 'help') closeHelp();
    else if (state === 'shot') releaseShot();
    else if (state === 'play') openHelp();
  }
  if (state === 'play' && input.pressed('KeyH')) openHelp();

  const jumpPressed = input.pressed('Space');
  const controls = state === 'play'
    ? { moveX: input.steer, moveY: input.throttle, run: input.boost, jump: jumpPressed }
    : { moveX: 0, moveY: 0, run: false, jump: false };
  if (state === 'play' && jumpPressed && world.player.grounded && world.player.mode === 'free') audio.jump();
  if (sleeping && (Math.abs(input.steer) > 0.1 || Math.abs(input.throttle) > 0.1 || jumpPressed || world.player.mode !== 'sleep')) wakeUp();

  world.update(controls, state !== 'play');

  // interaction prompt
  if (state === 'play') {
    const it = world.nearestInteract();
    if (it !== currentTarget) { currentTarget = it; if (it) audio.pop(1.4); }
    if (it) {
      const seated = world.player.mode !== 'free';
      const pos = seated ? world.player.pos.clone() : (it.posFn ? it.posFn() : it.pos).clone();
      pos.y += it.key === 'duck' ? 2.3 : seated ? 3.4 : it.key.startsWith('npc:') ? 2.8 : it.key === 'egg:droid' ? 1.9 : it.key.startsWith('mem:') ? 1.9 : 2.4;
      const s = world.project(pos);
      promptEl.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
      let label = it.label;
      if (it.key === 'sleep' && world.player.mode === 'sleep') label = 'Bed — wake up';
      if (it.key === 'sofa' && world.player.mode === 'sit') label = 'Sofa — stand up';
      promptLabel.textContent = label;
      promptEl.classList.add('is-on');
      $('[data-btn="action"]')?.classList.add('is-on');
      if (input.pressed('KeyE') || input.pressed('Enter')) interact(it);
    } else {
      promptEl.classList.remove('is-on');
      $('[data-btn="action"]')?.classList.remove('is-on');
    }
  } else {
    promptEl.classList.remove('is-on');
  }
}
