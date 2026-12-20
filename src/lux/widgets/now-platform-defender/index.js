import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const SYSTEMS = ['SAP', 'Redshift', 'Workday', 'Jira', 'Snowflake'];

@customElement('aiux-now-platform-defender')
@name('Now Platform Defender')
@description('Side-scrolling neon-green arcade shooter connecting enterprise systems with Otto power-ups.')
export default class NowPlatformDefenderWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _shield: { type: Number, state: true },
    _over: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._shield = 3;
    this._over = false;
    this._py = 130;
    this._keys = {};
    this._shots = [];
    this._objs = [];
    this._tick = 0;
    this._raf = null;
    this._onKey = (e) => {
      if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
        this._keys[e.code] = e.type === 'keydown';
        if (e.code === 'Space' && e.type === 'keydown' && !this._over) {
          this._shots.push({ x: 64, y: this._py });
        }
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    window.addEventListener('keyup', this._onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('keyup', this._onKey);
  }

  firstUpdated() { this._reset(); }

  _reset() {
    cancelAnimationFrame(this._raf);
    this._score = 0;
    this._shield = 3;
    this._over = false;
    this._py = 130;
    this._shots = [];
    this._objs = [];
    this._tick = 0;
    this._loop();
  }

  _loop() {
    const c = this.shadowRoot?.querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!this._over) {
      if (this._keys.ArrowUp) this._py = Math.max(20, this._py - 4.5);
      if (this._keys.ArrowDown) this._py = Math.min(240, this._py + 4.5);
      this._tick++;
      if (this._tick % 20 === 0) this._shots.push({ x: 64, y: this._py });
      if (this._tick % 46 === 0) {
        const r = Math.random();
        const kind = r < 0.2 ? 'otto' : r < 0.55 ? 'sys' : 'bug';
        this._objs.push({
          x: 410,
          y: 26 + Math.random() * 208,
          vx: 2.6 + Math.random() * 1.4,
          kind,
          label: kind === 'otto' ? 'OTTO' : kind === 'sys' ? SYSTEMS[Math.floor(Math.random() * SYSTEMS.length)] : 'SILO',
        });
      }
      for (let i = this._shots.length - 1; i >= 0; i--) {
        this._shots[i].x += 7;
        if (this._shots[i].x > 410) this._shots.splice(i, 1);
      }
      for (let i = this._objs.length - 1; i >= 0; i--) {
        const o = this._objs[i];
        o.x -= o.vx;
        if (Math.abs(o.x - 44) < 26 && Math.abs(o.y - this._py) < 22) {
          if (o.kind === 'bug') {
            this._shield = Math.max(0, this._shield - 1);
            if (this._shield === 0) this._over = true;
          } else {
            this._score += o.kind === 'otto' ? 30 : 15;
            if (o.kind === 'otto' && this._shield < 3) this._shield++;
          }
          this._objs.splice(i, 1);
          continue;
        }
        if (o.kind === 'bug') {
          const hit = this._shots.findIndex((s) => Math.abs(s.x - o.x) < 20 && Math.abs(s.y - o.y) < 16);
          if (hit >= 0) {
            this._shots.splice(hit, 1);
            this._objs.splice(i, 1);
            this._score += 20;
            continue;
          }
        }
        if (o.x < -40) this._objs.splice(i, 1);
      }
    }

    ctx.fillStyle = '#03120c';
    ctx.fillRect(0, 0, 400, 260);
    ctx.strokeStyle = '#064e3b';
    for (let x = -(this._tick * 2) % 40; x < 400; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 260); ctx.stroke();
    }
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(28, this._py - 10, 30, 20);
    ctx.fillStyle = '#a7f3d0';
    for (const s of this._shots) ctx.fillRect(s.x, s.y - 2, 10, 4);

    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    for (const o of this._objs) {
      ctx.fillStyle = o.kind === 'bug' ? '#ef4444' : o.kind === 'otto' ? '#facc15' : '#22c55e';
      ctx.fillRect(o.x - 24, o.y - 11, 48, 22);
      ctx.fillStyle = '#000';
      ctx.fillText(o.label, o.x, o.y + 4);
    }
    if (this._over) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, 400, 260);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`PLATFORM OFFLINE · ${this._score}`, 200, 135);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#03120c;color:#86efac;border-radius:14px;border:1px solid #065f46;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;">
          <span>SCORE: <b>${this._score}</b></span>
          <span>${'🛡️'.repeat(this._shield)}</span>
          <button @click=${() => this._reset()} style="padding:4px 10px;border-radius:6px;border:0;background:#22c55e;color:#052e16;font-weight:700;cursor:pointer;">Restart</button>
        </div>
        <canvas width="400" height="260" @mousemove=${(e) => { const r = e.currentTarget.getBoundingClientRect(); this._py = Math.max(20, Math.min(240, ((e.clientY - r.top) / r.height) * 260)); }} style="width:100%;display:block;border-radius:8px;border:1px solid #065f46;cursor:ns-resize;"></canvas>
        <div style="font-size:11px;color:#6ee7b7;margin-top:6px;">Move mouse or ↑/↓ to dodge SILOs, collect SAP/Redshift & OTTO power-ups.</div>
        <aiux-credit author="Gary Kenyon-Leigh" url="https://www.linkedin.com/posts/garykenyon-leigh_servicenow-servicenowdev-aiux-ugcPost-7508123270680866817--GRR/"></aiux-credit>
      </div>
    `;
  }
}
