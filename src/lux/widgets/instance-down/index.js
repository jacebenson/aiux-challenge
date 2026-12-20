import '../../components/credit-footer.js';
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import { InstanceDownEngine, WORLD_W, WORLD_H } from './engine.js';
const { name, description } = decorators;

const HI_KEY = 'jsn_instance_down_hi';
const TICKET_BLUE = '#38bdf8';

// Injected inside the template (not static styles) because the AIUX dev shim
// renders widgets into light DOM, where Lit static styles are not applied.
// Every selector is scoped under .idn so it cannot leak to sibling widgets.
const IDN_CSS = `
  :host { display: block; }
  .idn.wrap {
    display: block;
    max-width: 600px;
    margin: 0 auto;
    padding: 18px;
    background: linear-gradient(180deg, #06202b 0%, #04131b 100%);
    color: #ecfeff;
    border: 1px solid #155e75;
    border-radius: 16px;
    font-family: system-ui, -apple-system, Segoe UI, sans-serif;
    box-shadow: 0 18px 50px rgba(0, 0, 0, .35);
    box-sizing: border-box;
  }
  .idn * { box-sizing: border-box; }
  .idn .top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
  .idn .brand { display: flex; align-items: center; gap: 9px; min-width: 0; }
  .idn .brand-mark {
    width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center;
    background: #083344; border: 1px solid #0e7490; color: #67e8f9; font-family: ui-monospace, monospace;
    font-weight: 900; font-size: 13px; flex: none;
  }
  .idn .brand h2 { margin: 0; font-size: 17px; letter-spacing: .08em; font-family: ui-monospace, monospace; white-space: nowrap; color: #f0f9ff; }
  .idn .brand small { display: block; color: #67e8f9; font-size: 10px; letter-spacing: .14em; text-transform: uppercase; }
  .idn .top-actions { display: flex; gap: 6px; align-items: center; flex: none; }
  .idn .icon-btn {
    border: 1px solid #155e75; background: #083344; color: #e0f2fe; border-radius: 8px;
    padding: 5px 9px; cursor: pointer; font-size: 13px; font-weight: 700;
  }
  .idn .icon-btn:hover:not(:disabled) { background: #0e7490; }
  .idn .icon-btn:disabled { opacity: .45; cursor: default; }
  .idn .hud { display: grid; grid-template-columns: 1.35fr .9fr 1fr; gap: 8px; margin-bottom: 10px; }
  .idn .stat {
    background: rgba(8, 51, 68, .72); border: 1px solid #164e63; border-radius: 10px;
    padding: 8px 10px; min-width: 0;
  }
  .idn .stat-label { display: flex; justify-content: space-between; align-items: baseline; font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: #7dd3fc; margin-bottom: 5px; }
  .idn .stat-label b { color: #f8fafc; font-size: 13px; letter-spacing: 0; }
  .idn .bar { height: 7px; border-radius: 999px; background: #0b2b38; overflow: hidden; border: 1px solid rgba(148, 163, 184, .16); }
  .idn .bar > i { display: block; height: 100%; border-radius: 999px; transition: width .12s linear; }
  .idn .hp > i { background: linear-gradient(90deg, #f43f5e, #fb7185); }
  .idn .hp.low > i { background: linear-gradient(90deg, #be123c, #f43f5e); }
  .idn .xp > i { background: linear-gradient(90deg, #06b6d4, #67e8f9); }
  .idn .score-val { font-family: ui-monospace, monospace; font-size: 20px; font-weight: 900; color: #fde047; line-height: 1.1; }
  .idn .score-sub { font-size: 10px; color: #94a3b8; margin-top: 2px; }
  .idn .stage { position: relative; border-radius: 12px; overflow: hidden; border: 1px solid #155e75; background: #04131b; }
  .idn canvas { width: 100%; aspect-ratio: 3 / 2; display: block; touch-action: none; }
  .idn .overlay {
    position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 10px; padding: 20px; text-align: center;
    background: radial-gradient(circle at 50% 40%, rgba(8, 51, 68, .82), rgba(2, 11, 17, .93));
    backdrop-filter: blur(2px); box-sizing: border-box;
  }
  .idn .overlay h3 { margin: 0; font-size: 26px; letter-spacing: .08em; font-family: ui-monospace, monospace; }
  .idn .overlay p { margin: 0; font-size: 12px; color: #a5f3fc; max-width: 420px; line-height: 1.5; }
  .idn .overlay .final { font-size: 13px; color: #e2e8f0; }
  .idn .overlay .final strong { color: #fde047; }
  .idn .primary {
    padding: 9px 18px; border: 0; border-radius: 9px; background: #22d3ee; color: #052e16;
    font-weight: 900; cursor: pointer; font-size: 14px; box-shadow: 0 0 18px rgba(34, 211, 238, .28);
  }
  .idn .primary:hover { background: #67e8f9; }
  .idn .ghost {
    padding: 9px 14px; border: 1px solid #155e75; border-radius: 9px; background: #083344;
    color: #e0f2fe; font-weight: 700; cursor: pointer; font-size: 13px;
  }
  .idn .ghost:hover { background: #0e7490; }
  .idn .btn-row { display: flex; gap: 8px; align-items: center; justify-content: center; flex-wrap: wrap; }
  .idn .controls { margin-top: 10px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
  .idn .legend { display: flex; flex-wrap: wrap; gap: 8px 12px; font-size: 11px; color: #7dd3fc; }
  .idn .key {
    display: inline-block; padding: 1px 5px; border: 1px solid #155e75; border-radius: 4px;
    background: #082f49; color: #e0f2fe; font-family: ui-monospace, monospace; font-size: 10px; margin-right: 3px;
  }
  .idn .dpad { display: grid; grid-template-columns: repeat(3, 34px); grid-template-rows: repeat(2, 30px); gap: 4px; touch-action: none; }
  .idn .dpad button {
    border: 1px solid #155e75; background: #083344; color: #e0f2fe; border-radius: 7px;
    font-size: 13px; cursor: pointer; touch-action: none; user-select: none; padding: 0;
  }
  .idn .dpad button:active { background: #0e7490; }
  .idn .dpad .up { grid-column: 2; grid-row: 1; }
  .idn .dpad .left { grid-column: 1; grid-row: 2; }
  .idn .dpad .down { grid-column: 2; grid-row: 2; }
  .idn .dpad .right { grid-column: 3; grid-row: 2; }
  @media (max-width: 520px) {
    .idn.wrap { padding: 12px; }
    .idn .hud { grid-template-columns: 1fr 1fr; }
    .idn .hud .score-stat { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .idn .score-sub { margin: 0; }
  }
`;

