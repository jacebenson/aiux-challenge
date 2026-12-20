import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 560;
const H = 300;
const HW = 82;
const HH = 41;
const ORIGIN_X = 280;
const ORIGIN_Y = 56;

const INITIAL_CIS = [
  { id: 'web', name: 'Portal Edge', layer: 'Business Service', status: 'ok', tx: 1, ty: 0, color: '#38bdf8', height: 42 },
  { id: 'api', name: 'API Gateway', layer: 'Application Service', status: 'smoke', tx: 2, ty: 0, color: '#60a5fa', height: 38 },
  { id: 'auth', name: 'SSO Identity', layer: 'Technical Service', status: 'ok', tx: 0, ty: 1, color: '#818cf8', height: 40 },
  { id: 'app', name: 'Core App Node', layer: 'App Server', status: 'fire', tx: 1, ty: 1, color: '#34d399', height: 50 },
  { id: 'db', name: 'Primary CMDB', layer: 'Database', status: 'ok', tx: 2, ty: 1, color: '#c084fc', height: 46 },
  { id: 'mail', name: 'Notify Relay', layer: 'Integration', status: 'ok', tx: 1, ty: 2, color: '#fbbf24', height: 36 },
];

const STATUS_TEXT = {
  fire: '🔥 Critical P1',
  smoke: '💨 SLA Breached',
  ok: '✅ Healthy',
};

function iso(tx, ty) {
  return { x: ORIGIN_X + (tx - ty) * HW, y: ORIGIN_Y + (tx + ty) * HH };
}

