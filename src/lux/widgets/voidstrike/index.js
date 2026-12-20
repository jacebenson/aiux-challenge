import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-voidstrike')
@name('Voidstrike')
@description('Retro vertical space shooter with enemy formations, power-ups, and boss fights.')
export default class VoidstrikeWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _wave: { type: Number, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._keys = {};
    this._onDown = e => { this._keys[e.key] = true; if (e.key === ' ') { e.preventDefault(); this._shoot(); } };
    this._onUp = e => { this._keys[e.key] = false; };
    this._reset();
  }

  _reset() {
    this._score = 0; this._wave = 1; this._over = false;
    this._px = 160; this._bullets = []; this._spread = false;
    this._spawnWave();
  }

  _spawnWave() {
    if (this._wave % 3 === 0) {
      this._enemies = [{ x: 160, y: 46, hp: 8 + this._wave * 2, boss: true, dx: 2.2 }];
    } else {
      this._enemies = Array.from({ length: 8 }, (_, i) => ({
        x: 45 + (i % 4) * 75, y: 36 + Math.floor(i / 4) * 34, hp: 1, boss: false, dx: 1.5
      }));
    }
  }

  _shoot() {
    if (this._over) return;
    this._bullets.push({ x: this._px, y: 204, dx: 0 });
    if (this._spread) {
      this._bullets.push({ x: this._px, y: 204, dx: -1.4 }, { x: this._px, y: 204, dx: 1.4 });
    }
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onDown);
    window.addEventListener('keyup', this._onUp);
  }

  firstUpdated() {
    this._raf = requestAnimationFrame(() => this._loop());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onDown);
    window.removeEventListener('keyup', this._onUp);
    cancelAnimationFrame(this._raf);
  }

  _loop() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c && !this._over) {
      if (this._keys.ArrowLeft || this._keys.a) this._px = Math.max(18, this._px - 4.5);
      if (this._keys.ArrowRight || this._keys.d) this._px = Math.min(302, this._px + 4.5);
      this._bullets.forEach(b => { b.y -= 6; b.x += b.dx; });
      this._bullets = this._bullets.filter(b => b.y > -10);
      let bounce = false;
      this._enemies.forEach(e => { e.x += e.dx; if (e.x < 24 || e.x > 296) bounce = true; });
      if (bounce) this._enemies.forEach(e => { e.dx *= -1; e.y += e.boss ? 4 : 12; });
      for (const b of this._bullets) {
        for (const e of this._enemies) {
          if (Math.abs(b.x - e.x) < (e.boss ? 26 : 14) && Math.abs(b.y - e.y) < (e.boss ? 20 : 12)) {
            b.y = -99; e.hp -= 1;
            if (e.hp <= 0) {
              this._score += e.boss ? 300 : 25;
              if (e.boss) this._spread = true;
            }
          }
        }
      }
      this._enemies = this._enemies.filter(e => e.hp > 0);
      if (this._enemies.some(e => e.y > 195)) this._over = true;
      if (!this._enemies.length) { this._wave += 1; this._spawnWave(); }
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#030712'; ctx.fillRect(0, 0, 320, 230);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(this._px, 198); ctx.lineTo(this._px - 12, 218); ctx.lineTo(this._px + 12, 218); ctx.fill();
      ctx.fillStyle = '#facc15';
      this._bullets.forEach(b => ctx.fillRect(b.x - 2, b.y, 4, 9));
      this._enemies.forEach(e => {
        ctx.fillStyle = e.boss ? '#a855f7' : '#ef4444';
        ctx.fillRect(e.x - (e.boss ? 24 : 11), e.y - (e.boss ? 14 : 9), e.boss ? 48 : 22, e.boss ? 28 : 18);
      });
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:400px;margin:0 auto;padding:16px;background:#030712;color:#f8fafc;border-radius:14px;border:1px solid #1e293b;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong>🚀 VOIDSTRIKE W${this._wave} | ${this._score}</strong>
          <button @click=${() => this._reset()} style="padding:4px 10px;border-radius:6px;border:0;background:#38bdf8;color:#030712;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        <canvas width="320" height="230" style="width:100%;border-radius:8px;border:1px solid #1e293b;display:block;"></canvas>
        <div style="display:flex;justify-content:space-between;gap:6px;margin-top:8px;">
          <button @click=${() => { this._px = Math.max(18, this._px - 22); }} style="flex:1;padding:8px;border-radius:6px;border:1px solid #334155;background:#111827;color:#fff;cursor:pointer;">◀</button>
          <button @click=${() => this._shoot()} style="flex:2;padding:8px;border-radius:6px;border:0;background:#ef4444;color:#fff;font-weight:700;cursor:pointer;">FIRE (Space)</button>
          <button @click=${() => { this._px = Math.min(302, this._px + 22); }} style="flex:1;padding:8px;border-radius:6px;border:1px solid #334155;background:#111827;color:#fff;cursor:pointer;">▶</button>
        </div>
        <aiux-credit author="Skyler Martin" url="https://www.linkedin.com/posts/skylermartin65_i-built-a-video-game-inside-servicenow-ugcPost-7527460169912397824-dKi1/"></aiux-credit>
      </div>
    `;
  }
}
