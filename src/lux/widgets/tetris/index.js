import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 10;
const H = 20;
const SHAPES = [
  { id: 'I', cells: [[1, 1, 1, 1]], color: '#06b6d4' },
  { id: 'O', cells: [[1, 1], [1, 1]], color: '#eab308' },
  { id: 'T', cells: [[0, 1, 0], [1, 1, 1]], color: '#a855f7' },
  { id: 'S', cells: [[0, 1, 1], [1, 1, 0]], color: '#22c55e' },
  { id: 'Z', cells: [[1, 1, 0], [0, 1, 1]], color: '#ef4444' },
  { id: 'J', cells: [[1, 0, 0], [1, 1, 1]], color: '#3b82f6' },
  { id: 'L', cells: [[0, 0, 1], [1, 1, 1]], color: '#f97316' },
];

@customElement('aiux-tetris')
@name('Tetris')
@description('Polished 10x20 Tetris with Ghost piece, Hold/Reserve (C/Shift), Next preview, Web Audio SFX, and Game Over overlay.')
export default class TetrisWidget extends AIUXWidgetElement {
  static properties = {
    _board: { type: Array, state: true },
    _piece: { type: Object, state: true },
    _next: { type: Object, state: true },
    _hold: { type: Object, state: true },
    _score: { type: Number, state: true },
    _highScore: { type: Number, state: true },
    _lines: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _over: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._highScore = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_tetris_hi') || 0) : 0;
    this._muted = isMuted();
    this._newGame(false);
  }

  _randPiece() {
    const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    return { id: s.id, cells: s.cells.map((r) => [...r]), color: s.color, x: 3, y: 0 };
  }

  _newGame(start = true) {
    clearInterval(this._timer);
    this._board = Array.from({ length: H }, () => Array(W).fill(null));
    this._piece = this._randPiece();
    this._next = this._randPiece();
    this._hold = null;
    this._canHold = true;
    this._score = 0;
    this._lines = 0;
    this._over = false;
    this._copied = false;
    this._running = start;
    if (start) {
      playSfx('blip');
      this._startTimer();
    }
  }

