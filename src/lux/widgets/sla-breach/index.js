import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 440;
const H = 220;
const GROUND = 176;
const PLAYER_X = 68;
const BEST_KEY = 'jsn_sla_breach_hi';

@customElement('aiux-sla-breach')
@name('SLA Breach')
@description('Sonic-style 2D side-scrolling platformer on dark teal terrain collecting licenses and dodging Shadow IT.')
export default class SlaBreachWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _status: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem(BEST_KEY) || 0) : 0;
    this._muted = isMuted();
    this._onKey = (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'arrowup' || k === 'w') {
        if (this._status !== 'over') e.preventDefault();
        this._jump();
      } else if (k === 'enter' && this._status !== 'running') {
        this._start();
      }
    };
    this._resetRun();
    this._status = 'ready';
  }

  _resetRun() {
    this._score = 0;
    this._py = GROUND - 13;
    this._vy = 0;
    this._jumps = 0;
    this._items = [];
    this._particles = [];
    this._frame = 0;
    this._dist = 0;
    this._spawnTimer = 40;
  }

  _start() {
    this._resetRun();
    this._status = 'running';
    playSfx('blip');
  }

  _jump() {
    if (this._status === 'ready') { this._start(); return; }
    if (this._status === 'over') return;
    if (this._jumps < 2) {
      this._vy = this._jumps === 0 ? -8.8 : -7.6;
      this._jumps += 1;
      playSfx('blip');
      this._burst(PLAYER_X, this._py + 12, '#5eead4', 4);
    }
  }

  _burst(x, y, color, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1 + Math.random() * 2.4;
      this._particles.push({ x, y, dx: Math.cos(a) * s, dy: Math.sin(a) * s, life: 1, color });
    }
  }

  _end() {
    this._status = 'over';
    playSfx('gameover');
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem(BEST_KEY, String(this._best)); } catch {}
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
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

  _loop() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c) {
      const ctx = c.getContext('2d');
      if (this._status === 'running') this._update();
      this._draw(ctx);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  _update() {
    this._frame += 1;
    const speed = 3.6 + Math.min(4.2, this._score / 120);
    this._dist += speed;

    this._vy += 0.5;
    this._py += this._vy;
    if (this._py >= GROUND - 13) {
      this._py = GROUND - 13;
      this._vy = 0;
      this._jumps = 0;
    }

    this._spawnTimer -= 1;
    if (this._spawnTimer <= 0) {
      const isShadow = Math.random() < 0.42;
      if (isShadow) {
        this._items.push({ x: W + 24, y: GROUND - 14, kind: 'shadow', phase: Math.random() * 6 });
      } else {
        const high = Math.random() < 0.5;
        this._items.push({ x: W + 24, y: high ? 86 + Math.random() * 24 : GROUND - 34 - Math.random() * 22, kind: 'lic', phase: Math.random() * 6 });
      }
      this._spawnTimer = Math.max(26, 46 - Math.floor(this._score / 100));
    }

    const px = PLAYER_X;
    const pr = 13;
    for (const it of this._items) it.x -= speed;
    this._items = this._items.filter((it) => {
      const hit = Math.abs(it.x - px) < pr + (it.kind === 'lic' ? 11 : 12) &&
                  Math.abs(it.y - this._py) < pr + (it.kind === 'lic' ? 11 : 13);
      if (hit) {
        if (it.kind === 'shadow') {
          this._burst(it.x, it.y, '#f87171', 14);
          this._burst(px, this._py, '#38bdf8', 10);
          this._end();
          return false;
        }
        this._score += 10;
        this._burst(it.x, it.y, '#fde047', 9);
        playSfx('score');
        return false;
      }
      return it.x > -30;
    });

    for (const p of this._particles) { p.x += p.dx; p.y += p.dy; p.dy += 0.08; p.life -= 0.045; }
    this._particles = this._particles.filter((p) => p.life > 0);
  }

  _drawBackground(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#031c1b');
    g.addColorStop(0.65, '#053b38');
    g.addColorStop(1, '#042f2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(94,234,212,0.14)';
    ctx.beginPath(); ctx.arc(350, 46, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(153,246,228,0.35)';
    ctx.beginPath(); ctx.arc(350, 46, 18, 0, Math.PI * 2); ctx.fill();

    const layers = [
      { spd: 0.25, base: 150, amp: 16, freq: 0.018, color: 'rgba(13,148,136,0.20)' },
      { spd: 0.5, base: 162, amp: 12, freq: 0.026, color: 'rgba(20,184,166,0.26)' },
    ];
    for (const L of layers) {
      ctx.fillStyle = L.color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) {
        const y = L.base - Math.sin((x + this._dist * L.spd) * L.freq) * L.amp - Math.sin((x + this._dist * L.spd) * L.freq * 2.3) * 5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#0b5850';
    const tile = 28;
    const off = -((this._dist) % (tile * 2));
    for (let x = off; x < W; x += tile * 2) ctx.fillRect(x, GROUND + 10, tile, H - GROUND - 10);
    ctx.fillStyle = '#14b8a6';
    ctx.fillRect(0, GROUND, W, 4);
    ctx.fillStyle = 'rgba(153,246,228,0.35)';
    ctx.fillRect(0, GROUND + 4, W, 1);
  }

  _draw(ctx) {
    this._drawBackground(ctx);

    for (const it of this._items) {
      if (it.kind === 'lic') {
        const spin = Math.abs(Math.cos(this._frame * 0.09 + it.phase));
        ctx.save();
        ctx.translate(it.x, it.y);
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
        glow.addColorStop(0, 'rgba(253,224,71,0.45)');
        glow.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.ellipse(0, 0, Math.max(2, 10 * spin), 10, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(0, 0, Math.max(1, 6 * spin), 4, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else {
        const wob = Math.sin(this._frame * 0.15 + it.phase) * 1.5;
        ctx.save();
        ctx.translate(it.x, it.y + wob);
        ctx.fillStyle = 'rgba(239,68,68,0.25)';
        ctx.fillRect(-14, -14, 28, 28);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-11, -11, 22, 22);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(-11, -11, 22, 4);
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(-9, -2, 6, 3); ctx.fillRect(3, 2, 6, 3);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('IT', 0, 6);
        ctx.restore();
      }
    }

    const py = this._py;
    const bob = this._status === 'running' ? Math.sin(this._frame * 0.35) * 1.2 : 0;
    ctx.save();
    ctx.translate(PLAYER_X, py + bob);
    ctx.fillStyle = 'rgba(56,189,248,0.22)';
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    const stride = this._status === 'running' ? Math.sin(this._frame * 0.45) * 5 : 0;
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, 8); ctx.lineTo(-5 + stride, 15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, 8); ctx.lineTo(5 - stride, 15); ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath(); ctx.arc(-3, 2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-6 - i * 4, -6 + i * 4);
      ctx.lineTo(-16 - i * 3, -10 + i * 5);
      ctx.lineTo(-6, -1 + i * 4);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(4, -3, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(5.5, -3, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    if (this._status === 'running' && this._score > 60) {
      ctx.strokeStyle = 'rgba(153,246,228,0.18)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const x = ((this._frame * 9 + i * 97) % (W + 60)) - 30;
        const y = 30 + ((i * 37 + this._frame * 2) % 130);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 26, y); ctx.stroke();
      }
    }
  }

  render() {
    const running = this._status === 'running';
    return html`
      <div style="max-width:480px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#042020,#03181a);color:#ccfbf1;border-radius:16px;border:1px solid #115e59;font-family:system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
          <div>
            <div style="font-size:11px;letter-spacing:.14em;color:#5eead4;font-weight:700;">SLA BREACH</div>
            <div style="font-size:20px;font-weight:900;color:#f0fdfa;">💨 Licenses: ${this._score}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span style="font-size:11px;color:#5eead4;">Best ${this._best}</span>
            <button @click=${() => this._toggleMute()} title="Toggle sound" style="padding:6px 8px;border-radius:8px;border:1px solid #115e59;background:#042f2e;color:#ccfbf1;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._start()} style="padding:6px 12px;border-radius:8px;border:0;background:#14b8a6;color:#042f2e;font-weight:800;cursor:pointer;">Restart</button>
          </div>
        </div>
        <div style="position:relative;">
          <canvas width="${W}" height="${H}" @pointerdown=${(e) => { e.preventDefault(); this._jump(); }} style="width:100%;border-radius:12px;border:1px solid #115e59;cursor:pointer;display:block;touch-action:manipulation;"></canvas>
          ${this._status === 'ready' ? html`
            <div style="position:absolute;inset:0;background:rgba(3,24,26,.85);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:16px;">
              <div style="font-size:22px;font-weight:900;color:#5eead4;">COLLECT LICENSES<br/>DODGE SHADOW IT</div>
              <div style="font-size:12px;color:#99f6e4;">Space / ↑ / W or tap to jump — double-jump enabled</div>
              <button @click=${() => this._start()} style="margin-top:4px;padding:9px 22px;border-radius:10px;border:0;background:#14b8a6;color:#042f2e;font-weight:900;font-size:14px;cursor:pointer;">Start Run</button>
            </div>
          ` : ''}
          ${this._status === 'over' ? html`
            <div style="position:absolute;inset:0;background:rgba(3,24,26,.88);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:16px;">
              <div style="font-size:24px;font-weight:900;color:#f87171;">SLA BREACHED!</div>
              <div style="font-size:13px;color:#ccfbf1;">Shadow IT caught you — Licenses <strong>${this._score}</strong> • Best <strong>${this._best}</strong></div>
              <button @click=${(e) => { e.stopPropagation(); this._start(); }} style="margin-top:4px;padding:9px 22px;border-radius:10px;border:0;background:#38bdf8;color:#042f2e;font-weight:900;font-size:14px;cursor:pointer;">Play Again</button>
            </div>
          ` : ''}
        </div>
        <div style="font-size:12px;color:#5eead4;margin-top:8px;min-height:18px;">
          ${this._status === 'over' ? '💥 Hit Shadow IT! Press Play Again to retry.' : running ? 'Click or press Space/↑ to jump (double-jump enabled). Speed rises with your licenses.' : 'Press Space or click the canvas to jump.'}
        </div>
        <aiux-credit author="Antonio Rodriguez Esquire" url="https://www.linkedin.com/posts/ar-esq_i-had-some-free-time-and-decided-to-take-ugcPost-7525906671584391169-Clwp/"></aiux-credit>
      </div>
    `;
  }
}
