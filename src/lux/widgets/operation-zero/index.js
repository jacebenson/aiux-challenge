import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-operation-zero')
@name('Operation Zero')
@description('Tactical FPS combat sim with crosshair aim, ammo/reload, radar minimap, and headshot bonuses.')
export default class OperationZeroWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _ammo: { type: Number, state: true },
    _hp: { type: Number, state: true },
    _targets: { type: Array, state: true },
    _msg: { type: String, state: true },
    _running: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._reset();
  }

  _reset() {
    this._score = 0;
    this._ammo = 12;
    this._hp = 100;
    this._targets = [];
    this._msg = 'Click targets (head = 2x). Press R or Reload.';
    this._running = true;
    clearInterval(this._timer);
    this._timer = setInterval(() => this._tick(), 900);
    this._spawn();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _spawn() {
    if (!this._running || this._targets.length >= 4) return;
    this._targets = [...this._targets, {
      id: Math.random(),
      x: 15 + Math.random() * 70,
      y: 25 + Math.random() * 45,
      scale: 0.7 + Math.random() * 0.5,
      ttl: 5,
    }];
  }

  _tick() {
    if (!this._running) return;
    let dmg = 0;
    const next = [];
    for (const t of this._targets) {
      if (t.ttl <= 1) dmg += 15;
      else next.push({ ...t, ttl: t.ttl - 1 });
    }
    this._targets = next;
    if (dmg > 0) {
      this._hp = Math.max(0, this._hp - dmg);
      this._msg = `Enemy fire! -${dmg} HP`;
      if (this._hp <= 0) {
        this._running = false;
        this._msg = 'MISSION FAILED — Click Restart';
        clearInterval(this._timer);
        return;
      }
    }
    this._spawn();
  }

  _shoot(t, headshot, e) {
    e.stopPropagation();
    if (!this._running) return;
    if (this._ammo <= 0) { this._msg = 'OUT OF AMMO — Reload!'; return; }
    this._ammo -= 1;
    const pts = headshot ? 200 : 100;
    this._score += pts;
    this._msg = headshot ? `HEADSHOT! +${pts}` : `Target eliminated +${pts}`;
    this._targets = this._targets.filter(x => x.id !== t.id);
    if (this._targets.length === 0) this._spawn();
  }

  _miss() {
    if (!this._running || this._ammo <= 0) return;
    this._ammo -= 1;
    this._msg = 'Missed shot!';
  }

  _reload() {
    if (!this._running) return;
    this._ammo = 12;
    this._msg = 'Reloaded (12/12)';
  }

  render() {
    return html`
      <div style="max-width:520px;margin:0 auto;padding:14px;background:#0b0f19;color:#e2e8f0;border-radius:14px;border:1px solid #334155;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <span>🎯 <strong>OP ZERO</strong></span>
          <span>HP: <b style="color:${this._hp > 35 ? '#22c55e' : '#ef4444'}">${this._hp}</b></span>
          <span>AMMO: <b>${this._ammo}/12</b></span>
          <span>SCORE: <b style="color:#facc15">${this._score}</b></span>
          <button @click=${() => this._reload()} style="padding:3px 8px;border:0;border-radius:4px;background:#334155;color:#fff;cursor:pointer;">Reload</button>
          <button @click=${() => this._reset()} style="padding:3px 8px;border:0;border-radius:4px;background:#ef4444;color:#fff;cursor:pointer;">Restart</button>
        </div>
        <div @click=${() => this._miss()} style="position:relative;height:260px;background:linear-gradient(180deg,#1e293b 0%,#0f172a 55%,#1c1917 55%,#0c0a09 100%);border:1px solid #475569;border-radius:8px;overflow:hidden;cursor:crosshair;">
          <!-- Radar minimap -->
          <div style="position:absolute;top:8px;right:8px;width:64px;height:64px;border-radius:50%;background:rgba(6,78,59,0.75);border:1px solid #10b981;">
            <div style="position:absolute;left:50%;top:50%;width:4px;height:4px;background:#fff;border-radius:50%;transform:translate(-50%,-50%);"></div>
            ${this._targets.map(t => html`<div style="position:absolute;left:${t.x * 0.8 + 10}%;top:${t.y * 0.8 + 10}%;width:5px;height:5px;background:#ef4444;border-radius:50%;"></div>`)}
          </div>
          <!-- Targets -->
          ${this._targets.map(t => html`
            <div style="position:absolute;left:${t.x}%;top:${t.y}%;transform:translate(-50%,-50%) scale(${t.scale});display:flex;flex-direction:column;align-items:center;">
              <div @click=${e => this._shoot(t, true, e)} title="Headshot 2x" style="width:16px;height:16px;border-radius:50%;background:#fca5a5;border:2px solid #ef4444;"></div>
              <div @click=${e => this._shoot(t, false, e)} style="width:26px;height:34px;background:#dc2626;border:2px solid #991b1b;border-radius:4px;margin-top:1px;"></div>
            </div>
          `)}
          <div style="position:absolute;bottom:6px;left:10px;font-size:11px;color:#38bdf8;">${this._msg}</div>
        </div>
        <aiux-credit author="Gurjot Singh Joshi" url="https://www.linkedin.com/posts/gurjotjoshi_servicenow-servicenowlux-firstpersonshooter-ugcPost-7531751605499580416-qsPw/"></aiux-credit>
      </div>
    `;
  }
}
