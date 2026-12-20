import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const STYLE = `
aiux-league-of-legends { display: block; }
aiux-league-of-legends .wrap { max-width: 520px; margin: 0 auto; padding: 16px; background: #ffffff; color: #0f172a; border-radius: 16px; border: 1px solid #cbd5e1; font-family: system-ui, sans-serif; box-shadow: 0 8px 30px rgba(15, 23, 42, 0.08); box-sizing: border-box; }
aiux-league-of-legends .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; }
aiux-league-of-legends .top strong { font-size: 14px; }
aiux-league-of-legends .hud { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
aiux-league-of-legends .pill { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 999px; padding: 2px 8px; white-space: nowrap; }
aiux-league-of-legends .mute { border: 1px solid #cbd5e1; background: #f1f5f9; color: #0f172a; border-radius: 6px; padding: 2px 7px; cursor: pointer; }
aiux-league-of-legends .bars { display: flex; gap: 8px; margin-bottom: 8px; font-size: 10px; }
aiux-league-of-legends .bar-box { flex: 1; }
aiux-league-of-legends .bar-label { display: flex; justify-content: space-between; margin-bottom: 2px; color: #475569; font-weight: 600; }
aiux-league-of-legends .bar { height: 9px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
aiux-league-of-legends .bar > div { height: 100%; border-radius: 999px; transition: width 0.12s linear; }
aiux-league-of-legends .hp > div { background: linear-gradient(90deg, #22c55e, #4ade80); }
aiux-league-of-legends .mp > div { background: linear-gradient(90deg, #2563eb, #60a5fa); }
aiux-league-of-legends .stage { position: relative; border-radius: 12px; overflow: hidden; border: 1px solid #cbd5e1; background: #eff6ff; }
aiux-league-of-legends canvas { width: 100%; height: auto; display: block; }
aiux-league-of-legends .overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 16px; text-align: center; background: rgba(248, 250, 252, 0.9); backdrop-filter: blur(2px); }
aiux-league-of-legends .overlay h3 { margin: 0; font-size: 22px; }
aiux-league-of-legends .overlay p { margin: 0; font-size: 12px; color: #475569; }
aiux-league-of-legends .overlay .stats { display: flex; gap: 14px; font-size: 11px; color: #475569; margin: 4px 0; }
aiux-league-of-legends .overlay .stats b { display: block; font-size: 17px; color: #0284c7; }
aiux-league-of-legends .btn { padding: 8px 16px; border: 0; border-radius: 8px; background: #0284c7; color: #fff; font-weight: 800; cursor: pointer; font-size: 13px; }
aiux-league-of-legends .spells { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 10px 0; }
aiux-league-of-legends .spell { position: relative; padding: 8px 4px; border-radius: 9px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; cursor: pointer; font-size: 11px; transition: transform 0.1s ease, border-color 0.1s ease; }
aiux-league-of-legends .spell:hover { transform: translateY(-1px); border-color: #38bdf8; }
aiux-league-of-legends .spell.low { opacity: 0.55; }
aiux-league-of-legends .spell .k { font-weight: 800; font-size: 15px; color: #0284c7; }
aiux-league-of-legends .spell .cost { color: #64748b; font-size: 10px; }
aiux-league-of-legends .log { font-size: 12px; color: #334155; min-height: 18px; }
aiux-league-of-legends .hint { margin-top: 8px; font-size: 11px; color: #64748b; line-height: 1.45; }
  `;

const WAVES = [
  [{ hp: 30, speed: 2.1 }, { hp: 30, speed: 2.1 }, { hp: 45, speed: 1.8 }],
  [{ hp: 45, speed: 2.3 }, { hp: 45, speed: 2.3 }, { hp: 60, speed: 2.0 }, { hp: 60, speed: 2.0 }],
  [{ hp: 60, speed: 2.5 }, { hp: 60, speed: 2.5 }, { hp: 80, speed: 2.2 }, { hp: 80, speed: 2.2 }, { hp: 110, speed: 1.8 }],
];

