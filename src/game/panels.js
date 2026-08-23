import { profile, thoughts, achievements, experience, projects, skills, sections } from '../content.js';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const head = (key, extra = '') => `
  <header class="panel__head">
    <p class="panel__eyebrow">${esc(sections[key].eyebrow)}</p>
    <h2 class="panel__title">${esc(sections[key].heading)}</h2>
    ${extra}
  </header>`;

export const PANELS = {
  about: () => `
    ${head('about')}
    <div class="panel__grid">
      <div>
        <p class="panel__lead">${esc(profile.intro)}</p>
        <p class="panel__meta">${esc(profile.location)} · ${esc(profile.pronouns)} · ${esc(profile.availability)}</p>
        <div class="chips">${skills.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>
      </div>
      <ol class="tl">
        ${experience.map((x) => `
          <li>
            <div class="tl__period">${esc(x.period)}</div>
            <div class="tl__role">${esc(x.role)} <span class="tl__where">${esc(x.where)}</span></div>
            <div class="tl__company">${esc(x.company)}</div>
            <div class="tl__detail">${esc(x.detail)}</div>
          </li>`).join('')}
      </ol>
    </div>`,

  thoughts: () => `
    ${head('thoughts')}
    <div class="cards">
      ${thoughts.map((t, i) => `
        <article class="card">
          <div class="card__idx">0${i + 1}</div>
          <h3 class="card__title">${esc(t.title)}</h3>
          <p class="card__body">${esc(t.body)}</p>
        </article>`).join('')}
    </div>`,

  achievements: () => `
    ${head('achievements')}
    <div class="cards cards--ach">
      ${achievements.map((a) => `
        <article class="card card--ach">
          <div class="card__top"><span class="card__year">${esc(a.year)}</span><span class="card__stat">${esc(a.stat)}</span></div>
          <h3 class="card__title">${esc(a.title)}</h3>
          <p class="card__body">${esc(a.detail)}</p>
        </article>`).join('')}
    </div>`,

  projects: () => `
    ${head('projects')}
    <ul class="plist">
      ${projects.map((p, i) => `
        <li class="pitem" style="--c:${esc(p.accent)}">
          <span class="pitem__idx">0${i + 1}</span>
          <div class="pitem__main">
            <h3 class="pitem__name">${esc(p.name)}</h3>
            <p class="pitem__desc">${esc(p.description)}</p>
            <div class="chips chips--sm">${p.tech.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
          </div>
          <div class="pitem__links">
            ${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
            ${p.repo ? `<a href="${esc(p.repo)}" target="_blank" rel="noopener">GitHub ↗</a>` : ''}
          </div>
        </li>`).join('')}
    </ul>`,

  contact: () => `
    ${head('contact')}
    <div class="contact">
      <p class="panel__lead">${esc(profile.tagline)} Got a problem worth solving, a research idea, or just want to talk AI, AR/VR and automation? My inbox is open.</p>
      <a class="contact__email" href="mailto:${esc(profile.email)}">${esc(profile.email)} ↗</a>
      <ul class="socials">
        ${profile.socials.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}
        ${profile.resumeUrl ? `<li><a href="${esc(profile.resumeUrl)}" target="_blank" rel="noopener">Résumé ↓</a></li>` : ''}
      </ul>
    </div>`,
};
