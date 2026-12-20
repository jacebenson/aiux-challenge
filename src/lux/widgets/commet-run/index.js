import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 350;
const H = 180;
const SHIP_X = 46;
const BEST_KEY = 'jsn_commet_run_hi';

@customElement('aiux-commet-run')
@name('Commet Run')
@description('Dark-mode space-themed Mission Control employee portal with incident monitoring and embedded arcade game.')
export default class CommetRunWidget extends AIUXWidgetElement {
  static properties = {
    _incidents: { type: Array, state: true },
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _status: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem(BEST_KEY) || 0) : 0;
    this._muted = isMuted();
    this._incidents = [
      { id: 'INC0412', label: 'VPN Relay Latency', ack: false },
      { id: 'INC0419', label: 'Orbital SSO Sync', ack: false },
      { id: 'INC0426', label: 'Telemetry Drift', ack: false },
    ];
    this._notifiedAll = false;
    this._backdrop = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.6 }));
    this._keys = {};
    this._onDown = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'w', 's'].includes(k) && this._status === 'running') e.preventDefault();
      this._keys[k] = true;
      if (k === 'enter' && this._status !== 'running') this._start();
    };
    this._onUp = (e) => { this._keys[e.key.toLowerCase()] = false; };
    this._resetRun();
    this._status = 'ready';
  }

  _resetRun() {
    this._sy = 90;
    this._targetSy = 90;
    this._comets = [];
    this._particles = [];
    this._trail = [];
    this._frame = 0;
    this._score = 0;
    this._lives = 3;
    this._invuln = 0;
  }

  _start() {
    this._resetRun();
    this._status = 'running';
    playSfx('blip');
    cancelAnimationFrame(this._raf);
    this._loop();
  }

  _end() {
    this._status = 'over';
    playSfx('gameover');
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem(BEST_KEY, String(this._best)); } catch {}
    }
  }

  _ack(id) {
    const inc = this._incidents.find((i) => i.id === id);
    if (inc && inc.ack) return;
    this._incidents = this._incidents.map((i) => (i.id === id ? { ...i, ack: true } : i));
    playSfx('blip');
    if (this._incidents.every((i) => i.ack)) {
      if (!this._notifiedAll) playSfx('win');
      this._notifiedAll = true;
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _burst(x, y, color, n = 9) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 0.8 + Math.random() * 2.4;
      this._particles.push({ x, y, dx: Math.cos(a) * s, dy: Math.sin(a) * s, life: 1, color });
    }
  }

  _pointerY(e) {
    const r = e.currentTarget.getBoundingClientRect();
    this._targetSy = Math.max(15, Math.min(H - 15, ((e.clientY - r.top) / r.height) * H));
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onDown);
    window.addEventListener('keyup', this._onUp);
  }

  firstUpdated() {
    this._raf = requestAnimationFrame(() => this._loop());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onDown);
    window.removeEventListener('keyup', this._onUp);
    cancelAnimationFrame(this._raf);
  }

  _loop() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c) {
      const ctx = c.getContext('2d');
      if (this._status === 'running') this._update();
      this._draw(ctx);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  _update() {
    this._frame += 1;

    // Keyboard steering
    const k = this._keys;
    if (k.arrowup || k.w) this._targetSy -= 4.4;
    if (k.arrowdown || k.s) this._targetSy += 4.4;
    this._targetSy = Math.max(15, Math.min(H - 15, this._targetSy));
    this._sy += (this._targetSy - this._sy) * 0.32;
    this._sy = Math.max(15, Math.min(H - 15, this._sy));

    if (this._invuln > 0) this._invuln -= 1;

    const speed = 3.3 + Math.min(3.1, this._score / 450 + this._frame / 2600);
    const spawnEvery = Math.max(15, 30 - Math.floor(this._score / 220));
    if (this._frame % spawnEvery === 0) {
      this._comets.push({ x: W + 18, y: 18 + Math.random() * (H - 36), star: Math.random() < 0.34 });
    }
    for (const o of this._comets) o.x -= speed;

    this._comets = this._comets.filter((o) => {
      const dx = o.x - SHIP_X;
      const dy = o.y - this._sy;
      if (Math.abs(dx) < (o.star ? 16 : 17) && Math.abs(dy) < (o.star ? 15 : 16)) {
        if (o.star) {
          this._score += 25;
          this._burst(o.x, o.y, '#fde047', 8);
          playSfx('score');
          return false;
        }
        if (this._invuln <= 0) {
          this._lives -= 1;
          this._invuln = 85;
          this._burst(o.x, o.y, '#f97316', 16);
          this._burst(SHIP_X, this._sy, '#38bdf8', 10);
          playSfx('hit');
          if (this._lives <= 0) this._end();
        }
        return false;
      }
      return o.x > -24;
    });

    if (this._frame % 18 === 0) this._score += 1;

    // Engine trail
    if (this._frame % 3 === 0) this._trail.push({ x: SHIP_X - 12, y: this._sy + (Math.random() - 0.5) * 4, life: 1 });
    for (const t of this._trail) { t.x -= 2.2; t.life -= 0.06; }
    this._trail = this._trail.filter((t) => t.life > 0);

    for (const p of this._particles) { p.x += p.dx; p.y += p.dy; p.life -= 0.05; }
    this._particles = this._particles.filter((p) => p.life > 0);
  }

  _draw(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#040817');
    g.addColorStop(0.6, '#0a1030');
    g.addColorStop(1, '#120a26');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Parallax stars
    for (const s of this._backdrop) {
      const y = (s.y + this._frame * s.s * 0.12) % H;
      ctx.globalAlpha = 0.3 + s.s * 0.35;
      ctx.fillStyle = s.s > 1.4 ? '#e0f2fe' : '#94a3b8';
      ctx.fillRect(s.x, y, s.s > 1.4 ? 2 : 1, s.s > 1.4 ? 2 : 1);
    }
    ctx.globalAlpha = 1;

    // Distant planet + ring
    const pg = ctx.createRadialGradient(286, 46, 4, 286, 46, 34);
    pg.addColorStop(0, '#7c3aed');
    pg.addColorStop(0.65, '#4c1d95');
    pg.addColorStop(1, 'rgba(76,29,149,0)');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(286, 46, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(196,181,253,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(286, 46, 46, 12, -0.35, 0, Math.PI * 2); ctx.stroke();

    // Radar scan grid
    ctx.strokeStyle = 'rgba(56,189,248,0.07)';
    ctx.lineWidth = 1;
    for (let y = 20; y < H; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let x = 35; x < W; x += 35) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }

    // Comet trails + bodies
    for (const o of this._comets) {
      if (o.star) {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.shadowColor = '#fde047'; ctx.shadowBlur = 14;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + this._frame * 0.05;
          const a2 = a + Math.PI / 4;
          ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
          ctx.lineTo(Math.cos(a2) * 2.6, Math.sin(a2) * 2.6);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        const tail = ctx.createLinearGradient(o.x + 10, o.y, o.x + 46, o.y);
        tail.addColorStop(0, 'rgba(249,115,22,0.75)');
        tail.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = tail;
        ctx.beginPath(); ctx.moveTo(o.x, o.y - 9); ctx.lineTo(o.x + 48, o.y - 3); ctx.lineTo(o.x + 48, o.y + 3); ctx.lineTo(o.x, o.y + 9); ctx.closePath(); ctx.fill();
        ctx.save();
        ctx.shadowColor = '#f97316'; ctx.shadowBlur = 14;
        const cg = ctx.createRadialGradient(o.x - 3, o.y - 3, 1, o.x, o.y, 11);
        cg.addColorStop(0, '#fde68a');
        cg.addColorStop(0.5, '#f97316');
        cg.addColorStop(1, '#9a3412');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(o.x, o.y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // Engine trail
    for (const t of this._trail) {
      ctx.globalAlpha = Math.max(0, t.life) * 0.6;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(t.x - 2, t.y - 1.5, 4, 3);
    }
    ctx.globalAlpha = 1;

    // Player ship
    if (!(this._invuln > 0 && Math.floor(this._frame / 4) % 2 === 0)) {
      ctx.save();
      ctx.translate(SHIP_X, this._sy);
      ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(-12, -4, 4, 8);
      ctx.restore();
    }
    if (this._invuln > 0) {
      ctx.strokeStyle = 'rgba(56,189,248,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(SHIP_X, this._sy, 20, 0, Math.PI * 2); ctx.stroke();
    }

    // Particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  render() {
    const running = this._status === 'running';
    const open = this._incidents.filter((i) => !i.ack).length;
    return html`
      <div style="max-width:480px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#0b1024,#070b1a);color:#e2e8f0;border-radius:16px;border:1px solid #1e293b;font-family:system-ui,sans-serif;box-shadow:0 14px 44px rgba(0,0,0,.5);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div>
            <div style="font-size:11px;letter-spacing:.14em;color:#38bdf8;font-weight:700;">MISSION CONTROL</div>
            <div style="font-size:19px;font-weight:900;color:#f8fafc;">🛰️ Commet Run</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button @click=${() => this._toggleMute()} title="Toggle sound" style="padding:6px 8px;border-radius:8px;border:1px solid #334155;background:#111827;color:#e2e8f0;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._start()} style="padding:6px 12px;border-radius:8px;border:0;background:#38bdf8;color:#0b1024;font-weight:800;cursor:pointer;">${running ? 'Restart' : 'Launch'}</button>
          </div>
        </div>

        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;margin-bottom:4px;">
            <span>Incident Monitor</span>
            <span style="color:${open ? '#fca5a5' : '#86efac'};">${open ? `${open} open` : 'All systems nominal ✓'}</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${this._incidents.map((inc) => html`
              <button @click=${() => this._ack(inc.id)} ?disabled=${inc.ack} style="font-size:11px;padding:4px 9px;border-radius:7px;border:1px solid ${inc.ack ? '#15803d' : '#b91c1c'};background:${inc.ack ? '#052e16' : '#450a0a'};color:#fff;cursor:${inc.ack ? 'default' : 'pointer'};">
                ${inc.ack ? '✅' : '🚨'} ${inc.id}: ${inc.label}
              </button>
            `)}
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;background:rgba(255,255,255,.04);border:1px solid #1e293b;border-radius:9px;padding:6px 10px;">
          <span>Score <strong style="color:#fde047;">${this._score}</strong></span>
          <span>Hull <strong style="color:#38bdf8;">${'❤'.repeat(Math.max(0, this._lives))}${'♡'.repeat(Math.max(0, 3 - this._lives))}</strong></span>
          <span style="color:#94a3b8;">Best ${this._best}</span>
        </div>

        <div style="position:relative;">
          <canvas width="${W}" height="${H}"
            @pointermove=${(e) => this._pointerY(e)}
            @pointerdown=${(e) => { e.preventDefault(); this._pointerY(e); }}
            style="width:100%;border-radius:12px;border:1px solid #1e293b;display:block;cursor:ns-resize;touch-action:none;"></canvas>
          ${this._status === 'ready' ? html`
            <div style="position:absolute;inset:0;background:rgba(4,8,23,.86);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:18px;">
              <div style="font-size:21px;font-weight:900;color:#38bdf8;">COMMET RUN</div>
              <div style="font-size:12px;color:#cbd5e1;line-height:1.55;">Fly the relay ship through the comet field.<br/>Move with the mouse / touch or <strong>W S / ↑ ↓</strong>.<br/>Collect ⭐ stars, dodge ☄️ comets, and keep 3 hull points intact.</div>
              <button @click=${() => this._start()} style="margin-top:4px;padding:9px 24px;border-radius:10px;border:0;background:#38bdf8;color:#0b1024;font-weight:900;font-size:14px;cursor:pointer;">Launch Mission</button>
            </div>
          ` : ''}
          ${this._status === 'over' ? html`
            <div style="position:absolute;inset:0;background:rgba(4,8,23,.9);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:16px;">
              <div style="font-size:23px;font-weight:900;color:#f97316;">HULL BREACHED</div>
              <div style="font-size:12px;color:#e2e8f0;">Score <strong>${this._score}</strong> • Best <strong>${this._best}</strong></div>
              <button @click=${(e) => { e.stopPropagation(); this._start(); }} style="margin-top:4px;padding:9px 22px;border-radius:10px;border:0;background:#38bdf8;color:#0b1024;font-weight:900;font-size:14px;cursor:pointer;">Play Again</button>
            </div>
          ` : ''}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:8px;font-size:12px;color:#94a3b8;">
          <span style="min-height:16px;">${this._status === 'over' ? '☄️ Hull hit by comets! Press Play Again to retry.' : running ? 'Move with cursor or W/S • Collect ⭐ • Dodge ☄️' : 'Press Launch to start the mission.'}</span>
          <div style="display:flex;gap:5px;">
            <button @pointerdown=${(e) => { e.preventDefault(); this._keys.w = true; }} @pointerup=${() => { this._keys.w = false; }} @pointerleave=${() => { this._keys.w = false; }} @pointercancel=${() => { this._keys.w = false; }} style="padding:5px 9px;border-radius:6px;border:1px solid #334155;background:#111827;color:#fff;cursor:pointer;touch-action:none;">▲</button>
            <button @pointerdown=${(e) => { e.preventDefault(); this._keys.s = true; }} @pointerup=${() => { this._keys.s = false; }} @pointerleave=${() => { this._keys.s = false; }} @pointercancel=${() => { this._keys.s = false; }} style="padding:5px 9px;border-radius:6px;border:1px solid #334155;background:#111827;color:#fff;cursor:pointer;touch-action:none;">▼</button>
          </div>
        </div>
        <aiux-credit author="Ceanna Adams" url="https://www.linkedin.com/posts/ceannaadams_servicenow-lux-aiux-ugcPost-7526668835312111616-_rLe/"></aiux-credit>
      </div>
    `;
  }
}
