import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description, server } = decorators;

const RELEASES = [
  { name: 'Aspen', flag: '🇺🇸' }, { name: 'Berlin', flag: '🇩🇪' }, { name: 'Calgary', flag: '🇨🇦' },
  { name: 'Dublin', flag: '🇮🇪' }, { name: 'Eureka', flag: '🇺🇸' }, { name: 'Fuji', flag: '🇯🇵' },
  { name: 'Geneva', flag: '🇨🇭' }, { name: 'Helsinki', flag: '🇫🇮' }, { name: 'Istanbul', flag: '🇹🇷' },
  { name: 'Jakarta', flag: '🇮🇩' }, { name: 'Kingston', flag: '🇯🇲' }, { name: 'London', flag: '🇬🇧' },
  { name: 'Madrid', flag: '🇪🇸' }, { name: 'New York', flag: '🇺🇸' }, { name: 'Orlando', flag: '🇺🇸' },
  { name: 'Paris', flag: '🇫🇷' }, { name: 'Quebec', flag: '🇨🇦' }, { name: 'Rome', flag: '🇮🇹' },
  { name: 'San Diego', flag: '🇺🇸' }, { name: 'Tokyo', flag: '🇯🇵' }, { name: 'Utah', flag: '🇺🇸' },
  { name: 'Vancouver', flag: '🇨🇦' }, { name: 'Washington DC', flag: '🇺🇸' }, { name: 'Xanadu', flag: '🇲🇳' },
  { name: 'Yokohama', flag: '🇯🇵' }, { name: 'Zurich', flag: '🇨🇭' },
];

const GRID = 18;
const CELL = 24;
const SIZE = GRID * CELL;