  _startTimer() {
    clearInterval(this._timer);
    const ms = Math.max(120, 500 - Math.floor(this._lines / 5) * 40);
    this._timer = setInterval(() => this._drop(), ms);
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._kd = (e) => {
        if (!this._running) return;
        if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); if (this._move(-1, 0)) playSfx('blip'); }
        if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); if (this._move(1, 0)) playSfx('blip'); }
        if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); this._drop(); }
        if (e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); this._rotate(); }
        if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') { e.preventDefault(); this._holdPiece(); }
        if (e.key === ' ') { e.preventDefault(); this._hardDrop(); }
      };
      window.addEventListener('keydown', this._kd);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._kd) window.removeEventListener('keydown', this._kd);
    clearInterval(this._timer);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _shareScore() {
    const txt = `I scored ${this._score} (${this._lines} lines) on Tetris in ServiceNow!`;
    try { navigator.clipboard.writeText(txt); } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; }, 2000);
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
    if (this._fits(rot, this._piece.x, this._piece.y)) {
      this._piece = { ...this._piece, cells: rot };
      playSfx('blip');
    }
  }

  _holdPiece() {
    if (!this._canHold || !this._running) return;
    playSfx('blip');
    const curShape = SHAPES.find((s) => s.id === this._piece.id);
    const freshCur = { id: curShape.id, cells: curShape.cells.map((r) => [...r]), color: curShape.color, x: 3, y: 0 };
    if (this._hold) {
      this._piece = { ...this._hold, x: 3, y: 0 };
      this._hold = freshCur;
    } else {
      this._hold = freshCur;
      this._piece = this._next;
      this._next = this._randPiece();
    }
    this._canHold = false;
  }

  _hardDrop() {
    let dist = 0;
    while (this._move(0, 1)) dist += 1;
    this._score += dist * 2;
    playSfx('hit');
    this._lock();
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
      this._score += [0, 100, 300, 500, 800][cleared] || cleared * 200;
      if (this._score > this._highScore) {
        this._highScore = this._score;
        try { localStorage.setItem('jsn_tetris_hi', String(this._highScore)); } catch {}
      }
      playSfx(cleared >= 4 ? 'win' : 'score');
      this._startTimer();
    }
    this._piece = this._next;
    this._next = this._randPiece();
    this._canHold = true;
    if (!this._fits(this._piece.cells, this._piece.x, this._piece.y)) {
      this._over = true;
      this._running = false;
      clearInterval(this._timer);
      playSfx('gameover');
    }
  }

  _renderMini(p) {
    if (!p) return html`<div style="height:44px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#64748b;">Empty</div>`;
    return html`
      <div style="display:inline-grid;grid-template-columns:repeat(${p.cells[0].length},14px);gap:2px;padding:6px;">
        ${p.cells.flat().map((v) => html`<div style="width:14px;height:14px;border-radius:3px;background:${v ? p.color : 'transparent'};"></div>`)}
      </div>
    `;
  }

  render() {
    const display = this._board.map((r) => [...r]);
    // Ghost piece landing Y
    let ghostY = this._piece?.y ?? 0;
    if (this._piece) {
      while (this._fits(this._piece.cells, this._piece.x, ghostY + 1)) ghostY += 1;
      for (let r = 0; r < this._piece.cells.length; r++) {
        for (let c = 0; c < this._piece.cells[r].length; c++) {
          if (this._piece.cells[r][c] && ghostY + r >= 0 && ghostY + r < H && !display[ghostY + r][this._piece.x + c]) {
            display[ghostY + r][this._piece.x + c] = 'ghost';
          }
        }
      }
      for (let r = 0; r < this._piece.cells.length; r++) {
        for (let c = 0; c < this._piece.cells[r].length; c++) {
          if (this._piece.cells[r][c] && this._piece.y + r >= 0 && this._piece.y + r < H) {
            display[this._piece.y + r][this._piece.x + c] = this._piece.color;
          }
        }
      }
    }

    return html`
      <div style="max-width:520px;margin:0 auto;padding:20px;background:#0f172a;color:#f8fafc;border-radius:16px;border:1px solid #334155;font-family:system-ui,sans-serif;">
        <div style="display:grid;grid-template-columns:236px 1fr;gap:18px;align-items:start;">
          <div style="position:relative;">
            <div style="display:grid;grid-template-columns:repeat(${W},22px);gap:1px;background:#1e293b;padding:6px;border-radius:10px;border:2px solid #334155;">
              ${display.flat().map((cell) => {
                if (cell === 'ghost') return html`<div style="width:22px;height:22px;border-radius:3px;border:1px dashed #64748b;background:rgba(148,163,184,.12);"></div>`;
                if (!cell) return html`<div style="width:22px;height:22px;border-radius:3px;background:#0b1120;"></div>`;
                return html`<div style="width:22px;height:22px;border-radius:4px;background:${cell};box-shadow:inset 0 2px 0 rgba(255,255,255,.35),inset 0 -2px 0 rgba(0,0,0,.25);"></div>`;
              })}
            </div>
            ${this._over ? html`
              <div style="position:absolute;inset:0;background:rgba(15,23,42,.9);border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;">
                <div style="font-size:24px;font-weight:900;color:#f43f5e;">GAME OVER</div>
                <div style="font-size:13px;color:#e2e8f0;">Score <strong>${this._score}</strong> • Lines <strong>${this._lines}</strong></div>
                <div style="display:flex;gap:8px;">
                  <button @click=${() => this._newGame(true)} style="padding:8px 14px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:800;cursor:pointer;">Play Again</button>
                  <button @click=${() => this._shareScore()} style="padding:8px 12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">${this._copied ? 'Copied!' : 'Share'}</button>
                </div>
              </div>
            ` : ''}
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h2 style="margin:0;font-size:22px;">Tetris</h2>
              <button @click=${() => this._toggleMute()} style="border:1px solid #334155;background:#1e293b;color:#fff;border-radius:6px;padding:3px 7px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div style="background:#1e293b;border-radius:8px;padding:8px;text-align:center;">
                <div style="font-size:10px;color:#94a3b8;margin-bottom:4px;">HOLD (C)</div>
                ${this._renderMini(this._hold)}
              </div>
              <div style="background:#1e293b;border-radius:8px;padding:8px;text-align:center;">
                <div style="font-size:10px;color:#94a3b8;margin-bottom:4px;">NEXT</div>
                ${this._renderMini(this._next)}
              </div>
            </div>
            <div style="background:#1e293b;border-radius:8px;padding:8px 12px;font-size:13px;">Score: <strong style="color:#38bdf8;">${this._score}</strong> <span style="font-size:11px;color:#94a3b8;">(HI ${this._highScore})</span></div>
            <div style="background:#1e293b;border-radius:8px;padding:8px 12px;font-size:13px;">Level: <strong>${Math.floor(this._lines / 5) + 1}</strong> • Lines: <strong>${this._lines}</strong></div>
            <div style="display:flex;gap:6px;">
              <button @click=${() => this._move(-1, 0)} style="flex:1;padding:7px;border:1px solid #334155;border-radius:6px;background:#1e293b;color:#fff;cursor:pointer;">◀</button>
              <button @click=${() => this._rotate()} style="flex:1;padding:7px;border:1px solid #334155;border-radius:6px;background:#1e293b;color:#fff;cursor:pointer;">↻</button>
              <button @click=${() => this._move(1, 0)} style="flex:1;padding:7px;border:1px solid #334155;border-radius:6px;background:#1e293b;color:#fff;cursor:pointer;">▶</button>
            </div>
            <div style="display:flex;gap:6px;">
              <button @click=${() => this._holdPiece()} style="flex:1;padding:8px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#e2e8f0;font-weight:700;cursor:pointer;">Hold (C)</button>
              <button @click=${() => this._hardDrop()} style="flex:1;padding:8px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:800;cursor:pointer;">Drop</button>
            </div>
            <button @click=${() => this._newGame(true)} style="padding:8px;border:0;border-radius:8px;background:#818cf8;color:#fff;cursor:pointer;font-weight:700;">${this._running ? 'Restart' : 'Start Game'}</button>
          </div>
        </div>
        <aiux-credit author="Martin Rudack" url="https://www.linkedin.com/posts/martin-rudack-4b4baa186_servicenowcommunity-servicenow-ai-ugcPost-7502501296118173696-4n2h/"></aiux-credit>
      </div>
    `;
  }
}
