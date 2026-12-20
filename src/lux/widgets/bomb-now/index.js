import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const W = 9, H = 7;

@customElement('aiux-bomb-now')
@name('BombNow')
@description('Bomberman on dark grid with green INC ticket blocks, red bug enemies, chain bombs, and D-pad controls.')
export default class BombNowWidget extends AIUXWidgetElement {
  static properties = {
    _grid: { type: Array, state: true },
    _player: { type: Object, state: true },
    _bugs: { type: Array, state: true },
    _bombs: { type: Array, state: true },
    _flames: { type: Array, state: true },
    _score: { type: Number, state: true },
    _status: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._onKey = e => {
      const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
      if (m[e.key]) { e.preventDefault(); this._move(...m[e.key]); }
      if (e.key === ' ') { e.preventDefault(); this._dropBomb(); }
    };
    this._reset();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    this._loop = setInterval(() => this._tickBugs(), 650);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    clearInterval(this._loop);
  }

  _reset() {
    const g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
      if (x % 2 === 1 && y % 2 === 1) return 'wall';
      if ((x < 2 && y < 2) || (x > W - 3 && y > H - 3)) return '';
      return Math.random() < 0.48 ? 'inc' : '';
    }));
    this._grid = g;
    this._player = { x: 0, y: 0 };
    this._bugs = [{ x: W - 1, y: 0 }, { x: W - 1, y: H - 1 }, { x: 0, y: H - 1 }];
    this._bombs = [];
    this._flames = [];
    this._score = 0;
    this._status = 'playing';
  }

  _canWalk(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    if (this._grid[y][x] !== '') return false;
    return !this._bombs.some(b => b.x === x && b.y === y);
  }

  _move(dx, dy) {
    if (this._status !== 'playing') return;
    const nx = this._player.x + dx, ny = this._player.y + dy;
    if (this._canWalk(nx, ny)) {
      this._player = { x: nx, y: ny };
      if (this._bugs.some(b => b.x === nx && b.y === ny)) this._status = 'lost';
    }
  }

  _dropBomb() {
    if (this._status !== 'playing') return;
    const { x, y } = this._player;
    if (this._bombs.some(b => b.x === x && b.y === y)) return;
    const id = Math.random();
    this._bombs = [...this._bombs, { id, x, y }];
    setTimeout(() => this._explode(id), 1400);
  }

  _explode(id) {
    const bomb = this._bombs.find(b => b.id === id);
    if (!bomb) return;
    this._bombs = this._bombs.filter(b => b.id !== id);
    const cells = [{ x: bomb.x, y: bomb.y }];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let d = 1; d <= 2; d++) {
        const nx = bomb.x + dx * d, ny = bomb.y + dy * d;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || this._grid[ny][nx] === 'wall') break;
        cells.push({ x: nx, y: ny });
        if (this._grid[ny][nx] === 'inc') {
          this._grid[ny][nx] = '';
          this._score += 10;
          break;
        }
      }
    }
    this._grid = [...this._grid];
    this._flames = [...this._flames, ...cells];
    // Chain-detonate other bombs in blast
    this._bombs.filter(b => cells.some(c => c.x === b.x && c.y === b.y)).forEach(b => this._explode(b.id));
    const before = this._bugs.length;
    this._bugs = this._bugs.filter(b => !cells.some(c => c.x === b.x && c.y === b.y));
    this._score += (before - this._bugs.length) * 100;
    if (cells.some(c => c.x === this._player.x && c.y === this._player.y)) this._status = 'lost';
    else if (this._bugs.length === 0) this._status = 'won';
    setTimeout(() => { this._flames = this._flames.filter(f => !cells.includes(f)); }, 350);
  }

  _tickBugs() {
    if (this._status !== 'playing') return;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    this._bugs = this._bugs.map(b => {
      const opts = dirs.map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })).filter(p => this._canWalk(p.x, p.y));
      return opts.length ? opts[Math.floor(Math.random() * opts.length)] : b;
    });
    if (this._bugs.some(b => b.x === this._player.x && b.y === this._player.y)) this._status = 'lost';
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#0d1117;color:#e6edf3;border-radius:14px;border:1px solid #30363d;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong>💣 BombNow — Score: ${this._score}</strong>
          <button @click=${() => this._reset()} style="padding:5px 10px;border-radius:6px;border:0;background:#22c55e;color:#052e16;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        ${this._status !== 'playing' ? html`<div style="margin-bottom:8px;padding:6px;border-radius:6px;text-align:center;font-weight:700;background:${this._status === 'won' ? '#14532d' : '#7f1d1d'};">${this._status === 'won' ? '🎉 All Bugs Cleared!' : '💥 Breached! Try Again'}</div>` : ''}
        <div style="display:grid;grid-template-columns:repeat(${W},1fr);gap:3px;background:#161b22;padding:6px;border-radius:8px;">
          ${this._grid.flatMap((row, y) => row.map((cell, x) => {
            const isP = this._player.x === x && this._player.y === y;
            const isBug = this._bugs.some(b => b.x === x && b.y === y);
            const isBomb = this._bombs.some(b => b.x === x && b.y === y);
            const isFlame = this._flames.some(f => f.x === x && f.y === y);
            const bg = isFlame ? '#f97316' : cell === 'wall' ? '#30363d' : cell === 'inc' ? '#15803d' : '#0d1117';
            return html`<div style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:4px;background:${bg};font-size:${cell === 'inc' ? '9px' : '16px'};font-weight:700;color:#dcfce7;">
              ${isP ? '🤖' : isBug ? '🐞' : isBomb ? '💣' : isFlame ? '🔥' : cell === 'inc' ? 'INC' : ''}
            </div>`;
          }))}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
          <div style="display:grid;grid-template-columns:repeat(3,34px);gap:4px;">
            <div></div><button @click=${() => this._move(0, -1)} style="height:30px;border-radius:6px;border:1px solid #30363d;background:#21262d;color:#fff;cursor:pointer;">▲</button><div></div>
            <button @click=${() => this._move(-1, 0)} style="height:30px;border-radius:6px;border:1px solid #30363d;background:#21262d;color:#fff;cursor:pointer;">◀</button>
            <button @click=${() => this._move(0, 1)} style="height:30px;border-radius:6px;border:1px solid #30363d;background:#21262d;color:#fff;cursor:pointer;">▼</button>
            <button @click=${() => this._move(1, 0)} style="height:30px;border-radius:6px;border:1px solid #30363d;background:#21262d;color:#fff;cursor:pointer;">▶</button>
          </div>
          <button @click=${() => this._dropBomb()} style="padding:12px 20px;border-radius:10px;border:0;background:#ef4444;color:#fff;font-weight:700;cursor:pointer;">💣 Drop Bomb</button>
        </div>
        <aiux-credit author="Hely Gesler Pasqual" url="https://www.linkedin.com/posts/helygp_servicenow-aiux-lux-ugcPost-7525972453936799746-CPxs/"></aiux-credit>
      </div>
    `;
  }
}
