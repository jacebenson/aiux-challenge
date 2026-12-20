import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const INITIAL_DESKS = [
  { id: 'D1', x: 1, y: 1, occ: true }, { id: 'D2', x: 2, y: 1, occ: false },
  { id: 'D3', x: 4, y: 1, occ: false }, { id: 'D4', x: 5, y: 1, occ: true },
  { id: 'D5', x: 1, y: 3, occ: false }, { id: 'D6', x: 2, y: 3, occ: true },
  { id: 'D7', x: 4, y: 3, occ: false }, { id: 'D8', x: 5, y: 3, occ: false },
];
const COLS = 7;
const ROWS = 5;
const W = 400;
const H = 300;
const TW = 58;
const TH = 29;
const OX = 200;
const OY = 66;
const DESK_H = 15;

function project(x, y, lift = 0) {
  return { x: OX + (x - y) * (TW / 2), y: OY + (x + y) * (TH / 2) - lift };
}
function diamond(ctx, pts, fill, stroke, lineWidth = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}
function tileDiamond(x, y, lift = 0) {
  return [project(x - 0.5, y - 0.5, lift), project(x + 0.5, y - 0.5, lift), project(x + 0.5, y + 0.5, lift), project(x - 0.5, y + 0.5, lift)];
}

@customElement('aiux-now-space')
@name('NowSpace')
@description('Isometric virtual office with glass pods, desk occupancy, clickable reservations, D-pad/WASD navigation, and Web Audio SFX.')
export default class NowSpaceWidget extends AIUXWidgetElement {
  static properties = {
    _desks: { type: Array, state: true },
    _px: { type: Number, state: true },
    _py: { type: Number, state: true },
    _msg: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`
    :host { display: block; }
    button { font-family: inherit; }
    @keyframes bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._desks = INITIAL_DESKS.map((d) => ({ ...d, mine: false }));
    this._px = 3;
    this._py = 4;
    this._msg = 'Walk to a green desk (or click it) to reserve a spot.';
    this._time = 0;
    this._raf = null;
    this._onKey = (e) => {
      const target = e.composedPath && e.composedPath()[0];
      const tag = target && target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if ((tag === 'BUTTON' || tag === 'A') && (k === ' ' || k === 'enter')) return;
      let handled = true;
      if (k === 'arrowup' || k === 'w') this._move(0, -1);
      else if (k === 'arrowdown' || k === 's') this._move(0, 1);
      else if (k === 'arrowleft' || k === 'a') this._move(-1, 0);
      else if (k === 'arrowright' || k === 'd') this._move(1, 0);
      else if (k === ' ' || k === 'enter') this._act();
      else handled = false;
      if (handled && !(e.shiftKey || e.ctrlKey || e.metaKey || e.altKey)) e.preventDefault();
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    this._startLoop();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  firstUpdated() { this._startLoop(); }

  _startLoop() {
    if (this._raf) return;
    const step = (ts) => {
      if (!this.isConnected) return;
      this._time = ts / 1000;
      this._draw();
      this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }

  _deskAt(x, y) { return this._desks.find((d) => d.x === x && d.y === y); }

  _move(dx, dy) {
    const nx = Math.max(0, Math.min(COLS - 1, this._px + dx));
    const ny = Math.max(0, Math.min(ROWS - 1, this._py + dy));
    if (nx === this._px && ny === this._py) {
      playSfx('hit');
      return;
    }
    this._px = nx;
    this._py = ny;
    playSfx('blip');
    const d = this._deskAt(nx, ny);
    if (!d) this._msg = `Moved to aisle (${nx}, ${ny}).`;
    else if (d.occ && d.mine) this._msg = `You are at your desk ${d.id}. Press Space/Enter to release it.`;
    else if (d.occ) this._msg = `Desk ${d.id} is occupied by a teammate. Try a green desk.`;
    else this._msg = `Desk ${d.id} is free. Press Space/Enter to reserve it.`;
  }

  _act() {
    const d = this._deskAt(this._px, this._py);
    if (!d) {
      this._msg = 'No desk here — walk onto a desk tile first.';
      return;
    }
    this._toggleDesk(d);
  }

  _toggleDesk(desk) {
    if (!desk.occ) {
      this._desks = this._desks.map((d) => d.id === desk.id ? { ...d, occ: true, mine: true } : { ...d, mine: false });
      this._msg = `Reserved desk ${desk.id} — WSD booking confirmed.`;
      playSfx('win');
    } else if (desk.mine) {
      this._desks = this._desks.map((d) => d.id === desk.id ? { ...d, occ: false, mine: false } : d);
      this._msg = `Released desk ${desk.id}. It is available again.`;
      playSfx('blip');
    } else {
      this._msg = `Desk ${desk.id} is occupied by a teammate — booking denied.`;
      playSfx('hit');
    }
  }

  _click(e) {
    const c = this.querySelector('canvas');
    const r = c.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    // Hit-test raised desk tops first, then floor tiles.
    for (const lift of [DESK_H, 4]) {
      for (const d of this._desks) {
        const p = project(d.x, d.y, lift);
        const inside = Math.abs(px - p.x) / (TW * 0.42) + Math.abs(py - p.y) / (TH * 0.46) <= 1;
        if (inside) {
          this._px = d.x;
          this._py = d.y;
          this._toggleDesk(d);
          return;
        }
      }
    }
    const dx = px - OX;
    const dy = py - OY;
    const fx = ((dx / (TW / 2)) + (dy / (TH / 2))) / 2;
    const fy = ((dy / (TH / 2)) - (dx / (TW / 2))) / 2;
    const x = Math.round(fx);
    const y = Math.round(fy);
    if (x >= 0 && x < COLS && y >= 0 && y < ROWS) {
      this._px = x;
      this._py = y;
      this._msg = `Moved to aisle (${x}, ${y}).`;
      playSfx('blip');
    }
  }

  _reset() {
    this._desks = INITIAL_DESKS.map((d) => ({ ...d, mine: false }));
    this._px = 3;
    this._py = 4;
    this._msg = 'Office reset — walk to a green desk or click one to reserve.';
    playSfx('blip');
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _draw() {
    const c = this.querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const t = this._time;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#081120');
    bg.addColorStop(1, '#050b16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Ambient glow spots
    ctx.fillStyle = 'rgba(56,189,248,0.05)';
    ctx.beginPath(); ctx.arc(70, 60, 70, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(340, 190, 80, 0, Math.PI * 2); ctx.fill();

    // Floor tiles
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const pts = tileDiamond(x, y);
        const shade = (x + y) % 2 === 0 ? '#101f36' : '#0d1a2e';
        diamond(ctx, pts, shade, 'rgba(56,189,248,0.14)', 1);
      }
    }

    // Glass pods around desk rows
    this._drawPod(ctx, 0.55, 0.55, 5.45, 1.45, 'ENGINEERING POD', '#38bdf8');
    this._drawPod(ctx, 0.55, 2.55, 5.45, 3.45, 'OPERATIONS · WSD', '#22d3ee');

    // Sort desks and player by depth
    const items = this._desks.map((d) => ({ kind: 'desk', depth: d.x + d.y, d }));
    const onDesk = Boolean(this._deskAt(this._px, this._py));
    items.push({ kind: 'player', depth: this._px + this._py + 0.2, onDesk });
    items.sort((a, b) => a.depth - b.depth);

    for (const it of items) {
      if (it.kind === 'desk') this._drawDesk(ctx, it.d, t);
      else this._drawPlayer(ctx, it.onDesk, t);
    }

    // Canvas compass / legend strip
    ctx.fillStyle = 'rgba(148,163,184,0.75)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CLICK A DESK TO BOOK · ARROWS/WASD TO WALK', 14, H - 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#4ade80';
    ctx.fillText('● FREE', W - 96, H - 12);
    ctx.fillStyle = '#f87171';
    ctx.fillText('● TAKEN', W - 40, H - 12);
  }

  _drawPod(ctx, x0, y0, x1, y1, label, color) {
    const lift = 13;
    const p = (x, y, l = 0) => project(x, y, l);
    // back glass walls
    const wallA = [p(x0, y0), p(x1, y0), p(x1, y0, lift), p(x0, y0, lift)];
    const wallB = [p(x0, y0), p(x0, y1), p(x0, y1, lift), p(x0, y0, lift)];
    diamond(ctx, wallA, 'rgba(125,211,252,0.07)', 'rgba(125,211,252,0.32)', 1);
    diamond(ctx, wallB, 'rgba(125,211,252,0.05)', 'rgba(125,211,252,0.28)', 1);
    // floor tint
    const floor = [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)];
    diamond(ctx, floor, 'rgba(56,189,248,0.035)', 'rgba(125,211,252,0.28)', 1);
    const top = p(x0, y0, lift);
    ctx.fillStyle = color;
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.85;
    ctx.fillText(label, top.x + 46, top.y - 4);
    ctx.globalAlpha = 1;
  }

  _drawDesk(ctx, d, t) {
    const h = DESK_H;
    const cx = project(d.x, d.y, 0);
    const lift = project(d.x, d.y, h);
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx.x, cx.y + 4, TW * 0.38, TH * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    const base = tileDiamond(d.x, d.y, 0);
    const topPts = tileDiamond(d.x, d.y, h);
    // shrink top slightly for desk footprint
    const shrink = 0.72;
    const top = topPts.map((pt) => ({ x: lift.x + (pt.x - lift.x) * shrink, y: lift.y + (pt.y - lift.y) * shrink }));
    const baseS = base.map((pt) => ({ x: cx.x + (pt.x - cx.x) * shrink, y: cx.y + (pt.y - cx.y) * shrink }));
    let face = '#1e293b';
    let topFill = '#14532d';
    let edge = '#4ade80';
    let labelColor = '#dcfce7';
    if (d.mine) { topFill = '#0e7490'; edge = '#67e8f9'; labelColor = '#ecfeff'; face = '#155e75'; }
    else if (d.occ) { topFill = '#7f1d1d'; edge = '#f87171'; labelColor = '#fee2e2'; face = '#7f1d1d'; }
    if (!d.occ) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + d.x + d.y);
      edge = `rgba(74,222,128,${0.55 + pulse * 0.45})`;
    }
    // front-left and front-right faces (base[2] is bottom, base[3] left, base[1] right)
    diamond(ctx, [baseS[3], baseS[2], top[2], top[3]], face, 'rgba(2,6,23,0.8)', 1);
    diamond(ctx, [baseS[2], baseS[1], top[1], top[2]], face, 'rgba(2,6,23,0.8)', 1);
    diamond(ctx, top, topFill, edge, 1.6);

    // desk detail: monitor + keyboard
    const mon = project(d.x - 0.06, d.y - 0.08, h + 1);
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(mon.x - 6, mon.y - 7, 12, 8);
    ctx.fillStyle = d.occ && !d.mine ? '#fca5a5' : d.mine ? '#a5f3fc' : '#86efac';
    ctx.fillRect(mon.x - 4, mon.y - 5, 8, 4);
    ctx.fillStyle = 'rgba(226,232,240,0.35)';
    ctx.fillRect(mon.x - 5, mon.y + 1, 10, 2);

    // label
    ctx.fillStyle = labelColor;
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.mine ? `${d.id} ★` : d.id, top[0].x + 0, top[0].y + TH * 0.55);
    ctx.restore();
  }

  _drawPlayer(ctx, onDesk, t) {
    const lift = (onDesk ? DESK_H : 0) + 4;
    const p = project(this._px, this._py, lift);
    const bob = Math.sin(t * 4) * 1.5;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 6, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // glow ring
    ctx.strokeStyle = 'rgba(56,189,248,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 5, 13, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    // body
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - 4 + bob);
    ctx.quadraticCurveTo(p.x, p.y - 16 + bob, p.x + 7, p.y - 4 + bob);
    ctx.closePath();
    ctx.fill();
    // head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 17 + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(p.x - 2, p.y - 18 + bob, 1.1, 0, Math.PI * 2);
    ctx.arc(p.x + 2, p.y - 18 + bob, 1.1, 0, Math.PI * 2);
    ctx.fill();
    // YOU tag
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', p.x, p.y - 27 + bob);
    ctx.restore();
  }

  render() {
    const free = this._desks.filter((d) => !d.occ).length;
    const mine = this._desks.find((d) => d.mine);
    const padStyle = 'height:34px;border:1px solid #334155;border-radius:7px;background:#1e293b;color:#e2e8f0;font-size:14px;cursor:pointer;';
    return html`
      <div style="max-width:470px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#0f172a,#080f1f);color:#e2e8f0;border-radius:16px;border:1px solid #334155;box-shadow:0 18px 40px rgba(2,6,23,.45);font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:7px;">
              <span style="font-size:15px;font-weight:800;">NowSpace</span>
              <span style="font-size:9px;font-weight:700;letter-spacing:.5px;padding:2px 6px;border-radius:99px;background:#0c4a6e;color:#7dd3fc;">SIMULATED WSD</span>
            </div>
            <div style="font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.8px;">Virtual office desk booking</div>
          </div>
          <div style="display:flex;gap:4px;align-items:center;">
            <button aria-label="${this._muted ? 'Unmute' : 'Mute'} sound" title="${this._muted ? 'Unmute' : 'Mute'}" @click=${() => this._toggleMute()} style="padding:4px 7px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:12px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._reset()} style="padding:4px 9px;border-radius:6px;border:0;background:#0ea5e9;color:#082f49;font-weight:800;font-size:11px;cursor:pointer;">Reset</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
          <div style="background:#0b1729;border:1px solid #1e293b;border-radius:9px;padding:7px 9px;">
            <div style="font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:.6px;">Free desks</div>
            <div style="font-size:16px;font-weight:800;color:#4ade80;">${free}<span style="font-size:11px;color:#86efac;"> / ${this._desks.length}</span></div>
          </div>
          <div style="background:#0b1729;border:1px solid #1e293b;border-radius:9px;padding:7px 9px;">
            <div style="font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:.6px;">Your booking</div>
            <div style="font-size:16px;font-weight:800;color:${mine ? '#67e8f9' : '#94a3b8'};">${mine ? mine.id : 'None'}</div>
          </div>
        </div>

        <canvas width="${W}" height="${H}" @click=${(e) => this._click(e)} style="width:100%;display:block;border-radius:10px;border:1px solid #1e293b;cursor:pointer;touch-action:manipulation;background:#050b16;"></canvas>

        <div aria-live="polite" style="min-height:18px;font-size:12px;color:${this._msg.includes('denied') ? '#f87171' : this._msg.includes('Reserved') ? '#67e8f9' : '#cbd5e1'};margin-top:8px;">${this._msg}</div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px;">
          <div style="font-size:10px;color:#94a3b8;line-height:1.5;">
            <span style="color:#4ade80;">●</span> free · <span style="color:#f87171;">●</span> taken · <span style="color:#67e8f9;">●</span> yours<br/>
            Click a desk, or walk with arrows/WASD and press Space.
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,36px);gap:3px;">
            <span></span>
            <button aria-label="Move up" @click=${() => this._move(0, -1)} style="${padStyle}">▲</button>
            <span></span>
            <button aria-label="Move left" @click=${() => this._move(-1, 0)} style="${padStyle}">◀</button>
            <button aria-label="Book or release desk" title="Book or release desk" @click=${() => this._act()} style="${padStyle}background:#0e7490;border-color:#22d3ee;">⏎</button>
            <button aria-label="Move right" @click=${() => this._move(1, 0)} style="${padStyle}">▶</button>
            <span></span>
            <button aria-label="Move down" @click=${() => this._move(0, 1)} style="${padStyle}">▼</button>
            <span></span>
          </div>
        </div>
        <aiux-credit author="TUSHAR JAIN" url="https://www.linkedin.com/posts/jaintushar007_servicenow-aiexperiencelab-employeecenter-ugcPost-7505588790401601536-uPaB/"></aiux-credit>
      </div>
    `;
  }
}
