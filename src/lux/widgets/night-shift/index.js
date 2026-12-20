import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const MAP = [
  '1111111111',
  '1000000001',
  '1011001101',
  '1000000001',
  '1010000101',
  '1000110001',
  '1000000001',
  '1111111111',
];

@customElement('aiux-night-shift')
@name('Night Shift')
@description('Smooth 60fps Mini-Doom 3D raycaster in a dark data center with rogue security robots, weapon bob/recoil, minimap, and Web Audio SFX.')
export default class NightShiftWidget extends AIUXWidgetElement {
  static properties = {
    _shells: { type: Number, state: true },
    _hp: { type: Number, state: true },
    _kills: { type: Number, state: true },
    _totalRobots: { type: Number, state: true },
    _paused: { type: Boolean, state: true },
    _difficulty: { type: String, state: true },
    _over: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._difficulty = 'Normal';
    this._muted = isMuted();
    this._keys = {};
    this._reset();
  }

  _reset() {
    this._shells = 8;
    this._hp = 100;
    this._kills = 0;
    this._paused = false;
    this._over = '';
    this._copied = false;
    this._px = 1.5;
    this._py = 1.5;
    this._pa = 0.25;
    this._bob = 0;
    this._recoil = 0;
    this._flash = 0;
    this._robots = [
      { x: 5.5, y: 1.5, alive: true, hit: 0 },
      { x: 8.5, y: 3.5, alive: true, hit: 0 },
      { x: 4.5, y: 3.5, alive: true, hit: 0 },
      { x: 8.5, y: 6.5, alive: true, hit: 0 },
      { x: 2.5, y: 6.5, alive: true, hit: 0 },
      { x: 6.5, y: 6.5, alive: true, hit: 0 },
    ];
    this._totalRobots = this._robots.length;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._kd = (e) => {
        this._keys[e.key.toLowerCase()] = true;
        if (e.key === ' ') {
          e.preventDefault();
          this._shoot();
        }
      };
      this._ku = (e) => { this._keys[e.key.toLowerCase()] = false; };
      window.addEventListener('keydown', this._kd);
      window.addEventListener('keyup', this._ku);
      this._raf = requestAnimationFrame(() => this._loop());
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._kd);
      window.removeEventListener('keyup', this._ku);
    }
    cancelAnimationFrame(this._raf);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _shareScore() {
    const txt = `Night Shift (${this._difficulty}): neutralized ${this._kills}/${this._totalRobots} rogue robots with ${this._shells} shells left!`;
    try { navigator.clipboard.writeText(txt); } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; }, 2000);
  }

  _move(dx, dy) {
    const nx = this._px + dx;
    const ny = this._py + dy;
    if (MAP[Math.floor(this._py)]?.[Math.floor(nx)] === '0') this._px = nx;
    if (MAP[Math.floor(ny)]?.[Math.floor(this._px)] === '0') this._py = ny;
  }

  _shoot() {
    if (this._paused || this._over || this._shells <= 0) return;
    this._shells -= 1;
    this._flash = 5;
    this._recoil = 14;
    playSfx('shoot');

    // Hitscan check against visible robots near center crosshair
    let best = null;
    let bestDist = 99;
    for (const r of this._robots) {
      if (!r.alive) continue;
      const dx = r.x - this._px;
      const dy = r.y - this._py;
      const dist = Math.hypot(dx, dy);
      let ang = Math.atan2(dy, dx) - this._pa;
      while (ang > Math.PI) ang -= Math.PI * 2;
      while (ang < -Math.PI) ang += Math.PI * 2;
      if (Math.abs(ang) < 0.22 && dist < bestDist) {
        // Verify line of sight
        let blocked = false;
        for (let d = 0.2; d < dist; d += 0.1) {
          const rx = this._px + Math.cos(Math.atan2(dy, dx)) * d;
          const ry = this._py + Math.sin(Math.atan2(dy, dx)) * d;
          if (MAP[Math.floor(ry)]?.[Math.floor(rx)] !== '0') { blocked = true; break; }
        }
        if (!blocked) { bestDist = dist; best = r; }
      }
    }
    if (best) {
      best.alive = false;
      this._kills += 1;
      playSfx('score');
      if (this._kills >= this._totalRobots) {
        this._over = 'VICTORY! DATA CENTER SECURED';
        playSfx('win');
      }
    }
  }

  _loop() {
    const canvas = this.querySelector('canvas');
    if (canvas && !this._paused && !this._over) {
      // Smooth continuous movement
      const spd = 0.055;
      const rot = 0.045;
      let moving = false;
      if (this._keys['arrowleft'] || this._keys['a']) this._pa -= rot;
      if (this._keys['arrowright'] || this._keys['d']) this._pa += rot;
      if (this._keys['arrowup'] || this._keys['w']) { this._move(Math.cos(this._pa) * spd, Math.sin(this._pa) * spd); moving = true; }
      if (this._keys['arrowdown'] || this._keys['s']) { this._move(-Math.cos(this._pa) * spd, -Math.sin(this._pa) * spd); moving = true; }
      if (moving) this._bob += 0.16;
      if (this._recoil > 0) this._recoil *= 0.78;

      // Move rogue robots slowly toward player
      const rSpd = this._difficulty === 'Nightmare' ? 0.022 : 0.01;
      for (const r of this._robots) {
        if (!r.alive) continue;
        const dx = this._px - r.x;
        const dy = this._py - r.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.65 && dist < 5.5) {
          const nx = r.x + (dx / dist) * rSpd;
          const ny = r.y + (dy / dist) * rSpd;
          if (MAP[Math.floor(r.y)]?.[Math.floor(nx)] === '0') r.x = nx;
          if (MAP[Math.floor(ny)]?.[Math.floor(r.x)] === '0') r.y = ny;
        } else if (dist <= 0.65) {
          this._hp = Math.max(0, this._hp - 0.35);
          if (this._hp <= 0) {
            this._over = 'SHIFT TERMINATED';
            playSfx('gameover');
          }
        }
      }

      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      // Ceiling & floor gradients
      const cGrad = ctx.createLinearGradient(0, 0, 0, h / 2);
      cGrad.addColorStop(0, '#040a07'); cGrad.addColorStop(1, '#0c1f16');
      ctx.fillStyle = cGrad; ctx.fillRect(0, 0, w, h / 2);
      const fGrad = ctx.createLinearGradient(0, h / 2, 0, h);
      fGrad.addColorStop(0, '#0c1f16'); fGrad.addColorStop(1, '#06120c');
      ctx.fillStyle = fGrad; ctx.fillRect(0, h / 2, w, h / 2);

      const rays = 120;
      const fov = Math.PI / 3;
      const zBuf = new Float32Array(rays);
      for (let i = 0; i < rays; i++) {
        const angle = this._pa - fov / 2 + (i / rays) * fov;
        let dist = 0.05;
        let hitX = 0;
        while (dist < 12) {
          const rx = this._px + Math.cos(angle) * dist;
          const ry = this._py + Math.sin(angle) * dist;
          if (MAP[Math.floor(ry)]?.[Math.floor(rx)] !== '0') {
            hitX = (rx + ry) % 1;
            break;
          }
          dist += 0.04;
        }
        const corr = Math.max(0.15, dist * Math.cos(angle - this._pa));
        zBuf[i] = corr;
        const wallH = Math.min(h, (h / corr) * 0.85);
        const shade = Math.max(22, Math.min(175, Math.floor(185 - corr * 22)));
        const colW = w / rays + 1;
        const x0 = (i / rays) * w;
        const y0 = (h - wallH) / 2;
        ctx.fillStyle = `rgb(${Math.floor(shade * 0.25)}, ${shade}, ${Math.floor(shade * 0.5)})`;
        ctx.fillRect(x0, y0, colW, wallH);
        // Server rack LED blinks
        if (hitX > 0.42 && hitX < 0.52 && wallH > 35) {
          ctx.fillStyle = i % 3 === 0 ? '#34d399' : '#38bdf8';
          ctx.fillRect(x0, y0 + wallH * 0.35, colW, 3);
        }
      }

      // Draw depth-sorted rogue robots
      const sorted = this._robots
        .filter((r) => r.alive)
        .map((r) => ({ r, dist: Math.hypot(r.x - this._px, r.y - this._py) }))
        .sort((a, b) => b.dist - a.dist);

      for (const { r, dist } of sorted) {
        let ang = Math.atan2(r.y - this._py, r.x - this._px) - this._pa;
        while (ang > Math.PI) ang -= Math.PI * 2;
        while (ang < -Math.PI) ang += Math.PI * 2;
        if (Math.abs(ang) > fov * 0.65) continue;
        const sx = (0.5 + ang / fov) * w;
        const rayIdx = Math.max(0, Math.min(rays - 1, Math.floor((sx / w) * rays)));
        if (dist > zBuf[rayIdx]) continue;
        const size = Math.min(h * 0.75, (h / Math.max(0.3, dist)) * 0.55);
        const top = h / 2 - size * 0.45;
        // Robot chassis + glowing red visor
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(sx - size * 0.28, top, size * 0.56, size * 0.85);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(sx - size * 0.18, top + size * 0.18, size * 0.36, size * 0.12);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(sx - size * 0.1, top + size * 0.45, size * 0.2, size * 0.12);
      }

      // Crosshair
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 9, h / 2); ctx.lineTo(w / 2 + 9, h / 2);
      ctx.moveTo(w / 2, h / 2 - 9); ctx.lineTo(w / 2, h / 2 + 9);
      ctx.stroke();

      // Animated handgun with walk bob + recoil + muzzle flash
      const bobX = Math.sin(this._bob) * 5;
      const bobY = Math.abs(Math.cos(this._bob)) * 5 + this._recoil;
      if (this._flash > 0) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(w / 2 + bobX, h - 66 + bobY, 16, 0, Math.PI * 2);
        ctx.fill();
        this._flash -= 1;
      }
      ctx.fillStyle = '#374151';
      ctx.fillRect(w / 2 - 14 + bobX, h - 60 + bobY, 28, 60);
      ctx.fillStyle = '#111827';
      ctx.fillRect(w / 2 - 7 + bobX, h - 66 + bobY, 14, 16);

      // Minimap (top-left)
      const ms = 8;
      for (let y = 0; y < MAP.length; y++) {
        for (let x = 0; x < MAP[y].length; x++) {
          ctx.fillStyle = MAP[y][x] === '1' ? 'rgba(52,211,153,.35)' : 'rgba(0,0,0,.45)';
          ctx.fillRect(8 + x * ms, 8 + y * ms, ms - 1, ms - 1);
        }
      }
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(8 + this._px * ms - 2, 8 + this._py * ms - 2, 4, 4);
      ctx.fillStyle = '#ef4444';
      for (const r of this._robots) {
        if (r.alive) ctx.fillRect(8 + r.x * ms - 2, 8 + r.y * ms - 2, 4, 4);
      }
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    return html`
      <div style="max-width:780px;margin:0 auto;display:grid;grid-template-columns:210px 1fr;gap:14px;background:#090d0b;color:#ecfdf5;padding:18px;border-radius:14px;border:1px solid #1f3d2d;font-family:system-ui,sans-serif;">
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h2 style="margin:0;font-size:21px;letter-spacing:.04em;">NIGHT SHIFT.</h2>
            <button @click=${() => this._toggleMute()} style="border:1px solid #1f3d2d;background:#111c16;color:#fff;border-radius:6px;padding:3px 6px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
          </div>
          <div style="font-size:12px;color:#6ee7b7;">Neutralize rogue security robots.</div>
          <div style="font-size:13px;">HP: <strong style="color:#34d399;">${Math.ceil(this._hp)}%</strong></div>
          <div style="font-size:13px;">Robots: <strong style="color:#f43f5e;">${this._kills} / ${this._totalRobots}</strong></div>
          <div style="font-size:13px;">Shells: <strong>${this._shells} / 8</strong></div>
          <select .value=${this._difficulty} @change=${(e) => { this._difficulty = e.target.value; }} style="padding:6px;border-radius:6px;background:#111c16;color:#ecfdf5;border:1px solid #1f3d2d;">
            <option>Normal</option><option>Nightmare</option>
          </select>
          <button @click=${() => { this._paused = !this._paused; }} style="padding:8px;border:0;border-radius:8px;background:#f97316;color:#fff;font-weight:700;cursor:pointer;">${this._paused ? 'RESUME' : 'PAUSE'}</button>
          <button @click=${() => { this._shells = 8; playSfx('blip'); }} style="padding:7px;border:1px solid #1f3d2d;border-radius:8px;background:transparent;color:#a7f3d0;cursor:pointer;">Reload Shells</button>
          <div style="font-size:11px;color:#6b7280;margin-top:auto;">Hold WASD / Arrows • Space or Click to fire</div>
        </div>

        <div style="position:relative;">
          <canvas width="500" height="330" @click=${() => this._shoot()} style="width:100%;border-radius:10px;border:1px solid #1f3d2d;cursor:crosshair;display:block;"></canvas>
          ${this._over ? html`
            <div style="position:absolute;inset:0;background:rgba(4,10,7,.88);border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:20px;text-align:center;">
              <div style="font-size:22px;font-weight:900;color:${this._over.startsWith('VICTORY') ? '#34d399' : '#f43f5e'};">${this._over}</div>
              <div style="font-size:13px;color:#d1fae5;">Robots Neutralized: <strong>${this._kills}/${this._totalRobots}</strong></div>
              <div style="display:flex;gap:8px;">
                <button @click=${() => this._reset()} style="padding:8px 16px;border:0;border-radius:8px;background:#34d399;color:#052e16;font-weight:800;cursor:pointer;">Play Again</button>
                <button @click=${() => this._shareScore()} style="padding:8px 14px;border:1px solid #1f3d2d;border-radius:8px;background:#111c16;color:#ecfdf5;cursor:pointer;">${this._copied ? 'Copied!' : 'Share Score'}</button>
              </div>
            </div>
          ` : ''}
        </div>

        <div style="grid-column:1 / -1;">
          <aiux-credit author="Feodor Venetsianov" url="https://www.linkedin.com/posts/feodorv_servicenow-aiux-aiexperiencelab-ugcPost-7502451279785353216-OjKK/"></aiux-credit>
        </div>
      </div>
    `;
  }
}
