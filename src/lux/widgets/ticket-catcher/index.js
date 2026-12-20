import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 400;
const H = 300;
const PADDLE_Y = 274;
const PADDLE_HALF = 36;

const TICKET_TYPES = [
  { label: 'INC', color: '#22c55e', points: 10 },
  { label: 'CHG', color: '#38bdf8', points: 10 },
  { label: 'PRB', color: '#a78bfa', points: 15 },
  { label: 'REQ', color: '#2dd4bf', points: 10 },
];

@customElement('aiux-ticket-catcher')
@name('Ticket Catcher')
@description('Retro 404-inspired arcade: catch falling ServiceNow tickets across escalating waves with combos, VIP tickets, and best-score tracking.')
export default class TicketCatcherWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _hearts: { type: Number, state: true },
    _wave: { type: Number, state: true },
    _combo: { type: Number, state: true },
    _best: { type: Number, state: true },
    _over: { type: Boolean, state: true },
    _paused: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._hearts = 3;
    this._wave = 1;
    this._combo = 0;
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_tc_best') || 0) : 0;
    this._over = false;
    this._paused = false;
    this._muted = isMuted();
    this._copied = false;
    this._px = 200;
    this._targetX = null;
    this._tickets = [];
    this._particles = [];
    this._texts = [];
    this._keys = {};
    this._spawnTimer = 0;
    this._time = 0;
    this._announce = '';
    this._announceUntil = 0;
    this._waveFlash = 0;
    this._missFlash = 0;
    this._raf = null;
    this._last = 0;
    this._onKey = (e) => this._key(e);
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKey);
      window.addEventListener('keyup', this._onKey);
      this._last = 0;
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKey);
      window.removeEventListener('keyup', this._onKey);
    }
  }

  _key(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    const down = e.type === 'keydown';
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      this._keys[e.key] = down;
      return;
    }
    if (e.repeat) return;
    if (e.key === 'p' || e.key === 'P' || e.key === ' ') {
      e.preventDefault();
      if (down) this._togglePause();
    }
    if ((e.key === 'r' || e.key === 'R') && down) this._reset();
  }

  _togglePause() {
    if (this._over) return;
    this._paused = !this._paused;
    playSfx('blip');
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _reset() {
    this._score = 0;
    this._hearts = 3;
    this._wave = 1;
    this._combo = 0;
    this._over = false;
    this._paused = false;
    this._copied = false;
    this._px = 200;
    this._targetX = null;
    this._tickets = [];
    this._particles = [];
    this._texts = [];
    this._keys = {};
    this._spawnTimer = 0.3;
    this._time = 0;
    this._announce = 'SHIFT START';
    this._announceUntil = 1;
    this._waveFlash = 0;
    this._missFlash = 0;
    this._last = 0;
    playSfx('blip');
  }

  _movePointer(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    this._targetX = Math.max(20, Math.min(W - 20, ((e.clientX - rect.left) / rect.width) * W));
  }

  _catch(t) {
    let pts = t.points;
    let label = t.label;
    if (t.kind === 'p1') {
      this._hearts = Math.max(0, this._hearts - 1);
      this._combo = 0;
      this._missFlash = 0.4;
      this._logText(t.x, t.y, 'P1 OUTAGE -1 ♥', '#f87171');
      this._burst(t.x, t.y, '#f87171');
      playSfx('hit');
      if (this._hearts <= 0) this._end();
      return;
    }
    if (t.kind === 'gold') {
      pts = 50;
      label = 'VIP +50';
    } else {
      this._combo += 1;
      const mult = this._mult();
      pts = pts * mult;
      label = `+${pts}${mult > 1 ? ` x${mult}` : ''}`;
    }
    this._score += pts;
    this._logText(t.x, t.y, label, t.kind === 'gold' ? '#fde047' : '#86efac');
    this._burst(t.x, t.y, t.color);
    playSfx(t.kind === 'gold' ? 'win' : 'score');
    const nextWave = 1 + Math.floor(this._score / 120);
    if (nextWave > this._wave) {
      this._wave = nextWave;
      this._announce = `WAVE ${nextWave}`;
      this._announceUntil = 1.1;
      this._waveFlash = 0.5;
      playSfx('win');
    }
    this._syncBest();
  }

  _mult() {
    return Math.min(3, 1 + Math.floor(this._combo / 5));
  }

  _syncBest() {
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem('jsn_tc_best', String(this._best)); } catch {}
    }
  }

  _end() {
    if (this._over) return;
    this._over = true;
    this._syncBest();
    playSfx('gameover');
  }

  _logText(x, y, text, color) {
    this._texts.push({ x, y, text, color, life: 0.8 });
  }

  _burst(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 150;
      this._particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.5, max: 0.5, color, size: 2 + Math.random() * 2.5 });
    }
  }

  _share() {
    const txt = `Ticket Catcher: scored ${this._score} across ${this._wave} wave${this._wave === 1 ? '' : 's'} (best ${this._best})! 🎫`;
    try {
      if (navigator.share) navigator.share({ title: 'Ticket Catcher', text: txt }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; this.requestUpdate(); }, 2000);
  }

  _spawn() {
    const r = Math.random();
    let ticket;
    if (this._wave >= 2 && r < 0.1) {
      ticket = { kind: 'p1', label: 'P1', color: '#ef4444', points: 0, glow: '#f87171' };
    } else if (r < 0.2) {
      ticket = { kind: 'gold', label: 'VIP', color: '#facc15', points: 50, glow: '#fde047' };
    } else {
      const base = TICKET_TYPES[Math.floor(Math.random() * TICKET_TYPES.length)];
      ticket = { kind: 'normal', ...base };
    }
    const vy = 70 + this._wave * 13 + Math.random() * 38;
    this._tickets.push({
      ...ticket,
      x: 28 + Math.random() * (W - 56),
      y: -18,
      vy,
      w: 40,
      h: 24,
      rot: (Math.random() - 0.5) * 0.35,
      wobble: Math.random() * Math.PI * 2,
    });
  }

  _update(dt) {
    this._time += dt;
    this._announceUntil = Math.max(0, this._announceUntil - dt);
    this._waveFlash = Math.max(0, this._waveFlash - dt);
    this._missFlash = Math.max(0, this._missFlash - dt);
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.vy += 380 * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) this._particles.splice(i, 1);
    }
    for (let i = this._texts.length - 1; i >= 0; i--) {
      const t = this._texts[i];
      t.life -= dt;
      t.y -= 32 * dt;
      if (t.life <= 0) this._texts.splice(i, 1);
    }
    if (this._over || this._paused) return;

    // Paddle: keyboard takes over from pointer target while held.
    let keyMove = 0;
    if (this._keys.ArrowLeft) keyMove -= 1;
    if (this._keys.ArrowRight) keyMove += 1;
    if (keyMove !== 0) {
      this._targetX = null;
      this._px = Math.max(20, Math.min(W - 20, this._px + keyMove * 340 * dt));
    } else if (this._targetX != null) {
      const diff = this._targetX - this._px;
      this._px += Math.sign(diff) * Math.min(Math.abs(diff), 720 * dt);
    }
    this._px = Math.max(20, Math.min(W - 20, this._px));

    this._spawnTimer -= dt;
    if (this._spawnTimer <= 0) {
      this._spawn();
      const base = Math.max(0.36, 0.95 - this._wave * 0.07);
      this._spawnTimer = base * (0.75 + Math.random() * 0.5);
    }

    for (let i = this._tickets.length - 1; i >= 0; i--) {
      const t = this._tickets[i];
      t.y += t.vy * dt;
      t.x += Math.sin(this._time * 2.2 + t.wobble) * 9 * dt;
      if (t.y + t.h / 2 >= PADDLE_Y && t.y - t.h / 2 <= PADDLE_Y + 16 && Math.abs(t.x - this._px) <= PADDLE_HALF + 4) {
        this._tickets.splice(i, 1);
        this._catch(t);
        continue;
      }
      if (t.y > H + 20) {
        this._tickets.splice(i, 1);
        if (t.kind !== 'p1') {
          this._combo = 0;
          this._hearts = Math.max(0, this._hearts - 1);
          this._missFlash = 0.4;
          this._logText(Math.max(24, Math.min(W - 24, t.x)), 272, 'MISSED -1 ♥', '#fca5a5');
          playSfx('hit');
          if (this._hearts <= 0) this._end();
        }
      }
    }
  }

  _drawTicket(ctx, t) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.rot);
    // glow
    ctx.shadowColor = t.glow || t.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = t.color;
    this._roundRect(ctx, -t.w / 2, -t.h / 2, t.w, t.h, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    // folded corner
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.moveTo(t.w / 2 - 7, -t.h / 2);
    ctx.lineTo(t.w / 2, -t.h / 2 + 7);
    ctx.lineTo(t.w / 2 - 7, -t.h / 2 + 7);
    ctx.closePath();
    ctx.fill();
    // perforation notches
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(-t.w / 2, 0, 3, 0, Math.PI * 2);
    ctx.arc(t.w / 2, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    // label
    ctx.fillStyle = '#09090b';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.label, -1, 1);
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  _draw() {
    const c = (this.shadowRoot || this).querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const t = this._time;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, W, H);

    // faint 404 backdrop with subtle pulse
    ctx.fillStyle = this._missFlash > 0 ? 'rgba(127,29,29,0.55)' : '#0f172a';
    ctx.font = 'bold 84px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('404', W / 2, 168);
    ctx.fillStyle = 'rgba(148,163,184,0.1)';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('SERVICE DESK QUEUE', W / 2, 190);

    // grid + scanlines
    ctx.strokeStyle = 'rgba(56,189,248,0.07)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= W; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx + 0.5, 0);
      ctx.lineTo(gx + 0.5, H);
      ctx.stroke();
    }
    for (let gy = 0; gy <= H; gy += 40) {
      ctx.beginPath();
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(W, gy + 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let sy = 0; sy < H; sy += 4) ctx.fillRect(0, sy, W, 1);

    // wave-up sweep line
    if (this._waveFlash > 0) {
      const a = this._waveFlash / 0.5;
      ctx.fillStyle = `rgba(56,189,248,${0.18 * a})`;
      ctx.fillRect(0, 0, W, H);
    }

    // tickets
    for (const ticket of this._tickets) this._drawTicket(ctx, ticket);

    // particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // paddle / tray
    const px = this._px;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;
    const grad = ctx.createLinearGradient(0, PADDLE_Y, 0, PADDLE_Y + 14);
    grad.addColorStop(0, '#7dd3fc');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    this._roundRect(ctx, px - PADDLE_HALF, PADDLE_Y, PADDLE_HALF * 2, 13, 5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TRIAGE', px, PADDLE_Y + 9.5);
    // side rails
    ctx.strokeStyle = 'rgba(56,189,248,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, H - 2);
    ctx.lineTo(W, H - 2);
    ctx.stroke();

    // floating score text
    ctx.textAlign = 'center';
    for (const ft of this._texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 2));
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 14px monospace';
      ctx.fillText(ft.text, Math.max(40, Math.min(W - 40, ft.x)), ft.y);
    }
    ctx.globalAlpha = 1;

    // combo badge
    const mult = this._mult();
    if (this._combo >= 2 && !this._over) {
      ctx.fillStyle = mult > 1 ? '#fde047' : '#94a3b8';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`COMBO x${this._combo}`, 10, 20);
      if (mult > 1) {
        ctx.fillStyle = '#fde047';
        ctx.textAlign = 'right';
        ctx.fillText(`SCORE x${mult}`, W - 10, 20);
      }
    }

    // announcement
    if (this._announceUntil > 0 && !this._over) {
      ctx.globalAlpha = Math.min(1, this._announceUntil * 1.6);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this._announce, W / 2, 92);
      ctx.globalAlpha = 1;
    }

    if (this._paused && !this._over) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, 145);
      ctx.font = '12px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Press P or Space to resume', W / 2, 168);
    }

    if (this._over) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('QUEUE OVERFLOW', W / 2, 142);
      ctx.fillStyle = '#fff';
      ctx.font = '13px monospace';
      ctx.fillText(`Score ${this._score} · Wave ${this._wave}`, W / 2, 166);
    }
  }

  _loop(ts) {
    if (!this.isConnected) return;
    if (!this._last) this._last = ts;
    const dt = Math.min(0.05, Math.max(0, (ts - this._last) / 1000));
    this._last = ts;
    this._update(dt);
    this._draw();
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#09090b;color:#f8fafc;border-radius:14px;border:1px solid #27272a;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;font-size:12px;flex-wrap:wrap;">
          <span>SCORE: <b style="color:#4ade80;">${this._score}</b></span>
          <span>WAVE: <b style="color:#38bdf8;">${this._wave}</b></span>
          <span>BEST: <b>${this._best}</b></span>
          <span title="Hearts remaining">${'❤️'.repeat(this._hearts)}${'🖤'.repeat(3 - this._hearts)}</span>
        </div>
        <div style="position:relative;border-radius:8px;overflow:hidden;border:1px solid #27272a;background:#050507;">
          <canvas width="${W}" height="${H}" @pointermove=${(e) => this._movePointer(e)} @pointerdown=${(e) => this._movePointer(e)} style="width:100%;display:block;cursor:ew-resize;touch-action:none;"></canvas>
          ${this._over ? html`
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:18px;gap:6px;">
              <div style="font-size:12px;color:#cbd5e1;">Best: <b>${this._best}</b>${this._score >= this._best && this._score > 0 ? ' · NEW BEST! 🏆' : ''}</div>
              <div style="display:flex;gap:8px;">
                <button @click=${() => this._reset()} style="padding:7px 14px;border:0;border-radius:6px;background:#22c55e;color:#052e16;font-weight:700;cursor:pointer;font-family:monospace;">Play Again</button>
                <button @click=${() => this._share()} style="padding:7px 14px;border:1px solid #475569;border-radius:6px;background:#1e293b;color:#fff;cursor:pointer;font-family:monospace;">${this._copied ? 'Copied!' : 'Share'}</button>
              </div>
            </div>
          ` : ''}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:6px;flex-wrap:wrap;">
          <div style="font-size:10px;color:#94a3b8;line-height:1.5;">
            Move mouse, touch, or ← / → to catch tickets. P/Space pause · R restart.<br/>
            Green/blue/teal +10 · Purple PRB +15 · Gold VIP +50 · Red P1 outage −1 ♥ · 5 catches = score multiplier.
          </div>
          <div style="display:flex;gap:5px;">
            <button @click=${() => this._togglePause()} style="padding:4px 8px;border:1px solid #334155;border-radius:6px;background:#18181b;color:#e5e7eb;cursor:pointer;font-family:monospace;">${this._paused ? '▶' : '⏸'}</button>
            <button @click=${() => this._toggleMute()} title="Mute sound" style="padding:4px 7px;border:1px solid #334155;border-radius:6px;background:#18181b;color:#fff;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._reset()} style="padding:4px 10px;border-radius:6px;border:0;background:#22c55e;color:#000;font-weight:700;cursor:pointer;font-family:monospace;">Restart</button>
          </div>
        </div>
        <aiux-credit author="Aleksandra Kovalchuk" url="https://www.linkedin.com/posts/aleksandra-kovalchuk_when-i-first-started-working-with-servicenow-share-7502825408984170496-c8Fn/"></aiux-credit>
      </div>
    `;
  }
}
