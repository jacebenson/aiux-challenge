import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-ultimate-bladers')
@name('Ultimate Bladers')
@description('Beyblade-tribute tournament arena with dark navy/gold UI, RPM battles, and Beast summons.')
export default class UltimateBladersWidget extends AIUXWidgetElement {
  static properties = {
    _pRpm: { type: Number, state: true },
    _eRpm: { type: Number, state: true },
    _charge: { type: Number, state: true },
    _wins: { type: Number, state: true },
    _msg: { type: String, state: true },
    _active: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._wins = 0;
    this._resetMatch();
  }

  _resetMatch() {
    this._pRpm = 100;
    this._eRpm = 100;
    this._charge = 0;
    this._active = false;
    this._msg = '3... 2... 1... LET IT RIP!';
    this._p = { x: 110, y: 120, vx: 2.2, vy: 1.5, a: 0 };
    this._e = { x: 210, y: 120, vx: -2.1, vy: -1.6, a: 0 };
    this._sparks = [];
  }

  connectedCallback() {
    super.connectedCallback();
    this._timer = setInterval(() => this._tick(), 33);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _launch() {
    this._resetMatch();
    this._active = true;
    this._msg = 'TOURNAMENT MATCH LIVE!';
  }

  _boost() {
    if (!this._active) return;
    this._p.vx *= 1.25; this._p.vy *= 1.25;
    this._pRpm = Math.min(100, this._pRpm + 8);
  }

  _summonBeast() {
    if (!this._active || this._charge < 100) return;
    this._charge = 0;
    this._eRpm = Math.max(0, this._eRpm - 32);
    this._msg = '🐉 AZURE DRAGON BEAST SUMMON! -32 RPM!';
    for (let i = 0; i < 12; i++) this._sparks.push({ x: this._e.x, y: this._e.y, life: 12 });
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const cx = 160, cy = 110, R = 92;
    if (this._active) {
      for (const b of [this._p, this._e]) {
        b.a += 0.35;
        b.vx += (cx - b.x) * 0.004;
        b.vy += (cy - b.y) * 0.004;
        b.x += b.vx; b.y += b.vy;
        const d = Math.hypot(b.x - cx, b.y - cy);
        if (d > R - 16) {
          const nx = (b.x - cx) / d, ny = (b.y - cy) / d;
          b.x = cx + nx * (R - 16); b.y = cy + ny * (R - 16);
          b.vx -= nx * 3; b.vy -= ny * 3;
        }
      }
      const dist = Math.hypot(this._p.x - this._e.x, this._p.y - this._e.y);
      if (dist < 28) {
        const tx = this._p.vx, ty = this._p.vy;
        this._p.vx = this._e.vx * 1.05; this._p.vy = this._e.vy * 1.05;
        this._e.vx = tx * 1.05; this._e.vy = ty * 1.05;
        this._eRpm = Math.max(0, this._eRpm - 6);
        this._pRpm = Math.max(0, this._pRpm - 4);
        this._charge = Math.min(100, this._charge + 25);
        this._sparks.push({ x: (this._p.x + this._e.x) / 2, y: (this._p.y + this._e.y) / 2, life: 10 });
      }
      this._pRpm = Math.max(0, this._pRpm - 0.14);
      this._eRpm = Math.max(0, this._eRpm - 0.16);
      if (this._eRpm <= 0) { this._active = false; this._wins += 1; this._msg = '🏆 PODIUM VICTORY!'; }
      else if (this._pRpm <= 0) { this._active = false; this._msg = '💥 RING OUT — TRY AGAIN!'; }
    }
    ctx.fillStyle = '#070d1f'; ctx.fillRect(0, 0, 320, 220);
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#0f1b3d'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(212,175,55,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.stroke();
    const drawBlade = (b, col) => {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
      ctx.restore();
    };
    drawBlade(this._p, '#38bdf8');
    drawBlade(this._e, '#f43f5e');
    this._sparks = this._sparks.filter((s) => --s.life > 0);
    for (const s of this._sparks) {
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(s.x, s.y, s.life * 1.4, 0, Math.PI * 2); ctx.fill();
    }
  }

  render() {
    return html`
      <div style="max-width:400px;margin:0 auto;padding:16px;background:#0a1128;color:#f8fafc;border-radius:14px;border:1px solid #d4af37;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong style="color:#facc15;">⚔️ Ultimate Bladers</strong>
          <span style="font-size:12px;color:#93c5fd;">Podium Wins: ${this._wins}</span>
        </div>
        <div style="display:flex;gap:10px;font-size:12px;margin-bottom:8px;">
          <div style="flex:1;">YOU: ${Math.round(this._pRpm)}%<div style="height:6px;background:#1e293b;border-radius:4px;"><div style="height:100%;width:${this._pRpm}%;background:#38bdf8;border-radius:4px;"></div></div></div>
          <div style="flex:1;">RIVAL: ${Math.round(this._eRpm)}%<div style="height:6px;background:#1e293b;border-radius:4px;"><div style="height:100%;width:${this._eRpm}%;background:#f43f5e;border-radius:4px;"></div></div></div>
        </div>
        <canvas width="320" height="220" style="width:100%;border-radius:10px;display:block;"></canvas>
        <div style="text-align:center;font-size:12px;color:#fde047;margin:8px 0;">${this._msg}</div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button @click=${() => this._launch()} style="padding:7px 12px;border:0;border-radius:8px;background:#d4af37;color:#0a1128;font-weight:700;cursor:pointer;">LAUNCH</button>
          <button @click=${() => this._boost()} ?disabled=${!this._active} style="padding:7px 12px;border:0;border-radius:8px;background:#38bdf8;color:#0a1128;font-weight:700;cursor:pointer;">BOOST</button>
          <button @click=${() => this._summonBeast()} ?disabled=${!this._active || this._charge < 100} style="padding:7px 12px;border:0;border-radius:8px;background:#a855f7;color:#fff;font-weight:700;cursor:pointer;opacity:${this._charge >= 100 ? 1 : 0.45};">BEAST (${this._charge}%)</button>
        </div>
        <aiux-credit author="Anirban Roy" url="https://www.linkedin.com/posts/a-r-91r_aiux-aiux-servicenow-ugcPost-7508912686534074368--PzH/"></aiux-credit>
      </div>
    `;
  }
}
