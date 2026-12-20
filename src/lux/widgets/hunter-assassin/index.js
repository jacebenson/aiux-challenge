import "../../components/credit-footer.js";
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

function scopeCss(text, prefix) {
  let out = '';
  let i = 0;
  while (i < text.length) {
    let j = i;
    while (j < text.length && text[j] !== '{' && text[j] !== '}') j++;
    if (j >= text.length) { out += text.slice(i); break; }
    if (text[j] === '}') { out += text.slice(i, j + 1); i = j + 1; continue; }
    const prelude = text.slice(i, j).trim();
    if (prelude.startsWith('@keyframes')) {
      let depth = 0, k = j;
      for (; k < text.length; k++) {
        if (text[k] === '{') depth++;
        else if (text[k] === '}') { depth--; if (depth === 0) break; }
      }
      out += text.slice(i, k + 1);
      i = k + 1;
      continue;
    }
    if (prelude.startsWith('@')) { out += `${prelude} {`; i = j + 1; continue; }
    if (!prelude) { out += '{'; i = j + 1; continue; }
    const sels = prelude.split(',').map((s) => {
      s = s.trim();
      return s === ':host' ? `.${prefix}` : `.${prefix} ${s}`;
    }).join(', ');
    out += `${sels} {`;
    i = j + 1;
    const k = text.indexOf('}', i);
    if (k === -1) { out += text.slice(i); break; }
    out += text.slice(i, k + 1);
    i = k + 1;
  }
  return out;
}

const N = 8;
const MAX_LEVEL = 3;
const LEVELS = [
  { guards: 3, vertical: 0, diamonds: 2 },
  { guards: 4, vertical: 1, diamonds: 3 },
  { guards: 5, vertical: 2, diamonds: 3 },
];

