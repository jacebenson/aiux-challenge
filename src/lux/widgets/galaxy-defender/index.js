import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-galaxy-defender')
@name('Galaxy Defender')
@description('Galaga-style vertical space shooter with alien formation and cyan starfighter.')
export default class GalaxyDefenderWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _msg: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._lives = 3;
    this._running = false;
    this._msg = 'Arrows/A-D to move, Space to fire';
    this._keys = {};
    this._shipX = 190;
    this._bullets = [];
    this._enemies = [];
    this._dir = 1;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._kd = (e) => {
        this._keys[e.key] = true;
        if (e.key === ' ' && this._running) {
          e.preventDefault();
          this._bullets.push({ x: this._shipX + 12, y: 315 });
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
        this._enemies.push({ x: 32 + c * 44, y: 36 + r * 30, color: colors[r], alive: true });
      }
    }
  }

  _start() {
    this._score = 0;
    this._lives = 3;
    this._shipX = 190;
    this._bullets = [];
    this._msg = '';
    this._spawnWave();
    this._running = true;
    cancelAnimationFrame(this._raf);
    this._loop();
  }

  _loop() {
    if (!this._running) return;
    const canvas = this.querySelector('canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (this._keys.ArrowLeft || this._keys.a) this._shipX = Math.max(8, this._shipX - 5);
      if (this._keys.ArrowRight || this._keys.d) this._shipX = Math.min(368, this._shipX + 5);

      let edge = false;
      for (const en of this._enemies) {
        if (!en.alive) continue;
        en.x += this._dir * 1.1;
        if (en.x < 10 || en.x > 372) edge = true;
      }
      if (edge) {
        this._dir *= -1;
        for (const en of this._enemies) en.y += 12;
      }

      this._bullets = this._bullets.map((b) => ({ ...b, y: b.y - 7 })).filter((b) => b.y > 0);
      for (const b of this._bullets) {
        for (const en of this._enemies) {
          if (en.alive && Math.abs(b.x - (en.x + 10)) < 14 && Math.abs(b.y - (en.y + 8)) < 12) {
            en.alive = false;
            b.y = -99;
            this._score += 100;
          }
        }
      }
      if (this._enemies.every((e) => !e.alive)) this._spawnWave();
      if (this._enemies.some((e) => e.alive && e.y > 300)) {
        this._lives -= 1;
        if (this._lives <= 0) {
          this._running = false;
          this._msg = `GAME OVER — Score ${this._score}`;
        } else {
          this._spawnWave();
        }
      }

      ctx.fillStyle = '#050816';
      ctx.fillRect(0, 0, 400, 360);
      for (const en of this._enemies) {
        if (!en.alive) continue;
        ctx.fillStyle = en.color;
        ctx.fillRect(en.x, en.y, 20, 14);
      }
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(this._shipX, 322, 24, 14);
      ctx.fillStyle = '#fde047';
      for (const b of this._bullets) ctx.fillRect(b.x - 2, b.y, 4, 10);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:18px;background:#050816;color:#f8fafc;border:1px solid #1e293b;border-radius:14px;font-family:system-ui,sans-serif;text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="padding:3px 10px;border-radius:999px;background:#083344;color:#38bdf8;font-weight:700;font-size:12px;">GALAXY DEFENDER</span>
          <span style="font-size:13px;">Score <strong>${this._score}</strong> • Lives <strong>${this._lives}/3</strong></span>
        </div>
        <canvas width="400" height="360" style="border:1px solid #334155;border-radius:8px;width:100%;max-width:400px;"></canvas>
        <div style="margin-top:10px;display:flex;justify-content:center;gap:10px;align-items:center;">
          <button @click=${() => this._start()} style="padding:7px 16px;border:0;border-radius:8px;background:#38bdf8;color:#050816;font-weight:700;cursor:pointer;">${this._running ? 'Restart' : 'Start'}</button>
          ${this._msg ? html`<span style="font-size:12px;color:#94a3b8;">${this._msg}</span>` : ''}
        </div>
      
        <aiux-credit author="Leeon Passi" url="https://www.linkedin.com/posts/leeonpassi_weekend-experiment-building-games-on-aiux-ugcPost-7502444639354998784-k_6h/"></aiux-credit>
      </div>
    `;
  }
}
