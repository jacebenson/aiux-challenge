import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-sla-breach')
@name('SLA Breach')
@description('Sonic-style 2D side-scrolling platformer on dark teal terrain collecting licenses and dodging Shadow IT.')
export default class SlaBreachWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._onKey = e => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); this._jump(); } };
    this._init();
  }

  _init() {
    this._score = 0;
    this._over = false;
    this._py = 140; this._vy = 0; this._jumps = 0;
    this._items = [];
    this._frame = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
  }

  firstUpdated() {
    this._raf = requestAnimationFrame(() => this._loop());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    cancelAnimationFrame(this._raf);
  }

  _jump() {
    if (this._over) { this._init(); return; }
    if (this._jumps < 2) { this._vy = -8.5; this._jumps += 1; }
  }

  _loop() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c && !this._over) {
      this._frame += 1;
      const ctx = c.getContext('2d');
      this._vy += 0.48;
      this._py += this._vy;
      if (this._py >= 140) { this._py = 140; this._vy = 0; this._jumps = 0; }
      if (this._frame % 48 === 0) {
        const isShadow = Math.random() < 0.45;
        this._items.push({ x: 390, y: isShadow ? 142 : 95 + Math.random() * 45, kind: isShadow ? 'shadow' : 'lic' });
      }
      const speed = 3.8 + Math.min(3, this._score / 250);
      this._items.forEach(it => { it.x -= speed; });
      this._items = this._items.filter(it => {
        if (Math.abs(it.x - 58) < 18 && Math.abs(it.y - this._py) < 20) {
          if (it.kind === 'shadow') { this._over = true; return false; }
          this._score += 25; return false;
        }
        return it.x > -20;
      });
      ctx.fillStyle = '#042f2e'; ctx.fillRect(0, 0, 380, 190);
      ctx.fillStyle = '#0f766e'; ctx.fillRect(0, 156, 380, 34);
      ctx.fillStyle = '#14b8a6'; ctx.fillRect(0, 156, 380, 4);
      // Runner
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(58, this._py, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.fillRect(62, this._py - 5, 5, 4);
      // Items
      for (const it of this._items) {
        if (it.kind === 'lic') {
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(it.x, it.y, 9, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = 1;
        } else {
          ctx.fillStyle = '#ef4444'; ctx.fillRect(it.x - 10, it.y - 10, 20, 22);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 9px monospace'; ctx.fillText('IT', it.x - 5, it.y + 4);
        }
      }
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#042020;color:#ccfbf1;border-radius:14px;border:1px solid #115e59;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong>💨 SLA Breach — Licenses: ${this._score}</strong>
          <button @click=${() => this._init()} style="padding:5px 10px;border-radius:6px;border:0;background:#14b8a6;color:#042f2e;font-weight:700;cursor:pointer;">Restart</button>
        </div>
        <canvas width="380" height="190" @click=${() => this._jump()} style="width:100%;border-radius:10px;border:1px solid #115e59;cursor:pointer;display:block;"></canvas>
        <div style="font-size:12px;color:#5eead4;margin-top:8px;">${this._over ? '💥 Hit Shadow IT! Click canvas or Restart.' : 'Click or press Space/Up to Jump (double-jump enabled).'}</div>
        <aiux-credit author="Antonio Rodriguez Esquire" url="https://www.linkedin.com/posts/ar-esq_i-had-some-free-time-and-decided-to-take-ugcPost-7525906671584391169-Clwp/"></aiux-credit>
      </div>
    `;
  }
}