@customElement('aiux-release-run')
@name('Release Run')
@description('Collect all 26 ServiceNow city releases A–Z (Aspen to Zurich) in a neon cyber-grid Snake run.')
@server('./server-script.js')
export default class ReleaseRunWidget extends AIUXWidgetElement {
  static properties = {
    _releaseIdx: { type: Number, state: true },
    _score: { type: Number, state: true },
    _highScore: { type: Number, state: true },
    _seconds: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _gameOver: { type: Boolean, state: true },
    _won: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };

  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._highScore = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_release_run_hi') || 0) : 0;
    this._muted = isMuted();
    this._particles = [];
    this._scanY = 0;
    this._initBoard();
  }

  _initBoard() {
    this._snake = [{ x: 9, y: 9 }, { x: 8, y: 9 }, { x: 7, y: 9 }];
    this._dir = { x: 1, y: 0 };
    this._nextDir = { x: 1, y: 0 };
    this._releaseIdx = 0;
    this._score = 0;
    this._seconds = 0;
    this._running = false;
    this._gameOver = false;
    this._won = false;
    this._particles = [];
    this._food = this._spawnFood();
  }

  _spawnFood() {
    const occ = new Set(this._snake.map((s) => `${s.x},${s.y}`));
    let x, y;
    do {
      x = Math.floor(Math.random() * GRID);
      y = Math.floor(Math.random() * GRID);
    } while (occ.has(`${x},${y}`));
    return { x, y };
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const map = {
          ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 }, W: { x: 0, y: -1 },
          ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 }, S: { x: 0, y: 1 },
          ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 }, A: { x: -1, y: 0 },
          ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 }, D: { x: 1, y: 0 },
        };
        if (e.key === ' ') {
          e.preventDefault();
          if (this._running) this._pause();
          else this._start();
          return;
        }
        const next = map[e.key];
        if (!next) return;
        e.preventDefault();
        this._setDir(next);
      };
      window.addEventListener('keydown', this._onKey);
      this._raf = requestAnimationFrame(() => this._renderCanvas());
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._onKey) window.removeEventListener('keydown', this._onKey);
    this._stopTimers();
    cancelAnimationFrame(this._raf);
  }

  _stopTimers() {
    clearInterval(this._tickTimer);
    clearInterval(this._clockTimer);
  }

  _start() {
    if (this._gameOver || this._won) this._initBoard();
    if (this._running) return;
    this._running = true;
    playSfx('blip');
    this._stopTimers();
    this._tickTimer = setInterval(() => this._tick(), 115);
    this._clockTimer = setInterval(() => { this._seconds += 1; }, 1000);
  }

  _pause() {
    this._running = false;
    this._stopTimers();
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _setDir(next) {
    if (this._dir.x + next.x === 0 && this._dir.y + next.y === 0) return;
    this._nextDir = next;
    if (!this._running && !this._gameOver && !this._won) this._start();
  }

  _burst(gx, gy) {
    const cx = gx * CELL + CELL / 2;
    const cy = gy * CELL + CELL / 2;
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16;
      const spd = 1.5 + Math.random() * 2.5;
      this._particles.push({ x: cx, y: cy, dx: Math.cos(a) * spd, dy: Math.sin(a) * spd, life: 1, color: i % 2 ? '#38bdf8' : '#c084fc' });
    }
  }

  _tick() {
    this._dir = this._nextDir;
    const head = { x: this._snake[0].x + this._dir.x, y: this._snake[0].y + this._dir.y };
    if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID || this._snake.some((s) => s.x === head.x && s.y === head.y)) {
      this._gameOver = true;
      this._running = false;
      this._stopTimers();
      playSfx('gameover');
      return;
    }
    const nextSnake = [head, ...this._snake];
    if (head.x === this._food.x && head.y === this._food.y) {
      this._burst(this._food.x, this._food.y);
      this._score += 100;
      if (this._score > this._highScore) {
        this._highScore = this._score;
        try { localStorage.setItem('jsn_release_run_hi', String(this._highScore)); } catch {}
      }
      this._releaseIdx += 1;
      if (this._releaseIdx >= RELEASES.length) {
        this._won = true;
        this._running = false;
        this._stopTimers();
        playSfx('win');
      } else {
        playSfx('score');
        this._food = this._spawnFood();
      }
    } else {
      nextSnake.pop();
    }
    this._snake = nextSnake;
  }

  _renderCanvas() {
    const canvas = this.querySelector('canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      // Deep indigo background
      ctx.fillStyle = '#0d0720';
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Cyber grid
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID; i++) {
        ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(SIZE, i * CELL); ctx.stroke();
      }

      // Glowing cyan scanline
      this._scanY = (this._scanY + 1.4) % SIZE;
      const grad = ctx.createLinearGradient(0, this._scanY - 18, 0, this._scanY + 4);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(0.85, 'rgba(56, 189, 248, 0.28)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, this._scanY - 18, SIZE, 22);

      // Food pellet (pulsing neon ring + country flag)
      const rel = RELEASES[this._releaseIdx] || RELEASES[RELEASES.length - 1];
      const fx = this._food.x * CELL + CELL / 2;
      const fy = this._food.y * CELL + CELL / 2;
      const pulse = 9 + Math.sin(Date.now() / 160) * 2.5;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fy, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rel.flag, fx, fy + 1);

      // Glowing neon snake
      for (let i = this._snake.length - 1; i >= 0; i--) {
        const s = this._snake[i];
        const x = s.x * CELL + 2;
        const y = s.y * CELL + 2;
        const w = CELL - 4;
        ctx.save();
        ctx.shadowColor = i === 0 ? '#38bdf8' : '#a855f7';
        ctx.shadowBlur = i === 0 ? 14 : 8;
        ctx.fillStyle = i === 0 ? '#38bdf8' : `hsl(${278 - Math.min(i * 2, 40)}, 82%, ${62 - Math.min(i, 18)}%)`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, w, 6);
        ctx.fill();
        ctx.restore();
      }

      // Particles
      for (const p of this._particles) {
        p.x += p.dx;
        p.y += p.dy;
        p.life -= 0.04;
        if (p.life > 0) {
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }
      }
      ctx.globalAlpha = 1;
      this._particles = this._particles.filter((p) => p.life > 0);
    }
    this._raf = requestAnimationFrame(() => this._renderCanvas());
  }

  _fmtTime() {
    const m = String(Math.floor(this._seconds / 60)).padStart(2, '0');
    const s = String(this._seconds % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  render() {
    const currentRelease = RELEASES[this._releaseIdx] || RELEASES[RELEASES.length - 1];
    const instanceRel = this.data?.instanceRelease || 'Australia';

    return html`
      <div style="max-width:540px;margin:0 auto;padding:22px;font-family:system-ui,-apple-system,sans-serif;color:#f8fafc;background:linear-gradient(180deg,#120a26 0%,#0a0617 100%);border-radius:16px;border:1px solid #3b1f6e;box-shadow:0 20px 50px rgba(0,0,0,.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div>
            <div style="font-size:11px;letter-spacing:.12em;color:#38bdf8;font-weight:700;text-transform:uppercase;">Release Collection</div>
            <h2 style="margin:2px 0 0;font-size:24px;color:#fff;">Release Run</h2>
            <div style="font-size:12px;color:#a78bfa;">Instance running: <strong style="color:#34d399;">${instanceRel}</strong></div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:12px;padding:4px 10px;border-radius:999px;background:#4c1d95;color:#ede9fe;font-weight:600;">${this._releaseIdx} of 26</span>
            <button @click=${() => this._toggleMute()} title="Toggle Sound" style="padding:5px 8px;border-radius:8px;border:1px solid #4c1d95;background:#1a1033;color:#e2e8f0;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
          <div style="background:#170e30;border:1px solid #31205e;border-radius:10px;padding:10px 12px;">
            <div style="font-size:10px;letter-spacing:.08em;color:#94a3b8;">SCORE</div>
            <div style="font-size:22px;font-weight:800;color:#38bdf8;">${this._score}</div>
          </div>
          <div style="background:#170e30;border:1px solid #31205e;border-radius:10px;padding:10px 12px;">
            <div style="font-size:10px;letter-spacing:.08em;color:#94a3b8;">HIGH SCORE</div>
            <div style="font-size:22px;font-weight:800;color:#c084fc;">${this._highScore}</div>
          </div>
          <div style="background:#170e30;border:1px solid #31205e;border-radius:10px;padding:10px 12px;">
            <div style="font-size:10px;letter-spacing:.08em;color:#94a3b8;">TIME</div>
            <div style="font-size:18px;font-weight:700;">${this._fmtTime()}</div>
          </div>
          <div style="background:#170e30;border:1px solid #31205e;border-radius:10px;padding:10px 12px;">
            <div style="font-size:10px;letter-spacing:.08em;color:#94a3b8;">NEXT RELEASE</div>
            <div style="font-size:15px;font-weight:700;color:#34d399;">${currentRelease.flag} ${currentRelease.name.toUpperCase()}</div>
          </div>
        </div>

        <canvas width="${SIZE}" height="${SIZE}" style="width:100%;max-width:${SIZE}px;display:block;margin:0 auto;border:2px solid #5b21b6;border-radius:12px;box-shadow:0 0 24px rgba(139,92,246,.25);"></canvas>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:12px;">
          <div style="display:flex;gap:8px;">
            <button @click=${() => (this._running ? this._pause() : this._start())} style="padding:9px 16px;border:0;border-radius:8px;background:#38bdf8;color:#0a0617;font-weight:800;cursor:pointer;">
              ${this._running ? 'Pause' : this._gameOver ? 'Play Again' : 'Start Run'}
            </button>
            <button @click=${() => { this._stopTimers(); this._initBoard(); }} style="padding:9px 12px;border:1px solid #4c1d95;border-radius:8px;background:transparent;color:#e2e8f0;cursor:pointer;">Reset</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,36px);gap:4px;">
            <div></div>
            <button @click=${() => this._setDir({ x: 0, y: -1 })} style="height:32px;border-radius:6px;border:1px solid #4c1d95;background:#1a1033;color:#fff;cursor:pointer;">▲</button>
            <div></div>
            <button @click=${() => this._setDir({ x: -1, y: 0 })} style="height:32px;border-radius:6px;border:1px solid #4c1d95;background:#1a1033;color:#fff;cursor:pointer;">◀</button>
            <button @click=${() => this._setDir({ x: 0, y: 1 })} style="height:32px;border-radius:6px;border:1px solid #4c1d95;background:#1a1033;color:#fff;cursor:pointer;">▼</button>
            <button @click=${() => this._setDir({ x: 1, y: 0 })} style="height:32px;border-radius:6px;border:1px solid #4c1d95;background:#1a1033;color:#fff;cursor:pointer;">▶</button>
          </div>
        </div>

        ${this._gameOver ? html`<div style="margin-top:10px;color:#fca5a5;font-weight:700;text-align:center;">Game Over — Reached ${currentRelease.name} (${this._score} pts)</div>` : ''}
        ${this._won ? html`<div style="margin-top:10px;color:#34d399;font-weight:700;text-align:center;">🎉 All 26 Releases Collected! (${this._score} pts)</div>` : ''}

        <div style="margin-top:14px;">
          <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;">Collected releases (A–Z):</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${RELEASES.map((r, i) => {
              const got = i < this._releaseIdx;
              const isInst = r.name.toLowerCase() === instanceRel.toLowerCase();
              return html`<span style="font-size:11px;padding:2px 7px;border-radius:999px;background:${got ? '#4c1d95' : '#140c29'};border:1px solid ${isInst ? '#34d399' : got ? '#a855f7' : '#2a1a4d'};color:${got ? '#fff' : '#64748b'};">${r.flag} ${r.name}</span>`;
            })}
          </div>
        </div>

        <aiux-credit author="Paweł Pietryka" url="https://www.linkedin.com/posts/pawel-pietryka_servicenow-aiux-servicenowdev-ugcPost-7501259119828381698-QaEt/"></aiux-credit>
      </div>
    `;
  }
}
