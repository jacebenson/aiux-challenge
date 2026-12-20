import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const REQUESTS = [
  'Add VIP approval to Catalog Item',
  'Custom UI Macro on Incident Form',
  'Sync HR Onboarding to AD',
  'Override OOTB SLA Script Include',
  'New Portal Widget for Facilities',
  'Auto-route P1s via Flow Designer',
];

@customElement('aiux-instance-city')
@name('Instance City')
@description('Isometric city island: choose Standard/Config/Custom for requests; hidden tech debt triggers upgrade X-ray.')
export default class InstanceCityWidget extends AIUXWidgetElement {
  static properties = {
    _tiles: { type: Array, state: true },
    _reqIdx: { type: Number, state: true },
    _happy: { type: Number, state: true },
    _debt: { type: Number, state: true },
    _xray: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._reset();
  }

  _reset() {
    this._tiles = [];
    this._reqIdx = 0;
    this._happy = 70;
    this._debt = 0;
    this._xray = false;
  }

  _build(mode) {
    if (this._tiles.length >= 9) return;
    const cfg = {
      standard: { label: 'STD', color: '#38bdf8', happy: 4, debt: 0 },
      config: { label: 'CFG', color: '#22c55e', happy: 8, debt: 8 },
      custom: { label: 'CST', color: '#f97316', happy: 14, debt: 24 },
    }[mode];
    this._tiles = [...this._tiles, { ...cfg, req: REQUESTS[this._reqIdx % REQUESTS.length] }];
    this._happy = Math.min(100, this._happy + cfg.happy);
    this._debt += cfg.debt;
    this._reqIdx += 1;
    if (this._tiles.length === 9) this._xray = true;
  }

  render() {
    const req = REQUESTS[this._reqIdx % REQUESTS.length];
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:#0f172a;color:#e2e8f0;border-radius:14px;border:1px solid #334155;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>🏙️ Instance City</strong>
          <span>😊 ${this._happy}% | ${this._xray ? `⚠️ Debt: ${this._debt}` : '🔍 Debt: Hidden'}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px;background:#1e293b;border-radius:10px;margin-bottom:10px;">
          ${Array.from({ length: 9 }, (_, i) => {
            const t = this._tiles[i];
            const cracked = this._xray && t && t.debt > 10;
            return html`
              <div style="height:52px;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;font-weight:700;background:${t ? (cracked ? '#7f1d1d' : t.color) : '#0f172a'};color:${t ? '#0f172a' : '#475569'};border:1px dashed ${cracked ? '#ef4444' : '#334155'};">
                ${t ? html`<span style="color:${cracked ? '#fecaca' : '#0f172a'}">${t.label}${cracked ? ' 💥' : ''}</span>` : 'Empty'}
              </div>
            `;
          })}
        </div>
        ${this._tiles.length < 9 ? html`
          <div style="font-size:12px;margin-bottom:8px;color:#93c5fd;">Request #${this._tiles.length + 1}: <b>${req}</b></div>
          <div style="display:flex;gap:6px;">
            <button @click=${() => this._build('standard')} style="flex:1;padding:7px;border:0;border-radius:6px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;font-size:11px;">Standard</button>
            <button @click=${() => this._build('config')} style="flex:1;padding:7px;border:0;border-radius:6px;background:#22c55e;color:#052e16;font-weight:700;cursor:pointer;font-size:11px;">Config</button>
            <button @click=${() => this._build('custom')} style="flex:1;padding:7px;border:0;border-radius:6px;background:#f97316;color:#fff;font-weight:700;cursor:pointer;font-size:11px;">Custom</button>
          </div>
        ` : html`
          <div style="font-size:12px;margin-bottom:8px;color:${this._debt > 60 ? '#fca5a5' : '#86efac'};">
            Upgrade X-Ray complete! ${this._debt > 60 ? 'Heavy customization slowed your upgrade!' : 'Clean upgrade!'}
          </div>
        `}
        <div style="display:flex;gap:6px;margin-top:8px;">
          <button @click=${() => { this._xray = !this._xray; }} style="flex:1;padding:6px;border:1px solid #475569;border-radius:6px;background:#1e293b;color:#f8fafc;cursor:pointer;font-size:11px;">${this._xray ? 'Hide' : 'Run'} Upgrade X-Ray</button>
          <button @click=${() => this._reset()} style="padding:6px 12px;border:0;border-radius:6px;background:#334155;color:#fff;cursor:pointer;font-size:11px;">Reset</button>
        </div>
        <aiux-credit author="Maori Benhassine" url="https://www.linkedin.com/posts/maori-benhassine_pour-laiux-game-challenge-on-a-fait-dune-ugcPost-7521936982181154816-LPiv/"></aiux-credit>
      </div>
    `;
  }
}
