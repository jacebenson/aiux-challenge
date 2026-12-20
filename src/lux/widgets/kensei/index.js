import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import { KenseiEngine, WAVES, FOCUS_MAX } from './engine.js';
const { name, description } = decorators;

const BEST_KEY = 'aiux-kensei-best';
const W = 440;
const H = 210;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ENEMY_LOOKS = [
  { armor: '#57534e', pants: '#44403c', accent: '#a8a29e', skin: '#e7c9a9' },
  { armor: '#7f1d1d', pants: '#450a0a', accent: '#fbbf24', skin: '#e7c9a9' },
  { armor: '#312e81', pants: '#1e1b4b', accent: '#a78bfa', skin: '#d6b28c' },
  { armor: '#991b1b', pants: '#3b0764', accent: '#fbbf24', skin: '#e7c9a9', horns: true },
];
const PLAYER_LOOK = { armor: '#1e3a8a', pants: '#172554', accent: '#facc15', skin: '#f5d0a9' };
const ENEMY_X = 322;
const PLAYER_X = 118;

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeBest(v) {
  try {
    window.localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* storage unavailable */
  }
}

@customElement('aiux-kensei')
@name('Kensei')
@description('Procedural golden-dusk samurai duel: timed Parry, Slash, and Iaijutsu Focus Strike vs 3 waves + Shogun boss, with animated canvas art, Web Audio SFX, mute, best score and restart overlay.')
export default class KenseiWidget extends AIUXWidgetElement {
  static properties = {
    _wave: { type: Number, state: true },
    _pHp: { type: Number, state: true },
    _eHp: { type: Number, state: true },
    _eMaxHp: { type: Number, state: true },
    _enemyName: { type: String, state: true },
    _focus: { type: Number, state: true },
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _time: { type: Number, state: true },
    _telegraph: { type: Boolean, state: true },
    _msg: { type: String, state: true },
    _screen: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _iaijutsu: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._engine = new KenseiEngine();
    this._fx = [];
    this._floats = [];
    this._anim = {
      playerLunge: 0,
      slashArc: 0,
      enemyLunge: 0,
      enemySlash: 0,
      parryFlash: 0,
      iaijutsu: 0,
      hurt: 0,
      enemyHit: 0,
    };
    this._shake = 0;
    this._msg = 'Watch for the crimson glint — Parry to counter!';
    this._last = 0;
    this._muted = isMuted();
    this._best = readBest();
    this._screen = 'ready';
    this._syncHud(true);

    this._onKeyDown = (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = e.key;
      if (k === 'm' || k === 'M') {
        this._toggleMute();
        return;
      }
      if (k === 'r' || k === 'R') {
        this._start();
        return;
      }
      if (k === 'Enter') {
        e.preventDefault();
        if (this._engine.status !== 'running') this._start();
        return;
      }
      if (k === ' ' || k === 'Spacebar') {
        e.preventDefault();
        if (this._engine.status !== 'running') {
          this._start();
        } else if (!e.repeat) {
          this._act('slash');
        }
        return;
      }
      if (k === 'j' || k === 'J') {
        if (!e.repeat) this._act('slash');
        return;
      }
      if (k === 'k' || k === 'K') {
        e.preventDefault();
        if (!e.repeat) this._act('parry');
        return;
      }
      if (k === 'l' || k === 'L') {
        if (!e.repeat) this._act('iaijutsu');
        return;
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKeyDown);
    this._muted = isMuted();
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKeyDown);
    cancelAnimationFrame(this._raf);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _start() {
    this._engine.start();
    this._fx = [];
    this._floats = [];
    this._anim = {
      playerLunge: 0,
      slashArc: 0,
      enemyLunge: 0,
      enemySlash: 0,
      parryFlash: 0,
      iaijutsu: 0,
      hurt: 0,
      enemyHit: 0,
    };
    this._shake = 0;
    this._msg = 'Watch for the crimson glint — Parry to counter!';
    playSfx('blip');
    this._flush();
    this._syncHud(true);
    this._draw();
  }

  _act(action) {
    if (this._engine.status !== 'running') return;
    let ok = false;
    if (action === 'slash') ok = this._engine.slash();
    else if (action === 'parry') ok = this._engine.parry();
    else if (action === 'iaijutsu') ok = this._engine.iaijutsu();
    if (ok) this._flush();
  }

  _syncHud(force = false) {
    const e = this._engine;
    const enemy = e.enemy;
    const wave = e.wave;
    const eHp = enemy ? enemy.hp : 0;
    const eMaxHp = enemy ? enemy.maxHp : 1;
    const enemyName = enemy ? enemy.name : '';
    const focus = e.focus;
    const score = e.score;
    const secs = Math.floor(e.time);
    const telegraph = Boolean(enemy && enemy.state === 'telegraph');
    if (force || this._wave !== wave) this._wave = wave;
    if (force || this._pHp !== e.pHp) this._pHp = e.pHp;
    if (force || this._eHp !== eHp) this._eHp = eHp;
    if (force || this._eMaxHp !== eMaxHp) this._eMaxHp = eMaxHp;
    if (force || this._enemyName !== enemyName) this._enemyName = enemyName;
    if (force || this._focus !== focus) this._focus = focus;
    if (force || this._telegraph !== telegraph) this._telegraph = telegraph;
    if (force || this._score !== score) this._score = score;
    if (force || this._time !== secs) this._time = secs;
    if (force || this._iaijutsu !== (focus >= FOCUS_MAX)) this._iaijutsu = focus >= FOCUS_MAX;
    if (force || this._screen !== e.status) this._screen = e.status;
  }

  _burst(x, y, color, count = 12, speed = 100, gravity = 120) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 20 + Math.random() * speed;
      this._fx.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        gy: gravity,
        life: 0.35 + Math.random() * 0.45,
        max: 0.8,
        size: 1.5 + Math.random() * 2.5,
        color,
      });
    }
  }

  _flush() {
    const e = this._engine;
    const events = e.drainEvents();
    for (const ev of events) {
      if (ev.type === 'start') {
        this._msg = 'Watch for the crimson glint — Parry to counter!';
      } else if (ev.type === 'telegraph') {
        this._msg = '⚡ CRIMSON GLINT — PARRY NOW!';
        playSfx('blip');
      } else if (ev.type === 'strike') {
        this._anim.hurt = 0.4;
        this._anim.enemyLunge = 0;
        this._anim.enemySlash = 0.28;
        this._shake = 7;
        this._msg = `${this._enemyName || 'Enemy'} struck you for ${ev.dmg}!`;
        playSfx('hit');
        this._burst(PLAYER_X, 132, '#fca5a5', 12, 100);
      } else if (ev.type === 'slash') {
        this._anim.playerLunge = 0.16;
        this._anim.slashArc = 0.24;
        this._msg = `Katana Slash — ${ev.amount || 12} damage`;
        playSfx('shoot');
        this._burst(ENEMY_X - 24, 132, '#e0f2fe', 6, 80);
      } else if (ev.type === 'parry') {
        this._anim.parryFlash = 0.4;
        this._anim.playerLunge = 0.1;
        this._anim.enemyHit = 0.2;
        this._shake = 4;
        this._msg = '⚔️ Perfect parry! +42 Focus';
        playSfx('score');
        this._burst(PLAYER_X + 30, 128, '#fde68a', 20, 150, 60);
        this._floats.push({ x: PLAYER_X + 32, y: 112, text: `-${ev.amount}`, life: 0.95, color: '#fde68a', size: 15 });
      } else if (ev.type === 'parryMiss') {
        this._msg = 'Too early — wait for the crimson glint!';
        playSfx('blip');
      } else if (ev.type === 'iaijutsu') {
        this._anim.iaijutsu = 0.5;
        this._anim.playerLunge = 0.22;
        this._anim.slashArc = 0.3;
        this._shake = 9;
        this._msg = '🌅 Iaijutsu Focus Strike!';
        playSfx('win');
        this._burst(ENEMY_X - 20, 130, '#fde047', 28, 180, 80);
        this._floats.push({ x: ENEMY_X - 26, y: 106, text: `-${ev.amount}`, life: 1.1, color: '#fef08a', size: 19 });
      } else if (ev.type === 'damage') {
        if (ev.kind !== 'iaijutsu' && ev.kind !== 'parry') {
          this._floats.push({ x: ENEMY_X - 10, y: 112, text: `-${ev.amount}`, life: 0.8, color: '#fecaca', size: 13 });
        }
        this._anim.enemyHit = 0.18;
        this._burst(ENEMY_X - 20, 132, '#fca5a5', 5, 70);
      } else if (ev.type === 'defeat') {
        const final = ev.wave >= WAVES.length - 1;
        this._shake = Math.max(this._shake, 5);
        this._burst(ENEMY_X - 10, 128, '#fbbf24', 24, 160, 100);
        if (!final) {
          this._msg = `${ev.name} defeated!`;
          playSfx('hit');
        }
      } else if (ev.type === 'heal') {
        this._floats.push({ x: PLAYER_X, y: 110, text: '+20 HP', life: 1.1, color: '#86efac', size: 13 });
      } else if (ev.type === 'wave') {
        this._msg = `Wave ${ev.wave + 1}: ${WAVES[ev.wave].name} approaches!`;
        playSfx('blip');
      } else if (ev.type === 'win') {
        playSfx('win');
        if (e.score > this._best) {
          this._best = e.score;
          writeBest(this._best);
        }
        this._msg = '🌅 KENSEI — All waves & Shogun defeated!';
      } else if (ev.type === 'lose') {
        playSfx('gameover');
        if (e.score > this._best) {
          this._best = e.score;
          writeBest(this._best);
        }
        this._msg = 'Fallen in the golden grass.';
      }
    }
    this._syncHud();
  }

  _loop(ts) {
    if (!this.isConnected) return;
    const dt = this._last ? clamp((ts - this._last) / 1000, 0, 0.05) : 0;
    this._last = ts;
    const e = this._engine;
    if (e.status === 'running') {
      e.update(dt);
      this._flush();
    }
    this._syncHud();
    for (const k of ['playerLunge', 'slashArc', 'enemyLunge', 'enemySlash', 'parryFlash', 'iaijutsu', 'hurt', 'enemyHit']) {
      this._anim[k] = Math.max(0, this._anim[k] - dt);
    }
    for (const p of this._fx) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gy * dt;
    }
    this._fx = this._fx.filter((p) => p.life > 0);
    for (const f of this._floats) {
      f.life -= dt;
      f.y -= 24 * dt;
    }
    this._floats = this._floats.filter((f) => f.life > 0);
    if (this._shake > 0) this._shake = Math.max(0, this._shake - dt * 28);
    this._draw(ts / 1000);
    this._raf = requestAnimationFrame(this._loop);
  }

  _draw(now = 0) {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    const e = this._engine;
    const t = now || 0;
    const enemy = e.enemy;
    const telegraphing = Boolean(enemy && enemy.state === 'telegraph');
    const enemyDead = !enemy || enemy.state === 'dead';

    // Dusk sky.
    const sky = ctx.createLinearGradient(0, 0, 0, 160);
    sky.addColorStop(0, '#2a0f3f');
    sky.addColorStop(0.35, '#7c2d12');
    sky.addColorStop(0.68, '#d97706');
    sky.addColorStop(1, '#fbbf24');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun + glow.
    const sunX = 300;
    const sunY = 92;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 110);
    glow.addColorStop(0, 'rgba(254,240,138,0.95)');
    glow.addColorStop(0.28, 'rgba(251,191,36,0.5)');
    glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(120, 0, 320, 200);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
    ctx.fill();

    // Distant mountain layers.
    const layers = [
      { y: 128, color: '#7c2d12', h: 30, step: 58, off: 10 },
      { y: 142, color: '#571f0c', h: 24, step: 74, off: 40 },
    ];
    for (const L of layers) {
      ctx.fillStyle = L.color;
      ctx.beginPath();
      ctx.moveTo(0, 170);
      for (let x = 0; x <= W + L.step; x += L.step) {
        ctx.lineTo(x, L.y - ((Math.sin((x + L.off) * 0.021) + 1) * L.h) / 2);
        ctx.lineTo(x + L.step / 2, L.y + 8);
      }
      ctx.lineTo(W, 170);
      ctx.closePath();
      ctx.fill();
    }

    // Mist bands.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(254,215,170,${0.06 + i * 0.02})`;
      const my = 118 + i * 12;
      const mx = ((t * (8 + i * 4)) % (W + 160)) - 80;
      ctx.beginPath();
      ctx.ellipse(mx, my, 130, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(W - mx, my + 5, 100, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grassland.
    const ground = ctx.createLinearGradient(0, 148, 0, H);
    ground.addColorStop(0, '#4d7c0f');
    ground.addColorStop(0.35, '#365314');
    ground.addColorStop(1, '#14260a');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 148, W, H - 148);
    // Rolling hill silhouette.
    ctx.fillStyle = '#3f6212';
    ctx.beginPath();
    ctx.moveTo(0, 158);
    ctx.quadraticCurveTo(110, 144, 230, 156);
    ctx.quadraticCurveTo(340, 166, W, 150);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    if (this._shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
    }

    // Swaying grass blades.
    for (let i = 0; i < 64; i++) {
      const gx = (i * 37 + 11) % W;
      const gy = 158 + ((i * 19) % 48);
      const sway = Math.sin(t * 1.8 + i * 0.6) * 4;
      const bh = 8 + (i % 5) * 3;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(163,230,53,0.55)' : 'rgba(77,124,15,0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + sway * 0.4, gy - bh * 0.6, gx + sway, gy - bh);
      ctx.stroke();
    }

    // Drifting fireflies / petals.
    for (let i = 0; i < 18; i++) {
      const fx = ((i * 97 + t * (6 + (i % 4) * 3)) % (W + 20)) - 10;
      const fy = 108 + ((i * 53) % 80) + Math.sin(t * 1.5 + i) * 8;
      const a = 0.25 + 0.35 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = `rgba(254,240,138,${a})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.6 + (i % 2) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Faint ground shadow ellipses under duelists.
    const bob = Math.sin(t * 2.4) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, 180, 30, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Enemy telegraph aura.
    const eLunge = this._anim.enemyLunge > 0 ? -14 : 0;
    const eX = ENEMY_X + eLunge;
    if (!enemyDead) {
      const eLook = ENEMY_LOOKS[e.wave] || ENEMY_LOOKS[0];
      const eScale = e.wave === WAVES.length - 1 ? 1.16 : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(eX, 180, 32 * eScale, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      if (telegraphing) {
        const p = 0.55 + 0.45 * Math.sin(t * 16);
        const aura = ctx.createRadialGradient(eX, 130, 6, eX, 130, 62);
        aura.addColorStop(0, `rgba(239,68,68,${0.38 * p + 0.14})`);
        aura.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(eX, 130, 62, 0, Math.PI * 2);
        ctx.fill();
        // Pulsing warning ring.
        ctx.strokeStyle = `rgba(254,202,202,${0.45 + 0.45 * p})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(eX, 130, 30 + 14 * (1 - p), 0, Math.PI * 2);
        ctx.stroke();
      }
      this._drawSamurai(ctx, {
        x: eX,
        y: 178 + bob,
        scale: eScale,
        facing: -1,
        look: eLook,
        swordAngle: this._anim.enemySlash > 0 ? -0.5 : 0.95,
        telegraph: telegraphing,
        t,
        tGlint: enemy && enemy.state === 'telegraph' ? enemy.timer : 0,
        lunge: this._anim.enemyLunge > 0,
        flash: this._anim.enemyHit > 0,
      });
    }

    // Player.
    const pX = PLAYER_X + (this._anim.playerLunge > 0 ? 20 : 0);
    const parrying = this._anim.parryFlash > 0;
    const slashing = this._anim.slashArc > 0;
    const focusReady = e.focus >= FOCUS_MAX;
    if (focusReady) {
      const fg = ctx.createRadialGradient(pX, 138, 4, pX, 138, 52);
      fg.addColorStop(0, 'rgba(250,204,21,0.34)');
      fg.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(pX, 138, 52, 0, Math.PI * 2);
      ctx.fill();
    }
    const hurtBlink = this._anim.hurt > 0 && Math.floor(t * 24) % 2 === 0;
    ctx.save();
    if (hurtBlink) ctx.globalAlpha = 0.55;
    this._drawSamurai(ctx, {
      x: pX,
      y: 178 + bob,
      scale: 1,
      facing: 1,
      look: PLAYER_LOOK,
      swordAngle: parrying ? -1.15 : slashing || this._anim.iaijutsu > 0 ? -0.32 : 0.95,
      parrying,
      t,
      lunge: this._anim.playerLunge > 0,
      flash: false,
    });
    ctx.restore();

    // Slash arcs.
    if (slashing) {
      const a = Math.min(1, this._anim.slashArc / 0.24);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#f0fdff';
      ctx.shadowColor = '#7dd3fc';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 5 * a + 1;
      ctx.beginPath();
      ctx.arc(pX + 14, 132, 40, -1.15, 0.35);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pX + 14, 132, 46, -1.05, 0.28);
      ctx.stroke();
      ctx.restore();
    }
    if (this._anim.enemySlash > 0) {
      const a = Math.min(1, this._anim.enemySlash / 0.28);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#fecaca';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 5 * a + 1;
      ctx.beginPath();
      ctx.arc(pX + 12, 132, 40, Math.PI - 0.4, Math.PI + 1.1);
      ctx.stroke();
      ctx.restore();
    }
    if (this._anim.parryFlash > 0) {
      const a = Math.min(1, this._anim.parryFlash / 0.4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#fef08a';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3 + 4 * a;
      ctx.beginPath();
      ctx.arc(pX + 6, 132, 34 + (1 - a) * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (this._anim.iaijutsu > 0) {
      const a = Math.min(1, this._anim.iaijutsu / 0.5);
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      const beam = ctx.createLinearGradient(0, 120, W, 138);
      beam.addColorStop(0, 'rgba(254,240,138,0)');
      beam.addColorStop(0.35, '#fef9c3');
      beam.addColorStop(0.7, '#fde047');
      beam.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 122 - a * 6);
      ctx.lineTo(W, 128 - a * 16);
      ctx.lineTo(W, 138 + a * 4);
      ctx.lineTo(0, 132 + a * 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Particles & damage numbers.
    for (const p of this._fx) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const f of this._floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
      ctx.fillStyle = f.color;
      ctx.font = `bold ${f.size || 13}px Georgia,serif`;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 4;
      ctx.fillText(f.text, f.x, f.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;

    // Sun flare + vignette.
    const vig = ctx.createRadialGradient(W / 2, H / 2, 90, W / 2, H / 2, 270);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(28,10,4,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  _drawSamurai(ctx, o) {
    const { x, y, scale, facing, look, swordAngle, telegraph, t, parrying, flash } = o;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);

    // Hakama / legs.
    ctx.fillStyle = look.pants;
    ctx.beginPath();
    ctx.moveTo(-9, -27);
    ctx.lineTo(9, -27);
    ctx.lineTo(15, -2);
    ctx.lineTo(3, -2);
    ctx.lineTo(0, -13);
    ctx.lineTo(-3, -2);
    ctx.lineTo(-15, -2);
    ctx.closePath();
    ctx.fill();
    // Sandals.
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-15, -3, 12, 3);
    ctx.fillRect(3, -3, 12, 3);

    // Torso armor.
    ctx.fillStyle = flash ? '#fef3c7' : look.armor;
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.lineTo(9, -52);
    ctx.lineTo(12, -27);
    ctx.lineTo(-12, -27);
    ctx.closePath();
    ctx.fill();
    // Lamellar lines.
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    for (let ly = -47; ly < -30; ly += 5) {
      ctx.beginPath();
      ctx.moveTo(-9, ly);
      ctx.lineTo(10, ly);
      ctx.stroke();
    }
    // Shoulder guards.
    ctx.fillStyle = look.armor;
    ctx.beginPath();
    ctx.ellipse(-12, -48, 7, 5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(11, -48, 7, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Obi sash.
    ctx.fillStyle = look.accent;
    ctx.fillRect(-12, -32, 23, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-12, -29, 23, 1);

    // Head.
    ctx.fillStyle = look.skin;
    ctx.beginPath();
    ctx.arc(1, -62, 7.5, 0, Math.PI * 2);
    ctx.fill();
    // Hair / topknot.
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(-1, -67, 6, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-4, -73, 4.5, 3.2, -0.5, 0, Math.PI * 2);
    ctx.fill();
    // Headband.
    ctx.fillStyle = look.accent;
    ctx.fillRect(-6, -64, 14, 2.2);
    // Eye.
    ctx.fillStyle = telegraph ? '#ef4444' : '#1c1917';
    if (telegraph) {
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 10;
    }
    ctx.fillRect(4.5, -62, 3, 1.8);
    ctx.shadowBlur = 0;
    // Boss horns.
    if (look.horns) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-3, -69);
      ctx.quadraticCurveTo(-12, -82, -3, -86);
      ctx.moveTo(5, -69);
      ctx.quadraticCurveTo(14, -82, 5, -86);
      ctx.stroke();
    }

    // Back arm.
    ctx.strokeStyle = look.armor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -46);
    ctx.lineTo(-13, -34);
    ctx.stroke();

    // Front arm + katana.
    const handX = parrying ? 11 : 8;
    const handY = parrying ? -46 : -38;
    ctx.strokeStyle = look.skin;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, -46);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(swordAngle);
    // Hilt.
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(2, 0);
    ctx.stroke();
    // Guard.
    ctx.fillStyle = look.accent;
    ctx.fillRect(1, -3, 2.5, 6);
    // Blade.
    const bladeGrad = ctx.createLinearGradient(3, 0, 40, 0);
    bladeGrad.addColorStop(0, '#f8fafc');
    bladeGrad.addColorStop(0.7, '#cbd5e1');
    bladeGrad.addColorStop(1, '#f8fafc');
    ctx.fillStyle = bladeGrad;
    ctx.shadowColor = parrying ? '#facc15' : 'rgba(226,232,240,0.8)';
    ctx.shadowBlur = parrying ? 16 : 5;
    ctx.beginPath();
    ctx.moveTo(3, -1.6);
    ctx.lineTo(39, -0.6);
    ctx.lineTo(44, 0);
    ctx.lineTo(39, 1.4);
    ctx.lineTo(3, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // Telegraph glint star above the enemy's head (world coords, unscaled by facing).
    if (telegraph) {
      const gx = x;
      const gy = y - 100 * scale;
      const pulse = 0.65 + 0.35 * Math.sin(t * 18);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(t * 3);
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 16;
      ctx.fillStyle = `rgba(254,202,202,${pulse})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 9 * pulse + 3 : 3.4;
        const a = (Math.PI * i) / 4;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _overlay() {
    const e = this._engine;
    if (this._screen === 'ready') {
      return html`
        <div style="position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:10px;background:rgba(28,10,4,0.64);backdrop-filter:blur(1.5px);border-radius:8px;">
          <div style="font-size:10px;letter-spacing:.26em;color:#fde68a;">GOLDEN DUSK DUEL</div>
          <div style="font-size:23px;font-weight:800;color:#fff7ed;font-family:Georgia,serif;letter-spacing:.06em;text-shadow:0 2px 16px rgba(0,0,0,.6);">⚔️ KENSEI</div>
          <div style="font-size:11px;line-height:1.5;color:#ffedd5;max-width:310px;">Face three waves and the Shogun boss. <strong>Slash</strong> to build Focus, <strong>Parry</strong> on the crimson glint to counter, and unleash <strong>Iaijutsu</strong> at 100% Focus.</div>
          <button @click=${() => this._start()} style="margin-top:4px;padding:8px 22px;border:1px solid #fbbf24;border-radius:6px;background:linear-gradient(180deg,#fde68a,#f59e0b);color:#451a03;font-family:Georgia,serif;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #92400e;">⚔ BEGIN DUEL</button>
          <div style="font-size:10px;color:#fde68a;">Enter start • J / Space Slash • K Parry • L Iaijutsu</div>
        </div>`;
    }
    if (this._screen === 'won') {
      return html`
        <div style="position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:10px;background:rgba(28,10,4,0.74);border-radius:8px;">
          <div style="font-size:22px;">🌅</div>
          <div style="font-size:21px;font-weight:800;color:#fde047;font-family:Georgia,serif;letter-spacing:.06em;">KENSEI — VICTORY</div>
          <div style="font-size:11px;color:#fef3c7;line-height:1.55;">All waves &amp; the Shogun defeated in ${Math.floor(e.time)}s.<br/>HP ${e.pHp} • Score <strong>${e.score}</strong> • Best <strong>${this._best}</strong><br/>Perfect parries: ${e.stats.parries} • Iaijutsu: ${e.stats.iaijutsu}</div>
          <button @click=${() => this._start()} style="margin-top:3px;padding:8px 20px;border:0;border-radius:6px;background:linear-gradient(180deg,#fde68a,#f59e0b);color:#451a03;font-family:Georgia,serif;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #92400e;">↻ DUEL AGAIN</button>
          <div style="font-size:10px;color:#fde68a;">Press Enter to duel again</div>
        </div>`;
    }
    if (this._screen === 'lost') {
      return html`
        <div style="position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:10px;background:rgba(28,10,4,0.78);border-radius:8px;">
          <div style="font-size:22px;">🍂</div>
          <div style="font-size:19px;font-weight:800;color:#fca5a5;font-family:Georgia,serif;letter-spacing:.05em;">FALLEN IN THE GOLDEN GRASS</div>
          <div style="font-size:11px;color:#fecaca;line-height:1.55;">Reached wave ${e.wave + 1} of ${WAVES.length}.<br/>Score <strong>${e.score}</strong> • Best <strong>${this._best}</strong></div>
          <button @click=${() => this._start()} style="margin-top:3px;padding:8px 20px;border:0;border-radius:6px;background:linear-gradient(180deg,#fca5a5,#dc2626);color:#450a0a;font-family:Georgia,serif;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 4px 0 #7f1d1d;">↻ RISE AGAIN</button>
          <div style="font-size:10px;color:#fca5a5;">Press Enter to try again</div>
        </div>`;
    }
    return '';
  }

  render() {
    const pPct = Math.max(0, this._pHp);
    const ePct = Math.max(0, (this._eHp / (this._eMaxHp || 1)) * 100);
    const focusPct = Math.max(0, this._focus);
    const btnBase =
      'padding:8px 13px;border-radius:7px;font-family:Georgia,serif;font-size:12px;font-weight:800;cursor:pointer;transition:transform .08s, box-shadow .12s;';
    return html`
      <div style="max-width:480px;margin:0 auto;padding:14px;background:linear-gradient(180deg,#2a1206,#451a03 55%,#1c1917);color:#fef3c7;border-radius:14px;border:1px solid #d97706;font-family:Georgia,serif;box-shadow:0 12px 32px rgba(28,10,4,.5);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div>
            <strong style="font-size:16px;color:#fde68a;letter-spacing:.04em;">⚔️ Kensei</strong>
            <span style="font-size:10px;color:#fdba74;margin-left:6px;">Wave ${Math.min(WAVES.length, this._wave + 1)}/${WAVES.length}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:11px;color:#fde68a;">${Math.floor(this._time)}s</span>
            <button aria-label=${this._muted ? 'Unmute sound' : 'Mute sound'} title=${this._muted ? 'Unmute (M)' : 'Mute (M)'} @click=${() => this._toggleMute()} style="padding:3px 8px;border:1px solid #b45309;border-radius:6px;background:#431407;color:#fef3c7;font-size:12px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._start()} style="padding:4px 10px;border:0;border-radius:6px;background:#f59e0b;color:#1c1917;font-family:Georgia,serif;font-size:11px;font-weight:800;cursor:pointer;">Reset</button>
          </div>
        </div>

        <div style="display:flex;gap:12px;font-size:11px;margin-bottom:8px;">
          <div style="flex:1;">
            <div style="display:flex;justify-content:space-between;color:#bbf7d0;"><span>🥷 Samurai</span><span>${this._pHp} HP</span></div>
            <div style="height:8px;background:#292524;border-radius:4px;overflow:hidden;border:1px solid #44403c;margin-top:2px;">
              <div style="width:${pPct}%;height:100%;background:linear-gradient(90deg,#16a34a,#4ade80);transition:width .18s;"></div>
            </div>
          </div>
          <div style="flex:1;">
            <div style="display:flex;justify-content:space-between;color:#fecaca;"><span>${this._enemyName || '—'}</span><span>${this._eHp} HP</span></div>
            <div style="height:8px;background:#292524;border-radius:4px;overflow:hidden;border:1px solid #44403c;margin-top:2px;">
              <div style="width:${ePct}%;height:100%;background:linear-gradient(90deg,#dc2626,#f87171);transition:width .18s;"></div>
            </div>
          </div>
        </div>

        <div style="position:relative;border:1px solid #b45309;border-radius:8px;overflow:hidden;background:#1c1917;">
          <canvas width="880" height="420" style="width:100%;height:auto;display:block;"></canvas>
          ${this._overlay()}
        </div>

        <div style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:10px;">
          <span style="color:#fde68a;font-weight:700;">FOCUS</span>
          <div style="flex:1;height:9px;background:#292524;border-radius:5px;overflow:hidden;border:1px solid #57534e;">
            <div style="width:${focusPct}%;height:100%;background:${focusPct >= 100 ? 'linear-gradient(90deg,#f59e0b,#fef08a)' : 'linear-gradient(90deg,#b45309,#fde68a)'};transition:width .15s;"></div>
          </div>
          <span style="color:${focusPct >= 100 ? '#fde047' : '#fdba74'};font-weight:700;">${this._focus}%</span>
          <span style="color:#a8a29e;">Score <strong style="color:#fef3c7;">${this._score}</strong></span>
          <span style="color:#a8a29e;">Best <strong style="color:#fef3c7;">${this._best}</strong></span>
        </div>

        <div style="text-align:center;font-size:11px;color:${this._telegraph ? '#fecaca' : '#fde68a'};margin:8px 0 7px;min-height:16px;font-weight:${this._telegraph ? '700' : '400'};">${this._msg}</div>

        <div style="display:flex;justify-content:center;gap:8px;">
          <button @click=${() => this._act('slash')} style="${btnBase}border:0;background:linear-gradient(180deg,#f87171,#dc2626);color:#fff;box-shadow:0 3px 0 #7f1d1d;">⚔ Slash <span style="opacity:.75;font-size:10px;">J</span></button>
          <button @click=${() => this._act('parry')} style="${btnBase}border:${this._telegraph ? '2px solid #fff' : '0'};background:${this._telegraph ? 'linear-gradient(180deg,#fef08a,#f59e0b)' : 'linear-gradient(180deg,#38bdf8,#0284c7)'};color:${this._telegraph ? '#1c1917' : '#fff'};box-shadow:${this._telegraph ? '0 0 16px rgba(250,204,21,.8), 0 3px 0 #92400e' : '0 3px 0 #075985'};">🛡 Parry <span style="opacity:.75;font-size:10px;">K</span></button>
          <button ?disabled=${!this._iaijutsu} @click=${() => this._act('iaijutsu')} style="${btnBase}border:0;background:${this._iaijutsu ? 'linear-gradient(180deg,#fef08a,#f59e0b)' : '#44403c'};color:${this._iaijutsu ? '#1c1917' : '#a8a29e'};cursor:${this._iaijutsu ? 'pointer' : 'not-allowed'};box-shadow:${this._iaijutsu ? '0 0 14px rgba(250,204,21,.6), 0 3px 0 #92400e' : 'none'};">🌅 Iaijutsu <span style="opacity:.75;font-size:10px;">L</span></button>
        </div>
        <div style="text-align:center;font-size:10px;color:#d6bb9a;margin-top:8px;line-height:1.6;">
          J / Space Slash &nbsp;•&nbsp; K Parry on crimson glint &nbsp;•&nbsp; L Iaijutsu at 100% &nbsp;•&nbsp; Enter start &nbsp;•&nbsp; R reset &nbsp;•&nbsp; M mute
        </div>
        <aiux-credit author="Yogesh Shinde" url="https://www.linkedin.com/posts/ypshinde_servicenow-claudecode-aiux-ugcPost-7538859095488008192-y9aq/"></aiux-credit>
      </div>
    `;
  }
}
