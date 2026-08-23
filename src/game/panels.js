import { profile, thoughts, achievements, experience, projects, skills, sections, education, certifications, notes, wishes, films } from '../content.js';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const head = (key, extra = '') => `
  <header class="panel__head">
    <p class="panel__eyebrow">${esc(sections[key].eyebrow)}</p>
    ${sections[key].slug ? `<p class="panel__slug">${esc(sections[key].slug)}</p>` : ''}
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

  skills: () => `
    ${head('skills')}
    <div class="panel__grid">
      <div>
        <p class="panel__lead">What I reach for most — and where I have actually used it.</p>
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

  education: () => `
    ${head('education')}
    <div class="panel__grid">
      <ol class="tl">
        ${education.map((x) => `
          <li>
            <div class="tl__period">${esc(x.period)}</div>
            <div class="tl__role">${esc(x.title)}</div>
            <div class="tl__company">${esc(x.where)}</div>
            <div class="tl__detail">${esc(x.detail)}</div>
          </li>`).join('')}
      </ol>
      <div class="cards">
        ${certifications.map((c) => `
          <article class="card">
            <div class="card__idx">${esc(c.year)}</div>
            <h3 class="card__title">${esc(c.title)}</h3>
            <p class="card__body">${esc(c.by)}</p>
          </article>`).join('')}
      </div>
    </div>`,

  notes: () => `
    ${head('notes')}
    <div class="cards">
      ${notes.map((n, i) => `
        <article class="card card--note" style="--tilt:${(i % 2 ? 1 : -1) * (1 + i * 0.4)}deg">
          <h3 class="card__title">${esc(n.title)}</h3>
          <p class="card__body">${esc(n.body)}</p>
        </article>`).join('')}
    </div>`,

  wishes: () => `
    ${head('wishes')}
    <div class="wish__grid">
      <div>
        <h3 class="wish__h">Came true ✓</h3>
        <ul class="wish__list wish__list--done">
          ${wishes.done.map((w) => `<li><i>✓</i><span>${esc(w.text)}</span><b>${esc(w.year)}</b></li>`).join('')}
        </ul>
      </div>
      <div>
        <h3 class="wish__h">Someday ✦</h3>
        <ul class="wish__list">
          ${wishes.someday.map((w) => `<li><i>☆</i><span>${esc(w)}</span></li>`).join('')}
        </ul>
      </div>
    </div>
    <form class="wish__form" data-wish-form>
      <h3 class="wish__h">🌠 Toss your own wish into the well</h3>
      <p class="wish__hint">Dreaming of building something — with AI or otherwise? Tell me. Every wish lands in my inbox, and I read all of them.</p>
      <textarea name="message" required maxlength="1200" rows="3" placeholder="I wish to build…"></textarea>
      <div class="wish__row">
        <input name="name" type="text" maxlength="80" placeholder="Your name (optional)" />
        <input name="reply" type="text" maxlength="120" placeholder="Email / link, if you want a reply (optional)" />
      </div>
      <button class="btn btn--go wish__send" type="submit">Toss the coin</button>
      <p class="wish__status" data-wish-status></p>
    </form>`,

  films: () => `
    ${head('films')}
    <p class="panel__lead">The projector on the far bank plays these on loop. Each one is a small reason this island exists.</p>
    <ol class="films">
      ${films.map((f, i) => `
        <li class="filmrow">
          <span class="filmrow__idx">${String(i + 1).padStart(2, '0')}</span>
          <div><h3 class="filmrow__title">${esc(f.title)} <small>${esc(String(f.year))}</small></h3>
          <p class="filmrow__line">${esc(f.line)}</p></div>
        </li>`).join('')}
    </ol>`,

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
