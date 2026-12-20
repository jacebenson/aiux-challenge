import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const PHRASES = [
  'glide record query incident active true',
  'servicenow workflow automates enterprise speed',
  'abel tutor teaches rapid highway typing',
  'resolve priority one tickets before breach',
];

@customElement('aiux-abel-tutor-typing')
@name('Abel Tutor Teaches Typing')
@description('First-person highway windshield typing test: accurate keys accelerate, typos splat bugs.')
export default class AbelTutorTypingWidget extends AIUXWidgetElement {
  static properties = {
    _phrase: { type: String, state: true },
    _idx: { type: Number, state: true },
    _speed: { type: Number, state: true },
    _wpm: { type: Number, state: true },
    _bestWpm: { type: Number, state: true },
    _splats: { type: Array, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._bestWpm = 0;
    this._nextPhrase();
  }

  _nextPhrase() {
    this._phrase = PHRASES[Math.floor(Math.random() * PHRASES.length)];
    this._idx = 0;
    this._speed = 35;
    this._wpm = 0;
    this._start = null;
    this._splats = [];
    this._roadOffset = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    this._timer = setInterval(() => this._draw(), 40);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _onInput(e) {
    const val = e.target.value;
    if (!val) return;
    const ch = val[val.length - 1];
    e.target.value = '';
    if (!this._start) this._start = Date.now();
    if (ch === this._phrase[this._idx]) {
      this._idx += 1;
      this._speed = Math.min(140, this._speed + 5);
      const mins = Math.max((Date.now() - this._start) / 60000, 0.02);
      this._wpm = Math.round((this._idx / 5) / mins);
      if (this._wpm > this._bestWpm) this._bestWpm = this._wpm;
      if (this._idx >= this._phrase.length) this._nextPhrase();
    } else {
      this._speed = Math.max(20, this._speed - 12);
      this._splats = [...this._splats.slice(-6), { x: 40 + Math.random() * 240, y: 25 + Math.random() * 75 }];
    }
  }

  _draw() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    this._roadOffset = (this._roadOffset + this._speed * 0.12) % 24;
    ctx.fillStyle = '#0ea5e9'; ctx.fillRect(0, 0, 320, 62);
    ctx.fillStyle = '#166534'; ctx.fillRect(0, 62, 320, 88);
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.moveTo(135, 62); ctx.lineTo(185, 62); ctx.lineTo(295, 150); ctx.lineTo(25, 150); ctx.fill();
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3; ctx.setLineDash([12, 12]); ctx.lineDashOffset = -this._roadOffset;
    ctx.beginPath(); ctx.moveTo(160, 64); ctx.lineTo(160, 150); ctx.stroke(); ctx.setLineDash([]);
    for (const s of this._splats) {
      ctx.fillStyle = '#a3e635'; ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  render() {
    const done = this._phrase.slice(0, this._idx);
    const cur = this._phrase[this._idx] || '';
    const rest = this._phrase.slice(this._idx + 1);
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:#111827;color:#f8fafc;border-radius:14px;border:1px solid #334155;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:8px;">
          <strong>🚗 Abel Tutor Teaches Typing</strong>
          <span>${this._speed} MPH | ${this._wpm} WPM (Best ${this._bestWpm})</span>
        </div>
        <canvas width="320" height="150" style="width:100%;border-radius:10px;border:2px solid #475569;display:block;"></canvas>
        <div style="margin:10px 0;padding:10px;background:#0f172a;border-radius:8px;font-family:monospace;font-size:14px;letter-spacing:0.5px;">
          <span style="color:#22c55e;">${done}</span><span style="background:#facc15;color:#111;padding:0 2px;">${cur}</span><span style="color:#94a3b8;">${rest}</span>
        </div>
        <div style="display:flex;gap:8px;">
          <input @input=${(e) => this._onInput(e)} placeholder="Click here & type the phrase..." style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#fff;font-family:monospace;" />
          <button @click=${() => this._nextPhrase()} style="padding:8px 12px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">NEW</button>
        </div>
        <aiux-credit author="Brad Steinberg" url="https://www.linkedin.com/posts/steinbergbrad_servicenow-aiux-vibecode-ugcPost-7515210677196668928-EKHH/"></aiux-credit>
      </div>
    `;
  }
}
