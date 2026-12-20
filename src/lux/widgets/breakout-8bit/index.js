import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#38bdf8'];

@customElement('aiux-breakout-8bit')
@name('Breakout 8-Bit')
@description('Classic 8-bit Breakout/Arkanoid with 5 rainbow brick rows and pixel paddle.')
export default class Breakout8BitWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _level: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _msg: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._level = 1;
    this._lives = 3;
    this._running = false;
    this._msg = 'Press Start or move mouse over canvas';
    this._paddleX = 160;
    this._ball = { x: 200, y: 260, dx: 3, dy: -3 };
    this._bricks = [];
  }

  _initBricks() {
    this._bricks = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 8; c++) {
        this._bricks.push({ x: 12 + c * 47, y: 40 + r * 20, w: 42, h: 14, color: COLORS[r], alive: true });
      }
    }
  }

  _start() {
    this._score = 0;
    this._level = 1;
    this._lives = 3;
    this._msg = '';
    this._ball = { x: 200, y: 260, dx: 3, dy: -3 };
    this._initBricks();
    this._running = true;
    cancelAnimationFrame(this._raf);
    this._loop();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
  }

  _onMove(e) {
    const canvas = this.querySelector('canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this._paddleX = Math.max(0, Math.min(320, e.clientX - rect.left - 40));
  }

  _loop() {
    if (!this._running) return;
    const canvas = this.querySelector('canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const b = this._ball;
      b.x += b.dx;
      b.y += b.dy;
      if (b.x < 6 || b.x > 394) b.dx *= -1;
      if (b.y < 6) b.dy *= -1;
      if (b.y > 325 && b.y < 340 && b.x >= this._paddleX && b.x <= this._paddleX + 80) {
        b.dy = -Math.abs(b.dy);
      }
      if (b.y > 360) {
        this._lives -= 1;
        if (this._lives <= 0) {
          this._running = false;
          this._msg = `GAME OVER — Final Score: ${this._score}`;
        } else {
          this._ball = { x: 200, y: 260, dx: 3, dy: -3 };
        }
      }
      for (const br of this._bricks) {
        if (br.alive && b.x > br.x && b.x < br.x + br.w && b.y > br.y && b.y < br.y + br.h) {
          br.alive = false;
          b.dy *= -1;
          this._score += 10;
        }
      }
      if (this._bricks.every((br) => !br.alive)) {
        this._level += 1;
        this._initBricks();
        this._ball = { x: 200, y: 260, dx: 3 + this._level * 0.4, dy: -(3 + this._level * 0.4) };
      }

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 400, 360);
      for (const br of this._bricks) {
        if (!br.alive) continue;
        ctx.fillStyle = br.color;
        ctx.fillRect(br.x, br.y, br.w, br.h);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(this._paddleX, 334, 80, 10);
      ctx.fillRect(b.x - 4, b.y - 4, 8, 8);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:18px;background:#000;color:#fff;border:2px solid #333;border-radius:12px;font-family:monospace;text-align:center;">
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:10px;">
          <span>SCORE ${this._score}</span>
          <span>LEVEL ${this._level}</span>
          <span>LIVES ${'▮'.repeat(Math.max(0, this._lives))}</span>
        </div>
        <canvas width="400" height="360" @mousemove=${(e) => this._onMove(e)} style="border:1px solid #333;background:#000;width:100%;max-width:400px;cursor:none;"></canvas>
        <div style="margin-top:10px;display:flex;justify-content:center;gap:10px;align-items:center;">
          <button @click=${() => this._start()} style="padding:7px 16px;background:#fff;color:#000;border:0;border-radius:6px;font-weight:700;cursor:pointer;">${this._running ? 'Restart' : 'Start'}</button>
          ${this._msg ? html`<span style="font-size:12px;color:#9ca3af;">${this._msg}</span>` : ''}
        </div>
      
        <aiux-credit author="Kamil Teřl" url="https://www.linkedin.com/posts/kamilterl_servicenow-glidefather-ugcPost-7501661804545155072--cwX/"></aiux-credit>
      </div>
    `;
  }
}
