import { World } from './World.js';
import { Input } from './Input.js';
import { HUD } from './HUD.js';
import { profile } from '../content.js';

const $ = (s) => document.querySelector(s);
const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
const lowPower = isTouch || navigator.hardwareConcurrency <= 4;
document.body.classList.toggle('is-touch', isTouch);

// ── loader --------------------------------------------------------------------
const loader = $('.loader');
const loaderPct = $('[data-pct]');
const loaderFill = $('.loader__fill');
const setPct = (v) => { loaderPct.textContent = Math.round(v); loaderFill.style.width = `${v}%`; };
$$('[data-name]').forEach((el) => (el.textContent = profile.name));
function $$(s) { return [...document.querySelectorAll(s)]; }

let pct = 0;
const preload = setInterval(() => { pct = Math.min(70, pct + 3 + Math.random() * 4); setPct(pct); }, 60);

// ── boot ----------------------------------------------------------------------
let world, input, hud;
let state = 'loading'; // loading | title | play | panel | menu
let visitedCount = 0;
let activeDistrict = null;
let enterTimer = 0;

requestAnimationFrame(() => {
  try {
    world = new World($('#game'), { quality: lowPower ? 'low' : 'high' });
    if (import.meta.env.DEV) window.__world = world;
  } catch (e) {
    console.error(e);
    showFatal();
    return;
  }
  input = new Input();
  hud = new HUD(world.city);
  hud.setProgress(0, world.city.districts.length);
  hud.onClose = () => { state = 'play'; input.enabled = true; input.clearPressed(); };

  // fast travel list
  $('[data-fast-travel]').innerHTML = world.city.districts
    .map((d) => `<button data-travel="${d.key}"><i style="--c:${d.color}"></i>${d.label}</button>`)
    .join('');
  $('[data-fast-travel]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-travel]');
    if (!b) return;
    travelTo(b.dataset.travel);
    closeMenu();
  });

  // first frames compile shaders; then finish loading
  world.rig.mode = 'orbit';
  let warm = 0;
  const warmup = () => {
    world.update(input, { paused: true });
    warm++;
    if (warm < 3) requestAnimationFrame(warmup);
    else finishLoading();
  };
  requestAnimationFrame(warmup);
});

function finishLoading() {
  clearInterval(preload);
  let v = pct;
  const tick = () => {
    v += 6;
    setPct(Math.min(100, v));
    if (v < 100) requestAnimationFrame(tick);
    else {
      loader.classList.add('is-done');
      $('.title').classList.add('is-on');
      state = 'title';
      loop();
    }
  };
  tick();
}

function showFatal() {
  loader.innerHTML = `<div class="loader__inner"><div class="loader__name">WebGL unavailable</div>
    <p style="color:#a9adc9;margin:12px 0 20px">Your browser could not start the 3D city. You can still read the classic version.</p>
    <a class="btn" href="./classic.html">Open classic portfolio →</a></div>`;
}

// ── start / menu --------------------------------------------------------------
function startGame() {
  if (state !== 'title') return;
  $('.title').classList.remove('is-on');
  $('.hud').classList.add('is-on');
  world.rig.mode = 'chase';
  state = 'play';
  input.enabled = true;
  input.clearPressed();
  setTimeout(() => hud.toast('<b>Drive to a glowing beam</b> to discover a district. <kbd>M</kbd> for the map.'), 900);
}
$('[data-start]').addEventListener('click', startGame);
$('[data-resume]').addEventListener('click', closeMenu);
$('[data-menu]').addEventListener('click', () => (state === 'play' ? openMenu() : closeMenu()));
$('[data-reset]').addEventListener('click', () => { world.vehicle.reset(world.city.spawn); closeMenu(); });

function openMenu() {
  if (state !== 'play') return;
  state = 'menu';
  input.enabled = false;
  $('.menu').classList.add('is-on');
}
function closeMenu() {
  if (state !== 'menu') return;
  state = 'play';
  input.enabled = true;
  input.clearPressed();
  $('.menu').classList.remove('is-on');
}

function travelTo(key) {
  const d = world.city.districts.find((x) => x.key === key);
  if (!d) return;
  // drop the car just south of the pad, facing it
  world.vehicle.reset({ x: d.x, z: d.z + 16 }, 0);
  world.rig.snapTo(world.vehicle);
  hud.toast(`Fast-travelled to <b>${d.label}</b>`);
}

function openDistrict(d) {
  state = 'panel';
  input.enabled = false;
  hud.prompt('');
  hud.openPanel(d.key);
  if (!d.visited) {
    d.visited = true;
    visitedCount++;
    hud.markVisited(d.key);
    hud.setProgress(visitedCount, world.city.districts.length);
    if (visitedCount === world.city.districts.length) {
      setTimeout(() => hud.toast(`✦ You explored the whole district. <a href="mailto:${profile.email}">Let's talk →</a>`, 6000), 400);
    }
  }
}

// ── main loop -----------------------------------------------------------------
function loop() {
  requestAnimationFrame(loop);
  input.update();

  // global keys
  if (state === 'title' && (input.pressed('Enter') || input.pressed('Space'))) startGame();
  if (input.pressed('Escape')) {
    if (state === 'panel') hud.closePanel();
    else if (state === 'menu') closeMenu();
    else if (state === 'play') openMenu();
  }
  if (state === 'play' && input.pressed('KeyM')) hud.toggleBigMap();
  if (state === 'play' && input.pressed('KeyR')) { world.vehicle.reset(world.city.spawn); hud.toast('Back to the plaza'); }

  const paused = state !== 'play';
  const dt = world.update(input, { paused });

  if (state === 'play') {
    // district proximity
    const v = world.vehicle;
    let near = null;
    for (const d of world.city.districts) {
      const dist = Math.hypot(v.pos.x - d.x, v.pos.z - d.z);
      if (dist < d.radius) { near = d; break; }
    }
    if (near !== activeDistrict) { activeDistrict = near; enterTimer = 0; }
    if (near) {
      enterTimer += dt;
      hud.prompt(`${near.visited ? 'Revisit' : 'Enter'} ${near.label} district`);
      const slow = v.vel.length() < 6;
      const autoOpen = !near.visited && slow && enterTimer > 0.5;
      if (input.pressed('KeyE') || autoOpen) openDistrict(near);
      $('[data-btn="action"]')?.classList.add('is-on');
    } else {
      hud.prompt('');
      $('[data-btn="action"]')?.classList.remove('is-on');
    }
  }

  hud.update(world.vehicle, world.elapsed);
}
