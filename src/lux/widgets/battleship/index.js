import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const SHIPS = [5, 4, 3, 3, 2];

function placeFleet() {
  const g = Array(100).fill(0);
  for (const len of SHIPS) {
    for (let tries = 0; tries < 200; tries++) {
      const h = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (h ? 10 : 11 - len));
      const c = Math.floor(Math.random() * (h ? 11 - len : 10));
      const cells = Array.from({ length: len }, (_, k) => (h ? r * 10 + c + k : (r + k) * 10 + c));
      if (cells.every(i => g[i] === 0)) {
        cells.forEach(i => (g[i] = 1));
        break;
      }
    }
  }
  return g;
}

@customElement('aiux-battleship')
@name('Battleship')
@description('Classic turn-based Battleship: Player 1 Fleet vs Computer Waters on two 10x10 grids.')
export default class BattleshipWidget extends AIUXWidgetElement {
  static properties = {
    _pGrid: { type: Array, state: true },
    _cGrid: { type: Array, state: true },
    _pShots: { type: Array, state: true },
    _cShots: { type: Array, state: true },
    _status: { type: String, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._reset();
  }

  _reset() {
    this._pGrid = placeFleet();
    this._cGrid = placeFleet();
    this._pShots = Array(100).fill(0); // 0=none,1=miss,2=hit
    this._cShots = Array(100).fill(0);
    this._status = "Fire on Computer's Waters!";
    this._over = false;
  }

  _fire(i) {
    if (this._over || this._pShots[i]) return;
    const pShots = [...this._pShots];
    pShots[i] = this._cGrid[i] ? 2 : 1;
    this._pShots = pShots;
    const pHits = pShots.filter(v => v === 2).length;
    const total = SHIPS.reduce((a, b) => a + b, 0);
    if (pHits >= total) {
      this._status = 'Victory! Enemy fleet sunk!';
      this._over = true;
      return;
    }
    // Computer turn
    const cShots = [...this._cShots];
    const avail = cShots.map((v, idx) => (v === 0 ? idx : -1)).filter(idx => idx >= 0);
    const pick = avail[Math.floor(Math.random() * avail.length)];
    cShots[pick] = this._pGrid[pick] ? 2 : 1;
    this._cShots = cShots;
    const cHits = cShots.filter(v => v === 2).length;
    if (cHits >= total) {
      this._status = 'Defeat! Your fleet was sunk.';
      this._over = true;
    } else {
      this._status = `${pShots[i] === 2 ? 'HIT!' : 'Miss.'} Enemy ${cShots[pick] === 2 ? 'hit your ship!' : 'missed.'}`;
    }
  }

  _renderGrid(grid, shots, clickable) {
    return html`<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:2px;background:#0b132b;padding:4px;border-radius:6px;border:1px solid #1e3a5f;">
      ${grid.map((ship, i) => {
        const s = shots[i];
        const bg = s === 2 ? '#ef4444' : s === 1 ? '#334155' : (!clickable && ship ? '#38bdf8' : '#0f172a');
        return html`<button ?disabled=${!clickable || s !== 0 || this._over} @click=${() => clickable && this._fire(i)}
          style="width:22px;height:22px;padding:0;border:0;border-radius:3px;background:${bg};color:#fff;font-size:11px;cursor:${clickable && !s ? 'crosshair' : 'default'};">
          ${s === 2 ? '💥' : s === 1 ? '·' : ''}
        </button>`;
      })}
    </div>`;
  }

  render() {
    return html`
      <div style="max-width:560px;margin:0 auto;padding:16px;background:#0a192f;color:#e2e8f0;border-radius:14px;border:1px solid #1e3a5f;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong>⚓ Battleship</strong>
          <span style="font-size:12px;color:#38bdf8;">${this._status}</span>
          <button @click=${() => this._reset()} style="padding:5px 10px;border-radius:6px;border:0;background:#38bdf8;color:#0a192f;font-weight:700;cursor:pointer;">New Game</button>
        </div>
        <div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;">
          <div><div style="font-size:11px;margin-bottom:4px;color:#94a3b8;">Player 1 Fleet</div>${this._renderGrid(this._pGrid, this._cShots, false)}</div>
          <div><div style="font-size:11px;margin-bottom:4px;color:#94a3b8;">Computer's Waters</div>${this._renderGrid(this._cGrid, this._pShots, true)}</div>
        </div>
        <aiux-credit author="Pankaj Jadhav" url="https://www.linkedin.com/posts/pankaj-jadhav-7b18a0151_servicenow-aiux-generativeai-ugcPost-7529451204486221824-ynDh/"></aiux-credit>
      </div>
    `;
  }
}
