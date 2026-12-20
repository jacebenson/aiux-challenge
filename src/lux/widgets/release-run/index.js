import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description, server } = decorators;

const RELEASES = [
  { name: 'Aspen', flag: '🇺🇸' }, { name: 'Berlin', flag: '🇩🇪' }, { name: 'Calgary', flag: '🇨🇦' },
  { name: 'Dublin', flag: '🇮🇪' }, { name: 'Eureka', flag: '🇺🇸' }, { name: 'Fuji', flag: '🇯🇵' },
  { name: 'Geneva', flag: '🇨🇭' }, { name: 'Helsinki', flag: '🇫🇮' }, { name: 'Istanbul', flag: '🇹🇷' },
  { name: 'Jakarta', flag: '🇮🇩' }, { name: 'Kingston', flag: '🇯🇲' }, { name: 'London', flag: '🇬🇧' },
  { name: 'Madrid', flag: '🇪🇸' }, { name: 'New York', flag: '🇺🇸' }, { name: 'Orlando', flag: '🇺🇸' },
  { name: 'Paris', flag: '🇫🇷' }, { name: 'Quebec', flag: '🇨🇦' }, { name: 'Rome', flag: '🇮🇹' },
  { name: 'San Diego', flag: '🇺🇸' }, { name: 'Tokyo', flag: '🇯🇵' }, { name: 'Utah', flag: '🇺🇸' },
  { name: 'Vancouver', flag: '🇨🇦' }, { name: 'Washington DC', flag: '🇺🇸' }, { name: 'Xanadu', flag: '🇲🇳' },
  { name: 'Yokohama', flag: '🇯🇵' }, { name: 'Zurich', flag: '🇨🇭' },
];

const GRID = 16;

