import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

@customElement('aiux-ultimate-bladers')
@name('Ultimate Bladers')
@description('Beyblade-tribute tournament arena with dark navy/gold UI, RPM battles, Beast summons, Web Audio SFX, and victory/defeat overlays.')
export default class UltimateBladersWidget extends AIUXWidgetElement {
  static properties = {
    _pRpm: { type: Number, state: true },
    _eRpm: { type: Number, state: true },
    _charge: { type: Number, state: true },
    _wins: { type: Number, state: true },
    _msg: { type: String, state: true },
    _active: { type: Boolean, state: true },
    _result: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._wins = 0;
    this._muted = isMuted();
    this._resetMatch();
  }

  _resetMatch() {
    this._pRpm = 100;
    this._eRpm = 100;
    this._charge = 0;
    this._active = false;
    this._result = null;
    this._msg = '3... 2... 1... LET IT RIP!';
    this._p = { x: 110, y: 120, vx: 2.2, vy: 1.5, a: 0, trail: [] };
    this._e = { x: 210, y: 120, vx: -2.1, vy: -1.6, a: 0, trail: [] };
    this._sparks = [];
    this._beastFx = 0;
    this._boostFx = 0;
    this._shake = 0;
    this._tickCount = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
        if (e.code === 'Space' || e.code === 'ArrowUp') {
          e.preventDefault();
          if (e.type === 'keydown' && !e.repeat) {
            if (this._active) this._boost();
            else this._launch();
          }
        } else if (e.type === 'keydown' && (e.code === 'KeyB' || e.code === 'Enter')) {
          if (!e.repeat) this._summonBeast();
        } else if (e.type === 'keydown' && e.code === 'KeyR') {
          this._launch();
        }
      };
      window.addEventListener('keydown', this._onKey);
    }
    this._timer = setInterval(() => this._tick(), 33);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._onKey) window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _launch() {
    this._resetMatch();
    this._active = true;
    this._msg = 'TOURNAMENT MATCH LIVE!';
    playSfx('blip');
  }

  _boost() {
    if (!this._active) return;
    this._p.vx *= 1.25;
    this._p.vy *= 1.25;
    const spd = Math.hypot(this._p.vx, this._p.vy);
    if (spd > 7.5) { this._p.vx *= 7.5 / spd; this._p.vy *= 7.5 / spd; }
    this._pRpm = Math.min(100, this._pRpm + 8);
    this._boostFx = 8;
    this._msg = '⚡ LIGHTNING BOOST!';
    for (let i = 0; i < 5; i++) {
      this._sparks.push({ x: this._p.x + (Math.random() - 0.5) * 14, y: this._p.y + (Math.random() - 0.5) * 14, life: 8, color: '#38bdf8' });
    }
    playSfx('shoot');
  }

  _summonBeast() {
    if (!this._active || this._charge < 100) return;
    this._charge = 0;
    this._eRpm = Math.max(0, this._eRpm - 32);
    this._beastFx = 24;
    this._shake = 10;
    this._msg = '🐉 AZURE DRAGON BEAST SUMMON! -32 RPM!';
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      this._sparks.push({ x: this._e.x, y: this._e.y, life: 12 + Math.random() * 8, color: i % 2 ? '#38bdf8' : '#fde047' });
    }
    playSfx('win');
  }

  _sparkBurst(x, y) {
    for (let i = 0; i < 3; i++) {
      this._sparks.push({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8, life: 8 + Math.random() * 4, color: '#fde047' });
    }
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const cx = 160, cy = 110, R = 92;
    this._tickCount++;
    if (this._active) {
      for (const b of [this._p, this._e]) {
        b.a += 0.35;
        b.vx += (cx - b.x) * 0.004;
        b.vy += (cy - b.y) * 0.004;
        const maxSpd = 8;
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > maxSpd) { b.vx *= maxSpd / spd; b.vy *= maxSpd / spd; }
        b.x += b.vx; b.y += b.vy;
        const d = Math.hypot(b.x - cx, b.y - cy);
        if (d > R - 16) {
          const nx = (b.x - cx) / d, ny = (b.y - cy) / d;
          b.x = cx + nx * (R - 16); b.y = cy + ny * (R - 16);
          b.vx -= nx * 3; b.vy -= ny * 3;
        }
        b.trail.push({ x: b.x, y: b.y, life: 10 });
        b.trail = b.trail.filter((t) => --t.life > 0);
      }
      const dist = Math.hypot(this._p.x - this._e.x, this._p.y - this._e.y);
      if (dist < 28) {
        const tx = this._p.vx, ty = this._p.vy;
        this._p.vx = this._e.vx * 1.05; this._p.vy = this._e.vy * 1.05;
        this._e.vx = tx * 1.05; this._e.vy = ty * 1.05;
        this._eRpm = Math.max(0, this._eRpm - 6);
        this._pRpm = Math.max(0, this._pRpm - 4);
        this._charge = Math.min(100, this._charge + 25);
        this._shake = Math.max(this._shake, 4);
        this._sparkBurst((this._p.x + this._e.x) / 2, (this._p.y + this._e.y) / 2);
        playSfx('hit');
      }
      this._pRpm = Math.max(0, this._pRpm - 0.14);
      this._eRpm = Math.max(0, this._eRpm - 0.16);
      if (this._eRpm <= 0) {
        this._active = false;
        this._result = 'win';
        this._wins += 1;
        this._msg = '🏆 PODIUM VICTORY!';
        this._shake = 8;
        playSfx('win');
      } else if (this._pRpm <= 0) {
        this._active = false;
        this._result = 'loss';
        this._msg = '💥 RING OUT — TRY AGAIN!';
        this._shake = 8;
        playSfx('gameover');
      }
    }
    if (this._beastFx > 0) this._beastFx--;
    if (this._boostFx > 0) this._boostFx--;
    if (this._shake > 0) this._shake *= 0.84;

    ctx.save();
    if (this._shake > 0.4) ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);

    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 240);
    bg.addColorStop(0, '#12224f');
    bg.addColorStop(0.55, '#0a1432');
    bg.addColorStop(1, '#040814');
    ctx.fillStyle = bg;
    ctx.fillRect(-10, -10, 340, 240);

    // Stadium spotlight beams
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#fde047';
    for (let i = 0; i < 4; i++) {
      const angle = this._tickCount * 0.006 + i * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * 260, cy + Math.sin(angle) * 260);
      ctx.lineTo(cx + Math.cos(angle + 0.22) * 260, cy + Math.sin(angle + 0.22) * 260);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Outer arena rings
    ctx.save();
    ctx.shadowColor = '#d4af37';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#0d1a40'; ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(212,175,55,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, R - 8, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(56,189,248,0.22)';
    ctx.lineWidth = 1;
    for (let r = 26; r <= 78; r += 26) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + this._tickCount * 0.005;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      ctx.lineTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8));
      ctx.stroke();
    }
    // Center emblem
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this._tickCount * 0.015);
    ctx.fillStyle = 'rgba(212,175,55,0.25)';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(6, 0); ctx.lineTo(0, 16); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    const drawBlade = (b, col, glow) => {
      for (const t of b.trail) {
        ctx.globalAlpha = (t.life / 10) * 0.28;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(t.x, t.y, 8 + t.life * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.shadowColor = glow;
      ctx.shadowBlur = 14;
      // 4 blade teeth (spinning star body)
      ctx.fillStyle = col;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -17); ctx.lineTo(5, -5); ctx.lineTo(0, -2); ctx.lineTo(-5, -5);
        ctx.closePath(); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (this._boostFx > 0 && b === this._p) {
        ctx.strokeStyle = 'rgba(56,189,248,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(b.x, b.y, 22 + (8 - this._boostFx) * 1.4, 0, Math.PI * 2); ctx.stroke();
      }
    };
    drawBlade(this._p, '#38bdf8', '#38bdf8');
    drawBlade(this._e, '#f43f5e', '#f43f5e');

    if (this._beastFx > 0) {
      const p = this._beastFx / 24;
      ctx.save();
      ctx.globalAlpha = p * 0.75;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this._e.x, this._e.y, 26 + (1 - p) * 70, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 14px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🐉', this._e.x, this._e.y - 34 - (1 - p) * 18);
      ctx.restore();
    }

    this._sparks = this._sparks.filter((s) => --s.life > 0);
    for (const s of this._sparks) {
      ctx.globalAlpha = Math.min(1, s.life / 6);
      ctx.fillStyle = s.color || '#fde047';
      ctx.beginPath(); ctx.arc(s.x, s.y, Math.min(6, s.life * 0.7), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  render() {
    const btnBase = 'padding:7px 12px;border:0;border-radius:8px;font-weight:800;cursor:pointer;font-family:inherit;font-size:12px;';
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:#0a1128;color:#f8fafc;border-radius:14px;border:1px solid #d4af37;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;">
          <strong style="color:#facc15;">⚔️ Ultimate Bladers</strong>
          <span style="font-size:12px;color:#93c5fd;">Podium Wins: ${this._wins}</span>
          <button @click=${() => this._toggleMute()} aria-label="${this._muted ? 'Unmute sound' : 'Mute sound'}" style="border:1px solid #334155;background:#0f172a;color:#fff;border-radius:6px;padding:2px 6px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
        </div>
        <div style="display:flex;gap:10px;font-size:12px;margin-bottom:8px;">
          <div style="flex:1;">YOU: ${Math.round(this._pRpm)}%<div style="height:6px;background:#1e293b;border-radius:4px;overflow:hidden;"><div style="height:100%;width:${this._pRpm}%;background:linear-gradient(90deg,#0ea5e9,#38bdf8);border-radius:4px;transition:width .1s;"></div></div></div>
          <div style="flex:1;">RIVAL: ${Math.round(this._eRpm)}%<div style="height:6px;background:#1e293b;border-radius:4px;overflow:hidden;"><div style="height:100%;width:${this._eRpm}%;background:linear-gradient(90deg,#f43f5e,#fb7185);border-radius:4px;transition:width .1s;"></div></div></div>
        </div>
        <div style="position:relative;">
          <canvas width="320" height="220" style="width:100%;border-radius:10px;display:block;background:#070d1f;"></canvas>
          ${this._result ? html`
            <div style="position:absolute;inset:0;background:rgba(4,8,20,.82);border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;padding:16px;">
              <div style="font-size:24px;font-weight:900;color:${this._result === 'win' ? '#facc15' : '#f43f5e'};">${this._result === 'win' ? '🏆 VICTORY!' : '💥 RING OUT!'}</div>
              <div style="font-size:12px;color:#e2e8f0;">${this._result === 'win' ? 'Rival RPM hit zero.' : 'Your RPM hit zero.'} · Podium Wins: <strong>${this._wins}</strong></div>
              <button @click=${() => this._launch()} style="${btnBase}background:#d4af37;color:#0a1128;">PLAY AGAIN</button>
            </div>
          ` : ''}
        </div>
        <div style="text-align:center;font-size:12px;color:#fde047;margin:8px 0;min-height:16px;">${this._msg}</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button @click=${() => this._launch()} style="${btnBase}background:#d4af37;color:#0a1128;">${this._result ? 'PLAY AGAIN' : 'LAUNCH'}</button>
          <button @click=${() => this._boost()} ?disabled=${!this._active} style="${btnBase}background:#38bdf8;color:#0a1128;opacity:${this._active ? 1 : 0.45};">BOOST</button>
          <button @click=${() => this._summonBeast()} ?disabled=${!this._active || this._charge < 100} style="${btnBase}background:#a855f7;color:#fff;opacity:${this._active && this._charge >= 100 ? 1 : 0.45};">BEAST (${Math.round(this._charge)}%)</button>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:7px;text-align:center;">Space/↑ boost · B/Enter beast · R relaunch</div>
        <aiux-credit author="Anirban Roy" url="https://www.linkedin.com/posts/a-r-91r_aiux-aiux-servicenow-ugcPost-7508912686534074368--PzH/"></aiux-credit>
      </div>
    `;
  }
}
