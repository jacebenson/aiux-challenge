import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const STYLE = `
aiux-lux-arcade { display: block; }
aiux-lux-arcade .wrap { max-width: 520px; margin: 0 auto; padding: 16px; background: #140e24; color: #f8fafc; border-radius: 16px; border: 2px solid #f59e0b; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; box-sizing: border-box; box-shadow: 0 0 26px rgba(245, 158, 11, 0.14); }
aiux-lux-arcade .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; }
aiux-lux-arcade .top strong { color: #facc15; font-size: 14px; letter-spacing: 0.5px; }
aiux-lux-arcade .hud { display: flex; gap: 4px; align-items: center; }
aiux-lux-arcade .chip { padding: 3px 8px; border: 0; border-radius: 5px; background: #312e81; color: #fff; font-weight: 800; cursor: pointer; font-size: 11px; }
aiux-lux-arcade .chip.on { background: #f59e0b; color: #111; }
aiux-lux-arcade .mute { border: 1px solid #4338ca; background: #1e1b4b; color: #fff; border-radius: 5px; padding: 3px 7px; cursor: pointer; }
aiux-lux-arcade .health { display: flex; gap: 10px; align-items: center; margin-bottom: 8px; font-size: 10px; }
aiux-lux-arcade .fighter { flex: 1; min-width: 0; }
aiux-lux-arcade .fname { display: flex; justify-content: space-between; gap: 4px; margin-bottom: 2px; font-weight: 800; letter-spacing: 0.3px; }
aiux-lux-arcade .fname span:last-child { color: #cbd5e1; font-weight: 600; }
aiux-lux-arcade .hpbar { height: 13px; background: #27272a; border: 1px solid #52525b; border-radius: 4px; overflow: hidden; position: relative; }
aiux-lux-arcade .hpbar > div { height: 100%; transition: width 0.15s ease; }
aiux-lux-arcade .hp1 > div { background: linear-gradient(90deg, #16a34a, #4ade80); }
aiux-lux-arcade .hp2 > div { background: linear-gradient(90deg, #ef4444, #f87171); margin-left: auto; }
aiux-lux-arcade .stage { position: relative; border-radius: 10px; overflow: hidden; border: 2px solid #4338ca; background: #1e1b4b; }
aiux-lux-arcade canvas { width: 100%; height: auto; display: block; }
aiux-lux-arcade .overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 16px; text-align: center; background: rgba(10, 6, 22, 0.82); backdrop-filter: blur(2px); }
aiux-lux-arcade .overlay h3 { margin: 0; font-size: 21px; color: #fde047; text-shadow: 0 2px 0 #7c2d12; }
aiux-lux-arcade .overlay p { margin: 0; font-size: 11px; color: #e2e8f0; }
aiux-lux-arcade .btn { padding: 8px 16px; border: 0; border-radius: 7px; background: #f59e0b; color: #111; font-weight: 900; cursor: pointer; font-size: 12px; letter-spacing: 0.4px; }
aiux-lux-arcade .btn.alt { background: #312e81; color: #fff; border: 1px solid #6366f1; }
aiux-lux-arcade .log { text-align: center; font-size: 12px; color: #fde047; margin: 8px 0; min-height: 18px; }
aiux-lux-arcade .moves { display: flex; gap: 5px; flex-wrap: wrap; justify-content: center; margin-bottom: 8px; }
aiux-lux-arcade .move { padding: 7px 9px; border: 0; border-radius: 6px; color: #fff; font-weight: 800; cursor: pointer; font-size: 11px; line-height: 1.2; }
aiux-lux-arcade .move small { display: block; font-weight: 600; font-size: 9px; opacity: 0.8; }
aiux-lux-arcade .move:disabled { opacity: 0.45; cursor: default; }
aiux-lux-arcade .p1 { background: #2563eb; }
aiux-lux-arcade .p1b { background: #4f46e5; }
aiux-lux-arcade .p1c { background: #d97706; color: #111; }
aiux-lux-arcade .p2 { background: #b91c1c; }
aiux-lux-arcade .p2b { background: #be123c; }
aiux-lux-arcade .p2c { background: #c2410c; }
aiux-lux-arcade .restart { padding: 7px 9px; border: 1px solid #475569; border-radius: 6px; background: #1e1b4b; color: #e2e8f0; cursor: pointer; font-size: 11px; }
aiux-lux-arcade .picker { display: flex; align-items: center; gap: 5px; margin-top: 6px; flex-wrap: wrap; }
aiux-lux-arcade .plabel { font-size: 9px; color: #a5b4fc; font-weight: 800; width: 26px; flex: 0 0 auto; }
aiux-lux-arcade .fchip { padding: 3px 5px; border-radius: 4px; border: 1px solid #4338ca; background: #1e1b4b; color: #e2e8f0; font-size: 9px; cursor: pointer; font-family: inherit; }
aiux-lux-arcade .fchip.on { border-color: #facc15; color: #fde047; background: #312e81; }
aiux-lux-arcade .hint { margin-top: 8px; font-size: 10px; color: #c7d2fe; line-height: 1.5; }
  `;

