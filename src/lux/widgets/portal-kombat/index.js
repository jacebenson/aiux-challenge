import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-portal-kombat')
@name('Portal Kombat')
@description('2D fighter with 1P/2P mode toggle, health bars, and punch/kick controls.')
export default class PortalKombatWidget extends AIUXWidgetElement {
  static properties = {
    _mode: { type: String, state: true },
    _p1Hp: { type: Number, state: true },
    _p2Hp: { type: Number, state: true },
    _p1X: { type: Number, state: true },
    _p2X: { type: Number, state: true },
    _log: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._mode = '1P';
    this._reset();
  }

  _reset() {
    this._p1Hp = 100;
    this._p2Hp = 100;
    this._p1X = 100;
    this._p2X = 360;
    this._log = 'FIGHT! Use A/D to move, S/F to strike';
  }

  _attack(who, dmg, moveName) {
    if (this._p1Hp <= 0 || this._p2Hp <= 0) return;
    if (who === 1) {
      this._p2Hp = Math.max(0, this._p2Hp - dmg);
      this._log = `Sub-Zero lands ${moveName}! (-${dmg} HP)`;
      if (this._mode === '1P' && this._p2Hp > 0) {
        setTimeout(() => {
          const cpuDmg = 8 + Math.floor(Math.random() * 10);
          this._p1Hp = Math.max(0, this._p1Hp - cpuDmg);
          this._log = `Kano counters! (-${cpuDmg} HP)`;
        }, 300);
      }
    } else {
      this._p1Hp = Math.max(0, this._p1Hp - dmg);
      this._log = `Kano lands ${moveName}! (-${dmg} HP)`;
    }
  }

  render() {
    const winner = this._p1Hp <= 0 ? 'KANO WINS!' : this._p2Hp <= 0 ? 'SUB-ZERO WINS!' : '';
    return html`
      <div style="max-width:600px;margin:0 auto;padding:20px;background:#111827;color:#fff;border-radius:14px;border:1px solid #374151;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h2 style="margin:0;font-size:22px;">Portal Kombat</h2>
          <div style="display:flex;gap:6px;">
            <button @click=${() => { this._mode = '1P'; this._reset(); }} style="padding:5px 10px;border-radius:999px;border:0;background:${this._mode === '1P' ? '#38bdf8' : '#1f2937'};color:${this._mode === '1P' ? '#0f172a' : '#d1d5db'};font-weight:700;cursor:pointer;font-size:12px;">Basic (1P)</button>
            <button @click=${() => { this._mode = '2P'; this._reset(); }} style="padding:5px 10px;border-radius:999px;border:0;background:${this._mode === '2P' ? '#38bdf8' : '#1f2937'};color:${this._mode === '2P' ? '#0f172a' : '#d1d5db'};font-weight:700;cursor:pointer;font-size:12px;">Multiplayer (2P)</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:12px;">
          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:4px;">SUB-ZERO (${this._p1Hp}%)</div>
            <div style="height:14px;background:#374151;border-radius:999px;overflow:hidden;"><div style="height:100%;width:${this._p1Hp}%;background:#22c55e;"></div></div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px;font-weight:700;margin-bottom:4px;">KANO (${this._p2Hp}%)</div>
            <div style="height:14px;background:#374151;border-radius:999px;overflow:hidden;"><div style="height:100%;width:${this._p2Hp}%;background:#22c55e;margin-left:auto;"></div></div>
          </div>
        </div>

        <div style="position:relative;height:180px;background:linear-gradient(180deg,#1e1b4b 0%,#312e81 65%,#1f2937 65%);border-radius:10px;border:1px solid #4b5563;margin-bottom:12px;display:flex;justify-content:space-around;align-items:flex-end;padding-bottom:20px;">
          <div style="font-size:48px;">🥷</div>
          ${winner ? html`<div style="position:absolute;top:40%;font-size:24px;font-weight:900;color:#facc15;">${winner}</div>` : ''}
          <div style="font-size:48px;">🤖</div>
        </div>

        <div style="text-align:center;font-size:13px;color:#9ca3af;margin-bottom:10px;">${this._log}</div>
        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
          <button @click=${() => this._attack(1, 12, 'Ice Punch')} style="padding:7px 14px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Punch (12)</button>
          <button @click=${() => this._attack(1, 18, 'Freeze Kick')} style="padding:7px 14px;border:0;border-radius:8px;background:#818cf8;color:#fff;font-weight:700;cursor:pointer;">Kick (18)</button>
          ${this._mode === '2P' ? html`<button @click=${() => this._attack(2, 15, 'Laser Strike')} style="padding:7px 14px;border:0;border-radius:8px;background:#f43f5e;color:#fff;font-weight:700;cursor:pointer;">P2 Strike (15)</button>` : ''}
          <button @click=${() => this._reset()} style="padding:7px 12px;border:1px solid #4b5563;border-radius:8px;background:transparent;color:#e5e7eb;cursor:pointer;">Reset</button>
        </div>
      
        <aiux-credit author="Leo Francia" url="https://www.linkedin.com/posts/leojmfrancia_portal-kombat-fighting-the-fight-for-the-ugcPost-7502372144316796930-U49k/"></aiux-credit>
      </div>
    `;
  }
}
