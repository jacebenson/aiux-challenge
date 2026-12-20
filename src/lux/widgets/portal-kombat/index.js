import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 600;
const H = 260;
const GROUND = 205;
const MIN_X = 52;
const MAX_X = W - 52;
const ROUNDS_TO_WIN = 2;

const MOVES = {
  punch: { range: 74, dmg: 9, cd: 0.30, anim: 0.22, label: 'Ice Punch' },
  kick: { range: 98, dmg: 14, cd: 0.55, anim: 0.32, label: 'Freeze Kick' },
  blast: { range: 999, dmg: 11, cd: 1.3, anim: 0.3, label: 'Ice Blast' },
  laser: { range: 999, dmg: 12, cd: 1.2, anim: 0.3, label: 'Laser Strike' },
};

@customElement('aiux-portal-kombat')
@name('Portal Kombat')
@description('2D arena fighter with 1P/2P mode toggle, health bars, ranged portals, blocking, and punch/kick controls.')
export default class PortalKombatWidget extends AIUXWidgetElement {
  static properties = {
    _mode: { type: String, state: true },
    _p1Hp: { type: Number, state: true },
    _p2Hp: { type: Number, state: true },
    _phase: { type: String, state: true },
    _round: { type: Number, state: true },
    _p1Wins: { type: Number, state: true },
    _p2Wins: { type: Number, state: true },
    _log: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._mode = typeof localStorage !== 'undefined' ? localStorage.getItem('jsn_pk_mode') || '1P' : '1P';
    this._muted = isMuted();
    this._copied = false;
    this._timers = [];
    this._raf = null;
    this._last = 0;
    this._held = {};
    this._particles = [];
    this._texts = [];
    this._shots = [];
    this._shake = 0;
    this._announce = '';
    this._announceUntil = 0;
    this._roundWinner = 1;
    this._initFighters();
    this._round = 1;
    this._p1Wins = 0;
    this._p2Wins = 0;
    this._phase = 'fight';
    this._syncHp();
    this._log = 'FIGHT! Step in range and strike.';
    this._onKey = (e) => this._handleKey(e);
  }

  _initFighters() {
    this._p1 = { x: 190, facing: 1, hp: 100, cd: 0, anim: 0, move: '', hit: 0, blocking: false, wins: 0 };
    this._p2 = { x: 410, facing: -1, hp: 100, cd: 0, anim: 0, move: '', hit: 0, blocking: false, wins: 0 };
    this._cpuCd = 0.8;
    this._cpuThink = 0;
    this._cpuBlockUntil = 0;
    this._shots = [];
  }

