import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const INITIAL_CIS = [
  { id: 'web', name: 'Portal Edge', layer: 'Business Service', status: 'ok', x: 1, y: 0 },
  { id: 'api', name: 'API Gateway', layer: 'Application Service', status: 'smoke', x: 2, y: 0 },
  { id: 'auth', name: 'SSO Identity', layer: 'Technical Service', status: 'ok', x: 0, y: 1 },
  { id: 'app', name: 'Core App Node', layer: 'App Server', status: 'fire', x: 1, y: 1 },
  { id: 'db', name: 'Primary CMDB', layer: 'Database', status: 'ok', x: 2, y: 1 },
  { id: 'mail', name: 'Notify Relay', layer: 'Integration', status: 'ok', x: 1, y: 2 },
];

@customElement('aiux-csdm-city')
@name('CSDM City')
@description('Isometric SimCity-style CSDM/CMDB island: extinguish P1 fires and clear breached SLAs.')
export default class CsdmCityWidget extends AIUXWidgetElement {
  static properties = {
    _cis: { type: Array, state: true },
    _selected: { type: String, state: true },
    _resolved: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._cis = INITIAL_CIS.map((c) => ({ ...c }));
    this._selected = 'app';
    this._resolved = 0;
    this._timer = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._timer = setInterval(() => {
      const healthy = this._cis.filter((c) => c.status === 'ok');
      if (!healthy.length) return;
      const pick = healthy[Math.floor(Math.random() * healthy.length)];
      const next = Math.random() < 0.5 ? 'fire' : 'smoke';
      this._cis = this._cis.map((c) => (c.id === pick.id ? { ...c, status: next } : c));
    }, 4500);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _resolve(id) {
    this._cis = this._cis.map((c) => {
      if (c.id !== id || c.status === 'ok') return c;
      this._resolved += 1;
      return { ...c, status: 'ok' };
    });
  }

  render() {
    const sel = this._cis.find((c) => c.id === this._selected) || this._cis[0];
    const health = Math.round((this._cis.filter((c) => c.status === 'ok').length / this._cis.length) * 100);
    return html`
      <div style="max-width:560px;margin:0 auto;padding:16px;background:#0c1926;color:#e2e8f0;border-radius:14px;border:1px solid #1e3a5f;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font-size:13px;">
          <strong>CSDM City</strong>
          <span>Health: <b style="color:${health > 66 ? '#4ade80' : '#f87171'}">${health}%</b> · Resolved: <b>${this._resolved}</b></span>
        </div>
        <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:12px;align-items:start;">
          <div style="background:radial-gradient(circle at 50% 50%,#14532d,#0c4a6e);border-radius:12px;padding:16px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
            ${this._cis.map((ci) => {
              const icon = ci.status === 'fire' ? '🔥' : ci.status === 'smoke' ? '💨' : '🏢';
              const bg = ci.status === 'fire' ? '#7f1d1d' : ci.status === 'smoke' ? '#78350f' : '#1e293b';
              return html`
                <button @click=${() => { this._selected = ci.id; }} style="padding:10px 6px;border-radius:8px;border:2px solid ${this._selected === ci.id ? '#38bdf8' : '#334155'};background:${bg};color:#fff;cursor:pointer;text-align:center;">
                  <div style="font-size:22px;">${icon}</div>
                  <div style="font-size:10px;margin-top:4px;">${ci.name}</div>
                </button>
              `;
            })}
          </div>
          <div style="background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:12px;font-size:12px;">
            <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${sel.name}</div>
            <div style="color:#94a3b8;margin-bottom:8px;">${sel.layer}</div>
            <div style="margin-bottom:10px;">
              Status: <b>${sel.status === 'fire' ? '🔥 Critical P1' : sel.status === 'smoke' ? '💨 SLA Breached' : '✅ Healthy'}</b>
            </div>
            <button ?disabled=${sel.status === 'ok'} @click=${() => this._resolve(sel.id)} style="width:100%;padding:8px;border-radius:6px;border:0;background:${sel.status === 'ok' ? '#334155' : '#22c55e'};color:${sel.status === 'ok' ? '#94a3b8' : '#052e16'};font-weight:700;cursor:${sel.status === 'ok' ? 'default' : 'pointer'};">
              ${sel.status === 'ok' ? 'Operational' : 'Resolve Incident'}
            </button>
          </div>
        </div>
        <aiux-credit author="Feodor Venetsianov" url="https://www.linkedin.com/posts/feodorv_servicenow-csdm-cmdb-ugcPost-7503529190986661888-rk4U/"></aiux-credit>
      </div>
    `;
  }
}
