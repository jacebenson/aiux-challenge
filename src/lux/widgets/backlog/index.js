import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 320, H = 180, GROUND = 160, PW = 14, PH = 26, PX = 104;
const BEST_KEY = 'jsn_backlog_best';

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch { return 0; }
}

@customElement('aiux-backlog')
@name('Backlog')
@description('LIMBO-inspired monochrome silhouette platformer outrunning a giant SLA clock.')
export default class BacklogWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _alive: { type: Boolean, state: true },
    _paused: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
    _status: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._best = loadBest();
    this._muted = isMuted();
    this._reset();
  }

  _reset() {
    this._score = 0;
    this._alive = true;
    this._paused = false;
    this._status = 'RUNNING';
    this._py = GROUND; // feet position
    this._vy = 0;
    this._grounded = true;
    this._clockAngle = 0;
    this._speed = 3.2;
    this._particles = [];
    this._shake = 0;
    this._dist = 0;
    this._crates = [
      { x: 270, w: 18, h: 22 },
      { x: 410, w: 24, h: 30 },
    ];
    this._far = 440;
  }

  connectedCallback() {
    super.connectedCallback();
    this._onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        if (!this._alive) { this._reset(); this._emit(); playSfx('score'); return; }
        if (this._paused) { this._paused = false; this._status = 'RUNNING'; return; }
        this._jump();
      } else if (e.key === 'r' || e.key === 'R') {
        this._reset();
      } else if (e.key === 'p' || e.key === 'P') {
        if (this._alive) this._togglePause();
      }
    };
    window.addEventListener('keydown', this._onKey);
    this._timer = setInterval(() => this._tick(), 33);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  _emit() {
    this.requestUpdate?.();
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _togglePause() {
    if (!this._alive) return;
    this._paused = !this._paused;
    this._status = this._paused ? 'PAUSED' : 'RUNNING';
  }

  _jump() {
    if (!this._alive) { this._reset(); playSfx('score'); return; }
    if (this._paused) return;
    if (this._grounded) {
      this._vy = -10.4;
      this._grounded = false;
      playSfx('blip');
      this._puff(8);
    }
  }

  _puff(n) {
    for (let i = 0; i < n; i++) {
      this._particles.push({
        x: PX + PW / 2 + (Math.random() - 0.5) * 8,
        y: GROUND - 2,
        vx: (-1 - Math.random() * 2.4),
        vy: (-Math.random() * 1.6),
        life: 16 + Math.random() * 8,
        size: 1 + Math.random() * 1.5,
      });
    }
  }

  _die() {
    if (!this._alive) return;
    this._alive = false;
    this._status = 'SLA BREACHED';
    this._shake = 10;
    this._puff(18);
    playSfx('hit');
    setTimeout(() => playSfx('gameover'), 90);
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem(BEST_KEY, String(this._best)); } catch { /* storage unavailable */ }
    }
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (this._alive && !this._paused) {
      this._score += 1;
      this._dist += this._speed;
      this._speed = Math.min(6.2, 3.2 + this._score / 900);
      if (this._score > this._best) this._best = this._score;
      this._clockAngle += 0.045 + this._speed * 0.006;
      // physics
      this._vy += 0.62;
      this._py += this._vy;
      if (this._py >= GROUND) {
        if (!this._grounded) { this._grounded = true; this._puff(5); }
        this._py = GROUND;
        this._vy = 0;
      }
      // obstacles
      for (const c of this._crates) {
        c.x -= this._speed;
        if (c.x + c.w < -20) {
          const gap = 110 + Math.random() * 120 + this._speed * 8;
          c.x = this._far + gap;
          this._far = c.x + c.w;
          c.w = 16 + Math.random() * 10;
          c.h = 18 + Math.random() * 18;
          continue;
        }
        const overlapX = PX + PW > c.x + 3 && PX < c.x + c.w - 2;
        const overlapY = this._py > GROUND - c.h + 3;
        if (overlapX && overlapY) this._die();
      }
    }
    for (const p of this._particles) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 1;
    }
    this._particles = this._particles.filter(p => p.life > 0);
    if (this._shake > 0) this._shake -= 1;

    this._draw(ctx);
    this._emit();
  }

  _draw(ctx) {
    ctx.save();
    if (this._shake > 0) ctx.translate((Math.random() - 0.5) * this._shake * 0.6, (Math.random() - 0.5) * this._shake * 0.4);

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#6b7280');
    sky.addColorStop(0.55, '#3f3f46');
    sky.addColorStop(1, '#18181b');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    // drifting fog bands
    const fogT = this._dist * 0.015;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(228,228,231,${0.05 - i * 0.012})`;
      const fx = ((fogT * (0.4 + i * 0.25) + i * 130) % (W + 160)) - 160;
      ctx.beginPath(); ctx.ellipse(fx + 80, 60 + i * 28, 90, 10, 0, 0, Math.PI * 2); ctx.fill();
    }

    // parallax city / backlog silhouettes
    ctx.fillStyle = '#18181b';
    const par = (this._dist * 0.12) % 80;
    for (let i = -1; i < 6; i++) {
      const bx = i * 80 - par;
      const bh = 28 + ((i + 7) % 4) * 12;
      ctx.fillRect(bx + 6, GROUND - bh, 26, bh);
      ctx.fillRect(bx + 42, GROUND - bh - 10, 18, bh + 10);
    }

    // Giant looming SLA clock silhouette on the left
    const clockGlow = 0.35 + Math.sin(Date.now() / 260) * 0.12;
    ctx.fillStyle = `rgba(239,68,68,${clockGlow})`;
    ctx.beginPath(); ctx.arc(24, 106, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath(); ctx.arc(24, 106, 54, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a1a1aa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(24, 106, 45, 0, Math.PI * 2); ctx.stroke();
    for (let t = 0; t < 12; t++) {
      const a = (t / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(24 + Math.cos(a) * 38, 106 + Math.sin(a) * 38);
      ctx.lineTo(24 + Math.cos(a) * 43, 106 + Math.sin(a) * 43);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(24, 106); ctx.lineTo(24 + Math.cos(this._clockAngle) * 28, 106 + Math.sin(this._clockAngle) * 28); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(24, 106); ctx.lineTo(24 + Math.cos(this._clockAngle * 1.8) * 36, 106 + Math.sin(this._clockAngle * 1.8) * 36); ctx.stroke();

    // ground
    ctx.fillStyle = '#09090b'; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#27272a';
    const groundPar = (this._dist * 1.1) % 40;
    for (let i = -1; i < 10; i++) ctx.fillRect(i * 40 - groundPar, GROUND + 5, 18, 2);

    // backlog crates (with slats)
    for (const c of this._crates) {
      const cy = GROUND - c.h;
      ctx.fillStyle = '#000';
      ctx.fillRect(c.x, cy, c.w, c.h);
      ctx.strokeStyle = '#3f3f46'; ctx.lineWidth = 1;
      ctx.strokeRect(c.x + 0.5, cy + 0.5, c.w - 1, c.h - 1);
      ctx.beginPath();
      ctx.moveTo(c.x + 2, cy + c.h / 2);
      ctx.lineTo(c.x + c.w - 2, cy + c.h / 2);
      ctx.moveTo(c.x + c.w / 2, cy + 2);
      ctx.lineTo(c.x + c.w / 2, cy + c.h - 2);
      ctx.stroke();
    }

    // particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life / 24);
      ctx.fillStyle = '#e4e4e7';
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // LIMBO runner silhouette with glowing white eyes
    const runT = Date.now() / 90;
    const bob = this._grounded ? Math.sin(runT) * 1.2 : 0;
    const feet = this._py;
    const lean = this._grounded ? 0 : (this._vy < 0 ? -0.12 : 0.12);
    ctx.save();
    ctx.translate(PX + PW / 2, feet + bob);
    ctx.rotate(lean);
    ctx.fillStyle = '#000';
    // legs
    const legSwing = this._grounded ? Math.sin(runT) * 4 : 2;
    ctx.fillRect(-5, -9, 4, 11 + legSwing * 0.3);
    ctx.fillRect(1, -9, 4, 11 - legSwing * 0.3);
    // torso
    ctx.fillRect(-6, -21, 12, 13);
    // head
    ctx.beginPath(); ctx.arc(0, -27, 6.5, 0, Math.PI * 2); ctx.fill();
    // arms
    ctx.fillRect(-9, -19, 4, 8 + (this._grounded ? -legSwing * 0.4 : -3));
    ctx.fillRect(5, -19, 4, 8 - (this._grounded ? -legSwing * 0.4 : -3));
    // glowing eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(2, -29, 2, 2);
    ctx.fillRect(5, -29, 2, 2);
    ctx.restore();

    // state overlays
    if (this._paused && this._alive) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e4e4e7'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, 86);
      ctx.font = '10px monospace'; ctx.fillStyle = '#a1a1aa';
      ctx.fillText('Press P or Space to resume', W / 2, 104);
    }
    if (!this._alive) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 14px monospace';
      ctx.fillText('SLA BREACHED', W / 2, 80);
      ctx.fillStyle = '#e4e4e7'; ctx.font = '11px monospace';
      ctx.fillText(`DIST ${this._score}m   BEST ${this._best}m`, W / 2, 100);
      ctx.fillStyle = '#a1a1aa'; ctx.font = '10px monospace';
      ctx.fillText('SPACE / CLICK TO RETRY', W / 2, 122);
    }
    ctx.restore();
  }

  render() {
    return html`
      <div style="max-width:420px;box-sizing:border-box;margin:0 auto;padding:16px;background:#09090b;color:#e4e4e7;border-radius:14px;border:1px solid #27272a;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;gap:6px;">
          <strong>⏱️ Backlog</strong>
          <span style="color:#a1a1aa;">DIST: ${this._score}m | BEST: ${this._best}m</span>
          <span style="display:flex;gap:4px;">
            <button @click=${() => this._togglePause()} ?disabled=${!this._alive} aria-label="Pause" title="Pause (P)" style="padding:3px 7px;border:1px solid #3f3f46;border-radius:6px;background:#18181b;color:#e4e4e7;cursor:pointer;font-size:11px;">${this._paused ? '▶' : '⏸'}</button>
            <button @click=${() => this._toggleMute()} aria-label="Toggle sound" title="Toggle sound" style="padding:3px 7px;border:1px solid #3f3f46;border-radius:6px;background:#18181b;color:#e4e4e7;cursor:pointer;font-size:11px;">${this._muted ? '🔇' : '🔊'}</button>
          </span>
        </div>
        <canvas @click=${() => { if (this._alive) this._jump(); else { this._reset(); playSfx('score'); } }} width="${W}" height="${H}" style="width:100%;border-radius:8px;border:1px solid #3f3f46;display:block;cursor:pointer;"></canvas>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px;">
          <span style="font-size:11px;color:#a1a1aa;">Space / ↑ / Click to jump · P pause · R restart</span>
          <button @click=${() => { if (!this._alive) { this._reset(); playSfx('score'); } else { this._jump(); } }} style="padding:6px 14px;border:0;border-radius:6px;background:#e4e4e7;color:#09090b;font-weight:700;cursor:pointer;">${this._alive ? 'JUMP' : 'RETRY'}</button>
        </div>
        <aiux-credit author="Douglas Borges" url="https://www.linkedin.com/posts/douglasmborges_servicenow-luxframework-aiux-ugcPost-7523921923773263873-3DfY/"></aiux-credit>
      </div>
    `;
  }
}
