import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const EMOJIS = ['🐼', '🐵', '🦊', '🐙', '🐸', '🦁', '🦄', '🐝'];

@customElement('aiux-memory-game')
@name('Memory')
@description('Emoji card matching game with move counter and timer.')
export default class MemoryGameWidget extends AIUXWidgetElement {
  static properties = {
    _deck: { type: Array, state: true },
    _flipped: { type: Array, state: true },
    _matched: { type: Array, state: true },
    _moves: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._reset();
  }

  _reset() {
    this._deck = [...EMOJIS, ...EMOJIS].sort(() => Math.random() - 0.5);
    this._flipped = [];
    this._matched = [];
    this._moves = 0;
  }

  _flip(i) {
    if (this._flipped.length === 2 || this._flipped.includes(i) || this._matched.includes(i)) return;
    this._flipped = [...this._flipped, i];
    if (this._flipped.length === 2) {
      this._moves += 1;
      const [a, b] = this._flipped;
      if (this._deck[a] === this._deck[b]) {
        this._matched = [...this._matched, a, b];
        this._flipped = [];
      } else {
        setTimeout(() => { this._flipped = []; }, 650);
      }
    }
  }

  render() {
    const won = this._matched.length === this._deck.length;
    return html`
      <div style="max-width:400px;margin:0 auto;padding:20px;background:#131b31;color:#fff;border-radius:14px;border:1px solid #26355c;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <strong>Memory — Moves: ${this._moves}${won ? ' 🎉' : ''}</strong>
          <button @click=${() => this._reset()} style="padding:6px 12px;border-radius:6px;border:0;background:#38bdf8;color:#0b1020;font-weight:700;cursor:pointer;">Reset</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">
          ${this._deck.map((emoji, i) => {
            const open = this._flipped.includes(i) || this._matched.includes(i);
            return html`<button @click=${() => this._flip(i)} style="height:72px;font-size:28px;border-radius:10px;border:1px solid #26355c;background:${open ? '#1e293b' : '#0f172a'};color:#fff;cursor:pointer;">${open ? emoji : '?'}</button>`;
          })}
        </div>
      
        <aiux-credit author="Jace Benson" url="https://www.linkedin.com/posts/jacebenson_setting-up-serviceow-ai-experience-share-7501786562909753345-EygX/"></aiux-credit>
      </div>
    `;
  }
}
