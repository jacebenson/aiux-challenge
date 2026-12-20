import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-league-of-legends')
@name('League of Legends')
@description('Play as champion Lux with Q/W/E/R ability cards and minion waves on a clean white Lux UI.')
export default class LeagueOfLegendsWidget extends AIUXWidgetElement {
  static properties = {
    _cs: { type: Number, state: true },
    _hp: { type: Number, state: true },
    _mana: { type: Number, state: true },
    _log: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._reset();
  }

  _reset() {
    this._cs = 0;
    this._hp = 100;
    this._mana = 100;
    this._shield = 0;
    this._beam = 0;
    this._log = 'Cast Q, W, E, or R to clear advancing minion waves!';
    this._minions = [{ x: 260, hp: 30 }, { x: 300, hp: 30 }, { x: 340, hp: 50 }];
  }

  connectedCallback() {
    super.connectedCallback();
    this._timer = setInterval(() => this._tick(), 60);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  _cast(spell) {
    if (this._hp <= 0) { this._reset(); return; }
    if (spell === 'Q' && this._mana >= 15) {
      this._mana -= 15;
      const target = this._minions[0];
      if (target) target.hp -= 35;
      this._log = 'Q — Light Binding roots & strikes front minion!';
    } else if (spell === 'W' && this._mana >= 15) {
      this._mana -= 15; this._shield = 25;
      this._log = 'W — Prismatic Barrier shields Lux (+25)!';
    } else if (spell === 'E' && this._mana >= 25) {
      this._mana -= 25;
      this._minions.forEach((m) => { m.hp -= 25; });
      this._log = 'E — Lucent Singularity hits the entire wave!';
    } else if (spell === 'R' && this._mana >= 45) {
      this._mana -= 45; this._beam = 8;
      this._minions.forEach((m) => { m.hp -= 60; });
      this._log = 'R — FINAL SPARK! Massive laser clears the lane!';
    }
    const before = this._minions.length;
    this._minions = this._minions.filter((m) => m.hp > 0);
    this._cs += before - this._minions.length;
  }

  _tick() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (this._hp > 0) {
      this._mana = Math.min(100, this._mana + 0.6);
      if (this._beam > 0) this._beam -= 1;
      for (const m of this._minions) {
        m.x -= 1.3;
        if (m.x < 46) {
          const dmg = Math.max(0, 12 - this._shield);
          this._shield = Math.max(0, this._shield - 12);
          this._hp = Math.max(0, this._hp - dmg);
          m.x = 320;
        }
      }
      if (this._minions.length < 3 && Math.random() < 0.08) {
        this._minions.push({ x: 320, hp: 30 + Math.floor(Math.random() * 25) });
      }
    }
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 320, 120);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 88, 320, 32);
    if (this._beam > 0) {
      ctx.fillStyle = 'rgba(250,204,21,0.75)'; ctx.fillRect(46, 52, 274, 20);
    }
    ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(34, 68, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LUX', 34, 72);
    for (const m of this._minions) {
      ctx.fillStyle = '#ef4444'; ctx.fillRect(m.x - 8, 62, 16, 22);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(m.x - 8, 56, Math.max(2, (m.hp / 55) * 16), 3);
    }
  }

  render() {
    const spells = [
      { k: 'Q', n: 'Binding', c: 15 },
      { k: 'W', n: 'Barrier', c: 15 },
      { k: 'E', n: 'Singularity', c: 25 },
      { k: 'R', n: 'Final Spark', c: 45 },
    ];
    return html`
      <div style="max-width:420px;margin:0 auto;padding:16px;background:#ffffff;color:#0f172a;border-radius:14px;border:1px solid #cbd5e1;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
          <strong>✨ League of Legends — Lux</strong>
          <span>CS: ${this._cs} | HP: ${Math.round(this._hp)} | MP: ${Math.round(this._mana)}</span>
        </div>
        <canvas width="320" height="120" style="width:100%;border-radius:10px;border:1px solid #cbd5e1;display:block;"></canvas>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0;">
          ${spells.map((s) => html`
            <button @click=${() => this._cast(s.k)} style="padding:8px 4px;border-radius:8px;border:1px solid #cbd5e1;background:#f1f5f9;color:#0f172a;cursor:pointer;font-size:11px;">
              <div style="font-weight:800;font-size:14px;color:#0284c7;">${s.k}</div>
              <div>${s.n}</div>
              <div style="color:#64748b;font-size:10px;">${s.c} MP</div>
            </button>
          `)}
        </div>
        <div style="font-size:11px;color:#475569;">${this._hp <= 0 ? 'Defeated! Click any ability to respawn.' : this._log}</div>
        <aiux-credit author="Thibaut Deflandre" url="https://www.linkedin.com/posts/thibautdeflandre_hier-soir-jai-relev%C3%A9-le-petit-d%C3%A9fi-lanc%C3%A9-ugcPost-7516779172170481664-vpdu/"></aiux-credit>
      </div>
    `;
  }
}