  _syncHp() {
    this._p1Hp = Math.max(0, Math.round(this._p1.hp));
    this._p2Hp = Math.max(0, Math.round(this._p2.hp));
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKey);
      window.addEventListener('keyup', this._onKey);
      this._last = 0;
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKey);
      window.removeEventListener('keyup', this._onKey);
    }
    cancelAnimationFrame(this._raf);
    this._clearTimers();
  }

  _later(fn, ms) {
    const t = setTimeout(() => {
      this._timers = this._timers.filter((x) => x !== t);
      fn();
    }, ms);
    this._timers.push(t);
    return t;
  }

  _clearTimers() {
    this._timers.forEach((t) => clearTimeout(t));
    this._timers = [];
  }

  _handleKey(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    const down = e.type === 'keydown';
    const code = e.code;
    const tracked = ['KeyA', 'KeyD', 'KeyS', 'KeyF', 'KeyG', 'ShiftLeft', 'ShiftRight', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'KeyJ', 'KeyK', 'KeyL', 'KeyR'];
    if (!tracked.includes(code)) return;
    if (down) e.preventDefault();
    this._held[code] = down;
    if (!down) return;
    if (code === 'KeyR') { this._reset(); return; }
    if (this._phase !== 'fight' || e.repeat) return;
    if (code === 'KeyS') this._doAttack(1, 'punch');
    if (code === 'KeyF') this._doAttack(1, 'kick');
    if (code === 'KeyG') this._doAttack(1, 'blast');
    if (this._mode === '2P') {
      if (code === 'KeyJ') this._doAttack(2, 'punch');
      if (code === 'KeyK') this._doAttack(2, 'kick');
      if (code === 'KeyL') this._doAttack(2, 'laser');
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _setMode(mode) {
    if (this._mode === mode) return;
    this._mode = mode;
    try { localStorage.setItem('jsn_pk_mode', mode); } catch {}
    this._reset();
  }

  _reset() {
    this._clearTimers();
    this._initFighters();
    this._particles = [];
    this._texts = [];
    this._shake = 0;
    this._round = 1;
    this._p1Wins = 0;
    this._p2Wins = 0;
    this._phase = 'fight';
    this._p1.wins = 0;
    this._p2.wins = 0;
    this._syncHp();
    this._announceRound();
    this._log = this._mode === '1P'
      ? 'FIGHT! A/D move · S punch · F kick · G Ice Blast · Shift block'
      : 'FIGHT! P1: A/D · S/F/G · Shift block — P2: ←/→ · J/K/L · ↓ block';
    playSfx('blip');
  }

  _announceRound() {
    this._announce = this._round >= ROUNDS_TO_WIN ? 'FINAL ROUND — FIGHT!' : `ROUND ${this._round} — FIGHT!`;
    this._announceUntil = 1.1;
  }

  _hitFx(x, y, color, amount) {
    for (let i = 0; i < Math.min(14, 6 + amount); i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 220;
      this._particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.45, max: 0.45, color, size: 2 + Math.random() * 3 });
    }
    this._shake = Math.min(10, this._shake + 4 + amount * 0.25);
  }

  _damage(target, owner, moveLabel, dmg) {
    const t = target === 1 ? this._p1 : this._p2;
    const o = owner === 1 ? this._p1 : this._p2;
    if (this._phase !== 'fight' || t.hp <= 0) return;
    const blocked = t.blocking && (o.x - t.x) * t.facing > 0;
    const final = blocked ? Math.max(1, Math.round(dmg * 0.25)) : dmg;
    t.hp = Math.max(0, t.hp - final);
    t.hit = 0.22;
    t.anim = 0;
    const push = blocked ? 8 : 24 + final;
    const dirAway = t.x >= o.x ? 1 : -1;
    t.x = Math.max(MIN_X, Math.min(MAX_X, t.x + dirAway * push));
    this._hitFx(t.x - dirAway * 12, GROUND - 58, blocked ? '#93c5fd' : owner === 1 ? '#7dd3fc' : '#fca5a5', final);
    this._texts.push({ x: t.x, y: GROUND - 86, text: blocked ? `BLOCK -${final}` : `-${final}`, life: 0.75, color: blocked ? '#93c5fd' : '#fef08a' });
    playSfx(blocked ? 'blip' : 'hit');
    const tName = target === 1 ? 'Sub-Zero' : 'Kano';
    const oName = owner === 1 ? 'Sub-Zero' : 'Kano';
    this._log = blocked ? `${tName} blocks! (-${final})` : `${oName} lands ${moveLabel}! (-${final})`;
    this._syncHp();
    if (t.hp <= 0) this._endRound(owner);
  }

  _doAttack(who, moveId) {
    if (this._phase !== 'fight') return;
    const f = who === 1 ? this._p1 : this._p2;
    const opp = who === 1 ? this._p2 : this._p1;
    if (f.hp <= 0 || f.cd > 0 || f.blocking) return;
    const mv = MOVES[moveId];
    f.cd = mv.cd;
    f.anim = mv.anim;
    f.move = moveId;
    const dist = Math.abs(opp.x - f.x);
    if (moveId === 'blast' || moveId === 'laser') {
      this._shots.push({ x: f.x + f.facing * 34, y: GROUND - 62, vx: f.facing * 430, owner: who, dmg: mv.dmg, anim: 0, color: who === 1 ? '#38bdf8' : '#fb7185' });
      playSfx('shoot');
      if (who === 1) this._log = 'Sub-Zero fires an Ice Blast!';
      return;
    }
    if (dist > mv.range + 6) {
      playSfx('blip');
      if (who === 1) this._log = `${mv.label} missed — get closer! (${Math.round(dist)}px away)`;
      return;
    }
    playSfx('shoot');
    this._damage(who === 1 ? 2 : 1, who, mv.label, mv.dmg);
  }

  _endRound(winner) {
    if (this._phase !== 'fight') return;
    this._phase = 'round';
    this._roundWinner = winner;
    if (winner === 1) this._p1Wins += 1;
    else this._p2Wins += 1;
    this._p1.wins = this._p1Wins;
    this._p2.wins = this._p2Wins;
    this._announce = 'K.O.!';
    this._announceUntil = 99;
    this._held = {};
    this._p1.blocking = false;
    this._p2.blocking = false;
    const matchOver = this._p1Wins >= ROUNDS_TO_WIN || this._p2Wins >= ROUNDS_TO_WIN;
    playSfx(winner === 1 ? 'win' : 'gameover');
    this._log = winner === 1 ? `K.O.! Sub-Zero takes round ${this._round}.` : `K.O.! Kano takes round ${this._round}.`;
    this._later(() => {
      if (matchOver) {
        this._phase = 'over';
        this._log = winner === 1 ? 'MATCH OVER — Sub-Zero wins!' : 'MATCH OVER — Kano wins!';
      } else {
        const r = this._round + 1;
        const p1w = this._p1Wins, p2w = this._p2Wins;
        this._initFighters();
        this._p1Wins = p1w;
        this._p2Wins = p2w;
        this._round = r;
        this._phase = 'fight';
        this._p1.wins = p1w;
        this._p2.wins = p2w;
        this._syncHp();
        this._announceRound();
      }
    }, 1400);
  }

  _share() {
    const won = this._p1Wins > this._p2Wins;
    const txt = `Portal Kombat: Sub-Zero ${this._p1Wins} — ${this._p2Wins} Kano. ${won ? 'Portal Kombat champion! 🥷' : 'Kano takes it! 🤖'}`;
    try {
      if (navigator.share) navigator.share({ title: 'Portal Kombat', text: txt }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    } catch {}
    this._copied = true;
    this._later(() => { this._copied = false; }, 2000);
  }

  _update(dt, time) {
    const p1 = this._p1, p2 = this._p2;
    const mode2p = this._mode === '2P';
    this._announceUntil = Math.max(0, this._announceUntil - dt);
    this._shake *= Math.pow(0.001, dt);
    for (const f of [p1, p2]) {
      f.cd = Math.max(0, f.cd - dt);
      f.anim = Math.max(0, f.anim - dt);
      f.hit = Math.max(0, f.hit - dt);
    }
    if (this._phase === 'fight') {
      const speed = 200;
      let mv = 0;
      if (this._held.KeyA) mv -= 1;
      if (this._held.KeyD) mv += 1;
      p1.blocking = Boolean(this._held.ShiftLeft || this._held.ShiftRight);
      if (p1.blocking) mv *= 0.35;
      p1.x = Math.max(MIN_X, Math.min(MAX_X, p1.x + mv * speed * dt));
      if (mode2p) {
        let mv2 = 0;
        if (this._held.ArrowLeft) mv2 -= 1;
        if (this._held.ArrowRight) mv2 += 1;
        p2.blocking = Boolean(this._held.ArrowDown);
        if (p2.blocking) mv2 *= 0.35;
        p2.x = Math.max(MIN_X, Math.min(MAX_X, p2.x + mv2 * speed * dt));
      } else {
        this._cpuUpdate(dt);
      }
      const minGap = 46;
      if (Math.abs(p1.x - p2.x) < minGap) {
        const push = (minGap - Math.abs(p1.x - p2.x)) / 2;
        const dir = p1.x <= p2.x ? 1 : -1;
        p1.x = Math.max(MIN_X, Math.min(MAX_X, p1.x - dir * push));
        p2.x = Math.max(MIN_X, Math.min(MAX_X, p2.x + dir * push));
      }
      p1.facing = p1.x <= p2.x ? 1 : -1;
      p2.facing = p2.x <= p1.x ? 1 : -1;
    } else {
      p1.blocking = false;
      p2.blocking = false;
    }

    for (let i = this._shots.length - 1; i >= 0; i--) {
      const s = this._shots[i];
      s.x += s.vx * dt;
      s.anim += dt;
      const target = s.owner === 1 ? this._p2 : this._p1;
      if (s.anim > 0.05 && Math.abs(s.x - target.x) < 24 && target.hp > 0 && this._phase === 'fight') {
        this._shots.splice(i, 1);
        this._damage(s.owner === 1 ? 2 : 1, s.owner, s.owner === 1 ? 'Ice Blast' : 'Laser Strike', s.dmg);
        continue;
      }
      if (s.x < -30 || s.x > W + 30) this._shots.splice(i, 1);
    }

    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 520 * dt;
      if (p.life <= 0) this._particles.splice(i, 1);
    }
    for (let i = this._texts.length - 1; i >= 0; i--) {
      const t = this._texts[i];
      t.life -= dt;
      t.y -= 34 * dt;
      if (t.life <= 0) this._texts.splice(i, 1);
    }
  }

  _cpuUpdate(dt) {
    const cpu = this._p2, pl = this._p1;
    this._cpuCd = Math.max(0, this._cpuCd - dt);
    this._cpuThink = Math.max(0, this._cpuThink - dt);
    this._cpuBlockUntil = Math.max(0, this._cpuBlockUntil - dt);
    if (cpu.hp <= 0 || pl.hp <= 0) return;
    const dist = Math.abs(pl.x - cpu.x);
    const dir = pl.x < cpu.x ? -1 : 1;
    if (this._cpuThink <= 0) {
      this._cpuThink = 0.25 + Math.random() * 0.35;
      if (dist < 120 && pl.cd > 0.08 && Math.random() < 0.28) this._cpuBlockUntil = 0.35;
    }
    cpu.blocking = this._cpuBlockUntil > 0;
    const desired = cpu.blocking ? 86 : 72;
    let mv = 0;
    if (dist > desired + 10) mv = dir;
    else if (dist < desired - 22) mv = -dir;
    const spd = cpu.blocking ? 70 : 148;
    cpu.x = Math.max(MIN_X, Math.min(MAX_X, cpu.x + mv * spd * dt));
    if (cpu.blocking || this._cpuCd > 0) return;
    if (dist <= 70) {
      this._cpuCd = 0.75 + Math.random() * 0.55;
      if (Math.random() < 0.32 && dist <= MOVES.kick.range) {
        cpu.cd = 0;
        this._doAttack(2, 'kick');
      } else if (dist <= MOVES.punch.range) {
        cpu.cd = 0;
        this._doAttack(2, 'punch');
      }
    } else if (dist > 190 && dist < 420 && Math.random() < 0.035 && cpu.cd <= 0) {
      this._cpuCd = 1.6 + Math.random() * 0.8;
      cpu.cd = 0;
      this._doAttack(2, 'laser');
    }
  }

  _drawFighter(ctx, f, color, accent, isRobot, t) {
    const face = f.facing;
    const bob = Math.sin(t * 5 + (isRobot ? 1.4 : 0)) * 1.4;
    const attacking = f.anim > 0;
    const move = f.move;
    const hit = f.hit > 0;
    ctx.save();
    ctx.translate(f.x, GROUND);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, bob);
    if (hit) ctx.filter = 'brightness(2.4)';
    const body = hit ? '#ffffff' : color;
    // Legs
    ctx.strokeStyle = body;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (attacking && move === 'kick') {
      ctx.moveTo(0, -30);
      ctx.lineTo(face * 8, -16);
      ctx.moveTo(0, -30);
      ctx.lineTo(face * 38, -34);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(face * 32, -34);
      ctx.lineTo(face * 44, -35);
      ctx.stroke();
    } else {
      const stride = Math.sin(t * 7) * 3;
      ctx.moveTo(-5, -30);
      ctx.lineTo(-8 - stride, -2);
      ctx.moveTo(5, -30);
      ctx.lineTo(8 + stride, -2);
      ctx.stroke();
    }
    // Torso
    ctx.fillStyle = body;
    this._roundRect(ctx, -15, -66, 30, 38, 8);
    ctx.fill();
    ctx.fillStyle = accent;
    this._roundRect(ctx, -15, -48, 30, 7, 3);
    ctx.fill();
    ctx.fillStyle = isRobot ? '#fbbf24' : '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, -58, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Arms
    ctx.strokeStyle = body;
    ctx.lineWidth = 8;
    ctx.beginPath();
    if (attacking && move === 'punch') {
      ctx.moveTo(0, -58);
      ctx.lineTo(face * 18, -56);
      ctx.lineTo(face * 40, -58);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(face * 42, -58, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (attacking && (move === 'blast' || move === 'laser')) {
      ctx.moveTo(0, -58);
      ctx.lineTo(face * 20, -62);
      ctx.lineTo(face * 36, -62);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(face * 39, -62, 8 + Math.sin(t * 30) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      const gy = f.blocking ? -46 : -40;
      ctx.moveTo(-2, -58);
      ctx.lineTo(-face * 4 - 8, gy);
      ctx.moveTo(2, -58);
      ctx.lineTo(face * 16, gy - (f.blocking ? 8 : 0));
      ctx.stroke();
    }
    // Head
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, -80, 13, 0, Math.PI * 2);
    ctx.fill();
    if (isRobot) {
      ctx.fillStyle = '#0f172a';
      this._roundRect(ctx, face > 0 ? -1 : -13, -85, 14, 6, 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(face > 0 ? 5 : -8, -83, 5, 2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -92);
      ctx.lineTo(0, -103);
      ctx.stroke();
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.arc(0, -104, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#e0f2fe';
      this._roundRect(ctx, face > 0 ? -1 : -12, -83, 13, 5, 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(face > 0 ? 5 : -8, -82, 3, 3);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-13, -84);
      ctx.lineTo(13, -84);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-face * 12, -84);
      ctx.quadraticCurveTo(-face * 26, -86 + Math.sin(t * 8) * 4, -face * 36, -78 + Math.sin(t * 8 + 1) * 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-face * 12, -82);
      ctx.quadraticCurveTo(-face * 24, -76 + Math.cos(t * 8) * 4, -face * 32, -68 + Math.cos(t * 8) * 4);
      ctx.stroke();
    }
    if (f.blocking) {
      ctx.strokeStyle = isRobot ? '#fb923c' : '#7dd3fc';
      ctx.globalAlpha = 0.65 + Math.sin(t * 12) * 0.2;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(face * 12, -52, 38, face > 0 ? -1.15 : Math.PI - 1.15, face > 0 ? 1.15 : Math.PI + 1.15);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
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
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (this._shake > 0.2) ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);

    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#0b1026');
    sky.addColorStop(0.55, '#1e1b4b');
    sky.addColorStop(1, '#4c1d95');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GROUND);
    ctx.fillStyle = 'rgba(224,242,254,0.9)';
    ctx.beginPath();
    ctx.arc(505, 46, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(148,163,184,0.25)';
    ctx.beginPath();
    ctx.arc(497, 40, 5, 0, Math.PI * 2);
    ctx.arc(512, 52, 3, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 34; i++) {
      const sx = (i * 97 + 23) % W;
      const sy = (i * 53 + 17) % 150;
      const tw = 0.35 + 0.35 * Math.sin(time * 2 + i);
      ctx.fillStyle = `rgba(226,232,240,${tw})`;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.fillStyle = '#1e1b4b';
    for (let i = 0; i < 7; i++) {
      const bx = i * 96 - 20;
      const bh = 40 + ((i * 37) % 34);
      ctx.beginPath();
      ctx.moveTo(bx, GROUND);
      ctx.lineTo(bx, GROUND - bh);
      ctx.lineTo(bx + 26, GROUND - bh - 18);
      ctx.lineTo(bx + 52, GROUND - bh);
      ctx.lineTo(bx + 52, GROUND);
      ctx.closePath();
      ctx.fill();
    }
    for (const [px, col] of [[36, '#38bdf8'], [W - 36, '#fb7185']]) {
      for (let r = 0; r < 3; r++) {
        const rr = 26 + r * 9 + Math.sin(time * 3 + r) * 2;
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(time * 4 + r);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(px, GROUND - 62, rr * 0.55, rr, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const floor = ctx.createLinearGradient(0, GROUND, 0, H);
    floor.addColorStop(0, '#27272a');
    floor.addColorStop(1, '#09090b');
    ctx.fillStyle = floor;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.strokeStyle = 'rgba(56,189,248,0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 12; i++) {
      const lx = (i / 12) * W;
      ctx.beginPath();
      ctx.moveTo(W / 2 + (lx - W / 2) * 0.55, GROUND);
      ctx.lineTo(lx, H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, GROUND + 14);
    ctx.lineTo(W, GROUND + 14);
    ctx.strokeStyle = 'rgba(56,189,248,0.35)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(250,204,21,0.08)';
    ctx.beginPath();
    ctx.ellipse(W / 2, GROUND + 28, 220, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    this._drawFighter(ctx, this._p1, '#0284c7', '#7dd3fc', false, time);
    this._drawFighter(ctx, this._p2, '#b91c1c', '#fca5a5', true, time);

    for (const s of this._shots) {
      const grad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, 16);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, s.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.x - Math.sign(s.vx) * 30, s.y);
      ctx.lineTo(s.x - Math.sign(s.vx) * 8, s.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    for (const t of this._texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 2.4));
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    if (this._phase === 'round' || this._phase === 'over') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, W, H);
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillStyle = this._roundWinner === 1 ? '#7dd3fc' : '#fca5a5';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 6;
      ctx.strokeText('K.O.!', W / 2, 128);
      ctx.fillText('K.O.!', W / 2, 128);
    } else if (this._announceUntil > 0) {
      ctx.globalAlpha = Math.min(1, this._announceUntil * 1.5);
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 5;
      ctx.strokeText(this._announce, W / 2, 100);
      ctx.fillText(this._announce, W / 2, 100);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  _loop(ts) {
    if (!this.isConnected) return;
    if (!this._last) this._last = ts;
    const dt = Math.min(0.04, Math.max(0, (ts - this._last) / 1000));
    this._last = ts;
    this._update(dt, ts / 1000);
    this._draw(ts / 1000);
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  render() {
    const fighting = this._phase === 'fight';
    const mode2p = this._mode === '2P';
    const bar = (hp) => {
      const pct = Math.max(0, Math.min(100, hp));
      return pct > 50 ? '#22c55e' : pct > 25 ? '#f59e0b' : '#ef4444';
    };
    return html`
      <div style="max-width:640px;margin:0 auto;padding:20px;background:#111827;color:#fff;border-radius:14px;border:1px solid #374151;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap;">
          <h2 style="margin:0;font-size:22px;">Portal Kombat</h2>
          <div style="display:flex;gap:6px;align-items:center;">
            <button @click=${() => this._setMode('1P')} style="padding:5px 10px;border-radius:999px;border:0;background:${this._mode === '1P' ? '#38bdf8' : '#1f2937'};color:${this._mode === '1P' ? '#0f172a' : '#d1d5db'};font-weight:700;cursor:pointer;font-size:12px;">Basic (1P)</button>
            <button @click=${() => this._setMode('2P')} style="padding:5px 10px;border-radius:999px;border:0;background:${this._mode === '2P' ? '#38bdf8' : '#1f2937'};color:${this._mode === '2P' ? '#0f172a' : '#d1d5db'};font-weight:700;cursor:pointer;font-size:12px;">Multiplayer (2P)</button>
            <button @click=${() => this._toggleMute()} title="Mute sound" style="border:1px solid #334155;background:#1e293b;color:#fff;border-radius:6px;padding:4px 7px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:10px;">
          <div>
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:4px;">
              <span>SUB-ZERO (${this._p1Hp}%)</span>
              <span>${'●'.repeat(Math.min(ROUNDS_TO_WIN, this._p1Wins))}${'○'.repeat(Math.max(0, ROUNDS_TO_WIN - this._p1Wins))}</span>
            </div>
            <div style="height:14px;background:#374151;border-radius:999px;overflow:hidden;"><div style="height:100%;width:${Math.max(0, this._p1Hp)}%;background:${bar(this._p1Hp)};transition:width .15s;"></div></div>
          </div>
          <div style="text-align:right;">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:4px;">
              <span>${'○'.repeat(Math.max(0, ROUNDS_TO_WIN - this._p2Wins))}${'●'.repeat(Math.min(ROUNDS_TO_WIN, this._p2Wins))}</span>
              <span>KANO (${this._p2Hp}%)</span>
            </div>
            <div style="height:14px;background:#374151;border-radius:999px;overflow:hidden;"><div style="height:100%;width:${Math.max(0, this._p2Hp)}%;background:${bar(this._p2Hp)};margin-left:auto;transition:width .15s;"></div></div>
          </div>
        </div>

        <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid #4b5563;margin-bottom:10px;background:#0b1026;">
          <canvas width="${W}" height="${H}" style="width:100%;display:block;"></canvas>
          ${this._phase === 'over' ? html`
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(2,6,23,0.72);">
              <div style="font-size:26px;font-weight:900;color:${this._p1Wins > this._p2Wins ? '#7dd3fc' : '#fca5a5'};">${this._p1Wins > this._p2Wins ? 'SUB-ZERO WINS!' : 'KANO WINS!'}</div>
              <div style="font-size:13px;color:#cbd5e1;">Final score ${this._p1Wins} — ${this._p2Wins}</div>
              <div style="display:flex;gap:8px;">
                <button @click=${() => this._reset()} style="padding:8px 14px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Rematch</button>
                <button @click=${() => this._share()} style="padding:8px 14px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">${this._copied ? 'Copied!' : 'Share'}</button>
              </div>
            </div>
          ` : ''}
        </div>

        <div style="text-align:center;font-size:13px;color:#9ca3af;margin-bottom:10px;min-height:18px;">${this._log}</div>
        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
          <button ?disabled=${!fighting} @click=${() => this._doAttack(1, 'punch')} style="padding:7px 14px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Punch (S)</button>
          <button ?disabled=${!fighting} @click=${() => this._doAttack(1, 'kick')} style="padding:7px 14px;border:0;border-radius:8px;background:#818cf8;color:#fff;font-weight:700;cursor:pointer;">Kick (F)</button>
          <button ?disabled=${!fighting} @click=${() => this._doAttack(1, 'blast')} style="padding:7px 14px;border:0;border-radius:8px;background:#0ea5e9;color:#fff;font-weight:700;cursor:pointer;">Ice Blast (G)</button>
          <button ?disabled=${!fighting} @pointerdown=${() => { this._held.ShiftLeft = true; }} @pointerup=${() => { this._held.ShiftLeft = false; }} @pointerleave=${() => { this._held.ShiftLeft = false; }} style="padding:7px 12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#e5e7eb;cursor:pointer;">Block (Shift)</button>
          ${mode2p ? html`<button ?disabled=${!fighting} @click=${() => this._doAttack(2, 'laser')} style="padding:7px 14px;border:0;border-radius:8px;background:#f43f5e;color:#fff;font-weight:700;cursor:pointer;">P2 Laser (L)</button>` : ''}
          <button @click=${() => this._reset()} style="padding:7px 12px;border:1px solid #4b5563;border-radius:8px;background:transparent;color:#e5e7eb;cursor:pointer;">Reset (R)</button>
        </div>
        <div style="margin-top:10px;font-size:11px;color:#94a3b8;text-align:center;line-height:1.6;">
          ${mode2p
            ? 'P1: A / D move · S punch · F kick · G Ice Blast · Shift block  |  P2: ← / → move · J punch · K kick · L Laser · ↓ block'
            : 'A / D move · S punch · F kick · G Ice Blast · Shift block · R reset — get in range to land melee; first to 2 rounds wins'}
        </div>

        <aiux-credit author="Leo Francia" url="https://www.linkedin.com/posts/leojmfrancia_portal-kombat-fighting-the-fight-for-the-ugcPost-7502372144316796930-U49k/"></aiux-credit>
      </div>
    `;
  }
}
