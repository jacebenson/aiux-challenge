import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const LABELS = ['INC', 'CHG', 'PRB', 'REQ'];

@customElement('aiux-ticket-catcher')
@name('Ticket Catcher')
@description('Retro 404-inspired arcade: catch falling ServiceNow tickets across escalating waves.')
export default class TicketCatcherWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _hearts: { type: Number, state: true },
    _wave: { type: Number, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._hearts = 3;
    this._wave = 1;
    this._over = false;
    this._px = 180;
    this._tickets = [];
    this._tick = 0;
    this._keys = {};
    this._raf = null;
    this._onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        this._keys[e.key] = e.type === 'keydown';
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    window.addEventListener('keyup', this._onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('keyup', this._onKey);
  }

  firstUpdated() { this._reset(); }

  _reset() {
    cancelAnimationFrame(this._raf);
    this._score = 0;
    this._hearts = 3;
    this._wave = 1;
    this._over = false;
    this._px = 180;
    this._tickets = [];
    this._tick = 0;
    this._loop();
  }

  _movePointer(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    this._px = Math.max(30, Math.min(370, ((e.clientX - rect.left) / rect.width) * 400));
  }

  _loop() {
    const c = this.shadowRoot?.querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!this._over) {
      if (this._keys.ArrowLeft) this._px = Math.max(30, this._px - 6);
      if (this._keys.ArrowRight) this._px = Math.min(370, this._px + 6);
      this._tick++;
      const spawnRate = Math.max(20, 56 - this._wave * 5);
      if (this._tick % spawnRate === 0) {
        this._tickets.push({
          x: 24 + Math.random() * 352,
          y: -16,
          vy: 1.8 + this._wave * 0.35 + Math.random() * 0.8,
          label: LABELS[Math.floor(Math.random() * LABELS.length)],
        });
      }
      for (let i = this._tickets.length - 1; i >= 0; i--) {
        const t = this._tickets[i];
        t.y += t.vy;
        if (t.y >= 262 && t.y <= 284 && Math.abs(t.x - this._px) < 38) {
          this._tickets.splice(i, 1);
          this._score += 10;
          this._wave = 1 + Math.floor(this._score / 100);
        } else if (t.y > 305) {
          this._tickets.splice(i, 1);
          this._hearts = Math.max(0, this._hearts - 1);
          if (this._hearts === 0) this._over = true;
        }
      }
    }

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 400, 300);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 52px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('404', 200, 168);

    for (const t of this._tickets) {
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(t.x - 18, t.y - 10, 36, 20);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(t.label, t.x, t.y + 4);
    }

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(this._px - 32, 272, 64, 12);
    if (this._over) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(0, 0, 400, 300);
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('QUEUE OVERFLOW', 200, 145);
      ctx.fillStyle = '#fff';
      ctx.font = '13px monospace';
      ctx.fillText('Press Restart to play again', 200, 172);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#09090b;color:#f8fafc;border-radius:14px;border:1px solid #27272a;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:13px;">
          <span>SCORE: <b>${this._score}</b></span>
          <span>WAVE: <b>${this._wave}</b></span>
          <span>${'❤️'.repeat(this._hearts)}${'🖤'.repeat(3 - this._hearts)}</span>
          <button @click=${() => this._reset()} style="padding:4px 10px;border-radius:6px;border:0;background:#22c55e;color:#000;font-weight:700;cursor:pointer;">Restart</button>
        </div>
        <canvas width="400" height="300" @mousemove=${(e) => this._movePointer(e)} @touchmove=${(e) => { e.preventDefault(); this._movePointer(e.touches[0]); }} style="width:100%;display:block;border-radius:8px;border:1px solid #27272a;cursor:ew-resize;"></canvas>
        <div style="font-size:11px;color:#94a3b8;margin-top:8px;">Move mouse, touch, or use ← / → arrows to catch falling tickets.</div>
        <aiux-credit author="Aleksandra Kovalchuk" url="https://www.linkedin.com/posts/aleksandra-kovalchuk_when-i-first-started-working-with-servicenow-share-7502825408984170496-c8Fn/"></aiux-credit>
      </div>
    `;
  }
}
