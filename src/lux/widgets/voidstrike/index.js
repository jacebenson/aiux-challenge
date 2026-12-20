import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const W = 320;
const H = 250;
const PLAYER_Y = 228;
const BEST_KEY = 'jsn_voidstrike_hi';

@customElement('aiux-voidstrike')
@name('Voidstrike')
@description('Retro vertical space shooter with enemy formations, power-ups, and boss fights.')
export default class VoidstrikeWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _wave: { type: Number, state: true },
    _lives: { type: Number, state: true },
    _status: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _hasSpread: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem(BEST_KEY) || 0) : 0;
    this._muted = isMuted();
    this._keys = {};
    this._frame = 0;
    this._stars = Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.8 }));
    this._onDown = (e) => {
      const k = e.key.toLowerCase();
      if ((k === ' ' || k === 'arrowleft' || k === 'arrowright' || k === 'arrowup' || k === 'arrowdown') && this._status === 'running' && !e.repeat) e.preventDefault();
      this._keys[k] = true;
      if (k === 'enter' && this._status !== 'running') this._start();
    };
    this._onUp = (e) => { this._keys[e.key.toLowerCase()] = false; };
    this._resetRun();
    this._status = 'ready';
  }

  _resetRun() {
    this._score = 0;
    this._wave = 1;
    this._lives = 3;
    this._px = 160;
    this._bullets = [];
    this._enemyBullets = [];
    this._enemies = [];
    this._drops = [];
    this._particles = [];
    this._spread = false;
    this._rapid = false;
    this._hasSpread = false;
    this._cooldown = 0;
    this._invuln = 0;
    this._fireHeld = false;
    this._pointerX = null;
    this._padDir = 0;
    this._banner = 0;
    this._bannerText = '';
    this._frame = 0;
  }

  _start() {
    this._resetRun();
    this._status = 'running';
    this._spawnWave();
    playSfx('blip');
    cancelAnimationFrame(this._raf);
    this._loop();
  }

  _end() {
    this._status = 'over';
    playSfx('gameover');
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem(BEST_KEY, String(this._best)); } catch {}
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _spawnWave() {
    this._enemyBullets = [];
    this._banner = 110;
    if (this._wave % 3 === 0) {
      this._enemies = [{ x: 160, y: 48, hp: 10 + this._wave * 3, maxHp: 10 + this._wave * 3, boss: true, dx: 2.1 + this._wave * 0.12, fire: 60 }];
      this._bannerText = `WAVE ${this._wave} • BOSS INBOUND`;
    } else {
      const count = 8;
      const spd = 1.25 + this._wave * 0.16;
      this._enemies = Array.from({ length: count }, (_, i) => ({
        x: 42 + (i % 4) * 76,
        y: 34 + Math.floor(i / 4) * 32,
        hp: 1,
        boss: false,
        dx: spd,
        fire: 70 + Math.random() * 130,
      }));
      this._bannerText = `WAVE ${this._wave}`;
    }
  }

  _shoot() {
    if (this._status !== 'running') return;
    if (this._cooldown > 0) return;
    this._cooldown = this._rapid ? 6 : 10;
    this._bullets.push({ x: this._px, y: PLAYER_Y - 18, dx: 0 });
    if (this._spread) {
      this._bullets.push({ x: this._px, y: PLAYER_Y - 14, dx: -1.7 }, { x: this._px, y: PLAYER_Y - 14, dx: 1.7 });
    }
    playSfx('shoot');
  }

  _burst(x, y, color, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 0.8 + Math.random() * 2.6;
      this._particles.push({ x, y, dx: Math.cos(a) * s, dy: Math.sin(a) * s, life: 1, color });
    }
  }

  _damage() {
    if (this._invuln > 0 || this._status !== 'running') return;
    this._lives -= 1;
    this._invuln = 100;
    this._burst(this._px, PLAYER_Y, '#38bdf8', 14);
    playSfx('hit');
    if (this._lives <= 0) this._end();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onDown);
    window.addEventListener('keyup', this._onUp);
  }

  firstUpdated() {
    this._raf = requestAnimationFrame(() => this._loop());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onDown);
    window.removeEventListener('keyup', this._onUp);
    cancelAnimationFrame(this._raf);
  }

  _loop() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c) {
      const ctx = c.getContext('2d');
      if (this._status === 'running') this._update();
      this._draw(ctx);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  _update() {
    this._frame += 1;
    const k = this._keys;
    let dir = 0;
    if (k.arrowleft || k.a) dir -= 1;
    if (k.arrowright || k.d) dir += 1;
    if (this._padDir) dir = this._padDir;
    if (dir) this._px += dir * 4.6;
    if (this._pointerX !== null) {
      const d = this._pointerX - this._px;
      this._px += Math.max(-5, Math.min(5, d * 0.35));
    }
    this._px = Math.max(18, Math.min(W - 18, this._px));

    if (this._cooldown > 0) this._cooldown -= 1;
    if (k[' '] || this._fireHeld) this._shoot();
    if (this._invuln > 0) this._invuln -= 1;
    if (this._banner > 0) this._banner -= 1;

    for (const b of this._bullets) { b.y -= 6.4; b.x += b.dx; }
    this._bullets = this._bullets.filter((b) => b.y > -12 && b.x > -8 && b.x < W + 8);

    // Enemy movement
    let bounce = false;
    for (const e of this._enemies) {
      e.x += e.dx;
      const half = e.boss ? 26 : 12;
      if (e.x < 18 + half || e.x > W - 18 - half) bounce = true;
    }
    if (bounce) {
      for (const e of this._enemies) {
        e.dx *= -1;
        e.y += e.boss ? 4 : 8;
        e.x = Math.max(22, Math.min(W - 22, e.x));
      }
    }

    // Enemy fire
    for (const e of this._enemies) {
      e.fire -= 1;
      if (e.fire <= 0 && e.y < 200) {
        if (e.boss) {
          e.fire = 44;
          for (const dx of [-1.3, 0, 1.3]) this._enemyBullets.push({ x: e.x, y: e.y + 16, dx, dy: 2.3 });
        } else {
          e.fire = Math.max(55, 130 + Math.random() * 120 - this._wave * 10);
          const aim = Math.max(-1.4, Math.min(1.4, (this._px - e.x) / 120));
          this._enemyBullets.push({ x: e.x, y: e.y + 10, dx: aim, dy: 2.1 + this._wave * 0.1 });
        }
      }
    }
    for (const eb of this._enemyBullets) { eb.x += eb.dx; eb.y += eb.dy; }
    this._enemyBullets = this._enemyBullets.filter((eb) => eb.y < H + 10 && eb.x > -10 && eb.x < W + 10);

    // Bullet vs enemy
    for (const b of this._bullets) {
      if (b.y < -50) continue;
      for (const e of this._enemies) {
        if (e.hp <= 0) continue;
        const hw = e.boss ? 26 : 12;
        const hh = e.boss ? 16 : 10;
        if (Math.abs(b.x - e.x) < hw && Math.abs(b.y - e.y) < hh) {
          b.y = -99;
          e.hp -= 1;
          this._burst(b.x, b.y, e.boss ? '#c084fc' : '#fca5a5', 3);
          if (e.hp <= 0) {
            this._score += e.boss ? 500 : 25;
            this._burst(e.x, e.y, e.boss ? '#a855f7' : '#ef4444', e.boss ? 26 : 12);
            playSfx(e.boss ? 'win' : 'score');
            if (e.boss) {
              this._spread = true;
              this._rapid = true;
              this._hasSpread = true;
              this._drops.push({ x: e.x, y: e.y, kind: 'life' });
            } else if (Math.random() < 0.16) {
              this._drops.push({ x: e.x, y: e.y, kind: Math.random() < 0.55 ? 'spread' : 'life' });
            }
          }
          break;
        }
      }
    }
    this._enemies = this._enemies.filter((e) => e.hp > 0);

    // Drops
    for (const d of this._drops) d.y += 1.7;
    this._drops = this._drops.filter((d) => {
      if (Math.abs(d.x - this._px) < 15 && Math.abs(d.y - PLAYER_Y) < 14) {
        if (d.kind === 'spread') { this._spread = true; this._hasSpread = true; this._banner = 70; this._bannerText = 'SPREAD SHOT!'; }
        else { this._lives = Math.min(3, this._lives + 1); this._banner = 70; this._bannerText = 'HULL REPAIRED +1'; }
        playSfx('score');
        this._burst(d.x, d.y, '#34d399', 8);
        return false;
      }
      return d.y < H + 12;
    });

    // Enemy bullets vs player
    if (this._invuln <= 0) {
      for (const eb of this._enemyBullets) {
        if (Math.abs(eb.x - this._px) < 11 && Math.abs(eb.y - PLAYER_Y) < 12) {
          eb.y = H + 99;
          this._damage();
          break;
        }
      }
    }

    // Enemies reaching the bottom
    const breach = this._enemies.filter((e) => e.y > (e.boss ? 200 : 216));
    if (breach.length) {
      this._enemies = this._enemies.filter((e) => !breach.includes(e));
      this._damage();
    }

    // Wave clear
    if (this._status === 'running' && this._enemies.length === 0) {
      this._wave += 1;
      this._spawnWave();
      playSfx('blip');
    }

    for (const p of this._particles) { p.x += p.dx; p.y += p.dy; p.life -= 0.05; }
    this._particles = this._particles.filter((p) => p.life > 0);
  }

  _draw(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#020617');
    g.addColorStop(0.6, '#0b0a24');
    g.addColorStop(1, '#140b2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Nebula glow
    const neb = ctx.createRadialGradient(W * 0.7, 70, 4, W * 0.7, 70, 120);
    neb.addColorStop(0, 'rgba(168,85,247,0.18)');
    neb.addColorStop(1, 'rgba(168,85,247,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, W, H);

    // Starfield
    for (const s of this._stars) {
      const y = (s.y + this._frame * s.s * 0.55) % H;
      ctx.globalAlpha = 0.35 + s.s * 0.3;
      ctx.fillStyle = s.s > 1.5 ? '#e0f2fe' : '#94a3b8';
      ctx.fillRect(s.x, y, s.s > 1.5 ? 2 : 1, s.s > 1.5 ? 2 : 1);
    }
    ctx.globalAlpha = 1;

    // Drops
    for (const d of this._drops) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.fillStyle = d.kind === 'spread' ? '#c084fc' : '#34d399';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0b1024';
      ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d.kind === 'spread' ? 'S' : '+', 0, 1);
      ctx.restore();
    }

    // Enemies
    for (const e of this._enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.boss) {
        const pulse = 1 + Math.sin(this._frame * 0.1) * 0.05;
        ctx.scale(pulse, pulse);
        ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#7e22ce';
        ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(-26, -6); ctx.lineTo(-16, -16); ctx.lineTo(16, -16); ctx.lineTo(26, -6); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(-14, -10, 28, 8);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(0, 2, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(-9, 6, 5, 3); ctx.fillRect(4, 6, 5, 3);
        ctx.restore();
      } else {
        // Retro invader: wings + body + eyes
        ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 8;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(-12, 0); ctx.lineTo(-8, -8); ctx.lineTo(8, -8); ctx.lineTo(12, 0);
        ctx.lineTo(8, 8); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(-9, 3, 18, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-5, -3, 3, 3); ctx.fillRect(2, -3, 3, 3);
        ctx.restore();
      }
    }

    // Boss HP bar
    const boss = this._enemies.find((e) => e.boss);
    if (boss) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(50, 10, W - 100, 6);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(50, 10, (W - 100) * Math.max(0, boss.hp / boss.maxHp), 6);
      ctx.fillStyle = '#e9d5ff'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
      ctx.fillText('VOID DREADNOUGHT', W / 2, 26);
    }

    // Player bullets
    for (const b of this._bullets) {
      ctx.save();
      ctx.shadowColor = '#fde047'; ctx.shadowBlur = 8;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(b.x - 2, b.y, 4, 10);
      ctx.restore();
    }
    // Enemy bullets
    for (const eb of this._enemyBullets) {
      ctx.save();
      ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 8;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.arc(eb.x, eb.y, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Player ship
    if (!(this._invuln > 0 && Math.floor(this._frame / 4) % 2 === 0)) {
      ctx.save();
      ctx.translate(this._px, PLAYER_Y);
      // Engine flame
      ctx.fillStyle = this._frame % 4 < 2 ? '#f97316' : '#facc15';
      ctx.beginPath(); ctx.moveTo(-4, 12); ctx.lineTo(0, 20 + Math.random() * 4); ctx.lineTo(4, 12); ctx.closePath(); ctx.fill();
      ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(-13, 12); ctx.lineTo(0, 7); ctx.lineTo(13, 12); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-4, 6); ctx.lineTo(4, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-14, 8, 6, 5); ctx.fillRect(8, 8, 6, 5);
      ctx.restore();
    }
    if (this._invuln > 0) {
      ctx.strokeStyle = 'rgba(56,189,248,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this._px, PLAYER_Y, 22, 0, Math.PI * 2); ctx.stroke();
    }

    // Particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Wave banner
    if (this._banner > 0 && this._status === 'running') {
      ctx.globalAlpha = Math.min(1, this._banner / 30);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this._bannerText, W / 2, H / 2 - 20);
      ctx.globalAlpha = 1;
    }
  }

  render() {
    const running = this._status === 'running';
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#050816,#030712);color:#f8fafc;border-radius:16px;border:1px solid #1e293b;font-family:ui-monospace,monospace;box-shadow:0 14px 44px rgba(0,0,0,.55);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div>
            <div style="font-size:11px;letter-spacing:.16em;color:#a855f7;font-weight:700;">VERTICAL SHOOTER</div>
            <div style="font-size:19px;font-weight:900;">🚀 VOIDSTRIKE</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button @click=${() => this._toggleMute()} title="Toggle sound" style="padding:6px 8px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._start()} style="padding:6px 12px;border-radius:8px;border:0;background:#38bdf8;color:#030712;font-weight:800;cursor:pointer;">${running ? 'Restart' : 'Start'}</button>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;background:rgba(255,255,255,.04);border:1px solid #1e293b;border-radius:9px;padding:6px 10px;">
          <span>Score <strong style="color:#fde047;">${this._score}</strong></span>
          <span>Wave <strong style="color:#c084fc;">${this._wave}</strong></span>
          <span>Hull <strong style="color:#f87171;">${'❤'.repeat(Math.max(0, this._lives))}${'♡'.repeat(Math.max(0, 3 - this._lives))}</strong></span>
          <span style="color:#94a3b8;">Best ${this._best}</span>
          ${this._hasSpread ? html`<span style="color:#c084fc;">✦ SPREAD</span>` : ''}
        </div>

        <div style="position:relative;">
          <canvas width="${W}" height="${H}"
            @pointermove=${(e) => { const r = e.currentTarget.getBoundingClientRect(); this._pointerX = Math.max(18, Math.min(W - 18, ((e.clientX - r.left) / r.width) * W)); }}
            @pointerdown=${(e) => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); this._pointerX = Math.max(18, Math.min(W - 18, ((e.clientX - r.left) / r.width) * W)); }}
            @pointerleave=${() => { this._pointerX = null; }}
            @pointercancel=${() => { this._pointerX = null; }}
            style="width:100%;border-radius:12px;border:1px solid #1e293b;display:block;touch-action:none;cursor:crosshair;"></canvas>
          ${this._status === 'ready' ? html`
            <div style="position:absolute;inset:0;background:rgba(2,6,23,.86);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:18px;font-family:system-ui,sans-serif;">
              <div style="font-size:22px;font-weight:900;color:#38bdf8;">VOIDSTRIKE</div>
              <div style="font-size:12px;color:#cbd5e1;line-height:1.55;">Move with <strong>← → / A D</strong> or drag on the radar.<br/>Hold <strong>Space</strong> or FIRE to shoot. Clear waves, grab power-ups, defeat the boss every 3rd wave.<br/>You have 3 hull points.</div>
              <button @click=${() => this._start()} style="margin-top:4px;padding:9px 24px;border-radius:10px;border:0;background:#38bdf8;color:#030712;font-weight:900;font-size:14px;cursor:pointer;">Launch</button>
            </div>
          ` : ''}
          ${this._status === 'over' ? html`
            <div style="position:absolute;inset:0;background:rgba(2,6,23,.9);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:16px;font-family:system-ui,sans-serif;">
              <div style="font-size:24px;font-weight:900;color:#f43f5e;">GAME OVER</div>
              <div style="font-size:12px;color:#e2e8f0;">Score <strong>${this._score}</strong> • Wave <strong>${this._wave}</strong> • Best <strong>${this._best}</strong></div>
              <button @click=${(e) => { e.stopPropagation(); this._start(); }} style="margin-top:4px;padding:9px 22px;border-radius:10px;border:0;background:#38bdf8;color:#030712;font-weight:900;font-size:14px;cursor:pointer;">Play Again</button>
            </div>
          ` : ''}
        </div>

        <div style="display:flex;justify-content:space-between;gap:6px;margin-top:8px;">
          <button @pointerdown=${(e) => { e.preventDefault(); this._padDir = -1; }} @pointerup=${() => { this._padDir = 0; }} @pointerleave=${() => { this._padDir = 0; }} @pointercancel=${() => { this._padDir = 0; }} style="flex:1;padding:10px;border-radius:8px;border:1px solid #334155;background:#111827;color:#fff;font-size:15px;cursor:pointer;touch-action:none;">◀</button>
          <button @pointerdown=${(e) => { e.preventDefault(); this._fireHeld = true; this._shoot(); }} @pointerup=${() => { this._fireHeld = false; }} @pointerleave=${() => { this._fireHeld = false; }} @pointercancel=${() => { this._fireHeld = false; }} style="flex:2;padding:10px;border-radius:8px;border:0;background:#ef4444;color:#fff;font-weight:800;cursor:pointer;touch-action:none;">FIRE (Space)</button>
          <button @pointerdown=${(e) => { e.preventDefault(); this._padDir = 1; }} @pointerup=${() => { this._padDir = 0; }} @pointerleave=${() => { this._padDir = 0; }} @pointercancel=${() => { this._padDir = 0; }} style="flex:1;padding:10px;border-radius:8px;border:1px solid #334155;background:#111827;color:#fff;font-size:15px;cursor:pointer;touch-action:none;">▶</button>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:8px;min-height:16px;">${running ? '← → / A D to move • Hold Space or FIRE to shoot • Boss every 3rd wave' : this._status === 'over' ? 'Ship destroyed — launch again to retry.' : 'Press Start to launch.'}</div>
        <aiux-credit author="Skyler Martin" url="https://www.linkedin.com/posts/skylermartin65_i-built-a-video-game-inside-servicenow-ugcPost-7527460169912397824-dKi1/"></aiux-credit>
      </div>
    `;
  }
}
