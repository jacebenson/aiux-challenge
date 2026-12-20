import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

// 8x6 pixel-art alien bitmaps (2 animation frames)
const ALIEN_FRAMES = [
  ['..1..1..', '.111111.', '11011011', '11111111', '.1.11.1.', '1......1'],
  ['..1..1..', '1.1111.1', '11011011', '11111111', '.11..11.', '..1..1..'],
];
const SHIP_SPRITE = [
  '...11...',
  '..1111..',
  '..1221..',
  '.111111.',
  '11122111',
  '1.1..1.1',
];

@customElement('aiux-galaxy-defender')
@name('Galaxy Defender')
@description('Galaga-style vertical space shooter with pixel-art sprites, parallax starfield, Web Audio SFX, and Game Over overlay.')
export default class GalaxyDefenderWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _highScore: { type: Number, state: true },
    _wave: { type: Number, state: true },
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
    this._highScore = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_galaxy_hi') || 0) : 0;
    this._wave = 1;
    this._lives = 3;
    this._running = false;
    this._gameOver = false;
    this._muted = isMuted();
    this._copied = false;
    this._keys = {};
    this._shipX = 188;
    this._bullets = [];
    this._enemyBullets = [];
    this._enemies = [];
    this._particles = [];
    this._stars = Array.from({ length: 45 }, () => ({ x: Math.random() * 400, y: Math.random() * 360, s: 0.5 + Math.random() * 1.8 }));
    this._dir = 1;
    this._tick = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._kd = (e) => {
        this._keys[e.key] = true;
        if (e.key === ' ' && this._running) {
          e.preventDefault();
          this._bullets.push({ x: this._shipX + 12, y: 314 });
          playSfx('shoot');
        }
      };
      this._ku = (e) => { this._keys[e.key] = false; };
      window.addEventListener('keydown', this._kd);
      window.addEventListener('keyup', this._ku);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._kd);
      window.removeEventListener('keyup', this._ku);
    }
    cancelAnimationFrame(this._raf);
  }

  _spawnWave() {
    this._enemies = [];
    const colors = ['#f59e0b', '#ec4899', '#a855f7', '#38bdf8'];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        this._enemies.push({ x: 28 + c * 44, y: 34 + r * 30, color: colors[r], alive: true });
      }
    }
    this._enemyBullets = [];
  }

  _start() {
    this._score = 0;
    this._wave = 1;
    this._lives = 3;
    this._gameOver = false;
    this._copied = false;
    this._shipX = 188;
    this._bullets = [];
    this._particles = [];
    this._spawnWave();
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
    const txt = `I scored ${this._score} (Wave ${this._wave}) on Galaxy Defender in ServiceNow!`;
    try { navigator.clipboard.writeText(txt); } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; }, 2000);
  }

  _burst(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * 2.5;
      this._particles.push({ x, y, dx: Math.cos(a) * spd, dy: Math.sin(a) * spd, life: 1, color });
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
    if (!this._running) return;
    const canvas = this.querySelector('canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      this._tick += 1;
      if (this._keys.ArrowLeft || this._keys.a) this._shipX = Math.max(8, this._shipX - 5);
      if (this._keys.ArrowRight || this._keys.d) this._shipX = Math.min(368, this._shipX + 5);

      // Stars
      for (const s of this._stars) {
        s.y += s.s;
        if (s.y > 360) { s.y = 0; s.x = Math.random() * 400; }
      }

      // Enemies
      let edge = false;
      const speed = 1.0 + (this._wave - 1) * 0.25;
      for (const en of this._enemies) {
        if (!en.alive) continue;
        en.x += this._dir * speed;
        if (en.x < 8 || en.x > 368) edge = true;
      }
      if (edge) {
        this._dir *= -1;
        for (const en of this._enemies) en.y += 12;
      }

      // Enemy fire
      const alive = this._enemies.filter((e) => e.alive);
      if (this._tick % Math.max(24, 55 - this._wave * 5) === 0 && alive.length) {
        const shooter = alive[Math.floor(Math.random() * alive.length)];
        this._enemyBullets.push({ x: shooter.x + 12, y: shooter.y + 18 });
      }

      this._bullets = this._bullets.map((b) => ({ ...b, y: b.y - 7 })).filter((b) => b.y > 0);
      this._enemyBullets = this._enemyBullets.map((b) => ({ ...b, y: b.y + 4 })).filter((b) => b.y < 365);

      for (const b of this._bullets) {
        for (const en of this._enemies) {
          if (en.alive && b.x >= en.x && b.x <= en.x + 24 && b.y >= en.y && b.y <= en.y + 18) {
            en.alive = false;
            b.y = -99;
            this._score += 100;
            if (this._score > this._highScore) {
              this._highScore = this._score;
              try { localStorage.setItem('jsn_galaxy_hi', String(this._highScore)); } catch {}
            }
            this._burst(en.x + 12, en.y + 9, en.color);
            playSfx('score');
          }
        }
      }

      for (const eb of this._enemyBullets) {
        if (eb.x >= this._shipX && eb.x <= this._shipX + 24 && eb.y >= 318 && eb.y <= 338) {
          eb.y = 999;
          this._lives -= 1;
          this._burst(this._shipX + 12, 326, '#38bdf8');
          if (this._lives <= 0) {
            this._running = false;
            this._gameOver = true;
            playSfx('gameover');
          } else {
            playSfx('hit');
          }
        }
      }

      if (this._enemies.every((e) => !e.alive)) {
        this._wave += 1;
        playSfx('win');
        this._spawnWave();
      }
      if (this._enemies.some((e) => e.alive && e.y > 300)) {
        this._lives = 0;
        this._running = false;
        this._gameOver = true;
        playSfx('gameover');
      }

      // Render
      ctx.fillStyle = '#050816';
      ctx.fillRect(0, 0, 400, 360);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      for (const s of this._stars) ctx.fillRect(s.x, s.y, s.s, s.s);

      const frame = ALIEN_FRAMES[Math.floor(this._tick / 18) % 2];
      for (const en of this._enemies) {
        if (!en.alive) continue;
        this._drawSprite(ctx, frame, en.x, en.y, 3, en.color);
      }

      // Ship + engine glow
      this._drawSprite(ctx, SHIP_SPRITE, this._shipX, 320, 3, '#38bdf8', '#f8fafc');
      ctx.fillStyle = this._tick % 4 < 2 ? '#f97316' : '#facc15';
      ctx.fillRect(this._shipX + 9, 338, 6, 4);

      ctx.fillStyle = '#fde047';
      for (const b of this._bullets) ctx.fillRect(b.x - 1, b.y, 3, 10);
      ctx.fillStyle = '#f43f5e';
      for (const eb of this._enemyBullets) ctx.fillRect(eb.x - 2, eb.y, 4, 9);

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
      <div style="max-width:450px;margin:0 auto;padding:18px;background:#050816;color:#f8fafc;border:1px solid #1e293b;border-radius:14px;font-family:system-ui,sans-serif;text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="padding:3px 10px;border-radius:999px;background:#083344;color:#38bdf8;font-weight:700;font-size:12px;">GALAXY DEFENDER</span>
          <span style="font-size:12px;">Score <strong>${this._score}</strong> • Wave <strong>${this._wave}</strong> • Lives <strong>${this._lives}/3</strong></span>
          <button @click=${() => this._toggleMute()} style="border:1px solid #334155;background:#0f172a;color:#fff;border-radius:6px;padding:2px 6px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
        </div>

        <div style="position:relative;display:inline-block;width:100%;max-width:400px;">
          <canvas width="400" height="360" style="border:1px solid #334155;border-radius:8px;width:100%;display:block;"></canvas>
          ${this._gameOver ? html`
            <div style="position:absolute;inset:0;background:rgba(5,8,22,.88);border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:20px;">
              <div style="font-size:26px;font-weight:900;color:#f43f5e;">GAME OVER</div>
              <div style="font-size:14px;color:#e2e8f0;">Score: <strong>${this._score}</strong> (Best: ${this._highScore}) • Wave <strong>${this._wave}</strong></div>
              <div style="display:flex;gap:8px;">
                <button @click=${() => this._start()} style="padding:8px 16px;background:#38bdf8;color:#050816;border:0;border-radius:8px;font-weight:800;cursor:pointer;">Play Again</button>
                <button @click=${() => this._shareScore()} style="padding:8px 14px;background:#1e293b;color:#f8fafc;border:1px solid #334155;border-radius:8px;font-weight:700;cursor:pointer;">${this._copied ? 'Copied!' : 'Share Score'}</button>
              </div>
            </div>
          ` : ''}
        </div>

        <div style="margin-top:10px;display:flex;justify-content:center;gap:10px;align-items:center;">
          <button @click=${() => this._start()} style="padding:7px 16px;border:0;border-radius:8px;background:#38bdf8;color:#050816;font-weight:700;cursor:pointer;">${this._running ? 'Restart' : 'Start'}</button>
          <span style="font-size:12px;color:#94a3b8;">Arrows / A-D to move • Space to fire</span>
        </div>

        <aiux-credit author="Leeon Passi" url="https://www.linkedin.com/posts/leeonpassi_weekend-experiment-building-games-on-aiux-ugcPost-7502444639354998784-k_6h/"></aiux-credit>
      </div>
    `;
  }
}
