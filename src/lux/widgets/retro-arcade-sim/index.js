import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-retro-arcade-sim')
@name('Retro Arcade Simulator')
@description('Neon purple arcade cabinet with INSERT COIN, CRT screen, multi-game menu, and high scores.')
export default class RetroArcadeSimWidget extends AIUXWidgetElement {
  static properties = {
    _credits: { type: Number, state: true },
    _mode: { type: String, state: true },
    _score: { type: Number, state: true },
    _hi: { type: Number, state: true },
    _pos: { type: Number, state: true },
    _target: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._credits = 0;
    this._mode = 'menu';
    this._score = 0;
    this._hi = 1200;
    this._pos = 4;
    this._target = 2;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _coin() { this._credits += 1; }

  _start(game) {
    if (this._credits <= 0) return;
    this._credits -= 1;
    this._mode = game;
    this._score = 0;
    this._pos = 4;
    this._target = Math.floor(Math.random() * 9);
    clearInterval(this._timer);
    this._timer = setInterval(() => {
      this._target = Math.floor(Math.random() * 9);
    }, 900);
  }

  _hit(i) {
    if (this._mode === 'menu') return;
    if (i === this._target) {
      this._score += 100;
      if (this._score > this._hi) this._hi = this._score;
      this._target = Math.floor(Math.random() * 9);
    } else {
      this._score = Math.max(0, this._score - 25);
    }
  }

  _exit() {
    clearInterval(this._timer);
    this._mode = 'menu';
  }

  render() {
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#2e1065,#0f0720);color:#f5d0fe;border-radius:16px;border:3px solid #a855f7;box-shadow:0 0 18px rgba(168,85,247,0.4);font-family:monospace;">
        <div style="text-align:center;font-weight:900;letter-spacing:2px;color:#e879f9;margin-bottom:8px;">🕹️ RETRO ARCADE SIMULATOR</div>
        <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:8px;color:#38bdf8;">
          <span>CREDITS: ${this._credits}</span>
          <span>SCORE: ${this._score}</span>
          <span>HI: ${this._hi}</span>
        </div>
        <!-- CRT Screen -->
        <div style="background:#050816;border:3px solid #4c1d95;border-radius:10px;padding:14px;min-height:175px;box-shadow:inset 0 0 20px rgba(56,189,248,0.2);">
          ${this._mode === 'menu' ? html`
            <div style="text-align:center;">
              <div style="color:#facc15;margin-bottom:10px;">${this._credits > 0 ? 'SELECT GAME' : 'INSERT COIN TO PLAY'}</div>
              <div style="display:flex;flex-direction:column;gap:6px;max-width:220px;margin:0 auto;">
                ${['WHACK-A-BOT', 'NEON BLASTER', 'PIXEL RUSH'].map(g => html`
                  <button ?disabled=${this._credits <= 0} @click=${() => this._start(g)}
                    style="padding:6px;border:1px solid #a855f7;border-radius:6px;background:${this._credits > 0 ? '#3b0764' : '#1e1b4b'};color:#fff;cursor:${this._credits > 0 ? 'pointer' : 'not-allowed'};">
                    ▶ ${g}
                  </button>
                `)}
              </div>
            </div>
          ` : html`
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:8px;">
              <span style="color:#facc15;">${this._mode}</span>
              <button @click=${() => this._exit()} style="border:0;background:#ef4444;color:#fff;border-radius:4px;padding:2px 6px;cursor:pointer;">EXIT</button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
              ${Array.from({ length: 9 }, (_, i) => html`
                <button @click=${() => this._hit(i)} style="height:42px;border-radius:6px;border:1px solid #6d28d9;background:${i === this._target ? '#e879f9' : '#1e1b4b'};color:#050816;font-size:18px;cursor:pointer;">
                  ${i === this._target ? '👾' : ''}
                </button>
              `)}
            </div>
          `}
        </div>
        <div style="display:flex;justify-content:center;gap:10px;margin-top:10px;">
          <button @click=${() => this._coin()} style="padding:7px 14px;border-radius:8px;border:0;background:#facc15;color:#1e1b4b;font-weight:900;cursor:pointer;">🪙 INSERT COIN</button>
        </div>
        <aiux-credit author="Nishant Kehar" url="https://www.linkedin.com/posts/nishant-kehar_lux-servicenow-ai-ugcPost-7534251303905001472-t7uT/"></aiux-credit>
      </div>
    `;
  }
}
