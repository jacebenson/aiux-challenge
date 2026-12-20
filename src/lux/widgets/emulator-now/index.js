import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const PLAYER_SPRITE = [
  '..1111..',
  '.111111.',
  '.122221.',
  '..2222..',
  '.133331.',
  '11333311',
  '1.3333.1',
  '..3..3..',
];
const GOOMBA_SPRITE = [
  '..1111..',
  '.111111.',
  '11211211',
  '11111111',
  '.111111.',
  '..1..1..',
];

@customElement('aiux-emulator-now')
@name('EmulatorNow')
@description('EmulatorJS-inspired NES tribute with an original built-in demo platformer, save states, and Web Audio SFX. No ROMs included — bring your own legally owned ROMs.')
export default class EmulatorNowWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _coins: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _status: { type: String, state: true },
    _saved: { type: Object, state: true },
    _rom: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _flash: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._rom = 'DEMO-CART.nes';
    this._saved = null;
    this._muted = isMuted();
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_emulatornow_hi') || 0) : 0;
    this._keys = {};
    this._initState();
  }

  _initState() {
    this._keys = {};
    this._score = 0;
    this._coins = 0;
    this._lives = 3;
    this._status = 'READY';
    this._flash = '';
    this._p = { x: 40, y: 150, vy: 0, onGround: true };
    this._obs = [{ x: 260, w: 18, h: 24, type: 'pipe' }, { x: 420, w: 16, h: 16, type: 'goomba' }];
    this._coinList = [{ x: 160, y: 115 }, { x: 320, y: 105 }, { x: 480, y: 120 }];
    this._invuln = 0;
    this._runFrame = 0;
    this._shake = 0;
    this._popups = [];
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
        const k = e.key;
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', ' '].includes(k)) return;
        e.preventDefault();
        if (e.type === 'keyup') { this._keys[k] = false; return; }
        if (e.repeat) return;
        this._keys[k] = true;
        if (k === ' ' || k === 'ArrowUp') {
          if (this._status === 'READY') this._start();
          else if (this._status === 'GAME OVER') this._restart();
          else this._jump();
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

  _flashMsg(msg) {
    this._flash = msg;
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => { this._flash = ''; }, 1500);
  }

  _start() {
    if (this._status === 'GAME OVER') this._initState();
    if (this._status !== 'PLAYING') playSfx('blip');
    this._status = 'PLAYING';
  }

  _restart() {
    clearInterval(this._timer);
    this._initState();
    this._status = 'PLAYING';
    playSfx('blip');
    this._timer = setInterval(() => this._tick(), 33);
  }

  _reset() {
    this._initState();
    playSfx('blip');
  }

  _jump() {
    if (this._status !== 'PLAYING') { this._start(); return; }
    if (this._p.onGround) {
      this._p.vy = -10.5;
      this._p.onGround = false;
      playSfx('blip');
    }
  }

  _hold(dir, down) {
    this._keys[dir] = down;
  }

  _saveState() {
    this._saved = {
      score: this._score,
      coins: this._coins,
      lives: this._lives,
      p: { ...this._p },
      obs: this._obs.map((o) => ({ ...o })),
      coinList: this._coinList.map((c) => ({ ...c })),
      invuln: this._invuln,
      runFrame: this._runFrame,
    };
    this._flashMsg('STATE SAVED');
    playSfx('blip');
  }

  _loadState() {
    if (!this._saved) return;
    const s = this._saved;
    this._score = s.score;
    this._coins = s.coins;
    this._lives = s.lives;
    this._p = { ...s.p };
    this._obs = s.obs.map((o) => ({ ...o }));
    this._coinList = s.coinList.map((c) => ({ ...c }));
    this._invuln = s.invuln || 0;
    this._runFrame = s.runFrame || 0;
    this._status = 'PLAYING';
    this._flashMsg('STATE LOADED');
    playSfx('score');
  }

  _popup(x, y, text, color) {
    this._popups.push({ x, y, text, color, life: 1 });
  }

  _hitPlayer() {
    if (this._invuln > 0 || this._status !== 'PLAYING') return;
    this._lives = Math.max(0, this._lives - 1);
    this._invuln = 75;
    this._shake = 8;
    playSfx('hit');
    if (this._lives === 0) {
      this._status = 'GAME OVER';
      this._keys = {};
      if (this._score > this._best) {
        this._best = this._score;
        try { localStorage.setItem('jsn_emulatornow_hi', String(this._best)); } catch {}
      }
      playSfx('gameover');
    }
  }

  _drawSprite(ctx, bitmap, x, y, px, color1, color2, color3) {
    for (let r = 0; r < bitmap.length; r++) {
      for (let c = 0; c < bitmap[r].length; c++) {
        const ch = bitmap[r][c];
        if (ch === '.') continue;
        ctx.fillStyle = ch === '3' ? color3 : ch === '2' ? color2 : color1;
        ctx.fillRect(x + c * px, y + r * px, px, px);
      }
    }
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (this._status === 'PLAYING') {
      this._runFrame++;
      if (this._keys.ArrowLeft) this._p.x = Math.max(12, this._p.x - 3.5);
      if (this._keys.ArrowRight) this._p.x = Math.min(304, this._p.x + 3.5);
      if (this._keys[' '] || this._keys.ArrowUp) this._jump();
      this._p.vy += 0.65;
      this._p.y += this._p.vy;
      if (this._p.y >= 150) { this._p.y = 150; this._p.vy = 0; this._p.onGround = true; }
      this._score += 1;
      if (this._score > this._best) {
        this._best = this._score;
        try { localStorage.setItem('jsn_emulatornow_hi', String(this._best)); } catch {}
      }
      if (this._invuln > 0) this._invuln--;
      if (this._shake > 0) this._shake *= 0.84;

      const speed = 3.2;
      for (const o of this._obs) {
        o.x -= speed;
        if (o.x < -30) o.x = 340 + Math.random() * 140;
        if (Math.abs(o.x - this._p.x) < 17 && this._p.y + 20 > 170 - o.h && this._p.y < 170) {
          this._hitPlayer();
          o.x = 360 + Math.random() * 60;
        }
      }
      for (const c of this._coinList) {
        c.x -= 2.8;
        if (c.x < -15) { c.x = 340 + Math.random() * 140; c.y = 95 + Math.random() * 45; }
        if (Math.abs(c.x - this._p.x) < 16 && Math.abs(c.y - this._p.y - 4) < 22) {
          this._coins += 1;
          this._score += 100;
          this._popup(c.x, c.y - 6, '+100', '#fde047');
          playSfx('score');
          c.x = 380 + Math.random() * 40;
          c.y = 95 + Math.random() * 45;
        }
      }
      for (const p of this._popups) { p.y -= 0.7; p.life -= 0.025; }
      this._popups = this._popups.filter((p) => p.life > 0);
    }

    ctx.save();
    if (this._shake > 0.4) ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);

    const sky = ctx.createLinearGradient(0, 0, 0, 170);
    sky.addColorStop(0, '#4b88ff');
    sky.addColorStop(1, '#8ec5ff');
    ctx.fillStyle = sky;
    ctx.fillRect(-8, -8, 336, 208);

    const drift = (this._runFrame * 0.18) % 360;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const cx of [40, 180, 300]) {
      const x = ((cx - drift) % 360 + 360) % 360 - 30;
      ctx.fillRect(x, 34, 34, 8);
      ctx.fillRect(x + 8, 26, 22, 8);
      ctx.fillRect(x + 16, 18, 10, 8);
    }

    ctx.fillStyle = '#3dbb3d';
    for (const hx of [30, 230]) {
      const x = ((hx - drift * 0.45) % 340 + 340) % 340 - 60;
      ctx.beginPath();
      ctx.arc(x, 172, 46, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = '#2d9c2d';
    for (const hx of [140, 330]) {
      const x = ((hx - drift * 0.45) % 360 + 360) % 360 - 60;
      ctx.beginPath();
      ctx.arc(x, 172, 30, Math.PI, 0);
      ctx.fill();
    }

    // Ground: grass cap + NES brick pattern
    ctx.fillStyle = '#c84c0c';
    ctx.fillRect(-8, 170, 336, 38);
    ctx.fillStyle = '#e07a2f';
    for (let y = 176; y < 200; y += 10) {
      for (let x = -((y / 10) % 2) * 12; x < 330; x += 24) ctx.fillRect(x, y, 20, 7);
    }
    ctx.fillStyle = '#00a800';
    ctx.fillRect(-8, 170, 336, 5);
    ctx.fillStyle = '#5ee05e';
    ctx.fillRect(-8, 170, 336, 2);

    for (const c of this._coinList) {
      const shine = Math.floor(this._runFrame / 6) % 4;
      const w = shine === 0 || shine === 2 ? 11 : 6;
      ctx.fillStyle = '#b8860b';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, w / 2 + 2, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8d878';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, w / 2, 6, 0, 0, Math.PI * 2); ctx.fill();
      if (shine === 1) { ctx.fillStyle = '#fff7c2'; ctx.fillRect(c.x - 1, c.y - 4, 2, 8); }
    }

    for (const o of this._obs) {
      if (o.type === 'pipe') {
        ctx.fillStyle = '#007a00';
        ctx.fillRect(o.x, 170 - o.h, o.w, o.h);
        ctx.fillStyle = '#00b800';
        ctx.fillRect(o.x + 2, 170 - o.h, 4, o.h);
        ctx.fillStyle = '#00a800';
        ctx.fillRect(o.x - 3, 170 - o.h, o.w + 6, 8);
        ctx.fillStyle = '#5ee05e';
        ctx.fillRect(o.x - 1, 170 - o.h + 1, 4, 6);
      } else {
        const bob = Math.abs(Math.sin((this._runFrame + o.x) * 0.18)) * 2;
        this._drawSprite(ctx, GOOMBA_SPRITE, o.x - 8, 170 - o.h - bob, 2, '#a83800', '#f8d8b0', '#5a1c00');
      }
    }

    const blink = this._invuln > 0 && Math.floor(this._runFrame / 4) % 2 === 0;
    if (!blink) {
      const walking = !this._p.onGround ? 0 : Math.floor(this._runFrame / 5) % 2;
      const px = 2;
      const spriteX = this._p.x - 8;
      const spriteY = this._p.y - 2;
      if (this._p.vy < 0) {
        this._drawSprite(ctx, PLAYER_SPRITE, spriteX, spriteY, px, '#e40058', '#f8d8b0', '#3868f8');
      } else {
        this._drawSprite(ctx, PLAYER_SPRITE, spriteX, spriteY, px, '#e40058', '#f8d8b0', '#3868f8');
        if (walking) {
          ctx.fillStyle = '#3868f8';
          ctx.fillRect(spriteX + 2, spriteY + 15, 5, 2);
          ctx.fillRect(spriteX + 9, spriteY + 15, 5, 2);
        }
      }
    }

    for (const p of this._popups) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // CRT scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let y = 0; y < 200; y += 3) ctx.fillRect(0, y, 320, 1);

    if (this._status !== 'PLAYING') {
      ctx.fillStyle = 'rgba(4,8,20,0.68)';
      ctx.fillRect(0, 0, 320, 200);
      ctx.textAlign = 'center';
      if (this._status === 'READY') {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 16px monospace';
        ctx.fillText('EMULATOR NOW', 160, 76);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('ORIGINAL DEMO CARTRIDGE', 160, 98);
        ctx.fillStyle = '#93c5fd';
        ctx.fillText('PRESS START OR JUMP', 160, 120);
      } else {
        ctx.fillStyle = '#ff4d6d';
        ctx.font = 'bold 18px monospace';
        ctx.fillText('GAME OVER', 160, 84);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(`SCORE ${this._score} · COINS ${this._coins}`, 160, 106);
        ctx.fillText(`BEST ${this._best}`, 160, 123);
      }
    }
    ctx.restore();
  }

  render() {
    const actionBtn = 'padding:6px 10px;border:0;border-radius:6px;font-weight:700;cursor:pointer;font-family:inherit;font-size:11px;';
    const hold = (dir, label) => html`<button aria-label="Move ${label}" @pointerdown=${(e) => { e.preventDefault(); this._hold(dir, true); }} @pointerup=${() => this._hold(dir, false)} @pointerleave=${() => this._hold(dir, false)} @pointercancel=${() => this._hold(dir, false)} style="width:46px;height:36px;border-radius:8px;border:1px solid #4b5563;background:#111827;color:#e5e7eb;font-weight:800;cursor:pointer;touch-action:none;font-family:inherit;">${label === 'left' ? '◀' : '▶'}</button>`;
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:#1e1e24;color:#e5e7eb;border-radius:14px;border:2px solid #4b5563;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;">
          <strong style="color:#ef4444;">EmulatorNow • ${this._rom}</strong>
          <span>SCORE ${this._score} · 🪙${this._coins} · ❤️${this._lives}</span>
          <button @click=${() => this._toggleMute()} aria-label="${this._muted ? 'Unmute sound' : 'Mute sound'}" style="border:1px solid #4b5563;background:#2a2a33;color:#fff;border-radius:6px;padding:2px 6px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
        </div>
        <div style="position:relative;">
          <canvas width="320" height="200" style="width:100%;border-radius:8px;border:3px solid #111;display:block;image-rendering:pixelated;background:#5c94fc;"></canvas>
          ${this._status === 'READY' ? html`
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(4,8,20,.45);border-radius:8px;">
              <button @click=${() => this._start()} style="padding:8px 16px;border:0;border-radius:8px;background:#ef4444;color:#fff;font-weight:800;cursor:pointer;font-family:inherit;">▶ START</button>
            </div>
          ` : ''}
          ${this._status === 'GAME OVER' ? html`
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(4,8,20,.45);border-radius:8px;text-align:center;">
              <div style="font-size:11px;color:#e2e8f0;">Score ${this._score} · Best ${this._best}</div>
              <button @click=${() => this._restart()} style="padding:8px 16px;border:0;border-radius:8px;background:#ef4444;color:#fff;font-weight:800;cursor:pointer;font-family:inherit;">PLAY AGAIN</button>
            </div>
          ` : ''}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;justify-content:space-between;">
          <div style="display:flex;gap:6px;align-items:center;">
            ${hold('ArrowLeft', 'left')}
            ${hold('ArrowRight', 'right')}
            <button @click=${() => this._jump()} style="${actionBtn}background:#3b82f6;color:#fff;">JUMP</button>
            <button @click=${() => this._reset()} style="${actionBtn}background:#4b5563;color:#fff;">RESET</button>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button @click=${() => this._saveState()} style="${actionBtn}background:#10b981;color:#052e16;">SAVE</button>
            <button @click=${() => this._loadState()} ?disabled=${!this._saved} style="${actionBtn}background:#f59e0b;color:#111;opacity:${this._saved ? 1 : 0.45};">LOAD</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:10px;color:#94a3b8;">
          <span>←/→ move · ↑/Space jump</span>
          <span style="color:#34d399;min-height:13px;">${this._flash}</span>
        </div>
        <div style="margin-top:8px;padding:7px 9px;background:#111827;border:1px solid #374151;border-left:3px solid #f59e0b;border-radius:5px;font-size:10px;line-height:1.45;color:#fcd34d;">
          ORIGINAL DEMO CART — No ROMs are bundled or downloaded. EmulatorJS-style shell only; bring your own legally owned ROMs. Save states live in this page session only.
        </div>
        <aiux-credit author="Nick Simonelli" url="https://www.linkedin.com/posts/nick-simonelli_servicenow-aiux-lux-ugcPost-7508530028008361984-lhpc/"></aiux-credit>
      </div>
    `;
  }
}
