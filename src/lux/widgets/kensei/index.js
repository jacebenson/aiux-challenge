import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const WAVES = [
  { name: 'Ronin Scout', hp: 50, atk: 10 },
  { name: 'Ashigaru Captain', hp: 70, atk: 14 },
  { name: 'Shadow Duelist', hp: 90, atk: 18 },
  { name: 'Shogun Boss', hp: 130, atk: 22 },
];

@customElement('aiux-kensei')
@name('Kensei')
@description('Samurai duel in golden-dusk grassland: timed Parry, Slash, and Focus Strike vs 3 waves + Shogun boss.')
export default class KenseiWidget extends AIUXWidgetElement {
  static properties = {
    _wave: { type: Number, state: true },
    _pHp: { type: Number, state: true },
    _eHp: { type: Number, state: true },
    _telegraph: { type: Boolean, state: true },
    _focus: { type: Number, state: true },
    _msg: { type: String, state: true },
    _done: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._reset();
  }

  _reset() {
    this._wave = 0;
    this._pHp = 100;
    this._eHp = WAVES[0].hp;
    this._telegraph = false;
    this._focus = 0;
    this._done = false;
    this._msg = 'Watch for the crimson glint — Parry to counter!';
    clearInterval(this._timer);
    this._timer = setInterval(() => this._enemyTick(), 1500);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _enemyTick() {
    if (this._done) return;
    if (this._telegraph) {
      const dmg = WAVES[this._wave].atk;
      this._pHp = Math.max(0, this._pHp - dmg);
      this._telegraph = false;
      this._msg = `${WAVES[this._wave].name} struck you for ${dmg}!`;
      if (this._pHp <= 0) { this._done = true; this._msg = 'Fallen in the golden grass. Press Reset.'; clearInterval(this._timer); }
    } else if (Math.random() < 0.65) {
      this._telegraph = true;
      this._msg = '⚡ CRIMSON GLINT! Parry now!';
    }
  }

  _hitEnemy(dmg, label) {
    this._eHp = Math.max(0, this._eHp - dmg);
    this._msg = `${label} (-${dmg})`;
    if (this._eHp <= 0) {
      if (this._wave < WAVES.length - 1) {
        this._wave += 1;
        this._eHp = WAVES[this._wave].hp;
        this._pHp = Math.min(100, this._pHp + 20);
        this._telegraph = false;
        this._msg = `Wave ${this._wave + 1}: ${WAVES[this._wave].name} approaches!`;
      } else {
        this._done = true;
        this._msg = '🌅 KENSEI — All waves & Shogun defeated!';
        clearInterval(this._timer);
      }
    }
  }

  _slash() {
    if (this._done) return;
    this._focus = Math.min(100, this._focus + 20);
    this._hitEnemy(14, 'Katana Slash');
  }

  _parry() {
    if (this._done) return;
    if (this._telegraph) {
      this._telegraph = false;
      this._focus = Math.min(100, this._focus + 50);
      this._hitEnemy(28, 'Perfect Parry Counter!');
    } else {
      this._msg = 'Parried too early!';
    }
  }

  _iaijutsu() {
    if (this._done || this._focus < 100) return;
    this._focus = 0;
    this._hitEnemy(45, 'Iaijutsu Focus Strike!');
  }

  render() {
    const enemy = WAVES[this._wave];
    return html`
      <div style="max-width:440px;margin:0 auto;padding:14px;background:linear-gradient(180deg,#451a03,#78350f 55%,#1c1917 100%);color:#fef3c7;border-radius:14px;border:1px solid #d97706;font-family:Georgia,serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>⚔️ Kensei — Wave ${this._wave + 1}/4</strong>
          <span>Focus: ${this._focus}%</span>
          <button @click=${() => this._reset()} style="padding:3px 8px;border:0;border-radius:4px;background:#f59e0b;color:#1c1917;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        <div style="display:flex;justify-content:space-between;gap:10px;font-size:11px;margin-bottom:8px;">
          <div style="flex:1;">Samurai: ${this._pHp} HP<div style="height:7px;background:#292524;border-radius:3px;"><div style="width:${this._pHp}%;height:100%;background:#22c55e;"></div></div></div>
          <div style="flex:1;">${enemy.name}: ${this._eHp} HP<div style="height:7px;background:#292524;border-radius:3px;"><div style="width:${(this._eHp / enemy.hp) * 100}%;height:100%;background:#ef4444;"></div></div></div>
        </div>
        <div style="height:110px;border-radius:8px;background:linear-gradient(180deg,#f59e0b 0%,#b45309 55%,#365314 55%,#1a2e05 100%);display:flex;justify-content:space-around;align-items:flex-end;padding-bottom:14px;font-size:36px;border:1px solid #b45309;">
          <span>🥷</span>
          <span style="font-size:18px;">${this._telegraph ? '💥' : '🌾'}</span>
          <span>👹</span>
        </div>
        <div style="text-align:center;font-size:12px;color:#fde68a;margin:8px 0;">${this._msg}</div>
        <div style="display:flex;justify-content:center;gap:8px;">
          <button @click=${() => this._slash()} style="padding:6px 12px;border:0;border-radius:6px;background:#dc2626;color:#fff;font-weight:700;cursor:pointer;">Slash</button>
          <button @click=${() => this._parry()} style="padding:6px 12px;border:0;border-radius:6px;background:${this._telegraph ? '#facc15' : '#0284c7'};color:${this._telegraph ? '#1c1917' : '#fff'};font-weight:700;cursor:pointer;">Parry</button>
          <button ?disabled=${this._focus < 100} @click=${() => this._iaijutsu()} style="padding:6px 12px;border:0;border-radius:6px;background:${this._focus >= 100 ? '#f59e0b' : '#44403c'};color:#1c1917;font-weight:700;cursor:pointer;">Iaijutsu</button>
        </div>
        <aiux-credit author="Yogesh Shinde" url="https://www.linkedin.com/posts/ypshinde_servicenow-claudecode-aiux-ugcPost-7538859095488008192-y9aq/"></aiux-credit>
      </div>
    `;
  }
}
