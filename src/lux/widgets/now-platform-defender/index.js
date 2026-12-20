import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const SYSTEMS = ['SAP', 'Redshift', 'Workday', 'Jira', 'Snowflake'];
const W = 400;
const H = 260;
const BEST_KEY = 'aiux_platform_defender_best';
const PLAYER_X = 58;

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

@customElement('aiux-now-platform-defender')
@name('Now Platform Defender')
@description('Side-scrolling neon-green arcade shooter connecting enterprise systems with Otto power-ups, Web Audio SFX, particles, and high scores.')
export default class NowPlatformDefenderWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _shield: { type: Number, state: true },
    _over: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`
    :host { display: block; }
    @keyframes flicker { 0%,100% { opacity: .55; } 50% { opacity: .85; } }
  `;

  constructor() {
    super();
    this._best = 0;
    try { this._best = Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch { /* storage unavailable */ }
    this._muted = isMuted();
    this._score = 0;
    this._shield = 3;
    this._over = false;
    this._py = 130;
    this._keys = {};
    this._shots = [];
    this._objs = [];
    this._particles = [];
    this._stars = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 97) % W, y: (i * 53) % H, s: 0.4 + ((i * 7) % 10) / 10, z: 8 + (i % 5) * 10,
    }));
    this._time = 0;
    this._last = 0;
    this._spawnClock = 0;
    this._cool = 0;
    this._shake = 0;
    this._raf = null;
    this._onKey = (e) => {
      const target = e.composedPath && e.composedPath()[0];
      const tag = target && target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return;
      const codes = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyS'];
      if (!codes.includes(e.code)) return;
      if (e.code === 'Space') e.preventDefault();
      else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (this._over) {
        if (e.type === 'keydown' && (e.code === 'Space' || e.code === 'Enter')) this._reset();
        return;
      }
      this._keys[e.code] = e.type === 'keydown';
      if (e.type === 'keydown' && e.code === 'Space') this._fire();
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
    this._raf = null;
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('keyup', this._onKey);
  }

  firstUpdated() { this._reset(); }

  _reset() {
    cancelAnimationFrame(this._raf);
    this._score = 0;
    this._shield = 3;
    this._over = false;
    this._py = 130;
    this._keys = {};
    this._shots = [];
    this._objs = [];
    this._particles = [];
    this._time = 0;
    this._last = 0;
    this._spawnClock = 0;
    this._cool = 0;
    this._shake = 0;
    playSfx('blip');
    this._loop(performance.now());
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _fire() {
    if (this._over || this._cool > 0) return;
    this._cool = 0.15;
    this._shots.push({ x: 68, y: this._py });
    playSfx('shoot');
  }

  _burst(x, y, color, count = 9, power = 160) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.3 + Math.random() * 0.8);
      this._particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.25, max: 0.7, color, size: 1.6 + Math.random() * 2.4 });
    }
  }

  _die() {
    this._over = true;
    this._shake = 0.35;
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem(BEST_KEY, String(this._best)); } catch { /* storage unavailable */ }
    }
    playSfx('gameover');
  }

  _spawn() {
    const r = Math.random();
    const kind = r < 0.18 ? 'otto' : r < 0.55 ? 'sys' : 'bug';
    const label = kind === 'otto' ? 'OTTO' : kind === 'sys' ? SYSTEMS[Math.floor(Math.random() * SYSTEMS.length)] : 'SILO';
    const baseY = 32 + Math.random() * 190;
    this._objs.push({
      x: W + 38, baseY, y: baseY,
      speed: (kind === 'bug' ? 102 : kind === 'sys' ? 84 : 72) + Math.random() * 34 + this._score * 0.025,
      kind, label, phase: Math.random() * Math.PI * 2, amp: kind === 'bug' ? 7 : 4,
    });
  }

  _loop(ts) {
    const c = this.querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const now = typeof ts === 'number' && ts > 0 ? ts : performance.now();
    if (!this._last) this._last = now;
    const dt = Math.min(0.05, Math.max(0, (now - this._last) / 1000));
    this._last = now;
    this._time += dt;
    this._shake = Math.max(0, this._shake - dt);

    if (!this._over) {
      this._cool = Math.max(0, this._cool - dt);
      if (this._keys.ArrowUp || this._keys.KeyW) this._py -= 195 * dt;
      if (this._keys.ArrowDown || this._keys.KeyS) this._py += 195 * dt;
      this._py = Math.max(24, Math.min(H - 24, this._py));
      if (this._keys.Space) this._fire();

      this._spawnClock += dt;
      const interval = Math.max(0.44, 0.98 - this._score * 0.00035);
      if (this._spawnClock >= interval) {
        this._spawnClock = 0;
        this._spawn();
      }

      for (let i = this._shots.length - 1; i >= 0; i--) {
        this._shots[i].x += 430 * dt;
        if (this._shots[i].x > W + 12) this._shots.splice(i, 1);
      }

      for (let i = this._objs.length - 1; i >= 0; i--) {
        const o = this._objs[i];
        o.x -= o.speed * dt;
        o.y = o.baseY + Math.sin(this._time * 3.1 + o.phase) * o.amp;
        // Collision with ship
        if (Math.abs(o.x - PLAYER_X) < 26 && Math.abs(o.y - this._py) < 20) {
          if (o.kind === 'bug') {
            this._shield = Math.max(0, this._shield - 1);
            this._shake = 0.25;
            this._burst(o.x, o.y, '#f87171', 14, 200);
            playSfx('hit');
            this._objs.splice(i, 1);
            if (this._shield === 0) { this._die(); break; }
          } else if (o.kind === 'otto') {
            this._score += 30;
            this._shield = Math.min(3, this._shield + 1);
            this._burst(o.x, o.y, '#fde047', 16, 190);
            playSfx('win');
            this._objs.splice(i, 1);
          } else {
            this._score += 15;
            this._burst(o.x, o.y, '#4ade80', 12, 170);
            playSfx('score');
            this._objs.splice(i, 1);
          }
          continue;
        }
        // Shot collision with bugs
        if (o.kind === 'bug') {
          const hit = this._shots.findIndex((s) => Math.abs(s.x - o.x) < 20 && Math.abs(s.y - o.y) < 16);
          if (hit >= 0) {
            this._shots.splice(hit, 1);
            this._burst(o.x, o.y, '#fb7185', 12, 190);
            this._objs.splice(i, 1);
            this._score += 20;
            playSfx('score');
            continue;
          }
        }
        if (o.x < -44) this._objs.splice(i, 1);
      }
    }

    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      if (p.life <= 0) { this._particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }

    // --- draw ---
    ctx.save();
    if (this._shake > 0) {
      ctx.translate((Math.random() - 0.5) * 7 * this._shake, (Math.random() - 0.5) * 7 * this._shake);
    }
    ctx.fillStyle = '#03120c';
    ctx.fillRect(-10, -10, W + 20, H + 20);

    // parallax starfield
    for (const s of this._stars) {
      const sx = ((s.x - this._time * s.z) % W + W) % W;
      ctx.fillStyle = `rgba(134,239,172,${0.12 + s.s * 0.22})`;
      ctx.fillRect(sx, s.y, s.s * 1.6, s.s * 1.6);
    }

    // scrolling grid
    ctx.strokeStyle = 'rgba(34,197,94,0.11)';
    ctx.lineWidth = 1;
    const off = (this._time * 46) % 44;
    for (let x = -off; x < W + 44; x += 44) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(34,197,94,0.06)';
    for (let y = 0; y <= H; y += 34) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // horizon glow
    const glow = ctx.createLinearGradient(0, 0, 0, H);
    glow.addColorStop(0, 'rgba(34,197,94,0.10)');
    glow.addColorStop(0.15, 'rgba(34,197,94,0)');
    glow.addColorStop(0.85, 'rgba(34,197,94,0)');
    glow.addColorStop(1, 'rgba(34,197,94,0.10)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // shots
    ctx.shadowColor = '#a7f3d0';
    ctx.shadowBlur = 10;
    for (const s of this._shots) {
      ctx.fillStyle = '#d1fae5';
      ctx.fillRect(s.x - 9, s.y - 1.6, 16, 3.2);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(s.x - 13, s.y - 0.8, 8, 1.6);
    }
    ctx.shadowBlur = 0;

    // player ship
    this._drawShip(ctx);

    // entities
    for (const o of this._objs) {
      if (o.kind === 'bug') {
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#450a0a';
        rr(ctx, o.x - 25, o.y - 11, 50, 22, 6); ctx.fill();
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.6;
        rr(ctx, o.x - 25, o.y - 11, 50, 22, 6); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ ' + o.label, o.x, o.y + 3.2);
      } else if (o.kind === 'otto') {
        const pulse = 0.65 + 0.35 * Math.sin(this._time * 7 + o.phase);
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 12 * pulse + 4;
        ctx.fillStyle = '#713f12';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + this._time;
          const px = o.x + Math.cos(a) * 24;
          const py = o.y + Math.sin(a) * 12;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fef9c3';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(o.label, o.x, o.y + 3.2);
      } else {
        ctx.shadowColor = '#22c55e';
        ctx.shadowBlur = 7;
        ctx.fillStyle = '#052e16';
        rr(ctx, o.x - 25, o.y - 10, 50, 20, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(74,222,128,0.85)';
        ctx.lineWidth = 1.3;
        rr(ctx, o.x - 25, o.y - 10, 50, 20, 10); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(o.label, o.x, o.y + 3.2);
      }
    }

    if (this._over) {
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PLATFORM OFFLINE', W / 2, H / 2 - 6);
      ctx.fillStyle = '#86efac';
      ctx.font = '12px monospace';
      ctx.fillText(`SCORE ${this._score} · BEST ${this._best}`, W / 2, H / 2 + 14);
    }
    ctx.restore();

    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  _drawShip(ctx) {
    const y = this._py;
    ctx.save();
    ctx.translate(PLAYER_X, y);
    const flame = 7 + Math.sin(this._time * 28) * 3;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    // engine flame
    const fg = ctx.createLinearGradient(-14 - flame, 0, -14, 0);
    fg.addColorStop(0, 'rgba(56,189,248,0)');
    fg.addColorStop(1, 'rgba(125,211,252,0.95)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-14 - flame, 0);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
    // hull
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(2, -10);
    ctx.lineTo(-13, -7);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-13, 7);
    ctx.lineTo(2, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#dcfce7';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // cockpit
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(3, 0, 7, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(5, -1, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // wing accent
    ctx.strokeStyle = 'rgba(2,6,23,0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -5); ctx.lineTo(4, -6);
    ctx.stroke();
    ctx.restore();
  }

  render() {
    return html`
      <div style="max-width:460px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#03120c,#020a06);color:#86efac;border-radius:16px;border:1px solid #065f46;box-shadow:0 18px 40px rgba(0,0,0,.45);font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:14px;font-weight:800;letter-spacing:.5px;color:#d1fae5;">NOW PLATFORM DEFENDER</div>
            <div style="font-size:9px;color:#34d399;letter-spacing:.7px;">CONNECT SYSTEMS · STOP SILOS · CATCH OTTO</div>
          </div>
          <div style="display:flex;gap:4px;align-items:center;">
            <button aria-label="${this._muted ? 'Unmute' : 'Mute'} sound" title="${this._muted ? 'Unmute' : 'Mute'}" @click=${() => this._toggleMute()} style="padding:4px 7px;border-radius:6px;border:1px solid #065f46;background:#022c22;color:#bbf7d0;font-size:12px;cursor:pointer;font-family:inherit;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._reset()} style="padding:4px 10px;border-radius:6px;border:0;background:#22c55e;color:#052e16;font-weight:800;font-size:11px;cursor:pointer;font-family:inherit;">Restart</button>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding:7px 10px;background:#021a10;border:1px solid #064e3b;border-radius:9px;font-size:12px;">
          <span>SCORE <b style="color:#4ade80;font-size:15px;">${this._score}</b></span>
          <span style="color:#34d399;font-size:10px;">BEST ${this._best}</span>
          <span aria-label="${this._shield} shields">${'🛡️'.repeat(this._shield)}${'▫️'.repeat(3 - this._shield)}</span>
        </div>

        <div style="position:relative;line-height:0;">
          <canvas width="${W}" height="${H}"
            @pointermove=${(e) => { const r = e.currentTarget.getBoundingClientRect(); this._py = Math.max(24, Math.min(H - 24, ((e.clientY - r.top) / r.height) * H)); }}
            @pointerdown=${(e) => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); this._py = Math.max(24, Math.min(H - 24, ((e.clientY - r.top) / r.height) * H)); this._fire(); }}
            style="width:100%;display:block;border-radius:10px;border:1px solid #065f46;cursor:crosshair;touch-action:none;background:#03120c;"></canvas>
          <div style="position:absolute;inset:0;pointer-events:none;border-radius:10px;background:repeating-linear-gradient(0deg,rgba(0,0,0,.16) 0px,rgba(0,0,0,.16) 1px,transparent 1px,transparent 3px);animation:flicker 4s infinite;"></div>
          ${this._over ? html`
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(2,10,6,.72);border-radius:10px;line-height:1.2;text-align:center;padding:16px;">
              <div style="font-size:19px;font-weight:900;color:#4ade80;letter-spacing:1px;">PLATFORM OFFLINE</div>
              <div style="font-size:12px;color:#d1fae5;">Score <b style="color:#86efac;">${this._score}</b> · Best <b>${this._best}</b></div>
              <div style="font-size:10px;color:#6ee7b7;">${this._best === this._score && this._score > 0 ? 'New high score!' : 'SILOs drained your shield.'}</div>
              <button @click=${() => this._reset()} style="margin-top:4px;padding:8px 18px;border-radius:8px;border:0;background:#22c55e;color:#052e16;font-weight:800;cursor:pointer;font-size:13px;font-family:inherit;">Restart</button>
              <div style="font-size:9px;color:#6ee7b7;">or press Space</div>
            </div>
          ` : ''}
        </div>
        <div style="font-size:10px;line-height:1.5;color:#6ee7b7;margin-top:8px;">
          Move mouse / ↑↓ or W/S · Hold Space or click to fire · Collect <b style="color:#86efac;">SAP, Redshift, Workday, Jira, Snowflake</b> for points · Grab <b style="color:#fde047;">OTTO</b> to repair a shield · Shoot <b style="color:#f87171;">SILO</b> bugs before they hit you.
        </div>
        <aiux-credit author="Gary Kenyon-Leigh" url="https://www.linkedin.com/posts/garykenyon-leigh_servicenow-servicenowdev-aiux-ugcPost-7508123270680866817--GRR/"></aiux-credit>
      </div>
    `;
  }
}