@customElement('aiux-release-run')
@name('Release Run')
@description('Collect all 26 ServiceNow city releases A–Z (Aspen to Zurich) in a neon Snake run.')
@server('./server-script.js')
export default class ReleaseRunWidget extends AIUXWidgetElement {
  static properties = {
    _snake: { type: Array, state: true },
    _dir: { type: Object, state: true },
    _food: { type: Object, state: true },
    _releaseIdx: { type: Number, state: true },
    _score: { type: Number, state: true },
    _highScore: { type: Number, state: true },
    _seconds: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _gameOver: { type: Boolean, state: true },
    _won: { type: Boolean, state: true },
  };

  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._highScore = 0;
    this._initBoard();
  }

  _initBoard() {
    this._snake = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
    this._dir = { x: 1, y: 0 };
    this._releaseIdx = 0;
    this._score = 0;
    this._seconds = 0;
    this._running = false;
    this._gameOver = false;
    this._won = false;
    this._food = this._spawnFood();
  }

  _spawnFood() {
    const occupied = new Set(this._snake.map((s) => `${s.x},${s.y}`));
    let x, y;
    do {
      x = Math.floor(Math.random() * GRID);
      y = Math.floor(Math.random() * GRID);
    } while (occupied.has(`${x},${y}`));
    return { x, y };
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const map = {
          ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
          ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
          ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
          ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 },
        };
        const next = map[e.key];
        if (!next) return;
        e.preventDefault();
        this._setDir(next);
      };
      window.addEventListener('keydown', this._onKey);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._onKey) {
      window.removeEventListener('keydown', this._onKey);
    }
    this._stopTimers();
  }

  _stopTimers() {
    clearInterval(this._tickTimer);
    clearInterval(this._clockTimer);
  }

  _start() {
    if (this._gameOver || this._won) this._initBoard();
    if (this._running) return;
    this._running = true;
    this._stopTimers();
    this._tickTimer = setInterval(() => this._tick(), 140);
    this._clockTimer = setInterval(() => { this._seconds += 1; }, 1000);
  }

  _pause() {
    this._running = false;
    this._stopTimers();
  }

  _setDir(next) {
    if (this._dir.x + next.x === 0 && this._dir.y + next.y === 0) return;
    this._dir = next;
    if (!this._running && !this._gameOver && !this._won) this._start();
  }

  _tick() {
    const head = { x: this._snake[0].x + this._dir.x, y: this._snake[0].y + this._dir.y };
    if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID || this._snake.some((s) => s.x === head.x && s.y === head.y)) {
      this._gameOver = true;
      this._running = false;
      this._stopTimers();
      return;
    }
    const nextSnake = [head, ...this._snake];
    if (head.x === this._food.x && head.y === this._food.y) {
      this._score += 100;
      if (this._score > this._highScore) this._highScore = this._score;
      this._releaseIdx += 1;
      if (this._releaseIdx >= RELEASES.length) {
        this._won = true;
        this._running = false;
        this._stopTimers();
      } else {
        this._food = this._spawnFood();
      }
    } else {
      nextSnake.pop();
    }
    this._snake = nextSnake;
  }

  _fmtTime() {
    const m = String(Math.floor(this._seconds / 60)).padStart(2, '0');
    const s = String(this._seconds % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  render() {
    const currentRelease = RELEASES[this._releaseIdx] || RELEASES[RELEASES.length - 1];
    const instanceRel = this.data?.instanceRelease || 'Australia';
    const snakeMap = new Map(this._snake.map((s, i) => [`${s.x},${s.y}`, i]));

    return html`
      <div style="max-width:560px;margin:0 auto;padding:20px;font-family:system-ui,-apple-system,sans-serif;color:#f8fafc;background:#0f0a1f;border-radius:16px;border:1px solid #2e1d57;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div>
            <h2 style="margin:0;font-size:22px;color:#fff;">Release Run</h2>
            <div style="font-size:12px;color:#a78bfa;">Instance release: <strong>${instanceRel}</strong></div>
          </div>
          <span style="font-size:12px;padding:4px 10px;border-radius:999px;background:#4c1d95;color:#ede9fe;font-weight:600;">
            ${this._releaseIdx} of ${RELEASES.length} releases
          </span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
          <div style="background:#1a1033;border:1px solid #31205e;border-radius:10px;padding:10px 12px;">
            <div style="font-size:11px;color:#94a3b8;">SCORE</div>
            <div style="font-size:20px;font-weight:700;color:#38bdf8;">${this._score}</div>
          </div>
          <div style="background:#1a1033;border:1px solid #31205e;border-radius:10px;padding:10px 12px;">
            <div style="font-size:11px;color:#94a3b8;">HIGH SCORE</div>
            <div style="font-size:20px;font-weight:700;color:#c084fc;">${this._highScore}</div>
          </div>
          <div style="background:#1a1033;border:1px solid #31205e;border-radius:10px;padding:10px 12px;">
            <div style="font-size:11px;color:#94a3b8;">TIME</div>
            <div style="font-size:18px;font-weight:700;">${this._fmtTime()}</div>
          </div>
          <div style="background:#1a1033;border:1px solid #31205e;border-radius:10px;padding:10px 12px;">
            <div style="font-size:11px;color:#94a3b8;">NEXT</div>
            <div style="font-size:16px;font-weight:700;color:#34d399;">${currentRelease.flag} ${currentRelease.name.toUpperCase()}</div>
          </div>
        </div>

        <div style="position:relative;display:grid;grid-template-columns:repeat(${GRID},1fr);gap:1px;background:#1e1340;border:2px solid #4c1d95;border-radius:10px;padding:4px;aspect-ratio:1/1;">
          ${Array.from({ length: GRID * GRID }, (_, idx) => {
            const x = idx % GRID;
            const y = Math.floor(idx / GRID);
            const key = `${x},${y}`;
            const sIdx = snakeMap.get(key);
            const isFood = this._food.x === x && this._food.y === y;
            let bg = '#120b26';
            if (sIdx === 0) bg = '#38bdf8';
            else if (sIdx !== undefined) bg = '#a855f7';
            return html`<div style="background:${bg};border-radius:3px;display:flex;align-items:center;justify-content:center;font-size:14px;">${isFood ? currentRelease.flag : ''}</div>`;
          })}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:12px;">
          <div style="display:flex;gap:8px;">
            <button @click=${() => (this._running ? this._pause() : this._start())} style="padding:8px 14px;border:0;border-radius:8px;background:#38bdf8;color:#0f0a1f;font-weight:700;cursor:pointer;">
              ${this._running ? 'Pause' : this._gameOver ? 'Play Again' : 'Start'}
            </button>
            <button @click=${() => { this._stopTimers(); this._initBoard(); }} style="padding:8px 12px;border:1px solid #4c1d95;border-radius:8px;background:transparent;color:#e2e8f0;cursor:pointer;">Reset</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,34px);gap:4px;">
            <div></div>
            <button @click=${() => this._setDir({ x: 0, y: -1 })} style="height:30px;border-radius:6px;border:1px solid #4c1d95;background:#1a1033;color:#fff;cursor:pointer;">▲</button>
            <div></div>
            <button @click=${() => this._setDir({ x: -1, y: 0 })} style="height:30px;border-radius:6px;border:1px solid #4c1d95;background:#1a1033;color:#fff;cursor:pointer;">◀</button>
            <button @click=${() => this._setDir({ x: 0, y: 1 })} style="height:30px;border-radius:6px;border:1px solid #4c1d95;background:#1a1033;color:#fff;cursor:pointer;">▼</button>
            <button @click=${() => this._setDir({ x: 1, y: 0 })} style="height:30px;border-radius:6px;border:1px solid #4c1d95;background:#1a1033;color:#fff;cursor:pointer;">▶</button>
          </div>
        </div>

        ${this._gameOver ? html`<div style="margin-top:10px;color:#fca5a5;font-weight:700;text-align:center;">Game Over! Reached ${currentRelease.name} (${this._score} pts)</div>` : ''}
        ${this._won ? html`<div style="margin-top:10px;color:#34d399;font-weight:700;text-align:center;">🎉 All 26 Releases Collected! (${this._score} pts)</div>` : ''}

        <div style="margin-top:12px;font-size:11px;color:#94a3b8;display:flex;flex-wrap:wrap;gap:4px;">
          ${RELEASES.slice(0, this._releaseIdx).map((r) => html`<span style="padding:2px 6px;border-radius:999px;background:#1a1033;border:1px solid #31205e;color:#e2e8f0;">${r.flag} ${r.name}</span>`)}
        </div>
      
        <aiux-credit author="Paweł Pietryka" url="https://www.linkedin.com/posts/pawel-pietryka_servicenow-aiux-servicenowdev-ugcPost-7501259119828381698-QaEt/"></aiux-credit>
      </div>
    `;
  }
}
