import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const N = 8;

@customElement('aiux-hunter-assassin')
@name('Hunter Assassin')
@description('Top-down stealth arena: dodge guard flashlight cones, Strike enemies, and collect diamonds.')
export default class HunterAssassinWidget extends AIUXWidgetElement {
  static properties = {
    _p: { type: Object, state: true },
    _guards: { type: Array, state: true },
    _diamonds: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _msg: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._reset();
  }

  _reset() {
    this._p = { x: 0, y: 7 };
    this._guards = [
      { id: 1, x: 3, y: 2, dx: 1 },
      { id: 2, x: 5, y: 5, dx: -1 },
      { id: 3, x: 6, y: 1, dx: -1 },
    ];
    this._diamonds = 0;
    this._lives = 3;
    this._msg = 'Move adjacent to a guard & Strike! Avoid yellow cones.';
  }

  _step(dx, dy) {
    if (this._lives <= 0 || this._guards.length === 0) return;
    const nx = Math.max(0, Math.min(N - 1, this._p.x + dx));
    const ny = Math.max(0, Math.min(N - 1, this._p.y + dy));
    // Strike if stepping onto a guard
    const hitIdx = this._guards.findIndex(g => g.x === nx && g.y === ny);
    if (hitIdx >= 0) {
      this._guards = this._guards.filter((_, i) => i !== hitIdx);
      this._diamonds += 10;
      this._p = { x: nx, y: ny };
      this._msg = this._guards.length ? 'Silent Strike! +10 💎' : 'Arena Cleared! Victory!';
      return;
    }
    this._p = { x: nx, y: ny };
    // Patrol guards
    this._guards = this._guards.map(g => {
      let gx = g.x + g.dx, gdx = g.dx;
      if (gx < 0 || gx >= N) { gdx = -gdx; gx = g.x + gdx; }
      return { ...g, x: gx, dx: gdx };
    });
    // Check flashlight cone (2 tiles ahead of guard)
    const spotted = this._guards.some(g => g.y === this._p.y && (this._p.x === g.x + g.dx || this._p.x === g.x + 2 * g.dx));
    if (spotted) {
      this._lives -= 1;
      this._p = { x: 0, y: 7 };
      this._msg = this._lives > 0 ? 'Spotted by flashlight! -1 ❤️' : 'Caught! Mission Failed.';
    }
  }

  _dash() {
    this._step(0, -2);
  }

  render() {
    const cone = new Set();
    this._guards.forEach(g => {
      cone.add(`${g.x + g.dx},${g.y}`);
      cone.add(`${g.x + 2 * g.dx},${g.y}`);
    });
    return html`
      <div style="max-width:380px;margin:0 auto;padding:14px;background:#111827;color:#e5e7eb;border-radius:14px;border:1px solid #374151;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>🥷 Hunter Assassin</strong>
          <span>💎 ${this._diamonds} | ${'❤️'.repeat(Math.max(0, this._lives))}</span>
          <button @click=${() => this._reset()} style="padding:3px 8px;border:0;border-radius:4px;background:#f59e0b;color:#111827;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(${N},1fr);gap:2px;background:#030712;padding:4px;border-radius:8px;width:264px;margin:0 auto;">
          ${Array.from({ length: N * N }, (_, idx) => {
            const x = idx % N, y = Math.floor(idx / N);
            const isP = this._p.x === x && this._p.y === y;
            const g = this._guards.find(v => v.x === x && v.y === y);
            const isCone = cone.has(`${x},${y}`);
            const bg = isP ? '#10b981' : g ? '#ef4444' : isCone ? 'rgba(250,204,21,0.35)' : '#1f2937';
            return html`<div style="width:30px;height:30px;display:flex;align-items:center;justify-content:center;background:${bg};border-radius:3px;font-size:14px;">
              ${isP ? '🥷' : g ? '👮' : ''}
            </div>`;
          })}
        </div>
        <div style="text-align:center;font-size:11px;color:#fbbf24;margin:8px 0;">${this._msg}</div>
        <div style="display:flex;justify-content:center;gap:6px;">
          <button @click=${() => this._step(-1, 0)}>◀</button>
          <button @click=${() => this._step(0, -1)}>▲</button>
          <button @click=${() => this._step(0, 1)}>▼</button>
          <button @click=${() => this._step(1, 0)}>▶</button>
          <button @click=${() => this._dash()} style="background:#38bdf8;color:#0f172a;border:0;border-radius:4px;padding:4px 8px;font-weight:700;cursor:pointer;">Dash</button>
        </div>
        <aiux-credit author="Kanam Ramu" url="https://www.linkedin.com/posts/kanamramu_servicenow-lux-aiux-ugcPost-7533716067467100160-DZLa/"></aiux-credit>
      </div>
    `;
  }
}
