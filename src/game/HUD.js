import { OFFSET, EXTENT } from './City.js';
import { PANELS } from './panels.js';

const $ = (s) => document.querySelector(s);

export class HUD {
  constructor(city) {
    this.city = city;
    this.mapCanvas = $('.minimap canvas');
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.size = this.mapCanvas.width;
    this.scale = this.size / EXTENT;
    this.bigMap = false;
    this._staticMap();

    this.speedEl = $('[data-speed]');
    this.boostEl = $('[data-boost]');
    this.promptEl = $('.prompt');
    this.promptText = $('.prompt span');
    this.toastEl = $('.toast');
    this.objectives = $('[data-objectives]');
    this.progressEl = $('[data-progress]');
    this.panel = $('.panel');
    this.panelBody = $('.panel__body');
    this.openKey = null;
    this.onClose = null;
    this._toastTimer = null;

    this.objectives.innerHTML = city.districts
      .map((d) => `<li data-obj="${d.key}"><i style="--c:${d.color}"></i>${d.label}</li>`)
      .join('');

    $('.panel__close').addEventListener('click', () => this.closePanel());
    this.panel.addEventListener('click', (e) => { if (e.target === this.panel) this.closePanel(); });
  }

  _staticMap() {
    const c = document.createElement('canvas');
    c.width = c.height = this.size;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(6,6,14,0.85)';
    x.fillRect(0, 0, this.size, this.size);
    x.fillStyle = 'rgba(255,255,255,0.16)';
    for (const b of this.city.colliders) {
      if (b.h < 8) continue;
      x.fillRect((b.minX + OFFSET) * this.scale, (b.minZ + OFFSET) * this.scale, (b.maxX - b.minX) * this.scale, (b.maxZ - b.minZ) * this.scale);
    }
    this.staticMap = c;
  }

  setProgress(visited, total) {
    this.progressEl.textContent = `${visited}/${total}`;
  }

  markVisited(key) {
    this.objectives.querySelector(`[data-obj="${key}"]`)?.classList.add('is-done');
  }

  prompt(text) {
    if (text) { this.promptText.textContent = text; this.promptEl.classList.add('is-on'); }
    else this.promptEl.classList.remove('is-on');
  }

  toast(html, ms = 3200) {
    this.toastEl.innerHTML = html;
    this.toastEl.classList.add('is-on');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove('is-on'), ms);
  }

  openPanel(key) {
    if (!PANELS[key]) return;
    this.panelBody.innerHTML = PANELS[key]();
    this.panel.dataset.key = key;
    this.panel.classList.add('is-open');
    this.panel.setAttribute('aria-hidden', 'false');
    this.openKey = key;
    this.panelBody.scrollTop = 0;
  }

  closePanel() {
    if (!this.openKey) return;
    this.panel.classList.remove('is-open');
    this.panel.setAttribute('aria-hidden', 'true');
    this.openKey = null;
    this.onClose?.();
  }

  toggleBigMap(force) {
    this.bigMap = force ?? !this.bigMap;
    $('.minimap').classList.toggle('is-big', this.bigMap);
  }

  update(vehicle, t) {
    // speed + boost
    this.speedEl.textContent = String(vehicle.kmh).padStart(3, '0');
    this.boostEl.style.setProperty('--v', vehicle.boostMeter.toFixed(3));
    this.boostEl.classList.toggle('is-boosting', vehicle.boosting);

    // minimap
    const x = this.mapCtx, S = this.size, sc = this.scale;
    x.clearRect(0, 0, S, S);
    x.drawImage(this.staticMap, 0, 0);
    // districts
    for (const d of this.city.districts) {
      const px = (d.x + OFFSET) * sc, pz = (d.z + OFFSET) * sc;
      const r = 4 + Math.sin(t * 3 + d.x) * 1.2;
      x.beginPath(); x.arc(px, pz, r, 0, Math.PI * 2);
      x.fillStyle = d.visited ? 'rgba(255,255,255,0.35)' : d.color;
      x.shadowColor = d.color; x.shadowBlur = d.visited ? 0 : 8;
      x.fill(); x.shadowBlur = 0;
      if (this.bigMap) {
        x.fillStyle = '#fff'; x.font = '600 10px "JetBrains Mono", monospace'; x.textAlign = 'center';
        x.fillText(d.label.toUpperCase(), Math.min(Math.max(px, 38), S - 40), pz - 9);
      }
    }
    // car
    const cx = (vehicle.pos.x + OFFSET) * sc, cz = (vehicle.pos.z + OFFSET) * sc;
    x.save();
    x.translate(cx, cz);
    x.rotate(-vehicle.heading);
    x.fillStyle = '#00f0ff'; x.shadowColor = '#00f0ff'; x.shadowBlur = 10;
    x.beginPath(); x.moveTo(0, -6); x.lineTo(4, 5); x.lineTo(0, 3); x.lineTo(-4, 5); x.closePath(); x.fill();
    x.restore();
  }
}
