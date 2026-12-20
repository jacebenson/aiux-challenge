import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const FIGHTERS = ['RYU-NOW', 'KEN-OPS', 'CHUN-DB', 'GUILE-SLA', 'BLANKA-IT', 'DHALSIM-AI', 'ZANGIEF-VM', 'VEGA-SEC'];

@customElement('aiux-lux-arcade')
@name('LUX Arcade')
@description('Street Fighter II-style 8-fighter arcade (1P/2P) with special moves and verified match outcomes.')
export default class LuxArcadeWidget extends AIUXWidgetElement {
  static properties = {
    _p1: { type: String, state: true },
    _p2: { type: String, state: true },
    _hp1: { type: Number, state: true },
    _hp2: { type: Number, state: true },
    _mode: { type: String, state: true },
    _log: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._p1 = FIGHTERS[0];
    this._p2 = FIGHTERS[1];
    this._mode = '1P';
    this._reset();
  }

  _reset() {
    this._hp1 = 100;
    this._hp2 = 100;
    this._log = 'ROUND 1 — FIGHT!';
  }

  _attack(who, move, dmg) {
    if (this._hp1 <= 0 || this._hp2 <= 0) return;
    if (who === 1) {
      this._hp2 = Math.max(0, this._hp2 - dmg);
      this._log = `${this._p1} lands ${move} (-${dmg})!`;
      if (this._hp2 <= 0) { this._log = `🏆 ${this._p1} WINS BY K.O.!`; return; }
      if (this._mode === '1P') {
        const cpuDmg = 8 + Math.floor(Math.random() * 14);
        this._hp1 = Math.max(0, this._hp1 - cpuDmg);
        if (this._hp1 <= 0) this._log = `💥 ${this._p2} WINS BY K.O.!`;
      }
    } else {
      this._hp1 = Math.max(0, this._hp1 - dmg);
      this._log = `${this._p2} lands ${move} (-${dmg})!`;
      if (this._hp1 <= 0) this._log = `🏆 ${this._p2} WINS BY K.O.!`;
    }
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#140e24;color:#f8fafc;border-radius:14px;border:2px solid #f59e0b;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong style="color:#facc15;">🥊 LUX Arcade</strong>
          <div style="display:flex;gap:4px;">
            ${['1P', '2P'].map((m) => html`
              <button @click=${() => { this._mode = m; this._reset(); }} style="padding:3px 8px;border:0;border-radius:4px;background:${this._mode === m ? '#f59e0b' : '#312e81'};color:${this._mode === m ? '#111' : '#fff'};font-weight:700;cursor:pointer;">${m}</button>
            `)}
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:8px;font-size:11px;">
          <div style="flex:1;">${this._p1}: ${this._hp1}<div style="height:8px;background:#3f3f46;border-radius:4px;"><div style="height:100%;width:${this._hp1}%;background:#22c55e;border-radius:4px;"></div></div></div>
          <div style="flex:1;text-align:right;">${this._p2}: ${this._hp2}<div style="height:8px;background:#3f3f46;border-radius:4px;"><div style="height:100%;width:${this._hp2}%;background:#ef4444;border-radius:4px;margin-left:auto;"></div></div></div>
        </div>
        <div style="display:flex;justify-content:space-around;align-items:center;height:78px;background:linear-gradient(180deg,#1e1b4b,#312e81);border-radius:8px;margin-bottom:8px;font-size:32px;">
          <span>🥋</span><span style="font-size:13px;color:#facc15;font-weight:700;">VS</span><span>🥊</span>
        </div>
        <div style="text-align:center;font-size:12px;color:#fde047;margin-bottom:8px;">${this._log}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-bottom:8px;">
          <button @click=${() => this._attack(1, 'PUNCH', 10)} style="padding:6px 10px;border:0;border-radius:6px;background:#3b82f6;color:#fff;font-weight:700;cursor:pointer;">P1 Punch</button>
          <button @click=${() => this._attack(1, 'KICK', 14)} style="padding:6px 10px;border:0;border-radius:6px;background:#6366f1;color:#fff;font-weight:700;cursor:pointer;">P1 Kick</button>
          <button @click=${() => this._attack(1, 'HADOUKEN', 22)} style="padding:6px 10px;border:0;border-radius:6px;background:#f59e0b;color:#111;font-weight:700;cursor:pointer;">P1 Special</button>
          ${this._mode === '2P' ? html`<button @click=${() => this._attack(2, 'STRIKE', 15)} style="padding:6px 10px;border:0;border-radius:6px;background:#ef4444;color:#fff;font-weight:700;cursor:pointer;">P2 Strike</button>` : ''}
          <button @click=${() => this._reset()} style="padding:6px 10px;border:0;border-radius:6px;background:#475569;color:#fff;cursor:pointer;">Rematch</button>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center;">
          ${FIGHTERS.map((f) => html`
            <button @click=${() => { this._p1 = f; this._reset(); }} style="padding:3px 6px;border-radius:4px;border:1px solid ${f === this._p1 ? '#facc15' : '#4338ca'};background:#1e1b4b;color:#e2e8f0;font-size:10px;cursor:pointer;">${f}</button>
          `)}
        </div>
        <aiux-credit author="Krishan N." url="https://www.linkedin.com/posts/krishan-navas_servicenow-aiux-lux-ugcPost-7522000307992854528-rH51/"></aiux-credit>
      </div>
    `;
  }
}
