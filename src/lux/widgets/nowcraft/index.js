import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const COLS = 8;
const ROWS = 6;
const W = 520;
const H = 300;
const TW = 28;
const TH = 15;
const OX = 232;
const OY = 62;

const HOTBAR = [
  { id: 'grass', label: 'Grass', color: '#4ade80', icon: '🟩', height: 3 },
  { id: 'stone', label: 'Stone', color: '#94a3b8', icon: '⬜', height: 9 },
  { id: 'redstone', label: 'Redstone', color: '#ef4444', icon: '🔴', height: 5 },
  { id: 'server', label: 'Server', color: '#38bdf8', icon: '🖥️', height: 30 },
  { id: 'db', label: 'CMDB', color: '#a855f7', icon: '🗄️', height: 26 },
  { id: 'router', label: 'Router', color: '#f59e0b', icon: '📡', height: 17 },
  { id: 'shield', label: 'Firewall', color: '#14b8a6', icon: '🛡️', height: 20 },
  { id: 'lamp', label: 'Beacon', color: '#facc15', icon: '💡', height: 19 },
  { id: 'air', label: 'Mine', color: '#1e293b', icon: '⛏️', height: 3 },
];

const CONDUCTIVE = new Set(['redstone', 'router', 'lamp', 'db', 'server']);
const META = Object.fromEntries(HOTBAR.map((h) => [h.id, h]));
const INITIAL_BLOCKS = { 8: 'server', 15: 'db', 9: 'redstone', 10: 'redstone' };

