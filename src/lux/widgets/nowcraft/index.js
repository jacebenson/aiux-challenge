import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const HOTBAR = [
  { id: 'grass', label: 'Grass', color: '#4ade80', icon: '🟩' },
  { id: 'stone', label: 'Stone', color: '#94a3b8', icon: '⬜' },
  { id: 'redstone', label: 'Redstone', color: '#ef4444', icon: '🔴' },
  { id: 'server', label: 'Server', color: '#38bdf8', icon: '🖥️' },
  { id: 'db', label: 'CMDB', color: '#a855f7', icon: '🗄️' },
  { id: 'router', label: 'Router', color: '#f59e0b', icon: '📡' },
  { id: 'shield', label: 'Firewall', color: '#14b8a6', icon: '🛡️' },
  { id: 'lamp', label: 'Beacon', color: '#facc15', icon: '💡' },
  { id: 'air', label: 'Mine', color: '#1e293b', icon: '⛏️' },
];

@customElement('aiux-nowcraft')
@name('NowCraft')
@description('Voxel sandbox with Redstone topology, incident banners, and a 9-slot hotbar.')
export default class NowCraftWidget extends AIUXWidgetElement {
  static properties = {
    _grid: { type: Array, state: true },
    _slot: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._slot = 2;
    this._reset();
  }

  _reset() {
    const g = Array(48).fill('grass');
    g[8] = 'server';
    g[15] = 'db';
    g[9] = 'redstone';
    g[10] = 'redstone';
    this._grid = g;
  }

  _place(i) {
    const item = HOTBAR[this._slot].id;
    const next = [...this._grid];
    next[i] = item === 'air' ? 'grass' : item;
    this._grid = next;
  }

  _isPowered() {
    const visited = new Set();
    const queue = [];
    this._grid.forEach((v, i) => { if (v === 'server') { queue.push(i); visited.add(i); } });
    while (queue.length) {
      const cur = queue.shift();
      if (this._grid[cur] === 'db') return true;
      const r = Math.floor(cur / 8), c = cur % 8;
      for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nr = r + dr, nc = c + dc, ni = nr * 8 + nc;
        if (nr >= 0 && nr < 6 && nc >= 0 && nc < 8 && !visited.has(ni)) {
          if (['redstone', 'router', 'db', 'lamp'].includes(this._grid[ni])) {
            visited.add(ni);
            queue.push(ni);
          }
        }
      }
    }
    return false;
  }

  render() {
    const powered = this._isPowered();
    return html`
      <div style="max-width:480px;margin:0 auto;padding:16px;background:#111827;color:#f8fafc;border-radius:14px;border:1px solid #374151;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:12px;">
          <strong>NowCraft</strong>
          <span style="padding:3px 8px;border-radius:6px;background:${powered ? '#14532d' : '#7f1d1d'};color:#fff;">
            ${powered ? '✅ Topology Linked' : '🚨 INC0042: Link Server → CMDB'}
          </span>
          <button @click=${() => this._reset()} style="padding:4px 8px;border-radius:6px;border:0;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin-bottom:12px;">
          ${this._grid.map((cell, i) => {
            const meta = HOTBAR.find((h) => h.id === cell) || HOTBAR[0];
            return html`<button @click=${() => this._place(i)} style="height:40px;border-radius:6px;border:1px solid #1f2937;background:${meta.color}33;font-size:18px;cursor:pointer;">${meta.icon}</button>`;
          })}
        </div>
        <div style="display:grid;grid-template-columns:repeat(9,1fr);gap:4px;">
          ${HOTBAR.map((h, i) => html`
            <button @click=${() => { this._slot = i; }} title="${h.label}" style="padding:6px 0;border-radius:6px;border:2px solid ${this._slot === i ? '#facc15' : '#334155'};background:#1e293b;font-size:15px;cursor:pointer;">${h.icon}</button>
          `)}
        </div>
        <aiux-credit author="Robert Sander" url="https://www.linkedin.com/posts/robert-sander-143bb051_servicenow-servicenowdev-aiux-ugcPost-7503914379977879552-9g2Z/"></aiux-credit>
      </div>
    `;
  }
}
