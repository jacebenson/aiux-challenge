import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-flappy-now')
@name('Flappy Now')
@description('One-tap Flappy Bird on a sky-blue canvas with green pipes and scaling difficulty.')
export default class FlappyNowWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _state: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._best = 0;
    this._state = 'ready';
    this._by = 150;
    this._vy = 0;
    this._pipes = [];
    this._tick = 0;
    this._raf = null;
    this._onKey = (e) => {
      if (e.code === 'Space') { e.preventDefault(); this._flap(); }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    window.removeEventListener('keydown', this._onKey);
  }

  firstUpdated() { this._loop(); }

  _flap() {
    if (this._state === 'over') {
      this._score = 0;
      this._by = 150;
      this._vy = -5.4;
      this._pipes = [];
      this._tick = 0;
      this._state = 'play';
      return;
    }
    this._state = 'play';
    this._vy = -5.4;
  }

  _loop() {
    const c = this.shadowRoot?.querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    if (this._state === 'play') {
      this._vy += 0.28;
      this._by += this._vy;
      this._tick++;
      const speed = Math.min(4.2, 2.2 + this._score * 0.08);
      const gap = Math.max(76, 108 - this._score * 1.5);
      if (this._tick % 85 === 0) {
        const top = 36 + Math.random() * (220 - gap);
        this._pipes.push({ x: 400, top, gap, scored: false });
      }
      for (let i = this._pipes.length - 1; i >= 0; i--) {
        const p = this._pipes[i];
        p.x -= speed;
        if (!p.scored && p.x + 42 < 90) {
          p.scored = true;
          this._score++;
          if (this._score > this._best) this._best = this._score;
        }
        if (90 + 12 > p.x && 90 - 12 < p.x + 42 && (this._by - 12 < p.top || this._by + 12 > p.top + p.gap)) {
          this._state = 'over';
        }
        if (p.x < -50) this._pipes.splice(i, 1);
      }
      if (this._by < 12 || this._by > 276) this._state = 'over';
    }

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 0, 400, 300);
    ctx.fillStyle = '#22c55e';
    for (const p of this._pipes) {
      ctx.fillRect(p.x, 0, 42, p.top);
      ctx.fillRect(p.x, p.top + p.gap, 42, 300 - p.top - p.gap);
    }
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 286, 400, 14);

    ctx.fillStyle = '#81b5a1';
    ctx.beginPath();
    ctx.arc(90, this._by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(95, this._by - 3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(101, this._by - 1, 7, 4);

    if (this._state !== 'play') {
      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      ctx.fillRect(0, 0, 400, 300);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px system-ui';
      ctx.fillText(this._state === 'ready' ? 'Tap or Space to Flap' : `Game Over — Score ${this._score}`, 200, 155);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#0f172a;color:#fff;border-radius:14px;border:1px solid #1e293b;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:14px;">
          <strong>Flappy Now</strong>
          <span>Score: <b>${this._score}</b> · Best: <b>${this._best}</b></span>
        </div>
        <canvas width="400" height="300" @click=${() => this._flap()} style="width:100%;display:block;border-radius:10px;cursor:pointer;"></canvas>
        <aiux-credit author="Travis Rogers" url="https://www.linkedin.com/posts/travisarogers_servicenow-aiux-vibecode-ugcPost-7503325456775925760-Yemz/"></aiux-credit>
      </div>
    `;
  }
}
