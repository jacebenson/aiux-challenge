import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-commet-run')
@name('Commet Run')
@description('Dark-mode space-themed Mission Control employee portal with incident monitoring and embedded arcade game.')
export default class CommetRunWidget extends AIUXWidgetElement {
  static properties = {
    _incidents: { type: Array, state: true },
    _score: { type: Number, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._incidents = [
      { id: 'INC0412', label: 'VPN Relay Latency', ack: false },
      { id: 'INC0419', label: 'Orbital SSO Sync', ack: false },
    ];
    this._reset();
  }

  _reset() {
    this._score = 0; this._over = false;
    this._sy = 85; this._comets = []; this._frame = 0;
  }

  _ack(id) {
    this._incidents = this._incidents.map(i => (i.id === id ? { ...i, ack: true } : i));
  }

  firstUpdated() {
    this._raf = requestAnimationFrame(() => this._loop());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
  }

  _loop() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c && !this._over) {
      this._frame += 1;
      if (this._frame % 32 === 0) {
        this._comets.push({ x: 360, y: 18 + Math.random() * 134, star: Math.random() < 0.35 });
      }
      this._comets.forEach(o => { o.x -= 3.6; });
      this._comets = this._comets.filter(o => {
        if (Math.abs(o.x - 46) < 16 && Math.abs(o.y - this._sy) < 16) {
          if (o.star) { this._score += 20; return false; }
          this._over = true; return false;
        }
        return o.x > -20;
      });
      if (this._frame % 20 === 0) this._score += 1;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#070b1a'; ctx.fillRect(0, 0, 350, 170);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(58, this._sy); ctx.lineTo(36, this._sy - 10); ctx.lineTo(36, this._sy + 10); ctx.fill();
      for (const o of this._comets) {
        ctx.fillStyle = o.star ? '#facc15' : '#f97316';
        ctx.beginPath(); ctx.arc(o.x, o.y, o.star ? 6 : 10, 0, Math.PI * 2); ctx.fill();
      }
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#0b1024;color:#e2e8f0;border-radius:14px;border:1px solid #1e293b;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong>🛰️ Mission Control — Commet Run</strong>
          <span style="font-size:12px;color:#38bdf8;">Score: ${this._score}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          ${this._incidents.map(inc => html`
            <button @click=${() => this._ack(inc.id)} style="font-size:11px;padding:4px 8px;border-radius:6px;border:1px solid ${inc.ack ? '#15803d' : '#b91c1c'};background:${inc.ack ? '#052e16' : '#450a0a'};color:#fff;cursor:pointer;">
              ${inc.ack ? '✅' : '🚨'} ${inc.id}: ${inc.label}
            </button>
          `)}
        </div>
        <canvas width="350" height="170" @mousemove=${e => {
          const r = e.target.getBoundingClientRect();
          this._sy = Math.max(15, Math.min(155, (e.clientY - r.top) * (170 / r.height)));
        }} style="width:100%;border-radius:10px;border:1px solid #1e293b;display:block;cursor:ns-resize;"></canvas>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:12px;color:#94a3b8;">
          <span>${this._over ? '☄️ Hull hit by comet!' : 'Move cursor vertically over radar to dodge comets.'}</span>
          <button @click=${() => this._reset()} style="padding:4px 10px;border-radius:6px;border:0;background:#38bdf8;color:#0b1024;font-weight:700;cursor:pointer;">Launch</button>
        </div>
        <aiux-credit author="Ceanna Adams" url="https://www.linkedin.com/posts/ceannaadams_servicenow-lux-aiux-ugcPost-7526668835312111616-_rLe/"></aiux-credit>
      </div>
    `;
  }
}
