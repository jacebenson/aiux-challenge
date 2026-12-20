import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-rhythm-game')
@name('Rhythm Game')
@description('Taiko-style rhythm track with D/F (red) and J/K (blue) drum hits.')
export default class RhythmGameWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _combo: { type: Number, state: true },
    _notes: { type: Array, state: true },
    _running: { type: Boolean, state: true },
    _feedback: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._combo = 0;
    this._notes = [];
    this._running = false;
    this._feedback = 'Press Start, then hit D/F (Red) or J/K (Blue)';
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const k = e.key.toLowerCase();
        if (k === 'd' || k === 'f') this._hit('red');
        if (k === 'j' || k === 'k') this._hit('blue');
      };
      window.addEventListener('keydown', this._onKey);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._onKey) window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  _start() {
    this._score = 0;
    this._combo = 0;
    this._notes = [];
    this._running = true;
    this._feedback = 'GO!';
    clearInterval(this._timer);
    let tick = 0;
    this._timer = setInterval(() => {
      tick += 1;
      const moved = this._notes
        .map((n) => ({ ...n, x: n.x - 3 }))
        .filter((n) => n.x > -10);
      if (tick % 18 === 0) {
        moved.push({ id: tick, type: Math.random() < 0.5 ? 'red' : 'blue', x: 100 });
      }
      this._notes = moved;
    }, 50);
  }

  _hit(type) {
    if (!this._running) return;
    const idx = this._notes.findIndex((n) => n.type === type && n.x >= 4 && n.x <= 22);
    if (idx !== -1) {
      const next = [...this._notes];
      next.splice(idx, 1);
      this._notes = next;
      this._combo += 1;
      this._score += 100 + this._combo * 10;
      this._feedback = `PERFECT! (${this._combo}x)`;
    } else {
      this._combo = 0;
      this._feedback = 'MISS';
    }
  }

  render() {
    return html`
      <div style="max-width:640px;margin:0 auto;padding:20px;background:#fff;color:#111827;border-radius:14px;border:1px solid #e5e7eb;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div>
            <h2 style="margin:0;font-size:20px;">Rhythm Game</h2>
            <div style="font-size:13px;color:#6b7280;"><strong>${this._score}</strong> SCORE • <strong>${this._combo}</strong> COMBO • ${this._feedback}</div>
          </div>
          <button @click=${() => this._start()} style="padding:8px 16px;border-radius:8px;border:0;background:#1e3a8a;color:#fff;font-weight:700;cursor:pointer;">${this._running ? 'Restart' : 'Start'}</button>
        </div>

        <div style="position:relative;height:110px;background:#facc15;border:4px solid #451a03;border-radius:12px;overflow:hidden;margin-bottom:16px;">
          <div style="position:absolute;top:50%;left:0;right:0;height:3px;background:#1c1917;"></div>
          <div style="position:absolute;left:10%;top:50%;transform:translate(-50%,-50%);width:54px;height:54px;border-radius:999px;border:5px solid #dc2626;background:#fef3c7;"></div>
          ${this._notes.map((n) => html`
            <div style="position:absolute;left:${n.x}%;top:50%;transform:translate(-50%,-50%);width:38px;height:38px;border-radius:999px;background:${n.type === 'red' ? '#ef4444' : '#0284c7'};border:3px solid #fff;"></div>
          `)}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <button @click=${() => this._hit('red')} style="height:82px;border-radius:12px;border:0;background:#ef4444;color:#fff;font-size:18px;font-weight:800;cursor:pointer;">🔴 DON (D / F)</button>
          <button @click=${() => this._hit('blue')} style="height:82px;border-radius:12px;border:0;background:#0284c7;color:#fff;font-size:18px;font-weight:800;cursor:pointer;">🔵 KA (J / K)</button>
        </div>
      
        <aiux-credit author="Leo Francia" url="https://www.linkedin.com/posts/leojmfrancia_taking-up-the-challenge-from-pawe%C5%82-pietryka-ugcPost-7501308178832367616-tGp5/"></aiux-credit>
      </div>
    `;
  }
}