@customElement('aiux-instance-down')
@name('INSTANCE//DOWN')
@description('Vampire Survivors auto-shooter: an on-call admin holding the line against swarming P1 tickets, with XP levels, upgrades, Web Audio SFX, and restart/share.')
export default class InstanceDownWidget extends AIUXWidgetElement {
  static properties = {
    _hp: { type: Number, state: true },
    _maxHp: { type: Number, state: true },
    _level: { type: Number, state: true },
    _xp: { type: Number, state: true },
    _xpToNext: { type: Number, state: true },
    _score: { type: Number, state: true },
    _time: { type: Number, state: true },
    _kills: { type: Number, state: true },
    _status: { type: String, state: true },
    _highScore: { type: Number, state: true },
    _muted: { type: Boolean, state: true },
    _shareState: { type: String, state: true },
  };

  constructor() {
    super();
    this._engine = new InstanceDownEngine();
    this._keys = {};
    this._status = 'idle';
    this._muted = isMuted();
    this._shareState = 'idle';
    this._highScore = 0;
    try {
      if (typeof localStorage !== 'undefined') {
        this._highScore = Number(localStorage.getItem(HI_KEY) || 0) || 0;
      }
    } catch {}
    this._sfxAt = {};
    this._loopRunning = false;
    this._lastTs = 0;
    this._copiedTimer = null;
    this._frame = (ts) => this._tick(ts);
    this._syncSnapshot(true);
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKeyDown = (e) => this._handleKeyDown(e);
      this._onKeyUp = (e) => this._handleKeyUp(e);
      this._onBlur = () => {
        this._keys = {};
        if (this._status === 'running') this._pause();
      };
      this._onVisibility = () => {
        if (document.hidden) {
          this._keys = {};
          if (this._status === 'running') this._pause();
        }
      };
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
      document.addEventListener('visibilitychange', this._onVisibility);
    }
    this._startLoop();
  }

  firstUpdated() {
    this._draw(0);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') {
      if (this._onKeyDown) window.removeEventListener('keydown', this._onKeyDown);
      if (this._onKeyUp) window.removeEventListener('keyup', this._onKeyUp);
      if (this._onBlur) window.removeEventListener('blur', this._onBlur);
      if (this._onVisibility) document.removeEventListener('visibilitychange', this._onVisibility);
    }
    this._loopRunning = false;
    cancelAnimationFrame(this._raf);
    clearTimeout(this._copiedTimer);
    this._keys = {};
  }

  _startLoop() {
    if (this._loopRunning || typeof requestAnimationFrame === 'undefined') return;
    this._loopRunning = true;
    this._lastTs = 0;
    this._raf = requestAnimationFrame(this._frame);
  }

  _tick(ts) {
    if (!this._loopRunning) return;
    this._raf = requestAnimationFrame(this._frame);
    const dt = this._lastTs ? Math.min(0.05, Math.max(0, (ts - this._lastTs) / 1000)) : 0.016;
    this._lastTs = ts;
    if (this._status === 'running') {
      const wasRunning = this._engine.status === 'running';
      this._engine.update(dt, this._keys);
      this._drainEvents();
      this._syncSnapshot();
      if (wasRunning && this._engine.status === 'over') this._handleGameOver();
    }
    this._draw(ts);
  }

  _syncSnapshot(force = false) {
    const s = this._engine.snapshot();
    const time = Math.floor(s.time);
    const assign = (key, value) => {
      if (force || this[key] !== value) this[key] = value;
    };
    assign('_hp', s.hp);
    assign('_maxHp', s.maxHp);
    assign('_level', s.level);
    assign('_xp', s.xp);
    assign('_xpToNext', s.xpToNext);
    assign('_score', s.score);
    assign('_time', time);
    assign('_kills', s.kills);
    assign('_status', s.status);
  }

  _handleGameOver() {
    if (this._score > this._highScore) {
      this._highScore = this._score;
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(HI_KEY, String(this._highScore));
      } catch {}
    }
    this._shareState = 'idle';
  }

  _sfx(key, preset, minGapMs, now) {
    const last = this._sfxAt[key] ?? -Infinity;
    if (now - last < minGapMs) return;
    this._sfxAt[key] = now;
    playSfx(preset);
  }

  _drainEvents() {
    const events = this._engine.drainEvents();
    if (!events.length) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const ev of events) {
      if (ev.type === 'shoot') this._sfx('shoot', 'shoot', 85, now);
      else if (ev.type === 'hit') this._sfx('hit', 'hit', 55, now);
      else if (ev.type === 'kill') this._sfx('kill', 'score', 60, now);
      else if (ev.type === 'pickup') this._sfx('pickup', 'blip', 45, now);
      else if (ev.type === 'levelup') playSfx('win');
      else if (ev.type === 'hurt') playSfx('hit');
      else if (ev.type === 'gameover') playSfx('gameover');
      else if (ev.type === 'start') playSfx('blip');
      else if (ev.type === 'pause' || ev.type === 'resume') playSfx('blip');
    }
  }

  _isTypingTarget(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable === true;
  }

  _handleKeyDown(e) {
    if (this._isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = String(e.key || '').toLowerCase();
    const moveKeys = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'];
    if ((moveKeys.includes(k) || k === ' ') && (this._status === 'running' || this._status === 'paused')) {
      e.preventDefault();
    }
    if (k === 'm') {
      this._toggleMute();
      return;
    }
    if (k === 'p' || k === 'escape') {
      if (this._status === 'running' || this._status === 'paused') {
        e.preventDefault();
        this._togglePause();
      }
      return;
    }
    if (k === 'enter' || k === ' ') {
      if (this._status === 'idle' || this._status === 'over') {
        e.preventDefault();
        this._start();
        return;
      }
    }
    if (moveKeys.includes(k)) this._keys[k] = true;
  }

  _handleKeyUp(e) {
    if (this._isTypingTarget(e.target)) return;
    const k = String(e.key || '').toLowerCase();
    delete this._keys[k];
  }

  _start() {
    this._keys = {};
    this._shareState = 'idle';
    clearTimeout(this._copiedTimer);
    this._copiedTimer = null;
    this._engine.start();
    this._drainEvents();
    this._syncSnapshot(true);
    this._startLoop();
  }

  _pause() {
    this._engine.pause();
    this._drainEvents();
    this._syncSnapshot(true);
  }

  _togglePause() {
    this._engine.togglePause();
    this._drainEvents();
    this._syncSnapshot(true);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _hold(dir, down) {
    if (down) this._keys[dir] = true;
    else delete this._keys[dir];
  }

  _shareText() {
    return `I held the on-call line for ${this._time}s in INSTANCE//DOWN — Score ${this._score}, Level ${this._level}, ${this._kills} P1 tickets resolved!`;
  }

  async _shareScore() {
    const text = this._shareText();
    let ok = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {}
    if (!ok && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch {}
    }
    this._shareState = ok ? 'copied' : 'failed';
    clearTimeout(this._copiedTimer);
    this._copiedTimer = setTimeout(() => {
      this._shareState = 'idle';
      this._copiedTimer = null;
    }, 2200);
  }

  _canvas() {
    const root = this.renderRoot || this;
    return root.querySelector('canvas') || this.querySelector?.('canvas') || null;
  }

  _draw(ts) {
    const canvas = this._canvas();
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const e = this._engine;
    const p = e.player;
    const t = e.elapsed;

    ctx.setTransform(2, 0, 0, 2, 0, 0);

    // Blueprint background.
    const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, '#06232f');
    bg.addColorStop(1, '#04131b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD_W; x += 24) {
      ctx.strokeStyle = x % 96 === 0 ? 'rgba(34, 211, 238, .13)' : 'rgba(34, 211, 238, .055)';
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, WORLD_H);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_H; y += 24) {
      ctx.strokeStyle = y % 96 === 0 ? 'rgba(34, 211, 238, .13)' : 'rgba(34, 211, 238, .055)';
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(WORLD_W, y + 0.5);
      ctx.stroke();
    }
    // Slow radar sweep line for atmosphere.
    const sweepY = ((t * 26) % (WORLD_H + 40)) - 20;
    const sweep = ctx.createLinearGradient(0, sweepY - 18, 0, sweepY + 18);
    sweep.addColorStop(0, 'rgba(34, 211, 238, 0)');
    sweep.addColorStop(0.5, 'rgba(34, 211, 238, .055)');
    sweep.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, sweepY - 18, WORLD_W, 36);

    // XP gems.
    for (const g of e.gems) {
      const pulse = 0.75 + Math.sin(t * 6 + g.x * 0.1) * 0.25;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(Math.PI / 4);
      ctx.shadowColor = '#2dd4bf';
      ctx.shadowBlur = 10 * pulse;
      ctx.fillStyle = '#5eead4';
      const s = 4.2;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }

    // Shots with trails.
    for (const s of e.shots) {
      const len = 10;
      const mag = Math.hypot(s.vx, s.vy) || 1;
      const ux = s.vx / mag;
      const uy = s.vy / mag;
      ctx.strokeStyle = 'rgba(103, 232, 249, .45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - ux * len, s.y - uy * len);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.shadowColor = TICKET_BLUE;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // P1 ticket enemies.
    for (const en of e.enemies) {
      const bob = Math.sin(t * 3 + en.wobble) * 1.2;
      this._drawTicket(ctx, en, en.x, en.y + bob, t);
    }

    // Player: on-call admin with headset.
    const blink = p.invuln > 0 && Math.floor(t * 24) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 16;
    ctx.globalAlpha = blink ? 0.55 : 1;
    ctx.fillStyle = '#083344';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = p.invuln > 0 ? '#fda4af' : '#22d3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 2, 0, Math.PI * 2);
    ctx.stroke();
    // Head + shoulders.
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, -2.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 6, 6, Math.PI, 0);
    ctx.fill();
    // Headset band and mic.
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -1.5, 6.2, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(6, 3.5);
    ctx.stroke();
    ctx.restore();

    // Particles.
    for (const pt of e.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating numbers.
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of e.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.maxLife));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // Damage vignette when hurt.
    if (p.invuln > 0.25) {
      const hurt = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 70, WORLD_W / 2, WORLD_H / 2, 280);
      hurt.addColorStop(0, 'rgba(244, 63, 94, 0)');
      hurt.addColorStop(1, `rgba(244, 63, 94, ${0.14 + Math.sin(ts / 40) * 0.04})`);
      ctx.fillStyle = hurt;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // Subtle scanlines.
    ctx.fillStyle = 'rgba(0, 0, 0, .08)';
    for (let y = 0; y < WORLD_H; y += 4) ctx.fillRect(0, y, WORLD_W, 1);
  }

  _drawTicket(ctx, en, x, y, t) {
    const major = en.type === 'major';
    const breach = en.type === 'breach';
    const w = major ? 32 : 22;
    const h = major ? 26 : 18;
    const r = 4;
    const base = breach ? '#fb923c' : major ? '#dc2626' : '#f43f5e';
    const edge = breach ? '#fdba74' : major ? '#fca5a5' : '#fda4af';

    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = base;
    ctx.shadowBlur = major ? 16 : 9;
    ctx.fillStyle = en.hitFlash > 0 ? '#ffffff' : base;
    this._roundRect(ctx, -w / 2, -h / 2, w, h, r);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = en.hitFlash > 0 ? '#ffffff' : edge;
    ctx.lineWidth = 1;
    this._roundRect(ctx, -w / 2, -h / 2, w, h, r);
    ctx.stroke();

    // Ticket perforation notches.
    ctx.fillStyle = '#04131b';
    ctx.beginPath();
    ctx.arc(-w / 2, 0, 2.2, 0, Math.PI * 2);
    ctx.arc(w / 2, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.font = `900 ${major ? 14 : breach ? 8 : 9}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(major ? 'P1!' : 'P1', 0, major ? 0 : 0.5);

    // Health bar for tougher tickets that have been hurt.
    if (en.hp < en.maxHp) {
      const bw = w - 6;
      ctx.fillStyle = 'rgba(2, 11, 17, .8)';
      ctx.fillRect(-bw / 2, -h / 2 - 6, bw, 3);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-bw / 2, -h / 2 - 6, bw * Math.max(0, en.hp / en.maxHp), 3);
    }
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _hpPct() {
    if (!this._maxHp) return 0;
    return Math.max(0, Math.min(100, (this._hp / this._maxHp) * 100));
  }

  _xpPct() {
    if (!this._xpToNext) return 0;
    return Math.max(0, Math.min(100, (this._xp / this._xpToNext) * 100));
  }

  _renderOverlay() {
    if (this._status === 'running') return '';
    if (this._status === 'paused') {
      return html`
        <div class="overlay">
          <h3 style="color:#67e8f9;">PAUSED</h3>
          <p>Queue is on hold. Press <span class="key">P</span> or <span class="key">Esc</span> to resume.</p>
          <button class="primary" @click=${() => this._togglePause()}>Resume Shift</button>
        </div>
      `;
    }
    if (this._status === 'over') {
      const shareLabel = this._shareState === 'copied' ? 'Copied!' : this._shareState === 'failed' ? 'Copy failed' : 'Share Score';
      return html`
        <div class="overlay">
          <div style="font-size:11px;letter-spacing:.2em;color:#fda4af;font-weight:800;">P1 BREACHED THE QUEUE</div>
          <h3 style="color:#f43f5e;">SHIFT OVER</h3>
          <div class="final">
            Score <strong>${this._score}</strong> • Level <strong>${this._level}</strong> • ${this._time}s • ${this._kills} resolved
          </div>
          <div style="font-size:11px;color:#94a3b8;">Best: ${this._highScore}</div>
          <div class="btn-row">
            <button class="primary" @click=${() => this._start()}>Play Again</button>
            <button class="ghost" @click=${() => this._shareScore()}>${shareLabel}</button>
          </div>
        </div>
      `;
    }
    return html`
      <div class="overlay">
        <div style="font-size:11px;letter-spacing:.2em;color:#67e8f9;font-weight:800;">ON-CALL // P1 QUEUE</div>
        <h3 style="color:#e0f2fe;">INSTANCE//DOWN</h3>
        <p>You are the on-call admin. Move to dodge the P1 ticket swarm while your tools auto-fire. Collect XP gems to level up, boost damage and fire rate, and survive the shift.</p>
        <button class="primary" @click=${() => this._start()}>Start Shift</button>
      </div>
    `;
  }

  render() {
    const hpPct = this._hpPct();
    return html`
      <style>${IDN_CSS}</style>
      <div class="idn wrap">
        <div class="top">
          <div class="brand">
            <div class="brand-mark">P1</div>
            <div>
              <h2>INSTANCE//DOWN</h2>
              <small>on-call incident survival</small>
            </div>
          </div>
          <div class="top-actions">
            <button class="icon-btn" title="Mute (M)" aria-label=${this._muted ? 'Unmute sound' : 'Mute sound'} @click=${() => this._toggleMute()}>
              ${this._muted ? '🔇' : '🔊'}
            </button>
            <button class="icon-btn" title="Pause (P)" @click=${() => this._togglePause()} ?disabled=${this._status !== 'running' && this._status !== 'paused'}>
              ${this._status === 'paused' ? '▶' : '⏸'}
            </button>
          </div>
        </div>

        <div class="hud">
          <div class="stat">
            <div class="stat-label"><span>Health</span><b>${this._hp}/${this._maxHp}</b></div>
            <div class="bar hp ${hpPct <= 30 ? 'low' : ''}"><i style="width:${hpPct}%"></i></div>
          </div>
          <div class="stat">
            <div class="stat-label"><span>Level</span><b>${this._level}</b></div>
            <div class="bar xp"><i style="width:${this._xpPct()}%"></i></div>
          </div>
          <div class="stat score-stat">
            <div>
              <div class="stat-label"><span>Score</span></div>
              <div class="score-val">${this._score}</div>
            </div>
            <div class="score-sub">${this._time}s • ${this._kills} resolved • Best ${this._highScore}</div>
          </div>
        </div>

        <div class="stage">
          <canvas width="960" height="640" aria-label="INSTANCE//DOWN game field"></canvas>
          ${this._renderOverlay()}
        </div>

        <div class="controls">
          <div class="legend">
            <span><span class="key">WASD</span>/<span class="key">Arrows</span> move</span>
            <span><span class="key">P</span>/<span class="key">Esc</span> pause</span>
            <span><span class="key">M</span> mute</span>
            <span>Auto-fire at P1 tickets</span>
          </div>
          <div class="dpad" aria-label="Touch movement controls">
            <button class="up" aria-label="Move up" @pointerdown=${(e) => { e.preventDefault(); this._hold('arrowup', true); }} @pointerup=${() => this._hold('arrowup', false)} @pointerleave=${() => this._hold('arrowup', false)} @pointercancel=${() => this._hold('arrowup', false)}>▲</button>
            <button class="left" aria-label="Move left" @pointerdown=${(e) => { e.preventDefault(); this._hold('arrowleft', true); }} @pointerup=${() => this._hold('arrowleft', false)} @pointerleave=${() => this._hold('arrowleft', false)} @pointercancel=${() => this._hold('arrowleft', false)}>◀</button>
            <button class="down" aria-label="Move down" @pointerdown=${(e) => { e.preventDefault(); this._hold('arrowdown', true); }} @pointerup=${() => this._hold('arrowdown', false)} @pointerleave=${() => this._hold('arrowdown', false)} @pointercancel=${() => this._hold('arrowdown', false)}>▼</button>
            <button class="right" aria-label="Move right" @pointerdown=${(e) => { e.preventDefault(); this._hold('arrowright', true); }} @pointerup=${() => this._hold('arrowright', false)} @pointerleave=${() => this._hold('arrowright', false)} @pointercancel=${() => this._hold('arrowright', false)}>▶</button>
          </div>
        </div>

        <aiux-credit author="Kyle Burns" url="https://www.linkedin.com/posts/kyleburnswi_servicenow-vibecode-aiux-ugcPost-7502529691455660034-UyOl/"></aiux-credit>
      </div>
    `;
  }
}
