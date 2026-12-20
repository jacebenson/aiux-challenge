import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-canyon-run')
@name('Canyon Run 2.0')
@description('Sonic+Contra 2.5D canyon runner with jump, Solar Laser, Leviathan boss, and autopilot toggle.')
export default class CanyonRunWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _bossHp: { type: Number, state: true },
    _autopilot: { type: Boolean, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._autopilot = false;
    this._onKey = e => {
      if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); this._jump(); }
      if (e.key === 'f' || e.key === 'Enter') this._laser();
    };
    this._init();
  }

  _init() {
    this._score = 0;
    this._bossHp = 100;
    this._over = false;
    this._py = 140; this._vy = 0;
    this._obs = []; this._lasers = []; this._t = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    this._raf = requestAnimationFrame(() => this._loop());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    cancelAnimationFrame(this._raf);
  }

  _jump() { if (this._py >= 138 && !this._over) this._vy = -9.5; }
  _laser() { if (!this._over) this._lasers.push({ x: 75, y: this._py - 12 }); }

  _loop() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (cv && !this._over) {
      const ctx = cv.getContext('2d');
      this._t += 1;
      if (this._t % 55 === 0) this._obs.push({ x: 420, w: 18, h: 24 });
      if (this._autopilot) {
        if (this._obs.some(o => o.x > 40 && o.x < 115)) this._jump();
        if (this._t % 18 === 0) this._laser();
      }
      this._vy += 0.55;
      this._py = Math.min(140, this._py + this._vy);
      if (this._py === 140) this._vy = 0;
      this._obs = this._obs.map(o => ({ ...o, x: o.x - 4.2 })).filter(o => o.x > -30);
      this._lasers = this._lasers.map(l => ({ ...l, x: l.x + 9 })).filter(l => l.x < 430);
      // Laser hits Leviathan boss
      for (const l of this._lasers) {
        if (l.x > 345 && this._bossHp > 0) {
          l.x = 999;
          this._bossHp = Math.max(0, this._bossHp - 5);
          this._score += 50;
        }
      }
      if (this._obs.some(o => o.x < 70 && o.x + o.w > 48 && this._py > 120)) this._over = true;
      if (this._t % 10 === 0) this._score += 5;

      // Draw parallax canyon
      ctx.fillStyle = '#1c1026'; ctx.fillRect(0, 0, 420, 180);
      ctx.fillStyle = '#4c1d95';
      for (let i = 0; i < 6; i++) {
        const bx = ((i * 90 - (this._t % 90)) + 540) % 540 - 90;
        ctx.fillRect(bx, 70 + (i % 2) * 20, 70, 90);
      }
      ctx.fillStyle = '#9a3412'; ctx.fillRect(0, 148, 420, 32);
      // Player
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(50, this._py - 22, 20, 22);
      // Obstacles
      ctx.fillStyle = '#ef4444';
      this._obs.forEach(o => ctx.fillRect(o.x, 148 - o.h, o.w, o.h));
      // Solar lasers
      ctx.fillStyle = '#facc15';
      this._lasers.forEach(l => ctx.fillRect(l.x, l.y, 16, 4));
      // Leviathan boss
      if (this._bossHp > 0) {
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(350, 50 + Math.sin(this._t * 0.08) * 18, 48, 56);
      }
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:450px;margin:0 auto;padding:14px;background:#140c1c;color:#f3e8ff;border-radius:14px;border:1px solid #6b21a8;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>🏜️ Canyon Run 2.0</strong>
          <span>Score: ${this._score} | Boss: ${this._bossHp}%</span>
          <button @click=${() => this._init()} style="padding:3px 8px;border:0;border-radius:4px;background:#f97316;color:#fff;cursor:pointer;">Reset</button>
        </div>
        <canvas width="420" height="180" style="width:100%;border-radius:8px;border:1px solid #581c87;display:block;"></canvas>
        <div style="display:flex;justify-content:center;gap:8px;margin-top:8px;">
          <button @click=${() => this._jump()} style="padding:5px 12px;">Jump</button>
          <button @click=${() => this._laser()} style="padding:5px 12px;background:#facc15;color:#140c1c;border:0;border-radius:4px;font-weight:700;">Solar Laser</button>
          <button @click=${() => (this._autopilot = !this._autopilot)} style="padding:5px 10px;background:${this._autopilot ? '#22c55e' : '#334155'};color:#fff;border:0;border-radius:4px;">Autopilot: ${this._autopilot ? 'ON' : 'OFF'}</button>
        </div>
        <aiux-credit author="Riduan Zaini" url="https://www.linkedin.com/posts/riduanzaini_servicenow-lux-aiux-ugcPost-7537827041308520448-gT5O/"></aiux-credit>
      </div>
    `;
  }
}