@customElement('aiux-league-of-legends')
@name('League of Legends')
@description('Play as champion Lux with Q/W/E/R ability cards and minion waves on a clean white Lux UI.')
export default class LeagueOfLegendsWidget extends AIUXWidgetElement {
  static properties = {
    _cs: { type: Number, state: true },
    _hp: { type: Number, state: true },
    _mana: { type: Number, state: true },
    _log: { type: String, state: true },
    _wave: { type: Number, state: true },
    _status: { type: String, state: true },
    _shield: { type: Number, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._muted = isMuted();
    this._reset();
  }

  _reset(play = false) {
    this._cs = 0;
    this._hp = 100;
    this._mana = 100;
    this._shield = 0;
    this._beam = 0;
    this._qFx = 0;
    this._eFx = 0;
    this._wave = 1;
    this._status = 'playing';
    this._log = 'Clear all 3 minion waves! Cast Q, W, E, or R — or use the keyboard.';
    this._minions = [];
    this._pending = [];
    this._fx = [];
    this._ticks = 0;
    this._spawnTicks = 0;
    this._startWave(1);
    if (play) playSfx('blip');
  }

  _startWave(n) {
    this._wave = n;
    this._pending = WAVES[n - 1].map((m) => ({ ...m }));
    this._minions = [];
    this._spawnTicks = 0;
    this._log = `Wave ${n}/3 incoming — clear the minions before they reach Lux!`;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof document !== 'undefined') {
      this._styleEl = document.createElement('style');
      this._styleEl.textContent = STYLE;
      document.head.appendChild(this._styleEl);
    }
    this._timer = setInterval(() => this._tick(), 50);
    this._kd = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const key = e.key.toLowerCase();
      if (['q', 'w', 'e', 'r'].includes(key)) {
        e.preventDefault();
        this._cast(key.toUpperCase());
      }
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

  _addFx(x, y, text, color = '#f59e0b') {
    this._fx.push({ x, y, text, color, life: 24 });
  }

  _damage(target, dmg) {
    if (!target) return false;
    target.hp -= dmg;
    this._addFx(target.x, 96, `-${dmg}`, '#f59e0b');
    return target.hp <= 0;
  }

  _cast(spell) {
    if (this._status !== 'playing') return;
    const costs = { Q: 15, W: 15, E: 25, R: 45 };
    const cost = costs[spell];
    if (this._mana < cost) {
      this._log = `Not enough mana for ${spell} (${Math.ceil(cost - this._mana)} MP needed).`;
      playSfx('hit');
      return;
    }
    let kills = 0;
    if (spell === 'Q') {
      const target = [...this._minions].sort((a, b) => a.x - b.x)[0];
      if (!target) {
        this._log = 'Q — Light Binding: no minion in range.';
        playSfx('blip');
        return;
      }
      this._mana -= cost;
      this._qFx = 10;
      this._log = 'Q — Light Binding roots & strikes the front minion!';
      playSfx('shoot');
      if (this._damage(target, 35)) kills += 1;
    } else if (spell === 'W') {
      this._mana -= cost;
      this._shield = Math.min(50, this._shield + 25);
      this._log = 'W — Prismatic Barrier shields Lux (+25)!';
      this._addFx(66, 96, '+25', '#38bdf8');
      playSfx('score');
    } else if (spell === 'E') {
      this._mana -= cost;
      this._eFx = 12;
      this._log = 'E — Lucent Singularity hits the entire wave!';
      playSfx('shoot');
      for (const m of this._minions) if (this._damage(m, 25)) kills += 1;
    } else if (spell === 'R') {
      this._mana -= cost;
      this._beam = 12;
      this._log = 'R — FINAL SPARK! Massive laser clears the lane!';
      playSfx('win');
      for (const m of this._minions) if (this._damage(m, 60)) kills += 1;
    }
    if (kills > 0) {
      const before = this._minions.length;
      this._minions = this._minions.filter((m) => m.hp > 0);
      this._cs += before - this._minions.length;
      if (this._cs > 0 && spell !== 'R') playSfx('score');
    }
  }

  _tick() {
    if (this._status === 'playing') {
      this._ticks += 1;
      this._mana = Math.min(100, this._mana + 0.5);
      if (this._beam > 0) this._beam -= 1;
      if (this._qFx > 0) this._qFx -= 1;
      if (this._eFx > 0) this._eFx -= 1;

      // Spawn next queued minion
      this._spawnTicks += 1;
      if (this._pending.length && this._spawnTicks >= 8) {
        this._spawnTicks = 0;
        const spec = this._pending.shift();
        this._minions.push({
          x: 330,
          y: 126 + Math.random() * 26,
          hp: spec.hp,
          maxHp: spec.hp,
          speed: spec.speed,
          atk: 16,
          bob: Math.random() * Math.PI * 2,
        });
      }

      for (const m of this._minions) {
        m.bob += 0.2;
        if (m.x > 66) {
          m.x = Math.max(66, m.x - m.speed);
          m.atk = 16;
        } else {
          m.atk -= 1;
          if (m.atk <= 0) {
            m.atk = 18;
            let dmg = 10;
            if (this._shield > 0) {
              const absorbed = Math.min(this._shield, dmg);
              this._shield -= absorbed;
              dmg -= absorbed;
              this._addFx(66, 84, `-${absorbed}`, '#38bdf8');
            }
            if (dmg > 0) {
              this._hp = Math.max(0, this._hp - dmg);
              this._addFx(66, 80, `-${dmg}`, '#ef4444');
              playSfx('hit');
            }
            this._log = `A minion strikes Lux for ${dmg} damage!`;
          }
        }
      }

      if (this._hp <= 0) {
        this._status = 'lost';
        this._log = '💀 Lux has fallen — the lane is overrun.';
        playSfx('gameover');
      } else if (this._pending.length === 0 && this._minions.length === 0) {
        if (this._wave >= 3) {
          this._status = 'won';
          this._log = '🏆 VICTORY! All three waves cleared — Light always wins.';
          playSfx('win');
        } else {
          const nextWave = this._wave + 1;
          this._startWave(nextWave);
          playSfx('score');
        }
      }
    }

    this._fx = this._fx
      .map((f) => ({ ...f, y: f.y - 0.8, life: f.life - 1 }))
      .filter((f) => f.life > 0);

    this._draw();
  }

  _draw() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = 640, H = 220;

    // Bright skies and distant Piltover-like towers
    const sky = ctx.createLinearGradient(0, 0, 0, 150);
    sky.addColorStop(0, '#e0f2fe');
    sky.addColorStop(1, '#f8fafc');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#cbd5e1';
    for (let i = 0; i < 10; i++) {
      const bw = 34 + ((i * 37) % 26);
      const bh = 42 + ((i * 53) % 68);
      ctx.fillRect(40 + i * 60, 150 - bh, bw, bh);
    }
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(48 + i * 60, 150 - (42 + ((i * 53) % 68)) + 8, 8, 8);
    }

