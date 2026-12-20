import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const FRUITS = ['🍉', '🍊', '🍎', '🥝', '🍍'];
const SPEEDS = { Slow: 0.85, Medium: 1.15, Fast: 1.5 };

@customElement('aiux-fruit-ninja')
@name('Fruit Ninja')
@description('Swipe-to-slice fruits on a dark navy canvas with combos, golden fruit, bombs, and speed tiers.')
export default class FruitNinjaWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _hearts: { type: Number, state: true },
    _tier: { type: String, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._hearts = 3;
    this._tier = 'Medium';
    this._over = false;
    this._items = [];
    this._trail = [];
    this._slicing = false;
    this._tick = 0;
    this._raf = null;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
  }

  firstUpdated() { this._reset(); }

  _reset() {
    cancelAnimationFrame(this._raf);
    this._score = 0;
    this._hearts = 3;
    this._over = false;
    this._items = [];
    this._trail = [];
    this._tick = 0;
    this._loop();
  }

  _pos(e) {
    const c = this.shadowRoot.querySelector('canvas');
    const r = c.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    return { x: ((p.clientX - r.left) / r.width) * 400, y: ((p.clientY - r.top) / r.height) * 280 };
  }

  _swipe(e) {
    if (!this._slicing || this._over) return;
    const pt = this._pos(e);
    this._trail.push({ ...pt, life: 10 });
    let sliced = 0;
    for (let i = this._items.length - 1; i >= 0; i--) {
      const it = this._items[i];
      if (Math.hypot(it.x - pt.x, it.y - pt.y) < 26) {
        this._items.splice(i, 1);
        if (it.kind === 'bomb') {
          this._hearts = 0;
          this._over = true;
          return;
        }
        sliced++;
        this._score += it.kind === 'gold' ? 25 : 10;
      }
    }
    if (sliced >= 2) this._score += sliced * 5;
  }

  _loop() {
    const c = this.shadowRoot?.querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const mult = SPEEDS[this._tier];
    if (!this._over) {
      this._tick++;
      if (this._tick % Math.round(48 / mult) === 0) {
        const r = Math.random();
        const kind = r < 0.14 ? 'bomb' : r < 0.24 ? 'gold' : 'fruit';
        this._items.push({
          x: 50 + Math.random() * 300,
          y: 290,
          vx: (Math.random() - 0.5) * 2.8,
          vy: -(7.2 + Math.random() * 2.2) * Math.sqrt(mult),
          kind,
          icon: kind === 'bomb' ? '💣' : kind === 'gold' ? '🌟' : FRUITS[Math.floor(Math.random() * FRUITS.length)],
        });
      }
      for (let i = this._items.length - 1; i >= 0; i--) {
        const it = this._items[i];
        it.x += it.vx;
        it.y += it.vy;
        it.vy += 0.22 * mult;
        if (it.y > 310) {
          if (it.kind !== 'bomb') {
            this._hearts = Math.max(0, this._hearts - 1);
            if (this._hearts === 0) this._over = true;
          }
          this._items.splice(i, 1);
        }
      }
    }

    ctx.fillStyle = '#0b132b';
    ctx.fillRect(0, 0, 400, 280);
    ctx.font = '26px serif';
    ctx.textAlign = 'center';
    for (const it of this._items) ctx.fillText(it.icon, it.x, it.y);

    for (let i = this._trail.length - 1; i >= 0; i--) {
      const t = this._trail[i];
      t.life--;
      ctx.fillStyle = `rgba(56,189,248,${t.life / 10})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4, 0, Math.PI * 2);
      ctx.fill();
      if (t.life <= 0) this._trail.splice(i, 1);
    }

    if (this._over) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(0, 0, 400, 280);
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 20px system-ui';
      ctx.fillText(`Game Over — Score ${this._score}`, 200, 145);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#0b132b;color:#fff;border-radius:14px;border:1px solid #1e293b;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;">
          <span>Score: <b>${this._score}</b></span>
          <span>${'❤️'.repeat(this._hearts)}${'🖤'.repeat(3 - this._hearts)}</span>
          <div style="display:flex;gap:4px;">
            ${Object.keys(SPEEDS).map((t) => html`<button @click=${() => { this._tier = t; }} style="padding:3px 7px;border-radius:5px;border:0;background:${this._tier === t ? '#38bdf8' : '#1e293b'};color:${this._tier === t ? '#0f172a' : '#cbd5e1'};font-size:11px;cursor:pointer;">${t}</button>`)}
            <button @click=${() => this._reset()} style="padding:3px 8px;border-radius:5px;border:0;background:#22c55e;color:#052e16;font-weight:700;font-size:11px;cursor:pointer;">Reset</button>
          </div>
        </div>
        <canvas width="400" height="280"
          @mousedown=${(e) => { this._slicing = true; this._swipe(e); }}
          @mousemove=${(e) => this._swipe(e)}
          @mouseup=${() => { this._slicing = false; }}
          @mouseleave=${() => { this._slicing = false; }}
          @touchstart=${(e) => { e.preventDefault(); this._slicing = true; this._swipe(e); }}
          @touchmove=${(e) => { e.preventDefault(); this._swipe(e); }}
          @touchend=${() => { this._slicing = false; }}
          style="width:100%;display:block;border-radius:10px;border:1px solid #1e293b;cursor:crosshair;"></canvas>
        <aiux-credit author="Prathviraj B" url="https://www.linkedin.com/posts/prathvirajbalakka_servicenow-aiux-servicenowcommunity-ugcPost-7504251657329795072-4IbG/"></aiux-credit>
      </div>
    `;
  }
}
