import "../../components/credit-footer.js";
import { playSfx, setMuted, isMuted } from "../../components/sfx.js";
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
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

const GAMES = [
  { id: 'WHACK-A-BOT', label: 'WHACK-A-BOT', icon: '🤖', pts: 100, penalty: 25, base: 9 },
  { id: 'NEON BLASTER', label: 'NEON BLASTER', icon: '🔫', pts: 150, penalty: 30, base: 6 },
  { id: 'PIXEL RUSH', label: 'PIXEL RUSH', icon: '⚡', pts: 75, penalty: 10, base: 4 },
];
const ROUND_SECS = 30;
const DEFAULT_BESTS = { 'WHACK-A-BOT': 1200, 'NEON BLASTER': 1500, 'PIXEL RUSH': 1000 };
const HI_KEY = 'jsn_arcade_bests';

function loadBests() {
  const base = { ...DEFAULT_BESTS };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(HI_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const g of GAMES) {
        if (Number.isFinite(parsed?.[g.id])) base[g.id] = Math.max(base[g.id], Number(parsed[g.id]));
      }
    }
  } catch {}
  return base;
}

@customElement('aiux-retro-arcade-sim')
@name('Retro Arcade Simulator')
@description('Neon purple arcade cabinet with INSERT COIN, CRT screen, three playable mini-games, high scores, Web Audio SFX, and keyboard controls.')
export default class RetroArcadeSimWidget extends AIUXWidgetElement {
  static properties = {
    _credits: { type: Number, state: true },
    _mode: { type: String, state: true },
    _score: { type: Number, state: true },
    _hi: { type: Number, state: true },
    _bests: { type: Object, state: true },
    _target: { type: Number, state: true },
    _timeLeft: { type: Number, state: true },
    _combo: { type: Number, state: true },
    _over: { type: Boolean, state: true },
    _newBest: { type: Boolean, state: true },
    _running: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };
  static _css = `
    :host { display: block; }
    .cabinet {
      max-width: 440px; margin: 0 auto; padding: 16px; border-radius: 20px;
      background: linear-gradient(180deg, #3b0764 0%, #1e1040 45%, #0b0618 100%);
      border: 3px solid #a855f7; color: #f5d0fe; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      box-shadow: 0 0 24px rgba(168,85,247,.45), inset 0 0 24px rgba(232,121,249,.12);
    }
    .marquee {
      text-align: center; font-weight: 900; letter-spacing: 2.5px; font-size: 17px; color: #f0abfc;
      text-shadow: 0 0 6px #e879f9, 0 0 18px #a855f7, 0 2px 0 #4a044e; padding-bottom: 8px;
      border-bottom: 1px solid rgba(232,121,249,.35); margin-bottom: 10px;
    }
    .hud { display: flex; justify-content: space-between; gap: 6px; font-size: 11px; color: #67e8f9; margin-bottom: 8px; letter-spacing: .5px; }
    .hud strong { color: #fde047; }
    .screen {
      position: relative; overflow: hidden; background: radial-gradient(circle at 50% 15%, #101a3a 0%, #050816 62%);
      border: 3px solid #4c1d95; border-radius: 12px; padding: 14px; min-height: 210px;
      box-shadow: inset 0 0 28px rgba(56,189,248,.22), inset 0 0 60px rgba(0,0,0,.7);
    }
    .screen::after {
      content: ''; pointer-events: none; position: absolute; inset: 0;
      background: repeating-linear-gradient(0deg, rgba(255,255,255,.045) 0 1px, transparent 1px 3px);
      mix-blend-mode: overlay;
    }
    .menu { text-align: center; position: relative; z-index: 1; }
    .prompt { color: #fde047; font-size: 12px; letter-spacing: 1px; margin-bottom: 10px; animation: blink 1.1s steps(2, start) infinite; }
    .game-list { display: flex; flex-direction: column; gap: 6px; max-width: 260px; margin: 0 auto; }
    .game-btn {
      display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 10px;
      border: 1px solid #a855f7; border-radius: 8px; background: linear-gradient(180deg, #4c1d95, #2e1065);
      color: #fff; font-family: inherit; font-size: 12px; font-weight: 700; cursor: pointer; transition: transform .1s, box-shadow .15s;
    }
    .game-btn:not(:disabled):hover { transform: translateY(-1px); box-shadow: 0 0 12px rgba(232,121,249,.6); }
    .game-btn:disabled { background: #1e1b4b; border-color: #312e81; color: #7c7c9a; cursor: not-allowed; }
    .game-btn small { display: block; font-weight: 400; font-size: 9px; color: #c4b5fd; }
    .game-btn:disabled small { color: #6b7280; }
    .play-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 11px; gap: 8px; }
    .timer-wrap { height: 6px; background: #1e1b4b; border-radius: 99px; overflow: hidden; margin-bottom: 10px; }
    .timer-bar { height: 100%; background: linear-gradient(90deg, #22d3ee, #e879f9); transition: width .12s linear; }
    .timer-bar.low { background: linear-gradient(90deg, #f97316, #ef4444); }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .cell {
      height: 46px; border-radius: 8px; border: 1px solid #6d28d9; background: #1e1b4b; color: #050816;
      font-size: 20px; cursor: pointer; transition: background .08s, transform .08s;
    }
    .cell:hover { background: #2e1065; }
    .cell.target {
      background: radial-gradient(circle, #f0abfc 0%, #c026d3 70%); box-shadow: 0 0 14px #e879f9;
      animation: pop .25s ease-out;
    }
    .cell:active { transform: scale(.95); }
    .overlay {
      position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center;
      justify-content: center; gap: 8px; padding: 16px; text-align: center; background: rgba(5,8,22,.92);
      backdrop-filter: blur(2px);
    }
    .overlay h3 { margin: 0; font-size: 20px; letter-spacing: 1.5px; color: #fde047; text-shadow: 0 0 12px #facc15; }
    .overlay p { margin: 0; font-size: 12px; color: #e9d5ff; }
    .overlay .new-best { color: #4ade80; font-weight: 800; letter-spacing: 1px; animation: blink 1s steps(2, start) infinite; }
    .overlay .btn-row { display: flex; gap: 8px; margin-top: 4px; }
    .btn { border: 0; border-radius: 8px; padding: 8px 14px; font-family: inherit; font-weight: 800; cursor: pointer; font-size: 12px; }
    .btn:disabled { opacity: .45; cursor: not-allowed; }
    .btn-yellow { background: #facc15; color: #1e1b4b; }
    .btn-cyan { background: #38bdf8; color: #082f49; }
    .btn-ghost { background: #1e293b; color: #e2e8f0; border: 1px solid #475569; }
    .btn-red { background: #ef4444; color: #fff; padding: 3px 8px; font-size: 10px; }
    .bottom { display: flex; justify-content: center; align-items: center; gap: 10px; margin-top: 12px; }
    .coin-btn {
      padding: 9px 18px; border-radius: 999px; border: 0; background: linear-gradient(180deg, #fde047, #eab308);
      color: #422006; font-family: inherit; font-weight: 900; letter-spacing: 1px; cursor: pointer;
      box-shadow: 0 3px 0 #854d0e, 0 0 14px rgba(250,204,21,.35); transition: transform .08s, box-shadow .08s;
    }
    .coin-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 #854d0e; }
    .icon-btn { border: 1px solid #7e22ce; background: #2e1065; color: #f5d0fe; border-radius: 8px; padding: 7px 10px; cursor: pointer; font-size: 13px; }
    .keys { text-align: center; font-size: 9px; color: #a78bfa; margin-top: 9px; letter-spacing: .4px; line-height: 1.5; }
    @keyframes blink { 50% { opacity: .35; } }
    @keyframes pop { 0% { transform: scale(.75); } 100% { transform: scale(1); } }
  `;

