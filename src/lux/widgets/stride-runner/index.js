import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import {
  StrideRunnerEngine,
  FLOORS,
  LADDERS,
  TIME_LIMIT,
} from './engine.js';
const { name, description } = decorators;

const BEST_KEY = 'aiux-stride-runner-best';
const W = 380;
const H = 200;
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

@customElement('aiux-stride-runner')
@name('Stride-Runner')
@description('C64 Jumpman Junior-inspired 2D platformer: climb cyan girders and ladders, collect six green gems against the clock, with Web Audio SFX, mute, best score and restart overlay.')
export default class StrideRunnerWidget extends AIUXWidgetElement {
  static properties = {
    _gems: { type: Number, state: true },
    _time: { type: Number, state: true },
    _best: { type: Number, state: true },
    _score: { type: Number, state: true },
    _screen: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _bonus: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._engine = new StrideRunnerEngine();
    this._keys = {};
    this._touch = { left: false, right: false, up: false, down: false };
    this._fx = [];
    this._floats = [];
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
      if (k === 'Enter' || ((k === ' ' || k === 'Spacebar') && this._engine.status !== 'running')) {
        e.preventDefault();
        if (this._engine.status !== 'running') this._start();
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
      this._keys[k] = true;
      this._keys[k.toLowerCase()] = true;
    };
    this._onKeyUp = (e) => {
      this._keys[e.key] = false;
      this._keys[e.key.toLowerCase()] = false;
    };
    this._onPointerUp = () => {
      this._touch.left = this._touch.right = this._touch.up = this._touch.down = false;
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
      left: k.ArrowLeft || k.a || this._touch.left,
      right: k.ArrowRight || k.d || this._touch.right,
      up: k.ArrowUp || k.w || this._touch.up,
      down: k.ArrowDown || k.s || this._touch.down,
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
    this._keys = {};
    this._touch = { left: false, right: false, up: false, down: false };
    playSfx('blip');
    this._syncHud(true);
    this._draw();
  }

  _syncHud(force = false) {
    const e = this._engine;
    const secs = Math.ceil(e.remaining);
    if (force || this._gems !== e.collected) this._gems = e.collected;
    if (force || this._time !== secs) this._time = secs;
    if (force || this._score !== e.score) this._score = e.score;
    if (force || this._bonus !== e.timeBonus) this._bonus = e.timeBonus;
    if (force || this._screen !== e.status) this._screen = e.status;
  }

  _processEvents(events) {
    for (const ev of events) {
      if (ev.type === 'gem') {
        playSfx('score');
        this._floats.push({ x: ev.x, y: ev.y - 28, text: '+100', life: 0.9, color: '#86efac' });
        for (let i = 0; i < 12; i++) {
          const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.4;
          const sp = 30 + Math.random() * 70;
          this._fx.push({
            x: ev.x,
            y: ev.y - 12,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 20,
            life: 0.55 + Math.random() * 0.3,
            max: 0.85,
            size: 2 + Math.random() * 2,
            color: i % 2 ? '#4ade80' : '#bbf7d0',
          });
        }
      } else if (ev.type === 'win') {
        playSfx('win');
        if (this._engine.score > this._best) {
          this._best = this._engine.score;
          writeBest(this._best);
        }
        for (let i = 0; i < 40; i++) {
          this._fx.push({
            x: 30 + Math.random() * 320,
            y: 50 + Math.random() * 130,
            vx: (Math.random() - 0.5) * 50,
            vy: -30 - Math.random() * 70,
            life: 0.8 + Math.random() * 0.7,
            max: 1.5,
            size: 2 + Math.random() * 3,
            color: ['#facc15', '#22d3ee', '#4ade80'][i % 3],
          });
        }
      } else if (ev.type === 'lose') {
        playSfx('gameover');
        if (this._engine.score > this._best) {
          this._best = this._engine.score;
          writeBest(this._best);
        }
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
      p.vy += 90 * dt;
    }
    this._fx = this._fx.filter((p) => p.life > 0);
    for (const f of this._floats) {
      f.life -= dt;
      f.y -= 26 * dt;
    }
    this._floats = this._floats.filter((f) => f.life > 0);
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

    // Deep space-blue backdrop with faint C64-style grid.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.55, '#050b22');
    bg.addColorStop(1, '#020617');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(56,189,248,0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 20) {
      ctx.beginPath();
      ctx.moveTo(gx + 0.5, 0);
      ctx.lineTo(gx + 0.5, H);
      ctx.stroke();
    }
    for (let gy = 0; gy < H; gy += 20) {
      ctx.beginPath();
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(W, gy + 0.5);
      ctx.stroke();
    }
    // Stars / dust motes.
    for (let i = 0; i < 28; i++) {
      const sx = (i * 97 + 13) % W;
      const sy = (i * 53 + 7) % 150;
      const tw = 0.25 + 0.25 * Math.sin(t * 2 + i);
      ctx.fillStyle = `rgba(125,211,252,${Math.max(0.08, tw)})`;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }

    // Support columns and side rails.
    ctx.fillStyle = '#172554';
    ctx.fillRect(4, 66, 6, 138);
    ctx.fillRect(W - 10, 66, 6, 138);
    ctx.fillStyle = 'rgba(59,130,246,0.35)';
    ctx.fillRect(6, 66, 1.5, 138);
    ctx.fillRect(W - 8, 66, 1.5, 138);

    // Ladders: blue rails + rungs, drawn behind girders.
    for (const lx of LADDERS) {
      const x0 = lx - 9;
      const y0 = FLOORS[FLOORS.length - 1];
      const y1 = FLOORS[0];
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 3;
      for (const off of [-7, 7]) {
        ctx.beginPath();
        ctx.moveTo(lx + off, y0);
        ctx.lineTo(lx + off, y1);
        ctx.stroke();
      }
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.6;
      for (let ry = y0 + 8; ry < y1; ry += 11) {
        ctx.beginPath();
        ctx.moveTo(lx - 7, ry);
        ctx.lineTo(lx + 7, ry);
        ctx.stroke();
      }
      // Ladder glow highlight.
      ctx.strokeStyle = 'rgba(96,165,250,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0 + 1, y0);
      ctx.lineTo(x0 + 1, y1);
      ctx.stroke();
    }

    // Cyan girders with truss detail.
    for (const fy of FLOORS) {
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(6, fy - 2, W - 12, 12);
      const grad = ctx.createLinearGradient(0, fy - 2, 0, fy + 10);
      grad.addColorStop(0, '#67e8f9');
      grad.addColorStop(0.4, '#22d3ee');
      grad.addColorStop(1, '#0e7490');
      ctx.fillStyle = grad;
      ctx.fillRect(6, fy - 2, W - 12, 9);
      ctx.fillStyle = 'rgba(2,6,23,0.55)';
      ctx.fillRect(6, fy + 7, W - 12, 2);
      ctx.strokeStyle = 'rgba(8,47,73,0.7)';
      ctx.lineWidth = 1;
      for (let bx = 8; bx < W - 12; bx += 22) {
        ctx.beginPath();
        ctx.moveTo(bx, fy + 7);
        ctx.lineTo(bx + 11, fy - 1);
        ctx.lineTo(bx + 22, fy + 7);
        ctx.stroke();
      }
      ctx.fillStyle = '#a5f3fc';
      for (let nx = 12; nx < W - 8; nx += 44) {
        ctx.beginPath();
        ctx.arc(nx, fy + 2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Gems: glowing animated diamonds.
    for (const g of e.gems) {
      if (g.got) continue;
      const gy = FLOORS[g.f] - 15 + Math.sin(t * 3.2 + g.id) * 2.2;
      const glow = 8 + Math.sin(t * 5 + g.id) * 3;
      ctx.save();
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = glow;
      ctx.translate(g.x, gy);
      ctx.rotate(Math.sin(t * 1.8 + g.id) * 0.18);
      const dg = ctx.createLinearGradient(-7, -8, 7, 8);
      dg.addColorStop(0, '#dcfce7');
      dg.addColorStop(0.35, '#4ade80');
      dg.addColorStop(1, '#15803d');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(-1.5, -5.5);
      ctx.lineTo(2.5, -1.5);
      ctx.lineTo(0, 0);
      ctx.lineTo(-3.5, -2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Ground sparkle.
      ctx.fillStyle = 'rgba(74,222,128,0.18)';
      ctx.beginPath();
      ctx.ellipse(g.x, FLOORS[g.f] + 6, 10, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player: pixel-art runner.
    this._drawRunner(ctx, e, t);

    // Particles.
    for (const p of this._fx) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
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

    // CRT scanlines + vignette.
    ctx.fillStyle = 'rgba(2,6,23,0.14)';
    for (let sy = 0; sy < H; sy += 4) ctx.fillRect(0, sy, W, 1);
    const vig = ctx.createRadialGradient(W / 2, H / 2, 70, W / 2, H / 2, 230);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Timer bar inside the playfield when running.
    if (e.status === 'running') {
      const frac = Math.max(0, e.remaining / TIME_LIMIT);
      const low = e.remaining <= 10;
      ctx.fillStyle = 'rgba(2,6,23,0.75)';
      ctx.fillRect(12, 8, 120, 8);
      ctx.fillStyle = low ? (Math.floor(t * 6) % 2 ? '#f87171' : '#ef4444') : '#22d3ee';
      ctx.fillRect(13, 9, Math.max(0, 118 * frac), 6);
      ctx.strokeStyle = 'rgba(125,211,252,0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(12.5, 8.5, 119, 7);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '9px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('TIME', 138, 15);
    }
  }

  _drawRunner(ctx, e, t) {
    const onLadder = LADDERS.some((lx) => Math.abs(e.x - lx) <= 14);
    const climbing = e.climbing && !FLOORS.some((fy) => Math.abs(e.y - fy) < 0.5);
    const moving = e.moving;
    const bob = moving && !climbing ? Math.sin(e.walk * 1.6) * 1.4 : 0;
    const footY = e.y + 9 + (climbing ? Math.sin(e.walk * 1.4) * 1.2 : 0);
    const px = e.x;
    const dir = e.dir || 1;

    // Shadow on the girder below.
    const under = FLOORS.filter((fy) => fy >= e.y - 1).sort((a, b) => a - b)[0] ?? FLOORS[0];
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(px, under + 6, 11, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(px, footY - bob);
    ctx.scale(dir, 1);
    // Scarf trailing.
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-5, -16);
    ctx.lineTo(-15 - Math.sin(t * 8 + e.x * 0.05) * 2, -13 + Math.sin(t * 6) * 2);
    ctx.lineTo(-6, -12);
    ctx.closePath();
    ctx.fill();

    // Legs (alternating stride).
    const stride = moving && !climbing ? Math.sin(e.walk * 1.6) * 4 : 0;
    ctx.fillStyle = '#facc15';
    if (climbing) {
      ctx.fillRect(-6, -8, 4, 9);
      ctx.fillRect(2, -9, 4, 10);
    } else {
      ctx.fillRect(-5 - stride * 0.4, -9, 4, 10);
      ctx.fillRect(1 + stride * 0.4, -9, 4, 10);
    }
    // Boots.
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-6 - stride * 0.4, -1, 5, 3);
    ctx.fillRect(1 + stride * 0.4, -1, 5, 3);

    // Torso.
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-6, -20, 12, 12);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-6, -13, 12, 3);
    // Belt / buckle.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -12, 12, 2);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(-1, -12, 2, 2);
    // Arms.
    ctx.fillStyle = '#fde047';
    if (climbing) {
      ctx.fillRect(-8, -24 + Math.sin(e.walk * 1.4) * 3, 3, 8);
      ctx.fillRect(5, -24 - Math.sin(e.walk * 1.4) * 3, 3, 8);
    } else {
      ctx.fillRect(-9, -19 - stride * 0.3, 3, 8);
      ctx.fillRect(6, -19 + stride * 0.3, 3, 8);
    }

    // Head + cap.
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-5, -29, 10, 9);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-5, -27, 10, 2);
    // Eye + visor glow.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(1, -26, 3, 3);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(1.5, -25.5, 2, 2);
    // Cap brim.
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-7, -31, 13, 3);
    ctx.fillRect(4, -30, 5, 2);
    ctx.restore();

    // Soft glow around player.
    ctx.save();
    ctx.globalAlpha = 0.12 + Math.sin(t * 4) * 0.04;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(px, footY - 18, 20, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _overlay() {
    const e = this._engine;
    if (this._screen === 'ready') {
      return html`
        <div style="position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:10px;background:rgba(2,6,23,0.78);backdrop-filter:blur(2px);border-radius:8px;">
          <div style="font-size:10px;letter-spacing:.24em;color:#67e8f9;">C64 GIRDER RUN</div>
          <div style="font-size:22px;font-weight:800;color:#fde047;letter-spacing:.06em;text-shadow:0 0 18px rgba(250,204,21,.45);">STRIDE-RUNNER</div>
          <div style="font-size:11px;line-height:1.5;color:#bae6fd;max-width:280px;">Collect all 6 green gems before the ${TIME_LIMIT}s clock runs out. Climb the blue ladders to reach the upper cyan girders.</div>
          <button @click=${() => this._start()} style="margin-top:4px;padding:8px 20px;border:0;border-radius:6px;background:linear-gradient(180deg,#67e8f9,#22d3ee);color:#020617;font-family:monospace;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #0e7490;">▶ START RUN</button>
          <div style="font-size:10px;color:#7dd3fc;">Press Enter • ← → move • ↑ ↓ ladders</div>
        </div>`;
    }
    if (this._screen === 'won') {
      return html`
        <div style="position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:10px;background:rgba(2,6,23,0.82);border-radius:8px;">
          <div style="font-size:24px;">🎉</div>
          <div style="font-size:20px;font-weight:800;color:#4ade80;letter-spacing:.06em;">COURSE CLEAR!</div>
          <div style="font-size:11px;color:#bbf7d0;line-height:1.6;">Gems 6/6 • Time left ${Math.ceil(e.remaining)}s<br/>Time bonus +${e.timeBonus} • Score <strong>${e.score}</strong><br/>Best <strong>${this._best}</strong></div>
          <button @click=${() => this._start()} style="margin-top:4px;padding:8px 20px;border:0;border-radius:6px;background:linear-gradient(180deg,#86efac,#22c55e);color:#052e16;font-family:monospace;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #166534;">↻ PLAY AGAIN</button>
          <div style="font-size:10px;color:#86efac;">Press Enter to run again</div>
        </div>`;
    }
    if (this._screen === 'lost') {
      return html`
        <div style="position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:10px;background:rgba(2,6,23,0.84);border-radius:8px;">
          <div style="font-size:22px;">⏱️</div>
          <div style="font-size:20px;font-weight:800;color:#f87171;letter-spacing:.06em;">TIME UP!</div>
          <div style="font-size:11px;color:#fecaca;line-height:1.6;">You collected ${e.collected}/6 gems.<br/>Score <strong>${e.score}</strong> • Best <strong>${this._best}</strong></div>
          <button @click=${() => this._start()} style="margin-top:4px;padding:8px 20px;border:0;border-radius:6px;background:linear-gradient(180deg,#fca5a5,#ef4444);color:#450a0a;font-family:monospace;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #991b1b;">↻ TRY AGAIN</button>
          <div style="font-size:10px;color:#fca5a5;">Press Enter to retry</div>
        </div>`;
    }
    return '';
  }

  render() {
    const btn = (label, dir) => html`
      <button
        aria-label=${label}
        style="touch-action:none;user-select:none;min-width:46px;padding:8px 10px;border:1px solid #1d4ed8;border-radius:6px;background:linear-gradient(180deg,#1e3a8a,#172554);color:#e0f2fe;font-family:monospace;font-size:12px;font-weight:700;cursor:pointer;"
        @pointerdown=${(ev) => { ev.preventDefault(); try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch {} this._press(dir, true); }}
        @pointerup=${() => this._press(dir, false)}
        @pointercancel=${() => this._press(dir, false)}
        @lostpointercapture=${() => this._press(dir, false)}
      >${label}</button>`;

    return html`
      <div style="max-width:430px;margin:0 auto;padding:14px;background:linear-gradient(180deg,#020617,#060b24);color:#67e8f9;border-radius:14px;border:2px solid #1d4ed8;font-family:monospace;box-shadow:0 12px 32px rgba(2,6,23,.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <strong style="font-size:15px;color:#fde047;letter-spacing:.04em;">💎 Stride-Runner</strong>
          </div>
          <div style="display:flex;gap:6px;">
            <button aria-label=${this._muted ? 'Unmute sound' : 'Mute sound'} title=${this._muted ? 'Unmute (M)' : 'Mute (M)'} @click=${() => this._toggleMute()} style="padding:4px 8px;border:1px solid #1d4ed8;border-radius:6px;background:#0f1b3d;color:#e0f2fe;font-size:12px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._start()} style="padding:4px 10px;border:0;border-radius:6px;background:#22d3ee;color:#020617;font-family:monospace;font-size:11px;font-weight:800;cursor:pointer;">Reset</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;padding:6px 9px;border:1px solid #1e40af;border-radius:8px;background:#040a1f;font-size:11px;">
          <span style="color:#4ade80;">GEMS <strong>${this._gems}/6</strong></span>
          <span style="color:${this._time <= 10 && this._screen === 'running' ? '#f87171' : '#67e8f9'};">TIME <strong>${this._time}s</strong></span>
          <span style="color:#fde047;">SCORE <strong>${this._score}</strong></span>
          <span style="color:#94a3b8;">BEST <strong>${this._best}</strong></span>
        </div>
        <div style="position:relative;border:1px solid #1e40af;border-radius:8px;overflow:hidden;background:#020617;">
          <canvas width="760" height="400" style="width:100%;height:auto;display:block;"></canvas>
          ${this._overlay()}
        </div>
        <div style="display:flex;justify-content:center;gap:8px;margin-top:10px;align-items:center;">
          ${btn('◀', 'left')}
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${btn('▲ Climb', 'up')}
            ${btn('▼ Down', 'down')}
          </div>
          ${btn('▶', 'right')}
        </div>
        <div style="text-align:center;font-size:10px;color:#93c5fd;margin-top:8px;line-height:1.6;letter-spacing:.02em;">
          ← → / A D move &nbsp;•&nbsp; ↑ ↓ / W S climb ladders &nbsp;•&nbsp; Enter start &nbsp;•&nbsp; R reset &nbsp;•&nbsp; M mute
        </div>
        <aiux-credit author="Christopher Burks" url="https://www.linkedin.com/posts/christopher-burks-2393ab1b_i-decided-to-take-on-nathan-firths-game-share-7538811414216597505-8iwG/"></aiux-credit>
      </div>
    `;
  }
}
