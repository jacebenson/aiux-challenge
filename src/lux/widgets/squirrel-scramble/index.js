import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const RACERS = [
  { name: 'Acorn Alex', color: '#f59e0b' },
  { name: 'Hazelnut Sam', color: '#38bdf8' },
  { name: 'Chestnut Jo', color: '#a78bfa' },
  { name: 'Pecan Pat', color: '#34d399' },
  { name: 'Walnut Kai', color: '#fb7185' },
];

@customElement('aiux-squirrel-scramble')
@name('Squirrel Scramble')
@description('Office coffee-buyer squirrel racing up trees with Chaos mode and Hall of Fame.')
export default class SquirrelScrambleWidget extends AIUXWidgetElement {
  static properties = {
    _pos: { type: Array, state: true },
    _chaos: { type: Boolean, state: true },
    _running: { type: Boolean, state: true },
    _winner: { type: String, state: true },
    _event: { type: String, state: true },
    _hof: { type: Array, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._pos = RACERS.map(() => 0);
    this._chaos = false;
    this._running = false;
    this._winner = '';
    this._event = 'Pick Chaos Mode or race clean to pick the coffee buyer!';
    this._hof = [];
    this._timer = null;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _startRace() {
    clearInterval(this._timer);
    this._pos = RACERS.map(() => 0);
    this._winner = '';
    this._running = true;
    this._event = this._chaos ? '⚡ CHAOS MODE: Watch for espresso boosts & banana slips!' : '🏁 Squirrels are climbing!';
    this._timer = setInterval(() => {
      let msg = this._event;
      const next = this._pos.map((p, i) => {
        let step = 2 + Math.random() * 6;
        if (this._chaos) {
          const r = Math.random();
          if (r < 0.08) { step = 15; msg = `☕ ${RACERS[i].name} chugged espresso! (+15%)`; }
          else if (r < 0.14) { step = -8; msg = `🍌 ${RACERS[i].name} slipped on a branch! (-8%)`; }
        }
        return Math.max(0, Math.min(100, p + step));
      });
      this._pos = next;
      this._event = msg;
      const winIdx = next.findIndex(p => p >= 100);
      if (winIdx !== -1) {
        clearInterval(this._timer);
        this._running = false;
        const w = RACERS[winIdx].name;
        this._winner = w;
        this._event = `🏆 ${w} reached the canopy — ${w} buys coffee!`;
        this._hof = [{ name: w, chaos: this._chaos }, ...this._hof].slice(0, 5);
      }
    }, 120);
  }

  render() {
    return html`
      <div style="max-width:480px;margin:0 auto;padding:18px;background:#0f1b14;color:#ecfdf5;border-radius:14px;border:1px solid #1e3a28;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
          <strong>🐿️ Squirrel Scramble</strong>
          <div style="display:flex;gap:8px;align-items:center;">
            <label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer;">
              <input type="checkbox" .checked=${this._chaos} ?disabled=${this._running} @change=${e => { this._chaos = e.target.checked; }} />
              Chaos Mode
            </label>
            <button @click=${() => this._startRace()} ?disabled=${this._running} style="padding:6px 12px;border-radius:8px;border:0;background:#22c55e;color:#052e16;font-weight:700;cursor:pointer;">${this._running ? 'Racing...' : 'Start Race'}</button>
          </div>
        </div>
        <div style="font-size:12px;color:#86efac;margin-bottom:12px;min-height:18px;">${this._event}</div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;background:#14261c;padding:12px 8px;border-radius:10px;border:1px solid #224230;">
          ${RACERS.map((r, i) => html`
            <div style="display:flex;flex-direction:column;align-items:center;">
              <div style="font-size:11px;margin-bottom:4px;">🌳</div>
              <div style="position:relative;width:16px;height:150px;background:#3f2e21;border-radius:8px;border:1px solid #5c4033;">
                <div style="position:absolute;left:-7px;bottom:${Math.round(this._pos[i] * 1.25)}px;font-size:22px;transition:bottom 0.1s linear;filter:drop-shadow(0 0 4px ${r.color});">🐿️</div>
              </div>
              <div style="font-size:10px;margin-top:6px;text-align:center;color:${r.color};font-weight:600;">${r.name.split(' ')[1]}</div>
            </div>
          `)}
        </div>
        ${this._hof.length ? html`
          <div style="margin-top:12px;font-size:12px;background:#14261c;padding:8px 10px;border-radius:8px;">
            <strong style="color:#fde047;">☕ Coffee Buyer Hall of Fame</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
              ${this._hof.map(h => html`<span style="background:#1e3a28;padding:2px 8px;border-radius:99px;font-size:11px;">${h.name}${h.chaos ? ' ⚡' : ''}</span>`)}
            </div>
          </div>
        ` : ''}
        <aiux-credit author="Michael Herron" url="https://www.linkedin.com/posts/mike-herron-sn_servicenow-aiux-lux-share-7524167945065926656-1sMB/"></aiux-credit>
      </div>
    `;
  }
}