  constructor() {
    super();
    this._credits = 0;
    this._mode = 'menu';
    this._score = 0;
    this._bests = loadBests();
    this._hi = Math.max(...Object.values(this._bests));
    this._target = 4;
    this._timeLeft = ROUND_SECS;
    this._combo = 0;
    this._over = false;
    this._newBest = false;
    this._running = false;
    this._muted = isMuted();
    this._tickCount = 0;
    this._onKey = (e) => this._handleKey(e);
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') window.addEventListener('keydown', this._onKey);
    if (this._running && !this._over && this._mode !== 'menu') this._startTimer();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  _handleKey(e) {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (this._mode === 'menu') {
      if (k === 'c' || k === ' ' || k === 'enter') { e.preventDefault(); this._coin(); }
      else if (k >= '1' && k <= '3') { e.preventDefault(); this._start(GAMES[Number(k) - 1].id); }
      return;
    }
    if (k === 'escape') { e.preventDefault(); this._exit(); return; }
    if (k >= '1' && k <= '9') { e.preventDefault(); this._hit(Number(k) - 1); return; }
    if (k === ' ' || k === 'arrowup' || k === 'arrowdown') e.preventDefault();
  }

  _coin() {
    if (this._credits >= 9) return;
    this._credits += 1;
    this._play('blip');
  }

  _game() {
    return GAMES.find((g) => g.id === this._mode) || null;
  }

  _play(type) {
    if (this._muted) return;
    playSfx(type);
  }

  _speed() {
    const g = this._game();
    if (!g) return 6;
    return Math.max(2, g.base - Math.floor(this._score / 300));
  }

  _randTarget(avoid) {
    let n = Math.floor(Math.random() * 9);
    if (n === avoid) n = (n + 1 + Math.floor(Math.random() * 8)) % 9;
    return n;
  }

  _start(game) {
    if (!game || this._credits <= 0) return;
    this._credits -= 1;
    this._mode = game;
    this._score = 0;
    this._combo = 0;
    this._timeLeft = ROUND_SECS;
    this._tickCount = 0;
    this._over = false;
    this._newBest = false;
    this._running = true;
    this._target = this._randTarget(-1);
    this._startTimer();
    this._play('blip');
  }

  _startTimer() {
    clearInterval(this._timer);
    this._timer = setInterval(() => this._tick(), 100);
  }

  _tick() {
    if (!this._running || this._over || this._mode === 'menu') return;
    this._tickCount += 1;
    this._timeLeft = Math.max(0, Math.round((this._timeLeft - 0.1) * 10) / 10);
    if (this._timeLeft <= 0) { this._end(); return; }
    if (this._tickCount % this._speed() === 0) {
      this._target = this._randTarget(this._target);
    }
  }

  _hit(i) {
    const g = this._game();
    if (!g || !this._running || this._over) return;
    if (i === this._target) {
      const bonus = Math.min(5, this._combo) * 10;
      this._score += g.pts + bonus;
      this._combo += 1;
      this._target = this._randTarget(this._target);
      this._play('score');
    } else {
      this._score = Math.max(0, this._score - g.penalty);
      this._combo = 0;
      this._play('hit');
    }
  }

  _end() {
    clearInterval(this._timer);
    this._running = false;
    this._over = true;
    const g = this._game();
    const prevBest = g ? this._bests[g.id] || 0 : 0;
    this._newBest = !!g && this._score > prevBest;
    if (this._newBest) {
      this._bests = { ...this._bests, [g.id]: this._score };
      this._hi = Math.max(...Object.values(this._bests));
      try { localStorage.setItem(HI_KEY, JSON.stringify(this._bests)); } catch {}
    }
    this._play(this._newBest ? 'win' : 'gameover');
  }

  _exit() {
    clearInterval(this._timer);
    this._mode = 'menu';
    this._running = false;
    this._over = false;
    this._combo = 0;
    this._play('blip');
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  render() {
    const g = this._game();
    const timerPct = Math.max(0, Math.min(100, (this._timeLeft / ROUND_SECS) * 100));
    return html`
      <div class="ras">
      <style>${STYLES}</style>
      <div class="cabinet">
        <div class="marquee">🕹️ RETRO ARCADE SIMULATOR</div>
        <div class="hud">
          <span>CREDITS: <strong>${this._credits}</strong></span>
          <span>SCORE: <strong>${this._score}</strong></span>
          <span>HI: <strong>${this._hi}</strong></span>
          <button class="icon-btn" title="Mute" aria-label="Mute" @click=${() => this._toggleMute()} style="padding:1px 6px;font-size:11px;">${this._muted ? '🔇' : '🔊'}</button>
        </div>
        <div class="screen">
          ${this._mode === 'menu' ? html`
            <div class="menu">
              <div class="prompt">${this._credits > 0 ? 'SELECT GAME' : 'INSERT COIN TO PLAY'}</div>
              <div class="game-list">
                ${GAMES.map((game, idx) => html`
                  <button class="game-btn" ?disabled=${this._credits <= 0} @click=${() => this._start(game.id)}>
                    <span>${idx + 1}. ${game.icon} ${game.label}<small>${game.pts} pts / hit</small></span>
                    <small>BEST ${this._bests[game.id]}</small>
                  </button>
                `)}
              </div>
              ${this._over ? html`<div style="margin-top:10px;font-size:11px;color:#4ade80;">Game over — insert coin to play again!</div>` : ''}
            </div>
          ` : html`
            <div class="play-head">
              <span style="color:#fde047;font-weight:800;">${g?.icon} ${this._mode}</span>
              <span style="color:#c4b5fd;">${this._timeLeft.toFixed(1)}s${this._combo > 1 ? ` · x${this._combo}` : ''}</span>
              <button class="btn btn-red" @click=${() => this._exit()}>EXIT</button>
            </div>
            <div class="timer-wrap"><div class="timer-bar ${this._timeLeft <= 8 ? 'low' : ''}" style="width:${timerPct}%"></div></div>
            <div class="grid">
              ${Array.from({ length: 9 }, (_, i) => html`
                <button class="cell ${i === this._target && this._running ? 'target' : ''}" aria-label="Cell ${i + 1}" @click=${() => this._hit(i)}>
                  ${i === this._target && this._running ? '👾' : ''}
                </button>
              `)}
            </div>
            ${this._over ? html`
              <div class="overlay">
                <h3>TIME UP!</h3>
                <p>${this._mode} score: <strong style="color:#fde047;">${this._score}</strong></p>
                ${this._newBest ? html`<div class="new-best">★ NEW HIGH SCORE ★</div>` : html`<p>BEST ${this._bests[this._mode]}</p>`}
                <div class="btn-row">
                  <button class="btn btn-cyan" ?disabled=${this._credits <= 0} @click=${() => this._start(this._mode)}>Play Again${this._credits <= 0 ? ' (coin)' : ''}</button>
                  <button class="btn btn-ghost" @click=${() => this._exit()}>Menu</button>
                </div>
              </div>
            ` : ''}
          `}
        </div>
        <div class="bottom">
          <button class="coin-btn" @click=${() => this._coin()}>🪙 INSERT COIN</button>
          ${this._mode === 'menu' && this._credits > 0 ? html`<button class="btn btn-cyan" @click=${() => this._start(GAMES[0].id)}>▶ PLAY</button>` : ''}
        </div>
        <div class="keys">KEYS: C coin · 1-3 pick game · 1-9 hit cells · ESC exit</div>
        <aiux-credit author="Nishant Kehar" url="https://www.linkedin.com/posts/nishant-kehar_lux-servicenow-ai-ugcPost-7534251303905001472-t7uT/"></aiux-credit>
      </div>
      </div>
    `;
  }
}

const STYLES = scopeCss(RetroArcadeSimWidget._css, 'ras');
