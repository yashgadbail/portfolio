import{a as e,c as t,d as n,f as r,i,l as a,n as o,p as s,r as c,s as l,t as u,u as d}from"./content-DNiPeSUZ.js";var f=class{constructor(){this.keys=new Set,this.throttle=0,this.steer=0,this.brake=!1,this.boost=!1,this.enabled=!0,this._pressed=new Set,this.isTouch=window.matchMedia(`(hover: none) and (pointer: coarse)`).matches,window.addEventListener(`keydown`,e=>{e.repeat||(this.keys.add(e.code),this._pressed.add(e.code),[`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Space`].includes(e.code)&&e.preventDefault())}),window.addEventListener(`keyup`,e=>this.keys.delete(e.code)),window.addEventListener(`blur`,()=>this.keys.clear()),this.joy={active:!1,id:null,ox:0,oy:0,x:0,y:0},this.isTouch&&this._touch()}pressed(e){return this._pressed.has(e)?(this._pressed.delete(e),!0):!1}clearPressed(){this._pressed.clear()}_touch(){let e=document.querySelector(`.joystick`),t=document.querySelector(`.joystick__knob`),n=document.querySelector(`.joystick__base`),r=r=>{let i=r.changedTouches[0];this.joy.active=!0,this.joy.id=i.identifier,this.joy.ox=i.clientX,this.joy.oy=i.clientY,n.style.left=`${i.clientX}px`,n.style.top=`${i.clientY}px`,t.style.left=`${i.clientX}px`,t.style.top=`${i.clientY}px`,e.classList.add(`is-active`),r.preventDefault()},i=e=>{for(let n of e.changedTouches){if(n.identifier!==this.joy.id)continue;let e=n.clientX-this.joy.ox,r=n.clientY-this.joy.oy,i=Math.hypot(e,r);i>52&&(e*=52/i,r*=52/i),this.joy.x=e/52,this.joy.y=-r/52,t.style.left=`${this.joy.ox+e}px`,t.style.top=`${this.joy.oy+r}px`}e.preventDefault()},a=t=>{for(let n of t.changedTouches)n.identifier===this.joy.id&&(this.joy.active=!1,this.joy.x=0,this.joy.y=0,e.classList.remove(`is-active`))};e.addEventListener(`touchstart`,r,{passive:!1}),e.addEventListener(`touchmove`,i,{passive:!1}),e.addEventListener(`touchend`,a),e.addEventListener(`touchcancel`,a);let o=(e,t,n)=>{let r=document.querySelector(e);r&&(r.addEventListener(`touchstart`,e=>{e.preventDefault(),t(),r.classList.add(`is-down`)},{passive:!1}),r.addEventListener(`touchend`,e=>{e.preventDefault(),n?.(),r.classList.remove(`is-down`)},{passive:!1}),r.addEventListener(`touchcancel`,()=>{n?.(),r.classList.remove(`is-down`)}))};o(`[data-btn="boost"]`,()=>this._tBoost=!0,()=>this._tBoost=!1),o(`[data-btn="brake"]`,()=>this._tBrake=!0,()=>this._tBrake=!1),o(`[data-btn="action"]`,()=>this._pressed.add(`KeyE`)),o(`[data-btn="map"]`,()=>this._pressed.add(`KeyM`)),o(`[data-btn="jump"]`,()=>this._pressed.add(`Space`))}update(){if(!this.enabled){this.throttle=0,this.steer=0,this.brake=!1,this.boost=!1;return}let e=this.keys,t=0,n=0;(e.has(`KeyW`)||e.has(`ArrowUp`))&&(t+=1),(e.has(`KeyS`)||e.has(`ArrowDown`))&&--t,(e.has(`KeyA`)||e.has(`ArrowLeft`))&&--n,(e.has(`KeyD`)||e.has(`ArrowRight`))&&(n+=1),this.joy.active&&(t=this.joy.y,n=this.joy.x),this.throttle=t,this.steer=n,this.brake=e.has(`Space`)||!!this._tBrake,this.boost=e.has(`ShiftLeft`)||e.has(`ShiftRight`)||!!this._tBoost}},p=e=>String(e).replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]),m=(e,t=``)=>`
  <header class="panel__head">
    <p class="panel__eyebrow">${p(d[e].eyebrow)}</p>
    ${d[e].slug?`<p class="panel__slug">${p(d[e].slug)}</p>`:``}
    <h2 class="panel__title">${p(d[e].heading)}</h2>
    ${t}
  </header>`,h={about:()=>`
    ${m(`about`)}
    <div class="panel__grid">
      <div>
        <p class="panel__lead">${p(t.intro)}</p>
        <p class="panel__meta">${p(t.location)} · ${p(t.pronouns)} · ${p(t.availability)}</p>
        <div class="chips">${n.map(e=>`<span class="chip">${p(e)}</span>`).join(``)}</div>
      </div>
      <ol class="tl">
        ${i.map(e=>`
          <li>
            <div class="tl__period">${p(e.period)}</div>
            <div class="tl__role">${p(e.role)} <span class="tl__where">${p(e.where)}</span></div>
            <div class="tl__company">${p(e.company)}</div>
            <div class="tl__detail">${p(e.detail)}</div>
          </li>`).join(``)}
      </ol>
    </div>`,thoughts:()=>`
    ${m(`thoughts`)}
    <div class="cards">
      ${r.map((e,t)=>`
        <article class="card">
          <div class="card__idx">0${t+1}</div>
          <h3 class="card__title">${p(e.title)}</h3>
          <p class="card__body">${p(e.body)}</p>
        </article>`).join(``)}
    </div>`,achievements:()=>`
    ${m(`achievements`)}
    <div class="cards cards--ach">
      ${u.map(e=>`
        <article class="card card--ach">
          <div class="card__top"><span class="card__year">${p(e.year)}</span><span class="card__stat">${p(e.stat)}</span></div>
          <h3 class="card__title">${p(e.title)}</h3>
          <p class="card__body">${p(e.detail)}</p>
        </article>`).join(``)}
    </div>`,projects:()=>`
    ${m(`projects`)}
    <ul class="plist">
      ${a.map((e,t)=>`
        <li class="pitem" style="--c:${p(e.accent)}">
          <span class="pitem__idx">0${t+1}</span>
          <div class="pitem__main">
            <h3 class="pitem__name">${p(e.name)}</h3>
            <p class="pitem__desc">${p(e.description)}</p>
            <div class="chips chips--sm">${e.tech.map(e=>`<span class="chip">${p(e)}</span>`).join(``)}</div>
          </div>
          <div class="pitem__links">
            ${e.url?`<a href="${p(e.url)}" target="_blank" rel="noopener">Open ↗</a>`:``}
            ${e.repo?`<a href="${p(e.repo)}" target="_blank" rel="noopener">GitHub ↗</a>`:``}
          </div>
        </li>`).join(``)}
    </ul>`,skills:()=>`
    ${m(`skills`)}
    <div class="panel__grid">
      <div>
        <p class="panel__lead">What I reach for most — and where I have actually used it.</p>
        <div class="chips">${n.map(e=>`<span class="chip">${p(e)}</span>`).join(``)}</div>
      </div>
      <ol class="tl">
        ${i.map(e=>`
          <li>
            <div class="tl__period">${p(e.period)}</div>
            <div class="tl__role">${p(e.role)} <span class="tl__where">${p(e.where)}</span></div>
            <div class="tl__company">${p(e.company)}</div>
            <div class="tl__detail">${p(e.detail)}</div>
          </li>`).join(``)}
      </ol>
    </div>`,education:()=>`
    ${m(`education`)}
    <div class="panel__grid">
      <ol class="tl">
        ${c.map(e=>`
          <li>
            <div class="tl__period">${p(e.period)}</div>
            <div class="tl__role">${p(e.title)}</div>
            <div class="tl__company">${p(e.where)}</div>
            <div class="tl__detail">${p(e.detail)}</div>
          </li>`).join(``)}
      </ol>
      <div class="cards">
        ${o.map(e=>`
          <article class="card">
            <div class="card__idx">${p(e.year)}</div>
            <h3 class="card__title">${p(e.title)}</h3>
            <p class="card__body">${p(e.by)}</p>
          </article>`).join(``)}
      </div>
    </div>`,notes:()=>`
    ${m(`notes`)}
    <div class="cards">
      ${l.map((e,t)=>`
        <article class="card card--note" style="--tilt:${(t%2?1:-1)*(1+t*.4)}deg">
          <h3 class="card__title">${p(e.title)}</h3>
          <p class="card__body">${p(e.body)}</p>
        </article>`).join(``)}
    </div>`,wishes:()=>`
    ${m(`wishes`)}
    <div class="wish__grid">
      <div>
        <h3 class="wish__h">Came true ✓</h3>
        <ul class="wish__list wish__list--done">
          ${s.done.map(e=>`<li><i>✓</i><span>${p(e.text)}</span><b>${p(e.year)}</b></li>`).join(``)}
        </ul>
      </div>
      <div>
        <h3 class="wish__h">Someday ✦</h3>
        <ul class="wish__list">
          ${s.someday.map(e=>`<li><i>☆</i><span>${p(e)}</span></li>`).join(``)}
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
    </form>`,films:()=>`
    ${m(`films`)}
    <p class="panel__lead">The projector on the far bank plays these on loop. Each one is a small reason this island exists.</p>
    <ol class="films">
      ${e.map((e,t)=>`
        <li class="filmrow">
          <span class="filmrow__idx">${String(t+1).padStart(2,`0`)}</span>
          <div><h3 class="filmrow__title">${p(e.title)} <small>${p(String(e.year))}</small></h3>
          <p class="filmrow__line">${p(e.line)}</p></div>
        </li>`).join(``)}
    </ol>`,contact:()=>`
    ${m(`contact`)}
    <div class="contact">
      <p class="panel__lead">${p(t.tagline)} Got a problem worth solving, a research idea, or just want to talk AI, AR/VR and automation? My inbox is open.</p>
      <a class="contact__email" href="mailto:${p(t.email)}">${p(t.email)} ↗</a>
      <ul class="socials">
        ${t.socials.map(e=>`<li><a href="${p(e.url)}" target="_blank" rel="noopener">${p(e.label)}</a></li>`).join(``)}
        ${t.resumeUrl?`<li><a href="${p(t.resumeUrl)}" target="_blank" rel="noopener">Résumé ↓</a></li>`:``}
      </ul>
    </div>`};export{f as n,h as t};