@customElement('aiux-csdm-city')
@name('CSDM City')
@description('Isometric SimCity-style CSDM/CMDB island: extinguish P1 fires, clear breached SLAs, and keep the city alive.')
export default class CsdmCityWidget extends AIUXWidgetElement {
  static properties = {
    _cis: { type: Array, state: true },
    _selected: { type: String, state: true },
    _resolved: { type: Number, state: true },
    _score: { type: Number, state: true },
    _streak: { type: Number, state: true },
    _health: { type: Number, state: true },
    _over: { type: Boolean, state: true },
    _paused: { type: Boolean, state: true },
    _best: { type: Number, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
    _newBest: { type: Boolean, state: true },
    _log: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._cis = INITIAL_CIS.map((c) => ({ ...c }));
    this._selected = 'app';
    this._resolved = 0;
    this._score = 0;
    this._streak = 0;
    this._hp = 100;
    this._health = 100;
    this._over = false;
    this._paused = false;
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_csdm_best') || 0) : 0;
    this._muted = isMuted();
    this._copied = false;
    this._newBest = false;
    this._log = 'Resolve incidents before the city goes down.';
    this._particles = [];
    this._texts = [];
    this._elapsed = 0;
    this._spawnTimer = 0;
    this._lastResolve = -99;
    this._emit = 0;
    this._shake = 0;
    this._raf = null;
    this._last = 0;
    this._hover = null;
    this._nodes = [];
    this._recomputeNodes();
    this._onKey = (e) => this._handleKey(e);
  }

  _recomputeNodes() {
    this._nodes = this._cis
      .map((c) => {
        const p = iso(c.tx, c.ty);
        return { ...c, x: p.x, y: p.y };
      })
      .sort((a, b) => a.y - b.y || a.x - b.x);
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKey);
      this._last = 0;
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKey);
  }

  _handleKey(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      if (this._over) { this._reset(); return; }
      this._resolve(this._selected);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (this._over) return;
      const order = this._nodes;
      const idx = order.findIndex((n) => n.id === this._selected);
      const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
      const next = order[(idx + delta + order.length) % order.length];
      if (next) {
        this._selected = next.id;
        playSfx('blip');
      }
      return;
    }
    if (e.key === 'p' || e.key === 'P') { if (!this._over) this._togglePause(); }
    if (e.key === 'r' || e.key === 'R') this._reset();
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _togglePause() {
    if (this._over) return;
    this._paused = !this._paused;
    playSfx('blip');
  }

  _reset() {
    this._cis = INITIAL_CIS.map((c) => ({ ...c }));
    this._selected = 'app';
    this._resolved = 0;
    this._score = 0;
    this._streak = 0;
    this._hp = 100;
    this._health = 100;
    this._over = false;
    this._paused = false;
    this._newBest = false;
    this._log = 'Resolve incidents before the city goes down.';
    this._particles = [];
    this._texts = [];
    this._elapsed = 0;
    this._spawnTimer = 2.5;
    this._lastResolve = -99;
    this._emit = 0;
    this._shake = 0;
    this._recomputeNodes();
    playSfx('blip');
  }

  _resolve(id) {
    if (this._over || this._paused) return;
    const node = this._cis.find((c) => c.id === id);
    if (!node || node.status === 'ok') {
      if (node) this._log = `${node.name} is already operational.`;
      return;
    }
    const wasFire = node.status === 'fire';
    this._streak = this._elapsed - this._lastResolve < 5 ? this._streak + 1 : 1;
    this._lastResolve = this._elapsed;
    const mult = this._mult();
    const base = wasFire ? 120 : 60;
    const pts = base * mult;
    this._score += pts;
    this._resolved += 1;
    this._hp = Math.min(100, this._hp + (wasFire ? 7 : 4));
    this._health = Math.round(this._hp);
    this._cis = this._cis.map((c) => (c.id === id ? { ...c, status: 'ok' } : c));
    this._recomputeNodes();
    const n = this._nodes.find((c) => c.id === id);
    if (n) {
      this._texts.push({ x: n.x, y: n.y - n.height - 26, text: `+${pts}${mult > 1 ? ` x${mult}` : ''}`, life: 1, color: '#86efac' });
      const colors = wasFire ? ['#f87171', '#fbbf24', '#e2e8f0', '#4ade80'] : ['#fbbf24', '#e2e8f0', '#4ade80'];
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 30 + Math.random() * 120;
        this._particles.push({ x: n.x, y: n.y - n.height / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.7, max: 0.7, color: colors[i % colors.length], size: 2 + Math.random() * 2.5, kind: 'spark' });
      }
    }
    playSfx(wasFire ? 'win' : 'score');
    this._log = `${wasFire ? 'P1 fire extinguished' : 'SLA breach cleared'} at ${node.name}. +${pts} pts`;
  }

  _mult() {
    return 1 + Math.min(3, Math.floor(this._streak / 3));
  }

  _pointFromEvent(e) {
    const canvas = (this.shadowRoot || this).querySelector('canvas');
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  _nodeAt(pt) {
    if (!pt) return null;
    for (let i = this._nodes.length - 1; i >= 0; i--) {
      const n = this._nodes[i];
      if (Math.abs(pt.x - n.x) <= 34 && pt.y >= n.y - n.height - 38 && pt.y <= n.y + 16) return n;
    }
    return null;
  }

  _onPointerMove(e) {
    const hit = this._nodeAt(this._pointFromEvent(e));
    const id = hit ? hit.id : null;
    if (id !== this._hover) {
      this._hover = id;
      const c = (this.shadowRoot || this).querySelector('canvas');
      if (c) c.style.cursor = id ? 'pointer' : 'default';
    }
  }

  _onPointerDown(e) {
    if (this._over) return;
    const pt = this._pointFromEvent(e);
    const hit = this._nodeAt(pt);
    if (!hit) return;
    if (this._selected === hit.id && hit.status !== 'ok') {
      this._resolve(hit.id);
    } else {
      this._selected = hit.id;
      playSfx('blip');
    }
  }

  _end() {
    if (this._over) return;
    this._over = true;
    if (this._score > this._best) {
      this._best = this._score;
      this._newBest = true;
      try { localStorage.setItem('jsn_csdm_best', String(this._best)); } catch {}
    }
    playSfx('gameover');
    this._log = 'City down — all services offline.';
  }

  _share() {
    const txt = `CSDM City: resolved ${this._resolved} incidents for ${this._score} pts before the city went down (best ${this._best})! 🏙️`;
    try {
      if (navigator.share) navigator.share({ title: 'CSDM City', text: txt }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; this.requestUpdate(); }, 2000);
  }

  _spawnIncident() {
    const healthy = this._cis.filter((c) => c.status === 'ok');
    if (!healthy.length) return;
    const pick = healthy[Math.floor(Math.random() * healthy.length)];
    const fireChance = 0.4 + Math.min(0.25, this._elapsed / 240);
    const status = Math.random() < fireChance ? 'fire' : 'smoke';
    this._cis = this._cis.map((c) => (c.id === pick.id ? { ...c, status } : c));
    this._recomputeNodes();
    const n = this._nodes.find((c) => c.id === pick.id);
    if (n) {
      this._texts.push({ x: n.x, y: n.y - n.height - 26, text: status === 'fire' ? 'P1 INCIDENT!' : 'SLA BREACH!', life: 1.1, color: status === 'fire' ? '#fca5a5' : '#fcd34d' });
    }
    if (status === 'fire') {
      this._shake = Math.min(8, this._shake + 5);
      playSfx('hit');
    } else {
      playSfx('blip');
    }
  }

  _update(dt) {
    this._shake *= Math.pow(0.002, dt);
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') p.vx += (Math.random() - 0.5) * 12;
      if (p.kind === 'spark') p.vy += 160 * dt;
      if (p.life <= 0) this._particles.splice(i, 1);
    }
    for (let i = this._texts.length - 1; i >= 0; i--) {
      const t = this._texts[i];
      t.life -= dt;
      t.y -= 24 * dt;
      if (t.life <= 0) this._texts.splice(i, 1);
    }
    if (this._over || this._paused) return;
    this._elapsed += dt;
    // Damage over time from active incidents
    let dmg = 0;
    for (const c of this._cis) {
      if (c.status === 'fire') dmg += 5.2;
      else if (c.status === 'smoke') dmg += 2.6;
    }
    const difficulty = 1 + Math.min(0.7, this._resolved * 0.02);
    if (dmg > 0) {
      this._hp -= dmg * difficulty * dt;
      if (this._hp <= 0) {
        this._hp = 0;
        this._health = 0;
        this._end();
      }
    }
    if (this._elapsed - this._lastResolve > 5 && this._streak > 0) this._streak = 0;
    this._spawnTimer -= dt;
    if (this._spawnTimer <= 0) {
      this._spawnIncident();
      this._spawnTimer = Math.max(1.7, 3.9 - this._resolved * 0.12) * (0.8 + Math.random() * 0.4);
    }
    // Emit smoke / embers from burning nodes
    this._emit -= dt;
    if (this._emit <= 0) {
      this._emit = 0.07;
      for (const n of this._nodes) {
        if (n.status === 'ok') continue;
        const topY = n.y - n.height - 12;
        if (n.status === 'fire') {
          this._particles.push({ x: n.x + (Math.random() - 0.5) * 26, y: topY, vx: (Math.random() - 0.5) * 18, vy: -26 - Math.random() * 34, life: 0.55, max: 0.55, color: Math.random() < 0.5 ? '#fb923c' : '#fde047', size: 2 + Math.random() * 2, kind: 'ember' });
          if (Math.random() < 0.5) this._particles.push({ x: n.x + (Math.random() - 0.5) * 18, y: topY - 6, vx: (Math.random() - 0.5) * 12, vy: -18 - Math.random() * 18, life: 1.1, max: 1.1, color: 'rgba(100,116,139,0.7)', size: 5 + Math.random() * 5, kind: 'smoke' });
        } else if (Math.random() < 0.7) {
          this._particles.push({ x: n.x + (Math.random() - 0.5) * 18, y: topY, vx: (Math.random() - 0.5) * 12, vy: -16 - Math.random() * 18, life: 1.2, max: 1.2, color: 'rgba(148,163,184,0.55)', size: 5 + Math.random() * 5, kind: 'smoke' });
        }
      }
    }
    // Keep integer HUD synced without losing fractional damage
    const r = Math.max(0, Math.round(this._hp));
    if (r !== this._health) {
      this._health = r;
    }
  }

  _diamond(ctx, x, y, hw, hh) {
    ctx.beginPath();
    ctx.moveTo(x, y - hh);
    ctx.lineTo(x + hw, y);
    ctx.lineTo(x, y + hh);
    ctx.lineTo(x - hw, y);
    ctx.closePath();
  }

  _drawBuilding(ctx, n, t) {
    const selected = n.id === this._selected;
    const hovered = n.id === this._hover;
    const h = n.height;
    const bw = 27;
    const bd = 14;
    const x = n.x;
    const y = n.y;
    const incident = n.status !== 'ok';

    // selection / hover tile ring
    if (selected || hovered) {
      this._diamond(ctx, x, y + 2, 44, 22);
      ctx.strokeStyle = selected ? '#38bdf8' : 'rgba(148,163,184,0.6)';
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.setLineDash(selected ? [] : [5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // base shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    this._diamond(ctx, x + 3, y + 4, bw + 5, bd + 3);
    ctx.fill();
    // iso box faces
    const top = y - h;
    // left face
    const leftGrad = ctx.createLinearGradient(x - bw, y - h, x, y + bd);
    leftGrad.addColorStop(0, incident ? '#7f1d1d' : '#334155');
    leftGrad.addColorStop(1, incident ? '#450a0a' : '#1e293b');
    ctx.fillStyle = leftGrad;
    ctx.beginPath();
    ctx.moveTo(x - bw, top);
    ctx.lineTo(x, top + bd);
    ctx.lineTo(x, y + bd);
    ctx.lineTo(x - bw, y);
    ctx.closePath();
    ctx.fill();
    // right face
    const rightGrad = ctx.createLinearGradient(x, top, x + bw, y);
    rightGrad.addColorStop(0, incident ? '#b91c1c' : '#475569');
    rightGrad.addColorStop(1, incident ? '#7f1d1d' : '#334155');
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(x, top + bd);
    ctx.lineTo(x + bw, top);
    ctx.lineTo(x + bw, y);
    ctx.lineTo(x, y + bd);
    ctx.closePath();
    ctx.fill();
    // roof
    ctx.fillStyle = incident ? (n.status === 'fire' ? '#dc2626' : '#b45309') : n.color;
    this._diamond(ctx, x, top, bw, bd);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    this._diamond(ctx, x, top, bw, bd);
    ctx.stroke();
    // windows on left face
    const lit = !incident;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        const wy = top + 8 + row * 11 + col * 4;
        const wx = x - bw + 7 + col * 11;
        if (wy > y - 2) continue;
        const flicker = lit ? 1 : (Math.sin(t * 7 + row * 3 + col * 5 + x) > 0.1 ? 0.9 : 0.15);
        ctx.fillStyle = lit ? `rgba(253,224,71,${0.65 * flicker})` : `rgba(248,113,113,${0.6 * flicker})`;
        ctx.fillRect(wx, wy, 6, 5);
      }
    }
    // windows on right face
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        const wy = top + 9 + row * 11 - col * 4 + 4;
        const wx = x + 6 + col * 11;
        if (wy > y - 2) continue;
        const flicker = lit ? 1 : (Math.sin(t * 6 + row * 2 + col * 4 + x) > 0.2 ? 0.85 : 0.1);
        ctx.fillStyle = lit ? `rgba(253,224,71,${0.5 * flicker})` : `rgba(248,113,113,${0.5 * flicker})`;
        ctx.fillRect(wx, wy, 6, 5);
      }
    }
    // roof antenna / status beacon
    const beaconColor = n.status === 'fire' ? '#ef4444' : n.status === 'smoke' ? '#f59e0b' : '#4ade80';
    ctx.strokeStyle = 'rgba(226,232,240,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, top - 4);
    ctx.lineTo(x, top - 16);
    ctx.stroke();
    const pulse = 2.6 + Math.sin(t * 8 + x) * 1.4;
    ctx.fillStyle = beaconColor;
    ctx.shadowColor = beaconColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, top - 18, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // flames / smoke crown on top of roof
    if (n.status === 'fire') {
      const fy = top - 8;
      for (let f = 0; f < 3; f++) {
        const fx = x - 14 + f * 14;
        const fh = 16 + Math.sin(t * 12 + f * 2.1 + x) * 6;
        ctx.fillStyle = f === 1 ? '#fde047' : '#fb923c';
        ctx.beginPath();
        ctx.moveTo(fx - 6, fy);
        ctx.quadraticCurveTo(fx - 7, fy - fh * 0.6, fx, fy - fh);
        ctx.quadraticCurveTo(fx + 7, fy - fh * 0.6, fx + 6, fy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(x + Math.sin(t * 10) * 2, fy - 8, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.status === 'smoke') {
      const fy = top - 10;
      for (let s = 0; s < 2; s++) {
        const off = (t * 14 + s * 18) % 36;
        ctx.fillStyle = `rgba(148,163,184,${0.45 - off / 110})`;
        ctx.beginPath();
        ctx.arc(x + Math.sin(t * 2 + s) * 6, fy - off, 6 + off * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // alert badge
    if (incident) {
      const bob = Math.sin(t * 6 + x) * 2;
      const by = top - 40 + bob;
      ctx.fillStyle = n.status === 'fire' ? '#dc2626' : '#d97706';
      ctx.beginPath();
      ctx.arc(x + 30, by, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', x + 30, by + 1);
      ctx.textBaseline = 'alphabetic';
    }

    // name plate
    const label = n.name;
    ctx.font = 'bold 10px system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    const ly = y + 22;
    ctx.fillStyle = selected ? 'rgba(56,189,248,0.95)' : 'rgba(2,6,23,0.72)';
    this._roundRect(ctx, x - tw / 2 - 6, ly - 10, tw + 12, 15, 5);
    ctx.fill();
    ctx.fillStyle = selected ? '#0f172a' : '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, ly + 1);
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  _draw(time) {
    const c = (this.shadowRoot || this).querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (this._shake > 0.2) ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);

    // Night bay backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071522');
    bg.addColorStop(0.55, '#0c2438');
    bg.addColorStop(1, '#0a1a2a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // water shimmer lines
    ctx.strokeStyle = 'rgba(56,189,248,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const y = 30 + i * 30 + Math.sin(time + i) * 2;
      ctx.beginPath();
      ctx.moveTo((i * 67) % 90 - 20, y);
      ctx.lineTo(W - ((i * 89) % 120), y);
      ctx.stroke();
    }
    // stars
    for (let i = 0; i < 26; i++) {
      const sx = (i * 131 + 17) % W;
      const sy = (i * 41 + 9) % 80;
      ctx.fillStyle = `rgba(226,232,240,${0.25 + 0.25 * Math.sin(time * 2 + i)})`;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }

    // Island base
    const baseTop = iso(-0.5, -0.5);
    const baseRight = iso(2.5, -0.5);
    const baseBottom = iso(2.5, 2.5);
    const baseLeft = iso(-0.5, 2.5);
    // island side (depth)
    ctx.fillStyle = '#0b3b3c';
    ctx.beginPath();
    ctx.moveTo(baseLeft.x, baseLeft.y + 10);
    ctx.lineTo(baseBottom.x, baseBottom.y + 10);
    ctx.lineTo(baseRight.x, baseRight.y + 10);
    ctx.lineTo(baseRight.x, baseRight.y);
    ctx.lineTo(baseBottom.x, baseBottom.y);
    ctx.lineTo(baseLeft.x, baseLeft.y);
    ctx.closePath();
    ctx.fill();
    const island = ctx.createLinearGradient(0, baseTop.y, 0, baseBottom.y);
    island.addColorStop(0, '#166534');
    island.addColorStop(0.5, '#0f766e');
    island.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = island;
    ctx.beginPath();
    ctx.moveTo(baseTop.x, baseTop.y);
    ctx.lineTo(baseRight.x, baseRight.y);
    ctx.lineTo(baseBottom.x, baseBottom.y);
    ctx.lineTo(baseLeft.x, baseLeft.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,211,252,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Tile grid + roads
    for (let tx = 0; tx < 3; tx++) {
      for (let ty = 0; ty < 3; ty++) {
        const p = iso(tx, ty);
        this._diamond(ctx, p.x, p.y, 72, 36);
        ctx.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(15,118,110,0.45)' : 'rgba(20,83,45,0.35)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148,163,184,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    // Road lines between centers
    ctx.strokeStyle = 'rgba(226,232,240,0.12)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    this._nodes.forEach((n) => {
      this._nodes.forEach((m) => {
        if (m.y > n.y || (m.y === n.y && m.x > n.x)) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
        }
      });
    });
    ctx.setLineDash([]);

    // Buildings back to front
    for (const n of this._nodes) this._drawBuilding(ctx, n, time);

    // Particles (smoke, embers, resolve sparks)
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.fillStyle = p.color;
      if (p.kind === 'smoke') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;

    // Floating text
    ctx.textAlign = 'center';
    for (const t of this._texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 1.8));
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(2,6,23,0.8)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    if (this._paused && !this._over) {
      ctx.fillStyle = 'rgba(2,6,23,0.62)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('PAUSED', W / 2, 148);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Press P to resume', W / 2, 170);
    }
    ctx.restore();
  }

  _loop(ts) {
    if (!this.isConnected) return;
    if (!this._last) this._last = ts;
    const dt = Math.min(0.05, Math.max(0, (ts - this._last) / 1000));
    this._last = ts;
    this._update(dt);
    this._draw(ts / 1000);
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  render() {
    const sel = this._cis.find((c) => c.id === this._selected) || this._cis[0];
    const health = Math.max(0, Math.round(this._health));
    const hcolor = health > 66 ? '#4ade80' : health > 33 ? '#fbbf24' : '#f87171';
    const mult = this._mult();
    const active = this._cis.filter((c) => c.status !== 'ok').length;
    return html`
      <div style="max-width:600px;margin:0 auto;padding:16px;background:#0c1926;color:#e2e8f0;border-radius:14px;border:1px solid #1e3a5f;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
          <strong style="font-size:15px;">CSDM City</strong>
          <span style="font-size:12px;color:#94a3b8;">Score <b style="color:#38bdf8;">${this._score}</b> · Resolved <b style="color:#86efac;">${this._resolved}</b> · Best <b style="color:#fde047;">${this._best}</b></span>
          <div style="display:flex;gap:5px;align-items:center;">
            <button @click=${() => this._togglePause()} title="Pause (P)" style="padding:3px 7px;border:1px solid #334155;border-radius:6px;background:#0f172a;color:#e2e8f0;cursor:pointer;">${this._paused ? '▶' : '⏸'}</button>
            <button @click=${() => this._toggleMute()} title="Mute sound" style="padding:3px 7px;border:1px solid #334155;border-radius:6px;background:#0f172a;color:#fff;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._reset()} style="padding:3px 9px;border-radius:6px;border:0;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Reset</button>
          </div>
        </div>

        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;font-size:12px;">
          <span style="white-space:nowrap;">City health</span>
          <div style="flex:1;height:12px;background:#1e293b;border-radius:999px;overflow:hidden;border:1px solid #334155;">
            <div style="height:100%;width:${health}%;background:${hcolor};transition:width .2s;"></div>
          </div>
          <b style="color:${hcolor};min-width:38px;text-align:right;">${health}%</b>
          <span style="color:#94a3b8;white-space:nowrap;">Streak x${mult}${active ? ` · ${active} active` : ''}</span>
        </div>

        <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:12px;align-items:start;">
          <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid #1e3a5f;background:#071522;">
            <canvas width="${W}" height="${H}"
              @pointermove=${(e) => this._onPointerMove(e)}
              @pointerdown=${(e) => this._onPointerDown(e)}
              @pointerleave=${() => { this._hover = null; }}
              style="width:100%;display:block;touch-action:manipulation;"></canvas>
            ${this._over ? html`
              <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;background:rgba(2,14,26,0.8);">
                <div style="font-size:22px;font-weight:900;color:#f87171;">CITY DOWN</div>
                <div style="font-size:12px;color:#cbd5e1;">Resolved <b>${this._resolved}</b> incidents · Score <b style="color:#38bdf8;">${this._score}</b></div>
                ${this._newBest ? html`<div style="font-size:12px;font-weight:700;color:#fde047;">🏆 NEW BEST!</div>` : html`<div style="font-size:11px;color:#94a3b8;">Best: ${this._best}</div>`}
                <div style="display:flex;gap:8px;margin-top:2px;">
                  <button @click=${(e) => { e.stopPropagation(); this._reset(); }} style="padding:7px 14px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Rebuild City</button>
                  <button @click=${(e) => { e.stopPropagation(); this._share(); }} style="padding:7px 14px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">${this._copied ? 'Copied!' : 'Share'}</button>
                </div>
              </div>
            ` : ''}
          </div>
          <div style="background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:12px;font-size:12px;">
            <div style="font-weight:700;font-size:14px;margin-bottom:2px;">${sel.name}</div>
            <div style="color:#94a3b8;margin-bottom:8px;">${sel.layer}</div>
            <div style="margin-bottom:8px;">Status: <b>${STATUS_TEXT[sel.status]}</b></div>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:10px;line-height:1.5;">
              ${sel.status === 'fire' ? 'Draining ~5 health/sec. Extinguish for +120 pts and +7 health.' : sel.status === 'smoke' ? 'Draining ~2.6 health/sec. Clear for +60 pts and +4 health.' : 'All clear. New incidents appear over time.'}
            </div>
            <button ?disabled=${sel.status === 'ok' || this._over} @click=${() => this._resolve(sel.id)} style="width:100%;padding:8px;border-radius:6px;border:0;background:${sel.status === 'ok' || this._over ? '#334155' : '#22c55e'};color:${sel.status === 'ok' || this._over ? '#94a3b8' : '#052e16'};font-weight:700;cursor:${sel.status === 'ok' || this._over ? 'default' : 'pointer'};">
              ${sel.status === 'ok' ? 'Operational' : 'Resolve Incident (Enter)'}
            </button>
            <div style="margin-top:10px;font-size:11px;color:#94a3b8;line-height:1.55;">
              Click a building to inspect; click it again or press <b>Enter</b> to resolve. Arrow keys cycle buildings. Resolve within 5s to build a score multiplier.
            </div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-size:11px;color:#94a3b8;flex-wrap:wrap;">
          <span>${this._log}</span>
          <span>P pause · R reset</span>
        </div>
        <aiux-credit author="Feodor Venetsianov" url="https://www.linkedin.com/posts/feodorv_servicenow-csdm-cmdb-ugcPost-7503529190986661888-rk4U/"></aiux-credit>
      </div>
    `;
  }
}
