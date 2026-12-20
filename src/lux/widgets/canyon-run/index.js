import "../../components/credit-footer.js";
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

function scopeCss(text, prefix) {
  let out = '';
  let i = 0;
  while (i < text.length) {
    let j = i;
    while (j < text.length && text[j] !== '{' && text[j] !== '}') j++;
    if (j >= text.length) { out += text.slice(i); break; }
    if (text[j] === '}') { out += text.slice(i, j + 1); i = j + 1; continue; }
    const prelude = text.slice(i, j).trim();
    if (prelude.startsWith('@keyframes')) {
      let depth = 0, k = j;
      for (; k < text.length; k++) {
        if (text[k] === '{') depth++;
        else if (text[k] === '}') { depth--; if (depth === 0) break; }
      }
      out += text.slice(i, k + 1);
      i = k + 1;
      continue;
    }
    if (prelude.startsWith('@')) { out += `${prelude} {`; i = j + 1; continue; }
    if (!prelude) { out += '{'; i = j + 1; continue; }
    const sels = prelude.split(',').map((s) => {
      s = s.trim();
      return s === ':host' ? `.${prefix}` : `.${prefix} ${s}`;
    }).join(', ');
    out += `${sels} {`;
    i = j + 1;
    const k = text.indexOf('}', i);
    if (k === -1) { out += text.slice(i); break; }
    out += text.slice(i, k + 1);
    i = k + 1;
  }
  return out;
}

const W = 420;
const H = 180;
const GROUND = 148;
const PLAYER_X = 50;

