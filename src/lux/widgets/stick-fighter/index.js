import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const CLASSES = [
  { name: 'Brawler', atk: 12, sp: 24, icon: '🥊' },
  { name: 'Swordsman', atk: 14, sp: 28, icon: '⚔️' },
  { name: 'Spearman', atk: 11, sp: 26, icon: '🔱' },
];

@customElement('aiux-stick-fighter')
@name('Stick Fighter')
@description('2D night-mountain arena fighter (Brawler, Swordsman, Spearman) with charged specials and Best-of-3 rounds.')
export default class StickFighterWidget extends AIUXWidgetElement {
  static properties = {
    _cls: { type: Number, state: true },
    _pHp: { type: Number, state: true },
    _eHp: { type: Number, state: true },
    _charge: { type: Number, state: true },
    _pWins: { type: Number, state: true },
    _eWins: { type: Number, state: true },
    _log: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._cls = 0;
    this._resetMatch();
  }

  _resetMatch() {
    this._pWins = 0;
    this._eWins = 0;
    this._resetRound('Choose fighter & strike! Best of 3.');
  }

  _resetRound(msg) {
    this._pHp = 100;
    this._eHp = 100;
    this._charge = 0;
    this._log = msg;
  }

  _act(type) {
    if (this._pWins >= 2 || this._eWins >= 2) return;
    const f = CLASSES[this._cls];
    let pDmg = 0, block = false;
    if (type === 'strike') { pDmg = f.atk + Math.floor(Math.random() * 6); this._charge = Math.min(100, this._charge + 35); }
    else if (type === 'special') { if (this._charge < 100) return; pDmg = f.sp; this._charge = 0; }
    else if (type === 'block') { block = true; this._charge = Math.min(100, this._charge + 25); }

    this._eHp = Math.max(0, this._eHp - pDmg);
    if (this._eHp <= 0) {
      this._pWins += 1;
      if (this._pWins >= 2) this._log = '🏆 VICTORY! You won the Best-of-3!';
      else this._resetRound(`Round won! (${this._pWins}-${this._eWins})`);
      return;
    }
    const eDmg = Math.max(2, (10 + Math.floor(Math.random() * 9)) - (block ? 10 : 0));
    this._pHp = Math.max(0, this._pHp - eDmg);
    if (this._pHp <= 0) {
      this._eWins += 1;
      if (this._eWins >= 2) this._log = '💀 DEFEAT! CPU won the Best-of-3.';
      else this._resetRound(`Round lost! (${this._pWins}-${this._eWins})`);
      return;
    }
    this._log = `${type === 'block' ? 'Blocked!' : `Hit for ${pDmg}!`} CPU dealt ${eDmg}.`;
  }

  render() {
    const f = CLASSES[this._cls];
    return html`
      <div style="max-width:440px;margin:0 auto;padding:14px;background:linear-gradient(180deg,#0f172a,#1e1b4b);color:#e2e8f0;border-radius:14px;border:1px solid #4338ca;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>🥋 Stick Fighter (${this._pWins}–${this._eWins})</strong>
          <div style="display:flex;gap:4px;">
            ${CLASSES.map((c, i) => html`<button @click=${() => (this._cls = i)} style="padding:2px 6px;border-radius:4px;border:0;background:${i === this._cls ? '#f59e0b' : '#334155'};color:#fff;font-size:11px;cursor:pointer;">${c.icon} ${c.name}</button>`)}
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:8px;font-size:11px;">
          <div style="flex:1;">P1 (${f.name}): ${this._pHp}%<div style="height:8px;background:#1e293b;border-radius:4px;"><div style="width:${this._pHp}%;height:100%;background:#22c55e;border-radius:4px;"></div></div></div>
          <div style="flex:1;">CPU: ${this._eHp}%<div style="height:8px;background:#1e293b;border-radius:4px;"><div style="width:${this._eHp}%;height:100%;background:#ef4444;border-radius:4px;"></div></div></div>
        </div>
        <!-- Night-mountain arena -->
        <div style="height:120px;border-radius:8px;background:linear-gradient(180deg,#020617 0%,#1e1b4b 65%,#0f172a 65%);display:flex;justify-content:space-around;align-items:flex-end;padding-bottom:14px;font-size:38px;border:1px solid #312e81;">
          <span>${f.icon}</span>
          <span style="font-size:12px;color:#facc15;align-self:center;">VS</span>
          <span>🥷</span>
        </div>
        <div style="text-align:center;font-size:12px;color:#38bdf8;margin:8px 0;">${this._log}</div>
        <div style="display:flex;justify-content:center;gap:8px;">
          <button @click=${() => this._act('strike')} style="padding:6px 12px;border:0;border-radius:6px;background:#ef4444;color:#fff;font-weight:700;cursor:pointer;">Strike</button>
          <button @click=${() => this._act('block')} style="padding:6px 12px;border:0;border-radius:6px;background:#3b82f6;color:#fff;font-weight:700;cursor:pointer;">Block</button>
          <button ?disabled=${this._charge < 100} @click=${() => this._act('special')} style="padding:6px 12px;border:0;border-radius:6px;background:${this._charge >= 100 ? '#facc15' : '#475569'};color:#0f172a;font-weight:700;cursor:pointer;">Special (${this._charge}%)</button>
          <button @click=${() => this._resetMatch()} style="padding:6px 10px;border:0;border-radius:6px;background:#334155;color:#fff;cursor:pointer;">Reset</button>
        </div>
        <aiux-credit author="Deepak kumar Mishra" url="https://www.linkedin.com/posts/deepak-kumar-mishra-2b0b56201_servicenow-lux-aiux-ugcPost-7538514403332198400-5qgx/"></aiux-credit>
      </div>
    `;
  }
}
