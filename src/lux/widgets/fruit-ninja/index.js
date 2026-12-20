import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const FRUITS = [
  { id: 'watermelon', color: '#16a34a', flesh: '#f87171', accent: '#065f46' },
  { id: 'orange', color: '#f97316', flesh: '#fdba74', accent: '#c2410c' },
  { id: 'apple', color: '#ef4444', flesh: '#fecaca', accent: '#b91c1c' },
  { id: 'kiwi', color: '#84cc16', flesh: '#d9f99d', accent: '#4d7c0f' },
  { id: 'pineapple', color: '#eab308', flesh: '#fef08a', accent: '#a16207' },
];
const SPEEDS = { Slow: 0.85, Medium: 1.15, Fast: 1.5 };
const W = 400;
const H = 280;
const GRAVITY = 520;

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

@customElement('aiux-fruit-ninja')
@name('Fruit Ninja')
@description('Swipe-to-slice fruits on a dark navy canvas with combos, golden fruit, bombs, speed tiers, particle splashes, and Web Audio SFX.')
export default class FruitNinjaWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _hearts: { type: Number, state: true },
    _tier: { type: String, state: true },
    _over: { type: Boolean, state: true },
    _combo: { type: Number, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._best = 0;
    try { this._best = Number(localStorage.getItem('aiux_fruit_ninja_best') || 0) || 0; } catch { /* storage unavailable */ }
    this._muted = isMuted();
    this._score = 0;
    this._hearts = 3;
    this._tier = 'Medium';
    this._over = false;
    this._combo = 0;
    this._items = [];
    this._particles = [];
    this._popups = [];
    this._trail = [];
    this._slicing = false;
    this._lastPt = null;
    this._spawnClock = 0;
    this._comboClock = 0;
    this._shake = 0;
    this._time = 0;
    this._last = 0;
    this._raf = null;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  firstUpdated() { this._reset(); }

  _reset() {
    cancelAnimationFrame(this._raf);
    this._score = 0;
    this._hearts = 3;
    this._over = false;
    this._combo = 0;
    this._items = [];
    this._particles = [];
    this._popups = [];
    this._trail = [];
    this._slicing = false;
    this._lastPt = null;
    this._spawnClock = 0;
    this._comboClock = 0;
    this._shake = 0;
    this._time = 0;
    this._last = 0;
    this._loop(performance.now());
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _pos(e) {
    const c = this.querySelector('canvas');
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  _burst(x, y, color, count = 10, power = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.35 + Math.random() * 0.75);
      this._particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: 0.55 + Math.random() * 0.3, max: 0.85, size: 2 + Math.random() * 3.5, color,
      });
    }
  }

  _sliceItem(it, pt) {
    if (it.kind === 'bomb') {
      this._hearts = 0;
      this._over = true;
      this._shake = 0.4;
      this._burst(it.x, it.y, '#f97316', 26, 320);
      this._burst(it.x, it.y, '#facc15', 14, 220);
      this._trail = [];
      playSfx('hit');
      playSfx('gameover');
      this._finish();
      return 0;
    }
    const isGold = it.kind === 'gold';
    const base = isGold ? 25 : 10;
    const color = isGold ? '#facc15' : it.fruit.flesh;
    this._burst(it.x, it.y, color, isGold ? 18 : 12, isGold ? 240 : 180);
    if (isGold) this._burst(it.x, it.y, '#fef08a', 8, 140);
    this._popups.push({ x: it.x, y: it.y, text: `+${base}`, life: 0.9, max: 0.9, color: isGold ? '#fde047' : '#f8fafc' });
    return base;
  }

  _swipe(e) {
    if (!this._slicing || this._over) return;
    const pt = this._pos(e);
    const prev = this._lastPt || pt;
    this._lastPt = pt;
    this._trail.push({ x: pt.x, y: pt.y, t: this._time });
    if (this._trail.length > 28) this._trail.shift();

    let sliced = 0;
    let gained = 0;
    for (let i = this._items.length - 1; i >= 0; i--) {
      const it = this._items[i];
      const hit = segDist(it.x, it.y, prev.x, prev.y, pt.x, pt.y) < it.r + 4;
      if (!hit) continue;
      this._items.splice(i, 1);
      if (it.kind === 'bomb') {
        this._sliceItem(it, pt);
        return;
      }
      gained += this._sliceItem(it, pt);
      sliced++;
    }
    if (sliced > 0) {
      if (sliced >= 2) {
        const bonus = sliced * 5;
        gained += bonus;
        this._combo = sliced;
        this._comboClock = 1.4;
        this._popups.push({ x: pt.x, y: Math.max(20, pt.y - 18), text: `COMBO x${sliced} +${bonus}`, life: 1.1, max: 1.1, color: '#38bdf8' });
        playSfx('win');
      } else {
        playSfx(gained >= 25 ? 'score' : 'blip');
      }
      this._score += gained;
    }
  }

  _finish() {
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem('aiux_fruit_ninja_best', String(this._best)); } catch { /* storage unavailable */ }
    }
  }

  _spawn() {
    const r = Math.random();
    const kind = r < 0.14 ? 'bomb' : r < 0.25 ? 'gold' : 'fruit';
    const fruit = FRUITS[Math.floor(Math.random() * FRUITS.length)];
    this._items.push({
      x: 46 + Math.random() * (W - 92),
      y: H + 18,
      vx: (Math.random() - 0.5) * 130,
      vy: -(330 + Math.random() * 85) * Math.sqrt(SPEEDS[this._tier]),
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 3.2,
      kind,
      fruit,
      r: kind === 'bomb' ? 15 : 17,
    });
  }

  _loop(ts) {
    const c = this.querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const now = typeof ts === 'number' && ts > 0 ? ts : performance.now();
    if (!this._last) this._last = now;
    const dt = Math.min(0.05, Math.max(0, (now - this._last) / 1000));
    this._last = now;
    this._time += dt;
    this._shake = Math.max(0, this._shake - dt);
    if (this._comboClock > 0) {
      this._comboClock -= dt;
      if (this._comboClock <= 0) this._combo = 0;
    }

    if (!this._over) {
      const mult = SPEEDS[this._tier];
      this._spawnClock += dt;
      if (this._spawnClock >= 0.9 / mult) {
        this._spawnClock = 0;
        this._spawn();
        if (Math.random() < 0.16) this._spawn();
      }
      for (let i = this._items.length - 1; i >= 0; i--) {
        const it = this._items[i];
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.vy += GRAVITY * dt;
        it.rot += it.vr * dt;
        if (it.kind !== 'bomb' && it.x < it.r + 2) { it.x = it.r + 2; it.vx = Math.abs(it.vx); }
        if (it.kind !== 'bomb' && it.x > W - it.r - 2) { it.x = W - it.r - 2; it.vx = -Math.abs(it.vx); }
        if (it.y > H + 34 && it.vy > 0) {
          this._items.splice(i, 1);
          if (it.kind !== 'bomb') {
            this._hearts = Math.max(0, this._hearts - 1);
            this._shake = 0.15;
            playSfx('hit');
            if (this._hearts === 0) {
              this._over = true;
              playSfx('gameover');
              this._finish();
            }
          }
        }
      }
    }

    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      if (p.life <= 0) { this._particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
    }
    for (let i = this._popups.length - 1; i >= 0; i--) {
      const p = this._popups[i];
      p.life -= dt;
      p.y -= 34 * dt;
      if (p.life <= 0) this._popups.splice(i, 1);
    }
    for (let i = this._trail.length - 1; i >= 0; i--) {
      if (this._time - this._trail[i].t > 0.22) this._trail.splice(i, 1);
    }

    // --- draw ---
    ctx.save();
    if (this._shake > 0) {
      ctx.translate((Math.random() - 0.5) * 8 * this._shake, (Math.random() - 0.5) * 8 * this._shake);
    }
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b132b');
    bg.addColorStop(0.6, '#0a1024');
    bg.addColorStop(1, '#060a18');
    ctx.fillStyle = bg;
    ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.strokeStyle = 'rgba(56,189,248,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    for (const it of this._items) this._drawItem(ctx, it);

    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * (p.life / p.max)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Blade trail
    if (this._trail.length > 1) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      for (let i = 1; i < this._trail.length; i++) {
        const a = this._trail[i - 1];
        const b = this._trail[i];
        const age = 1 - (this._time - b.t) / 0.22;
        ctx.strokeStyle = `rgba(125,211,252,${Math.max(0, age) * 0.85})`;
        ctx.lineWidth = 2 + Math.max(0, age) * 7;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }

    ctx.textAlign = 'center';
    for (const p of this._popups) {
      ctx.globalAlpha = Math.min(1, p.life / (p.max * 0.6));
      ctx.fillStyle = p.color;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(p.text, Math.max(50, Math.min(W - 50, p.x)), p.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  _drawItem(ctx, it) {
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.rot);
    if (it.kind === 'bomb') {
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(5, -11);
      ctx.quadraticCurveTo(12, -20, 8, -25);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(8, -26, 3 + Math.sin(this._time * 14) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(-5, -5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'gold') {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16 + Math.sin(this._time * 8) * 5;
      const grad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 18);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.55, '#facc15');
      grad.addColorStop(1, '#ca8a04');
      ctx.fillStyle = grad;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 17 : 7.5;
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const f = it.fruit;
      const grad = ctx.createRadialGradient(-5, -6, 2, 0, 0, 17);
      grad.addColorStop(0, f.flesh);
      grad.addColorStop(0.32, f.color);
      grad.addColorStop(1, f.accent);
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 8;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (f.id === 'watermelon') {
        ctx.strokeStyle = 'rgba(6,78,59,0.8)';
        ctx.lineWidth = 2;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, 4 + Math.abs(k) * 3, 14, k * 0.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (f.id === 'pineapple') {
        ctx.strokeStyle = 'rgba(161,98,7,0.65)';
        ctx.lineWidth = 1.2;
        for (let k = -10; k <= 10; k += 5) {
          ctx.beginPath(); ctx.moveTo(-11, k - 5); ctx.lineTo(11, k + 5); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-11, k + 5); ctx.lineTo(11, k - 5); ctx.stroke();
        }
      } else if (f.id === 'orange') {
        ctx.fillStyle = 'rgba(255,237,213,0.55)';
        for (let a = 0; a < 6; a++) {
          const ang = (a * Math.PI) / 3;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 4, Math.sin(ang) * 4, 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (f.id === 'kiwi') {
        ctx.fillStyle = '#a3e635';
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a2e05';
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          ctx.beginPath(); ctx.arc(Math.cos(ang) * 5, Math.sin(ang) * 5, 1, 0, Math.PI * 2); ctx.fill();
        }
      }
      // highlight + stem
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(-5, -6, 4, 2.4, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(3, -21);
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(8, -19, 5, 2.5, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  render() {
    return html`
      <div style="max-width:460px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#0b132b,#070b1a);color:#fff;border-radius:16px;border:1px solid #1e293b;box-shadow:0 18px 40px rgba(2,6,23,.45);font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:18px;">🍉</span>
            <div>
              <div style="font-weight:800;font-size:15px;letter-spacing:.2px;">Fruit Ninja</div>
              <div style="font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.8px;">Slice · Combo · Dodge bombs</div>
            </div>
          </div>
          <div style="display:flex;gap:3px;align-items:center;">
            ${Object.keys(SPEEDS).map((t) => html`<button aria-label="Speed ${t}" title="Speed: ${t}" @click=${() => { this._tier = t; }} style="padding:4px 7px;border-radius:6px;border:0;background:${this._tier === t ? '#38bdf8' : '#1e293b'};color:${this._tier === t ? '#0f172a' : '#cbd5e1'};font-size:11px;font-weight:${this._tier === t ? 700 : 500};cursor:pointer;">${t}</button>`)}
            <button aria-label="${this._muted ? 'Unmute' : 'Mute'} sound" title="${this._muted ? 'Unmute' : 'Mute'}" @click=${() => this._toggleMute()} style="padding:4px 7px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:12px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._reset()} style="padding:4px 9px;border-radius:6px;border:0;background:#22c55e;color:#052e16;font-weight:800;font-size:11px;cursor:pointer;">Restart</button>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:7px 10px;">
          <span>Score: <b style="font-size:16px;color:#38bdf8;">${this._score}</b></span>
          <span style="color:#94a3b8;font-size:11px;">Best: <b style="color:#e2e8f0;">${this._best}</b></span>
          <span aria-label="${this._hearts} lives">${'❤️'.repeat(this._hearts)}${'🖤'.repeat(3 - this._hearts)}</span>
        </div>

        <div style="position:relative;line-height:0;">
          <canvas width="${W}" height="${H}"
            @pointerdown=${(e) => { e.preventDefault(); this._slicing = true; this._lastPt = null; try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} this._swipe(e); }}
            @pointermove=${(e) => this._swipe(e)}
            @pointerup=${() => { this._slicing = false; this._lastPt = null; }}
            @pointercancel=${() => { this._slicing = false; this._lastPt = null; }}
            @pointerleave=${() => { this._lastPt = null; }}
            style="width:100%;display:block;border-radius:12px;border:1px solid #1e293b;cursor:crosshair;touch-action:none;background:#0b132b;"></canvas>
          ${this._combo > 1 && !this._over ? html`
            <div style="position:absolute;top:10px;left:50%;transform:translateX(-50%);line-height:1;background:rgba(56,189,248,.16);border:1px solid #38bdf8;color:#7dd3fc;font-weight:800;font-size:12px;padding:4px 10px;border-radius:999px;pointer-events:none;">COMBO x${this._combo}</div>
          ` : ''}
          ${this._over ? html`
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(2,6,23,.78);border-radius:12px;line-height:1.2;padding:16px;text-align:center;">
              <div style="font-size:20px;font-weight:900;color:#f87171;letter-spacing:.5px;">GAME OVER</div>
              <div style="font-size:13px;color:#e2e8f0;">Score <b style="color:#38bdf8;">${this._score}</b> · Best <b>${this._best}</b></div>
              <div style="font-size:11px;color:#94a3b8;">${this._best === this._score && this._score > 0 ? 'New personal best!' : 'Bombs end the run instantly.'}</div>
              <button @click=${() => this._reset()} style="margin-top:4px;padding:8px 18px;border-radius:8px;border:0;background:#38bdf8;color:#082f49;font-weight:800;cursor:pointer;font-size:13px;">Play Again</button>
            </div>
          ` : ''}
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:8px;">Swipe or drag across fruit to slice. Chain fruit in one swipe for combos. Avoid bombs — don't let fruit fall.</div>
        <aiux-credit author="Prathviraj B" url="https://www.linkedin.com/posts/prathvirajbalakka_servicenow-aiux-servicenowcommunity-ugcPost-7504251657329795072-4IbG/"></aiux-credit>
      </div>
    `;
  }
}
