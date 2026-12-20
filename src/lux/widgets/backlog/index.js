import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-backlog')
@name('Backlog')
@description('LIMBO-inspired monochrome silhouette platformer outrunning a giant SLA clock.')
export default class BacklogWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _alive: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._best = 0;
    this._reset();
  }

  _reset() {
    this._score = 0;
    this._alive = true;
    this._py = 136;
    this._vy = 0;
    this._clockAngle = 0;
    this._crates = [{ x: 260, w: 18, h: 22 }, { x: 420, w: 22, h: 28 }];
  }

  connectedCallback() {
    super.connectedCallback();
    this._onKey = (e) => {
      if (e.code === 'Space' || e.key === 'ArrowUp') { e.preventDefault(); this._jump(); }
    };
    window.addEventListener('keydown', this._onKey);
    this._timer = setInterval(() => this._tick(), 33);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  _jump() {
    if (!this._alive) { this._reset(); return; }
    if (this._py >= 135) this._vy = -10.5;
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (this._alive) {
      this._score += 1;
      if (this._score > this._best) this._best = this._score;
      this._clockAngle += 0.08;
      this._vy += 0.65;
      this._py = Math.min(136, this._py + this._vy);
      for (const c of this._crates) {
        c.x -= 3.8;
        if (c.x < -30) { c.x = 340 + Math.random() * 140; c.h = 18 + Math.random() * 16; }
        if (c.x < 126 && c.x + c.w > 110 && this._py + 24 > 160 - c.h) this._alive = false;
      }
    }
    const g = ctx.createLinearGradient(0, 0, 0, 180);
    g.addColorStop(0, '#52525b'); g.addColorStop(1, '#18181b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 180);
    // Giant looming SLA clock silhouette on the left
    ctx.fillStyle = '#09090b';
    ctx.beginPath(); ctx.arc(24, 108, 56, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a1a1aa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(24, 108, 48, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, 108); ctx.lineTo(24 + Math.cos(this._clockAngle) * 32, 108 + Math.sin(this._clockAngle) * 32); ctx.stroke();
    // Ground & backlog crates
    ctx.fillStyle = '#09090b'; ctx.fillRect(0, 160, 320, 20);
    for (const c of this._crates) ctx.fillRect(c.x, 160 - c.h, c.w, c.h);
    // LIMBO runner silhouette with glowing white eyes
    ctx.fillStyle = '#000';
    ctx.fillRect(112, this._py + 6, 12, 18);
    ctx.beginPath(); ctx.arc(118, this._py + 2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(119, this._py, 2, 2); ctx.fillRect(122, this._py, 2, 2);
    if (!this._alive) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = '#e4e4e7'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('SLA BREACHED — CLICK JUMP TO RETRY', 160, 92);
    }
  }

  render() {
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:#09090b;color:#e4e4e7;border-radius:14px;border:1px solid #27272a;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>⏱️ Backlog</strong>
          <span>DIST: ${this._score}m | BEST: ${this._best}m</span>
        </div>
        <canvas @click=${() => this._jump()} width="320" height="180" style="width:100%;border-radius:8px;border:1px solid #3f3f46;display:block;cursor:pointer;"></canvas>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
          <span style="font-size:11px;color:#a1a1aa;">Space / Click canvas to jump over backlog crates</span>
          <button @click=${() => this._jump()} style="padding:6px 14px;border:0;border-radius:6px;background:#e4e4e7;color:#09090b;font-weight:700;cursor:pointer;">${this._alive ? 'JUMP' : 'RETRY'}</button>
        </div>
        <aiux-credit author="Douglas Borges" url="https://www.linkedin.com/posts/douglasmborges_servicenow-luxframework-aiux-ugcPost-7523921923773263873-3DfY/"></aiux-credit>
      </div>
    `;
  }
}
