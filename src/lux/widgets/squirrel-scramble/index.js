import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const RACERS = [
  { name: 'Acorn Alex', color: '#f59e0b' },
  { name: 'Hazelnut Sam', color: '#38bdf8' },
  { name: 'Chestnut Jo', color: '#a78bfa' },
  { name: 'Pecan Pat', color: '#34d399' },
  { name: 'Walnut Kai', color: '#fb7185' },
];
const HOF_KEY = 'jsn_squirrel_hof';

function loadHof() {
  try { return JSON.parse(localStorage.getItem(HOF_KEY) || '[]').slice(0, 5); } catch { return []; }
}

@customElement('aiux-squirrel-scramble')
@name('Squirrel Scramble')
@description('Office coffee-buyer squirrel racing up trees with player boosts, Chaos mode, and Hall of Fame.')
export default class SquirrelScrambleWidget extends AIUXWidgetElement {
  static properties = {
    _pos: { type: Array, state: true },
    _chaos: { type: Boolean, state: true },
    _running: { type: Boolean, state: true },
    _winner: { type: String, state: true },
    _winnerIdx: { type: Number, state: true },
    _event: { type: String, state: true },
    _hof: { type: Array, state: true },
    _selected: { type: Number, state: true },
    _boosts: { type: Number, state: true },
    _boostCool: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._pos = RACERS.map(() => 0);
    this._chaos = false;
    this._running = false;
    this._winner = '';
    this._winnerIdx = -1;
    this._event = 'Pick a squirrel, then Start Race — boost your pick to the canopy!';
    this._hof = loadHof();
    this._selected = 0;
    this._boosts = 3;
    this._boostCool = false;
    this._muted = isMuted();
    this._timer = null;
    this._coolTimer = null;
    this._onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key >= '1' && e.key <= '5' && !this._running) {
        this._selected = Number(e.key) - 1;
        playSfx('blip');
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (this._running) this._boost();
        else this._startRace();
      } else if (e.key === 'Enter' && !this._running) {
        e.preventDefault(); this._startRace();
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
    clearTimeout(this._coolTimer);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _select(i) {
    if (this._running) return;
    this._selected = i;
    playSfx('blip');
  }

  _boost() {
    if (!this._running || this._boostCool || this._boosts <= 0) return;
    this._boosts -= 1;
    this._boostCool = true;
    const i = this._selected;
    this._pos = this._pos.map((p, idx) => idx === i ? Math.min(100, p + 9) : p);
    this._event = `💪 You cheered ${RACERS[i].name}! (+9%)`;
    playSfx('score');
    clearTimeout(this._coolTimer);
    this._coolTimer = setTimeout(() => { this._boostCool = false; this.requestUpdate?.(); }, 900);
    this._checkWinner();
  }

  _startRace() {
    clearInterval(this._timer);
    clearTimeout(this._coolTimer);
    this._pos = RACERS.map(() => 0);
    this._winner = '';
    this._winnerIdx = -1;
    this._boosts = 3;
    this._boostCool = false;
    this._running = true;
    this._event = this._chaos ? '⚡ CHAOS MODE: Watch for espresso boosts & banana slips!' : '🏁 Squirrels are climbing!';
    playSfx('blip');
    this._timer = setInterval(() => this._tick(), 110);
  }

  _tick() {
    let msg = this._event;
    let bananaIdx = -1;
    const next = this._pos.map((p, i) => {
      let step = 2 + Math.random() * 6;
      if (this._chaos) {
        const r = Math.random();
        if (r < 0.08) { step = 15; msg = `☕ ${RACERS[i].name} chugged espresso! (+15%)`; }
        else if (r < 0.14) { step = -8; msg = `🍌 ${RACERS[i].name} slipped on a branch! (-8%)`; bananaIdx = i; }
      }
      return Math.max(0, Math.min(100, p + step));
    });
    if (bananaIdx === this._selected) playSfx('hit');
    this._pos = next;
    this._event = msg;
    if (this._checkWinner()) return;
  }

  _checkWinner() {
    const winIdx = this._pos.findIndex(p => p >= 100);
    if (winIdx === -1) return false;
    clearInterval(this._timer);
    this._running = false;
    const w = RACERS[winIdx].name;
    this._winner = w;
    this._winnerIdx = winIdx;
    const yours = winIdx === this._selected;
    this._event = `🏆 ${w} reached the canopy — ${w} buys coffee!${yours ? ' Your pick won!' : ''}`;
    this._hof = [{ name: w, chaos: this._chaos, pick: yours }, ...this._hof].slice(0, 5);
    try { localStorage.setItem(HOF_KEY, JSON.stringify(this._hof)); } catch { /* storage unavailable */ }
    playSfx('win');
    return true;
  }

  _place(i) {
    const sorted = this._pos.map((p, idx) => ({ p, idx })).sort((a, b) => b.p - a.p || a.idx - b.idx);
    return sorted.findIndex(s => s.idx === i) + 1;
  }

  render() {
    return html`
      <div style="max-width:480px;box-sizing:border-box;margin:0 auto;padding:18px;background:linear-gradient(180deg,#0f1b14,#0a130e);color:#ecfdf5;border-radius:14px;border:1px solid #1e3a28;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
          <strong>🐿️ Squirrel Scramble</strong>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer;">
              <input type="checkbox" .checked=${this._chaos} ?disabled=${this._running} @change=${e => { this._chaos = e.target.checked; }} />
              Chaos
            </label>
            <button @click=${() => this._toggleMute()} aria-label="Toggle sound" title="Toggle sound" style="padding:6px 8px;border-radius:8px;border:1px solid #2b4a37;background:#14261c;color:#ecfdf5;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._startRace()} ?disabled=${this._running} style="padding:6px 12px;border-radius:8px;border:0;background:${this._running ? '#166534' : '#22c55e'};color:#052e16;font-weight:700;cursor:pointer;">${this._running ? 'Racing…' : this._winner ? 'Race Again' : 'Start Race'}</button>
          </div>
        </div>
        <div style="font-size:12px;color:#86efac;margin-bottom:10px;min-height:18px;">${this._event}</div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;background:linear-gradient(180deg,#0b1a12,#14261c);padding:12px 6px 8px;border-radius:10px;border:1px solid #224230;">
          ${RACERS.map((r, i) => {
            const place = this._place(i);
            const isSel = this._selected === i;
            const done = this._pos[i] >= 100;
            return html`
            <div @click=${() => this._select(i)} style="display:flex;flex-direction:column;align-items:center;cursor:${this._running ? 'default' : 'pointer'};padding:4px 2px;border-radius:8px;background:${isSel ? 'rgba(52,211,153,0.12)' : 'transparent'};border:1px solid ${isSel ? r.color : 'transparent'};transition:background .15s;">
              <div style="font-size:11px;margin-bottom:4px;min-height:15px;">${done ? '🏁' : isSel ? '⭐' : '🌳'}</div>
              <div style="position:relative;width:16px;height:150px;background:linear-gradient(90deg,#3f2e21,#5c4033,#3f2e21);border-radius:8px;border:1px solid #6b4b38;overflow:visible;">
                <div style="position:absolute;left:0;right:0;top:0;height:8px;border-radius:8px 8px 0 0;background:${r.color};opacity:.55;"></div>
                <div style="position:absolute;left:-4px;right:-4px;top:142px;border-top:2px dashed rgba(255,255,255,0.18);"></div>
                <div style="position:absolute;left:-7px;bottom:${Math.round(this._pos[i] * 1.25)}px;font-size:22px;transition:bottom 0.1s linear;filter:drop-shadow(0 0 4px ${r.color});">🐿️</div>
              </div>
              <div style="font-size:10px;margin-top:6px;text-align:center;color:${r.color};font-weight:700;line-height:1.15;">${r.name.split(' ')[1]}<br><span style="color:#86efac;font-weight:500;">${Math.round(this._pos[i])}% · ${place}${place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th'}</span></div>
            </div>`;
          })}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px;">
          <span style="font-size:11px;color:#86efac;">Pick a lane · 1–5 select · Space boosts your pick (${this._boosts} left)</span>
          <button @click=${() => this._boost()} ?disabled=${!this._running || this._boostCool || this._boosts <= 0} style="padding:6px 12px;border-radius:8px;border:0;background:${this._running && this._boosts > 0 && !this._boostCool ? '#fbbf24' : '#1e3a28'};color:${this._running && this._boosts > 0 && !this._boostCool ? '#422006' : '#86efac'};font-weight:700;cursor:${this._running && this._boosts > 0 && !this._boostCool ? 'pointer' : 'not-allowed'};">⚡ Boost</button>
        </div>
        ${this._hof.length ? html`
          <div style="margin-top:12px;font-size:12px;background:#14261c;padding:8px 10px;border-radius:8px;">
            <strong style="color:#fde047;">☕ Coffee Buyer Hall of Fame</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
              ${this._hof.map(h => html`<span style="background:#1e3a28;padding:2px 8px;border-radius:99px;font-size:11px;">${h.name}${h.chaos ? ' ⚡' : ''}${h.pick ? ' ⭐' : ''}</span>`)}
            </div>
          </div>
        ` : ''}
        <aiux-credit author="Michael Herron" url="https://www.linkedin.com/posts/mike-herron-sn_servicenow-aiux-lux-share-7524167945065926656-1sMB/"></aiux-credit>
      </div>
    `;
  }
}
