import gsap from 'gsap';
import { Experience } from './scene/Experience.js';
import { renderAll, startRoleRotation, bindSpotlights } from './ui/render.js';
import { initCursor } from './ui/cursor.js';
import { initScroll } from './ui/scroll.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Fill the DOM from content.js
renderAll();
bindSpotlights();
initCursor();

// 2. Loader — counts up while the GPU compiles shaders & the first frames render
const loader = document.getElementById('loader');
const pctEl = loader.querySelector('[data-pct]');
const fillEl = loader.querySelector('.loader__fill');
const loadState = { v: 0 };
const setPct = (v) => {
  pctEl.textContent = Math.round(v);
  fillEl.style.width = `${v}%`;
};
const preTween = gsap.to(loadState, {
  v: 72,
  duration: 1.4,
  ease: 'power2.out',
  onUpdate: () => setPct(loadState.v),
});

// 3. Start 3D (after first paint so the loader shows immediately)
let experience;
requestAnimationFrame(() => {
  const canvas = document.getElementById('webgl');
  try {
    experience = new Experience(canvas, { reducedMotion });
    if (import.meta.env.DEV) window.__exp = experience; // debugging hook
  } catch (err) {
    console.error('WebGL failed to start, continuing without 3D:', err);
    document.body.classList.add('no-webgl');
  }

  gsap.ticker.add(() => experience?.update());

  // 4. Scroll controller drives the morph progress
  const { lenis } = initScroll({
    onProgress: (p) => experience?.setProgress(p),
    reducedMotion,
  });
  lenis.stop();

  // Give the GPU one frame to compile, then finish the loader
  requestAnimationFrame(() => finishLoading(lenis));
});

function finishLoading(lenis) {
  preTween.kill();
  gsap.to(loadState, {
    v: 100,
    duration: 0.6,
    ease: 'power3.inOut',
    onUpdate: () => setPct(loadState.v),
    onComplete: () => {
      loader.classList.add('is-done');
      lenis.start();
      intro();
    },
  });
}

function intro() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

  // particles fly in from scattered cloud
  const reveal = { v: 0 };
  tl.to(
    reveal,
    {
      v: 1,
      duration: reducedMotion ? 0.01 : 2.6,
      ease: 'power2.inOut',
      onUpdate: () => experience?.setReveal(reveal.v),
    },
    0
  );
  if (!experience) experience?.setReveal(1);

  // hero title words slide up
  tl.to('.hero__title .word', { y: 0, duration: 1.4, stagger: 0.12 }, 0.35);
  // other hero bits
  tl.add(() => {
    document.querySelectorAll('.hero .reveal').forEach((el, i) => {
      el.style.transitionDelay = `${i * 90}ms`;
      el.classList.add('is-in');
    });
  }, 0.9);

  startRoleRotation();
}
