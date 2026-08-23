import Lenis from 'lenis';
import gsap from 'gsap';

const SECTION_NAMES = ['Intro', 'About', 'Thoughts', 'Achievements', 'Work', 'Contact'];

/**
 * Smooth scroll + scroll-derived state.
 * onProgress(p) receives 0..5 (fractional between sections).
 */
export function initScroll({ onProgress, reducedMotion = false }) {
  const lenis = new Lenis({
    duration: reducedMotion ? 0 : 1.25,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: !reducedMotion,
    syncTouch: false,
  });

  // drive Lenis from GSAP's ticker for one unified RAF
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  const sections = [...document.querySelectorAll('[data-section]')];
  const thumb = document.querySelector('.progress__thumb');
  const label = document.querySelector('[data-section-name]');
  const navLinks = [...document.querySelectorAll('[data-nav]')];
  const nav = document.querySelector('.nav');
  let tops = [];
  let lastY = 0;
  let currentIdx = -1;

  const measure = () => {
    tops = sections.map((s) => s.offsetTop);
  };
  measure();
  window.addEventListener('resize', measure);
  // fonts / images can shift layout
  if (document.fonts?.ready) document.fonts.ready.then(measure);
  setTimeout(measure, 500);

  const computeProgress = (y) => {
    let p = 0;
    for (let i = 0; i < tops.length - 1; i++) {
      const span = Math.max(tops[i + 1] - tops[i], 1);
      p += gsap.utils.clamp(0, 1, (y - tops[i]) / span);
    }
    // last section: use how far into it we are so the contact morph finishes
    return p;
  };

  const update = (y) => {
    const p = computeProgress(y);
    onProgress?.(p);

    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (thumb) thumb.style.height = `${gsap.utils.clamp(0, 100, (y / Math.max(max, 1)) * 100)}%`;

    const idx = Math.min(sections.length - 1, Math.round(p));
    if (idx !== currentIdx) {
      currentIdx = idx;
      if (label) label.textContent = SECTION_NAMES[idx] || '';
      navLinks.forEach((a) => a.classList.toggle('is-active', Number(a.dataset.nav) === idx));
    }

    // hide nav when scrolling down, show when scrolling up
    if (nav) {
      const goingDown = y > lastY + 4 && y > 120;
      const goingUp = y < lastY - 4;
      if (goingDown) nav.classList.add('is-hidden');
      else if (goingUp || y < 120) nav.classList.remove('is-hidden');
    }
    lastY = y;
  };

  lenis.on('scroll', ({ scroll }) => update(scroll));
  update(window.scrollY || 0);

  // anchor links → smooth scroll
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id.length > 1 ? document.querySelector(id) : document.body;
      if (!target) return;
      e.preventDefault();
      closeMenu();
      lenis.scrollTo(id === '#' ? 0 : target, { offset: 0, duration: 1.6 });
    });
  });

  // mobile menu
  const burger = document.querySelector('.nav__burger');
  const menu = document.querySelector('.menu');
  function closeMenu() {
    burger?.classList.remove('is-open');
    burger?.setAttribute('aria-expanded', 'false');
    menu?.classList.remove('is-open');
    menu?.setAttribute('aria-hidden', 'true');
    lenis.start();
  }
  burger?.addEventListener('click', () => {
    const open = !menu.classList.contains('is-open');
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    open ? lenis.stop() : lenis.start();
  });

  // reveal-on-enter for .reveal elements
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          // stagger siblings that enter together
          const siblings = [...en.target.parentElement.children].filter((c) => c.classList.contains('reveal'));
          const i = siblings.indexOf(en.target);
          en.target.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.1 }
  );
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  return { lenis, measure };
}
