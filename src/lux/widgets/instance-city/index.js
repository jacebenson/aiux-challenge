import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const STYLE = `
aiux-instance-city { display: block; }
aiux-instance-city .wrap { max-width: 480px; margin: 0 auto; padding: 16px; background: #0f172a; color: #e2e8f0; border-radius: 16px; border: 1px solid #334155; font-family: system-ui, sans-serif; box-sizing: border-box; }
aiux-instance-city .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; }
aiux-instance-city .top strong { font-size: 14px; }
aiux-instance-city .hud { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
aiux-instance-city .pill { background: #1e293b; border: 1px solid #334155; border-radius: 999px; padding: 2px 8px; white-space: nowrap; }
aiux-instance-city .mute { border: 1px solid #334155; background: #1e293b; color: #e2e8f0; border-radius: 6px; padding: 2px 7px; cursor: pointer; }
aiux-instance-city .meters { display: flex; gap: 8px; margin-bottom: 8px; font-size: 10px; }
aiux-instance-city .meter { flex: 1; }
aiux-instance-city .meter-label { display: flex; justify-content: space-between; margin-bottom: 2px; color: #94a3b8; font-weight: 600; }
aiux-instance-city .bar { height: 9px; background: #1e293b; border-radius: 999px; overflow: hidden; border: 1px solid #334155; }
aiux-instance-city .bar > div { height: 100%; border-radius: 999px; transition: width 0.2s ease; }
aiux-instance-city .happy > div { background: linear-gradient(90deg, #22c55e, #86efac); }
aiux-instance-city .debt > div { background: linear-gradient(90deg, #f59e0b, #ef4444); }
aiux-instance-city .stage { border-radius: 12px; overflow: hidden; border: 1px solid #334155; background: #0b1220; }
aiux-instance-city canvas { width: 100%; height: auto; display: block; }
aiux-instance-city .request { margin: 10px 0 8px; padding: 9px 10px; background: #1e293b; border: 1px solid #334155; border-radius: 8px; font-size: 12px; color: #bfdbfe; line-height: 1.35; }
aiux-instance-city .request b { color: #f8fafc; }
aiux-instance-city .builds { display: flex; gap: 6px; }
aiux-instance-city .build { flex: 1; padding: 8px 5px; border: 0; border-radius: 8px; font-weight: 800; cursor: pointer; font-size: 12px; line-height: 1.25; transition: transform 0.12s ease, filter 0.12s ease; }
aiux-instance-city .build:hover { transform: translateY(-1px); filter: brightness(1.08); }
aiux-instance-city .build small { display: block; font-weight: 600; font-size: 9px; opacity: 0.8; margin-top: 2px; }
aiux-instance-city .btn-row { display: flex; gap: 6px; margin-top: 8px; }
aiux-instance-city .secondary { flex: 1; padding: 7px; border: 1px solid #475569; border-radius: 8px; background: #1e293b; color: #f8fafc; cursor: pointer; font-size: 11px; }
aiux-instance-city .secondary.active { border-color: #ef4444; background: #450a0a; color: #fecaca; }
aiux-instance-city .end { margin-top: 10px; padding: 12px; border-radius: 10px; border: 1px solid #334155; background: #1e293b; animation: aiux-city-fade 0.3s ease; }
    @keyframes aiux-city-fade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
aiux-instance-city .end h3 { margin: 0 0 4px; font-size: 16px; }
aiux-instance-city .end p { margin: 0 0 8px; font-size: 12px; color: #cbd5e1; line-height: 1.4; }
aiux-instance-city .stats { display: flex; gap: 12px; font-size: 11px; color: #94a3b8; margin-bottom: 10px; }
aiux-instance-city .stats b { display: block; font-size: 16px; color: #f8fafc; }
aiux-instance-city .play { padding: 8px 16px; border: 0; border-radius: 8px; background: #38bdf8; color: #0f172a; font-weight: 800; cursor: pointer; font-size: 12px; }
aiux-instance-city .hint { margin-top: 8px; font-size: 11px; color: #94a3b8; line-height: 1.45; }
  `;

