import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const FLOORS = [170, 120, 70];
const LADDERS = [80, 280];

@customElement('aiux-stride-runner')
@name('Stride-Runner')
@description('C64 Jumpman Junior-inspired 2D platformer: climb ladders across cyan girders and collect green gems.')
export default class StrideRunnerWidget extends AIUXWidgetElement {
  static properties = {
    _gems: { type: Number, state: true },
    _time: { type: Number, state: true },
    _won: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._onKey = e => {
      if (e.key === 'ArrowLeft') this._move(-14, 0);
      if (e.key === 'ArrowRight') this._move(14, 0);
      if (e.key === 'ArrowUp') this._move(0, -1);
      if (e.key === 'ArrowDown') this._move(0, 1);
    };
    this._reset();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    this._timer = setInterval(() => { if (!this._won) { this._time += 1; this._draw(); } }, 1000);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  firstUpdated() { this._draw(); }

  _reset() {
    this._px = 30;
    this._floor = 0;
    this._time = 0;
    this._won = false;
    this._items = [
      { x: 180, f: 0, got: false },
      { x: 330, f: 0, got: false },
      { x: 150, f: 1, got: false },
      { x: 320, f: 1, got: false },
      { x: 120, f: 2, got: false },
      { x: 240, f: 2, got: false },
    ];
    this._gems = 0;
    this._draw();
  }

  _move(dx, df) {
    if (this._won) return;
    if (dx !== 0) this._px = Math.max(16, Math.min(364, this._px + dx));
    if (df !== 0 && LADDERS.some(lx => Math.abs(this._px - lx) < 22)) {
      this._floor = Math.max(0, Math.min(FLOORS.length - 1, this._floor - df));
    }
    this._items.forEach(it => {
      if (!it.got && it.f === this._floor && Math.abs(it.x - this._px) < 18) {
        it.got = true;
        this._gems += 1;
      }
    });
    if (this._gems === this._items.length) this._won = true;
    this._draw();
  }

  _draw() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 380, 200);
    // Cyan girders
    ctx.fillStyle = '#22d3ee';
    FLOORS.forEach(y => ctx.fillRect(10, y, 360, 8));
    // Blue ladders
    ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 3;
    LADDERS.forEach(x => {
      ctx.beginPath(); ctx.moveTo(x - 6, 70); ctx.lineTo(x - 6, 170); ctx.moveTo(x + 6, 70); ctx.lineTo(x + 6, 170); ctx.stroke();
    });
    // Green gems
    ctx.fillStyle = '#22c55e';
    this._items.forEach(it => { if (!it.got) ctx.fillRect(it.x - 5, FLOORS[it.f] - 14, 10, 10); });
    // Player
    ctx.fillStyle = '#facc15';
    ctx.fillRect(this._px - 6, FLOORS[this._floor] - 20, 12, 20);
  }

  render() {
    return html`
      <div style="max-width:410px;margin:0 auto;padding:14px;background:#020617;color:#22d3ee;border-radius:14px;border:2px solid #1d4ed8;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>💎 Stride-Runner</strong>
          <span>GEMS: ${this._gems}/6 | TIME: ${this._time}s ${this._won ? '🎉' : ''}</span>
          <button @click=${() => this._reset()} style="padding:3px 8px;border:0;border-radius:4px;background:#22d3ee;color:#020617;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        <canvas width="380" height="200" style="width:100%;border:1px solid #1e40af;border-radius:6px;display:block;"></canvas>
        <div style="display:flex;justify-content:center;gap:8px;margin-top:8px;">
          <button @click=${() => this._move(-14, 0)}>◀</button>
          <button @click=${() => this._move(0, -1)}>▲ Climb</button>
          <button @click=${() => this._move(0, 1)}>▼ Down</button>
          <button @click=${() => this._move(14, 0)}>▶</button>
        </div>
        <aiux-credit author="Christopher Burks" url="https://www.linkedin.com/posts/christopher-burks-2393ab1b_i-decided-to-take-on-nathan-firths-game-share-7538811414216597505-8iwG/"></aiux-credit>
      </div>
    `;
  }
}