const FIGHTERS = ['RYU-NOW', 'KEN-OPS', 'CHUN-DB', 'GUILE-SLA', 'BLANKA-IT', 'DHALSIM-AI', 'ZANGIEF-VM', 'VEGA-SEC'];
const COLORS = ['#38bdf8', '#f97316', '#22d3ee', '#a3e635', '#4ade80', '#facc15', '#f43f5e', '#c084fc'];
const P1_MOVES = { punch: { name: 'PUNCH', dmg: 10, key: 'A' }, kick: { name: 'KICK', dmg: 14, key: 'S' }, special: { name: 'HADOUKEN', dmg: 22, key: 'D' } };
const P2_MOVES = { punch: { name: 'PUNCH', dmg: 10, key: 'J' }, kick: { name: 'KICK', dmg: 14, key: 'K' }, special: { name: 'HADOUKEN', dmg: 22, key: 'L' } };

@customElement('aiux-lux-arcade')
@name('LUX Arcade')
@description('Street Fighter II-style 8-fighter arcade (1P/2P) with special moves and verified match outcomes.')
export default class LuxArcadeWidget extends AIUXWidgetElement {
  static properties = {
    _p1: { type: String, state: true },
    _p2: { type: String, state: true },
    _hp1: { type: Number, state: true },
    _hp2: { type: Number, state: true },
    _mode: { type: String, state: true },
    _log: { type: String, state: true },
    _round: { type: Number, state: true },
    _wins1: { type: Number, state: true },
    _wins2: { type: Number, state: true },
    _status: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._muted = isMuted();
    this._p1 = FIGHTERS[0];
    this._p2 = FIGHTERS[1];
    this._mode = '1P';
    this._ticks = 0;
    this._reset();
  }

