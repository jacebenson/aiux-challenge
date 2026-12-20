import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import {
  QueueDefenderEngine,
  W,
  H,
  SLA_Y,
  PLAYER_Y,
  BOSS_EVERY,
} from './engine.js';
const { name, description } = decorators;

const BEST_KEY = 'aiux-queue-defender-best';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeBest(v) {
  try {
    window.localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* storage unavailable */
  }
}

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

@customElement('aiux-queue-defender')
@name('Queue Defender')
@description('Space Invaders inside EmployeeWorks: #Otto shoots descending P1/P2/P3 tickets above the red SLA line, with Major Incident boss waves, Web Audio SFX, mute, shields and restart overlay.')
export default class QueueDefenderWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _wave: { type: Number, state: true },
    _shields: { type: Number, state: true },
    _best: { type: Number, state: true },
    _screen: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._engine = new QueueDefenderEngine();
    this._keys = {};
    this._touch = { left: false, right: false, fire: false };
    this._fx = [];
    this._floats = [];
    this._banner = null;
    this._shake = 0;
    this._last = 0;
    this._muted = isMuted();
    this._best = readBest();
    this._screen = 'ready';
    this._syncHud(true);

    this._onKeyDown = (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = e.key;
      if (k === 'm' || k === 'M') {
        this._toggleMute();
        return;
      }
      if (k === 'r' || k === 'R') {
        this._start();
        return;
      }
      if (k === 'Enter') {
        e.preventDefault();
        if (this._engine.status !== 'running') this._start();
        return;
      }
      if (k === ' ' || k === 'Spacebar') e.preventDefault();
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) e.preventDefault();
      this._keys[k] = true;
      this._keys[k.toLowerCase()] = true;
    };
    this._onKeyUp = (e) => {
      this._keys[e.key] = false;
      this._keys[e.key.toLowerCase()] = false;
    };
    this._onPointerUp = () => {
      this._touch.left = this._touch.right = this._touch.fire = false;
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('blur', this._onPointerUp);
    this._muted = isMuted();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('blur', this._onPointerUp);
    cancelAnimationFrame(this._raf);
  }

  _input() {
    const k = this._keys;
    return {
      left: k.ArrowLeft || k.a || k.A || this._touch.left,
      right: k.ArrowRight || k.d || k.D || this._touch.right,
      fire: k[' '] || k.Spacebar || this._touch.fire,
    };
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _start() {
    this._engine.start();
    this._fx = [];
    this._floats = [];
    this._banner = null;
    this._shake = 0;
    this._keys = {};
    this._touch = { left: false, right: false, fire: false };
    playSfx('blip');
    this._syncHud(true);
    this._draw();
  }

  _syncHud(force = false) {
    const e = this._engine;
    if (force || this._score !== e.score) this._score = e.score;
    if (force || this._wave !== e.wave) this._wave = e.wave;
    if (force || this._shields !== e.shields) this._shields = e.shields;
    if (force || this._screen !== e.status) this._screen = e.status;
  }

  _burst(x, y, color, count = 10, speed = 90) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 25 + Math.random() * speed;
      this._fx.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.4,
        max: 0.75,
        size: 1.5 + Math.random() * 2.5,
        color,
      });
    }
  }

  _processEvents(events) {
    const e = this._engine;
    for (const ev of events) {
      if (ev.type === 'shoot') {
        playSfx('shoot');
      } else if (ev.type === 'hit') {
        playSfx('blip');
        this._burst(ev.x, ev.y, '#fef08a', 4, 45);
      } else if (ev.type === 'kill') {
        playSfx(ev.boss ? 'win' : 'score');
        const color = ev.boss ? '#fca5a5' : ev.tier === 'P1' ? '#f87171' : ev.tier === 'P2' ? '#fdba74' : '#fde047';
        this._burst(ev.x, ev.y, color, ev.boss ? 34 : 12, ev.boss ? 150 : 95);
        this._floats.push({ x: ev.x, y: ev.y - 12, text: `+${ev.points}`, life: 0.9, color: ev.boss ? '#fecaca' : '#bbf7d0' });
        if (ev.boss) {
          this._shake = 10;
        }
      } else if (ev.type === 'bossShoot') {
        playSfx('blip');
      } else if (ev.type === 'hurt') {
        playSfx('hit');
        this._shake = 9;
        this._burst(e.playerX, PLAYER_Y - 6, '#38bdf8', 14, 120);
      } else if (ev.type === 'waveclear') {
        playSfx('score');
        this._banner = { text: `WAVE ${ev.wave} CLEAR!  +${ev.bonus}`, life: 1.2, color: '#86efac' };
      } else if (ev.type === 'wave') {
        playSfx('blip');
        this._banner = {
          text: ev.wave % BOSS_EVERY === 0 ? `⚠ WAVE ${ev.wave}: MAJOR INCIDENT` : `WAVE ${ev.wave}`,
          life: 1.2,
          color: ev.wave % BOSS_EVERY === 0 ? '#fca5a5' : '#7dd3fc',
        };
      } else if (ev.type === 'gameover') {
        playSfx('gameover');
        if (this._engine.score > this._best) {
          this._best = this._engine.score;
          writeBest(this._best);
        }
        this._shake = 8;
      }
    }
  }

  _loop(ts) {
    if (!this.isConnected) return;
    const dt = this._last ? clamp((ts - this._last) / 1000, 0, 0.05) : 0;
    this._last = ts;
    const e = this._engine;
    if (e.status === 'running') {
      e.update(dt, this._input());
      const events = e.drainEvents();
      if (events.length) this._processEvents(events);
    }
    this._syncHud();
    for (const p of this._fx) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 140 * dt;
    }
    this._fx = this._fx.filter((p) => p.life > 0);
    for (const f of this._floats) {
      f.life -= dt;
      f.y -= 28 * dt;
    }
    this._floats = this._floats.filter((f) => f.life > 0);
    if (this._banner) {
      this._banner.life -= dt;
      if (this._banner.life <= 0) this._banner = null;
    }
    if (this._shake > 0) this._shake = Math.max(0, this._shake - dt * 30);
    this._draw(ts / 1000);
    this._raf = requestAnimationFrame(this._loop);
  }

  _press(dir, on) {
    this._touch[dir] = on;
  }

  _draw(now = 0) {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    const e = this._engine;
    const t = now || 0;

    // Backdrop.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.6, '#0b1120');
    bg.addColorStop(1, '#111c34');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Perspective floor grid.
    ctx.strokeStyle = 'rgba(56,189,248,0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= W; gx += 38) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (let gy = 20; gy < H; gy += 24) {
      ctx.beginPath();
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(W, gy + 0.5);
      ctx.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const sx = (i * 83 + 17) % W;
      const sy = (i * 47 + 5) % 150;
      ctx.fillStyle = `rgba(125,211,252,${0.1 + 0.12 * Math.sin(t * 2 + i)})`;
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }

    const nearSla = e.invaders.some((i) => !i.boss && i.y > SLA_Y - 42);
    const pulse = 0.55 + 0.35 * Math.sin(t * (nearSla ? 9 : 3));

    ctx.save();
    if (this._shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
    }

    // Red SLA line.
    ctx.save();
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = nearSla ? 16 : 8;
    ctx.strokeStyle = `rgba(239,68,68,${nearSla ? 0.65 + pulse * 0.35 : 0.75})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 5]);
    ctx.lineDashOffset = -t * (nearSla ? 40 : 14);
    ctx.beginPath();
    ctx.moveTo(0, SLA_Y + 2);
    ctx.lineTo(W, SLA_Y + 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.fillStyle = 'rgba(127,29,29,0.65)';
    rr(ctx, W - 42, SLA_Y + 6, 34, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SLA', W - 25, SLA_Y + 15);

    // Tickets & boss.
    for (const inv of e.invaders) {
      if (inv.boss) {
        this._drawBoss(ctx, inv, t);
        continue;
      }
      const x = inv.x;
      const y = inv.y;
      const color = inv.tier === 'P1' ? '#ef4444' : inv.tier === 'P2' ? '#f97316' : '#eab308';
      const light = inv.tier === 'P1' ? '#fca5a5' : inv.tier === 'P2' ? '#fdba74' : '#fde047';
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = color;
      ctx.shadowBlur = 6 + Math.sin(t * 5 + x) * 2;
      ctx.fillStyle = inv.flash > 0 ? '#ffffff' : color;
      rr(ctx, -17, -10, 34, 20, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Ticket header strip & notches.
      ctx.fillStyle = inv.flash > 0 ? '#ffffff' : light;
      rr(ctx, -17, -10, 34, 5, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(2,6,23,0.25)';
      ctx.fillRect(-17, 6, 34, 1.5);
      // Side punch holes.
      ctx.fillStyle = '#0b1120';
      ctx.beginPath();
      ctx.arc(-17, -1, 2.2, 0, Math.PI * 2);
      ctx.arc(17, -1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Label.
      ctx.fillStyle = inv.tier === 'P3' ? '#422006' : '#1c0a0a';
      ctx.font = 'bold 10px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(inv.tier, 0, 1.5);
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }

    // Boss shots (descending red darts).
    for (const s of e.shots) {
      if (!s.enemy) continue;
      ctx.save();
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + 8);
      ctx.lineTo(s.x - 4, s.y - 5);
      ctx.lineTo(s.x + 4, s.y - 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(s.x - 1, s.y - 3, 2, 6);
      ctx.restore();
    }

    // Player shots (green lasers).
    for (const s of e.shots) {
      if (s.enemy) continue;
      ctx.save();
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 12;
      const g = ctx.createLinearGradient(0, s.y - 8, 0, s.y + 6);
      g.addColorStop(0, '#bbf7d0');
      g.addColorStop(1, '#16a34a');
      ctx.fillStyle = g;
      rr(ctx, s.x - 2.5, s.y - 8, 5, 14, 2.5);
      ctx.fill();
      ctx.restore();
    }

    // #Otto defender.
    this._drawOtto(ctx, e, t);

    // Particles & floating scores.
    for (const p of this._fx) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const f of this._floats) {
      ctx.globalAlpha = Math.max(0, f.life / 0.9);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Wave banner.
    if (this._banner) {
      const a = Math.min(1, this._banner.life / 0.35);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(2,6,23,0.78)';
      rr(ctx, 54, 88, W - 108, 30, 8);
      ctx.fill();
      ctx.fillStyle = this._banner.color;
      ctx.font = 'bold 12px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this._banner.text, W / 2, 107);
      ctx.globalAlpha = 1;
    }

    // Scanlines & vignette.
    ctx.fillStyle = 'rgba(2,6,23,0.12)';
    for (let sy = 0; sy < H; sy += 4) ctx.fillRect(0, sy, W, 1);
    const vig = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 240);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  _drawBoss(ctx, inv, t) {
    const x = inv.x;
    const y = inv.y;
    const w = inv.w;
    const h = inv.h;
    const glow = 12 + Math.sin(t * 5) * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = glow;
    // Body.
    const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    grad.addColorStop(0, inv.flash > 0 ? '#ffffff' : '#dc2626');
    grad.addColorStop(1, inv.flash > 0 ? '#fecaca' : '#7f1d1d');
    ctx.fillStyle = grad;
    rr(ctx, -w / 2, -h / 2, w, h, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Hazard stripes top/bottom.
    ctx.save();
    ctx.beginPath();
    rr(ctx, -w / 2, -h / 2, w, h, 7);
    ctx.clip();
    ctx.fillStyle = 'rgba(250,204,21,0.85)';
    for (let sx = -w / 2 - 10; sx < w / 2 + 10; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, -h / 2);
      ctx.lineTo(sx + 7, -h / 2);
      ctx.lineTo(sx + 1, -h / 2 + 5);
      ctx.lineTo(sx - 6, -h / 2 + 5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx, h / 2 - 5);
      ctx.lineTo(sx + 7, h / 2 - 5);
      ctx.lineTo(sx + 1, h / 2);
      ctx.lineTo(sx - 6, h / 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Eyes / glint.
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(-18, -2, 4, 0, Math.PI * 2);
    ctx.arc(18, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Label.
    ctx.fillStyle = '#fff7ed';
    ctx.font = 'bold 11px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAJOR INCIDENT', 0, 2);
    ctx.fillStyle = '#fecaca';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('P1', 0, 13);
    // HP bar.
    const frac = Math.max(0, inv.hp / inv.maxHp);
    ctx.fillStyle = 'rgba(2,6,23,0.75)';
    rr(ctx, -w / 2 + 8, h / 2 + 5, w - 16, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    rr(ctx, -w / 2 + 9, h / 2 + 6, Math.max(0, (w - 18) * frac), 4, 2);
    ctx.fill();
    ctx.restore();
  }

  _drawOtto(ctx, e, t) {
    const x = e.playerX;
    const y = PLAYER_Y;
    const dir = e.playerDir || 1;
    const blink = e.invuln > 0 && Math.floor(t * 16) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.4;
    // Thruster glow.
    ctx.fillStyle = 'rgba(56,189,248,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 18, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    const g = ctx.createLinearGradient(0, y - 12, 0, y + 12);
    g.addColorStop(0, '#7dd3fc');
    g.addColorStop(1, '#0284c7');
    ctx.fillStyle = g;
    rr(ctx, x - 20, y - 11, 40, 22, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Visor.
    ctx.fillStyle = '#0f172a';
    rr(ctx, x - 14 + dir * 3, y - 7, 26, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    const eyeShift = dir * 4;
    ctx.beginPath();
    ctx.arc(x - 6 + eyeShift, y - 2.5, 2.2, 0, Math.PI * 2);
    ctx.arc(x + 5 + eyeShift, y - 2.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Antenna.
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + dir * 8, y - 11);
    ctx.lineTo(x + dir * 12, y - 17);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(x + dir * 12, y - 18, 2.2 + Math.sin(t * 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Label.
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 9px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('#Otto', x, y + 20);
    ctx.restore();
  }

  _overlay() {
    const e = this._engine;
    if (this._screen === 'ready') {
      return html`
        <div style="position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:10px;background:rgba(2,6,23,0.8);backdrop-filter:blur(2px);border-radius:8px;">
          <div style="font-size:10px;letter-spacing:.24em;color:#38bdf8;">EMPLOYEEWORKS DEFENSE</div>
          <div style="font-size:21px;font-weight:800;color:#e0f2fe;letter-spacing:.03em;text-shadow:0 0 18px rgba(56,189,248,.45);">🛡️ QUEUE DEFENDER</div>
          <div style="font-size:11px;line-height:1.55;color:#bae6fd;max-width:288px;">Shoot down descending P1 / P2 / P3 tickets before they cross the red SLA line. Every ${BOSS_EVERY}rd wave a <strong style="color:#fca5a5;">Major Incident</strong> boss fires back.</div>
          <button @click=${() => this._start()} style="margin-top:4px;padding:8px 20px;border:0;border-radius:6px;background:linear-gradient(180deg,#7dd3fc,#0ea5e9);color:#020617;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #075985;">▶ START SHIFT</button>
          <div style="font-size:10px;color:#7dd3fc;">Enter start • ← → move • Space fire</div>
        </div>`;
    }
    if (this._screen === 'over') {
      const breach = e.overReason === 'breach';
      return html`
        <div style="position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:10px;background:rgba(2,6,23,0.86);border-radius:8px;">
          <div style="font-size:24px;">${breach ? '🚨' : '🤖'}</div>
          <div style="font-size:19px;font-weight:800;color:#f87171;letter-spacing:.04em;">${breach ? 'SLA BREACHED!' : '#OTTO OFFLINE'}</div>
          <div style="font-size:11px;color:#fecaca;line-height:1.55;max-width:280px;">${breach ? 'A ticket crossed the red SLA line.' : 'Major Incident firepower knocked out your shields.'}<br/>Reached wave <strong>${e.wave}</strong> • Score <strong>${e.score}</strong> • Best <strong>${this._best}</strong></div>
          <button @click=${() => this._start()} style="margin-top:4px;padding:8px 20px;border:0;border-radius:6px;background:linear-gradient(180deg,#fca5a5,#ef4444);color:#450a0a;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #991b1b;">↻ TRY AGAIN</button>
          <div style="font-size:10px;color:#fca5a5;">Press Enter to redeploy</div>
        </div>`;
    }
    return '';
  }

  render() {
    const hold = (key) => ({
      down: (ev) => {
        ev.preventDefault();
        try {
          ev.currentTarget.setPointerCapture(ev.pointerId);
        } catch {
          /* capture unavailable */
        }
        this._press(key, true);
      },
      up: () => this._press(key, false),
    });
    const leftH = hold('left');
    const rightH = hold('right');
    const fireH = hold('fire');
    const shields = [0, 1, 2].map((i) => (i < this._shields ? '🛡️' : '🖤')).join('');
    return html`
      <div style="max-width:430px;margin:0 auto;padding:14px;background:linear-gradient(180deg,#0b1120,#111c34);color:#e2e8f0;border-radius:14px;border:1px solid #334155;font-family:system-ui,sans-serif;box-shadow:0 12px 32px rgba(2,6,23,.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <strong style="font-size:15px;color:#e0f2fe;">🛡️ Queue Defender</strong>
          <div style="display:flex;gap:6px;">
            <button aria-label=${this._muted ? 'Unmute sound' : 'Mute sound'} title=${this._muted ? 'Unmute (M)' : 'Mute (M)'} @click=${() => this._toggleMute()} style="padding:4px 8px;border:1px solid #334155;border-radius:6px;background:#1e293b;color:#e2e8f0;font-size:12px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._start()} style="padding:4px 10px;border:0;border-radius:6px;background:#38bdf8;color:#0f172a;font-size:11px;font-weight:800;cursor:pointer;">Reset</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;padding:6px 9px;border:1px solid #1e293b;border-radius:8px;background:#080f1e;font-size:11px;">
          <span style="color:#7dd3fc;">WAVE <strong>${this._wave}</strong></span>
          <span style="color:#bef264;">SCORE <strong>${this._score}</strong></span>
          <span style="color:#94a3b8;">BEST <strong>${this._best}</strong></span>
          <span title="Shields: ${this._shields}/3">${shields}</span>
        </div>
        <div style="position:relative;border:1px solid #1e293b;border-radius:8px;overflow:hidden;background:#020617;">
          <canvas width="760" height="420" style="width:100%;height:auto;display:block;"></canvas>
          ${this._overlay()}
        </div>
        <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-top:10px;">
          <button aria-label="Move left" style="touch-action:none;user-select:none;min-width:56px;padding:9px 12px;border:1px solid #334155;border-radius:8px;background:linear-gradient(180deg,#1e293b,#0f172a);color:#e2e8f0;font-size:14px;font-weight:700;cursor:pointer;" @pointerdown=${leftH.down} @pointerup=${leftH.up} @pointercancel=${leftH.up}>◀</button>
          <button aria-label="Fire" style="touch-action:none;user-select:none;padding:9px 24px;border:0;border-radius:8px;background:linear-gradient(180deg,#86efac,#22c55e);color:#052e16;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #15803d;" @pointerdown=${fireH.down} @pointerup=${fireH.up} @pointercancel=${fireH.up} @click=${() => this._engine.shoot()}>🔥 FIRE</button>
          <button aria-label="Move right" style="touch-action:none;user-select:none;min-width:56px;padding:9px 12px;border:1px solid #334155;border-radius:8px;background:linear-gradient(180deg,#1e293b,#0f172a);color:#e2e8f0;font-size:14px;font-weight:700;cursor:pointer;" @pointerdown=${rightH.down} @pointerup=${rightH.up} @pointercancel=${rightH.up}>▶</button>
        </div>
        <div style="text-align:center;font-size:10px;color:#94a3b8;margin-top:8px;line-height:1.6;">
          ← → / A D move &nbsp;•&nbsp; Space fire &nbsp;•&nbsp; Enter start &nbsp;•&nbsp; R reset &nbsp;•&nbsp; M mute
        </div>
        <aiux-credit author="Flavio Martinelli" url="https://www.linkedin.com/posts/flaviomartinelli89_otto-servicenow-employeeworks-ugcPost-7538219730734747648-BJ94/"></aiux-credit>
      </div>
    `;
  }
}
