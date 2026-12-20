import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 400;
const H = 300;
const GROUND_Y = 276;
const BIRD_X = 92;
const BIRD_R = 12;
const PIPE_W = 46;

@customElement('aiux-flappy-now')
@name('Flappy Now')
@description('One-tap Flappy Bird on a sky-blue canvas with animated scenery, green pipes, scaling difficulty, best score, and Web Audio SFX.')
export default class FlappyNowWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _state: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
    _newBest: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_flappy_best') || 0) : 0;
    this._state = 'ready';
    this._muted = isMuted();
    this._copied = false;
    this._newBest = false;
    this._by = 150;
    this._vy = 0;
    this._pipes = [];
    this._particles = [];
    this._time = 0;
    this._scroll = 0;
    this._flapAnim = 0;
    this._shake = 0;
    this._flash = 0;
    this._raf = null;
    this._last = 0;
    this._onKey = (e) => this._key(e);
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKey);
      this._last = 0;
      this._raf = requestAnimationFrame((t) => this._loop(t));
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    cancelAnimationFrame(this._raf);
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKey);
  }

  _key(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (!e.repeat) this._flap();
    }
    if ((e.code === 'KeyR' || e.code === 'Enter') && (this._state === 'over' || this._state === 'ready') && !e.repeat) {
      e.preventDefault();
      this._restart();
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _restart() {
    this._score = 0;
    this._by = 150;
    this._vy = 0;
    this._pipes = [];
    this._particles = [];
    this._flapAnim = 0;
    this._shake = 0;
    this._flash = 0;
    this._newBest = false;
    this._state = 'play';
    this._flap();
  }

  _flap() {
    if (this._state === 'over') {
      // Preserve original one-tap restart on the canvas.
      this._restart();
      return;
    }
    if (this._state === 'ready') {
      this._state = 'play';
      this._vy = 0;
    }
    this._vy = -300;
    this._flapAnim = 0.18;
    playSfx('blip');
    for (let i = 0; i < 3; i++) {
      this._particles.push({
        x: BIRD_X - 10,
        y: this._by + 4 + Math.random() * 6,
        vx: -30 - Math.random() * 50,
        vy: 20 + Math.random() * 40,
        life: 0.4,
        max: 0.4,
        color: 'rgba(224,242,254,0.8)',
        size: 2 + Math.random() * 2,
      });
    }
  }

  _die() {
    if (this._state !== 'play') return;
    this._state = 'over';
    this._shake = 9;
    this._flash = 1;
    const newBest = this._score > this._best;
    if (newBest) {
      this._best = this._score;
      try { localStorage.setItem('jsn_flappy_best', String(this._best)); } catch {}
      this._newBest = true;
    }
    playSfx('hit');
    setTimeout(() => { if (this._state === 'over') playSfx('gameover'); }, 120);
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 170;
      this._particles.push({
        x: BIRD_X,
        y: this._by,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.6,
        max: 0.6,
        color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#81b5a1' : '#e0f2fe',
        size: 2 + Math.random() * 2.5,
      });
    }
  }

  _share() {
    const txt = `Flappy Now: scored ${this._score} (best ${this._best})! 🐦`;
    try {
      if (navigator.share) navigator.share({ title: 'Flappy Now', text: txt }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; this.requestUpdate(); }, 2000);
  }

  _medal() {
    if (this._score >= 20) return { label: 'PLATINUM', color: '#e0f2fe' };
    if (this._score >= 12) return { label: 'GOLD', color: '#fde047' };
    if (this._score >= 6) return { label: 'SILVER', color: '#cbd5e1' };
    return { label: 'BRONZE', color: '#d97706' };
  }

  _update(dt) {
    this._time += dt;
    this._flapAnim = Math.max(0, this._flapAnim - dt);
    this._shake *= Math.pow(0.002, dt);
    this._flash = Math.max(0, this._flash - dt * 3);
    const speed = Math.min(260, 150 + this._score * 7);
    if (this._state === 'play') {
      this._scroll += speed * dt;
      this._vy = Math.min(520, this._vy + 1080 * dt);
      this._by += this._vy * dt;
      const gap = Math.max(86, 118 - this._score * 2.2);
      const last = this._pipes[this._pipes.length - 1];
      if (!last || last.x < W - 190) {
        const top = 34 + Math.random() * (GROUND_Y - gap - 68);
        this._pipes.push({ x: W + 10, top, gap, scored: false, w: PIPE_W });
      }
      for (let i = this._pipes.length - 1; i >= 0; i--) {
        const p = this._pipes[i];
        p.x -= speed * dt;
        if (!p.scored && p.x + p.w < BIRD_X) {
          p.scored = true;
          this._score += 1;
          playSfx('score');
          this._particles.push({ x: BIRD_X + 10, y: this._by, vx: 40, vy: -50, life: 0.5, max: 0.5, color: '#fde047', size: 4 });
        }
        const withinX = BIRD_X + BIRD_R > p.x && BIRD_X - BIRD_R < p.x + p.w;
        if (withinX && (this._by - BIRD_R < p.top || this._by + BIRD_R > p.top + p.gap)) {
          this._die();
        }
        if (p.x + p.w < -20) this._pipes.splice(i, 1);
      }
      if (this._by - BIRD_R < 0 || this._by + BIRD_R > GROUND_Y) {
        this._by = Math.max(BIRD_R, Math.min(GROUND_Y - BIRD_R, this._by));
        this._die();
      }
    } else if (this._state === 'ready') {
      this._scroll += 40 * dt;
      this._by = 150 + Math.sin(this._time * 3.2) * 7;
    } else if (this._state === 'over') {
      // Bird falls to the ground after a hit.
      if (this._by + BIRD_R < GROUND_Y) {
        this._vy = Math.min(520, this._vy + 1080 * dt);
        this._by = Math.min(GROUND_Y - BIRD_R, this._by + this._vy * dt);
      }
    }
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
      if (p.life <= 0) this._particles.splice(i, 1);
    }
  }

  _drawBird(ctx, time) {
    const tilt = Math.max(-0.5, Math.min(1.1, this._vy / 520));
    ctx.save();
    ctx.translate(BIRD_X, this._by);
    ctx.rotate(this._state === 'over' ? 0.5 : tilt);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 15, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // body — ServiceNow-inspired teal bird
    const body = ctx.createLinearGradient(0, -14, 0, 14);
    body.addColorStop(0, '#7dd3fc');
    body.addColorStop(0.45, '#2dd4bf');
    body.addColorStop(1, '#0f766e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // belly
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.ellipse(-1, 5, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // wing (flaps on tap, idles otherwise)
    const flap = this._flapAnim > 0 ? -0.9 : Math.sin(time * 12) * 0.35;
    ctx.save();
    ctx.translate(-4, 0);
    ctx.rotate(flap);
    ctx.fillStyle = '#0e7490';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.ellipse(1, -1, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(7, -5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(8.5, -5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // beak
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(12, -1);
    ctx.lineTo(22, 1);
    ctx.lineTo(12, 4);
    ctx.closePath();
    ctx.fill();
    // tiny logo plate
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 5px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('NOW', -5, 7);
    ctx.restore();
  }

  _drawCloud(ctx, x, y, s) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(x, y, 14 * s, 0, Math.PI * 2);
    ctx.arc(x + 16 * s, y - 6 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(x + 36 * s, y, 14 * s, 0, Math.PI * 2);
    ctx.fillRect(x, y, 36 * s, 14 * s);
    ctx.fill();
  }

  _draw(time) {
    const c = (this.shadowRoot || this).querySelector('canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (this._shake > 0.2) ctx.translate((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#0c4a6e');
    sky.addColorStop(0.45, '#38bdf8');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Sun
    ctx.fillStyle = 'rgba(254,240,138,0.85)';
    ctx.beginPath();
    ctx.arc(338, 54, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(254,240,138,0.2)';
    ctx.beginPath();
    ctx.arc(338, 54, 40, 0, Math.PI * 2);
    ctx.fill();
    // Parallax clouds
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 137 - this._scroll * 0.18) % 520 + 520) % 520 - 60;
      this._drawCloud(ctx, cx, 40 + (i % 3) * 34, 0.7 + (i % 2) * 0.35);
    }
    // Scrolling skyline (Now Platform towers)
    ctx.fillStyle = '#0369a1';
    const off = (this._scroll * 0.35) % 80;
    for (let i = -1; i < 7; i++) {
      const bx = i * 80 - off;
      const bh = 26 + ((i * 37 + 400) % 40);
      ctx.fillRect(bx, GROUND_Y - 14 - bh, 44, bh);
      ctx.fillStyle = 'rgba(224,242,254,0.35)';
      for (let wy = GROUND_Y - 14 - bh + 6; wy < GROUND_Y - 20; wy += 9) {
        for (let wx = bx + 6; wx < bx + 38; wx += 10) ctx.fillRect(wx, wy, 4, 4);
      }
      ctx.fillStyle = '#0369a1';
    }
    // Distant hills
    ctx.fillStyle = '#0d9488';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let hx = 0; hx <= W; hx += 20) {
      ctx.lineTo(hx, GROUND_Y - 28 - Math.sin((hx + this._scroll * 0.25) / 46) * 14);
    }
    ctx.lineTo(W, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Pipes
    for (const p of this._pipes) {
      this._drawPipe(ctx, p.x, 0, p.w, p.top, false);
      this._drawPipe(ctx, p.x, p.top + p.gap, p.w, GROUND_Y - p.top - p.gap, true);
    }

    // Ground
    const ground = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    ground.addColorStop(0, '#22c55e');
    ground.addColorStop(0.25, '#15803d');
    ground.addColorStop(1, '#052e16');
    ctx.fillStyle = ground;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = 'rgba(134,239,172,0.35)';
    const goff = this._scroll % 24;
    for (let gx = -24; gx < W + 24; gx += 24) {
      ctx.beginPath();
      ctx.moveTo(gx - goff, GROUND_Y + 4);
      ctx.lineTo(gx - goff + 12, GROUND_Y + 4);
      ctx.lineTo(gx - goff + 6, GROUND_Y + 12);
      ctx.lineTo(gx - goff - 6, GROUND_Y + 12);
      ctx.closePath();
      ctx.fill();
    }

    // Particles behind bird
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    this._drawBird(ctx, time);

    // Score during play
    if (this._state === 'play' || this._state === 'over') {
      ctx.textAlign = 'center';
      ctx.font = '900 40px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(15,23,42,0.35)';
      ctx.fillText(String(this._score), W / 2 + 2, 58);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(15,23,42,0.8)';
      ctx.lineWidth = 4;
      ctx.strokeText(String(this._score), W / 2, 56);
      ctx.fillText(String(this._score), W / 2, 56);
    }

    // Ready prompt
    if (this._state === 'ready') {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(8,47,73,0.55)';
      this._roundRect(ctx, 70, 104, 260, 86, 14);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.fillText('FLAPPY NOW', W / 2, 138);
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = '#bae6fd';
      ctx.fillText('Tap, click, or press Space to flap', W / 2, 162);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`Best: ${this._best}`, W / 2, 180);
    }

    if (this._flash > 0) {
      ctx.fillStyle = `rgba(248,113,113,${this._flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  _drawPipe(ctx, x, y, w, h, capBottom) {
    if (h <= 0) return;
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#15803d');
    grad.addColorStop(0.25, '#4ade80');
    grad.addColorStop(0.6, '#22c55e');
    grad.addColorStop(1, '#14532d');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 8, y, 5, h);
    // rim cap at the open end
    const capH = 14;
    const cy = capBottom ? y : y + h - capH;
    ctx.fillStyle = grad;
    ctx.fillRect(x - 4, cy, w + 8, capH);
    ctx.strokeStyle = 'rgba(5,46,22,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4, cy, w + 8, capH);
    ctx.strokeStyle = 'rgba(5,46,22,0.5)';
    ctx.strokeRect(x, y, w, h);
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

  _loop(ts) {
    if (!this.isConnected) return;
    if (!this._last) this._last = ts;
    const dt = Math.min(0.04, Math.max(0, (ts - this._last) / 1000));
    this._last = ts;
    this._update(dt);
    this._draw(ts / 1000);
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  render() {
    const medal = this._medal();
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:#0f172a;color:#fff;border-radius:14px;border:1px solid #1e293b;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:14px;gap:8px;">
          <strong>Flappy Now</strong>
          <span>Score: <b style="color:#7dd3fc;">${this._score}</b> · Best: <b style="color:#fde047;">${this._best}</b></span>
          <button @click=${() => this._toggleMute()} title="Mute sound" style="border:1px solid #334155;background:#1e293b;color:#fff;border-radius:6px;padding:3px 7px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
        </div>
        <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid #1e293b;background:#0c4a6e;">
          <canvas width="${W}" height="${H}" @click=${() => this._flap()} style="width:100%;display:block;cursor:pointer;touch-action:manipulation;"></canvas>
          ${this._state === 'over' ? html`
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(2,6,23,0.66);pointer-events:none;">
              <div style="font-size:22px;font-weight:900;letter-spacing:.04em;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.6);">GAME OVER</div>
              <div style="font-size:13px;color:#e2e8f0;">Score <b style="color:#7dd3fc;font-size:18px;">${this._score}</b> · Best <b style="color:#fde047;">${this._best}</b></div>
              <div style="font-size:11px;font-weight:800;letter-spacing:.12em;color:${medal.color};">${medal.label} MEDAL</div>
              ${this._newBest ? html`<div style="font-size:12px;font-weight:700;color:#fde047;">🏆 NEW BEST!</div>` : ''}
              <div style="display:flex;gap:8px;margin-top:4px;pointer-events:auto;">
                <button @click=${(e) => { e.stopPropagation(); this._restart(); }} style="padding:7px 14px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Play Again</button>
                <button @click=${(e) => { e.stopPropagation(); this._share(); }} style="padding:7px 14px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">${this._copied ? 'Copied!' : 'Share'}</button>
              </div>
            </div>
          ` : ''}
        </div>
        <div style="margin-top:8px;font-size:11px;color:#94a3b8;line-height:1.6;">
          Tap / click / <b>Space</b> to flap · fly through the pipe gaps · avoid the ground and ceiling · <b>R</b> restarts. Pipes get faster and tighter as your score climbs.
        </div>
        <aiux-credit author="Travis Rogers" url="https://www.linkedin.com/posts/travisarogers_servicenow-aiux-vibecode-ugcPost-7503325456775925760-Yemz/"></aiux-credit>
      </div>
    `;
  }
}
