import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const CONSOLES = {
  NES: { bg: '#111827', bg2: '#0b1020', fg: '#ef4444', accent: '#f8fafc', rom: 'Star Blaster 8-Bit', speed: 2.6 },
  SNES: { bg: '#1e1b4b', bg2: '#0f0d2b', fg: '#a855f7', accent: '#38bdf8', rom: 'Mode-7 Starfighter', speed: 3.4 },
  NDS: { bg: '#0f172a', bg2: '#07101d', fg: '#22c55e', accent: '#facc15', rom: 'Dual-Screen Dash', speed: 3.8 },
  SEGA: { bg: '#0c1929', bg2: '#060e17', fg: '#3b82f6', accent: '#fbbf24', rom: '16-Bit Ring Rush', speed: 4.4 },
};

@customElement('aiux-now-stalgia')
@name('NowStalgia')
@description('Multi-console retro tribute for NES, SNES, NDS, and SEGA with original built-in mini-games. No ROMs included — bring your own legally owned ROMs.')
export default class NowStalgiaWidget extends AIUXWidgetElement {
  static properties = {
    _console: { type: String, state: true },
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _over: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._console = 'NES';
    this._muted = isMuted();
    this._best = this._loadBest('NES');
    this._keys = {};
    this._reset();
  }

  _loadBest(c) {
    try { return Number(localStorage.getItem(`jsn_nowstalgia_hi_${c}`) || 0); } catch { return 0; }
  }

  _saveBest(c) {
    try { localStorage.setItem(`jsn_nowstalgia_hi_${c}`, String(this._best)); } catch {}
  }