    // Lane floor
    const lane = ctx.createLinearGradient(0, 150, 0, H);
    lane.addColorStop(0, '#dbeafe');
    lane.addColorStop(1, '#bfdbfe');
    ctx.fillStyle = lane; ctx.fillRect(0, 150, W, H - 150);
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 158); ctx.lineTo(W, 158); ctx.stroke();

    // E Singularity ground circle
    if (this._eFx > 0) {
      ctx.fillStyle = `rgba(168, 85, 247, ${0.12 + 0.03 * this._eFx})`;
      ctx.beginPath(); ctx.ellipse(380, 146, 230, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(380, 146, 230, 28, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // Minions
    for (const m of this._minions) {
      const bob = Math.sin(m.bob) * 2;
      const y = m.y + bob;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.roundRect(m.x - 10, y - 16, 20, 28, 6); ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath(); ctx.arc(m.x, y - 20, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(m.x - 7, y - 27, 14, 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(m.x - 2, y - 14, 4, 12);
      // health bar
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(m.x - 14, y - 40, 28, 5);
      ctx.fillStyle = m.hp / m.maxHp > 0.4 ? '#22c55e' : '#f59e0b';
      ctx.fillRect(m.x - 14, y - 40, Math.max(1, 28 * Math.max(0, m.hp) / m.maxHp), 5);
    }

    // Q tether
    if (this._qFx > 0 && this._minions.length) {
      const target = [...this._minions].sort((a, b) => a.x - b.x)[0];
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.3 + this._qFx * 0.06})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(92, 128); ctx.lineTo(target.x, target.y); ctx.stroke();
    }

    // R Final Spark beam
    if (this._beam > 0) {
      const alpha = Math.min(1, this._beam / 12);
      const grad = ctx.createLinearGradient(90, 0, W, 0);
      grad.addColorStop(0, `rgba(253, 224, 71, ${alpha})`);
      grad.addColorStop(1, `rgba(250, 204, 21, ${alpha * 0.25})`);
      ctx.fillStyle = grad;
      ctx.fillRect(90, 118, W - 90, 30);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.8})`;
      ctx.fillRect(90, 129, W - 90, 8);
    }

    // Lux champion
    const bob = Math.sin(this._ticks * 0.12) * 2;
    const lx = 64, ly = 142 + bob;
    if (this._shield > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(lx + 6, ly - 26, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // cape
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath(); ctx.moveTo(lx - 8, ly - 34); ctx.lineTo(lx - 30, ly + 2); ctx.lineTo(lx - 2, ly - 4); ctx.closePath(); ctx.fill();
    // robe
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.moveTo(lx - 10, ly - 32); ctx.lineTo(lx + 12, ly - 32); ctx.lineTo(lx + 20, ly + 4); ctx.lineTo(lx - 18, ly + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lx - 6, ly - 22, 14, 6);
    // head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(lx + 1, ly - 42, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.moveTo(lx - 10, ly - 46); ctx.lineTo(lx + 1, ly - 58); ctx.lineTo(lx + 12, ly - 46); ctx.closePath(); ctx.fill();
    // staff
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(lx + 20, ly + 6); ctx.lineTo(lx + 28, ly - 54); ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(lx + 28, ly - 58, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(lx + 26, ly - 60, 3, 0, Math.PI * 2); ctx.fill();

    // Floating combat text
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px system-ui, sans-serif';
    for (const f of this._fx) {
      ctx.globalAlpha = Math.max(0, f.life / 24);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  render() {
    const spells = [
      { k: 'Q', n: 'Binding', c: 15 },
      { k: 'W', n: 'Barrier', c: 15 },
      { k: 'E', n: 'Singularity', c: 25 },
      { k: 'R', n: 'Final Spark', c: 45 },
    ];
    const playing = this._status === 'playing';
    return html`
      <div class="wrap">
        <div class="top">
          <strong>✨ League of Legends — Lux</strong>
          <div class="hud">
            <span class="pill">CS ${this._cs}</span>
            <span class="pill">Wave ${Math.min(this._wave, 3)}/3</span>
            <span class="pill">${this._shield > 0 ? `🛡 ${this._shield}` : 'No shield'}</span>
            <button class="mute" title="Mute sound" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
          </div>
        </div>
        <div class="bars">
          <div class="bar-box">
            <div class="bar-label"><span>HP</span><span>${Math.round(this._hp)}/100</span></div>
            <div class="bar hp"><div style="width:${Math.max(0, this._hp)}%"></div></div>
          </div>
          <div class="bar-box">
            <div class="bar-label"><span>Mana</span><span>${Math.round(this._mana)}/100</span></div>
            <div class="bar mp"><div style="width:${Math.max(0, this._mana)}%"></div></div>
          </div>
        </div>
        <div class="stage">
          <canvas width="640" height="220"></canvas>
          ${this._status === 'won' ? html`
            <div class="overlay">
              <div style="font-size:32px;">🏆</div>
              <h3 style="color:#b45309;">Victory!</h3>
              <p>All three minion waves cleared — the lane is safe.</p>
              <div class="stats"><div><b>${this._cs}</b>CS</div><div><b>3</b>Waves</div><div><b>${Math.round(this._hp)}</b>HP left</div></div>
              <button class="btn" @click=${() => this._reset(true)}>Play Again</button>
            </div>
          ` : ''}
          ${this._status === 'lost' ? html`
            <div class="overlay">
              <div style="font-size:32px;">💀</div>
              <h3 style="color:#dc2626;">Defeated</h3>
              <p>The minions overran the lane at Wave ${this._wave}/3.</p>
              <button class="btn" @click=${() => this._reset(true)}>Try Again</button>
            </div>
          ` : ''}
        </div>
        <div class="spells">
          ${spells.map((s) => html`
            <button class="spell ${this._mana < s.c ? 'low' : ''}" ?disabled=${!playing} @click=${() => this._cast(s.k)}>
              <div class="k">${s.k}</div>
              <div>${s.n}</div>
              <div class="cost">${s.c} MP</div>
            </button>
          `)}
        </div>
        <div class="log">${this._log}</div>
        <div class="hint">
          <b>How to play:</b> Clear all 3 minion waves before they reach Lux. Click an ability card or press <b>Q / W / E / R</b>.
          Q strikes the front minion, W shields Lux, E damages the whole wave, R fires a lane-wide laser. Mana regenerates over time.
        </div>
        <aiux-credit author="Thibaut Deflandre" url="https://www.linkedin.com/posts/thibautdeflandre_hier-soir-jai-relev%C3%A9-le-petit-d%C3%A9fi-lanc%C3%A9-ugcPost-7516779172170481664-vpdu/"></aiux-credit>
      </div>
    `;
  }
}
