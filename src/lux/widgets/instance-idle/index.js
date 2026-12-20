import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const TIERS = [
  { name: 'Junior Admin', cost: 10, rps: 1 },
  { name: 'Business Rule', cost: 40, rps: 4 },
  { name: 'Flow Designer', cost: 150, rps: 12 },
  { name: 'Virtual Agent', cost: 500, rps: 35 },
  { name: 'IntegrationHub', cost: 1800, rps: 95 },
  { name: 'Predictive Intel', cost: 6000, rps: 260 },
  { name: 'Now Assist', cost: 20000, rps: 750 },
  { name: 'Autonomous Ops', cost: 75000, rps: 2200 },
];

@customElement('aiux-instance-idle')
@name('Instance Idle')
@description('Dark-mode incremental game: resolve tickets (+1 RP), buy 8 automation tiers, handle P1 alerts, and prestige.')
export default class InstanceIdleWidget extends AIUXWidgetElement {
  static properties = {
    _rp: { type: Number, state: true },
    _owned: { type: Array, state: true },
    _prestige: { type: Number, state: true },
    _p1: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._rp = 0;
    this._owned = TIERS.map(() => 0);
    this._prestige = 0;
    this._p1 = false;
    this._timer = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._timer = setInterval(() => {
      const rps = this._rps();
      if (rps > 0) this._rp += rps / 2;
      if (!this._p1 && Math.random() < 0.06) this._p1 = true;
    }, 500);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _mult() { return 1 + this._prestige * 0.5; }
  _rps() { return TIERS.reduce((s, t, i) => s + t.rps * this._owned[i], 0) * this._mult(); }
  _cost(i) { return Math.round(TIERS[i].cost * Math.pow(1.18, this._owned[i])); }

  _buy(i) {
    const c = this._cost(i);
    if (this._rp < c) return;
    this._rp -= c;
    const next = [...this._owned];
    next[i] += 1;
    this._owned = next;
  }

  _doPrestige() {
    if (this._rp < 1000) return;
    this._prestige += 1;
    this._rp = 0;
    this._owned = TIERS.map(() => 0);
  }

  render() {
    const rps = this._rps();
    const demand = Math.max(1, Math.round(rps * 0.75 + 2));
    const cap = Math.max(1, Math.round(rps + 2));
    return html`
      <div style="max-width:480px;margin:0 auto;padding:16px;background:#0f172a;color:#e2e8f0;border-radius:14px;border:1px solid #1e293b;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <div style="font-size:20px;font-weight:800;">${Math.floor(this._rp).toLocaleString()} RP</div>
            <div style="font-size:11px;color:#94a3b8;">${rps.toFixed(1)} RP/s · SLA Cap ${cap}/${demand} · Prestige x${this._mult().toFixed(1)}</div>
          </div>
          <button @click=${() => { this._rp += this._mult(); }} style="padding:10px 14px;border-radius:8px;border:0;background:#22c55e;color:#052e16;font-weight:800;cursor:pointer;">+ Resolve Ticket</button>
        </div>
        ${this._p1 ? html`
          <button @click=${() => { this._p1 = false; this._rp += Math.max(25, rps * 5); }} style="width:100%;margin-bottom:10px;padding:8px;border-radius:8px;border:1px solid #ef4444;background:#7f1d1d;color:#fff;font-weight:700;cursor:pointer;">
            🚨 P1 ALERT! Click to resolve for bonus RP
          </button>
        ` : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;">
          ${TIERS.map((t, i) => {
            const c = this._cost(i);
            const can = this._rp >= c;
            return html`
              <button ?disabled=${!can} @click=${() => this._buy(i)} style="text-align:left;padding:8px;border-radius:8px;border:1px solid ${can ? '#38bdf8' : '#1e293b'};background:#1e293b;color:${can ? '#fff' : '#64748b'};cursor:${can ? 'pointer' : 'default'};font-size:11px;">
                <div style="font-weight:700;">${t.name} (${this._owned[i]})</div>
                <div>Cost: ${c.toLocaleString()} RP · +${t.rps}/s</div>
              </button>
            `;
          })}
        </div>
        <button ?disabled=${this._rp < 1000} @click=${() => this._doPrestige()} style="width:100%;padding:7px;border-radius:6px;border:0;background:${this._rp >= 1000 ? '#a855f7' : '#1e293b'};color:${this._rp >= 1000 ? '#fff' : '#64748b'};font-weight:700;font-size:12px;cursor:${this._rp >= 1000 ? 'pointer' : 'default'};">
          Upgrade Instance (Prestige at 1,000 RP → +50% multiplier)
        </button>
        <aiux-credit author="Roman Haas" url="https://www.linkedin.com/posts/roman-haas_servicenow-aiux-servicenowdev-ugcPost-7504921958174613504-qpOA/"></aiux-credit>
      </div>
    `;
  }
}
