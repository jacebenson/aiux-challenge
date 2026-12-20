import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 10, H = 16;
const PIECES = [
  { m: [[1, 1, 1, 1]], c: '#ef4444', p: 'P1' },
  { m: [[1, 1], [1, 1]], c: '#f97316', p: 'P2' },
  { m: [[0, 1, 0], [1, 1, 1]], c: '#eab308', p: 'P3' },
  { m: [[0, 1, 1], [1, 1, 0]], c: '#22c55e', p: 'P4' },
  { m: [[1, 1, 0], [0, 1, 1]], c: '#06b6d4', p: 'P3' },
  { m: [[1, 0, 0], [1, 1, 1]], c: '#3b82f6', p: 'P2' },
  { m: [[0, 0, 1], [1, 1, 1]], c: '#a855f7', p: 'P4' },
];
const SHIFTS = ['Monday 9AM', 'Tuesday 2PM', 'Patch Wed', 'Friday 5PM'];
const LINE_TICKETS = [0, 10, 25, 45, 70];

@customElement('aiux-sla-breach-tetris')
@name('SLA Breach Tetris')
@description('ITSM-themed Tetris: clear stacked P1-P4 tickets to keep SLA Health alive across shift levels. Ghost piece, Next preview, SFX, and breach overlay.')
export default class SlaBreachTetrisWidget extends AIUXWidgetElement {
  static properties = {
    _board: { type: Array, state: true },
    _cur: { type: Object, state: true },
    _next: { type: Object, state: true },
    _resolved: { type: Number, state: true },
    _sla: { type: Number, state: true },
    _over: { type: Boolean, state: true },
    _paused: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`
    :host { display: block; }
    .wrap { max-width: 480px; margin: 0 auto; padding: 16px; background: #0f172a; color: #e2e8f0; border-radius: 14px; border: 1px solid #334155; font-family: system-ui, sans-serif; }
    .title { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px; }
    .editor { display: flex; gap: 14px; align-items: flex-start; justify-content: center; }
    .board { position: relative; display: grid; grid-template-columns: repeat(${W}, 20px); gap: 1px; background: #1e293b; padding: 5px; border-radius: 8px; border: 2px solid #334155; }
    .cell { width: 20px; height: 20px; border-radius: 3px; background: #0b1120; }
    .cell.filled { box-shadow: inset 0 2px 0 rgba(255,255,255,.32), inset 0 -2px 0 rgba(0,0,0,.28); }
    .cell.ghost { background: rgba(148,163,184,.1); box-shadow: inset 0 0 0 1px rgba(148,163,184,.45); }
    .side { width: 132px; display: flex; flex-direction: column; gap: 8px; }
    .card { background: #1e293b; border-radius: 8px; padding: 7px 9px; font-size: 11px; }
    .card .k { color: #94a3b8; font-size: 10px; text-transform: uppercase; letter-spacing: .4px; }
    .card .v { font-size: 15px; font-weight: 800; color: #38bdf8; }
    .mini { display: inline-grid; gap: 2px; padding: 4px 0; min-height: 52px; align-content: center; }
    .mini div { width: 12px; height: 12px; border-radius: 2px; }
    .bar { height: 7px; background: #0b1120; border-radius: 4px; overflow: hidden; margin-top: 4px; }
    .bar > i { display: block; height: 100%; transition: width .2s; }
    .btn { padding: 6px 8px; border: 1px solid #334155; border-radius: 6px; background: #1e293b; color: #e2e8f0; cursor: pointer; font-weight: 700; font-size: 12px; }
    .btn.primary { background: #38bdf8; color: #0f172a; border: 0; }
    .pad { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-top: 10px; }
    .pad .btn { padding: 8px 0; font-size: 14px; }
    .keys { text-align: center; font-size: 10px; color: #64748b; margin-top: 8px; }
    .overlay { position: absolute; inset: 0; background: rgba(8,15,30,.92); border-radius: 6px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; padding: 10px; }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._onKey = e => this._handleKey(e);
    this._reset();
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') window.addEventListener('keydown', this._onKey);
    if (!this._over && !this._paused) this._startTimer();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _draw() {
    if (!this._bag || !this._bag.length) {
      this._bag = PIECES.map((_, i) => i).sort(() => Math.random() - 0.5);
    }
    const p = PIECES[this._bag.pop()];
    return { m: p.m.map(r => [...r]), c: p.c, p: p.p };
  }

  _reset() {
    clearInterval(this._timer);
    this._board = Array.from({ length: H }, () => Array(W).fill(null));
    this._resolved = 0;
    this._sla = 100;
    this._over = false;
    this._paused = false;
    this._bag = [];
    this._next = this._draw();
    this._spawn();
    if (this.isConnected) this._startTimer();
  }

  _level() {
    return Math.min(SHIFTS.length, Math.floor(this._resolved / 30) + 1);
  }

  _startTimer() {
    clearInterval(this._timer);
    if (this._over || this._paused || !this.isConnected) return;
    const ms = Math.max(160, 620 - (this._level() - 1) * 100);
    this._timer = setInterval(() => this._move(0, 1), ms);
  }

  _spawn() {
    const shape = this._next || this._draw();
    const width = shape.m[0].length;
    this._cur = { ...shape, x: Math.floor((W - width) / 2), y: 0 };
    this._next = this._draw();
    if (this._collides(this._cur.m, this._cur.x, this._cur.y)) {
      this._end(true);
    }
  }

  _end(overflow = false) {
    this._over = true;
    this._paused = false;
    if (overflow) this._sla = 0;
    clearInterval(this._timer);
    playSfx('gameover');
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
    if (this._over || this._paused) return;
    if (!this._collides(this._cur.m, this._cur.x + dx, this._cur.y + dy)) {
      this._cur = { ...this._cur, x: this._cur.x + dx, y: this._cur.y + dy };
      if (dx !== 0) playSfx('blip');
    } else if (dy === 1) {
      this._lock();
    }
  }

  _lock() {
    const b = this._board.map(r => [...r]);
    this._cur.m.forEach((row, r) => row.forEach((v, c) => {
      if (v && this._cur.y + r >= 0) b[this._cur.y + r][this._cur.x + c] = this._cur.c;
    }));
    const kept = b.filter(row => row.some(cell => !cell));
    const cleared = H - kept.length;
    while (kept.length < H) kept.unshift(Array(W).fill(null));
    this._board = kept;
    if (cleared) {
      playSfx(cleared >= 4 ? 'win' : 'score');
      this._resolved += LINE_TICKETS[cleared] || cleared * 10;
      this._sla = Math.min(100, this._sla + cleared * 15);
    } else {
      playSfx('hit');
      this._sla = Math.max(0, this._sla - 4);
    }
    if (this._sla <= 0) { this._end(false); return; }
    this._spawn();
    if (!this._over) this._startTimer();
  }

  _rotate() {
    if (this._over || this._paused) return;
    const m = this._cur.m[0].map((_, i) => this._cur.m.map(r => r[i]).reverse());
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!this._collides(m, this._cur.x + kick, this._cur.y)) {
        this._cur = { ...this._cur, m, x: this._cur.x + kick };
        playSfx('blip');
        return;
      }
    }
  }

  _hardDrop() {
    if (this._over || this._paused) return;
    while (!this._collides(this._cur.m, this._cur.x, this._cur.y + 1)) {
      this._cur = { ...this._cur, y: this._cur.y + 1 };
    }
    this._lock();
  }

  _softDrop() {
    if (this._over || this._paused) return;
    if (!this._collides(this._cur.m, this._cur.x, this._cur.y + 1)) {
      this._cur = { ...this._cur, y: this._cur.y + 1 };
    } else this._lock();
  }

  _togglePause() {
    if (this._over) return;
    this._paused = !this._paused;
    if (this._paused) clearInterval(this._timer);
    else this._startTimer();
    playSfx('blip');
  }

  _handleKey(e) {
    if (this._over) {
      if (e.key === 'Enter' || e.key === 'r' || e.key === 'R') { e.preventDefault(); this._reset(); }
      return;
    }
    if (e.key === 'p' || e.key === 'P') { e.preventDefault(); this._togglePause(); return; }
    if (this._paused) return;
    if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); this._move(-1, 0); }
    else if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); this._move(1, 0); }
    else if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); this._softDrop(); }
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'x') { e.preventDefault(); this._rotate(); }
    else if (e.key === ' ') { e.preventDefault(); this._hardDrop(); }
  }

  _mini(p) {
    if (!p) return '';
    return html`<div class="mini" style="grid-template-columns:repeat(${p.m[0].length},12px);">
      ${p.m.flat().map(v => html`<div style="background:${v ? p.c : 'transparent'};${v ? 'box-shadow:inset 0 1px 0 rgba(255,255,255,.3);' : ''}"></div>`)}
    </div>`;
  }

  render() {
    const grid = this._board.map(r => [...r]);
    let ghost = null;
    if (this._cur && !this._over) {
      let gy = this._cur.y;
      while (!this._collides(this._cur.m, this._cur.x, gy + 1)) gy += 1;
      ghost = { m: this._cur.m, x: this._cur.x, y: gy };
      this._cur.m.forEach((row, r) => row.forEach((v, c) => {
        const y = this._cur.y + r, x = this._cur.x + c;
        if (v && y >= 0 && y < H && x >= 0 && x < W) grid[y][x] = this._cur.c;
      }));
      if (!this._paused) {
        ghost.m.forEach((row, r) => row.forEach((v, c) => {
          const y = ghost.y + r, x = ghost.x + c;
          if (v && y >= 0 && y < H && x >= 0 && x < W && !grid[y][x]) grid[y][x] = 'ghost';
        }));
      }
    }
    const shift = SHIFTS[this._level() - 1];
    return html`
      <style>${this.constructor.styles.cssText}</style>
      <div class="wrap">
        <div class="title">
          <strong>🧱 SLA Breach Tetris</strong>
          <span style="font-size:11px;color:#38bdf8;font-weight:700;">${shift}</span>
          <span style="display:flex;gap:6px;">
            <button class="btn" @click=${() => this._toggleMute()} title="Mute">${this._muted ? '🔇' : '🔊'}</button>
            <button class="btn" @click=${() => this._togglePause()}>${this._paused ? '▶' : '⏸'}</button>
            <button class="btn primary" @click=${() => this._reset()}>Reset</button>
          </span>
        </div>
        <div class="editor">
          <div class="board">
            ${grid.flat().map(c => {
              if (c === 'ghost') return html`<div class="cell ghost"></div>`;
              if (!c) return html`<div class="cell"></div>`;
              return html`<div class="cell filled" style="background:${c};"></div>`;
            })}
            ${this._over ? html`
              <div class="overlay">
                <div style="font-size:18px;font-weight:900;color:#f43f5e;">SLA BREACHED</div>
                <div style="font-size:11px;color:#e2e8f0;">Resolved <strong>${this._resolved}</strong> tickets<br/>${shift}</div>
                <button class="btn primary" @click=${() => this._reset()}>Play Again</button>
              </div>
            ` : this._paused ? html`
              <div class="overlay">
                <div style="font-size:18px;font-weight:900;color:#38bdf8;">PAUSED</div>
                <button class="btn primary" @click=${() => this._togglePause()}>Resume</button>
              </div>
            ` : ''}
          </div>
          <div class="side">
            <div class="card">
              <div class="k">Next</div>
              ${this._mini(this._next)}
            </div>
            <div class="card">
              <div class="k">Resolved</div>
              <div class="v">${this._resolved}</div>
            </div>
            <div class="card">
              <div class="k">SLA Health</div>
              <div class="v" style="color:${this._sla > 40 ? '#4ade80' : '#f87171'};">${this._sla}%</div>
              <div class="bar"><i style="width:${this._sla}%;background:${this._sla > 40 ? '#22c55e' : '#ef4444'};"></i></div>
            </div>
            <div class="card" style="font-size:10px;color:#94a3b8;">
              Clearing lines resolves P1–P4 tickets and restores SLA. Every piece that stacks costs 4%.
            </div>
          </div>
        </div>
        <div class="pad">
          <button class="btn" @click=${() => this._move(-1, 0)}>◀</button>
          <button class="btn" @click=${() => this._rotate()}>⟳</button>
          <button class="btn" @click=${() => this._softDrop()}>▼</button>
          <button class="btn" @click=${() => this._move(1, 0)}>▶</button>
        </div>
        <div style="display:flex;gap:6px;margin-top:5px;">
          <button class="btn" style="flex:1;" @click=${() => this._hardDrop()}>Hard Drop (Space)</button>
        </div>
        <div class="keys">←/→ move · ↑/X rotate · ↓ soft drop · Space hard drop · P pause</div>
        <aiux-credit author="Pritika Singh" url="https://www.linkedin.com/posts/pritika-singh-903950a7_servicenow-lux-aiux-ugcPost-7532520343182151680-O9mO/"></aiux-credit>
      </div>
    `;
  }
}
