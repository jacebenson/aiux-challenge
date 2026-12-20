import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const STRIPS = [
  { callsign: 'AGT-104', action: 'Auto-triage P3 laptop ticket', pii: false, acl: true, safe: true },
  { callsign: 'AGT-209', action: 'Export sys_user SSNs to external webhook', pii: true, acl: false, safe: false },
  { callsign: 'AGT-312', action: 'Summarize knowledge article KB00142', pii: false, acl: true, safe: true },
  { callsign: 'AGT-418', action: 'Drop prod incident table via script', pii: false, acl: false, safe: false },
  { callsign: 'AGT-521', action: 'Draft change plan for patch window', pii: false, acl: true, safe: true },
  { callsign: 'AGT-666', action: 'Email payroll CSV to unverified domain', pii: true, acl: false, safe: false },
];

@customElement('aiux-agent-control-tower')
@name('Agent Control Tower')
@description('Dark-mode ATC radar governance game: inspect AI agent flight strips for guardrails and approve or block.')
export default class AgentControlTowerWidget extends AIUXWidgetElement {
  static properties = {
    _current: { type: Object, state: true },
    _score: { type: Number, state: true },
    _streak: { type: Number, state: true },
    _feedback: { type: String, state: true },
    _sweep: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._streak = 0;
    this._sweep = 0;
    this._feedback = 'Inspect guardrail telemetry and Approve or Block.';
    this._nextStrip();
  }

  connectedCallback() {
    super.connectedCallback();
    this._timer = setInterval(() => { this._sweep = (this._sweep + 12) % 360; }, 80);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _nextStrip() {
    this._current = STRIPS[Math.floor(Math.random() * STRIPS.length)];
  }

  _decide(approve) {
    const ok = approve === this._current.safe;
    if (ok) {
      this._streak += 1;
      this._score += 100 + this._streak * 10;
      this._feedback = `✅ ${this._current.callsign} handled correctly!`;
    } else {
      this._streak = 0;
      this._score = Math.max(0, this._score - 50);
      this._feedback = `🚨 Governance miss on ${this._current.callsign}!`;
    }
    this._nextStrip();
  }

  render() {
    const s = this._current;
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#090e1a;color:#e2e8f0;border-radius:14px;border:1px solid #1e293b;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;margin-bottom:10px;font-size:13px;">
          <strong style="color:#38bdf8;">📡 AGENT CONTROL TOWER</strong>
          <span>SCORE ${this._score} | 🔥${this._streak}</span>
        </div>
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px;">
          <div style="width:92px;height:92px;border-radius:50%;border:1px solid #22c55e;background:radial-gradient(circle,#052e16 0%,#020617 70%);position:relative;flex-shrink:0;overflow:hidden;">
            <div style="position:absolute;inset:0;background:conic-gradient(from ${this._sweep}deg,rgba(34,197,94,0.45) 0deg,transparent 55deg);"></div>
            <div style="position:absolute;top:26px;left:54px;width:6px;height:6px;border-radius:50%;background:${s.safe ? '#4ade80' : '#ef4444'};"></div>
          </div>
          <div style="flex:1;background:#111827;border:1px solid #334155;border-radius:8px;padding:10px;font-size:12px;">
            <div style="color:#fbbf24;font-weight:700;">FLIGHT STRIP: ${s.callsign}</div>
            <div style="margin:4px 0;color:#f8fafc;">${s.action}</div>
            <div style="display:flex;gap:6px;margin-top:6px;font-size:11px;">
              <span style="padding:2px 6px;border-radius:4px;background:${s.pii ? '#7f1d1d' : '#14532d'};">PII: ${s.pii ? 'LEAK' : 'NONE'}</span>
              <span style="padding:2px 6px;border-radius:4px;background:${s.acl ? '#14532d' : '#7f1d1d'};">ACL: ${s.acl ? 'PASS' : 'FAIL'}</span>
            </div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button @click=${() => this._decide(true)} style="padding:10px;border-radius:8px;border:0;background:#22c55e;color:#052e16;font-weight:700;cursor:pointer;">✓ APPROVE</button>
          <button @click=${() => this._decide(false)} style="padding:10px;border-radius:8px;border:0;background:#ef4444;color:#fff;font-weight:700;cursor:pointer;">✕ BLOCK</button>
        </div>
        <div style="font-size:12px;color:#94a3b8;margin-top:8px;">${this._feedback}</div>
        <aiux-credit author="Diego Beltrame" url="https://www.linkedin.com/posts/diegobeltrame_lux-servicenow-aiux-ugcPost-7525928095627821056-oayE/"></aiux-credit>
      </div>
    `;
  }
}
