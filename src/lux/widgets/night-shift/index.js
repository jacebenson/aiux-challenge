import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const MAP = [
  '11111111',
  '10000001',
  '10100101',
  '10000001',
  '10100101',
  '10000001',
  '11111111',
];

@customElement('aiux-night-shift')
@name('Night Shift')
@description('Mini-Doom 3D Canvas raycaster inside a dark data center.')
export default class NightShiftWidget extends AIUXWidgetElement {
  static properties = {
    _shells: { type: Number, state: true },
    _paused: { type: Boolean, state: true },
    _difficulty: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._shells = 8;
    this._paused = false;
    this._difficulty = 'Normal';
    this._px = 1.5;
    this._py = 1.5;
    this._pa = 0.4;
    this._flash = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._kd = (e) => {
        if (this._paused) return;
        const step = 0.15;
        if (e.key === 'ArrowLeft' || e.key === 'a') this._pa -= 0.12;
        if (e.key === 'ArrowRight' || e.key === 'd') this._pa += 0.12;
        if (e.key === 'ArrowUp' || e.key === 'w') this._move(Math.cos(this._pa) * step, Math.sin(this._pa) * step);
        if (e.key === 'ArrowDown' || e.key === 's') this._move(-Math.cos(this._pa) * step, -Math.sin(this._pa) * step);
        if (e.key === ' ') { e.preventDefault(); this._shoot(); }
      };
      window.addEventListener('keydown', this._kd);
      this._raf = requestAnimationFrame(() => this._draw());
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._kd) window.removeEventListener('keydown', this._kd);
    cancelAnimationFrame(this._raf);
  }

  _move(dx, dy) {
    const nx = this._px + dx;
    const ny = this._py + dy;
    if (MAP[Math.floor(ny)]?.[Math.floor(nx)] === '0') {
      this._px = nx;
      this._py = ny;
    }
  }

  _shoot() {
    if (this._shells <= 0) return;
    this._shells -= 1;
    this._flash = 5;
  }

  _draw() {
    const canvas = this.querySelector('canvas');
    if (canvas && !this._paused) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#07130d';
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#0c1f16';
      ctx.fillRect(0, h / 2, w, h / 2);

      const rays = 80;
      const fov = Math.PI / 3;
      for (let i = 0; i < rays; i++) {
        const angle = this._pa - fov / 2 + (i / rays) * fov;
        let dist = 0.05;
        while (dist < 10) {
          const rx = this._px + Math.cos(angle) * dist;
          const ry = this._py + Math.sin(angle) * dist;
          if (MAP[Math.floor(ry)]?.[Math.floor(rx)] !== '0') break;
          dist += 0.05;
        }
        const wallH = Math.min(h, (h / Math.max(0.2, dist * Math.cos(angle - this._pa))) * 0.7);
        const shade = Math.max(25, Math.min(180, Math.floor(190 - dist * 25)));
        ctx.fillStyle = `rgb(${Math.floor(shade * 0.3)}, ${shade}, ${Math.floor(shade * 0.55)})`;
        ctx.fillRect((i / rays) * w, (h - wallH) / 2, w / rays + 1, wallH);
      }

      // Crosshair & handgun silhouette
      ctx.strokeStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(w / 2 - 8, h / 2); ctx.lineTo(w / 2 + 8, h / 2);
      ctx.moveTo(w / 2, h / 2 - 8); ctx.lineTo(w / 2, h / 2 + 8);
      ctx.stroke();

      ctx.fillStyle = this._flash > 0 ? '#facc15' : '#1f2937';
      ctx.fillRect(w / 2 - 14, h - 54, 28, 54);
      if (this._flash > 0) this._flash -= 1;
    }
    this._raf = requestAnimationFrame(() => this._draw());
  }

  render() {
    return html`
      <div style="max-width:760px;margin:0 auto;display:grid;grid-template-columns:200px 1fr;gap:14px;background:#090d0b;color:#ecfdf5;padding:18px;border-radius:14px;border:1px solid #1f3d2d;font-family:system-ui,sans-serif;">
        <div style="display:flex;flex-direction:column;gap:10px;">
          <h2 style="margin:0;font-size:22px;letter-spacing:.04em;">NIGHT SHIFT.</h2>
          <div style="font-size:12px;color:#6ee7b7;">Your shift isn't over yet.</div>
          <div style="font-size:13px;">Shells: <strong>${this._shells} / 8</strong></div>
          <select .value=${this._difficulty} @change=${(e) => { this._difficulty = e.target.value; }} style="padding:6px;border-radius:6px;background:#111c16;color:#ecfdf5;border:1px solid #1f3d2d;">
            <option>Normal</option><option>Nightmare</option>
          </select>
          <button @click=${() => { this._paused = !this._paused; }} style="padding:8px;border:0;border-radius:8px;background:#f97316;color:#fff;font-weight:700;cursor:pointer;">${this._paused ? 'RESUME' : 'PAUSE'}</button>
          <button @click=${() => { this._shells = 8; }} style="padding:7px;border:1px solid #1f3d2d;border-radius:8px;background:transparent;color:#a7f3d0;cursor:pointer;">Reload Shells</button>
          <div style="font-size:11px;color:#6b7280;margin-top:auto;">WASD / Arrows to move, Space to fire</div>
        </div>
        <canvas width="480" height="320" @click=${() => this._shoot()} style="width:100%;border-radius:10px;border:1px solid #1f3d2d;cursor:crosshair;"></canvas>
      
        <aiux-credit author="Feodor Venetsianov" url="https://www.linkedin.com/posts/feodorv_servicenow-aiux-aiexperiencelab-ugcPost-7502451279785353216-OjKK/"></aiux-credit>
      </div>
    `;
  }
}
