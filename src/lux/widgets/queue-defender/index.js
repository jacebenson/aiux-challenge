import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-queue-defender')
@name('Queue Defender')
@description('Space Invaders inside EmployeeWorks: #Otto shoots descending P1/P2/P3 tickets above the red SLA line.')
export default class QueueDefenderWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _wave: { type: Number, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._onKey = e => {
      if (e.key === 'ArrowLeft') this._px = Math.max(24, this._px - 18);
      if (e.key === 'ArrowRight') this._px = Math.min(356, this._px + 18);
      if (e.key === ' ') { e.preventDefault(); this._shoot(); }
    };
    this._reset();
  }

  _reset() {
    this._score = 0;
    this._wave = 1;
    this._over = false;
    this._px = 190;
    this._shots = [];
    this._spawnWave();
  }

  _spawnWave() {
    this._invaders = [];
    const tiers = [{ t: 'P1', c: '#ef4444' }, { t: 'P2', c: '#f97316' }, { t: 'P3', c: '#eab308' }];
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 6; c++)
        this._invaders.push({ x: 45 + c * 52, y: 24 + r * 26, ...tiers[r] });
    this._dir = 1.1 + this._wave * 0.25;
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

  _shoot() { if (!this._over) this._shots.push({ x: this._px, y: 185 }); }

  _loop() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (cv && !this._over) {
      const ctx = cv.getContext('2d');
      let hitEdge = false;
      this._invaders.forEach(i => { i.x += this._dir; if (i.x < 16 || i.x > 344) hitEdge = true; });
      if (hitEdge) { this._dir = -this._dir; this._invaders.forEach(i => (i.y += 12)); }
      this._shots = this._shots.map(s => ({ ...s, y: s.y - 6 })).filter(s => s.y > 0);
      for (const s of this._shots) {
        const idx = this._invaders.findIndex(i => Math.abs(i.x - s.x) < 18 && Math.abs(i.y - s.y) < 12);
        if (idx >= 0) {
          this._invaders.splice(idx, 1);
          s.y = -99;
          this._score += 25;
        }
      }
      if (this._invaders.some(i => i.y >= 170)) this._over = true;
      if (this._invaders.length === 0) { this._wave += 1; this._spawnWave(); }

      ctx.fillStyle = '#0b1120'; ctx.fillRect(0, 0, 380, 210);
      // Red SLA line
      ctx.strokeStyle = '#ef4444'; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(0, 174); ctx.lineTo(380, 174); ctx.stroke(); ctx.setLineDash([]);
      // Tickets
      ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
      this._invaders.forEach(i => {
        ctx.fillStyle = i.c; ctx.fillRect(i.x - 16, i.y - 9, 32, 18);
        ctx.fillStyle = '#0b1120'; ctx.fillText(i.t, i.x, i.y + 4);
      });
      // #Otto defender
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(this._px - 18, 184, 36, 16);
      ctx.fillStyle = '#0b1120'; ctx.fillText('#Otto', this._px, 196);
      // Shots
      ctx.fillStyle = '#22c55e';
      this._shots.forEach(s => ctx.fillRect(s.x - 2, s.y, 4, 10));
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:410px;margin:0 auto;padding:14px;background:#0f172a;color:#e2e8f0;border-radius:14px;border:1px solid #334155;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>🛡️ Queue Defender</strong>
          <span>Wave ${this._wave} | Score: ${this._score} ${this._over ? '— SLA BREACHED' : ''}</span>
          <button @click=${() => this._reset()} style="padding:3px 8px;border:0;border-radius:4px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        <canvas width="380" height="210" style="width:100%;border-radius:8px;border:1px solid #1e293b;display:block;"></canvas>
        <div style="display:flex;justify-content:center;gap:8px;margin-top:8px;">
          <button @click=${() => (this._px = Math.max(24, this._px - 22))}>◀</button>
          <button @click=${() => this._shoot()} style="background:#22c55e;color:#0f172a;border:0;border-radius:4px;padding:4px 14px;font-weight:700;">Fire</button>
          <button @click=${() => (this._px = Math.min(356, this._px + 22))}>▶</button>
        </div>
        <aiux-credit author="Flavio Martinelli" url="https://www.linkedin.com/posts/flaviomartinelli89_otto-servicenow-employeeworks-ugcPost-7538219730734747648-BJ94/"></aiux-credit>
      </div>
    `;
  }
}
