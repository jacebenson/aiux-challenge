import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const REGIONS = [
  { id: 'north', name: 'Ayodhya (North)', note: 'Deepotsav lights millions of diyas along the Sarayu river.' },
  { id: 'west', name: 'Jaipur (West)', note: 'Pink City markets glow with gold lanterns and vibrant rangoli.' },
  { id: 'east', name: 'Kolkata (East)', note: 'Kali Puja illuminates pandals across Bengal.' },
  { id: 'south', name: 'Chennai (South)', note: 'Naraka Chaturdashi begins at dawn with oil baths & kolam.' },
];

@customElement('aiux-diwali-across-india')
@name('Diwali Across India')
@description('Interactive India festival map, virtual rangoli and diya lighting, trivia, and Festival Passport.')
export default class DiwaliAcrossIndiaWidget extends AIUXWidgetElement {
  static properties = {
    _stamps: { type: Array, state: true },
    _active: { type: Object, state: true },
    _diyas: { type: Array, state: true },
    _triviaAns: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._stamps = ['north'];
    this._active = REGIONS[0];
    this._diyas = [true, false, true, false, true, false, true, false, true];
    this._triviaAns = '';
  }

  _visit(r) {
    this._active = r;
    if (!this._stamps.includes(r.id)) this._stamps = [...this._stamps, r.id];
  }

  _toggleDiya(i) {
    this._diyas = this._diyas.map((v, idx) => (idx === i ? !v : v));
  }

  render() {
    const lit = this._diyas.filter(Boolean).length;
    return html`
      <div style="max-width:460px;margin:0 auto;padding:16px;background:linear-gradient(160deg,#2a0a18,#1a0b2e);color:#fef3c7;border-radius:14px;border:1px solid #b45309;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong>🪔 Diwali Across India</strong>
          <span style="font-size:12px;background:#78350f;padding:3px 8px;border-radius:99px;">Passport: ${this._stamps.length}/${REGIONS.length}</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;">
          ${REGIONS.map(r => html`
            <button @click=${() => this._visit(r)} style="padding:8px;border-radius:8px;border:1px solid ${this._active.id === r.id ? '#fbbf24' : '#78350f'};background:${this._stamps.includes(r.id) ? '#451a03' : '#1f0b1a'};color:#fde68a;font-size:12px;text-align:left;cursor:pointer;">
              ${this._stamps.includes(r.id) ? '✨' : '📍'} ${r.name}
            </button>
          `)}
        </div>
        <div style="font-size:12px;background:rgba(0,0,0,0.28);padding:8px 10px;border-radius:8px;margin-bottom:10px;">${this._active.note}</div>
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px;">
          <div style="display:grid;grid-template-columns:repeat(3,38px);gap:5px;">
            ${this._diyas.map((on, i) => html`
              <button @click=${() => this._toggleDiya(i)} style="height:38px;border-radius:8px;border:1px solid #d97706;background:${on ? '#f59e0b' : '#291528'};font-size:18px;cursor:pointer;">${on ? '🪔' : '✦'}</button>
            `)}
          </div>
          <div style="flex:1;font-size:12px;">
            <strong>Rangoli & Diyas (${lit}/9 lit)</strong>
            <div style="margin-top:6px;color:#fcd34d;">Trivia: What does "Deepavali" mean?</div>
            <div style="display:flex;gap:6px;margin-top:4px;">
              <button @click=${() => { this._triviaAns = '✅ Correct! Row of Lights.'; }} style="padding:4px 8px;border-radius:6px;border:0;background:#d97706;color:#fff;font-size:11px;cursor:pointer;">Row of Lights</button>
              <button @click=${() => { this._triviaAns = '❌ Try again — think of lamps!'; }} style="padding:4px 8px;border-radius:6px;border:0;background:#4c1d95;color:#fff;font-size:11px;cursor:pointer;">Harvest Moon</button>
            </div>
            ${this._triviaAns ? html`<div style="margin-top:4px;font-size:11px;color:#86efac;">${this._triviaAns}</div>` : ''}
          </div>
        </div>
        <aiux-credit author="RAMPRIYA SUNDARAMOORTHY" url="https://www.linkedin.com/posts/rampriya-s_servicenow-luxui-aiux-share-7524983284565471232-pR00/"></aiux-credit>
      </div>
    `;
  }
}
