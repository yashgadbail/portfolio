import {
  profile, thoughts, achievements, experience, projects, skills, sections,
} from '../content.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON_ARROW =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 17L17 7M9 7h8v8"/></svg>';
const ICON_GH =
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5z"/></svg>';

export function renderAll() {
  const [first, ...rest] = profile.name.split(' ');
  const last = rest.join(' ');

  $$('[data-name]').forEach((el) => (el.textContent = profile.name));
  $('[data-first-name]').textContent = first;
  $('[data-last-name]').textContent = last;
  $('[data-tagline]').textContent = profile.tagline;
  $('[data-availability]').textContent = profile.availability || 'Portfolio';
  $('[data-location]').textContent = profile.location;
  $('[data-pronouns]').textContent = profile.pronouns || '';
  $('[data-intro]').textContent = profile.intro;
  $('[data-email]').textContent = profile.email;
  $('[data-email-link]').href = `mailto:${profile.email}`;
  $('[data-year]').textContent = new Date().getFullYear();

  // section copy
  Object.entries(sections).forEach(([key, { eyebrow, heading }]) => {
    const e = $(`[data-eyebrow="${key}"]`);
    const h = $(`[data-heading="${key}"]`);
    if (e) e.textContent = eyebrow;
    if (h) h.textContent = heading;
  });

  // experience timeline
  $('[data-experience]').innerHTML = experience
    .map(
      (x) => `<li class="reveal">
        <div class="timeline__period">${esc(x.period)}</div>
        <div class="timeline__role">${esc(x.role)}
          <span class="timeline__where">${esc(x.where)}</span></div>
        <div class="timeline__company">${esc(x.company)}</div>
        <div class="timeline__detail">${esc(x.detail)}</div>
      </li>`
    )
    .join('');

  // skills marquee (duplicated for seamless loop)
  const skillHtml = skills.map((s) => `<span>${esc(s)}</span>`).join('');
  $('[data-skills]').innerHTML = skillHtml + skillHtml;

  // thoughts
  $('[data-thoughts]').innerHTML = thoughts
    .map(
      (t, i) => `<article class="thought reveal" data-tilt>
        <div class="thought__idx">0${i + 1}</div>
        <h3 class="thought__title">${esc(t.title)}</h3>
        <p class="thought__body">${esc(t.body)}</p>
      </article>`
    )
    .join('');

  // achievements
  $('[data-achievements]').innerHTML = achievements
    .map(
      (a) => `<article class="ach reveal">
        <div class="ach__top">
          <span class="ach__year">${esc(a.year)}</span>
          <span class="ach__stat">${esc(a.stat)}</span>
        </div>
        <div>
          <h3 class="ach__title">${esc(a.title)}</h3>
          <p class="ach__detail">${esc(a.detail)}</p>
        </div>
      </article>`
    )
    .join('');

  // projects
  $('[data-projects]').innerHTML = projects
    .map(
      (p, i) => `<li class="proj reveal" style="--c:${esc(p.accent)}">
        <span class="proj__idx">0${i + 1}</span>
        <h3 class="proj__name">${esc(p.name)}</h3>
        <div>
          <p class="proj__desc">${esc(p.description)}</p>
          <div class="proj__tech">${p.tech.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
        </div>
        <div class="proj__links">
          ${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener" aria-label="Open ${esc(p.name)}" data-hover>${ICON_ARROW}</a>` : ''}
          ${p.repo ? `<a href="${esc(p.repo)}" target="_blank" rel="noopener" aria-label="${esc(p.name)} on GitHub" data-hover>${ICON_GH}</a>` : ''}
        </div>
      </li>`
    )
    .join('');

  // socials
  $('[data-socials]').innerHTML = profile.socials
    .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener" data-hover>${esc(s.label)}</a></li>`)
    .join('');

  if (profile.resumeUrl) {
    $('[data-socials]').insertAdjacentHTML(
      'beforeend',
      `<li><a href="${esc(profile.resumeUrl)}" target="_blank" rel="noopener" data-hover>Résumé ↓</a></li>`
    );
  }
}

/** Rotating role text in the hero */
export function startRoleRotation() {
  const el = $('[data-role]');
  const roles = profile.roles;
  let i = 0;
  el.textContent = roles[0];
  setInterval(() => {
    el.classList.add('is-swapping');
    setTimeout(() => {
      i = (i + 1) % roles.length;
      el.textContent = roles[i];
      el.classList.remove('is-swapping');
      el.classList.add('is-entering');
      setTimeout(() => el.classList.remove('is-entering'), 500);
    }, 350);
  }, 2600);
}

/** Spotlight that follows the cursor inside glass cards */
export function bindSpotlights() {
  $$('[data-tilt]').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });
}
