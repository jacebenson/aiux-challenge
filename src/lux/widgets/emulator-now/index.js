import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-emulator-now')
@name('EmulatorNow')
@description('NES-style EmulatorJS tribute inside ServiceNow with save states and playable platformer ROM.')
export default class EmulatorNowWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _coins: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _status: { type: String, state: true },
    _saved: { type: Object, state: true },
    _rom: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._rom = 'SMB3-NOW.nes';
    this._saved = null;
    this._keys = {};
    this._initState();
  }

  _initState() {
    this._score = 0;
    this._coins = 0;
    this._lives = 3;
    this._status = 'READY';
    this._p = { x: 40, y: 150, vy: 0, onGround: true };
    this._obs = [{ x: 260, w: 18, h: 24, type: 'pipe' }, { x: 420, w: 16, h: 16, type: 'goomba' }];
    this._coinList = [{ x: 160, y: 115 }, { x: 320, y: 105 }, { x: 480, y: 120 }];
  }

  connectedCallback() {
    super.connectedCallback();
    this._onKey = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' '].includes(e.key)) {
        this._keys[e.key] = e.type === 'keydown';
        if (this._status === 'PLAYING' && (e.key === ' ' || e.key === 'ArrowUp')) e.preventDefault();
      }
    };
    window.addEventListener('keydown', this._onKey);
    window.addEventListener('keyup', this._onKey);
    this._timer = setInterval(() => this._tick(), 33);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('keyup', this._onKey);
    clearInterval(this._timer);
  }

  _jump() {
    if (this._status !== 'PLAYING') { this._status = 'PLAYING'; return; }
    if (this._p.onGround) { this._p.vy = -10.5; this._p.onGround = false; }
  }

  _saveState() {
    this._saved = { score: this._score, coins: this._coins, lives: this._lives, p: { ...this._p } };
  }

  _loadState() {
    if (!this._saved) return;
    this._score = this._saved.score;
    this._coins = this._saved.coins;
    this._lives = this._saved.lives;
    this._p = { ...this._saved.p };
    this._status = 'PLAYING';
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (this._status === 'PLAYING') {
      if (this._keys.ArrowLeft) this._p.x = Math.max(12, this._p.x - 3.5);
      if (this._keys.ArrowRight) this._p.x = Math.min(260, this._p.x + 3.5);
      if (this._keys[' '] || this._keys.ArrowUp) this._jump();
      this._p.vy += 0.65;
      this._p.y += this._p.vy;
      if (this._p.y >= 150) { this._p.y = 150; this._p.vy = 0; this._p.onGround = true; }
      this._score += 1;
      for (const o of this._obs) {
        o.x -= 3.2;
        if (o.x < -30) o.x = 340 + Math.random() * 120;
        if (Math.abs(o.x - this._p.x) < 16 && this._p.y + 20 > 170 - o.h) {
          this._lives -= 1;
          o.x = 360;
          if (this._lives <= 0) this._status = 'GAME OVER';
        }
      }
      for (const c of this._coinList) {
        c.x -= 2.8;
        if (c.x < -15) { c.x = 340 + Math.random() * 140; c.y = 95 + Math.random() * 45; }
        if (Math.abs(c.x - this._p.x) < 16 && Math.abs(c.y - this._p.y) < 20) {
          this._coins += 1; this._score += 100; c.x = 380;
        }
      }
    }
    ctx.fillStyle = '#5c94fc'; ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = '#c84c0c'; ctx.fillRect(0, 170, 320, 30);
    ctx.fillStyle = '#00a800'; ctx.fillRect(0, 170, 320, 6);
    for (const c of this._coinList) {
      ctx.fillStyle = '#f8d878'; ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, Math.PI * 2); ctx.fill();
    }
    for (const o of this._obs) {
      ctx.fillStyle = o.type === 'pipe' ? '#00a800' : '#a83800';
      ctx.fillRect(o.x, 170 - o.h, o.w, o.h);
    }
    ctx.fillStyle = '#e40058'; ctx.fillRect(this._p.x, this._p.y, 16, 20);
    ctx.fillStyle = '#f8b800'; ctx.fillRect(this._p.x + 2, this._p.y + 4, 12, 6);
    if (this._status !== 'PLAYING') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 320, 200);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
      ctx.fillText(this._status === 'READY' ? 'PRESS START OR JUMP' : 'GAME OVER — PRESS RESET', 160, 105);
    }
  }

  render() {
    return html`
      <div style="max-width:400px;margin:0 auto;padding:16px;background:#1e1e24;color:#e5e7eb;border-radius:14px;border:2px solid #4b5563;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong style="color:#ef4444;">EmulatorNow • ${this._rom}</strong>
          <span>SCORE ${this._score} | 🪙${this._coins} | ❤️${this._lives}</span>
        </div>
        <canvas width="320" height="200" style="width:100%;border-radius:8px;border:3px solid #111;display:block;image-rendering:pixelated;"></canvas>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;justify-content:space-between;">
          <div style="display:flex;gap:6px;">
            <button @click=${() => { if (this._status === 'GAME OVER') this._initState(); this._status = 'PLAYING'; }} style="padding:6px 10px;border:0;border-radius:6px;background:#ef4444;color:#fff;font-weight:700;cursor:pointer;">START</button>
            <button @click=${() => this._jump()} style="padding:6px 10px;border:0;border-radius:6px;background:#3b82f6;color:#fff;font-weight:700;cursor:pointer;">JUMP (A)</button>
            <button @click=${() => this._initState()} style="padding:6px 10px;border:0;border-radius:6px;background:#4b5563;color:#fff;cursor:pointer;">RESET</button>
          </div>
          <div style="display:flex;gap:6px;">
            <button @click=${() => this._saveState()} style="padding:6px 8px;border:0;border-radius:6px;background:#10b981;color:#052e16;font-weight:700;cursor:pointer;">SAVE</button>
            <button @click=${() => this._loadState()} ?disabled=${!this._saved} style="padding:6px 8px;border:0;border-radius:6px;background:#f59e0b;color:#111;font-weight:700;cursor:pointer;opacity:${this._saved ? 1 : 0.45};">LOAD</button>
          </div>
        </div>
        <aiux-credit author="Nick Simonelli" url="https://www.linkedin.com/posts/nick-simonelli_servicenow-aiux-lux-ugcPost-7508530028008361984-lhpc/"></aiux-credit>
      </div>
    `;
  }
}