  _reset() {
    this._score = 0;
    this._lives = 3;
    this._running = false;
    this._over = false;
    this._combo = 0;
    this._px = 160;
    this._popups = [];
    this._shake = 0;
    this._frame = 0;
    this._items = Array.from({ length: 6 }, (_, i) => ({ x: 30 + i * 50, y: -i * 35, good: i % 3 !== 0 }));
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
        if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'].includes(e.code)) {
          e.preventDefault();
          this._keys[e.code] = e.type === 'keydown';
        } else if (e.code === 'Space' && e.type === 'keydown' && !e.repeat) {
          e.preventDefault();
          if (this._over || !this._running) this._start();
        }
      };
      window.addEventListener('keydown', this._onKey);
      window.addEventListener('keyup', this._onKey);
    }
    this._timer = setInterval(() => this._tick(), 33);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKey);
      window.removeEventListener('keyup', this._onKey);
    }
    clearInterval(this._timer);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _selectConsole(c) {
    this._console = c;
    this._best = this._loadBest(c);
    this._reset();
    this._running = true;
    playSfx('blip');
  }

  _start() {
    this._reset();
    this._running = true;
    playSfx('blip');
    if (this._score > this._best) { this._best = this._score; this._saveBest(this._console); }
  }

  _move(dx) {
    this._px = Math.max(18, Math.min(302, this._px + dx));
  }

  _hold(code, down) {
    this._keys[code] = down;
  }

  _dragTo(clientX, canvas) {
    const r = canvas.getBoundingClientRect();
    this._px = Math.max(18, Math.min(302, ((clientX - r.left) / r.width) * 320));
  }

  _popup(x, text, color) {
    this._popups.push({ x, y: 150, text, color, life: 1 });
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const cfg = CONSOLES[this._console];
    this._frame++;
    if (this._running) {
      if (this._keys.ArrowLeft || this._keys.KeyA) this._move(-4.6);
      if (this._keys.ArrowRight || this._keys.KeyD) this._move(4.6);
      if (this._shake > 0) this._shake *= 0.84;
      for (const it of this._items) {
        it.y += cfg.speed;
        if (Math.abs(it.x - this._px) < 20 && Math.abs(it.y - 168) < 16) {
          if (it.good) {
            this._score += 25;
            this._combo++;
            if (this._score > this._best) {
              this._best = this._score;
              this._saveBest(this._console);
            }
            this._popup(it.x, `+25${this._combo > 1 ? ` x${this._combo}` : ''}`, cfg.accent);
            playSfx('score');
          } else {
            this._lives = Math.max(0, this._lives - 1);
            this._combo = 0;
            this._shake = 9;
            this._popup(it.x, 'CRASH!', '#ef4444');
            playSfx('hit');
            if (this._lives === 0) {
              this._running = false;
              this._over = true;
              playSfx('gameover');
            }
          }
          it.y = -12;
          it.x = 20 + Math.random() * 280;
          it.good = Math.random() > 0.35;
        } else if (it.y > 195) {
          it.y = -10;
          it.x = 20 + Math.random() * 280;
          it.good = Math.random() > 0.35;
        }
      }
      for (const p of this._popups) { p.y -= 0.8; p.life -= 0.03; }
      this._popups = this._popups.filter((p) => p.life > 0);
    }

    ctx.save();
    if (this._shake > 0.4) ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);

    const bg = ctx.createLinearGradient(0, 0, 0, 190);
    bg.addColorStop(0, cfg.bg);
    bg.addColorStop(1, cfg.bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(-8, -8, 336, 206);

    // Console-specific backdrop pattern
    if (this._console === 'NES') {
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      for (let y = 0; y < 190; y += 4) ctx.fillRect(0, y, 320, 1);
    } else if (this._console === 'SNES') {
      ctx.strokeStyle = 'rgba(56,189,248,0.12)';
      ctx.lineWidth = 1;
      for (let x = -40; x < 360; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 190); ctx.lineTo(x + 90, 0); ctx.stroke();
      }
    } else if (this._console === 'NDS') {
      ctx.fillStyle = 'rgba(34,197,94,0.07)';
      for (let x = 0; x < 320; x += 20) ctx.fillRect(x, 0, 1, 190);
      for (let y = 0; y < 190; y += 20) ctx.fillRect(0, y, 320, 1);
    } else {
      for (let i = 0; i < 24; i++) {
        const sx = (i * 53 + this._frame * 0.3) % 320;
        const sy = (i * 37) % 150;
        ctx.fillStyle = 'rgba(251,191,36,0.18)';
        ctx.fillRect(sx, sy, 2, 2);
      }
    }

    // Floor line
    ctx.fillStyle = cfg.fg;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, 178, 320, 2);
    ctx.globalAlpha = 1;

    for (const it of this._items) {
      if (it.good) {
        ctx.save();
        ctx.shadowColor = cfg.accent;
        ctx.shadowBlur = 8;
        ctx.fillStyle = cfg.accent;
        ctx.fillRect(it.x - 6, it.y - 6, 12, 12);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(it.x - 3, it.y - 3, 6, 6);
        ctx.fillStyle = cfg.accent;
        ctx.fillRect(it.x - 1, it.y - 1, 2, 2);
        ctx.restore();
      } else {
        ctx.save();
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 7;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(it.x - 7, it.y - 7, 14, 14);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(it.x - 4, it.y - 2, 3, 3);
        ctx.fillRect(it.x + 1, it.y - 2, 3, 3);
        ctx.fillRect(it.x - 4, it.y + 3, 8, 2);
        ctx.restore();
      }
    }

    // Player catcher: pixel craft
    ctx.save();
    ctx.shadowColor = cfg.fg;
    ctx.shadowBlur = 12;
    ctx.fillStyle = cfg.fg;
    ctx.fillRect(this._px - 15, 166, 30, 5);
    ctx.fillRect(this._px - 10, 162, 20, 4);
    ctx.fillRect(this._px - 4, 157, 8, 5);
    ctx.fillStyle = cfg.accent;
    ctx.fillRect(this._px - 2, 159, 4, 3);
    ctx.restore();

    for (const p of this._popups) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // CRT scanlines + vignette
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < 190; y += 3) ctx.fillRect(0, y, 320, 1);
    const vig = ctx.createRadialGradient(160, 95, 70, 160, 95, 200);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 320, 190);

    if (!this._running) {
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(0, 0, 320, 190);
      ctx.textAlign = 'center';
      if (this._over) {
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 20px monospace';
        ctx.fillText('GAME OVER', 160, 78);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`${this._console}: ${cfg.rom}`, 160, 102);
        ctx.fillText(`SCORE ${this._score} · BEST ${this._best}`, 160, 122);
      } else {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(`${this._console}: ${cfg.rom}`, 160, 86);
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = cfg.accent;
        ctx.fillText('CLICK PLAY OR PICK CONSOLE', 160, 110);
      }
    }
    ctx.restore();
  }

  render() {
    const cfg = CONSOLES[this._console];
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:#0f172a;color:#e2e8f0;border-radius:14px;border:1px solid #334155;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;">
          <strong>🕹️ NowStalgia (${this._console})</strong>
          <span>SCORE: ${this._score} · BEST: ${this._best} · ${'❤️'.repeat(this._lives)}</span>
          <button @click=${() => this._toggleMute()} aria-label="${this._muted ? 'Unmute sound' : 'Mute sound'}" style="border:1px solid #334155;background:#1e293b;color:#fff;border-radius:6px;padding:2px 6px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          ${Object.keys(CONSOLES).map((c) => html`
            <button @click=${() => this._selectConsole(c)} style="flex:1;padding:5px;border-radius:6px;border:1px solid ${c === this._console ? cfg.fg : '#334155'};background:${c === this._console ? cfg.fg : '#1e293b'};color:#fff;font-weight:700;cursor:pointer;font-size:11px;font-family:inherit;">${c}</button>
          `)}
        </div>
        <div style="position:relative;">
          <canvas width="320" height="190"
            @pointermove=${(e) => { if (e.pointerType !== 'touch' || e.buttons) this._dragTo(e.clientX, e.currentTarget); }}
            @pointerdown=${(e) => this._dragTo(e.clientX, e.currentTarget)}
            style="width:100%;border-radius:8px;border:2px solid ${cfg.fg};display:block;touch-action:none;background:#0b1020;cursor:ew-resize;"></canvas>
          ${this._over ? html`
            <div style="position:absolute;inset:0;background:rgba(4,8,20,.72);border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;">
              <div style="font-size:22px;font-weight:900;color:#ef4444;">GAME OVER</div>
              <div style="font-size:11px;color:#e2e8f0;">Score ${this._score} · Best ${this._best}</div>
              <button @click=${() => this._start()} style="padding:7px 15px;border:0;border-radius:7px;background:${cfg.fg};color:#fff;font-weight:800;cursor:pointer;font-family:inherit;">PLAY AGAIN</button>
            </div>
          ` : ''}
        </div>
        <div style="display:flex;gap:8px;justify-content:center;align-items:center;margin-top:10px;">
          <button aria-label="Move left" @click=${() => this._move(-26)} @pointerdown=${(e) => { e.preventDefault(); this._hold('ArrowLeft', true); }} @pointerup=${() => this._hold('ArrowLeft', false)} @pointerleave=${() => this._hold('ArrowLeft', false)} @pointercancel=${() => this._hold('ArrowLeft', false)} style="padding:6px 14px;border:0;border-radius:6px;background:#334155;color:#fff;cursor:pointer;touch-action:none;font-family:inherit;">◀</button>
          <button @click=${() => this._start()} style="padding:6px 14px;border:0;border-radius:6px;background:${cfg.fg};color:#fff;font-weight:700;cursor:pointer;font-family:inherit;">${this._over ? 'PLAY AGAIN' : 'PLAY'}</button>
          <button aria-label="Move right" @click=${() => this._move(26)} @pointerdown=${(e) => { e.preventDefault(); this._hold('ArrowRight', true); }} @pointerup=${() => this._hold('ArrowRight', false)} @pointerleave=${() => this._hold('ArrowRight', false)} @pointercancel=${() => this._hold('ArrowRight', false)} style="padding:6px 14px;border:0;border-radius:6px;background:#334155;color:#fff;cursor:pointer;touch-action:none;font-family:inherit;">▶</button>
        </div>
        <div style="font-size:10px;color:#94a3b8;margin-top:6px;text-align:center;">←/→ or A/D · drag on canvas · Space to play · catch bright items, dodge red glitches</div>
        <div style="margin-top:8px;padding:7px 9px;background:#08111f;border:1px solid #334155;border-left:3px solid #fbbf24;border-radius:5px;font-size:10px;line-height:1.45;color:#fde68a;">
          ORIGINAL MINI-GAMES — No ROMs are bundled or downloaded. This is a multi-console tribute shell; supply your own legally owned ROMs for real emulation.
        </div>
        <aiux-credit author="Deepak Ved Negi" url="https://www.linkedin.com/posts/deepakvednegi_aiux-aiux-aiux-ugcPost-7508968024994070528-ZJ_N/"></aiux-credit>
      </div>
    `;
  }
}
