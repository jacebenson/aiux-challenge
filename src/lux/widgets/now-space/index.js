import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const DESKS = [
  { id: 'D1', x: 1, y: 1, occ: true }, { id: 'D2', x: 2, y: 1, occ: false },
  { id: 'D3', x: 4, y: 1, occ: false }, { id: 'D4', x: 5, y: 1, occ: true },
  { id: 'D5', x: 1, y: 3, occ: false }, { id: 'D6', x: 2, y: 3, occ: true },
  { id: 'D7', x: 4, y: 3, occ: false }, { id: 'D8', x: 5, y: 3, occ: false },
];

@customElement('aiux-now-space')
@name('NowSpace')
@description('Isometric virtual office with glass rooms, desk occupancy indicators, and D-pad navigation.')
export default class NowSpaceWidget extends AIUXWidgetElement {
  static properties = {
    _desks: { type: Array, state: true },
    _px: { type: Number, state: true },
    _py: { type: Number, state: true },
    _msg: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._desks = DESKS.map((d) => ({ ...d }));
    this._px = 3;
    this._py = 4;
    this._msg = 'Walk to a green desk or click one to reserve.';
  }

  _move(dx, dy) {
    this._px = Math.max(0, Math.min(6, this._px + dx));
    this._py = Math.max(0, Math.min(4, this._py + dy));
    const near = this._desks.find((d) => d.x === this._px && d.y === this._py);
    if (near) this._toggleDesk(near.id);
  }

  _toggleDesk(id) {
    this._desks = this._desks.map((d) => {
      if (d.id !== id) return d;
      const occ = !d.occ;
      this._msg = occ ? `Reserved desk ${d.id} (WSD confirmed)` : `Released desk ${d.id}`;
      return { ...d, occ };
    });
  }

  render() {
    const free = this._desks.filter((d) => !d.occ).length;
    return html`
      <div style="max-width:480px;margin:0 auto;padding:16px;background:#0f172a;color:#e2e8f0;border-radius:14px;border:1px solid #334155;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:13px;">
          <strong>NowSpace Virtual Office</strong>
          <span>Available: <b style="color:#4ade80">${free}/${this._desks.length}</b></span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;padding:12px;background:linear-gradient(135deg,#1e293b,#0f172a);border-radius:10px;border:1px solid #38bdf844;margin-bottom:10px;">
          ${Array.from({ length: 35 }, (_, idx) => {
            const x = idx % 7, y = Math.floor(idx / 7);
            const desk = this._desks.find((d) => d.x === x && d.y === y);
            const me = this._px === x && this._py === y;
            if (desk) {
              return html`<button @click=${() => this._toggleDesk(desk.id)} style="height:40px;border-radius:6px;border:1px solid ${desk.occ ? '#ef4444' : '#22c55e'};background:${desk.occ ? '#7f1d1d' : '#14532d'};color:#fff;font-size:11px;cursor:pointer;">${me ? '🧑' : desk.id}</button>`;
            }
            return html`<div style="height:40px;border-radius:6px;background:#0b1220;display:flex;align-items:center;justify-content:center;font-size:18px;">${me ? '🧑' : ''}</div>`;
          })}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="font-size:12px;color:#94a3b8;">${this._msg}</div>
          <div style="display:grid;grid-template-columns:repeat(3,30px);gap:3px;">
            <span></span>
            <button @click=${() => this._move(0, -1)} style="height:28px;border:0;border-radius:5px;background:#334155;color:#fff;cursor:pointer;">▲</button>
            <span></span>
            <button @click=${() => this._move(-1, 0)} style="height:28px;border:0;border-radius:5px;background:#334155;color:#fff;cursor:pointer;">◀</button>
            <button @click=${() => this._move(0, 1)} style="height:28px;border:0;border-radius:5px;background:#334155;color:#fff;cursor:pointer;">▼</button>
            <button @click=${() => this._move(1, 0)} style="height:28px;border:0;border-radius:5px;background:#334155;color:#fff;cursor:pointer;">▶</button>
          </div>
        </div>
        <aiux-credit author="TUSHAR JAIN" url="https://www.linkedin.com/posts/jaintushar007_servicenow-aiexperiencelab-employeecenter-ugcPost-7505588790401601536-uPaB/"></aiux-credit>
      </div>
    `;
  }
}
