/** Custom cursor: a dot that snaps + a ring that lags. */
export function initCursor() {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.querySelector('.cursor');
  if (!fine || !root) return;

  const dot = root.querySelector('.cursor__dot');
  const ring = root.querySelector('.cursor__ring');
  let mx = window.innerWidth / 2, my = window.innerHeight / 2;
  let rx = mx, ry = my;
  let visible = false;

  window.addEventListener('pointermove', (e) => {
    mx = e.clientX; my = e.clientY;
    if (!visible) { visible = true; root.classList.remove('is-hidden'); }
  }, { passive: true });
  document.addEventListener('mouseleave', () => root.classList.add('is-hidden'));
  document.addEventListener('mouseenter', () => root.classList.remove('is-hidden'));

  // hover state for interactive things — delegated so dynamically rendered nodes work
  document.addEventListener('pointerover', (e) => {
    if (e.target.closest('[data-hover], a, button')) root.classList.add('is-hover');
  });
  document.addEventListener('pointerout', (e) => {
    if (e.target.closest('[data-hover], a, button')) root.classList.remove('is-hover');
  });

  const tick = () => {
    rx += (mx - rx) * 0.18;
    ry += (my - ry) * 0.18;
    dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
    ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    requestAnimationFrame(tick);
  };
  tick();
}
