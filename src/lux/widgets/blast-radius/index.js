import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 380, H = 260;
const TARGET = 10;
const BEST_KEY = 'jsn_blast_best';

const NODES = [
  { id: 'svc-1', label: 'Payments Service', kind: 'sun', r: 18, orbit: 0, angle: 0, speed: 0, parent: null },
  { id: 'app-1', label: 'Checkout API', kind: 'planet', r: 11, orbit: 68, angle: 0.4, speed: 0.012, parent: 'svc-1' },
  { id: 'app-2', label: 'Auth Gateway', kind: 'planet', r: 11, orbit: 112, angle: 2.3, speed: 0.008, parent: 'svc-1' },
  { id: 'app-3', label: 'Billing Worker', kind: 'planet', r: 10, orbit: 148, angle: 4.1, speed: 0.006, parent: 'svc-1' },
  { id: 'db-1', label: 'Orders DB', kind: 'moon', r: 6, orbit: 24, angle: 1.0, speed: 0.03, parent: 'app-1' },
  { id: 'db-2', label: 'Session Redis', kind: 'moon', r: 6, orbit: 24, angle: 3.5, speed: 0.025, parent: 'app-2' },
];

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch { return 0; }
}

@customElement('aiux-blast-radius')
@name('Blast Radius')
@description('CMDB starfield galaxy where services are suns, apps are planets, DBs are moons, and P1s catch fire.')
export default class BlastRadiusWidget extends AIUXWidgetElement {
  static properties = {
    _fires: { type: Array, state: true },
    _scan: { type: Boolean, state: true },
    _selected: { type: String, state: true },
    _resolved: { type: Number, state: true },
    _integrity: { type: Number, state: true },
    _status: { type: String, state: true },
    _best: { type: Number, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._muted = isMuted();
    this._best = loadBest();
    this._stars = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.8 + 0.5, p: Math.random() * 6.28 }));
    this._nodes = NODES.map(n => ({ ...n }));
    this._reset();
    this._onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key === 's' || e.key === 'S') { this._toggleScan(); }
      else if (e.key === 'r' || e.key === 'R') { this._reset(); }
    };
  }

  _reset() {
    this._fires = ['app-1'];
    this._scan = false;
    this._selected = 'Click any burning CI node to extinguish its P1.';
    this._resolved = 0;
    this._integrity = 100;
    this._integrityF = 100;
    this._status = 'playing';
    this._nodes = NODES.map(n => ({ ...n }));
    this._coords = {};
    this._nextSpawn = performance.now() + 3600;
    this._last = performance.now();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    if (!this._raf) this._raf = requestAnimationFrame((t) => this._draw(t));
  }

  firstUpdated() {
    if (!this._raf) this._raf = requestAnimationFrame((t) => this._draw(t));
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _toggleScan() {
    if (this._status !== 'playing') return;
    this._scan = !this._scan;
    playSfx('blip');
    if (this._scan) {
      const atRisk = this._blast(this._fires);
      this._selected = `🛰️ Threat Scan ON — ${atRisk.size} CI${atRisk.size === 1 ? '' : 's'} in blast radius of active P1s.`;
    } else {
      this._selected = 'Threat Scan OFF — click burning nodes to resolve.';
    }
  }

  _blast(ids) {
    const out = new Set(ids);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of this._nodes) {
        if (n.parent && out.has(n.parent) && !out.has(n.id)) { out.add(n.id); changed = true; }
      }
    }
    return out;
  }

  _descendants(id) {
    const out = [];
    for (const n of this._nodes) {
      if (n.parent === id) { out.push(n.id, ...this._descendants(n.id)); }
    }
    return out;
  }

  _fireStats() {
    // each burning node drains integrity; spreading from a burning parent to children raises pressure
    return this._fires.length;
  }

  _spawnThreat() {
    const healthy = this._nodes.filter(n => !this._fires.includes(n.id));
    if (!healthy.length) return;
    // prefer a child of an already burning node so incidents cascade through the CMDB
    const cascading = healthy.filter(n => n.parent && this._fires.includes(n.parent));
    const pool = cascading.length && Math.random() < 0.6 ? cascading : healthy;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this._fires = [...this._fires, pick.id];
    playSfx('hit');
    if (this._status === 'playing') this._selected = `🔥 New P1 detected on ${pick.label}!`;
  }

  _draw(now = performance.now()) {
    const dt = Math.min(0.05, Math.max(0, (now - (this._last || now)) / 1000));
    this._last = now;
    const c = this.renderRoot?.querySelector('canvas');
    if (c) {
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      // space backdrop
      const bg = ctx.createRadialGradient(W * 0.55, H * 0.45, 20, W * 0.5, H * 0.5, H * 0.85);
      bg.addColorStop(0, '#111b3d');
      bg.addColorStop(0.55, '#070c22');
      bg.addColorStop(1, '#03040d');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (const s of this._stars) {
        const tw = 0.45 + Math.sin(now / 700 + s.p) * 0.35;
        ctx.globalAlpha = Math.max(0.1, tw);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }
      ctx.globalAlpha = 1;

      if (this._status === 'playing') {
        // pacing: incidents arrive faster as the shift progresses
        const drain = 2.4 * this._fireStats();
        this._integrityF = Math.max(0, this._integrityF - drain * dt);
        const shown = Math.ceil(this._integrityF);
        if (shown !== this._integrity) this._integrity = shown;
        if (this._integrityF <= 0) this._end('lost');
        else if (now >= this._nextSpawn && this._fires.length < this._nodes.length) {
          this._spawnThreat();
          const interval = Math.max(2300, 4200 - this._resolved * 190);
          this._nextSpawn = now + interval;
        }
      }

      const cx = W / 2, cy = H / 2;
      const atRisk = this._scan ? this._blast(this._fires) : new Set();
      const burning = new Set(this._fires);

      // connection lines
      for (const n of this._nodes) {
        if (!n.parent) continue;
        const a = this._coords[n.parent], b = this._coords[n.id];
        if (!a || !b) continue;
        const hot = burning.has(n.parent) || burning.has(n.id);
        const risk = this._scan && atRisk.has(n.id);
        ctx.strokeStyle = hot ? 'rgba(239,68,68,0.45)' : risk ? 'rgba(249,115,22,0.35)' : 'rgba(148,163,184,0.12)';
        ctx.lineWidth = hot ? 1.4 : 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }

      for (const n of this._nodes) {
        if (this._status === 'playing') n.angle += n.speed * dt * 60;
        const p = n.parent ? (this._coords[n.parent] || { x: cx, y: cy }) : { x: cx, y: cy };
        const x = p.x + Math.cos(n.angle) * n.orbit;
        const y = p.y + Math.sin(n.angle) * n.orbit;
        this._coords[n.id] = { x, y };
        if (n.orbit) {
          const hot = burning.has(n.parent) || burning.has(n.id) || (this._scan && atRisk.has(n.id));
          ctx.strokeStyle = hot ? 'rgba(249,115,22,0.32)' : 'rgba(148,163,184,0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(p.x, p.y, n.orbit, 0, Math.PI * 2); ctx.stroke();
        }
        const onFire = burning.has(n.id);
        const risk = this._scan && atRisk.has(n.id) && !onFire;
        // glow
        const glowR = n.r + (onFire ? 12 + Math.sin(now / 110) * 3 : risk ? 8 : 6);
        const glow = ctx.createRadialGradient(x, y, n.r * 0.4, x, y, glowR);
        const glowColor = onFire ? '239,68,68' : risk ? '249,115,22' : n.kind === 'sun' ? '250,204,21' : n.kind === 'planet' ? '56,189,248' : '167,139,250';
        glow.addColorStop(0, `rgba(${glowColor},0.55)`);
        glow.addColorStop(1, `rgba(${glowColor},0)`);
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, y, glowR, 0, Math.PI * 2); ctx.fill();
        // body
        ctx.fillStyle = onFire ? '#ef4444' : n.kind === 'sun' ? '#facc15' : n.kind === 'planet' ? '#38bdf8' : '#a78bfa';
        ctx.beginPath(); ctx.arc(x, y, n.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
        ctx.stroke();
        if (n.kind === 'sun') {
          ctx.strokeStyle = 'rgba(250,204,21,0.35)';
          ctx.beginPath(); ctx.arc(x, y, n.r + 6, 0, Math.PI * 2); ctx.stroke();
        }
        if (onFire) {
          ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, n.r + 4 + Math.sin(now / 120) * 2, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = 1;
          // fire sparks
          for (let i = 0; i < 4; i++) {
            const a = now / 160 + i * 1.7;
            const d = n.r + 5 + ((now / 8 + i * 13) % 12);
            ctx.fillStyle = i % 2 ? '#fde047' : '#fb923c';
            ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d - 2, 1.6, 0, Math.PI * 2); ctx.fill();
          }
        } else if (risk) {
          ctx.strokeStyle = 'rgba(249,115,22,0.8)'; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.arc(x, y, n.r + 5, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        }
        // labels
        ctx.font = '9px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = onFire ? '#fecaca' : risk ? '#fdba74' : 'rgba(203,213,225,0.72)';
        ctx.fillText(n.label, x + n.r + 4, y + 3);
      }
    }
    this._raf = requestAnimationFrame((t) => this._draw(t));
  }

  _end(kind) {
    if (this._status !== 'playing') return;
    this._status = kind;
    const score = this._resolved;
    if (score > this._best) {
      this._best = score;
      try { localStorage.setItem(BEST_KEY, String(score)); } catch { /* storage unavailable */ }
    }
    if (kind === 'won') { playSfx('win'); this._selected = `✅ Shift complete — ${score} P1s resolved.`; }
    else { playSfx('gameover'); this._selected = `💥 CMDB outage — integrity hit 0 after ${score} fixes.`; }
  }

  _onCanvasClick(e) {
    if (this._status !== 'playing') return;
    const rect = e.target.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (W / rect.width);
    const my = (e.clientY - rect.top) * (H / rect.height);
    // check smallest/front nodes first for reliable picking
    const ordered = [...this._nodes].sort((a, b) => a.r - b.r);
    for (const n of ordered) {
      const p = this._coords[n.id];
      if (p && Math.hypot(mx - p.x, my - p.y) <= n.r + 9) {
        if (this._fires.includes(n.id)) {
          this._fires = this._fires.filter(id => id !== n.id);
          this._resolved += 1;
          this._integrityF = Math.min(100, this._integrityF + 7);
          this._integrity = Math.ceil(this._integrityF);
          this._selected = `✅ Resolved P1 on ${n.label} (${n.kind})`;
          playSfx('score');
          if (this._resolved >= TARGET) this._end('won');
        } else {
          const kids = this._descendants(n.id);
          this._selected = `🛰️ ${n.label} (${n.kind}) — Healthy${kids.length ? ` · blast radius affects ${kids.length} child CI${kids.length === 1 ? '' : 's'}` : ''}`;
          playSfx('blip');
        }
        return;
      }
    }
  }

  render() {
    const status = this._status;
    const pct = Math.max(0, Math.min(100, this._integrity));
    return html`
      <div style="max-width:440px;box-sizing:border-box;margin:0 auto;padding:16px;background:linear-gradient(180deg,#090d1f,#050714);color:#e2e8f0;border-radius:14px;border:1px solid #1e293b;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;flex-wrap:wrap;">
          <strong>🌌 Blast Radius — P1s: ${this._fires.length} | Fixed: ${this._resolved}/${TARGET}</strong>
          <span style="display:flex;gap:5px;align-items:center;">
            <button @click=${() => this._toggleMute()} aria-label="Toggle sound" title="Toggle sound" style="padding:5px 7px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._toggleScan()} ?disabled=${status !== 'playing'} title="Threat Scan (S)" style="padding:5px 10px;border-radius:6px;border:0;background:${this._scan ? '#f97316' : '#38bdf8'};color:#050816;font-weight:700;cursor:pointer;">${this._scan ? 'Scan ON' : 'Threat Scan'}</button>
          </span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:11px;">
          <span style="color:#93c5fd;min-width:88px;">CMDB Integrity ${pct}%</span>
          <div style="flex:1;height:7px;background:#111827;border-radius:99px;overflow:hidden;border:1px solid #1e293b;">
            <div style="height:100%;width:${pct}%;background:${pct > 50 ? '#22c55e' : pct > 25 ? '#f59e0b' : '#ef4444'};transition:width .15s linear;"></div>
          </div>
          <span style="color:#64748b;">best ${this._best}</span>
        </div>
        <div style="position:relative;">
          <canvas width="${W}" height="${H}" @click=${e => this._onCanvasClick(e)} style="width:100%;border-radius:10px;border:1px solid #1e293b;cursor:crosshair;display:block;"></canvas>
          ${status !== 'playing' ? html`
            <div style="position:absolute;inset:0;border-radius:10px;background:rgba(3,6,18,0.78);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:12px;">
              <div style="font-size:16px;font-weight:800;color:${status === 'won' ? '#4ade80' : '#fca5a5'};">${status === 'won' ? '✅ Shift Complete' : '💥 CMDB Outage'}</div>
              <div style="font-size:12px;color:#cbd5e1;">Resolved ${this._resolved} P1s · Best ${this._best}</div>
              <button @click=${() => this._reset()} style="padding:7px 16px;border-radius:8px;border:0;background:#38bdf8;color:#050816;font-weight:700;cursor:pointer;">Restart (R)</button>
            </div>` : ''}
        </div>
        <div style="font-size:12px;color:#93c5fd;margin-top:8px;min-height:16px;">${this._selected}</div>
        <div style="font-size:10px;color:#64748b;margin-top:5px;">Click burning nodes to resolve P1s · S scan · R restart · survive 100% integrity</div>
        <aiux-credit author="Chrystal Maria" url="https://www.linkedin.com/posts/chrystal-maria-73764a1b6_servicenow-cmdb-itom-ugcPost-7525596405986508801-LgQD/"></aiux-credit>
      </div>
    `;
  }
}
