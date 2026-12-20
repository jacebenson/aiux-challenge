import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 9, H = 7;
const FUSE_MS = 1400;
const FLAME_MS = 380;

@customElement('aiux-bomb-now')
@name('BombNow')
@description('Bomberman on dark grid with green INC ticket blocks, red bug enemies, chain bombs, an exit door, and D-pad controls.')
export default class BombNowWidget extends AIUXWidgetElement {
  static properties = {
    _grid: { type: Array, state: true },
    _player: { type: Object, state: true },
    _bugs: { type: Array, state: true },
    _bombs: { type: Array, state: true },
    _flames: { type: Array, state: true },
    _score: { type: Number, state: true },
    _status: { type: String, state: true },
    _now: { type: Number, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._gen = 0;
    this._muted = isMuted();
    this._onKey = e => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const m = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
        w: [0, -1], W: [0, -1], s: [0, 1], S: [0, 1], a: [-1, 0], A: [-1, 0], d: [1, 0], D: [1, 0],
      };
      if (m[e.key]) { e.preventDefault(); this._move(...m[e.key]); }
      else if (e.key === ' ') { e.preventDefault(); this._dropBomb(); }
      else if (e.key === 'r' || e.key === 'R' || (e.key === 'Enter' && this._status !== 'playing')) {
        e.preventDefault(); this._reset();
      }
    };
    this._reset();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    this._tickCount = 0;
    this._loop = setInterval(() => {
      this._now = Date.now();
      this._flames = this._flames.filter(f => f.until > this._now);
      if (this._status === 'playing' && ++this._tickCount % 6 === 0) this._tickBugs();
    }, 100);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    clearInterval(this._loop);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _reset() {
    this._gen += 1;
    const g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
      if (x % 2 === 1 && y % 2 === 1) return 'wall';
      if ((x < 2 && y < 2) || (x > W - 3 && y < 2) || (x < 2 && y > H - 3) || (x > W - 3 && y > H - 3)) return '';
      return Math.random() < 0.45 ? 'inc' : '';
    }));
    g[H - 1][W - 1] = 'exit';
    g[0][W - 3] = '';
    this._grid = g;
    this._player = { x: 0, y: 0 };
    this._bugs = [{ x: W - 1, y: 0 }, { x: 0, y: H - 1 }, { x: W - 3, y: 0 }];
    this._bombs = [];
    this._flames = [];
    this._score = 0;
    this._status = 'playing';
    this._now = Date.now();
    this._tickCount = 0;
  }

  _canWalk(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const cell = this._grid[y][x];
    if (cell === 'exit' && this._bugs.length > 0) return false;
    if (cell !== '' && cell !== 'exit') return false;
    return !this._bombs.some(b => b.x === x && b.y === y);
  }

  _move(dx, dy) {
    if (this._status !== 'playing') return;
    const nx = this._player.x + dx, ny = this._player.y + dy;
    if (!this._canWalk(nx, ny)) return;
    this._player = { x: nx, y: ny };
    playSfx('blip');
    if (this._bugs.some(b => b.x === nx && b.y === ny)) return this._lose();
    if (this._bugs.length === 0 && this._grid[ny][nx] === 'exit') return this._win();
  }

  _dropBomb() {
    if (this._status !== 'playing') return;
    const { x, y } = this._player;
    if (this._grid[y][x] === 'exit') return;
    if (this._bombs.some(b => b.x === x && b.y === y)) return;
    const id = `${this._gen}-${Date.now()}-${Math.random()}`;
    this._bombs = [...this._bombs, { id, x, y, born: Date.now() }];
    playSfx('shoot');
    const gen = this._gen;
    setTimeout(() => this._explode(id, gen), FUSE_MS);
  }

  _explode(id, gen) {
    if (gen !== this._gen) return;
    const bomb = this._bombs.find(b => b.id === id);
    if (!bomb) return;
    this._bombs = this._bombs.filter(b => b.id !== id);
    const cells = [{ x: bomb.x, y: bomb.y }];
    const g = this._grid.map(r => [...r]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let d = 1; d <= 2; d++) {
        const nx = bomb.x + dx * d, ny = bomb.y + dy * d;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || g[ny][nx] === 'wall') break;
        cells.push({ x: nx, y: ny });
        if (g[ny][nx] === 'inc') {
          g[ny][nx] = '';
          this._score += 10;
          break;
        }
      }
    }
    this._grid = g;
    const until = Date.now() + FLAME_MS;
    this._flames = [...this._flames, ...cells.map(c => ({ ...c, until }))];
    playSfx('hit');
    // Chain-detonate other bombs in blast
    const chained = this._bombs.filter(b => cells.some(c => c.x === b.x && c.y === b.y));
    chained.forEach(b => this._explode(b.id, gen));
    const before = this._bugs.length;
    this._bugs = this._bugs.filter(b => !cells.some(c => c.x === b.x && c.y === b.y));
    const killed = before - this._bugs.length;
    if (killed > 0) {
      this._score += killed * 100;
      playSfx('score');
    }
    if (cells.some(c => c.x === this._player.x && c.y === this._player.y)) this._lose();
    else if (this._bugs.length === 0 && this._player.x === W - 1 && this._player.y === H - 1) this._win();
  }

  _tickBugs() {
    if (this._status !== 'playing') return;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const claimed = new Set(this._bugs.map(b => `${b.x},${b.y}`));
    this._bugs = this._bugs.map(b => {
      claimed.delete(`${b.x},${b.y}`);
      let opts = dirs.map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })).filter(p => this._canWalk(p.x, p.y) && !claimed.has(`${p.x},${p.y}`));
      if (!opts.length) {
        opts = dirs.map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })).filter(p => this._canWalk(p.x, p.y));
      }
      if (!opts.length) { claimed.add(`${b.x},${b.y}`); return b; }
      let pick;
      if (Math.random() < 0.62) {
        const px = this._player.x, py = this._player.y;
        pick = opts.reduce((best, p) => {
          const d = Math.abs(p.x - px) + Math.abs(p.y - py);
          const bd = Math.abs(best.x - px) + Math.abs(best.y - py);
          return d < bd ? p : best;
        }, opts[0]);
      } else {
        pick = opts[Math.floor(Math.random() * opts.length)];
      }
      claimed.add(`${pick.x},${pick.y}`);
      return pick;
    });
    if (this._bugs.some(b => b.x === this._player.x && b.y === this._player.y)) this._lose();
  }

  _lose() {
    if (this._status !== 'playing') return;
    this._status = 'lost';
    playSfx('hit');
    setTimeout(() => { if (this._status === 'lost') playSfx('gameover'); }, 90);
  }

  _win() {
    if (this._status !== 'playing') return;
    this._status = 'won';
    playSfx('win');
  }

  render() {
    const bugsLeft = this._bugs.length;
    const exitOpen = bugsLeft === 0;
    return html`
      <div style="max-width:440px;box-sizing:border-box;margin:0 auto;padding:16px;background:linear-gradient(180deg,#0d1117,#090d12);color:#e6edf3;border-radius:14px;border:1px solid #30363d;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:6px;">
          <strong>💣 BombNow — Score: ${this._score}</strong>
          <span style="display:flex;gap:6px;align-items:center;">
            <span style="font-size:11px;color:${bugsLeft ? '#fca5a5' : '#86efac'};border:1px solid ${bugsLeft ? '#7f1d1d' : '#166534'};padding:2px 7px;border-radius:99px;">🐞 ${bugsLeft} left</span>
            <button @click=${() => this._toggleMute()} aria-label="Toggle sound" title="Toggle sound" style="padding:5px 7px;border-radius:6px;border:1px solid #30363d;background:#161b22;color:#e6edf3;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._reset()} style="padding:5px 10px;border-radius:6px;border:0;background:#22c55e;color:#052e16;font-weight:700;cursor:pointer;">Reset</button>
          </span>
        </div>
        ${this._status !== 'playing' ? html`<div style="margin-bottom:8px;padding:7px;border-radius:6px;text-align:center;font-weight:700;background:${this._status === 'won' ? '#14532d' : '#7f1d1d'};">
          <div>${this._status === 'won' ? '🎉 Shift saved — all bugs cleared!' : '💥 Breached! Try Again'}</div>
          <button @click=${() => this._reset()} style="margin-top:5px;padding:4px 12px;border-radius:5px;border:0;background:#e6edf3;color:#0d1117;font-weight:700;cursor:pointer;font-size:11px;">${this._status === 'won' ? 'Play Again (R)' : 'Retry (R / Enter)'}</button>
        </div>` : (!exitOpen ? '' : html`<div style="margin-bottom:8px;padding:6px;border-radius:6px;text-align:center;font-weight:700;background:#065f46;font-size:12px;">🚪 All bugs cleared — reach the exit door!</div>`)}
        <div style="display:grid;grid-template-columns:repeat(${W},1fr);gap:3px;background:#161b22;padding:6px;border-radius:8px;border:1px solid #21262d;">
          ${this._grid.flatMap((row, y) => row.map((cell, x) => {
            const isP = this._player.x === x && this._player.y === y;
            const isBug = this._bugs.some(b => b.x === x && b.y === y);
            const bomb = this._bombs.find(b => b.x === x && b.y === y);
            const isFlame = this._flames.some(f => f.x === x && f.y === y);
            let bg = '#0d1117';
            if (cell === 'wall') bg = 'linear-gradient(145deg,#3a424d,#252b33)';
            else if (cell === 'inc') bg = 'linear-gradient(145deg,#16a34a,#14532d)';
            else if (cell === 'exit') bg = exitOpen ? 'radial-gradient(circle,#22c55e,#052e16)' : 'linear-gradient(145deg,#1f2937,#111827)';
            let glyph = '';
            if (isFlame) { bg = 'radial-gradient(circle,#fde047,#f97316)'; glyph = '🔥'; }
            else if (isP) glyph = '🤖';
            else if (isBug) glyph = '🐞';
            else if (bomb) glyph = '💣';
            else if (cell === 'inc') glyph = 'INC';
            else if (cell === 'exit') glyph = exitOpen ? '🚪' : '🔒';
            const bombRem = bomb ? Math.max(0, Math.ceil((FUSE_MS - (this._now - bomb.born)) / 100) / 10) : null;
            return html`<div style="position:relative;aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:4px;background:${bg};font-size:${cell === 'inc' ? '9px' : '16px'};font-weight:700;color:#dcfce7;${cell === 'wall' ? 'box-shadow:inset 0 -2px 0 rgba(0,0,0,.35);' : ''}${isFlame ? 'box-shadow:0 0 10px #f97316;' : ''}">
              ${glyph}
              ${bomb ? html`<span style="position:absolute;right:2px;bottom:1px;font-size:8px;color:#fca5a5;">${bombRem?.toFixed(1)}</span>` : ''}
              ${isP && cell === 'exit' ? '' : ''}
            </div>`;
          }))}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px;">
          <div style="display:grid;grid-template-columns:repeat(3,34px);gap:4px;">
            <div></div><button @click=${() => this._move(0, -1)} aria-label="Move up" style="height:30px;border-radius:6px;border:1px solid #30363d;background:#21262d;color:#fff;cursor:pointer;">▲</button><div></div>
            <button @click=${() => this._move(-1, 0)} aria-label="Move left" style="height:30px;border-radius:6px;border:1px solid #30363d;background:#21262d;color:#fff;cursor:pointer;">◀</button>
            <button @click=${() => this._move(0, 1)} aria-label="Move down" style="height:30px;border-radius:6px;border:1px solid #30363d;background:#21262d;color:#fff;cursor:pointer;">▼</button>
            <button @click=${() => this._move(1, 0)} aria-label="Move right" style="height:30px;border-radius:6px;border:1px solid #30363d;background:#21262d;color:#fff;cursor:pointer;">▶</button>
          </div>
          <div style="text-align:right;font-size:10px;color:#8b949e;line-height:1.35;">
            Arrows/WASD move · Space bomb<br>R reset · clear bugs, then exit
          </div>
          <button @click=${() => this._dropBomb()} style="padding:12px 16px;border-radius:10px;border:0;background:#ef4444;color:#fff;font-weight:700;cursor:pointer;">💣 Drop Bomb</button>
        </div>
        <aiux-credit author="Hely Gesler Pasqual" url="https://www.linkedin.com/posts/helygp_servicenow-aiux-lux-ugcPost-7525972453936799746-CPxs/"></aiux-credit>
      </div>
    `;
  }
}
