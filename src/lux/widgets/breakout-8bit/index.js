import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const ROW_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#38bdf8'];
const POWERUPS = [
  { type: 'wide', label: 'W', color: '#38bdf8' },
  { type: 'multi', label: 'M', color: '#c084fc' },
  { type: 'life', label: '+', color: '#22c55e' },
];

@customElement('aiux-breakout-8bit')
@name('Breakout 8-Bit')
@description('Juicy 8-bit Breakout/Arkanoid with particles, power-ups, multi-level layouts, Web Audio SFX, and Game Over overlay.')
export default class Breakout8BitWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _highScore: { type: Number, state: true },
    _level: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _gameOver: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._highScore = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_breakout_hi') || 0) : 0;
    this._level = 1;
    this._lives = 3;
    this._running = false;
    this._gameOver = false;
    this._muted = isMuted();
    this._copied = false;
    this._paddleX = 160;
    this._paddleW = 84;
    this._balls = [];
    this._bricks = [];
    this._drops = [];
    this._particles = [];
    this._initLevel(1);
  }

  _initLevel(lvl) {
    this._bricks = [];
    const pattern = (lvl - 1) % 3;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 8; c++) {
        if (pattern === 1 && (r + c) % 2 === 1 && r > 0) continue; // checkerboard
        if (pattern === 2 && Math.abs(c - 3.5) > 3.5 - r * 0.6) continue; // pyramid
        const hp = (pattern > 0 && r === 0) ? 2 : 1;
        this._bricks.push({
          x: 12 + c * 47,
          y: 40 + r * 20,
          w: 42,
          h: 14,
          color: hp === 2 ? '#94a3b8' : ROW_COLORS[r],
          hp,
          alive: true,
        });
      }
    }
    const spd = 3.2 + (lvl - 1) * 0.45;
    this._balls = [{ x: 200, y: 270, dx: spd, dy: -spd, trail: [] }];
    this._drops = [];
  }

  _start() {
    this._score = 0;
    this._level = 1;
    this._lives = 3;
    this._gameOver = false;
    this._copied = false;
    this._paddleW = 84;
    this._particles = [];
    this._initLevel(1);
    this._running = true;
    playSfx('blip');
    cancelAnimationFrame(this._raf);
    this._loop();
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _shareScore() {
    const txt = `I scored ${this._score} (Level ${this._level}) on Breakout 8-Bit in ServiceNow!`;
    try { navigator.clipboard.writeText(txt); } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; }, 2000);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    clearTimeout(this._wideTimer);
  }

  _onMove(e) {
    const canvas = this.querySelector('canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const x = (e.clientX - rect.left) * scaleX;
    this._paddleX = Math.max(4, Math.min(400 - this._paddleW - 4, x - this._paddleW / 2));
  }

  _burst(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * 2.5;
      this._particles.push({ x, y, dx: Math.cos(a) * spd, dy: Math.sin(a) * spd, life: 1, color });
    }
  }

  _loop() {
    if (!this._running) return;
    const canvas = this.querySelector('canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      // Update balls
      for (const b of this._balls) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 6) b.trail.shift();
        b.x += b.dx;
        b.y += b.dy;
        if (b.x < 6 || b.x > 394) { b.dx *= -1; playSfx('blip'); }
        if (b.y < 6) { b.dy *= -1; playSfx('blip'); }
        if (b.y > 325 && b.y < 342 && b.x >= this._paddleX && b.x <= this._paddleX + this._paddleW) {
          const hitPos = (b.x - (this._paddleX + this._paddleW / 2)) / (this._paddleW / 2);
          b.dx = hitPos * 4.5;
          b.dy = -Math.abs(b.dy);
          playSfx('blip');
        }
        for (const br of this._bricks) {
          if (br.alive && b.x > br.x && b.x < br.x + br.w && b.y > br.y && b.y < br.y + br.h) {
            br.hp -= 1;
            b.dy *= -1;
            if (br.hp <= 0) {
              br.alive = false;
              this._score += 10;
              if (this._score > this._highScore) {
                this._highScore = this._score;
                try { localStorage.setItem('jsn_breakout_hi', String(this._highScore)); } catch {}
              }
              this._burst(br.x + br.w / 2, br.y + br.h / 2, br.color);
              playSfx('score');
              if (Math.random() < 0.25) {
                const p = POWERUPS[Math.floor(Math.random() * POWERUPS.length)];
                this._drops.push({ ...p, x: br.x + br.w / 2, y: br.y + br.h });
              }
            } else {
              br.color = '#38bdf8';
              playSfx('blip');
            }
            break;
          }
        }
      }
      this._balls = this._balls.filter((b) => b.y <= 368);
      if (this._balls.length === 0) {
        this._lives -= 1;
        if (this._lives <= 0) {
          this._running = false;
          this._gameOver = true;
          playSfx('gameover');
        } else {
          playSfx('hit');
          const spd = 3.2 + (this._level - 1) * 0.45;
          this._balls = [{ x: 200, y: 270, dx: spd, dy: -spd, trail: [] }];
        }
      }

      // Power-up drops
      for (const d of this._drops) {
        d.y += 2.2;
        if (d.y >= 328 && d.y <= 346 && d.x >= this._paddleX && d.x <= this._paddleX + this._paddleW) {
          d.y = 999;
          playSfx('win');
          if (d.type === 'wide') {
            this._paddleW = 128;
            clearTimeout(this._wideTimer);
            this._wideTimer = setTimeout(() => { this._paddleW = 84; }, 10000);
          } else if (d.type === 'multi' && this._balls.length < 4) {
            this._balls.push({ x: this._paddleX + this._paddleW / 2, y: 310, dx: -3.2, dy: -3.5, trail: [] });
          } else if (d.type === 'life') {
            this._lives = Math.min(5, this._lives + 1);
          }
        }
      }
      this._drops = this._drops.filter((d) => d.y < 370);

      if (this._bricks.every((br) => !br.alive)) {
        this._level += 1;
        playSfx('win');
        this._initLevel(this._level);
      }

      // Render frame
      ctx.fillStyle = '#070913';
      ctx.fillRect(0, 0, 400, 360);

      for (const br of this._bricks) {
        if (!br.alive) continue;
        ctx.fillStyle = br.color;
        ctx.fillRect(br.x, br.y, br.w, br.h);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(br.x, br.y, br.w, 3);
      }

      // Drops
      for (const d of this._drops) {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.label, d.x, d.y + 1);
      }

      // Paddle
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(this._paddleX, 334, this._paddleW, 10);
      ctx.restore();

      // Balls + trails
      for (const b of this._balls) {
        b.trail.forEach((t, idx) => {
          ctx.fillStyle = `rgba(56, 189, 248, ${(idx + 1) / 14})`;
          ctx.fillRect(t.x - 3, t.y - 3, 6, 6);
        });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(b.x - 4, b.y - 4, 8, 8);
      }

      // Particles
      for (const p of this._particles) {
        p.x += p.dx; p.y += p.dy; p.life -= 0.04;
        if (p.life > 0) {
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
      }
      ctx.globalAlpha = 1;
      this._particles = this._particles.filter((p) => p.life > 0);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:450px;margin:0 auto;padding:18px;background:#070913;color:#fff;border:2px solid #1e293b;border-radius:14px;font-family:monospace;text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;margin-bottom:10px;">
          <span>SCORE <strong style="color:#38bdf8;">${this._score}</strong> (HI ${this._highScore})</span>
          <span>LVL <strong>${this._level}</strong></span>
          <span>LIVES <strong style="color:#22c55e;">${'▮'.repeat(Math.max(0, this._lives))}</strong></span>
          <button @click=${() => this._toggleMute()} style="border:1px solid #334155;background:#0f172a;color:#fff;border-radius:6px;padding:2px 6px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
        </div>

        <div style="position:relative;display:inline-block;width:100%;max-width:400px;">
          <canvas width="400" height="360" @mousemove=${(e) => this._onMove(e)} style="border:1px solid #334155;border-radius:8px;background:#070913;width:100%;display:block;cursor:none;"></canvas>
          ${this._gameOver ? html`
            <div style="position:absolute;inset:0;background:rgba(7,9,19,.86);border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;">
              <div style="font-size:26px;font-weight:900;color:#f43f5e;">GAME OVER</div>
              <div style="font-size:14px;color:#e2e8f0;">Score: <strong>${this._score}</strong> • Level <strong>${this._level}</strong></div>
              <div style="display:flex;gap:8px;">
                <button @click=${() => this._start()} style="padding:8px 16px;background:#38bdf8;color:#070913;border:0;border-radius:8px;font-weight:800;cursor:pointer;">Play Again</button>
                <button @click=${() => this._shareScore()} style="padding:8px 14px;background:#1e293b;color:#f8fafc;border:1px solid #334155;border-radius:8px;font-weight:700;cursor:pointer;">${this._copied ? 'Copied!' : 'Share Score'}</button>
              </div>
            </div>
          ` : ''}
        </div>

        <div style="margin-top:10px;display:flex;justify-content:center;gap:10px;align-items:center;">
          <button @click=${() => this._start()} style="padding:7px 16px;background:#fff;color:#070913;border:0;border-radius:6px;font-weight:700;cursor:pointer;">${this._running ? 'Restart' : 'Start'}</button>
          <span style="font-size:11px;color:#94a3b8;">Power-ups: <strong style="color:#38bdf8;">W</strong> Wide • <strong style="color:#c084fc;">M</strong> Multi • <strong style="color:#22c55e;">+</strong> Life</span>
        </div>

        <aiux-credit author="Kamil Teřl" url="https://www.linkedin.com/posts/kamilterl_servicenow-glidefather-ugcPost-7501661804545155072--cwX/"></aiux-credit>
      </div>
    `;
  }
}
