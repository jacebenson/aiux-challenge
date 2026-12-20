import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const KEYS = ['d', 'f', 'j', 'k'];
const COLORS = ['#22c55e', '#ef4444', '#eab308', '#38bdf8'];
const W = 320;
const H = 240;
const LANE_X = (i) => 40 + i * 80;
const TARGET_Y = 196;
const NOTE_SPEED = 3.0;
const HIT_WINDOW = 26;
const TOTAL_NOTES = 44;
const BEST_KEY = 'jsn_timeline_hero_hi';

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

@customElement('aiux-timeline-hero')
@name('Timeline Visualization Hero')
@description('Guitar Hero 4-lane (D/F/J/K) neon highway driven by ServiceNow Stories and Epics.')
export default class TimelineHeroWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _best: { type: Number, state: true },
    _combo: { type: Number, state: true },
    _maxCombo: { type: Number, state: true },
    _msg: { type: String, state: true },
    _status: { type: String, state: true },
    _accuracy: { type: Number, state: true },
    _rank: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem(BEST_KEY) || 0) : 0;
    this._muted = isMuted();
    this._notes = [];
    this._particles = [];
    this._frame = 0;
    this._laneFlash = [-99, -99, -99, -99];
    this._resetRun();
    this._status = 'ready';
    this._msg = 'Press D, F, J, K (or tap pads) when a STRY/EPIC note hits the target ring!';
    this._onKey = (e) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();
      const idx = KEYS.indexOf(key);
      if (idx !== -1) {
        if (this._status === 'running') e.preventDefault();
        this._hit(idx);
      } else if (key === 'enter' && this._status !== 'running') {
        this._start();
      }
    };
  }

  _resetRun() {
    this._score = 0;
    this._combo = 0;
    this._maxCombo = 0;
    this._hits = 0;
    this._misses = 0;
    this._notes = [];
    this._particles = [];
    this._frame = 0;
    this._accuracy = 100;
    this._rank = '';
  }

  _buildChart() {
    const rng = seeded(20260 + Math.floor(Math.random() * 9999));
    let spawn = 24;
    let lastLane = -1;
    const chart = [];
    for (let i = 0; i < TOTAL_NOTES; i++) {
      let lane = Math.floor(rng() * 4);
      if (lane === lastLane && rng() < 0.7) lane = (lane + 1 + Math.floor(rng() * 3)) % 4;
      lastLane = lane;
      const epic = rng() < 0.22;
      chart.push({ spawn, lane, epic, hit: false, missed: false });
      const gap = 24 + Math.floor(rng() * 12) + (epic ? 4 : 0);
      spawn += gap;
    }
    this._notes = chart;
    this._lastSpawn = spawn;
  }

  _start() {
    this._resetRun();
    this._buildChart();
    this._status = 'running';
    this._msg = 'Hit the notes on the target ring!';
    playSfx('blip');
    cancelAnimationFrame(this._raf);
    this._loop();
  }

  _end() {
    this._status = 'over';
    const total = TOTAL_NOTES;
    this._accuracy = Math.round((this._hits / total) * 100);
    const a = this._accuracy;
    this._rank = a >= 90 && this._maxCombo >= 20 ? 'S' : a >= 75 ? 'A' : a >= 55 ? 'B' : 'C';
    this._msg = `Song complete — rank ${this._rank}!`;
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem(BEST_KEY, String(this._best)); } catch {}
    }
    playSfx(this._rank === 'C' ? 'gameover' : 'win');
  }

  _burst(x, y, color, n = 7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.4;
      this._particles.push({ x, y, dx: Math.cos(a) * spd, dy: Math.sin(a) * spd - 0.6, life: 1, color });
    }
  }

  _hit(lane) {
    if (this._status === 'ready') { this._start(); return; }
    if (this._status === 'over') return;
    if (this._status !== 'running') return;
    this._laneFlash[lane] = this._frame;
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < this._notes.length; i++) {
      const n = this._notes[i];
      if (n.hit || n.missed || n.lane !== lane) continue;
      const y = -18 + (this._frame - n.spawn) * NOTE_SPEED;
      const d = Math.abs(y - TARGET_Y);
      if (d <= HIT_WINDOW && d < bestDist) { bestDist = d; best = i; }
    }
    if (best !== -1) {
      const n = this._notes[best];
      n.hit = true;
      this._combo += 1;
      this._maxCombo = Math.max(this._maxCombo, this._combo);
      this._hits += 1;
      this._score += (n.epic ? 100 : 50) + this._combo * 5;
      this._msg = `🎸 ${n.epic ? 'EPIC' : 'STRY'} delivered! ${this._combo}x combo`;
      this._burst(LANE_X(lane), TARGET_Y, COLORS[lane], n.epic ? 12 : 8);
      playSfx('score');
    } else {
      if (this._combo > 2) this._msg = 'Missed beat — combo reset!';
      else this._msg = 'Missed beat — combo reset!';
      this._combo = 0;
      playSfx('hit');
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
  }

  firstUpdated() {
    this._raf = requestAnimationFrame(() => this._loop());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    cancelAnimationFrame(this._raf);
  }

  _loop() {
    const c = this.renderRoot?.querySelector('canvas');
    if (c) {
      const ctx = c.getContext('2d');
      if (this._status === 'running') this._update();
      else if (this._status === 'ready') this._frame += 0.4;
      this._draw(ctx);
    }
    this._raf = requestAnimationFrame(() => this._loop());
  }

  _update() {
    this._frame += 1;
    for (const n of this._notes) {
      if (n.hit || n.missed) continue;
      const y = -18 + (this._frame - n.spawn) * NOTE_SPEED;
      if (y > H + 16) {
        n.missed = true;
        this._misses += 1;
        this._combo = 0;
      }
    }
    for (const p of this._particles) { p.x += p.dx; p.y += p.dy; p.dy += 0.1; p.life -= 0.05; }
    this._particles = this._particles.filter((p) => p.life > 0);
    const done = this._notes.length > 0 && this._notes.every((n) => n.hit || n.missed);
    if (done) {
      this._end();
    }
  }

  _draw(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#05010f');
    g.addColorStop(0.55, '#0b0b24');
    g.addColorStop(1, '#12082b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Neon horizon glow
    const glow = ctx.createLinearGradient(0, TARGET_Y - 60, 0, TARGET_Y + 20);
    glow.addColorStop(0, 'rgba(99,102,241,0)');
    glow.addColorStop(1, 'rgba(99,102,241,0.22)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, TARGET_Y - 60, W, 80);

    // Perspective highway
    const topX = 24, topW = W - 48, botX = 0, botW = W;
    ctx.beginPath();
    ctx.moveTo(topX, 0); ctx.lineTo(topX + topW, 0);
    ctx.lineTo(botX + botW, H); ctx.lineTo(botX, H); ctx.closePath();
    const highway = ctx.createLinearGradient(0, 0, 0, H);
    highway.addColorStop(0, 'rgba(30,27,75,0.35)');
    highway.addColorStop(1, 'rgba(15,23,42,0.85)');
    ctx.fillStyle = highway;
    ctx.fill();

    for (let i = 0; i < 4; i++) {
      const xTop = topX + (i * 0.5 + 0.5) * (topW / 4);
      const xBot = LANE_X(i);
      const flash = this._frame - this._laneFlash[i] < 9;
      const laneGlow = flash ? 0.45 : 0.08;
      const lg = ctx.createLinearGradient(0, 0, 0, H);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(1, COLORS[i] + (flash ? '66' : '14'));
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(xTop - 14, 0); ctx.lineTo(xTop + 14, 0);
      ctx.lineTo(xBot + 34, H); ctx.lineTo(xBot - 34, H); ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = laneGlow;
      ctx.fillStyle = COLORS[i];
      ctx.fillRect(xBot - 30, 0, 60, H);
      ctx.globalAlpha = 1;
      // Lane divider
      if (i < 3) {
        const nxTop = topX + ((i + 1) * 0.5 + 0.5) * (topW / 4) / 1;
        const dTop = topX + ((i + 1) / 4) * topW;
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(dTop, 0); ctx.lineTo(LANE_X(i) + 40, H); ctx.stroke();
      }
      // Target ring
      ctx.strokeStyle = COLORS[i];
      ctx.lineWidth = flash ? 4 : 2;
      ctx.globalAlpha = flash ? 1 : 0.85;
      ctx.beginPath(); ctx.arc(LANE_X(i), TARGET_Y, flash ? 19 : 15, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.arc(LANE_X(i), TARGET_Y, 4, 0, Math.PI * 2); ctx.fillStyle = COLORS[i]; ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Target bar line
    ctx.strokeStyle = 'rgba(226,232,240,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(2, TARGET_Y); ctx.lineTo(W - 2, TARGET_Y); ctx.stroke();

    // Notes
    for (const n of this._notes) {
      if (n.hit || n.missed) continue;
      const y = -18 + (this._frame - n.spawn) * NOTE_SPEED;
      if (y < -30 || y > H + 20) continue;
      const x = LANE_X(n.lane);
      const r = n.epic ? 15 : 11;
      ctx.save();
      ctx.shadowColor = COLORS[n.lane];
      ctx.shadowBlur = 14;
      ctx.fillStyle = COLORS[n.lane];
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r - 2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#05010f';
      ctx.font = `bold ${n.epic ? 8 : 7}px monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(n.epic ? 'EPIC' : 'STRY', x, y + 0.5);
      ctx.restore();
    }

    // Particles
    for (const p of this._particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Progress bar
    const passed = this._notes.filter((n) => n.hit || n.missed).length;
    const prog = this._notes.length ? passed / TOTAL_NOTES : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, H - 4, W, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, H - 4, W * Math.min(1, prog), 4);
  }

  render() {
    const running = this._status === 'running';
    const acc = running ? Math.round((this._hits / Math.max(1, this._hits + this._misses)) * 100) : this._accuracy;
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#0b0b24,#060614);color:#f8fafc;border-radius:16px;border:1px solid #312e81;font-family:system-ui,sans-serif;box-shadow:0 14px 44px rgba(0,0,0,.55);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div>
            <div style="font-size:11px;letter-spacing:.14em;color:#a5b4fc;font-weight:700;">STORIES &amp; EPICS HIGHWAY</div>
            <div style="font-size:19px;font-weight:900;color:#f8fafc;">🎸 Timeline Hero</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button @click=${() => this._toggleMute()} title="Toggle sound" style="padding:6px 8px;border-radius:8px;border:1px solid #3730a3;background:#1e1b4b;color:#e0e7ff;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._start()} style="padding:6px 12px;border-radius:8px;border:0;background:#818cf8;color:#0b0b24;font-weight:800;cursor:pointer;">${running ? 'Restart' : 'Start'}</button>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;background:rgba(255,255,255,.04);border:1px solid #1e1b4b;border-radius:9px;padding:6px 10px;">
          <span>Score <strong style="color:#fde047;font-size:15px;">${this._score}</strong></span>
          <span>Combo <strong style="color:${this._combo > 0 ? '#34d399' : '#94a3b8'};font-size:15px;">${this._combo}x</strong></span>
          <span>Acc <strong>${running ? acc : this._accuracy}%</strong></span>
          <span style="color:#a5b4fc;">Best ${this._best}</span>
        </div>

        <div style="position:relative;">
          <canvas width="${W}" height="${H}" style="width:100%;border-radius:12px;border:1px solid #312e81;display:block;"></canvas>
          ${this._status === 'ready' ? html`
            <div style="position:absolute;inset:0;background:rgba(5,1,15,.82);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:18px;">
              <div style="font-size:20px;font-weight:900;color:#c7d2fe;">TIMELINE HERO</div>
              <div style="font-size:12px;color:#cbd5e1;line-height:1.5;">Catch <strong>STRY</strong> &amp; <strong>EPIC</strong> notes in their lane when they reach the target ring.<br/>Keys <strong>D F J K</strong> or tap the pads. 44 notes to glory!</div>
              <button @click=${() => this._start()} style="margin-top:4px;padding:9px 24px;border-radius:10px;border:0;background:#818cf8;color:#0b0b24;font-weight:900;font-size:14px;cursor:pointer;">Play Song</button>
            </div>
          ` : ''}
          ${this._status === 'over' ? html`
            <div style="position:absolute;inset:0;background:rgba(5,1,15,.9);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:16px;">
              <div style="font-size:13px;letter-spacing:.2em;color:#a5b4fc;font-weight:800;">SONG COMPLETE</div>
              <div style="font-size:34px;font-weight:900;color:${this._rank === 'S' ? '#fde047' : this._rank === 'A' ? '#34d399' : this._rank === 'B' ? '#38bdf8' : '#f87171'};">RANK ${this._rank}</div>
              <div style="font-size:12px;color:#e2e8f0;">Score <strong>${this._score}</strong> • Accuracy <strong>${this._accuracy}%</strong> • Max Combo <strong>${this._maxCombo}x</strong> • Best <strong>${this._best}</strong></div>
              <button @click=${(e) => { e.stopPropagation(); this._start(); }} style="margin-top:4px;padding:9px 22px;border-radius:10px;border:0;background:#818cf8;color:#0b0b24;font-weight:900;font-size:14px;cursor:pointer;">Play Again</button>
            </div>
          ` : ''}
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;">
          ${KEYS.map((k, i) => html`
            <button @pointerdown=${(e) => { e.preventDefault(); this._hit(i); }} style="padding:11px 0;border-radius:9px;border:2px solid ${COLORS[i]};background:${this._frame - this._laneFlash[i] < 9 ? COLORS[i] : 'transparent'};color:${this._frame - this._laneFlash[i] < 9 ? '#090919' : COLORS[i]};font-weight:900;font-size:15px;cursor:pointer;touch-action:manipulation;">${k.toUpperCase()}</button>
          `)}
        </div>
        <div style="font-size:12px;color:#a5b4fc;margin-top:8px;min-height:18px;">${this._msg}</div>
        <aiux-credit author="Scott Lathlean" url="https://www.linkedin.com/posts/scottlathlean_story-time-back-in-2014-at-one-of-my-ugcPost-7524331408778035200-YhJ2/"></aiux-credit>
      </div>
    `;
  }
}