@customElement('aiux-canyon-run')
@name('Canyon Run 2.0')
@description('Sonic+Contra 2.5D canyon runner with parallax art, jump and Solar Laser, a firing Leviathan boss, lives, Web Audio SFX, and autopilot.')
export default class CanyonRunWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _bossHp: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _autopilot: { type: Boolean, state: true },
    _over: { type: Object, state: true },
    _running: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };
  static _css = `
    :host { display: block; }
    .wrap {
      max-width: 460px; margin: 0 auto; padding: 14px; border-radius: 16px;
      background: linear-gradient(180deg, #1e1033 0%, #140c1c 60%, #0b0714 100%);
      border: 1px solid #6b21a8; color: #f3e8ff; font-family: system-ui, sans-serif;
      box-shadow: 0 12px 34px rgba(88,28,135,.4);
    }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
    .title { font-size: 14px; font-weight: 800; letter-spacing: .3px; }
    .hud { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 11px; margin-bottom: 6px; }
    .hud .stat { background: rgba(15,23,42,.6); border: 1px solid #4c1d95; border-radius: 999px; padding: 2px 8px; }
    .hud .stat b { color: #fde047; }
    .boss-row { display: flex; align-items: center; gap: 8px; font-size: 10px; margin-bottom: 8px; color: #c4b5fd; }
    .boss-bar { flex: 1; height: 8px; border-radius: 99px; background: #1e1b4b; border: 1px solid #4c1d95; overflow: hidden; }
    .boss-fill { height: 100%; background: linear-gradient(90deg, #a855f7, #f472b6); transition: width .12s linear; box-shadow: 0 0 8px rgba(244,114,182,.7); }
    .boss-fill.low { background: linear-gradient(90deg, #f97316, #ef4444); }
    .stage { position: relative; border-radius: 10px; overflow: hidden; border: 1px solid #581c87; box-shadow: inset 0 0 20px rgba(0,0,0,.55); }
    canvas { width: 100%; height: auto; display: block; background: #160b2e; }
    .overlay {
      position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 7px; text-align: center; background: rgba(11,7,20,.78); backdrop-filter: blur(2px); padding: 12px;
    }
    .overlay h3 { margin: 0; font-size: 20px; letter-spacing: 1.5px; }
    .overlay p { margin: 0; font-size: 12px; color: #e9d5ff; }
    .btn { border: 0; border-radius: 8px; padding: 8px 14px; font-family: inherit; font-weight: 800; font-size: 12px; cursor: pointer; }
    .btn-cyan { background: #38bdf8; color: #082f49; }
    .btn-yellow { background: #facc15; color: #1c1917; }
    .btn-ghost { background: #1e293b; color: #e2e8f0; border: 1px solid #475569; }
    .icon-btn { border: 1px solid #4c1d95; background: #2e1065; color: #f3e8ff; border-radius: 7px; padding: 4px 8px; cursor: pointer; font-size: 12px; }
    .controls { display: flex; justify-content: center; gap: 7px; margin-top: 10px; flex-wrap: wrap; }
    .ctrl { padding: 8px 13px; border-radius: 8px; border: 1px solid #4c1d95; background: #1e1b4b; color: #f8fafc; font-family: inherit; font-weight: 700; font-size: 12px; cursor: pointer; transition: transform .07s; }
    .ctrl:active { transform: scale(.95); }
    .ctrl.laser { background: linear-gradient(180deg, #fde047, #eab308); border-color: #fef08a; color: #1c1917; }
    .ctrl.auto.on { background: #16a34a; border-color: #4ade80; color: #f0fdf4; }
    .keys { text-align: center; font-size: 9px; color: #a78bfa; margin-top: 8px; line-height: 1.5; }
  `;

  constructor() {
    super();
    this._autopilot = false;
    this._muted = isMuted();
    this._stars = Array.from({ length: 34 }, () => ({ x: Math.random() * W, y: Math.random() * 90, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6 }));
    this._onKey = (e) => this._handleKey(e);
    this._resetState();
  }

  _resetState() {
    this._score = 0;
    this._bossHp = 100;
    this._lives = 3;
    this._over = null;
    this._running = true;
    this._py = GROUND;
    this._vy = 0;
    this._obs = [];
    this._lasers = [];
    this._orbs = [];
    this._particles = [];
    this._t = 0;
    this._invuln = 0;
    this._laserCd = 0;
    this._bossFlash = 0;
    this._shake = 0;
    this._nextObsT = 55;
    this._nextOrbT = 170;
    this._scoreTimer = 0;
    this._autoLaser = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') window.addEventListener('keydown', this._onKey);
    cancelAnimationFrame(this._raf);
    this._last = null;
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKey);
    cancelAnimationFrame(this._raf);
  }

  _play(type) {
    if (this._muted) return;
    playSfx(type);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _restart() {
    this._resetState();
    this._play('blip');
  }

  _handleKey(e) {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (this._over) {
      if (k === ' ' || k === 'enter' || k === 'r') { e.preventDefault(); this._restart(); }
      return;
    }
    if (k === ' ' || k === 'arrowup' || k === 'w') {
      e.preventDefault();
      if (!e.repeat) this._jump();
    } else if (k === 'f' || k === 'enter') {
      e.preventDefault();
      this._laser();
    } else if (k === 'a') {
      e.preventDefault();
      this._autopilot = !this._autopilot;
      this._play('blip');
    } else if (k === 'r') {
      e.preventDefault();
      this._restart();
    }
  }

  _jump() {
    if (!this._running || this._over) return;
    if (this._py >= GROUND - 1) {
      this._vy = -8.8;
      this._play('blip');
      this._burst(PLAYER_X + 10, GROUND, '#94a3b8', 4);
    }
  }

  _laser() {
    if (!this._running || this._over || this._laserCd > 0) return;
    this._lasers.push({ x: 74, y: this._py - 16 });
    this._laserCd = 11;
    this._play('shoot');
  }

  _burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.6;
      this._particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 0.5, life: 1, color });
    }
  }

  _hurt() {
    if (this._invuln > 0 || this._over) return;
    this._lives -= 1;
    this._invuln = 90;
    this._shake = 12;
    this._burst(PLAYER_X + 10, this._py - 12, '#38bdf8', 14);
    this._play('hit');
    if (this._lives <= 0) {
      this._lives = 0;
      this._over = 'lost';
      this._running = false;
      this._play('gameover');
    }
  }

  _win() {
    if (this._over) return;
    this._over = 'won';
    this._running = false;
    this._score += 500;
    this._bossHp = 0;
    this._burst(365, 78, '#f472b6', 28);
    this._play('win');
  }

  _update(dt) {
    this._t += dt;
    if (this._laserCd > 0) this._laserCd = Math.max(0, this._laserCd - dt);
    if (this._invuln > 0) this._invuln = Math.max(0, this._invuln - dt);
    if (this._bossFlash > 0) this._bossFlash = Math.max(0, this._bossFlash - dt);
    if (this._shake > 0) this._shake = Math.max(0, this._shake - dt);

    if (this._t >= this._nextObsT) {
      this._obs.push({ x: W + 10, w: 18, h: 24 });
      this._nextObsT = this._t + 64 + Math.random() * 36;
    }
    if (this._t >= this._nextOrbT && this._bossHp > 0) {
      const fast = this._bossHp <= 50;
      this._orbs.push({ x: 338, y: Math.random() < 0.55 ? 122 : 132, phase: Math.random() * 6 });
      this._nextOrbT = this._t + (fast ? 66 : 96) + Math.random() * 34;
      this._play('shoot');
    }

    if (this._autopilot) {
      const onGround = this._py >= GROUND - 0.5;
      const danger = this._obs.some((o) => o.x > 30 && o.x < 112)
        || this._orbs.some((o) => o.x > 34 && o.x < 116);
      if (danger && onGround) this._jump();
      this._autoLaser += dt;
      if (this._autoLaser >= 15) { this._autoLaser = 0; this._laser(); }
    }

    this._vy += 0.55 * dt;
    this._py += this._vy * dt;
    if (this._py >= GROUND) { this._py = GROUND; this._vy = 0; }

    this._obs = this._obs.map((o) => ({ ...o, x: o.x - 4.2 * dt })).filter((o) => o.x > -30);
    this._lasers = this._lasers.map((l) => ({ ...l, x: l.x + 9 * dt })).filter((l) => l.x < W + 20);
    this._orbs = this._orbs.map((o) => ({ ...o, x: o.x - 3.0 * dt })).filter((o) => o.x > -20);
    this._particles = this._particles
      .map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, vy: p.vy + 0.06 * dt, life: p.life - 0.035 * dt }))
      .filter((p) => p.life > 0);

    // Laser hits Leviathan
    const bossTop = 32;
    const bossBottom = 134;
    const remainingLasers = [];
    for (const l of this._lasers) {
      let consumed = false;
      if (this._bossHp > 0 && l.x + 16 >= 338 && l.y >= bossTop && l.y <= bossBottom) {
        this._bossHp = Math.max(0, this._bossHp - 5);
        this._score += 50;
        this._bossFlash = 8;
        this._shake = Math.max(this._shake, 3);
        this._burst(l.x + 14, l.y, '#f472b6', 6);
        this._play('score');
        consumed = true;
        if (this._bossHp <= 0) this._win();
      }
      if (!consumed) {
        for (const o of this._orbs) {
          if (o.dead) continue;
          if (l.x + 16 > o.x - 6 && l.x < o.x + 6 && Math.abs(l.y - o.y) < 10) {
            o.dead = true;
            consumed = true;
            this._score += 25;
            this._burst(o.x, o.y, '#fb923c', 8);
            this._play('blip');
            break;
          }
        }
      }
      if (!consumed) remainingLasers.push(l);
    }
    this._lasers = remainingLasers;
    this._orbs = this._orbs.filter((o) => !o.dead);

    // Obstacle collisions
    const playerRect = () => ({ x: PLAYER_X, y: this._py - 24, w: 22, h: 24 });
    const hitObs = this._obs.find((o) => o.x < PLAYER_X + 22 && o.x + o.w > PLAYER_X && this._py > GROUND - 24);
    if (hitObs) {
      this._obs = this._obs.filter((o) => o !== hitObs);
      this._hurt();
    }
    const pr = playerRect();
    const hitOrb = this._orbs.find((o) => o.x + 6 > pr.x && o.x - 6 < pr.x + pr.w && o.y + 6 > pr.y && o.y - 6 < pr.y + pr.h);
    if (hitOrb) {
      this._orbs = this._orbs.filter((o) => o !== hitOrb);
      this._hurt();
    }

    this._scoreTimer += dt;
    if (this._scoreTimer >= 10) {
      this._scoreTimer -= 10;
      if (this._running) this._score += 5;
    }
  }

  _loop(ts) {
    const cv = this.renderRoot?.querySelector('canvas');
    if (cv) {
      const ctx = cv.getContext('2d');
      const dt = this._last == null ? 1 : Math.min(2.5, Math.max(0.2, (ts - this._last) / 16.667));
      this._last = ts;
      if (this._running && !this._over) this._update(dt);
      this._draw(ctx);
    }
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  _draw(ctx) {
    const t = this._t;
    ctx.save();
    if (this._shake > 0) ctx.translate((Math.random() - 0.5) * this._shake * 0.6, (Math.random() - 0.5) * this._shake * 0.4);

    // Sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#160b2e');
    sky.addColorStop(0.55, '#4c1d95');
    sky.addColorStop(0.82, '#c2410c');
    sky.addColorStop(1, '#3b0764');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (const s of this._stars) {
      ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 0.03 + s.p));
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Sun glow
    const sun = ctx.createRadialGradient(300, 74, 4, 300, 74, 52);
    sun.addColorStop(0, 'rgba(253,224,71,.95)');
    sun.addColorStop(0.35, 'rgba(251,146,60,.65)');
    sun.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = sun;
    ctx.beginPath(); ctx.arc(300, 74, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(300, 74, 18, 0, Math.PI * 2); ctx.fill();

    // Far mesas (slow parallax)
    this._drawMesas(ctx, t * 0.35, 126, '#2e1065', 34, 120);
    this._drawMesas(ctx, t * 0.9, 140, '#4c1d95', 46, 165);

    // Ground
    const grd = ctx.createLinearGradient(0, GROUND, 0, H);
    grd.addColorStop(0, '#9a3412');
    grd.addColorStop(0.35, '#7c2d12');
    grd.addColorStop(1, '#1e1033');
    ctx.fillStyle = grd;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#fb923c';
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, GROUND, W, 2);
    ctx.globalAlpha = 1;
    // Moving ground texture
    ctx.fillStyle = 'rgba(254,215,170,.25)';
    for (let i = 0; i < 12; i++) {
      const gx = ((i * 46 - (t * 4.2)) % (W + 46) + (W + 46)) % (W + 46) - 46;
      ctx.fillRect(gx, GROUND + 10 + (i % 3) * 8, 14, 2);
    }

    // Leviathan boss
    if (this._bossHp > 0) this._drawBoss(ctx, t);

    // Obstacles (crystal spikes)
    for (const o of this._obs) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(o.x, GROUND);
      ctx.lineTo(o.x + o.w / 2, GROUND - o.h);
      ctx.lineTo(o.x + o.w, GROUND);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.moveTo(o.x + 4, GROUND);
      ctx.lineTo(o.x + o.w / 2, GROUND - o.h + 4);
      ctx.lineTo(o.x + o.w / 2, GROUND);
      ctx.closePath(); ctx.fill();
    }

    // Boss energy orbs
    for (const o of this._orbs) {
      const pulse = 1 + Math.sin(t * 0.3 + o.phase) * 0.18;
      const og = ctx.createRadialGradient(o.x, o.y, 1, o.x, o.y, 12 * pulse);
      og.addColorStop(0, '#fff7ed');
      og.addColorStop(0.35, '#fb923c');
      og.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(o.x, o.y, 12 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fdba74';
      ctx.beginPath(); ctx.arc(o.x, o.y, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // Solar lasers
    for (const l of this._lasers) {
      ctx.fillStyle = 'rgba(253,224,71,.28)';
      ctx.fillRect(l.x - 8, l.y - 3, 28, 10);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(l.x, l.y, 17, 4);
      ctx.fillStyle = '#fff7ed';
      ctx.fillRect(l.x + 8, l.y + 1, 9, 2);
    }

    // Particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;

    // Player runner
    const blink = this._invuln > 0 && Math.floor(t / 4) % 2 === 0;
    if (!blink) this._drawRunner(ctx, t);

    ctx.restore();
  }

  _drawMesas(ctx, offset, baseY, color, amp, span) {
    ctx.fillStyle = color;
    for (let i = 0; i < 8; i++) {
      const raw = i * span - (offset % (span * 8));
      const x = ((raw % (span * 8)) + span * 8) % (span * 8) - span;
      const h = amp + ((i * 37) % 26);
      const top = 54 + ((i * 23) % 28);
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x + 16, baseY - h);
      ctx.lineTo(x + 16 + top, baseY - h);
      ctx.lineTo(x + 34 + top, baseY);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawBoss(ctx, t) {
    const by = 78 + Math.sin(t * 0.05) * 14;
    const flash = this._bossFlash > 0;
    ctx.save();
    ctx.translate(366, by);
    // Body coils behind head
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = flash ? '#fef08a' : (i % 2 ? '#4c1d95' : '#5b21b6');
      ctx.beginPath();
      ctx.arc(16 + i * 16, Math.sin(t * 0.06 + i) * 9, 20 - i * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fins
    ctx.fillStyle = flash ? '#fde047' : '#2dd4bf';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(20 + i * 17, Math.sin(t * 0.06 + i) * 9 - 14);
      ctx.lineTo(28 + i * 17, Math.sin(t * 0.06 + i) * 9 - 30);
      ctx.lineTo(34 + i * 17, Math.sin(t * 0.06 + i) * 9 - 12);
      ctx.closePath(); ctx.fill();
    }
    // Head
    ctx.fillStyle = flash ? '#fef08a' : '#7c3aed';
    ctx.beginPath();
    ctx.moveTo(-30, -20);
    ctx.quadraticCurveTo(4, -30, 22, -12);
    ctx.lineTo(18, 16);
    ctx.quadraticCurveTo(-6, 30, -30, 18);
    ctx.closePath();
    ctx.fill();
    // Jaw
    ctx.fillStyle = flash ? '#fde047' : '#4c1d95';
    ctx.beginPath();
    ctx.moveTo(-30, 6);
    ctx.lineTo(6, 8);
    ctx.lineTo(-4, 22);
    ctx.lineTo(-30, 18);
    ctx.closePath(); ctx.fill();
    // Teeth
    ctx.fillStyle = '#fef9c3';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-24 + i * 8, 7);
      ctx.lineTo(-20 + i * 8, 14);
      ctx.lineTo(-16 + i * 8, 7);
      ctx.closePath(); ctx.fill();
    }
    // Eye and horn
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(4, -8, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(3, -8, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#fde047' : '#2dd4bf';
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.lineTo(-28, -40);
    ctx.lineTo(-6, -26);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  _drawRunner(ctx, t) {
    const px = PLAYER_X;
    const py = this._py;
    const grounded = py >= GROUND - 0.5;
    const stride = grounded ? Math.sin(t * 0.55) * 6 : -4;
    ctx.save();
    ctx.translate(px, py);
    // Scarf
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, -18);
    ctx.quadraticCurveTo(-10 - Math.sin(t * 0.4) * 3, -22, -18, -15);
    ctx.stroke();
    // Legs
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -6); ctx.lineTo(4 + stride, 0);
    ctx.moveTo(12, -6); ctx.lineTo(16 - stride, 0);
    ctx.stroke();
    // Body
    const body = ctx.createLinearGradient(0, -22, 0, -4);
    body.addColorStop(0, '#7dd3fc');
    body.addColorStop(1, '#0284c7');
    ctx.fillStyle = body;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(2, -22, 16, 18, 5);
    else ctx.rect(2, -22, 16, 18);
    ctx.fill();
    // Head
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.arc(11, -27, 7, 0, Math.PI * 2); ctx.fill();
    // Visor
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(9, -30, 9, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(12, -29, 4, 2);
    ctx.restore();
  }

  render() {
    const hpLow = this._bossHp <= 30;
    return html`
      <div class="cr">
      <style>${STYLES}</style>
      <div class="wrap">
        <div class="head">
          <div class="title">🏜️ Canyon Run 2.0</div>
          <div style="display:flex;gap:5px;">
            <button class="icon-btn" title="Mute" aria-label="Mute" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
            <button class="icon-btn" title="Reset" @click=${() => this._restart()}>↺ Reset</button>
          </div>
        </div>
        <div class="hud">
          <span class="stat">Score <b>${this._score}</b></span>
          <span class="stat">${'❤️'.repeat(this._lives) || '💀'}</span>
          <span class="stat">Boss <b>${this._bossHp}%</b></span>
        </div>
        <div class="boss-row">
          <span>🐉 LEVIATHAN</span>
          <div class="boss-bar"><div class="boss-fill ${hpLow ? 'low' : ''}" style="width:${this._bossHp}%"></div></div>
          <span>${this._bossHp > 0 ? 'BOSS' : 'DOWN'}</span>
        </div>
        <div class="stage">
          <canvas width=${W} height=${H}></canvas>
          ${this._over ? html`
            <div class="overlay">
              <h3 style="color:${this._over === 'won' ? '#fde047' : '#f87171'};text-shadow:0 0 14px ${this._over === 'won' ? '#facc15' : '#ef4444'};">${this._over === 'won' ? 'LEVIATHAN DEFEATED!' : 'GAME OVER'}</h3>
              <p>${this._over === 'won' ? 'The canyon is safe. Boss defeated!' : 'The canyon claimed another runner.'}</p>
              <p>Final score: <strong style="color:#fde047;">${this._score}</strong></p>
              <button class="btn btn-cyan" @click=${() => this._restart()}>Play Again</button>
            </div>
          ` : ''}
        </div>
        <div class="controls">
          <button class="ctrl" @click=${() => this._jump()}>⤒ Jump</button>
          <button class="ctrl laser" @click=${() => this._laser()}>☀ Solar Laser</button>
          <button class="ctrl auto ${this._autopilot ? 'on' : ''}" @click=${() => { this._autopilot = !this._autopilot; this._play('blip'); }}>Autopilot: ${this._autopilot ? 'ON' : 'OFF'}</button>
        </div>
        <div class="keys">KEYS: Space / ↑ jump · F or Enter fire Solar Laser · A autopilot · R restart</div>
        <aiux-credit author="Riduan Zaini" url="https://www.linkedin.com/posts/riduanzaini_servicenow-lux-aiux-ugcPost-7537827041308520448-gT5O/"></aiux-credit>
      </div>
      </div>
    `;
  }
}

const STYLES = scopeCss(CanyonRunWidget._css, 'cr');
