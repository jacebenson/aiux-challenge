import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-instance-down')
@name('INSTANCE//DOWN')
@description('Vampire Survivors auto-shooter: on-call admin vs. swarming P1 ticket enemies.')
export default class InstanceDownWidget extends AIUXWidgetElement {
  static properties = {
    _hp: { type: Number, state: true },
    _score: { type: Number, state: true },
    _sec: { type: Number, state: true },
    _running: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._hp = 100;
    this._score = 0;
    this._sec = 0;
    this._running = false;
    this._keys = {};
    this._px = 240;
    this._py = 160;
    this._enemies = [];
    this._shots = [];
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._kd = (e) => { this._keys[e.key] = true; };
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
    clearInterval(this._clock);
  }

  _start() {
    this._hp = 100;
    this._score = 0;
    this._sec = 0;
    this._px = 240;
    this._py = 160;
    this._enemies = [];
    this._shots = [];
    this._running = true;
    this._tick = 0;
    clearInterval(this._clock);
    this._clock = setInterval(() => { if (this._running) this._sec += 1; }, 1000);
    cancelAnimationFrame(this._raf);
    this._loop();
  }

  _loop() {
    if (!this._running) return;
    const canvas = this.querySelector('canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      this._tick += 1;
      if (this._keys.ArrowLeft || this._keys.a) this._px = Math.max(12, this._px - 3);
      if (this._keys.ArrowRight || this._keys.d) this._px = Math.min(468, this._px + 3);
      if (this._keys.ArrowUp || this._keys.w) this._py = Math.max(12, this._py - 3);
      if (this._keys.ArrowDown || this._keys.s) this._py = Math.min(308, this._py + 3);

      if (this._tick % 45 === 0) {
        const side = Math.floor(Math.random() * 4);
        const x = side === 0 ? 0 : side === 1 ? 480 : Math.random() * 480;
        const y = side === 2 ? 0 : side === 3 ? 320 : Math.random() * 320;
        this._enemies.push({ x, y, hp: 20 });
      }
      if (this._tick % 20 === 0 && this._enemies.length) {
        const t = this._enemies[0];
        const a = Math.atan2(t.y - this._py, t.x - this._px);
        this._shots.push({ x: this._px, y: this._py, dx: Math.cos(a) * 6, dy: Math.sin(a) * 6 });
      }

      for (const e of this._enemies) {
        const a = Math.atan2(this._py - e.y, this._px - e.x);
        e.x += Math.cos(a) * 1.2;
        e.y += Math.sin(a) * 1.2;
        if (Math.hypot(e.x - this._px, e.y - this._py) < 16) {
          this._hp = Math.max(0, this._hp - 1);
          if (this._hp === 0) this._running = false;
        }
      }
      this._shots = this._shots.map((s) => ({ ...s, x: s.x + s.dx, y: s.y + s.dy })).filter((s) => s.x > 0 && s.x < 480 && s.y > 0 && s.y < 320);
      for (const s of this._shots) {
        for (const e of this._enemies) {
          if (e.hp > 0 && Math.hypot(s.x - e.x, s.y - e.y) < 14) {
            e.hp -= 20;
            s.x = -99;
            if (e.hp <= 0) this._score += 25;
          }
        }
      }
      this._enemies = this._enemies.filter((e) => e.hp > 0);

      ctx.fillStyle = '#071b24';
      ctx.fillRect(0, 0, 480, 320);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(this._px - 8, this._py - 8, 16, 16);
      for (const e of this._enemies) {
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(e.x - 10, e.y - 10, 20, 20);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('P1', e.x - 6, e.y + 3);
      }
      ctx.fillStyle = '#fde047';
      for (const s of this._shots) ctx.fillRect(s.x - 2, s.y - 2, 5, 5);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:540px;margin:0 auto;padding:18px;background:#071b24;color:#ecfeff;border:1px solid #164e63;border-radius:14px;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:13px;">
          <strong>INSTANCE//DOWN</strong>
          <span>HP <strong>${this._hp}/100</strong> • ${this._sec}s • Score <strong>${this._score}</strong></span>
          <button @click=${() => this._start()} style="padding:5px 12px;border:0;border-radius:6px;background:#22c55e;color:#052e16;font-weight:700;cursor:pointer;">${this._running ? 'Restart' : 'Start'}</button>
        </div>
        <canvas width="480" height="320" style="width:100%;border:1px solid #164e63;border-radius:8px;"></canvas>
        <div style="margin-top:8px;font-size:11px;color:#67e8f9;">WASD / Arrows to move. Weapons fire automatically at P1 tickets.</div>
      
        <aiux-credit author="Kyle Burns" url="https://www.linkedin.com/posts/kyleburnswi_servicenow-vibecode-aiux-ugcPost-7502529691455660034-UyOl/"></aiux-credit>
      </div>
    `;
  }
}
