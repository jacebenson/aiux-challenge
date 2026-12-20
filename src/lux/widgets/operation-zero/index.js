import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const MAX_AMMO = 12;

@customElement('aiux-operation-zero')
@name('Operation Zero')
@description('Tactical FPS combat sim with crosshair aim, ammo/reload, radar minimap, headshot bonuses, streaks, and a mission-failed overlay.')
export default class OperationZeroWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _ammo: { type: Number, state: true },
    _hp: { type: Number, state: true },
    _targets: { type: Array, state: true },
    _msg: { type: String, state: true },
    _running: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
    _highScore: { type: Number, state: true },
    _streak: { type: Number, state: true },
    _shots: { type: Number, state: true },
    _hits: { type: Number, state: true },
    _flash: { type: Boolean, state: true },
    _hurt: { type: Boolean, state: true },
    _marker: { type: Object, state: true },
  };
  static styles = css`
    :host { display: block; }
    .wrap { max-width: 560px; margin: 0 auto; padding: 14px; background: #0b0f19; color: #e2e8f0; border-radius: 14px; border: 1px solid #334155; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .hud { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 11px; flex-wrap: wrap; }
    .hud b { font-size: 12px; }
    .btn { padding: 4px 9px; border: 0; border-radius: 4px; cursor: pointer; font-family: inherit; font-size: 11px; font-weight: 700; }
    .scene { position: relative; height: 280px; border: 1px solid #475569; border-radius: 8px; overflow: hidden; cursor: crosshair; background: linear-gradient(180deg, #16233b 0%, #22344f 42%, #111827 44%, #0c0a09 100%); user-select: none; }
    .scene::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 1px, transparent 1px 3px); z-index: 8; }
    .skyline { position: absolute; left: 0; right: 0; bottom: 56%; height: 22%; display: flex; align-items: flex-end; opacity: .55; }
    .skyline i { flex: 1; background: #0f172a; margin: 0 1px; }
    .gridfloor { position: absolute; left: 0; right: 0; bottom: 0; height: 56%; background-image: linear-gradient(rgba(56,189,248,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,.12) 1px, transparent 1px); background-size: 32px 22px; transform: perspective(160px) rotateX(52deg); transform-origin: bottom; opacity: .7; }
    .gun { position: absolute; left: 50%; bottom: -8px; transform: translateX(-50%); width: 84px; height: 108px; pointer-events: none; z-index: 4; transition: transform .07s; filter: drop-shadow(0 2px 4px rgba(0,0,0,.7)); }
    .gun::before { content: ''; position: absolute; left: 30px; top: 0; width: 22px; height: 54px; background: linear-gradient(90deg, #1f2937, #4b5563, #1f2937); border-radius: 4px 4px 0 0; box-shadow: inset 0 0 0 1px #0b0f19; }
    .gun::after { content: ''; position: absolute; left: 18px; bottom: 0; width: 48px; height: 64px; background: linear-gradient(90deg, #111827, #374151, #111827); border-radius: 10px 10px 4px 4px; box-shadow: inset 0 0 0 1px #0b0f19; }
    .gun.fire { transform: translateX(-50%) translateY(7px); }
    .muzzle { position: absolute; left: 50%; bottom: 96px; width: 40px; height: 40px; margin-left: -20px; border-radius: 50%; background: radial-gradient(circle, #fff 0%, #fde047 35%, rgba(251,146,60,0) 72%); z-index: 5; pointer-events: none; animation: pop .12s ease-out; }
    @keyframes pop { from { transform: scale(1.2); opacity: 1; } to { transform: scale(.7); opacity: 0; } }
    .reticle { position: absolute; left: 50%; top: 50%; width: 26px; height: 26px; transform: translate(-50%,-50%); pointer-events: none; z-index: 3; opacity: .55; }
    .reticle::before, .reticle::after { content: ''; position: absolute; background: #38bdf8; }
    .reticle::before { left: 50%; top: 0; bottom: 0; width: 1px; transform: translateX(-50%); }
    .reticle::after { top: 50%; left: 0; right: 0; height: 1px; transform: translateY(-50%); }
    .radar { position: absolute; top: 8px; right: 8px; width: 68px; height: 68px; border-radius: 50%; background: radial-gradient(circle, rgba(6,78,59,.55) 0 38%, rgba(6,78,59,.9) 100%); border: 1px solid #10b981; z-index: 6; overflow: hidden; box-shadow: 0 0 10px rgba(16,185,129,.25); }
    .radar::before { content: ''; position: absolute; inset: 0; background: conic-gradient(from 0deg, rgba(16,185,129,.55), transparent 70deg); animation: sweep 2.4s linear infinite; }
    .radar::after { content: ''; position: absolute; left: 50%; top: 50%; width: 4px; height: 4px; background: #fff; border-radius: 50%; transform: translate(-50%,-50%); }
    @keyframes sweep { to { transform: rotate(360deg); } }
    .blip { position: absolute; width: 5px; height: 5px; background: #ef4444; border-radius: 50%; box-shadow: 0 0 4px #ef4444; transform: translate(-50%,-50%); }
    .target { position: absolute; transform: translate(-50%,-50%); display: flex; flex-direction: column; align-items: center; }
    .target .head { width: 16px; height: 16px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fecaca, #f87171 55%, #b91c1c); border: 1px solid #7f1d1d; }
    .target .body { width: 26px; height: 34px; background: linear-gradient(180deg, #dc2626, #7f1d1d); border: 1px solid #991b1b; border-radius: 5px 5px 3px 3px; margin-top: 1px; box-shadow: 0 3px 6px rgba(0,0,0,.4); }
    .target .ttl { width: 24px; height: 3px; background: #1e293b; margin-top: 2px; border-radius: 2px; overflow: hidden; }
    .target .ttl > i { display: block; height: 100%; background: #facc15; }
    .msg { position: absolute; bottom: 6px; left: 10px; font-size: 11px; color: #38bdf8; z-index: 7; text-shadow: 0 1px 2px #000; }
    .hint { position: absolute; bottom: 6px; right: 10px; font-size: 9px; color: #64748b; z-index: 7; }
    .marker { position: absolute; transform: translate(-50%,-100%); font-size: 12px; font-weight: 900; color: #facc15; text-shadow: 0 1px 3px #000; pointer-events: none; z-index: 9; animation: rise .6s ease-out forwards; }
    .marker.head { color: #f87171; }
    @keyframes rise { to { transform: translate(-50%,-170%); opacity: 0; } }
    .hurt { position: absolute; inset: 0; pointer-events: none; z-index: 7; box-shadow: inset 0 0 70px rgba(239,68,68,.65); }
    .overlay { position: absolute; inset: 0; background: rgba(2,6,23,.9); z-index: 10; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; padding: 16px; }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._highScore = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_opzero_hi') || 0) : 0;
    this._reset();
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._kd = (e) => {
        if (e.key === 'r' || e.key === 'R') { e.preventDefault(); this._reload(); }
      };
      window.addEventListener('keydown', this._kd);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
    clearTimeout(this._flashTimer);
    clearTimeout(this._hurtTimer);
    clearTimeout(this._markerTimer);
    if (typeof window !== 'undefined' && this._kd) window.removeEventListener('keydown', this._kd);
  }

  _reset() {
    clearInterval(this._timer);
    this._score = 0;
    this._ammo = MAX_AMMO;
    this._hp = 100;
    this._targets = [];
    this._msg = 'Click targets (head = 2x). Press R or Reload.';
    this._running = true;
    this._streak = 0;
    this._shots = 0;
    this._hits = 0;
    this._flash = false;
    this._hurt = false;
    this._marker = null;
    this._tickCount = 0;
    this._spawn();
    this._timer = setInterval(() => this._tick(), 900);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _spawn() {
    if (!this._running || this._targets.length >= 4) return;
    this._targets = [...this._targets, {
      id: Math.random(),
      x: 12 + Math.random() * 76,
      y: 24 + Math.random() * 44,
      scale: 0.7 + Math.random() * 0.5,
      ttl: 5,
    }];
  }

  _tick() {
    if (!this._running) return;
    this._tickCount += 1;
    let dmg = 0;
    const next = [];
    for (const t of this._targets) {
      if (t.ttl <= 1) dmg += 15;
      else next.push({ ...t, ttl: t.ttl - 1 });
    }
    this._targets = next;
    if (dmg > 0) {
      this._hp = Math.max(0, this._hp - dmg);
      this._streak = 0;
      this._msg = `Enemy fire! -${dmg} HP`;
      this._hurt = true;
      clearTimeout(this._hurtTimer);
      this._hurtTimer = setTimeout(() => { this._hurt = false; }, 260);
      playSfx('hit');
      if (this._hp <= 0) {
        this._end();
        return;
      }
    }
    this._spawn();
    if (this._tickCount % 3 === 0) this._spawn();
  }

  _end() {
    this._running = false;
    this._msg = 'MISSION FAILED — Click Restart';
    clearInterval(this._timer);
    playSfx('gameover');
    if (this._score > this._highScore) {
      this._highScore = this._score;
      try { localStorage.setItem('jsn_opzero_hi', String(this._highScore)); } catch {}
    }
  }

  _shoot(t, headshot, e) {
    e.stopPropagation();
    if (!this._running) return;
    if (this._ammo <= 0) { this._msg = 'OUT OF AMMO — Reload! (R)'; playSfx('blip'); return; }
    this._ammo -= 1;
    this._shots += 1;
    this._hits += 1;
    this._streak += 1;
    const base = headshot ? 200 : 100;
    const bonus = Math.min(this._streak - 1, 4) * 25;
    const pts = base + bonus;
    this._score += pts;
    this._flash = true;
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => { this._flash = false; }, 110);
    this._marker = { id: Math.random(), x: t.x, y: t.y - 4, text: `+${pts}${this._streak > 1 ? ` x${this._streak}` : ''}`, head: headshot };
    clearTimeout(this._markerTimer);
    this._markerTimer = setTimeout(() => { this._marker = null; }, 600);
    this._msg = headshot ? `HEADSHOT! +${pts}` : `Target eliminated +${pts}`;
    this._targets = this._targets.filter(x => x.id !== t.id);
    playSfx('shoot');
    setTimeout(() => { if (this._running) playSfx(headshot ? 'score' : 'hit'); }, 60);
    if (this._targets.length === 0) this._spawn();
  }

  _miss() {
    if (!this._running) return;
    if (this._ammo <= 0) { this._msg = 'OUT OF AMMO — Reload! (R)'; return; }
    this._ammo -= 1;
    this._shots += 1;
    this._streak = 0;
    this._msg = 'Missed shot!';
    playSfx('shoot');
  }

  _reload() {
    if (!this._running) return;
    if (this._ammo === MAX_AMMO) { this._msg = 'Magazine already full (12/12)'; return; }
    this._ammo = MAX_AMMO;
    this._msg = 'Reloaded (12/12)';
    playSfx('blip');
  }

  render() {
    const acc = this._shots ? Math.round((this._hits / this._shots) * 100) : 0;
    const skyline = [55, 80, 40, 95, 65, 75, 45, 88, 60, 70, 50, 90, 62, 78, 48];
    return html`
      <style>${this.constructor.styles.cssText}</style>
      <div class="wrap">
        <div class="hud">
          <span>🎯 <b>OP ZERO</b></span>
          <span>HP <b style="color:${this._hp > 35 ? '#22c55e' : '#ef4444'}">${this._hp}</b></span>
          <span>AMMO <b style="color:${this._ammo === 0 ? '#ef4444' : '#e2e8f0'}">${this._ammo}/${MAX_AMMO}</b></span>
          <span>SCORE <b style="color:#facc15">${this._score}</b></span>
          <span style="color:#94a3b8;">HI ${this._highScore}</span>
          <button class="btn" @click=${() => this._reload()} style="background:#334155;color:#fff;">Reload (R)</button>
          <button class="btn" @click=${() => this._toggleMute()} style="background:#334155;color:#fff;" title="Mute">${this._muted ? '🔇' : '🔊'}</button>
          <button class="btn" @click=${() => this._reset()} style="background:#ef4444;color:#fff;">Restart</button>
        </div>
        <div class="scene" @click=${() => this._miss()}>
          <div class="skyline">${skyline.map(h => html`<i style="height:${h}%"></i>`)}</div>
          <div class="gridfloor"></div>
          <div class="reticle"></div>
          <div class="radar">
            ${this._targets.map(t => html`<div class="blip" style="left:${t.x * 0.8 + 10}%;top:${t.y * 0.8 + 10}%;"></div>`)}
          </div>
          ${this._targets.map(t => html`
            <div class="target" style="left:${t.x}%;top:${t.y}%;transform:translate(-50%,-50%) scale(${t.scale});">
              <div class="head" @click=${e => this._shoot(t, true, e)} title="Headshot 2x"></div>
              <div class="body" @click=${e => this._shoot(t, false, e)}></div>
              <div class="ttl"><i style="width:${(t.ttl / 5) * 100}%;"></i></div>
            </div>
          `)}
          ${this._marker ? html`<div class="marker ${this._marker.head ? 'head' : ''}" style="left:${this._marker.x}%;top:${this._marker.y}%;" key=${this._marker.id}>${this._marker.text}</div>` : ''}
          <div class="gun ${this._flash ? 'fire' : ''}"></div>
          ${this._flash ? html`<div class="muzzle"></div>` : ''}
          <div class="msg">${this._msg}</div>
          <div class="hint">STREAK x${this._streak} · ACC ${acc}%</div>
          ${this._hurt ? html`<div class="hurt"></div>` : ''}
          ${!this._running ? html`
            <div class="overlay" @click=${e => e.stopPropagation()}>
              <div style="font-size:24px;font-weight:900;color:#ef4444;letter-spacing:1px;">MISSION FAILED</div>
              <div style="font-size:12px;color:#e2e8f0;">Score <strong style="color:#facc15;">${this._score}</strong> · Accuracy <strong>${acc}%</strong> · High <strong>${this._highScore}</strong></div>
              <button class="btn" @click=${e => { e.stopPropagation(); this._reset(); }} style="padding:9px 18px;background:#38bdf8;color:#0b0f19;font-size:13px;">Restart Mission</button>
            </div>
          ` : ''}
        </div>
        <aiux-credit author="Gurjot Singh Joshi" url="https://www.linkedin.com/posts/gurjotjoshi_servicenow-servicenowlux-firstpersonshooter-ugcPost-7531751605499580416-qsPw/"></aiux-credit>
      </div>
    `;
  }
}
