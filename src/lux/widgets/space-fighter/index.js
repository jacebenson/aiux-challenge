import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-space-fighter')
@name('Space Fighter')
@description('Retro vertical space arcade shooter with enemy waves, starfield, and blaster fire.')
export default class SpaceFighterWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._lives = 3;
    this._over = false;
    this._px = 200;
    this._keys = {};
    this._lasers = [];
    this._enemies = [];
    this._stars = Array.from({ length: 36 }, () => ({ x: Math.random() * 400, y: Math.random() * 300, s: 1 + Math.random() * 2 }));
    this._tick = 0;
    this._raf = null;
    this._onKey = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
        this._keys[e.code] = e.type === 'keydown';
        if (e.code === 'Space' && e.type === 'keydown' && !this._over) {
          this._lasers.push({ x: this._px, y: 256 });
        }
      }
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
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('keyup', this._onKey);
  }

  firstUpdated() { this._reset(); }

  _reset() {
    cancelAnimationFrame(this._raf);
    this._score = 0;
    this._lives = 3;
    this._over = false;
    this._px = 200;
    this._lasers = [];
    this._enemies = [];
    this._tick = 0;
    this._loop();
  }

  _loop() {
    const c = this.shadowRoot?.querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    for (const s of this._stars) { s.y = (s.y + s.s) % 300; }

    if (!this._over) {
      if (this._keys.ArrowLeft) this._px = Math.max(20, this._px - 5);
      if (this._keys.ArrowRight) this._px = Math.min(380, this._px + 5);
      this._tick++;
      if (this._tick % 16 === 0) this._lasers.push({ x: this._px, y: 256 });
      if (this._tick % 38 === 0) {
        this._enemies.push({ x: 24 + Math.random() * 352, y: -14, vy: 1.6 + Math.min(2.5, this._score / 250) });
      }
      for (let i = this._lasers.length - 1; i >= 0; i--) {
        this._lasers[i].y -= 7;
        if (this._lasers[i].y < -10) this._lasers.splice(i, 1);
      }
      for (let i = this._enemies.length - 1; i >= 0; i--) {
        const e = this._enemies[i];
        e.y += e.vy;
        const hit = this._lasers.findIndex((l) => Math.abs(l.x - e.x) < 16 && Math.abs(l.y - e.y) < 16);
        if (hit >= 0) {
          this._lasers.splice(hit, 1);
          this._enemies.splice(i, 1);
          this._score += 10;
          continue;
        }
        if (e.y > 286 || (Math.abs(e.x - this._px) < 20 && Math.abs(e.y - 266) < 18)) {
          this._enemies.splice(i, 1);
          this._lives = Math.max(0, this._lives - 1);
          if (this._lives === 0) this._over = true;
        }
      }
    }

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, 400, 300);
    ctx.fillStyle = '#64748b';
    for (const s of this._stars) ctx.fillRect(s.x, s.y, s.s, s.s);

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(this._px, 252);
    ctx.lineTo(this._px - 14, 278);
    ctx.lineTo(this._px + 14, 278);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#facc15';
    for (const l of this._lasers) ctx.fillRect(l.x - 2, l.y - 8, 4, 10);

    ctx.fillStyle = '#f43f5e';
    for (const e of this._enemies) {
      ctx.fillRect(e.x - 11, e.y - 8, 22, 16);
    }

    if (this._over) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(0, 0, 400, 300);
      ctx.fillStyle = '#f43f5e';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`GAME OVER · SCORE ${this._score}`, 200, 152);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#020617;color:#f8fafc;border-radius:14px;border:1px solid #1e293b;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;">
          <span>SCORE: <b>${this._score}</b></span>
          <span>${'🚀'.repeat(this._lives)}</span>
          <button @click=${() => this._reset()} style="padding:4px 10px;border-radius:6px;border:0;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Restart</button>
        </div>
        <canvas width="400" height="300" @mousemove=${(e) => { const r = e.currentTarget.getBoundingClientRect(); this._px = Math.max(20, Math.min(380, ((e.clientX - r.left) / r.width) * 400)); }} style="width:100%;display:block;border-radius:8px;border:1px solid #1e293b;cursor:ew-resize;"></canvas>
        <div style="font-size:11px;color:#94a3b8;margin-top:6px;">Move mouse or ←/→ arrows; auto-fires or press Space.</div>
        <aiux-credit author="Tushar Mishra" url="https://www.linkedin.com/posts/tusshar-mishra_servicenow-aiux-aiexperiencelab-ugcPost-7502306222977773568-8SPj/"></aiux-credit>
      </div>
    `;
  }
}
