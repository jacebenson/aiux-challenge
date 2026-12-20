import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const RACKS = ['PROD-DB-01', 'MID-SRV-02', 'AUTH-SSO-03', 'CMDB-NODE-04', 'FLOW-ENG-05', 'MAIL-GW-06'];
const QUIPS = [
  'Sysadmin: "WHO UNPLUGGED PROD?!"',
  'PagerDuty: 14 P1 alerts firing!',
  'NOC: "It was definitely DNS."',
  'Sysadmin: "I JUST sat down for lunch!"',
  'VP Ops: "Where is our 99.99% SLA?!"',
];

@customElement('aiux-data-center')
@name('Data Center (UpTime)')
@description('Satirical 3x2 bare-metal server rack grid: shut down servers to annoy sysadmins.')
export default class DataCenterWidget extends AIUXWidgetElement {
  static properties = {
    _online: { type: Array, state: true },
    _annoyance: { type: Number, state: true },
    _log: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._online = RACKS.map(() => true);
    this._annoyance = 0;
    this._log = 'All racks humming at 99.99% UpTime. Click a rack to pull the plug!';
  }

  connectedCallback() {
    super.connectedCallback();
    this._timer = setInterval(() => {
      const down = this._online.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      if (down.length > 0 && Math.random() < 0.45) {
        const pick = down[Math.floor(Math.random() * down.length)];
        const next = [...this._online];
        next[pick] = true;
        this._online = next;
        this._log = `Sysadmin frantically rebooted ${RACKS[pick]}!`;
      }
    }, 2200);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _toggleRack(i) {
    const next = [...this._online];
    if (next[i]) {
      next[i] = false;
      this._online = next;
      this._annoyance += 15;
      this._log = `${RACKS[i]} DOWN — ${QUIPS[Math.floor(Math.random() * QUIPS.length)]}`;
    }
  }

  render() {
    const upCount = this._online.filter(Boolean).length;
    const uptime = Math.round((upCount / RACKS.length) * 100);
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:#0b0f19;color:#e2e8f0;border-radius:14px;border:1px solid #1e293b;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:12px;">
          <strong>🖥️ Data Center (UpTime)</strong>
          <span>UPTIME: <b style="color:${uptime > 50 ? '#22c55e' : '#ef4444'}">${uptime}%</b> | 😤 ${this._annoyance}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
          ${RACKS.map((label, i) => {
            const on = this._online[i];
            return html`
              <button @click=${() => this._toggleRack(i)} style="padding:12px 8px;border-radius:8px;border:1px solid ${on ? '#14532d' : '#7f1d1d'};background:${on ? '#111827' : '#1f0c0c'};color:#e2e8f0;cursor:pointer;text-align:left;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span style="width:9px;height:9px;border-radius:50%;background:${on ? '#22c55e' : '#ef4444'};box-shadow:0 0 8px ${on ? '#22c55e' : '#ef4444'};"></span>
                  <span style="font-size:10px;color:${on ? '#86efac' : '#fca5a5'};">${on ? 'ONLINE' : 'OFFLINE'}</span>
                </div>
                <div style="height:4px;background:#1e293b;margin-bottom:4px;"></div>
                <div style="height:4px;background:#1e293b;margin-bottom:6px;"></div>
                <div style="font-size:10px;font-weight:700;">${label}</div>
              </button>
            `;
          })}
        </div>
        <div style="margin-top:10px;padding:8px;background:#111827;border-radius:6px;font-size:11px;color:#fbbf24;">${this._log}</div>
        <aiux-credit author="Roger Poore" url="https://www.linkedin.com/posts/roger-poore-1867374_aiux-servicenow-aiexperiencelab-ugcPost-7513771700958978048--AZ-/"></aiux-credit>
      </div>
    `;
  }
}