  _reset(play = false) {
    this._hp1 = 100;
    this._hp2 = 100;
    this._round = 1;
    this._wins1 = 0;
    this._wins2 = 0;
    this._status = 'fighting';
    this._log = 'ROUND 1 — FIGHT!';
    this._anim1 = 0;
    this._anim2 = 0;
    this._p1Move = '';
    this._p2Move = '';
    this._cpuPending = null;
    this._particles = [];
    this._shake = 0;
    if (play) playSfx('blip');
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof document !== 'undefined') {
      this._styleEl = document.createElement('style');
      this._styleEl.textContent = STYLE;
      document.head.appendChild(this._styleEl);
    }
    this._timer = setInterval(() => { this._tick(); }, 40);
    this._kd = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter') {
        if (this._status === 'roundover') { e.preventDefault(); this._nextRound(); return; }
        if (this._status === 'matchover') { e.preventDefault(); this._reset(true); return; }
      }
      if (this._status !== 'fighting') return;
      const k = e.key.toLowerCase();
      if (k === 'a') { e.preventDefault(); this._attack(1, 'punch'); }
      else if (k === 's') { e.preventDefault(); this._attack(1, 'kick'); }
      else if (k === 'd') { e.preventDefault(); this._attack(1, 'special'); }
      else if (this._mode === '2P' && k === 'j') { e.preventDefault(); this._attack(2, 'punch'); }
      else if (this._mode === '2P' && k === 'k') { e.preventDefault(); this._attack(2, 'kick'); }
      else if (this._mode === '2P' && k === 'l') { e.preventDefault(); this._attack(2, 'special'); }
    };
    window.addEventListener('keydown', this._kd);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._styleEl?.remove();
    clearInterval(this._timer);
    window.removeEventListener('keydown', this._kd);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _setMode(m) {
    if (this._mode === m) return;
    this._mode = m;
    this._reset(true);
  }

  _pick(fighter, slot) {
    if (slot === 1) this._p1 = fighter;
    else this._p2 = fighter;
    this._reset(true);
  }

  _burst(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 4;
      this._particles.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 1,
        life: 16 + Math.floor(Math.random() * 10),
        max: 26,
        color: i % 2 ? color : '#fde047',
        size: 2 + Math.random() * 3,
      });
    }
  }

  _attack(who, kind) {
    if (this._status !== 'fighting') return;
    const moves = who === 1 ? P1_MOVES : P2_MOVES;
    const mv = moves[kind];
    if (!mv) return;
    if (who === 1) {
      this._anim1 = 8;
      this._p1Move = kind;
      this._hp2 = Math.max(0, this._hp2 - mv.dmg);
      this._log = `${this._p1} lands ${mv.name} (-${mv.dmg})!`;
      this._burst(446, 146, '#fde047');
      this._shake = kind === 'special' ? 6 : 3;
      playSfx(kind === 'special' ? 'shoot' : 'hit');
      if (this._hp2 <= 0) { this._endRound(1); return; }
      if (this._mode === '1P') {
        this._cpuPending = { delay: 7, kind: ['punch', 'kick', 'special'][Math.floor(Math.random() * 3)] };
      }
    } else {
      this._anim2 = 8;
      this._p2Move = kind;
      this._hp1 = Math.max(0, this._hp1 - mv.dmg);
      this._log = `${this._p2} lands ${mv.name} (-${mv.dmg})!`;
      this._burst(194, 146, '#f87171');
      this._shake = kind === 'special' ? 6 : 3;
      playSfx(kind === 'special' ? 'shoot' : 'hit');
      if (this._hp1 <= 0) this._endRound(2);
    }
  }

  _cpuAttack() {
    if (this._status !== 'fighting') return;
    const kind = this._cpuPending?.kind || 'punch';
    const mv = P2_MOVES[kind];
    this._cpuPending = null;
    this._anim2 = 8;
    this._p2Move = kind;
    this._hp1 = Math.max(0, this._hp1 - mv.dmg);
    this._log = `${this._p2} counters with ${mv.name} (-${mv.dmg})!`;
    this._burst(194, 146, '#f87171');
    this._shake = kind === 'special' ? 6 : 3;
    playSfx(kind === 'special' ? 'shoot' : 'hit');
    if (this._hp1 <= 0) this._endRound(2);
  }

  _endRound(winner) {
    const name = winner === 1 ? this._p1 : this._p2;
    if (winner === 1) this._wins1 += 1; else this._wins2 += 1;
    this._anim1 = 0;
    this._anim2 = 0;
    this._cpuPending = null;
    if (this._wins1 >= 2 || this._wins2 >= 2) {
      this._status = 'matchover';
      this._log = `🏆 ${name} WINS THE MATCH ${this._wins1}-${this._wins2}!`;
      playSfx(this._mode === '1P' && winner === 2 ? 'gameover' : 'win');
    } else {
      this._status = 'roundover';
      this._log = `Round ${this._round} over — ${name} wins the round!`;
      playSfx('score');
    }
  }

  _nextRound() {
    if (this._status !== 'roundover') return;
    this._round += 1;
    this._hp1 = 100;
    this._hp2 = 100;
    this._anim1 = 0;
    this._anim2 = 0;
    this._p1Move = '';
    this._p2Move = '';
    this._cpuPending = null;
    this._particles = [];
    this._status = 'fighting';
    this._log = `ROUND ${this._round} — FIGHT!`;
    playSfx('blip');
  }

  _tick() {
    this._ticks += 1;
    if (this._anim1 > 0) this._anim1 -= 1;
    if (this._anim2 > 0) this._anim2 -= 1;
    if (this._shake > 0) this._shake -= 0.6;
    if (this._status === 'fighting' && this._cpuPending) {
      this._cpuPending.delay -= 1;
      if (this._cpuPending.delay <= 0) this._cpuAttack();
    }
    this._particles = this._particles
      .map((p) => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, vy: p.vy + 0.25, life: p.life - 1 }))
      .filter((p) => p.life > 0);
    this._draw();
  }

  _drawFighter(ctx, x, facing, color, anim, move) {
    const y = 210;
    const lunge = anim > 0 ? facing * 14 : 0;
    const bob = anim > 0 ? 0 : Math.sin(this._ticks * 0.12 + x) * 2;
    const bx = x + lunge;
    const skin = '#f5c9a0';
    const dark = shadeHex(color, -45);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y + 4, 42, 10, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(bx, y + bob);

    // Legs
    ctx.strokeStyle = dark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -42); ctx.lineTo(-18, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -42); ctx.lineTo(18, 0); ctx.stroke();
    // Kick extension
    if (anim > 0 && move === 'kick') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(6, -42); ctx.lineTo(6 + facing * 48, -26); ctx.stroke();
    }
    // Feet
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.ellipse(-18, 2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(18, 2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();

    // Torso
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(-20, -88, 40, 50, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-20, -52, 40, 7);
    // Belt
    ctx.fillStyle = dark;
    ctx.fillRect(-21, -44, 42, 7);

    // Arms
    ctx.strokeStyle = color;
    ctx.lineWidth = 11;
    if (anim > 0 && move === 'punch') {
      ctx.beginPath(); ctx.moveTo(facing * 14, -80); ctx.lineTo(facing * 58, -72); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-facing * 14, -78); ctx.lineTo(-facing * 26, -52); ctx.stroke();
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(facing * 60, -72, 7, 0, Math.PI * 2); ctx.fill();
    } else if (anim > 0 && move === 'special') {
      ctx.beginPath(); ctx.moveTo(facing * 12, -82); ctx.lineTo(facing * 42, -80); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-facing * 12, -82); ctx.lineTo(facing * 38, -70); ctx.stroke();
      const glow = ctx.createRadialGradient(facing * 52, -76, 2, facing * 52, -76, 22);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.4, '#fde047');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(facing * 52, -76, 22, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(facing * 14, -80); ctx.lineTo(facing * 30, -54); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-facing * 14, -78); ctx.lineTo(-facing * 26, -54); ctx.stroke();
    }
    // Hands
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(facing * 30, -52, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-facing * 27, -52, 6, 0, Math.PI * 2); ctx.fill();

    // Head
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, -104, 16, 0, Math.PI * 2); ctx.fill();
    // Headband
    ctx.fillStyle = dark;
    ctx.fillRect(-17, -112, 34, 7);
    ctx.beginPath(); ctx.moveTo(-facing * 16, -109); ctx.lineTo(-facing * 34, -100); ctx.lineTo(-facing * 32, -112); ctx.closePath(); ctx.fill();
    // Eye
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(facing * 7, -103, 2, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  _draw() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = 640, H = 250;

    ctx.save();
    if (this._shake > 0) {
      ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
    }

    // Sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, 190);
    sky.addColorStop(0, '#1e1b4b');
    sky.addColorStop(0.5, '#7c2d12');
    sky.addColorStop(1, '#f59e0b');
    ctx.fillStyle = sky; ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.beginPath(); ctx.arc(320, 138, 54, 0, Math.PI * 2); ctx.fill();

    // Skyline
    ctx.fillStyle = '#1e1b4b';
    for (let i = 0; i < 12; i++) {
      const bw = 40 + ((i * 29) % 30);
      const bh = 40 + ((i * 53) % 78);
      ctx.fillRect(i * 58 - 12, 190 - bh, bw, bh);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.5)';
      for (let wy = 190 - bh + 10; wy < 180; wy += 16) {
        ctx.fillRect(i * 58 - 4, wy, 6, 6);
      }
      ctx.fillStyle = '#1e1b4b';
    }

    // Rooftop stage
    const floor = ctx.createLinearGradient(0, 186, 0, H);
    floor.addColorStop(0, '#312e81');
    floor.addColorStop(1, '#0f0a1f');
    ctx.fillStyle = floor; ctx.fillRect(-10, 186, W + 20, H);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.fillRect(-10, 186, W + 20, 4);
    // Perspective floor lines
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.25)'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath(); ctx.moveTo(320, 186); ctx.lineTo(i * 110 - 30, H); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-10, 212); ctx.lineTo(W + 10, 212); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 232); ctx.lineTo(W + 10, 232); ctx.stroke();

    // Lanterns
    for (const lx of [70, 570]) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.ellipse(lx, 74, 14, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.ellipse(lx, 74, 6, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.15)';
      ctx.beginPath(); ctx.arc(lx, 74, 34, 0, Math.PI * 2); ctx.fill();
    }

    // Fighters
    const i1 = Math.max(0, FIGHTERS.indexOf(this._p1));
    const i2 = Math.max(0, FIGHTERS.indexOf(this._p2));
    const c1 = COLORS[i1 % COLORS.length];
    const c2 = COLORS[i2 % COLORS.length];
    this._drawFighter(ctx, 190, 1, c1, this._anim1, this._p1Move);
    this._drawFighter(ctx, 450, -1, c2, this._anim2, this._p2Move);

    // Hit flash
    if (this._anim1 > 5) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(450, 120, 26, 0, Math.PI * 2); ctx.fill();
    }
    if (this._anim2 > 5) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(190, 120, 26, 0, Math.PI * 2); ctx.fill();
    }

    // Particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  render() {
    const fighting = this._status === 'fighting';
    const winner = this._wins1 > this._wins2 ? this._p1 : this._p2;
    return html`
      <div class="wrap">
        <div class="top">
          <strong>🥊 LUX Arcade</strong>
          <div class="hud">
            ${['1P', '2P'].map((m) => html`
              <button class="chip ${this._mode === m ? 'on' : ''}" @click=${() => this._setMode(m)}>${m}</button>
            `)}
            <button class="mute" title="Mute sound" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
          </div>
        </div>
        <div class="health">
          <div class="fighter">
            <div class="fname"><span>${this._p1}</span><span>${'●'.repeat(this._wins1)}${'○'.repeat(Math.max(0, 2 - this._wins1))} ${this._hp1}</span></div>
            <div class="hpbar hp1"><div style="width:${this._hp1}%"></div></div>
          </div>
          <div style="font-size:10px;color:#facc15;font-weight:800;">R${this._round}</div>
          <div class="fighter">
            <div class="fname"><span>${this._hp2} ${'○'.repeat(Math.max(0, 2 - this._wins2))}${'●'.repeat(this._wins2)}</span><span>${this._p2}</span></div>
            <div class="hpbar hp2"><div style="width:${this._hp2}%"></div></div>
          </div>
        </div>
        <div class="stage">
          <canvas width="640" height="250"></canvas>
          ${this._status === 'roundover' ? html`
            <div class="overlay">
              <h3>ROUND ${this._round} OVER</h3>
              <p>${this._wins1 > this._wins2 || this._wins2 === 0 ? '' : ''}${this._log}</p>
              <p>Score: ${this._p1} ${this._wins1} — ${this._wins2} ${this._p2}</p>
              <button class="btn" @click=${() => this._nextRound()}>Next Round (Enter)</button>
            </div>
          ` : ''}
          ${this._status === 'matchover' ? html`
            <div class="overlay">
              <div style="font-size:30px;">🏆</div>
              <h3>${winner} WINS!</h3>
              <p>Final score: ${this._wins1} — ${this._wins2} • Best of 3</p>
              <button class="btn" @click=${() => this._reset(true)}>Rematch (Enter)</button>
            </div>
          ` : ''}
        </div>
        <div class="log">${this._log}</div>
        <div class="moves">
          <button class="move p1" ?disabled=${!fighting} @click=${() => this._attack(1, 'punch')}>P1 Punch<small>(A) · 10 dmg</small></button>
          <button class="move p1b" ?disabled=${!fighting} @click=${() => this._attack(1, 'kick')}>P1 Kick<small>(S) · 14 dmg</small></button>
          <button class="move p1c" ?disabled=${!fighting} @click=${() => this._attack(1, 'special')}>P1 Special<small>(D) · 22 dmg</small></button>
          ${this._mode === '2P' ? html`
            <button class="move p2" ?disabled=${!fighting} @click=${() => this._attack(2, 'punch')}>P2 Punch<small>(J) · 10 dmg</small></button>
            <button class="move p2b" ?disabled=${!fighting} @click=${() => this._attack(2, 'kick')}>P2 Kick<small>(K) · 14 dmg</small></button>
            <button class="move p2c" ?disabled=${!fighting} @click=${() => this._attack(2, 'special')}>P2 Special<small>(L) · 22 dmg</small></button>
          ` : ''}
          <button class="restart" @click=${() => this._reset(true)}>↺ Restart</button>
        </div>
        <div class="picker">
          <span class="plabel">P1</span>
          ${FIGHTERS.map((f) => html`
            <button class="fchip ${f === this._p1 ? 'on' : ''}" @click=${() => this._pick(f, 1)}>${f}</button>
          `)}
        </div>
        ${this._mode === '2P' ? html`
          <div class="picker">
            <span class="plabel">P2</span>
            ${FIGHTERS.map((f) => html`
              <button class="fchip ${f === this._p2 ? 'on' : ''}" @click=${() => this._pick(f, 2)}>${f}</button>
            `)}
          </div>
        ` : html`<div class="hint">1P opponent: <b>${this._p2}</b> (CPU counterattacks after each of your moves). Switch to 2P to pick P2's fighter.</div>`}
        <div class="hint">
          <b>How to play:</b> Best of 3 rounds. Click a move or use the keyboard —
          P1: <b>A</b> Punch · <b>S</b> Kick · <b>D</b> Special${this._mode === '2P' ? html` · P2: <b>J</b> Punch · <b>K</b> Kick · <b>L</b> Special` : html` (CPU fights back)`}.
          Deplete the opponent's HP to win a round; win 2 rounds to take the match. Enter advances rounds / rematches.
        </div>
        <aiux-credit author="Krishan N." url="https://www.linkedin.com/posts/krishan-navas_servicenow-aiux-lux-ugcPost-7522000307992854528-rH51/"></aiux-credit>
      </div>
    `;
  }
}

function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
