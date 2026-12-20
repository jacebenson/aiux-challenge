import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const W = 10;
const H = 20;
const SHAPES = [
  { cells: [[1, 1, 1, 1]], color: '#06b6d4' },
  { cells: [[1, 1], [1, 1]], color: '#eab308' },
  { cells: [[0, 1, 0], [1, 1, 1]], color: '#a855f7' },
  { cells: [[1, 0, 0], [1, 1, 1]], color: '#3b82f6' },
  { cells: [[0, 0, 1], [1, 1, 1]], color: '#f97316' },
];

@customElement('aiux-tetris')
@name('Tetris')
@description('Clean Horizon 10x20 Tetris with Score, Level, Lines, NEXT preview, and touch controls.')
export default class TetrisWidget extends AIUXWidgetElement {
  static properties = {
    _board: { type: Array, state: true },
    _piece: { type: Object, state: true },
    _next: { type: Object, state: true },
    _score: { type: Number, state: true },
    _lines: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._newGame(false);
  }

  _randPiece() {
    const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    return { cells: s.cells.map((r) => [...r]), color: s.color, x: 3, y: 0 };
  }

  _newGame(start = true) {
    clearInterval(this._timer);
    this._board = Array.from({ length: H }, () => Array(W).fill(null));
    this._piece = this._randPiece();
    this._next = this._randPiece();
    this._score = 0;
    this._lines = 0;
    this._over = false;
    this._running = start;
    if (start) this._timer = setInterval(() => this._drop(), 500);
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._kd = (e) => {
        if (!this._running) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); this._move(-1, 0); }
        if (e.key === 'ArrowRight') { e.preventDefault(); this._move(1, 0); }
        if (e.key === 'ArrowDown') { e.preventDefault(); this._drop(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); this._rotate(); }
        if (e.key === ' ') { e.preventDefault(); while (this._move(0, 1)) {} this._lock(); }
      };
      window.addEventListener('keydown', this._kd);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._kd) window.removeEventListener('keydown', this._kd);
    clearInterval(this._timer);
  }

  _fits(cells, px, py) {
    for (let r = 0; r < cells.length; r++) {
      for (let c = 0; c < cells[r].length; c++) {
        if (!cells[r][c]) continue;
        const nx = px + c;
        const ny = py + r;
        if (nx < 0 || nx >= W || ny >= H || (ny >= 0 && this._board[ny][nx])) return false;
      }
    }
    return true;
  }

  _move(dx, dy) {
    if (!this._fits(this._piece.cells, this._piece.x + dx, this._piece.y + dy)) return false;
    this._piece = { ...this._piece, x: this._piece.x + dx, y: this._piece.y + dy };
    return true;
  }

  _rotate() {
    const c = this._piece.cells;
    const rot = c[0].map((_, i) => c.map((row) => row[i]).reverse());
    if (this._fits(rot, this._piece.x, this._piece.y)) this._piece = { ...this._piece, cells: rot };
  }

  _drop() {
    if (!this._move(0, 1)) this._lock();
  }

  _lock() {
    const b = this._board.map((r) => [...r]);
    for (let r = 0; r < this._piece.cells.length; r++) {
      for (let c = 0; c < this._piece.cells[r].length; c++) {
        if (this._piece.cells[r][c] && this._piece.y + r >= 0) {
          b[this._piece.y + r][this._piece.x + c] = this._piece.color;
        }
      }
    }
    const kept = b.filter((row) => row.some((cell) => !cell));
    const cleared = H - kept.length;
    while (kept.length < H) kept.unshift(Array(W).fill(null));
    this._board = kept;
    if (cleared) {
      this._lines += cleared;
      this._score += cleared * 100;
    }
    this._piece = this._next;
    this._next = this._randPiece();
    if (!this._fits(this._piece.cells, this._piece.x, this._piece.y)) {
      this._over = true;
      this._running = false;
      clearInterval(this._timer);
    }
  }

  render() {
    const display = this._board.map((r) => [...r]);
    if (this._piece) {
      for (let r = 0; r < this._piece.cells.length; r++) {
        for (let c = 0; c < this._piece.cells[r].length; c++) {
          if (this._piece.cells[r][c] && this._piece.y + r >= 0 && this._piece.y + r < H) {
            display[this._piece.y + r][this._piece.x + c] = this._piece.color;
          }
        }
      }
    }

    return html`
      <div style="max-width:480px;margin:0 auto;padding:20px;background:#fff;color:#111827;border-radius:14px;border:1px solid #e5e7eb;display:grid;grid-template-columns:220px 1fr;gap:18px;font-family:system-ui,sans-serif;">
        <div style="display:grid;grid-template-columns:repeat(${W},20px);gap:1px;background:#e5e7eb;padding:4px;border-radius:8px;">
          ${display.flat().map((color) => html`<div style="width:20px;height:20px;background:${color || '#f8fafc'};border-radius:2px;"></div>`)}
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <h2 style="margin:0;font-size:20px;">Tetris</h2>
          <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;font-size:13px;">Score: <strong>${this._score}</strong></div>
          <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;font-size:13px;">Level: <strong>${Math.floor(this._lines / 5) + 1}</strong></div>
          <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;font-size:13px;">Lines: <strong>${this._lines}</strong></div>
          <div style="display:flex;gap:6px;">
            <button @click=${() => this._move(-1, 0)} style="flex:1;padding:6px;border:1px solid #d1d5db;border-radius:6px;background:#fff;cursor:pointer;">◀</button>
            <button @click=${() => this._rotate()} style="flex:1;padding:6px;border:1px solid #d1d5db;border-radius:6px;background:#fff;cursor:pointer;">↻</button>
            <button @click=${() => this._move(1, 0)} style="flex:1;padding:6px;border:1px solid #d1d5db;border-radius:6px;background:#fff;cursor:pointer;">▶</button>
          </div>
          <button @click=${() => { while (this._move(0, 1)) {} this._lock(); }} style="padding:8px;border:0;border-radius:8px;background:#1e3a8a;color:#fff;font-weight:700;cursor:pointer;">Hard drop</button>
          <button @click=${() => this._newGame(true)} style="padding:8px;border:1px solid #d1d5db;border-radius:8px;background:#f8fafc;cursor:pointer;font-weight:600;">${this._over ? 'Play again' : 'New game'}</button>
        </div>
      
        <aiux-credit author="Martin Rudack" url="https://www.linkedin.com/posts/martin-rudack-4b4baa186_servicenowcommunity-servicenow-ai-ugcPost-7502501296118173696-4n2h/"></aiux-credit>
      </div>
    `;
  }
}
