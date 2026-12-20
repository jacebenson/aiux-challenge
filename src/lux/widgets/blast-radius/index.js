import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const NODES = [
  { id: 'svc-1', label: 'Payments Service', kind: 'sun', r: 18, orbit: 0, angle: 0, speed: 0, parent: null },
  { id: 'app-1', label: 'Checkout API', kind: 'planet', r: 11, orbit: 68, angle: 0.4, speed: 0.012, parent: 'svc-1' },
  { id: 'app-2', label: 'Auth Gateway', kind: 'planet', r: 11, orbit: 112, angle: 2.3, speed: 0.008, parent: 'svc-1' },
  { id: 'app-3', label: 'Billing Worker', kind: 'planet', r: 10, orbit: 148, angle: 4.1, speed: 0.006, parent: 'svc-1' },
  { id: 'db-1', label: 'Orders DB', kind: 'moon', r: 6, orbit: 24, angle: 1.0, speed: 0.03, parent: 'app-1' },
  { id: 'db-2', label: 'Session Redis', kind: 'moon', r: 6, orbit: 24, angle: 3.5, speed: 0.025, parent: 'app-2' },
];

@customElement('aiux-blast-radius')
@name('Blast Radius')
@description('CMDB starfield galaxy where services are suns, apps are planets, DBs are moons, and P1s catch fire.')
export default class BlastRadiusWidget extends AIUXWidgetElement {
  static properties = {
    _fires: { type: Array, state: true },
    _scan: { type: Boolean, state: true },
    _selected: { type: String, state: true },
    _resolved: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._fires = ['app-1'];
    this._scan = false;
    this._selected = 'Click any burning CI node to extinguish P1s.';
    this._resolved = 0;
    this._coords = {};
    this._stars = Array.from({ length: 45 }, () => ({ x: Math.random() * 380, y: Math.random() * 260, s: Math.random() * 1.8 + 0.5 }));
  }

  firstUpdated() {
    this._raf = requestAnimationFrame(() => this._draw());
    this._p1Timer = setInterval(() => {
      if (this._fires.length < NODES.length) {
        const healthy = NODES.filter(n => !this._fires.includes(n.id));
        const pick = healthy[Math.floor(Math.random() * healthy.length)];
        if (pick) this._fires = [...this._fires, pick.id];
      }
    }, 4500);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    clearInterval(this._p1Timer);
  }

  _draw() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c) {
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#050816';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#94a3b8';
      this._stars.forEach(s => ctx.fillRect(s.x, s.y, s.s, s.s));
      const cx = c.width / 2, cy = c.height / 2;
      for (const n of NODES) {
        n.angle += n.speed;
        const p = n.parent ? this._coords[n.parent] : { x: cx, y: cy };
        const x = p.x + Math.cos(n.angle) * n.orbit;
        const y = p.y + Math.sin(n.angle) * n.orbit;
        this._coords[n.id] = { x, y };
        if (n.orbit) {
          ctx.strokeStyle = this._scan && (this._fires.includes(n.id) || this._fires.includes(n.parent)) ? '#f97316' : 'rgba(148,163,184,0.2)';
          ctx.beginPath(); ctx.arc(p.x, p.y, n.orbit, 0, Math.PI * 2); ctx.stroke();
        }
        const onFire = this._fires.includes(n.id);
        ctx.fillStyle = onFire ? '#ef4444' : n.kind === 'sun' ? '#facc15' : n.kind === 'planet' ? '#38bdf8' : '#a78bfa';
        ctx.beginPath(); ctx.arc(x, y, n.r, 0, Math.PI * 2); ctx.fill();
        if (onFire) {
          ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, n.r + 4 + Math.sin(Date.now() / 120) * 2, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = 1;
        }
      }
    }
    this._raf = requestAnimationFrame(() => this._draw());
  }

  _onCanvasClick(e) {
    const rect = e.target.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (380 / rect.width);
    const my = (e.clientY - rect.top) * (260 / rect.height);
    for (const n of NODES) {
      const p = this._coords[n.id];
      if (p && Math.hypot(mx - p.x, my - p.y) <= n.r + 8) {
        if (this._fires.includes(n.id)) {
          this._fires = this._fires.filter(id => id !== n.id);
          this._resolved += 1;
          this._selected = `✅ Resolved P1 on ${n.label} (${n.kind})`;
        } else {
          this._selected = `🛰️ ${n.label} (${n.kind}) — Healthy`;
        }
        return;
      }
    }
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#090d1f;color:#e2e8f0;border-radius:14px;border:1px solid #1e293b;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong>🌌 Blast Radius — P1s: ${this._fires.length} | Fixed: ${this._resolved}</strong>
          <button @click=${() => { this._scan = !this._scan; }} style="padding:5px 10px;border-radius:6px;border:0;background:${this._scan ? '#f97316' : '#38bdf8'};color:#050816;font-weight:700;cursor:pointer;">${this._scan ? 'Scan ON' : 'Threat Scan'}</button>
        </div>
        <canvas width="380" height="260" @click=${e => this._onCanvasClick(e)} style="width:100%;border-radius:10px;border:1px solid #1e293b;cursor:crosshair;display:block;"></canvas>
        <div style="font-size:12px;color:#93c5fd;margin-top:8px;">${this._selected}</div>
        <aiux-credit author="Chrystal Maria" url="https://www.linkedin.com/posts/chrystal-maria-73764a1b6_servicenow-cmdb-itom-ugcPost-7525596405986508801-LgQD/"></aiux-credit>
      </div>
    `;
  }
}
