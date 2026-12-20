import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const KEYS = ['d', 'f', 'j', 'k'];
const COLORS = ['#22c55e', '#ef4444', '#eab308', '#38bdf8'];

@customElement('aiux-timeline-hero')
@name('Timeline Visualization Hero')
@description('Guitar Hero 4-lane (D/F/J/K) neon highway driven by ServiceNow Stories and Epics.')
export default class TimelineHeroWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _combo: { type: Number, state: true },
    _msg: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._combo = 0;
    this._msg = 'Press D, F, J, K (or tap pads) when STRY/EPIC hits the bar!';
    this._notes = [];
    this._frame = 0;
    this._onKey = e => {
      const idx = KEYS.indexOf(e.key.toLowerCase());
      if (idx !== -1) this._hit(idx);
    };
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

  _hit(lane) {
    const idx = this._notes.findIndex(n => n.lane === lane && Math.abs(n.y - 185) < 26);
    if (idx !== -1) {
      const n = this._notes[idx];
      this._notes.splice(idx, 1);
      this._combo += 1;
      this._score += (n.epic ? 100 : 50) + this._combo * 5;
      this._msg = `🎸 ${n.epic ? 'EPIC' : 'STRY'} DELIVERED! (${this._combo}x)`;
    } else {
      this._combo = 0;
      this._msg = 'Missed beat — combo reset!';
    }
  }

  _loop() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c) {
      this._frame += 1;
      if (this._frame % 34 === 0) {
        this._notes.push({ lane: Math.floor(Math.random() * 4), y: 0, epic: Math.random() < 0.25 });
      }
      this._notes.forEach(n => { n.y += 3.2; });
      this._notes = this._notes.filter(n => n.y < 225);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#090919'; ctx.fillRect(0, 0, 320, 220);
      for (let i = 0; i < 4; i++) {
        const x = 40 + i * 80;
        ctx.strokeStyle = '#1e293b'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 220); ctx.stroke();
        ctx.strokeStyle = COLORS[i]; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, 185, 16, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.lineWidth = 1;
      for (const n of this._notes) {
        const x = 40 + n.lane * 80;
        ctx.fillStyle = COLORS[n.lane];
        ctx.beginPath(); ctx.arc(x, n.y, n.epic ? 15 : 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#090919'; ctx.font = 'bold 8px monospace';
        ctx.fillText(n.epic ? 'EPIC' : 'STRY', x - 10, n.y + 3);
      }
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:400px;margin:0 auto;padding:16px;background:#090919;color:#f8fafc;border-radius:14px;border:1px solid #312e81;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <strong>🎸 Timeline Hero</strong>
          <span>Score: ${this._score} | ${this._combo}x</span>
        </div>
        <canvas width="320" height="220" style="width:100%;border-radius:10px;border:1px solid #312e81;display:block;"></canvas>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;">
          ${KEYS.map((k, i) => html`<button @click=${() => this._hit(i)} style="padding:10px;border-radius:8px;border:0;background:${COLORS[i]};color:#090919;font-weight:800;cursor:pointer;">${k.toUpperCase()}</button>`)}
        </div>
        <div style="font-size:12px;color:#a5b4fc;margin-top:8px;">${this._msg}</div>
        <aiux-credit author="Scott Lathlean" url="https://www.linkedin.com/posts/scottlathlean_story-time-back-in-2014-at-one-of-my-ugcPost-7524331408778035200-YhJ2/"></aiux-credit>
      </div>
    `;
  }
}