@customElement('aiux-nowcraft')
@name('NowCraft')
@description('Isometric voxel sandbox: route Redstone from the Server to the CMDB, power a Beacon, shield the city, and resolve INC0042.')
export default class NowCraftWidget extends AIUXWidgetElement {
  static properties = {
    _grid: { type: Array, state: true },
    _slot: { type: Number, state: true },
    _linked: { type: Boolean, state: true },
    _beacons: { type: Number, state: true },
    _shielded: { type: Boolean, state: true },
    _moves: { type: Number, state: true },
    _state: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
    _best: { type: Number, state: true },
    _newBest: { type: Boolean, state: true },
    _log: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._slot = 2;
    this._muted = isMuted();
    this._copied = false;
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_nowcraft_best') || 0) : 0;
    this._newBest = false;
    this._powered = new Set();
    this._particles = [];
    this._texts = [];
    this._time = 0;
    this._shake = 0;
    this._hover = -1;
    this._painting = false;
    this._lastPaint = -1;
    this._raf = null;
    this._last = 0;
    this._reset(true);
    this._onKey = (e) => this._handleKey(e);
    this._onUp = () => { this._painting = false; this._lastPaint = -1; };
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKey);
      window.addEventListener('pointerup', this._onUp);
      this._last = 0;
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKey);
      window.removeEventListener('pointerup', this._onUp);
    }
  }

  _handleKey(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '9') {
      e.preventDefault();
      this._slot = Number(e.key) - 1;
      playSfx('blip');
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      this._reset();
    }
  }

  _reset(silent = false) {
    const g = Array(COLS * ROWS).fill('grass');
    for (const [i, v] of Object.entries(INITIAL_BLOCKS)) g[Number(i)] = v;
    this._grid = g;
    this._moves = 0;
    this._state = 'build';
    this._newBest = false;
    this._copied = false;
    this._particles = [];
    this._texts = [];
    this._shake = 0;
    this._hover = -1;
    this._painting = false;
    this._powered = new Set();
    this._linked = false;
    this._beacons = 0;
    this._shielded = false;
    this._evaluate(false);
    this._log = 'INC0042: Place Redstone / Routers to link Server → CMDB.';
    if (!silent) playSfx('blip');
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _cellX(c, r) { return OX + (c - r) * TW; }
  _cellY(c, r) { return OY + (c + r) * TH; }

  _evaluate(announce = true) {
    const g = this._grid;
    const powered = new Set();
    const queue = [];
    g.forEach((v, i) => {
      if (v === 'server') { powered.add(i); queue.push(i); }
    });
    while (queue.length) {
      const cur = queue.shift();
      const r = Math.floor(cur / COLS);
      const c = cur % COLS;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        const ni = nr * COLS + nc;
        if (powered.has(ni)) continue;
        if (CONDUCTIVE.has(g[ni])) {
          powered.add(ni);
          queue.push(ni);
        }
      }
    }
    const wasLinked = this._linked;
    const wasBeacons = this._beacons;
    const wasShielded = this._shielded;
    const linked = Array.from(powered).some((i) => g[i] === 'db');
    const beacons = Array.from(powered).filter((i) => g[i] === 'lamp').length;
    let shielded = false;
    g.forEach((v, i) => {
      if (v !== 'db') return;
      const r = Math.floor(i / COLS);
      const c = i % COLS;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (g[nr * COLS + nc] === 'shield') shielded = true;
      }
    });
    this._powered = powered;
    this._linked = linked;
    this._beacons = beacons;
    this._shielded = shielded;
    if (announce) {
      if (!wasLinked && linked) {
        this._announce('TOPOLOGY LINKED! +300', '#4ade80');
        playSfx('win');
      }
      if (beacons > wasBeacons) {
        this._announce('BEACON ONLINE! +100', '#fde047');
        playSfx('score');
      }
      if (!wasShielded && shielded) {
        this._announce('CMDB SHIELDED! +150', '#5eead4');
        playSfx('score');
      }
    }
    const won = linked && beacons >= 1 && shielded;
    if (won && this._state === 'build') {
      this._finish();
    }
    return won;
  }

  _score() {
    const base = (this._linked ? 300 : 0) + this._beacons * 100 + (this._shielded ? 150 : 0);
    const efficiency = Math.max(0, 60 - this._moves * 2);
    return base + efficiency;
  }

  _finish() {
    this._state = 'won';
    const score = this._score();
    if (score > this._best) {
      this._best = score;
      this._newBest = true;
      try { localStorage.setItem('jsn_nowcraft_best', String(this._best)); } catch {}
    }
    playSfx('win');
    this._log = 'INC0042 resolved — topology linked, beacon online, CMDB shielded.';
    // confetti
    for (let i = 0; i < 70; i++) {
      const x = OX + (Math.random() - 0.5) * 300;
      const y = 40 + Math.random() * 160;
      this._particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 160,
        vy: -40 - Math.random() * 160,
        life: 1.2 + Math.random() * 0.8,
        max: 2,
        color: ['#38bdf8', '#fde047', '#4ade80', '#f472b6', '#a855f7'][i % 5],
        size: 2 + Math.random() * 3,
        kind: 'confetti',
      });
    }
  }

  _announce(text, color = '#fff') {
    this._texts.push({ x: W / 2, y: 54, text, life: 1.5, color, big: true });
  }

  _place(index, mine = false) {
    if (index < 0 || index >= this._grid.length) return;
    if (this._state === 'won') return;
    const current = this._grid[index];
    const item = mine ? 'grass' : HOTBAR[this._slot].id;
    const nextVal = item === 'air' ? 'grass' : item;
    if (nextVal === current) {
      playSfx('blip');
      return;
    }
    const next = [...this._grid];
    next[index] = nextVal;
    this._grid = next;
    this._moves += 1;
    const r = Math.floor(index / COLS);
    const c = index % COLS;
    const meta = META[nextVal] || META.grass;
    const px = this._cellX(c, r);
    const py = this._cellY(c, r) - meta.height;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 20 + Math.random() * 60;
      this._particles.push({
        x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30,
        life: 0.35, max: 0.35, color: meta.color, size: 2 + Math.random() * 2, kind: 'spark',
      });
    }
    this._hover = index;
    playSfx('blip');
    this._evaluate(true);
    if (this._state === 'build') {
      const nextMission = !this._linked
        ? 'Link Server → CMDB with Redstone / Router / Beacon path.'
        : this._beacons < 1
          ? 'Route power from the network to a Beacon 💡.'
          : 'Place a Firewall 🛡️ next to the CMDB.';
      this._log = `Placed ${meta.label}. Mission: ${nextMission}`;
    }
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

  _cellAt(pt) {
    if (!pt) return -1;
    const g = this._grid;
    let best = -1;
    let bestDepth = -Infinity;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const meta = META[g[i]] || META.grass;
        const x = this._cellX(c, r);
        const y = this._cellY(c, r);
        const topY = y - meta.height;
        const dx = Math.abs(pt.x - x);
        // Top face diamond
        const inTop = dx / TW + Math.abs(pt.y - topY) / TH <= 0.98;
        // Side faces (approximate bounding parallelogram)
        const inSide = dx <= TW && pt.y >= topY && pt.y <= y + TH;
        if (inTop || inSide) {
          const depth = r + c;
          if (depth > bestDepth) {
            bestDepth = depth;
            best = i;
          }
        }
      }
    }
    return best;
  }

  _onPointerMove(e) {
    const pt = this._pointFromEvent(e);
    const cell = this._cellAt(pt);
    if (cell !== this._hover) this._hover = cell;
    if (this._painting && cell >= 0 && cell !== this._lastPaint) {
      this._lastPaint = cell;
      this._place(cell);
    }
  }

  _onPointerDown(e) {
    if (e.button === 2) return;
    const pt = this._pointFromEvent(e);
    const cell = this._cellAt(pt);
    if (cell < 0) return;
    this._painting = true;
    this._lastPaint = cell;
    this._place(cell);
  }

  _share() {
    const txt = `NowCraft: resolved INC0042 with ${this._moves} blocks for ${this._score()} pts (best ${this._best})! ⛏️`;
    try {
      if (navigator.share) navigator.share({ title: 'NowCraft', text: txt }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; this.requestUpdate(); }, 2000);
  }

  _keepBuilding() {
    this._state = 'sandbox';
    this._evaluate(false);
    if (this._state === 'build') this._state = 'sandbox';
  }

  _update(dt) {
    this._time += dt;
    this._shake *= Math.pow(0.002, dt);
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'confetti') {
        p.vy += 110 * dt;
        p.vx *= 0.99;
      } else {
        p.vy += 150 * dt;
      }
      if (p.life <= 0) this._particles.splice(i, 1);
    }
    for (let i = this._texts.length - 1; i >= 0; i--) {
      const t = this._texts[i];
      t.life -= dt;
      if (!t.big) t.y -= 26 * dt;
      if (t.life <= 0) this._texts.splice(i, 1);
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

  _shade(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
    const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
    return `rgb(${r},${g},${b})`;
  }

  _drawBlock(ctx, i, c, r, t) {
    const g = this._grid;
    const val = g[i];
    const meta = META[val] || META.grass;
    const x = this._cellX(c, r);
    const y = this._cellY(c, r);
    const h = meta.height;
    const top = y - h;
    const powered = this._powered.has(i);
    const isHover = this._hover === i;
    const pulse = 0.75 + Math.sin(t * 6 + (c + r) * 0.7) * 0.25;

    // Ground tile (grass base)
    const tile = (r + c) % 2 === 0 ? '#1f6f43' : '#195c38';
    this._diamond(ctx, x, y + h > y ? y + 2 : y + 2, TW, TH);
    ctx.fillStyle = tile;
    ctx.fill();
    ctx.strokeStyle = 'rgba(134,239,172,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (val !== 'grass') {
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      this._diamond(ctx, x + 4, y + 3, TW * 0.82, TH * 0.82);
      ctx.fill();
      // left face
      ctx.fillStyle = this._shade(meta.color, 0.5);
      ctx.beginPath();
      ctx.moveTo(x - TW, top);
      ctx.lineTo(x, top + TH);
      ctx.lineTo(x, y + TH);
      ctx.lineTo(x - TW, y);
      ctx.closePath();
      ctx.fill();
      // right face
      ctx.fillStyle = this._shade(meta.color, 0.72);
      ctx.beginPath();
      ctx.moveTo(x, top + TH);
      ctx.lineTo(x + TW, top);
      ctx.lineTo(x + TW, y);
      ctx.lineTo(x, y + TH);
      ctx.closePath();
      ctx.fill();
      // top face
      ctx.fillStyle = this._shade(meta.color, powered ? 1.2 : 1);
      this._diamond(ctx, x, top, TW, TH);
      ctx.fill();
      ctx.strokeStyle = powered ? `rgba(255,255,255,${0.55 * pulse})` : 'rgba(15,23,42,0.45)';
      ctx.lineWidth = powered ? 1.6 : 1;
      ctx.stroke();

      // Block-specific details
      if (val === 'redstone') {
        ctx.fillStyle = powered ? `rgba(255,220,220,${0.75 * pulse})` : 'rgba(127,29,29,0.8)';
        this._diamond(ctx, x, top, TW * 0.42, TH * 0.42);
        ctx.fill();
        if (powered) {
          ctx.fillStyle = `rgba(255,80,80,${0.18 + 0.12 * pulse})`;
          ctx.beginPath();
          ctx.arc(x, top, 16, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (val === 'server') {
        // rack lights on right face
        for (let k = 0; k < 3; k++) {
          const ly = top + TH + 5 + k * 6;
          if (ly > y + TH - 3) continue;
          ctx.fillStyle = powered ? (Math.sin(t * 5 + k) > -0.2 ? '#4ade80' : '#166534') : '#64748b';
          ctx.fillRect(x + 6, ly, 8, 2);
        }
        // rack slots left
        ctx.fillStyle = 'rgba(15,23,42,0.55)';
        for (let k = 0; k < 2; k++) ctx.fillRect(x - TW + 8, top + 5 + k * 7, 12, 2);
      } else if (val === 'db') {
        // stacked disk layers
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1;
        for (let k = 1; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(x - TW + 7, top + k * 5);
          ctx.lineTo(x - 4, top + TH + k * 5 - 6);
          ctx.stroke();
        }
        ctx.fillStyle = powered ? `rgba(216,180,254,${0.6 + 0.4 * pulse})` : 'rgba(76,29,149,0.9)';
        this._diamond(ctx, x, top, TW * 0.42, TH * 0.42);
        ctx.fill();
      } else if (val === 'router') {
        ctx.strokeStyle = powered ? '#fef3c7' : '#78350f';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, top - 4);
        ctx.lineTo(x, top - 14);
        ctx.stroke();
        if (powered) {
          ctx.fillStyle = `rgba(253,224,71,${0.5 + 0.4 * pulse})`;
          ctx.beginPath();
          ctx.arc(x, top - 15, 2.5, 0, Math.PI * 2);
          ctx.arc(x, top - 15, 7 + (1 - pulse) * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (val === 'shield') {
        ctx.fillStyle = 'rgba(240,253,250,0.8)';
        this._diamond(ctx, x, top, TW * 0.35, TH * 0.35);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,118,110,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, top - 5);
        ctx.lineTo(x + 6, top - 2);
        ctx.lineTo(x + 5, top + 3);
        ctx.lineTo(x, top + 6);
        ctx.lineTo(x - 5, top + 3);
        ctx.lineTo(x - 6, top - 2);
        ctx.closePath();
        ctx.stroke();
      } else if (val === 'lamp') {
        if (powered) {
          const grad = ctx.createRadialGradient(x, top - 6, 1, x, top - 6, 34);
          grad.addColorStop(0, `rgba(253,224,71,${0.6 * pulse})`);
          grad.addColorStop(1, 'rgba(253,224,71,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, top - 6, 34, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(254,249,195,${0.8 + 0.2 * pulse})`;
        } else {
          ctx.fillStyle = 'rgba(120,113,108,0.9)';
        }
        ctx.beginPath();
        ctx.arc(x, top - 6, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(41,37,36,0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 4, top - 6);
        ctx.lineTo(x + 4, top - 6);
        ctx.stroke();
      } else if (val === 'stone') {
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x - 10, top + 3, 5, 2);
        ctx.fillRect(x + 4, top + 9, 4, 2);
      }
    } else {
      // grass tuft
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(x - 1, top - 3, 1, 3);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(x + 3, top - 2, 1, 2);
    }

    // energy mote flowing on powered blocks
    if (powered && (val === 'redstone' || val === 'router' || val === 'lamp' || val === 'db')) {
      const a = t * 2.4 + i;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.sin(a)})`;
      ctx.beginPath();
      ctx.arc(x + Math.sin(a) * 8, top - 2 + Math.cos(a * 1.3) * 3, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // hover highlight
    if (isHover) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      this._diamond(ctx, x, top, TW + 1, TH + 1);
      ctx.stroke();
    }
  }

  _draw(t) {
    const c = (this.shadowRoot || this).querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (this._shake > 0.2) ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);

    // Dusk sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b1220');
    sky.addColorStop(0.5, '#1e1b4b');
    sky.addColorStop(1, '#0f172a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // stars
    for (let i = 0; i < 30; i++) {
      const sx = (i * 127 + 11) % W;
      const sy = (i * 47 + 5) % 130;
      ctx.fillStyle = `rgba(226,232,240,${0.2 + 0.25 * Math.sin(t * 1.8 + i)})`;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
    // moon
    ctx.fillStyle = 'rgba(226,232,240,0.9)';
    ctx.beginPath();
    ctx.arc(448, 44, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(30,27,75,0.55)';
    ctx.beginPath();
    ctx.arc(442, 39, 4, 0, Math.PI * 2);
    ctx.arc(454, 48, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // mountains
    ctx.fillStyle = '#141a33';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, 200);
    ctx.lineTo(80, 140);
    ctx.lineTo(170, 190);
    ctx.lineTo(260, 150);
    ctx.lineTo(360, 196);
    ctx.lineTo(450, 152);
    ctx.lineTo(W, 190);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Floating island shadow + side
    const topCorner = { x: OX + (0 - 0) * TW, y: OY + 0 * TH };
    const leftCorner = { x: OX + (0 - (ROWS - 1)) * TW, y: OY + (0 + ROWS - 1) * TH };
    const rightCorner = { x: OX + (COLS - 1 - 0) * TW, y: OY + (COLS - 1) * TH };
    const bottomCorner = { x: OX + (COLS - 1 - (ROWS - 1)) * TW, y: OY + (COLS - 1 + ROWS - 1) * TH };
    const padX = TW * 0.7, padY = TH * 0.7;
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.moveTo(topCorner.x, topCorner.y - padY + 16);
    ctx.lineTo(leftCorner.x - padX, leftCorner.y + 16);
    ctx.lineTo(bottomCorner.x, bottomCorner.y + padY + 16);
    ctx.lineTo(rightCorner.x + padX, rightCorner.y + 16);
    ctx.closePath();
    ctx.fill();
    const land = ctx.createLinearGradient(0, 40, 0, H);
    land.addColorStop(0, 'rgba(30,64,175,0.25)');
    land.addColorStop(0.4, 'rgba(15,118,110,0.35)');
    land.addColorStop(1, 'rgba(6,78,59,0.55)');
    ctx.fillStyle = land;
    ctx.beginPath();
    ctx.moveTo(topCorner.x, topCorner.y - padY);
    ctx.lineTo(rightCorner.x + padX, rightCorner.y);
    ctx.lineTo(bottomCorner.x, bottomCorner.y + padY);
    ctx.lineTo(leftCorner.x - padX, leftCorner.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(94,234,212,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Blocks painter order (back to front)
    const order = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) order.push({ r, c, i: r * COLS + c });
    order.sort((a, b) => (a.r + a.c) - (b.r + b.c));
    for (const cell of order) this._drawBlock(ctx, cell.i, cell.c, cell.r, t);

    // Particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') ctx.fillRect(p.x, p.y, p.size, p.size + 2);
      else ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating announcements
    ctx.textAlign = 'center';
    for (const ft of this._texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 1.4));
      ctx.font = ft.big ? '900 20px system-ui, sans-serif' : 'bold 13px system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(2,6,23,0.85)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Hint overlay text
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(148,163,184,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText('Click a tile to place · drag to paint · right-click to mine', 10, H - 10);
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
    const mission = this._linked && this._beacons >= 1 && this._shielded
      ? { text: '✅ INC0042 Resolved', bg: '#14532d' }
      : !this._linked
        ? { text: '🚨 INC0042: Link Server → CMDB', bg: '#7f1d1d' }
        : this._beacons < 1
          ? { text: '⚡ Link online — power a Beacon', bg: '#78350f' }
          : { text: '🛡️ Shield the CMDB with a Firewall', bg: '#115e59' };
    const score = this._score();
    return html`
      <div style="max-width:540px;margin:0 auto;padding:16px;background:#111827;color:#f8fafc;border-radius:14px;border:1px solid #374151;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;gap:6px;flex-wrap:wrap;">
          <strong style="font-size:14px;">NowCraft</strong>
          <span style="padding:3px 8px;border-radius:6px;background:${mission.bg};color:#fff;">${mission.text}</span>
          <span style="color:#94a3b8;">Score <b style="color:#38bdf8;">${score}</b> · Blocks <b>${this._moves}</b> · Best <b style="color:#fde047;">${this._best}</b></span>
          <div style="display:flex;gap:5px;">
            <button @click=${() => this._toggleMute()} title="Mute sound" style="padding:3px 7px;border:1px solid #334155;border-radius:6px;background:#1e293b;color:#fff;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._reset()} style="padding:4px 8px;border-radius:6px;border:0;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Reset</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 148px;gap:10px;align-items:start;">
          <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid #1e293b;background:#0b1220;">
            <canvas width="${W}" height="${H}"
              @pointerdown=${(e) => this._onPointerDown(e)}
              @pointermove=${(e) => this._onPointerMove(e)}
              @pointerleave=${() => { this._hover = -1; }}
              @contextmenu=${(e) => { e.preventDefault(); const cell = this._cellAt(this._pointFromEvent(e)); if (cell >= 0) this._place(cell, true); }}
              style="width:100%;display:block;touch-action:none;cursor:crosshair;"></canvas>
            ${this._state === 'won' ? html`
              <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;background:rgba(2,6,23,0.78);font-family:system-ui,sans-serif;">
                <div style="font-size:21px;font-weight:900;color:#4ade80;">INCIDENT RESOLVED!</div>
                <div style="font-size:12px;color:#cbd5e1;">Topology linked · Beacon powered · CMDB shielded</div>
                <div style="font-size:12px;color:#e2e8f0;">Score <b style="color:#38bdf8;">${score}</b> in <b>${this._moves}</b> blocks</div>
                ${this._newBest ? html`<div style="font-size:12px;font-weight:700;color:#fde047;">🏆 NEW BEST!</div>` : ''}
                <div style="display:flex;gap:8px;margin-top:2px;">
                  <button @click=${(e) => { e.stopPropagation(); this._reset(); }} style="padding:7px 12px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Build Again</button>
                  <button @click=${(e) => { e.stopPropagation(); this._keepBuilding(); }} style="padding:7px 12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">Keep Building</button>
                  <button @click=${(e) => { e.stopPropagation(); this._share(); }} style="padding:7px 12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">${this._copied ? 'Copied!' : 'Share'}</button>
                </div>
              </div>
            ` : ''}
          </div>

          <div style="background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:10px;font-size:11px;line-height:1.5;">
            <div style="font-weight:700;color:#e2e8f0;margin-bottom:6px;">Missions</div>
            <div style="color:${this._linked ? '#4ade80' : '#94a3b8'};margin-bottom:5px;">${this._linked ? '☑' : '☐'} Link Server → CMDB</div>
            <div style="color:${this._beacons >= 1 ? '#4ade80' : '#94a3b8'};margin-bottom:5px;">${this._beacons >= 1 ? '☑' : '☐'} Power a Beacon (${this._beacons})</div>
            <div style="color:${this._shielded ? '#4ade80' : '#94a3b8'};margin-bottom:8px;">${this._shielded ? '☑' : '☐'} Firewall beside CMDB</div>
            <div style="border-top:1px solid #1e293b;padding-top:7px;color:#94a3b8;">
              <div>🔴 Redstone wire</div>
              <div>📡 Router relay</div>
              <div>💡 Beacon (needs power)</div>
              <div>🛡️ Firewall</div>
            </div>
            <div style="margin-top:8px;color:#64748b;">R restarts · 1–9 picks a slot</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(9,1fr);gap:4px;margin-top:10px;">
          ${HOTBAR.map((h, i) => html`
            <button @click=${() => { this._slot = i; playSfx('blip'); }} title="${h.label} (${i + 1})" style="position:relative;padding:6px 0 3px;border-radius:6px;border:2px solid ${this._slot === i ? '#facc15' : '#334155'};background:${this._slot === i ? '#1e293b' : '#111827'};cursor:pointer;text-align:center;">
              <div style="font-size:14px;">${h.icon}</div>
              <div style="font-size:8px;color:${this._slot === i ? '#fde047' : '#94a3b8'};">${i + 1}·${h.label}</div>
            </button>
          `)}
        </div>
        <div style="margin-top:8px;font-size:11px;color:#94a3b8;min-height:16px;">${this._log}</div>
        <aiux-credit author="Robert Sander" url="https://www.linkedin.com/posts/robert-sander-143bb051_servicenow-servicenowdev-aiux-ugcPost-7503914379977879552-9g2Z/"></aiux-credit>
      </div>
    `;
  }
}