const REQUESTS = [
  'Add VIP approval to Catalog Item',
  'Custom UI Macro on Incident Form',
  'Sync HR Onboarding to AD',
  'Override OOTB SLA Script Include',
  'New Portal Widget for Facilities',
  'Auto-route P1s via Flow Designer',
];

const MODES = {
  standard: { label: 'STD', color: '#38bdf8', happy: 4, debt: 0, height: 24 },
  config: { label: 'CFG', color: '#22c55e', happy: 8, debt: 8, height: 44 },
  custom: { label: 'CST', color: '#f97316', happy: 14, debt: 24, height: 64 },
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

@customElement('aiux-instance-city')
@name('Instance City')
@description('Isometric city island: choose Standard/Config/Custom for requests; hidden tech debt triggers upgrade X-ray.')
export default class InstanceCityWidget extends AIUXWidgetElement {
  static properties = {
    _tiles: { type: Array, state: true },
    _reqIdx: { type: Number, state: true },
    _happy: { type: Number, state: true },
    _debt: { type: Number, state: true },
    _xray: { type: Boolean, state: true },
    _status: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._muted = isMuted();
    this._t = 0;
    this._reset();
  }

  _reset(play = false) {
    this._tiles = [];
    this._reqIdx = 0;
    this._happy = 70;
    this._debt = 0;
    this._xray = false;
    this._status = 'building';
    if (play) playSfx('blip');
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof document !== 'undefined') {
      this._styleEl = document.createElement('style');
      this._styleEl.textContent = STYLE;
      document.head.appendChild(this._styleEl);
    }
    this._timer = setInterval(() => { this._t += 1; this._paint(); }, 100);
    this._kd = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '1') this._build('standard');
      else if (e.key === '2') this._build('config');
      else if (e.key === '3') this._build('custom');
      else if (e.key.toLowerCase() === 'x') this._toggleXray();
    };
    window.addEventListener('keydown', this._kd);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._styleEl?.remove();
    clearInterval(this._timer);
    window.removeEventListener('keydown', this._kd);
  }

  updated() {
    this._paint();
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _toggleXray() {
    if (this._status !== 'building') return;
    this._xray = !this._xray;
    playSfx('blip');
  }

  _build(mode) {
    if (this._status !== 'building' || this._tiles.length >= 9) return;
    const cfg = MODES[mode];
    if (!cfg) return;
    this._tiles = [...this._tiles, {
      mode,
      label: cfg.label,
      color: cfg.color,
      height: cfg.height,
      happy: cfg.happy,
      debt: cfg.debt,
      req: REQUESTS[this._reqIdx % REQUESTS.length],
    }];
    this._happy = Math.min(100, this._happy + cfg.happy);
    this._debt += cfg.debt;
    this._reqIdx += 1;
    if (this._tiles.length === 9) {
      this._status = 'done';
      this._xray = true;
      playSfx(this._debt > 60 ? 'gameover' : 'win');
    } else {
      playSfx(mode === 'custom' ? 'hit' : mode === 'config' ? 'score' : 'blip');
    }
  }

  _paint() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = 640, H = 300;

    // Night sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#020617');
    sky.addColorStop(0.65, '#0f172a');
    sky.addColorStop(1, '#082f49');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    // Stars
    for (let i = 0; i < 40; i++) {
      const x = (i * 127 + 31) % W;
      const y = (i * 71 + 17) % 150;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(this._t * 0.05 + i));
      ctx.fillStyle = `rgba(191, 219, 254, ${tw * 0.7})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Moon
    ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.beginPath(); ctx.arc(548, 52, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(540, 46, 20, 0, Math.PI * 2); ctx.fill();

    // Water ripples
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = 220 + i * 16;
      const off = ((this._t * 1.2 + i * 37) % 70) - 35;
      ctx.beginPath();
      ctx.moveTo(60 + off, y);
      ctx.quadraticCurveTo(120 + off, y - 4, 180 + off, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(430 - off, y);
      ctx.quadraticCurveTo(490 - off, y - 4, 550 - off, y);
      ctx.stroke();
    }

    // Island platform shadow + top
    const cx = 320, cy = 100;
    ctx.fillStyle = '#0c4a6e';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 52); ctx.lineTo(cx + 244, cy + 70); ctx.lineTo(cx, cy + 208); ctx.lineTo(cx - 244, cy + 70); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#115e59';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 66); ctx.lineTo(cx + 238, cy + 62); ctx.lineTo(cx, cy + 190); ctx.lineTo(cx - 238, cy + 62); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)'; ctx.lineWidth = 2; ctx.stroke();

    // Tiles sorted back to front
    const order = [0, 1, 3, 2, 4, 6, 5, 7, 8];
    for (const i of order) {
      const r = Math.floor(i / 3), c = i % 3;
      const tx = cx + (c - r) * 66;
      const ty = cy + (r + c) * 33;
      const hw = 64, hh = 32;
      const tile = this._tiles[i];

      // Tile diamond
      ctx.fillStyle = tile ? shade(tile.color, -50) : '#1e293b';
      ctx.beginPath();
      ctx.moveTo(tx, ty - hh); ctx.lineTo(tx + hw, ty); ctx.lineTo(tx, ty + hh); ctx.lineTo(tx - hw, ty); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = tile ? shade(tile.color, -10) : '#334155';
      ctx.lineWidth = 2; ctx.stroke();

      if (!tile) {
        // Empty lot marker
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(tx, ty - 10); ctx.lineTo(tx + 14, ty); ctx.lineTo(tx, ty + 10); ctx.lineTo(tx - 14, ty); ctx.closePath(); ctx.stroke();
        continue;
      }

      const cracked = this._xray && tile.debt > 10;
      const h = tile.height;
      const bw = 34, bh = 17;
      const topY = ty - h;
      const body = cracked ? '#7f1d1d' : tile.color;
      const left = shade(cracked ? '#7f1d1d' : tile.color, -32);
      const right = shade(cracked ? '#7f1d1d' : tile.color, -8);
      const roof = shade(cracked ? '#7f1d1d' : tile.color, 28);

      // Left face
      ctx.fillStyle = left;
      ctx.beginPath();
      ctx.moveTo(tx - bw, topY); ctx.lineTo(tx, topY + bh); ctx.lineTo(tx, topY + bh + h); ctx.lineTo(tx - bw, topY + h); ctx.closePath(); ctx.fill();
      // Right face
      ctx.fillStyle = right;
      ctx.beginPath();
      ctx.moveTo(tx, topY + bh); ctx.lineTo(tx + bw, topY); ctx.lineTo(tx + bw, topY + h); ctx.lineTo(tx, topY + bh + h); ctx.closePath(); ctx.fill();
      // Roof diamond
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(tx, topY - bh); ctx.lineTo(tx + bw, topY); ctx.lineTo(tx, topY + bh); ctx.lineTo(tx - bw, topY); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.stroke();

      // Windows
      const winColor = cracked ? '#fca5a5' : '#fef9c3';
      ctx.fillStyle = winColor;
      for (let w = 0; w < 3; w++) {
        const wy = topY + 10 + w * 13;
        if (wy + 4 < ty) {
          ctx.fillRect(tx - 22, wy, 6, 6);
          ctx.fillRect(tx - 10, wy, 6, 6);
          ctx.fillRect(tx + 8, wy, 5, 6);
        }
      }
      // Label on roof
      if (cracked) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.beginPath(); ctx.moveTo(tx, topY - bh); ctx.lineTo(tx + bw, topY); ctx.lineTo(tx, topY + bh); ctx.lineTo(tx - bw, topY); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(tx - 10, topY - 5); ctx.lineTo(tx + 4, topY + 4); ctx.lineTo(tx - 2, topY + 12); ctx.stroke();
        ctx.fillStyle = '#fecaca'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('💥', tx, topY + 4);
      } else {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(tile.label, tx, topY + 4);
      }
    }

    // X-ray scanline overlay
    if (this._xray) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.12)';
      ctx.lineWidth = 1;
      const off = (this._t * 3) % 12;
      for (let y = -12 + off; y < H; y += 12) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
    }
  }

  render() {
    const req = REQUESTS[this._reqIdx % REQUESTS.length];
    const done = this._status === 'done';
    const grade = this._debt > 60 ? 'Fragile Island' : this._debt > 30 ? 'Watch That Debt' : 'Clean Upgrade';
    const gradeColor = this._debt > 60 ? '#fca5a5' : this._debt > 30 ? '#fde68a' : '#86efac';
    const debtWidth = Math.min(100, this._debt / 1.2);
    return html`
      <div class="wrap">
        <div class="top">
          <strong>🏙️ Instance City</strong>
          <div class="hud">
            <span class="pill">😊 ${this._happy}%</span>
            <span class="pill" style="color:${this._xray && this._debt > 60 ? '#fca5a5' : 'inherit'}">${this._xray ? `⚠️ Debt ${this._debt}` : '🔍 Debt hidden'}</span>
            <span class="pill">${this._tiles.length}/9</span>
            <button class="mute" title="Mute sound" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
          </div>
        </div>
        <div class="meters">
          <div class="meter">
            <div class="meter-label"><span>Citizen happiness</span><span>${this._happy}%</span></div>
            <div class="bar happy"><div style="width:${this._happy}%"></div></div>
          </div>
          <div class="meter">
            <div class="meter-label"><span>Tech debt ${this._xray ? '' : '(hidden)'}</span><span>${this._xray ? this._debt : '???'}</span></div>
            <div class="bar debt"><div style="width:${this._xray ? debtWidth : 0}%"></div></div>
          </div>
        </div>
        <div class="stage"><canvas width="640" height="300"></canvas></div>
        ${done ? html`
          <div class="end">
            <h3 style="color:${gradeColor}">${this._debt > 60 ? '💥' : this._debt > 30 ? '⚠️' : '🏆'} Upgrade X-Ray complete: ${grade}</h3>
            <p>${this._debt > 60 ? 'Heavy customization slowed your upgrade — too much hidden tech debt.' : this._debt > 30 ? 'Upgrade succeeded, but hidden customization debt will need attention.' : 'Clean upgrade! Standard and config choices kept the platform healthy.'}</p>
            <div class="stats">
              <div><b>${this._happy}%</b>Happiness</div>
              <div><b>${this._debt}</b>Tech debt</div>
              <div><b>${this._tiles.length}</b>Buildings</div>
            </div>
            <button class="play" @click=${() => this._reset(true)}>Play Again</button>
          </div>
        ` : html`
          <div class="request">Request #${this._tiles.length + 1}: <b>${req}</b></div>
          <div class="builds">
            <button class="build" style="background:#38bdf8;color:#0f172a;" @click=${() => this._build('standard')}>1 · Standard<small>+4 happy · 0 debt</small></button>
            <button class="build" style="background:#22c55e;color:#052e16;" @click=${() => this._build('config')}>2 · Config<small>+8 happy · +8 debt</small></button>
            <button class="build" style="background:#f97316;color:#fff;" @click=${() => this._build('custom')}>3 · Custom<small>+14 happy · +24 debt</small></button>
          </div>
          <div class="btn-row">
            <button class="secondary ${this._xray ? 'active' : ''}" @click=${() => this._toggleXray()}>${this._xray ? 'Hide' : 'Run'} Upgrade X-Ray (X)</button>
          </div>
        `}
        ${!done ? html`
          <div class="btn-row">
            <button class="secondary" @click=${() => this._reset(true)}>Reset City</button>
          </div>
          <div class="hint"><b>How to play:</b> Fulfill 9 requests. Click a build option or press 1 / 2 / 3 — Standard is safe, Config adds debt, Custom adds a lot of debt. Press X to peek at Upgrade X-Ray before the city is finished; debt is fully revealed after building #9.</div>
        ` : html`
          <div class="hint"><b>Tip:</b> Any option with hidden debt glows red in Upgrade X-Ray. Try a balanced mix of Standard and Config to keep the upgrade clean.</div>
        `}
        <aiux-credit author="Maori Benhassine" url="https://www.linkedin.com/posts/maori-benhassine_pour-laiux-game-challenge-on-a-fait-dune-ugcPost-7521936982181154816-LPiv/"></aiux-credit>
      </div>
    `;
  }
}