@customElement('aiux-hunter-assassin')
@name('Hunter Assassin')
@description('Top-down stealth arena: dodge guard flashlight cones, Strike enemies, collect diamonds, and clear three escalating arenas.')
export default class HunterAssassinWidget extends AIUXWidgetElement {
  static properties = {
    _p: { type: Object, state: true },
    _guards: { type: Array, state: true },
    _diamondsOnMap: { type: Array, state: true },
    _diamonds: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _level: { type: Number, state: true },
    _dashCd: { type: Number, state: true },
    _msg: { type: String, state: true },
    _over: { type: Object, state: true },
    _muted: { type: Boolean, state: true },
  };
  static _css = `
    :host { display: block; }
    .wrap {
      max-width: 390px; margin: 0 auto; padding: 14px; border-radius: 16px;
      background: radial-gradient(circle at 50% 0%, #1f2937 0%, #0b1120 65%);
      border: 1px solid #374151; color: #e5e7eb; font-family: system-ui, sans-serif;
      box-shadow: 0 12px 32px rgba(0,0,0,.45);
    }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; }
    .stats { display: flex; gap: 8px; align-items: center; font-size: 11px; flex-wrap: wrap; }
    .pill { background: #111827; border: 1px solid #374151; border-radius: 999px; padding: 2px 8px; }
    .pill b { color: #fbbf24; }
    .icon-btn { border: 1px solid #374151; background: #111827; color: #f9fafb; border-radius: 7px; padding: 3px 7px; cursor: pointer; font-size: 12px; }
    .board-wrap { position: relative; width: 100%; max-width: 288px; margin: 0 auto; }
    .board {
      display: grid; grid-template-columns: repeat(${N}, 1fr); gap: 2px; padding: 5px;
      background: #030712; border: 1px solid #1f2937; border-radius: 10px;
      box-shadow: inset 0 0 26px rgba(0,0,0,.8);
    }
    .cell {
      position: relative; aspect-ratio: 1; display: flex; align-items: center; justify-content: center;
      border-radius: 4px; background: #151f2e; font-size: 16px; line-height: 1; overflow: hidden;
      box-shadow: inset 0 0 0 1px rgba(148,163,184,.06);
    }
    .cell.alt { background: #111a27; }
    .cell.cone { background: radial-gradient(circle at 50% 50%, rgba(250,204,21,.55), rgba(250,204,21,.12)); box-shadow: inset 0 0 8px rgba(250,204,21,.35); }
    .cell.cone::after { content: '▸'; position: absolute; color: rgba(250,204,21,.7); font-size: 10px; }
    .cell.cone.left::after { content: '◂'; }
    .cell.cone.up::after { content: '▴'; }
    .cell.cone.down::after { content: '▾'; }
    .cell.self { background: radial-gradient(circle, #10b981, #047857); box-shadow: 0 0 10px rgba(16,185,129,.65); z-index: 1; }
    .cell.guard { background: radial-gradient(circle, #ef4444, #991b1b); box-shadow: 0 0 10px rgba(239,68,68,.55); z-index: 1; }
    .cell.gem { animation: gemPulse 1.2s ease-in-out infinite; }
    @keyframes gemPulse { 50% { box-shadow: inset 0 0 12px rgba(56,189,248,.75); } }
    .overlay {
      position: absolute; inset: 0; border-radius: 10px; background: rgba(3,7,18,.92); z-index: 2;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; padding: 14px;
    }
    .overlay h3 { margin: 0; font-size: 18px; letter-spacing: 1px; }
    .overlay p { margin: 0; font-size: 12px; color: #cbd5e1; }
    .msg { text-align: center; font-size: 11px; color: #fbbf24; margin: 8px 0; min-height: 28px; line-height: 1.35; }
    .pad { display: flex; flex-direction: column; align-items: center; gap: 5px; }
    .row { display: flex; gap: 5px; justify-content: center; }
    .ctrl {
      min-width: 44px; height: 38px; border: 1px solid #334155; border-radius: 8px; background: #1e293b;
      color: #f8fafc; font-size: 15px; cursor: pointer; font-family: inherit; transition: transform .07s, background .12s;
    }
    .ctrl:hover { background: #334155; }
    .ctrl:active { transform: scale(.93); }
    .ctrl.strike { background: linear-gradient(180deg, #f97316, #c2410c); border-color: #fb923c; font-weight: 800; font-size: 12px; padding: 0 12px; }
    .ctrl.dash { background: linear-gradient(180deg, #38bdf8, #0284c7); border-color: #7dd3fc; color: #082f49; font-weight: 800; font-size: 12px; padding: 0 12px; }
    .ctrl:disabled { opacity: .45; cursor: not-allowed; }
    .btn { border: 0; border-radius: 8px; padding: 7px 12px; font-family: inherit; font-weight: 700; font-size: 12px; cursor: pointer; }
    .btn-amber { background: #f59e0b; color: #111827; }
    .btn-cyan { background: #38bdf8; color: #0c4a6e; }
    .btn-ghost { background: #1e293b; color: #e2e8f0; border: 1px solid #475569; }
    .legend { display: flex; justify-content: center; gap: 10px; font-size: 9px; color: #94a3b8; margin-top: 9px; flex-wrap: wrap; }
    .keys { text-align: center; font-size: 9px; color: #64748b; margin-top: 6px; line-height: 1.5; }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._onKey = (e) => this._handleKey(e);
    this._reset();
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') window.addEventListener('keydown', this._onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKey);
  }

  _play(type) {
    if (this._muted) return;
    playSfx(type);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _handleKey(e) {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (['arrowleft', 'a'].includes(k)) { e.preventDefault(); this._move(-1, 0); }
    else if (['arrowright', 'd'].includes(k)) { e.preventDefault(); this._move(1, 0); }
    else if (['arrowup', 'w'].includes(k)) { e.preventDefault(); this._move(0, -1); }
    else if (['arrowdown', 's'].includes(k)) { e.preventDefault(); this._move(0, 1); }
    else if (['x', ' ', 'f'].includes(k)) { e.preventDefault(); if (!e.repeat) this._strike(); }
    else if (k === 'shift') { e.preventDefault(); if (!e.repeat) this._dash(); }
    else if (k === 'r') { e.preventDefault(); this._reset(); }
  }

  _reset() {
    this._diamonds = 0;
    this._lives = 3;
    this._level = 1;
    this._over = null;
    this._setupArena(1);
    this._msg = 'Move next to a guard and Strike! Avoid yellow flashlight cones.';
  }

  _occupied(excludePlayer = true) {
    const set = new Set(this._guards.map((g) => `${g.x},${g.y}`));
    if (excludePlayer) set.add(`${this._p.x},${this._p.y}`);
    (this._diamondsOnMap || []).forEach((d) => set.add(`${d.x},${d.y}`));
    return set;
  }

  _freeCell(occupied) {
    for (let tries = 0; tries < 200; tries++) {
      const x = Math.floor(Math.random() * N);
      const y = Math.floor(Math.random() * N);
      if (!occupied.has(`${x},${y}`)) return { x, y };
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!occupied.has(`${x},${y}`)) return { x, y };
    return { x: 0, y: 0 };
  }

  _setupArena(level) {
    const cfg = LEVELS[Math.min(level - 1, LEVELS.length - 1)];
    this._p = { x: 0, y: N - 1 };
    this._facing = { dx: 0, dy: -1 };
    this._dashCd = 0;
    const guards = [];
    const occ = new Set([`0,${N - 1}`]);
    for (let i = 0; i < cfg.guards; i++) {
      const pos = this._freeCell(occ);
      occ.add(`${pos.x},${pos.y}`);
      const vertical = i < cfg.vertical;
      const dir = Math.random() < 0.5 ? -1 : 1;
      guards.push({
        id: i + 1, x: pos.x, y: pos.y,
        dx: vertical ? 0 : dir, dy: vertical ? dir : 0,
      });
    }
    this._guards = guards;
    const gems = [];
    for (let i = 0; i < cfg.diamonds; i++) {
      const pos = this._freeCell(occ);
      occ.add(`${pos.x},${pos.y}`);
      gems.push(pos);
    }
    this._diamondsOnMap = gems;
  }

  _cones() {
    const set = new Map();
    for (const g of this._guards) {
      for (let k = 1; k <= 2; k++) {
        const x = g.x + g.dx * k;
        const y = g.y + g.dy * k;
        if (x < 0 || x >= N || y < 0 || y >= N) break;
        set.set(`${x},${y}`, g);
      }
    }
    return set;
  }

  _safeSpawn() {
    const cones = this._cones();
    const occupied = new Set(this._guards.map((g) => `${g.x},${g.y}`));
    const order = [];
    for (let y = N - 1; y >= 0; y--) for (let x = 0; x < N; x++) order.push({ x, y });
    return order.find((c) => !occupied.has(`${c.x},${c.y}`) && !cones.has(`${c.x},${c.y}`)) || { x: 0, y: N - 1 };
  }

  _collectGem() {
    const idx = this._diamondsOnMap.findIndex((d) => d.x === this._p.x && d.y === this._p.y);
    if (idx >= 0) {
      this._diamondsOnMap = this._diamondsOnMap.filter((_, i) => i !== idx);
      this._diamonds += 10;
      this._play('score');
      this._msg = 'Diamond collected! +10 💎';
      return true;
    }
    return false;
  }

  _advanceGuards() {
    this._guards = this._guards.map((g) => {
      let nx = g.x + g.dx;
      let ny = g.y + g.dy;
      let dx = g.dx;
      let dy = g.dy;
      if (nx < 0 || nx >= N) { dx = -dx; nx = g.x + dx; }
      if (ny < 0 || ny >= N) { dy = -dy; ny = g.y + dy; }
      return { ...g, x: nx, y: ny, dx, dy };
    });
    if (this._dashCd > 0) this._dashCd -= 1;
  }

  _checkCaught() {
    const cones = this._cones();
    const onGuard = this._guards.some((g) => g.x === this._p.x && g.y === this._p.y);
    if (!onGuard && !cones.has(`${this._p.x},${this._p.y}`)) return false;
    this._lives -= 1;
    this._play('hit');
    if (this._lives <= 0) {
      this._lives = 0;
      this._over = 'lost';
      this._msg = 'Caught! Mission Failed.';
      this._play('gameover');
      return true;
    }
    this._p = this._safeSpawn();
    this._facing = { dx: 0, dy: -1 };
    this._msg = `Spotted by flashlight! -1 ❤️ (${this._lives} left)`;
    return true;
  }

  _move(dx, dy) {
    if (this._over) return;
    const nx = Math.max(0, Math.min(N - 1, this._p.x + dx));
    const ny = Math.max(0, Math.min(N - 1, this._p.y + dy));
    if (nx === this._p.x && ny === this._p.y) return;
    if (this._guards.some((g) => g.x === nx && g.y === ny)) {
      this._msg = 'Guard in the way — Strike (X) from an adjacent tile!';
      return;
    }
    this._p = { x: nx, y: ny };
    this._facing = { dx, dy };
    this._play('blip');
    const gem = this._collectGem();
    this._advanceGuards();
    if (!this._checkCaught() && !gem) this._msg = this._guards.length ? 'Stay out of the yellow cones.' : this._msg;
  }

  _strike() {
    if (this._over) return;
    const idx = this._guards.findIndex((g) => Math.abs(g.x - this._p.x) + Math.abs(g.y - this._p.y) === 1);
    if (idx < 0) {
      this._msg = 'No guard adjacent — move next to one first.';
      this._play('blip');
      return;
    }
    const target = this._guards[idx];
    this._guards = this._guards.filter((_, i) => i !== idx);
    this._diamonds += 10;
    this._play('hit');
    if (this._guards.length === 0) {
      this._clearArena();
      return;
    }
    this._msg = `Silent Strike on guard ${target.id}! +10 💎 (${this._guards.length} left)`;
  }

  _clearArena() {
    if (this._level >= MAX_LEVEL) {
      this._over = 'won';
      this._msg = 'All arenas cleared! Victory!';
      this._play('win');
      return;
    }
    this._level += 1;
    this._setupArena(this._level);
    this._msg = `Arena cleared! Entering Arena ${this._level} — ${this._guards.length} guards.`;
    this._play('win');
  }

  _dash() {
    if (this._over) return;
    if (this._dashCd > 0) {
      this._msg = `Dash recharging (${this._dashCd} move${this._dashCd > 1 ? 's' : ''} left).`;
      return;
    }
    const dir = this._facing && (this._facing.dx || this._facing.dy) ? this._facing : { dx: 0, dy: -1 };
    let moved = 0;
    for (let step = 0; step < 2; step++) {
      const nx = Math.max(0, Math.min(N - 1, this._p.x + dir.dx));
      const ny = Math.max(0, Math.min(N - 1, this._p.y + dir.dy));
      if (nx === this._p.x && ny === this._p.y) break;
      if (this._guards.some((g) => g.x === nx && g.y === ny)) break;
      this._p = { x: nx, y: ny };
      moved += 1;
      this._collectGem();
    }
    if (!moved) { this._msg = 'Blocked — no room to dash.'; return; }
    this._dashCd = 4;
    this._play('shoot');
    this._advanceGuards();
    if (!this._checkCaught()) this._msg = `Dashed ${moved} tiles!`;
  }

  render() {
    const cones = this._cones();
    const guardAt = new Map(this._guards.map((g) => [`${g.x},${g.y}`, g]));
    const gemSet = new Set((this._diamondsOnMap || []).map((d) => `${d.x},${d.y}`));
    return html`
      <div class="ha">
      <style>${STYLES}</style>
      <div class="wrap">
        <div class="head">
          <strong style="font-size:14px;">🥷 Hunter Assassin</strong>
          <div class="stats">
            <span class="pill">Arena <b>${this._level}/${MAX_LEVEL}</b></span>
            <span class="pill">💎 <b>${this._diamonds}</b></span>
            <span class="pill">${'❤️'.repeat(Math.max(0, this._lives)) || '💀'}</span>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="icon-btn" title="Mute" aria-label="Mute" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
            <button class="icon-btn" title="Reset" @click=${() => this._reset()}>↺</button>
          </div>
        </div>
        <div class="board-wrap">
          <div class="board">
            ${Array.from({ length: N * N }, (_, idx) => {
              const x = idx % N;
              const y = Math.floor(idx / N);
              const key = `${x},${y}`;
              const isP = this._p.x === x && this._p.y === y;
              const g = guardAt.get(key);
              const cone = cones.get(key);
              const gem = gemSet.has(key);
              const arrowCls = cone ? (cone.dx < 0 ? 'left' : cone.dx > 0 ? '' : cone.dy < 0 ? 'up' : 'down') : '';
              return html`<div class="cell ${(x + y) % 2 ? 'alt' : ''} ${cone && !g && !isP ? 'cone' : ''} ${arrowCls} ${isP ? 'self' : ''} ${g ? 'guard' : ''} ${gem ? 'gem' : ''}">
                ${isP ? '🥷' : g ? '👮' : gem ? '💎' : ''}
              </div>`;
            })}
          </div>
          ${this._over ? html`
            <div class="overlay">
              <h3 style="color:${this._over === 'won' ? '#4ade80' : '#f87171'};">${this._over === 'won' ? '🏆 VICTORY!' : '💀 MISSION FAILED'}</h3>
              <p>${this._over === 'won' ? 'All three arenas cleared.' : `Caught in Arena ${this._level}.`}</p>
              <p>💎 ${this._diamonds} diamonds collected</p>
              <div style="display:flex;gap:8px;margin-top:4px;">
                <button class="btn btn-cyan" @click=${() => this._reset()}>Play Again</button>
              </div>
            </div>
          ` : ''}
        </div>
        <div class="msg">${this._msg}</div>
        <div class="pad">
          <div class="row">
            <button class="ctrl" aria-label="Move up" @click=${() => this._move(0, -1)}>▲</button>
          </div>
          <div class="row">
            <button class="ctrl" aria-label="Move left" @click=${() => this._move(-1, 0)}>◀</button>
            <button class="ctrl" aria-label="Move down" @click=${() => this._move(0, 1)}>▼</button>
            <button class="ctrl" aria-label="Move right" @click=${() => this._move(1, 0)}>▶</button>
          </div>
          <div class="row" style="margin-top:2px;">
            <button class="ctrl strike" ?disabled=${!!this._over} @click=${() => this._strike()}>Strike (X)</button>
            <button class="ctrl dash" ?disabled=${!!this._over || this._dashCd > 0} @click=${() => this._dash()}>Dash${this._dashCd > 0 ? ` (${this._dashCd})` : ' (Shift)'}</button>
          </div>
        </div>
        <div class="legend">
          <span>🥷 You</span><span>👮 Guard</span><span>💎 +10</span><span style="color:#facc15;">Yellow = flashlight cone</span>
        </div>
        <div class="keys">KEYS: WASD / arrows move · X or Space strike · Shift dash · R restart</div>
        <aiux-credit author="Kanam Ramu" url="https://www.linkedin.com/posts/kanamramu_servicenow-lux-aiux-ugcPost-7533716067467100160-DZLa/"></aiux-credit>
      </div>
      </div>
    `;
  }
}

const STYLES = scopeCss(HunterAssassinWidget._css, 'ha');
