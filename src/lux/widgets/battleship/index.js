import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const SHIPS = [5, 4, 3, 3, 2];
const TOTAL = SHIPS.reduce((a, b) => a + b, 0);
const COLS = 'ABCDEFGHIJ';

function placeFleet() {
  const g = Array(100).fill(0);
  SHIPS.forEach((len, idx) => {
    const id = idx + 1;
    for (let tries = 0; tries < 200; tries++) {
      const h = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (h ? 10 : 11 - len));
      const c = Math.floor(Math.random() * (h ? 11 - len : 10));
      const cells = Array.from({ length: len }, (_, k) => (h ? r * 10 + c + k : (r + k) * 10 + c));
      if (cells.every(i => g[i] === 0)) {
        cells.forEach(i => (g[i] = id));
        break;
      }
    }
  });
  return g;
}

function sunkFlags(grid, shots) {
  return SHIPS.map((_, idx) => {
    const id = idx + 1;
    let found = false;
    let allHit = true;
    for (let i = 0; i < 100; i++) {
      if (grid[i] === id) {
        found = true;
        if (shots[i] !== 2) allHit = false;
      }
    }
    return found && allHit;
  });
}

@customElement('aiux-battleship')
@name('Battleship')
@description('Classic turn-based Battleship with fleet tracker, smart computer fire, sound effects, and a win/lose overlay.')
export default class BattleshipWidget extends AIUXWidgetElement {
  static properties = {
    _pGrid: { type: Array, state: true },
    _cGrid: { type: Array, state: true },
    _pShots: { type: Array, state: true },
    _cShots: { type: Array, state: true },
    _status: { type: String, state: true },
    _over: { type: Boolean, state: true },
    _winner: { type: String, state: true },
    _turn: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _sunkC: { type: Array, state: true },
    _sunkP: { type: Array, state: true },
    _shots: { type: Number, state: true },
    _hits: { type: Number, state: true },
  };
  static styles = css`
    :host { display: block; }
    .wrap { max-width: 640px; margin: 0 auto; padding: 16px; background: #0a192f; color: #e2e8f0; border-radius: 14px; border: 1px solid #1e3a5f; font-family: system-ui, sans-serif; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
    .tip { padding: 4px 8px; border-radius: 6px; background: #112240; border: 1px solid #1e3a5f; font-size: 11px; color: #7dd3fc; letter-spacing: .3px; }
    .grids { display: flex; gap: 16px; justify-content: center; flex-wrap: wrap; }
    .board { display: grid; grid-template-columns: 16px repeat(10, 22px); grid-template-rows: 16px repeat(10, 22px); gap: 2px; }
    .lbl { display: flex; align-items: center; justify-content: center; font-size: 9px; color: #64748b; font-weight: 700; }
    .boardwrap { padding: 6px; background: #0b132b; border-radius: 8px; border: 1px solid #1e3a5f; }
    .cell { width: 22px; height: 22px; padding: 0; border: 0; border-radius: 3px; background: #0f172a; color: #fff; font-size: 11px; line-height: 1; box-shadow: inset 0 0 0 1px rgba(56,189,248,.08); }
    .cell.ship { background: linear-gradient(180deg, #38bdf8, #0284c7); box-shadow: inset 0 1px 0 rgba(255,255,255,.4); }
    .cell.sunk { background: #334155; }
    .cell.miss { background: #1e293b; color: #64748b; }
    .cell.hit { background: radial-gradient(circle, #f87171, #b91c1c); box-shadow: 0 0 6px rgba(239,68,68,.7); }
    .cell.fire { cursor: crosshair; }
    .cell.fire:hover { background: #1e3a5f; box-shadow: inset 0 0 0 1px #38bdf8; }
    .cell.fire:disabled { cursor: default; }
    .fleet { display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; margin-top: 8px; font-size: 10px; }
    .chip { padding: 2px 6px; border-radius: 4px; background: #112240; border: 1px solid #1e3a5f; color: #7dd3fc; }
    .chip.dead { color: #64748b; text-decoration: line-through; border-color: #334155; }
    .status { text-align: center; margin-top: 10px; font-size: 12px; color: #38bdf8; min-height: 18px; }
    .overlay { position: absolute; inset: 0; background: rgba(10,25,47,.92); border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; }
    .btn { padding: 6px 12px; border-radius: 6px; border: 0; background: #38bdf8; color: #0a192f; font-weight: 800; cursor: pointer; }
    .btn.ghost { background: #1e293b; color: #e2e8f0; border: 1px solid #334155; }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._reset();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this._aiTimer);
  }

  _reset() {
    clearTimeout(this._aiTimer);
    this._pGrid = placeFleet();
    this._cGrid = placeFleet();
    this._pShots = Array(100).fill(0);
    this._cShots = Array(100).fill(0);
    this._sunkC = SHIPS.map(() => false);
    this._sunkP = SHIPS.map(() => false);
    this._status = 'Fire on Computer\'s Waters!';
    this._over = false;
    this._winner = '';
    this._turn = 'player';
    this._shots = 0;
    this._hits = 0;
    this._aiQueue = [];
    this._aiTried = Array(100).fill(false);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _fire(i) {
    if (this._over || this._turn !== 'player' || this._pShots[i]) return;
    const pShots = [...this._pShots];
    pShots[i] = this._cGrid[i] ? 2 : 1;
    this._pShots = pShots;
    this._shots += 1;
    const hit = pShots[i] === 2;
    if (hit) this._hits += 1;
    playSfx(hit ? 'hit' : 'blip');
    const sunkC = sunkFlags(this._cGrid, pShots);
    const newSunk = sunkC.some((s, idx) => s && !this._sunkC[idx]);
    this._sunkC = sunkC;
    if (newSunk) playSfx('score');
    const pHits = pShots.filter(v => v === 2).length;
    if (pHits >= TOTAL) {
      this._status = 'Victory! Enemy fleet sunk!';
      this._over = true;
      this._winner = 'player';
      playSfx('win');
      return;
    }
    this._prevHit = hit;
    this._turn = 'enemy';
    this._status = `${hit ? '💥 HIT!' : 'Miss.'} Computer is returning fire...`;
    this._aiTimer = setTimeout(() => this._enemyTurn(), 600);
  }

  _enemyTurn() {
    if (this._over) return;
    const cShots = [...this._cShots];
    let pick = -1;
    while (pick === -1 && this._aiQueue.length) {
      const cand = this._aiQueue.shift();
      if (cShots[cand] === 0) pick = cand;
    }
    if (pick === -1) {
      const avail = [];
      for (let idx = 0; idx < 100; idx++) {
        if (cShots[idx] === 0) {
          const r = Math.floor(idx / 10);
          const c = idx % 10;
          if ((r + c) % 2 === 0) avail.push(idx);
        }
      }
      const pool = avail.length ? avail : cShots.map((v, idx) => (v === 0 ? idx : -1)).filter(idx => idx >= 0);
      if (!pool.length) return;
      pick = pool[Math.floor(Math.random() * pool.length)];
    }
    const cHit = Boolean(this._pGrid[pick]);
    cShots[pick] = cHit ? 2 : 1;
    this._cShots = cShots;
    if (cHit) {
      playSfx('hit');
      const r = Math.floor(pick / 10);
      const c = pick % 10;
      [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([nr, nc]) => {
        if (nr >= 0 && nr < 10 && nc >= 0 && nc < 10) {
          const ni = nr * 10 + nc;
          if (cShots[ni] === 0) this._aiQueue.push(ni);
        }
      });
    }
    const sunkP = sunkFlags(this._pGrid, cShots);
    const newSunk = sunkP.some((s, idx) => s && !this._sunkP[idx]);
    this._sunkP = sunkP;
    if (newSunk) playSfx('score');
    const cHits = cShots.filter(v => v === 2).length;
    if (cHits >= TOTAL) {
      this._status = 'Defeat! Your fleet was sunk.';
      this._over = true;
      this._winner = 'enemy';
      playSfx('gameover');
      return;
    }
    this._turn = 'player';
    this._status = `${this._prevHit ? '💥 HIT!' : 'Miss.'} Computer ${cHit ? 'hit your ship!' : 'missed.'}`;
  }

  _renderGrid(grid, shots, clickable, sunk) {
    return html`
      <div class="board">
        <div class="lbl"></div>
        ${COLS.split('').map(c => html`<div class="lbl">${c}</div>`)}
        ${Array.from({ length: 10 }, (_, r) => html`
          <div class="lbl">${r + 1}</div>
          ${Array.from({ length: 10 }, (_, c) => {
            const i = r * 10 + c;
            const s = shots[i];
            const ship = grid[i];
            const isSunk = ship && sunk[ship - 1];
            let cls = 'cell';
            if (s === 2) cls += ' hit';
            else if (s === 1) cls += ' miss';
            else if (ship && (!clickable || isSunk)) cls += isSunk ? ' sunk' : ' ship';
            if (clickable && !s && !this._over && this._turn === 'player') cls += ' fire';
            return html`<button class=${cls} ?disabled=${!clickable || s !== 0 || this._over || this._turn !== 'player'}
              @click=${() => clickable && this._fire(i)} title="${COLS[c]}${r + 1}">${s === 2 ? '💥' : s === 1 ? '·' : ''}</button>`;
          })}
        `)}
      </div>
    `;
  }

  render() {
    const acc = this._shots ? Math.round((this._hits / this._shots) * 100) : 0;
    const cRemain = TOTAL - this._pShots.filter(v => v === 2).length;
    return html`
      <style>${this.constructor.styles.cssText}</style>
      <div class="wrap">
        <div class="top">
          <strong>⚓ Battleship</strong>
          <span class="tip">${this._turn === 'player' && !this._over ? '🎯 YOUR TURN' : this._over ? 'GAME OVER' : '⏳ ENEMY TURN'}</span>
          <span style="font-size:11px;color:#94a3b8;">Shots ${this._shots} · Acc ${acc}%</span>
          <span style="display:flex;gap:6px;">
            <button class="btn ghost" @click=${() => this._toggleMute()} title="Mute">${this._muted ? '🔇' : '🔊'}</button>
            <button class="btn" @click=${() => this._reset()}>New Game</button>
          </span>
        </div>
        <div class="grids">
          <div>
            <div style="font-size:11px;margin-bottom:4px;color:#94a3b8;display:flex;justify-content:space-between;">
              <span>Player 1 Fleet</span><span>${TOTAL - this._cShots.filter(v => v === 2).length} hull left</span>
            </div>
            <div style="position:relative;" class="boardwrap">
              ${this._renderGrid(this._pGrid, this._cShots, false, this._sunkP)}
              ${this._over && this._winner === 'enemy' ? html`
                <div class="overlay">
                  <div style="font-size:20px;font-weight:900;color:#f87171;">FLEET SUNK</div>
                  <div style="font-size:12px;">Computer wins · ${this._shots} shots fired</div>
                  <button class="btn" @click=${() => this._reset()}>Play Again</button>
                </div>` : ''}
            </div>
            <div class="fleet">
              ${SHIPS.map((len, idx) => html`<span class="chip ${this._sunkP[idx] ? 'dead' : ''}">${'▪'.repeat(len)}</span>`)}
            </div>
          </div>
          <div>
            <div style="font-size:11px;margin-bottom:4px;color:#94a3b8;display:flex;justify-content:space-between;">
              <span>Computer's Waters</span><span>${cRemain} hull to sink</span>
            </div>
            <div style="position:relative;" class="boardwrap">
              ${this._renderGrid(this._cGrid, this._pShots, true, this._sunkC)}
              ${this._over && this._winner === 'player' ? html`
                <div class="overlay">
                  <div style="font-size:20px;font-weight:900;color:#4ade80;">VICTORY!</div>
                  <div style="font-size:12px;">${this._shots} shots · ${acc}% accuracy</div>
                  <button class="btn" @click=${() => this._reset()}>Play Again</button>
                </div>` : ''}
            </div>
            <div class="fleet">
              ${SHIPS.map((len, idx) => html`<span class="chip ${this._sunkC[idx] ? 'dead' : ''}">${'▪'.repeat(len)}</span>`)}
            </div>
          </div>
        </div>
        <div class="status">${this._status}</div>
        <aiux-credit author="Pankaj Jadhav" url="https://www.linkedin.com/posts/pankaj-jadhav-7b18a0151_servicenow-aiux-generativeai-ugcPost-7529451204486221824-ynDh/"></aiux-credit>
      </div>
    `;
  }
}
