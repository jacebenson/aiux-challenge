import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const W = 10, H = 16;
const SHAPES = [
  { m: [[1,1,1,1]], c: '#ef4444', p: 'P1' },
  { m: [[1,1],[1,1]], c: '#f97316', p: 'P2' },
  { m: [[0,1,0],[1,1,1]], c: '#eab308', p: 'P3' },
  { m: [[1,0,0],[1,1,1]], c: '#22c55e', p: 'P4' },
  { m: [[0,1,1],[1,1,0]], c: '#38bdf8', p: 'P3' },
];
const SHIFTS = ['Monday 9AM', 'Tuesday 2PM', 'Patch Wed', 'Friday 5PM'];

@customElement('aiux-sla-breach-tetris')
@name('SLA Breach Tetris')
@description('ITSM-themed Tetris: clear lines to resolve P1-P4 tickets and keep SLA Health alive.')
export default class SlaBreachTetrisWidget extends AIUXWidgetElement {
  static properties = {
    _board: { type: Array, state: true },
    _cur: { type: Object, state: true },
    _resolved: { type: Number, state: true },
    _sla: { type: Number, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._onKey = e => {
      if (this._over) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); this._move(-1, 0); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); this._move(1, 0); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); this._move(0, 1); }
      else if (e.key === 'ArrowUp' || e.key === ' ') { e.preventDefault(); this._rotate(); }
    };
    this._reset();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  _reset() {
    this._board = Array.from({ length: H }, () => Array(W).fill(null));
    this._resolved = 0;
    this._sla = 100;
    this._over = false;
    this._spawn();
    clearInterval(this._timer);
    this._timer = setInterval(() => this._move(0, 1), 500);
  }

  _spawn() {
    const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    this._cur = { m: s.m, c: s.c, p: s.p, x: 3, y: 0 };
    if (this._collides(this._cur.m, this._cur.x, this._cur.y)) {
      this._over = true;
      this._sla = 0;
      clearInterval(this._timer);
    }
  }

  _collides(m, ox, oy) {
    for (let r = 0; r < m.length; r++)
      for (let c = 0; c < m[r].length; c++)
        if (m[r][c]) {
          const nx = ox + c, ny = oy + r;
          if (nx < 0 || nx >= W || ny >= H || (ny >= 0 && this._board[ny][nx])) return true;
        }
    return false;
  }

  _move(dx, dy) {
    if (this._over) return;
    if (!this._collides(this._cur.m, this._cur.x + dx, this._cur.y + dy)) {
      this._cur = { ...this._cur, x: this._cur.x + dx, y: this._cur.y + dy };
    } else if (dy === 1) {
      const b = this._board.map(r => [...r]);
      this._cur.m.forEach((row, r) => row.forEach((v, c) => {
        if (v && this._cur.y + r >= 0) b[this._cur.y + r][this._cur.x + c] = this._cur.c;
      }));
      const kept = b.filter(row => row.some(cell => !cell));
      const cleared = H - kept.length;
      while (kept.length < H) kept.unshift(Array(W).fill(null));
      this._board = kept;
      this._resolved += cleared * 10;
      this._sla = Math.min(100, Math.max(0, this._sla + cleared * 15 - (cleared === 0 ? 4 : 0)));
      if (this._sla <= 0) { this._over = true; clearInterval(this._timer); return; }
      this._spawn();
    }
  }

  _rotate() {
    const m = this._cur.m[0].map((_, i) => this._cur.m.map(r => r[i]).reverse());
    if (!this._collides(m, this._cur.x, this._cur.y)) this._cur = { ...this._cur, m };
  }

  render() {
    const grid = this._board.map(r => [...r]);
    if (this._cur && !this._over) {
      this._cur.m.forEach((row, r) => row.forEach((v, c) => {
        const y = this._cur.y + r, x = this._cur.x + c;
        if (v && y >= 0 && y < H && x >= 0 && x < W) grid[y][x] = this._cur.c;
      }));
    }
    const shift = SHIFTS[Math.min(SHIFTS.length - 1, Math.floor(this._resolved / 30))];
    return html`
      <div style="max-width:340px;margin:0 auto;padding:14px;background:#0f172a;color:#e2e8f0;border-radius:14px;border:1px solid #334155;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;">
          <strong>🧱 SLA Breach Tetris</strong>
          <span style="color:#38bdf8;">${shift}</span>
          <button @click=${() => this._reset()} style="padding:3px 8px;border:0;border-radius:4px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        <div style="margin-bottom:8px;font-size:11px;">
          SLA Health: ${this._sla}% | Resolved: ${this._resolved} ${this._over ? '— BREACHED!' : ''}
          <div style="height:6px;background:#1e293b;border-radius:3px;overflow:hidden;margin-top:3px;">
            <div style="width:${this._sla}%;height:100%;background:${this._sla > 40 ? '#22c55e' : '#ef4444'};"></div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(${W},1fr);gap:1px;background:#1e293b;padding:3px;border-radius:6px;width:210px;margin:0 auto;">
          ${grid.flat().map(c => html`<div style="width:19px;height:16px;background:${c || '#020617'};border-radius:2px;"></div>`)}
        </div>
        <div style="display:flex;justify-content:center;gap:8px;margin-top:8px;">
          <button @click=${() => this._move(-1, 0)} style="padding:4px 12px;">◀</button>
          <button @click=${() => this._rotate()} style="padding:4px 12px;">⟳</button>
          <button @click=${() => this._move(0, 1)} style="padding:4px 12px;">▼</button>
          <button @click=${() => this._move(1, 0)} style="padding:4px 12px;">▶</button>
        </div>
        <aiux-credit author="Pritika Singh" url="https://www.linkedin.com/posts/pritika-singh-903950a7_servicenow-lux-aiux-ugcPost-7532520343182151680-O9mO/"></aiux-credit>
      </div>
    `;
  }
}
