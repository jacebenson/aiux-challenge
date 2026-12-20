import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const SHIP_SPRITE = [
  '...11...',
  '..1221..',
  '..1221..',
  '.111111.',
  '11122111',
  '1.1111.1',
  '.11..11.',
];
const ENEMY_FRAMES = [
  ['..1111..', '.111111.', '11011011', '11111111', '.1.11.1.'],
  ['..1111..', '.111111.', '11011011', '11111111', '1.1..1.1'],
];
const ENEMY_COLORS = ['#f43f5e', '#f97316', '#a855f7', '#fb7185'];

@customElement('aiux-space-fighter')
@name('Space Fighter')
@description('Retro vertical space arcade shooter with animated pixel sprites, starfield, enemy fire, Web Audio SFX, and Game Over overlay.')
export default class SpaceFighterWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _wave: { type: Number, state: true },
    _over: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_spacefighter_hi') || 0) : 0;
    this._muted = isMuted();
    this._px = 200;
    this._keys = {};
    this._lasers = [];
    this._enemies = [];
    this._eshots = [];
    this._particles = [];
    this._stars = Array.from({ length: 54 }, (_, i) => ({
      x: Math.random() * 400,
      y: Math.random() * 300,
      s: 0.6 + Math.random() * 1.9,
      depth: (i % 3) + 1,
    }));
    this._tick = 0;
    this._kills = 0;
    this._shake = 0;
    this._raf = null;
    this._reset();
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
        const codes = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space'];
        if (!codes.includes(e.code)) return;
        e.preventDefault();
        if (e.type === 'keyup') {
          this._keys[e.code] = false;
          return;
        }
        if (this._over) {
          if (e.code === 'Space') this._reset();
          return;
        }
        if (e.repeat && e.code === 'Space') return;
        this._keys[e.code] = true;
        if (e.code === 'Space') this._fire(true);
      };
      window.addEventListener('keydown', this._onKey);
      window.addEventListener('keyup', this._onKey);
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

  firstUpdated() { this._reset(); }

  _reset() {
    cancelAnimationFrame(this._raf);
    this._score = 0;
    this._lives = 3;
    this._wave = 1;
    this._over = false;
    this._px = 200;
    this._lasers = [];
    this._enemies = [];
    this._eshots = [];
    this._particles = [];
    this._keys = {};
    this._tick = 0;
    this._kills = 0;
    this._shake = 0;
    this._loop();
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _fire(manual = false) {
    if (this._over) return;
    this._lasers.push({ x: this._px, y: 250 });
    if (manual) playSfx('shoot');
  }

  _hold(code, down) {
    if (this._over) return;
    this._keys[code] = down;
    if (down && code === 'Space') this._fire(true);
  }

  _moveTo(clientX, canvas) {
    const r = canvas.getBoundingClientRect();
    this._px = Math.max(20, Math.min(380, ((clientX - r.left) / r.width) * 400));
  }

  _burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.8;
      this._particles.push({ x, y, dx: Math.cos(a) * spd, dy: Math.sin(a) * spd, life: 1, color, size: 2 + Math.random() * 2 });
    }
  }

  _loseLife() {
    this._lives = Math.max(0, this._lives - 1);
    this._shake = 10;
    this._burst(this._px, 264, '#38bdf8', 18);
    if (this._lives === 0) {
      this._over = true;
      this._keys = {};
      if (this._score > this._best) {
        this._best = this._score;
        try { localStorage.setItem('jsn_spacefighter_hi', String(this._best)); } catch {}
      }
      playSfx('gameover');
    } else {
      playSfx('hit');
    }
  }

  _drawSprite(ctx, bitmap, x, y, px, color1, color2 = '#e0f2fe') {
    for (let r = 0; r < bitmap.length; r++) {
      for (let c = 0; c < bitmap[r].length; c++) {
        const ch = bitmap[r][c];
        if (ch === '.') continue;
        ctx.fillStyle = ch === '2' ? color2 : color1;
        ctx.fillRect(x + c * px, y + r * px, px, px);
      }
    }
  }

  _loop() {
    const c = this.renderRoot?.querySelector('canvas') || this.querySelector?.('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    for (const s of this._stars) {
      s.y = (s.y + s.s * (0.65 + s.depth * 0.45)) % 300;
    }

    if (!this._over) {
      if (this._keys.ArrowLeft || this._keys.KeyA) this._px = Math.max(20, this._px - 5);
      if (this._keys.ArrowRight || this._keys.KeyD) this._px = Math.min(380, this._px + 5);
      this._tick++;
      if (this._tick % 16 === 0) this._fire(false);

      const spawnRate = Math.max(18, 38 - (this._wave - 1) * 4);
      if (this._tick % spawnRate === 0) {
        const speed = 1.5 + this._wave * 0.28 + Math.random() * 0.7;
        this._enemies.push({
          x: 24 + Math.random() * 352,
          y: -16,
          vy: speed,
          color: ENEMY_COLORS[Math.floor(Math.random() * ENEMY_COLORS.length)],
          frame: Math.floor(Math.random() * 2),
        });
      }

      if (this._tick % Math.max(26, 64 - this._wave * 6) === 0 && this._enemies.length) {
        const shooter = this._enemies[Math.floor(Math.random() * this._enemies.length)];
        this._eshots.push({ x: shooter.x, y: shooter.y + 10, vy: 2.6 + this._wave * 0.25 });
      }

      for (let i = this._lasers.length - 1; i >= 0; i--) {
        this._lasers[i].y -= 7.5;
        if (this._lasers[i].y < -10) this._lasers.splice(i, 1);
      }
      for (let i = this._eshots.length - 1; i >= 0; i--) {
        const s = this._eshots[i];
        s.y += s.vy;
        if (s.y > 310) { this._eshots.splice(i, 1); continue; }
        if (Math.abs(s.x - this._px) < 11 && s.y > 250 && s.y < 280) {
          this._eshots.splice(i, 1);
          this._loseLife();
        }
      }
      for (let i = this._enemies.length - 1; i >= 0; i--) {
        const e = this._enemies[i];
        e.y += e.vy;
        e.frame = (e.frame + (this._tick % 12 === 0 ? 1 : 0)) % 2;
        const hit = this._lasers.findIndex((l) => Math.abs(l.x - e.x) < 15 && Math.abs(l.y - e.y) < 16);
        if (hit >= 0) {
          this._lasers.splice(hit, 1);
          this._enemies.splice(i, 1);
          this._score += 10;
          this._kills++;
          this._burst(e.x, e.y, e.color, 10);
          playSfx('score');
          if (this._kills > 0 && this._kills % 8 === 0) {
            this._wave++;
            playSfx('win');
          }
          continue;
        }
        if (e.y > 294 || (Math.abs(e.x - this._px) < 18 && e.y > 246)) {
          this._enemies.splice(i, 1);
          this._burst(e.x, e.y, e.color, 8);
          this._loseLife();
        }
      }
    }

    for (const p of this._particles) {
      p.x += p.dx; p.y += p.dy; p.life -= 0.045; p.dy += 0.04;
    }
    this._particles = this._particles.filter((p) => p.life > 0);
    if (this._shake > 0) this._shake *= 0.82;

    ctx.save();
    if (this._shake > 0.4) ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);

    const bg = ctx.createLinearGradient(0, 0, 0, 300);
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.55, '#0b1120');
    bg.addColorStop(1, '#111b3a');
    ctx.fillStyle = bg;
    ctx.fillRect(-10, -10, 420, 320);

    const neb = ctx.createRadialGradient(300, 60, 4, 300, 60, 190);
    neb.addColorStop(0, 'rgba(56,189,248,0.16)');
    neb.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, 400, 300);

    for (const s of this._stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin((this._tick + s.x) * 0.04 + s.depth));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s.depth === 3 ? '#bae6fd' : s.depth === 2 ? '#94a3b8' : '#475569';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    // Engine exhaust
    const flameLen = 7 + Math.floor(Math.random() * 7);
    ctx.fillStyle = this._tick % 4 < 2 ? '#f97316' : '#facc15';
    ctx.fillRect(this._px - 4, 276, 3, flameLen);
    ctx.fillRect(this._px + 1, 276, 3, flameLen);
    ctx.fillStyle = 'rgba(56,189,248,0.25)';
    ctx.beginPath();
    ctx.arc(this._px, 262, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 8;
    for (const l of this._lasers) {
      ctx.fillStyle = 'rgba(250,204,21,0.35)';
      ctx.fillRect(l.x - 3, l.y - 10, 6, 14);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(l.x - 1, l.y - 9, 2, 10);
    }
    ctx.restore();

    const frame = ENEMY_FRAMES[Math.floor(this._tick / 14) % 2];
    for (const e of this._enemies) {
      ctx.save();
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 6;
      this._drawSprite(ctx, ENEMY_FRAMES[e.frame], e.x - 8, e.y - 8, 2, e.color, '#fecdd3');
      ctx.restore();
    }

    ctx.save();
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 7;
    for (const s of this._eshots) {
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(s.x - 2, s.y - 5, 4, 9);
      ctx.fillStyle = '#ffe4e6';
      ctx.fillRect(s.x - 1, s.y - 3, 2, 4);
    }
    ctx.restore();

    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    this._drawSprite(ctx, SHIP_SPRITE, this._px - 12, 254, 3, '#38bdf8', '#f8fafc');
    ctx.restore();

    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    const btn = 'border:1px solid #334155;background:#0f172a;color:#fff;border-radius:6px;padding:2px 7px;cursor:pointer;font-family:inherit;';
    const padBtn = 'width:46px;height:40px;border-radius:9px;border:1px solid #334155;background:#0f172a;color:#38bdf8;font-size:17px;font-weight:800;cursor:pointer;touch-action:none;font-family:inherit;';
    return html`
      <div style="max-width:450px;margin:0 auto;padding:16px;background:#020617;color:#f8fafc;border-radius:14px;border:1px solid #1e293b;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <span style="padding:3px 9px;border-radius:999px;background:#082f49;color:#38bdf8;font-weight:700;font-size:11px;letter-spacing:.06em;">SPACE FIGHTER</span>
          <span style="font-size:12px;">SCORE <b>${this._score}</b> · BEST ${this._best} · WAVE ${this._wave}</span>
          <button @click=${() => this._toggleMute()} aria-label="${this._muted ? 'Unmute sound' : 'Mute sound'}" style="${btn}">${this._muted ? '🔇' : '🔊'}</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;color:#94a3b8;">
          <span>LIVES <span style="letter-spacing:1px;">${'🚀'.repeat(this._lives)}${'·'.repeat(3 - this._lives)}</span></span>
          <button @click=${() => this._reset()} style="padding:4px 10px;border-radius:6px;border:0;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;font-family:inherit;">Restart</button>
        </div>
        <div style="position:relative;width:100%;">
          <canvas width="400" height="300"
            @pointermove=${(e) => { if (e.pointerType !== 'touch' || e.buttons) this._moveTo(e.clientX, e.currentTarget); }}
            @pointerdown=${(e) => this._moveTo(e.clientX, e.currentTarget)}
            style="width:100%;display:block;border-radius:8px;border:1px solid #1e293b;cursor:ew-resize;touch-action:none;background:#020617;"></canvas>
          ${this._over ? html`
            <div style="position:absolute;inset:0;background:rgba(2,6,23,.84);border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;padding:18px;text-align:center;">
              <div style="font-size:25px;font-weight:900;color:#f43f5e;letter-spacing:.06em;">GAME OVER</div>
              <div style="font-size:13px;color:#e2e8f0;">Score <strong>${this._score}</strong> · Best <strong>${this._best}</strong> · Wave <strong>${this._wave}</strong></div>
              <button @click=${() => this._reset()} style="padding:8px 18px;background:#38bdf8;color:#020617;border:0;border-radius:8px;font-weight:800;cursor:pointer;font-family:inherit;">Play Again</button>
            </div>
          ` : ''}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:9px;gap:10px;">
          <div style="display:flex;gap:6px;">
            <button aria-label="Move left" @pointerdown=${(e) => { e.preventDefault(); this._hold('ArrowLeft', true); }} @pointerup=${() => this._hold('ArrowLeft', false)} @pointerleave=${() => this._hold('ArrowLeft', false)} @pointercancel=${() => this._hold('ArrowLeft', false)} style="${padBtn}">◀</button>
            <button aria-label="Move right" @pointerdown=${(e) => { e.preventDefault(); this._hold('ArrowRight', true); }} @pointerup=${() => this._hold('ArrowRight', false)} @pointerleave=${() => this._hold('ArrowRight', false)} @pointercancel=${() => this._hold('ArrowRight', false)} style="${padBtn}">▶</button>
          </div>
          <button aria-label="Fire" @pointerdown=${(e) => { e.preventDefault(); this._hold('Space', true); }} @pointerup=${() => this._hold('Space', false)} @pointerleave=${() => this._hold('Space', false)} @pointercancel=${() => this._hold('Space', false)} style="padding:0 18px;height:40px;border-radius:9px;border:0;background:#f43f5e;color:#fff;font-weight:800;cursor:pointer;touch-action:none;font-family:inherit;">FIRE</button>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:7px;text-align:center;">Mouse / drag to steer · ← → or A D · Space to fire (auto-fire on)</div>
        <aiux-credit author="Tushar Mishra" url="https://www.linkedin.com/posts/tusshar-mishra_servicenow-aiux-aiexperiencelab-ugcPost-7502306222977773568-8SPj/"></aiux-credit>
      </div>
    `;
  }
}
