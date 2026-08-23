/** Keyboard + touch joystick input. Exposes normalised axes + edge-triggered actions. */
export class Input {
  constructor() {
    this.keys = new Set();
    this.throttle = 0;   // -1..1
    this.steer = 0;      // -1..1
    this.brake = false;  // handbrake / drift
    this.boost = false;
    this.enabled = true;
    this._pressed = new Set(); // edge-triggered
    this.isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this._pressed.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    this.joy = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
    if (this.isTouch) this._touch();
  }

  /** true once per key press */
  pressed(code) {
    if (this._pressed.has(code)) { this._pressed.delete(code); return true; }
    return false;
  }
  clearPressed() { this._pressed.clear(); }

  _touch() {
    const zone = document.querySelector('.joystick');
    const knob = document.querySelector('.joystick__knob');
    const base = document.querySelector('.joystick__base');
    const R = 52;
    const start = (e) => {
      const t = e.changedTouches[0];
      this.joy.active = true; this.joy.id = t.identifier;
      this.joy.ox = t.clientX; this.joy.oy = t.clientY;
      base.style.left = `${t.clientX}px`; base.style.top = `${t.clientY}px`;
      knob.style.left = `${t.clientX}px`; knob.style.top = `${t.clientY}px`;
      zone.classList.add('is-active');
      e.preventDefault();
    };
    const move = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== this.joy.id) continue;
        let dx = t.clientX - this.joy.ox, dy = t.clientY - this.joy.oy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        this.joy.x = dx / R; this.joy.y = -dy / R;
        knob.style.left = `${this.joy.ox + dx}px`; knob.style.top = `${this.joy.oy + dy}px`;
      }
      e.preventDefault();
    };
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== this.joy.id) continue;
        this.joy.active = false; this.joy.x = 0; this.joy.y = 0;
        zone.classList.remove('is-active');
      }
    };
    zone.addEventListener('touchstart', start, { passive: false });
    zone.addEventListener('touchmove', move, { passive: false });
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', end);

    // buttons
    const bind = (sel, on, off) => {
      const el = document.querySelector(sel);
      if (!el) return;
      el.addEventListener('touchstart', (e) => { e.preventDefault(); on(); el.classList.add('is-down'); }, { passive: false });
      el.addEventListener('touchend', (e) => { e.preventDefault(); off?.(); el.classList.remove('is-down'); }, { passive: false });
      el.addEventListener('touchcancel', () => { off?.(); el.classList.remove('is-down'); });
    };
    bind('[data-btn="boost"]', () => (this._tBoost = true), () => (this._tBoost = false));
    bind('[data-btn="brake"]', () => (this._tBrake = true), () => (this._tBrake = false));
    bind('[data-btn="action"]', () => this._pressed.add('KeyE'));
    bind('[data-btn="map"]', () => this._pressed.add('KeyM'));
    bind('[data-btn="jump"]', () => this._pressed.add('Space'));
  }

  update() {
    if (!this.enabled) { this.throttle = 0; this.steer = 0; this.brake = false; this.boost = false; return; }
    const k = this.keys;
    let th = 0, st = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) th += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) th -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) st -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) st += 1;
    if (this.joy.active) { th = this.joy.y; st = this.joy.x; }
    this.throttle = th;
    this.steer = st;
    this.brake = k.has('Space') || !!this._tBrake;
    this.boost = k.has('ShiftLeft') || k.has('ShiftRight') || !!this._tBoost;
  }
}
