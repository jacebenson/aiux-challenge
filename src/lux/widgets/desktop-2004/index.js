import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-desktop-2004')
@name('Desktop 2004')
@description('Nostalgic 2000s CRT BIOS boot into Windows XP Bliss desktop with Messenger chat alerts.')
export default class Desktop2004Widget extends AIUXWidgetElement {
  static properties = {
    _booted: { type: Boolean, state: true },
    _chatOpen: { type: Boolean, state: true },
    _messages: { type: Array, state: true },
    _draft: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._booted = false;
    this._chatOpen = true;
    this._messages = [{ from: 'SysAdmin_04', text: 'nudge! Did you finish patching the XP SP2 server? :-)' }];
    this._draft = '';
  }

  connectedCallback() {
    super.connectedCallback();
    this._bootTimer = setTimeout(() => { this._booted = true; }, 1400);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this._bootTimer);
  }

  _send() {
    const t = this._draft.trim();
    if (!t) return;
    this._messages = [...this._messages, { from: 'You', text: t }, { from: 'SysAdmin_04', text: 'brb grabbing Mountain Dew, ping me on MSN!' }];
    this._draft = '';
  }

  render() {
    return html`
      <div style="max-width:460px;margin:0 auto;padding:12px;background:#1e293b;border-radius:14px;border:3px solid #475569;font-family:Tahoma,system-ui,sans-serif;">
        ${!this._booted ? html`
          <div style="height:240px;background:#000;color:#d1d5db;font-family:monospace;font-size:12px;padding:14px;border-radius:6px;">
            <div>Award Modular BIOS v6.00PG (2004)</div>
            <div>Memory Test: 524288K OK</div>
            <div>Detecting IDE Drives ... ServiceNow_XP_HD0</div>
            <div style="margin-top:16px;color:#4ade80;">Booting Windows XP Bliss...</div>
            <button @click=${() => { this._booted = true; }} style="margin-top:14px;padding:4px 8px;background:#334155;color:#fff;border:0;cursor:pointer;">Skip BIOS</button>
          </div>
        ` : html`
          <div style="position:relative;height:240px;border-radius:6px;overflow:hidden;background:linear-gradient(180deg,#3b82f6 0%,#93c5fd 55%,#4ade80 56%,#16a34a 100%);">
            <div style="padding:10px;display:flex;flex-direction:column;gap:10px;width:72px;">
              <button @click=${() => { this._chatOpen = !this._chatOpen; }} style="background:transparent;border:0;color:#fff;text-shadow:0 1px 2px #000;font-size:11px;cursor:pointer;">💬<br/>Messenger</button>
              <button @click=${() => { this._booted = false; this._bootTimer = setTimeout(() => { this._booted = true; }, 1200); }} style="background:transparent;border:0;color:#fff;text-shadow:0 1px 2px #000;font-size:11px;cursor:pointer;">🖥️<br/>Reboot</button>
            </div>
            ${this._chatOpen ? html`
              <div style="position:absolute;top:14px;right:12px;width:270px;background:#ece9d8;color:#111;border:2px solid #1d4ed8;border-radius:6px;box-shadow:0 6px 18px rgba(0,0,0,0.35);font-size:11px;">
                <div style="background:linear-gradient(90deg,#1d4ed8,#3b82f6);color:#fff;padding:4px 8px;display:flex;justify-content:space-between;font-weight:700;">
                  <span>💬 MSN Messenger — Chat</span>
                  <button @click=${() => { this._chatOpen = false; }} style="background:#ef4444;color:#fff;border:0;border-radius:3px;cursor:pointer;padding:0 5px;">×</button>
                </div>
                <div style="height:105px;overflow:auto;background:#fff;padding:6px;border-bottom:1px solid #cbd5e1;">
                  ${this._messages.map(m => html`<div style="margin-bottom:4px;"><strong>${m.from}:</strong> ${m.text}</div>`)}
                </div>
                <div style="display:flex;gap:4px;padding:5px;">
                  <input .value=${this._draft} @input=${e => { this._draft = e.target.value; }} @keydown=${e => { if (e.key === 'Enter') this._send(); }} placeholder="Type reply..." style="flex:1;font-size:11px;padding:3px 5px;" />
                  <button @click=${() => this._send()} style="padding:3px 8px;background:#2563eb;color:#fff;border:0;border-radius:3px;cursor:pointer;">Send</button>
                </div>
              </div>
            ` : ''}
            <div style="position:absolute;bottom:0;left:0;right:0;height:28px;background:linear-gradient(180deg,#2563eb,#1e40af);display:flex;align-items:center;justify-content:space-between;padding:0 8px;color:#fff;font-size:11px;">
              <span style="background:#16a34a;padding:2px 10px;border-radius:0 8px 8px 0;font-weight:700;font-style:italic;">start</span>
              <span>12:04 PM</span>
            </div>
          </div>
        `}
        <aiux-credit author="Isaac Vicentini" url="https://www.linkedin.com/posts/isaacvicentini_servicenow-luxframework-aiux-ugcPost-7526603971973599232-wh16/"></aiux-credit>
      </div>
    `;
  }
}
