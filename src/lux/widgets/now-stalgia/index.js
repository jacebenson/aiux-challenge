import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const CONSOLES = {
  NES: { bg: '#111827', fg: '#ef4444', accent: '#f8fafc', rom: 'Star Blaster 8-Bit', speed: 2.6 },
  SNES: { bg: '#1e1b4b', fg: '#a855f7', accent: '#38bdf8', rom: 'Mode-7 Starfighter', speed: 3.4 },
  NDS: { bg: '#0f172a', fg: '#22c55e', accent: '#facc15', rom: 'Dual-Screen Dash', speed: 3.8 },
  SEGA: { bg: '#0c1929', fg: '#3b82f6', accent: '#fbbf24', rom: '16-Bit Ring Rush', speed: 4.4 },
};

@customElement('aiux-now-stalgia')
@name('NowStalgia')
@description('Multi-console retro emulator for NES, SNES, NDS, and SEGA ROMs built with Web Components.')
export default class NowStalgiaWidget extends AIUXWidgetElement {
  static properties = {
    _console: { type: String, state: true },
    _score: { type: Number, state: true },
    _running: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._console = 'NES';
    this._reset();
  }

  _reset() {
    this._score = 0;
    this._running = false;
    this._px = 160;
    this._items = Array.from({ length: 6 }, (_, i) => ({ x: 30 + i * 50, y: -i * 35, good: i % 3 !== 0 }));
  }

  connectedCallback() {
    super.connectedCallback();
    this._timer = setInterval(() => this._tick(), 33);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _selectConsole(c) {
    this._console = c;
    this._reset();
    this._running = true;
  }

  _move(dx) {
    this._px = Math.max(18, Math.min(302, this._px + dx));
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const cfg = CONSOLES[this._console];
    if (this._running) {
      for (const it of this._items) {
        it.y += cfg.speed;
        if (it.y > 195) { it.y = -10; it.x = 20 + Math.random() * 280; it.good = Math.random() > 0.35; }
        if (Math.abs(it.x - this._px) < 18 && Math.abs(it.y - 168) < 16) {
          if (it.good) this._score += 25;
          else this._running = false;
          it.y = -12; it.x = 20 + Math.random() * 280;
        }
      }
    }
    ctx.fillStyle = cfg.bg; ctx.fillRect(0, 0, 320, 190);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < 190; y += 4) ctx.fillRect(0, y, 320, 1);
    for (const it of this._items) {
      ctx.fillStyle = it.good ? cfg.accent : '#ef4444';
      ctx.fillRect(it.x - 6, it.y - 6, 12, 12);
    }
    ctx.fillStyle = cfg.fg;
    ctx.fillRect(this._px - 14, 164, 28, 10);
    if (!this._running) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, 320, 190);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText(`${this._console}: ${cfg.rom}`, 160, 86);
      ctx.fillText('CLICK PLAY OR PICK CONSOLE', 160, 108);
    }
  }

  render() {
    const cfg = CONSOLES[this._console];
    return html`
      <div style="max-width:400px;margin:0 auto;padding:16px;background:#0f172a;color:#e2e8f0;border-radius:14px;border:1px solid #334155;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>🕹️ NowStalgia (${this._console})</strong>
          <span>SCORE: ${this._score}</span>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          ${Object.keys(CONSOLES).map((c) => html`
            <button @click=${() => this._selectConsole(c)} style="flex:1;padding:5px;border-radius:6px;border:1px solid ${c === this._console ? cfg.fg : '#334155'};background:${c === this._console ? cfg.fg : '#1e293b'};color:#fff;font-weight:700;cursor:pointer;font-size:11px;">${c}</button>
          `)}
        </div>
        <canvas width="320" height="190" style="width:100%;border-radius:8px;border:2px solid #334155;display:block;"></canvas>
        <div style="display:flex;gap:8px;justify-content:center;margin-top:10px;">
          <button @click=${() => this._move(-26)} style="padding:6px 14px;border:0;border-radius:6px;background:#334155;color:#fff;cursor:pointer;">◀</button>
          <button @click=${() => { this._reset(); this._running = true; }} style="padding:6px 14px;border:0;border-radius:6px;background:${cfg.fg};color:#fff;font-weight:700;cursor:pointer;">PLAY</button>
          <button @click=${() => this._move(26)} style="padding:6px 14px;border:0;border-radius:6px;background:#334155;color:#fff;cursor:pointer;">▶</button>
        </div>
        <aiux-credit author="Deepak Ved Negi" url="https://www.linkedin.com/posts/deepakvednegi_aiux-aiux-aiux-ugcPost-7508968024994070528-ZJ_N/"></aiux-credit>
      </div>
    `;
  }
}
