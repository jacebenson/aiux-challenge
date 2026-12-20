import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const REGIONS = [
  { id: 'north', name: 'Ayodhya (North)', short: 'Ayodhya', note: 'Deepotsav lights millions of diyas along the Sarayu river.', x: 96, y: 56 },
  { id: 'west', name: 'Jaipur (West)', short: 'Jaipur', note: 'Pink City markets glow with gold lanterns and vibrant rangoli.', x: 52, y: 103 },
  { id: 'east', name: 'Kolkata (East)', short: 'Kolkata', note: 'Kali Puja illuminates pandals across Bengal.', x: 143, y: 103 },
  { id: 'south', name: 'Chennai (South)', short: 'Chennai', note: 'Naraka Chaturdashi begins at dawn with oil baths & kolam.', x: 98, y: 168 },
];

const QUESTIONS = [
  {
    q: 'What does "Deepavali" mean?',
    choices: ['Row of Lights', 'Harvest Moon', 'Victory of Rain'],
    answer: 0,
    right: '✅ Correct! Deepavali means "row of lights."',
    wrong: '❌ Not quite — think of a line of lamps.',
  },
  {
    q: 'Which deity is welcomed home with diyas on Diwali?',
    choices: ['Ganesha', 'Lakshmi', 'Saraswati'],
    answer: 1,
    right: '✅ Correct! Diyas welcome Goddess Lakshmi for prosperity.',
    wrong: '❌ Try again — she brings prosperity and wealth.',
  },
  {
    q: 'What is rangoli made from?',
    choices: ['Colored rice, flour & petals', 'Carved stone', 'Woven silk'],
    answer: 0,
    right: '✅ Correct! Colorful powders, rice and petals grace the doorway.',
    wrong: '❌ Try again — think of colorful powders at the doorstep.',
  },
];

const INDIA_PATH = 'M96 18 C110 22 120 32 126 44 C132 54 140 58 148 64 C156 70 150 82 144 90 C138 98 140 110 136 122 C132 136 126 148 116 160 C108 170 102 182 96 190 C90 182 84 170 76 160 C66 148 60 136 56 122 C52 110 54 98 48 90 C42 82 36 70 44 64 C52 58 60 54 66 44 C72 32 82 22 96 18 Z';

@customElement('aiux-diwali-across-india')
@name('Diwali Across India')
@description('Interactive India festival map, virtual rangoli and diya lighting, trivia, and Festival Passport.')
export default class DiwaliAcrossIndiaWidget extends AIUXWidgetElement {
  static properties = {
    _stamps: { type: Array, state: true },
    _active: { type: Object, state: true },
    _diyas: { type: Array, state: true },
    _triviaIdx: { type: Number, state: true },
    _answered: { type: Number, state: true },
    _feedback: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _allLit: { type: Boolean, state: true },
    _passportDone: { type: Boolean, state: true },
  };
  static styles = css`
    :host { display: block; }
    @keyframes diwaliPulse {
      0%, 100% { opacity: .45; transform: scale(.9); }
      50% { opacity: 1; transform: scale(1.25); }
    }
    .hotspot { cursor: pointer; }
    .hotspot .halo { animation: diwaliPulse 1.8s ease-in-out infinite; transform-origin: center; transform-box: fill-box; }
    .hotspot:hover .pin { filter: drop-shadow(0 0 6px #fde047); }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._reset();
  }

  _reset() {
    this._stamps = [];
    this._active = REGIONS[0];
    this._diyas = [true, false, false, false, true, false, false, false, true];
    this._allLit = false;
    this._passportDone = false;
    this._triviaIdx = 0;
    this._answered = -1;
    this._feedback = '';
  }

  _visit(r) {
    this._active = r;
    if (!this._stamps.includes(r.id)) {
      this._stamps = [...this._stamps, r.id];
      playSfx('score');
      if (this._stamps.length === REGIONS.length) {
        this._passportDone = true;
        playSfx('win');
      }
    } else {
      playSfx('blip');
    }
  }

  _toggleDiya(i) {
    const next = this._diyas.map((v, idx) => (idx === i ? !v : v));
    this._diyas = next;
    const lit = next.filter(Boolean).length;
    if (lit === next.length) {
      if (!this._allLit) playSfx('win');
      this._allLit = true;
    } else {
      this._allLit = false;
      playSfx('blip');
    }
  }

  _answer(i) {
    if (this._answered !== -1) return;
    const q = QUESTIONS[this._triviaIdx];
    this._answered = i;
    if (i === q.answer) {
      this._feedback = q.right;
      playSfx('score');
      if (this._triviaIdx === QUESTIONS.length - 1) playSfx('win');
    } else {
      this._feedback = q.wrong;
      playSfx('hit');
    }
  }

  _nextTrivia() {
    if (this._triviaIdx < QUESTIONS.length - 1) {
      this._triviaIdx += 1;
      this._answered = -1;
      this._feedback = '';
      playSfx('blip');
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  render() {
    const lit = this._diyas.filter(Boolean).length;
    const q = QUESTIONS[this._triviaIdx];
    const answered = this._answered !== -1;
    const correct = this._answered === q.answer;
    const triviaDone = this._triviaIdx === QUESTIONS.length - 1 && answered && correct;
    return html`
      <div style="max-width:480px;margin:0 auto;padding:16px;background:linear-gradient(160deg,#2a0a18 0%,#1a0b2e 60%,#12081f 100%);color:#fef3c7;border-radius:16px;border:1px solid #b45309;font-family:system-ui,sans-serif;box-shadow:0 14px 44px rgba(0,0,0,.5);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
          <div>
            <div style="font-size:11px;letter-spacing:.14em;color:#fbbf24;font-weight:700;">FESTIVAL OF LIGHTS</div>
            <div style="font-size:20px;font-weight:900;color:#fff7ed;">🪔 Diwali Across India</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button @click=${() => this._toggleMute()} title="Toggle sound" style="padding:6px 8px;border-radius:8px;border:1px solid #92400e;background:#3b1224;color:#fef3c7;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._reset()} style="padding:6px 12px;border-radius:8px;border:0;background:#d97706;color:#1c0a00;font-weight:800;cursor:pointer;">Reset</button>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:12px;color:#fcd34d;font-weight:700;">Festival Passport</span>
          <span style="font-size:12px;background:#78350f;padding:3px 10px;border-radius:99px;border:1px solid #b45309;">${this._stamps.length}/${REGIONS.length} stamps</span>
        </div>

        <div style="display:grid;grid-template-columns:190px 1fr;gap:12px;margin-bottom:10px;">
          <div style="background:radial-gradient(circle at 50% 40%,#3b1224,#170a1c);border:1px solid #92400e;border-radius:12px;padding:6px;">
            <svg viewBox="0 0 190 210" style="width:100%;height:auto;display:block;" role="img" aria-label="Map of India with festival regions">
              <defs>
                <linearGradient id="indiaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#7c2d12"/>
                  <stop offset="100%" stop-color="#4c1d95"/>
                </linearGradient>
              </defs>
              <path d="${INDIA_PATH}" fill="url(#indiaFill)" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round" opacity="0.95"/>
              ${REGIONS.map((r) => {
                const visited = this._stamps.includes(r.id);
                const active = this._active.id === r.id;
                return html`
                  <g class="hotspot" @click=${() => this._visit(r)}>
                    ${active ? html`<circle class="halo" cx="${r.x}" cy="${r.y}" r="14" fill="rgba(251,191,36,.35)"/>` : ''}
                    <circle class="pin" cx="${r.x}" cy="${r.y}" r="${visited ? 7 : 5.5}" fill="${visited ? '#fde047' : '#fbbf24'}" stroke="${active ? '#fff' : '#7c2d12'}" stroke-width="${active ? 2.5 : 1.5}"/>
                    ${visited ? html`<text x="${r.x}" y="${r.y + 3}" text-anchor="middle" font-size="8" fill="#7c2d12">✦</text>` : ''}
                    <text x="${r.x}" y="${r.y + 18}" text-anchor="middle" font-size="8.5" fill="#fef3c7" font-weight="700" style="pointer-events:none;">${r.short}</text>
                  </g>
                `;
              })}
            </svg>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px;">
            ${REGIONS.map((r) => {
              const visited = this._stamps.includes(r.id);
              const active = this._active.id === r.id;
              return html`
                <button @click=${() => this._visit(r)} style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-radius:9px;border:1px solid ${active ? '#fbbf24' : '#78350f'};background:${active ? 'rgba(180,83,9,.45)' : visited ? 'rgba(69,26,3,.75)' : 'rgba(31,11,26,.8)'};color:#fde68a;font-size:12px;text-align:left;cursor:pointer;font-weight:${active ? 800 : 500};">
                  <span>${r.name}</span>
                  <span>${visited ? '✨' : '📍'}</span>
                </button>
              `;
            })}
          </div>
        </div>

        <div style="font-size:12px;background:rgba(0,0,0,0.32);padding:9px 11px;border-radius:9px;margin-bottom:10px;border-left:3px solid #f59e0b;line-height:1.4;">
          <strong style="color:#fcd34d;">${this._active.short}:</strong> ${this._active.note}
        </div>

        ${this._passportDone ? html`
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:linear-gradient(90deg,#78350f,#4c1d95);border:1px solid #fbbf24;border-radius:10px;padding:8px 12px;margin-bottom:10px;font-size:12px;">
            <span>🎉 <strong>Festival Passport complete!</strong> You visited all four regions of India.</span>
            <button @click=${() => { this._stamps = []; this._passportDone = false; playSfx('blip'); }} style="padding:4px 10px;border-radius:7px;border:0;background:#fbbf24;color:#2a0a18;font-weight:800;cursor:pointer;white-space:nowrap;">Visit again</button>
          </div>
        ` : ''}

        <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:10px;">
          <div style="background:rgba(0,0,0,.25);padding:8px;border-radius:11px;border:1px solid #78350f;">
            <div style="display:grid;grid-template-columns:repeat(3,40px);gap:5px;">
              ${this._diyas.map((on, i) => html`
                <button @click=${() => this._toggleDiya(i)} aria-label="Toggle diya ${i + 1}" style="height:40px;border-radius:9px;border:1px solid ${on ? '#fbbf24' : '#5b2338'};background:${on ? 'radial-gradient(circle,#f59e0b,#b45309)' : '#291528'};box-shadow:${on ? '0 0 12px rgba(251,191,36,.55)' : 'none'};font-size:18px;cursor:pointer;transition:all .15s;">${on ? '🪔' : '✦'}</button>
              `)}
            </div>
            <div style="font-size:11px;text-align:center;margin-top:6px;color:#fcd34d;font-weight:700;">Rangoli: ${lit}/9 lit</div>
            ${this._allLit ? html`<div style="font-size:11px;text-align:center;color:#86efac;margin-top:3px;">✨ Rangoli glowing!</div>` : ''}
          </div>
          <div style="flex:1;background:rgba(0,0,0,.25);padding:9px 10px;border-radius:11px;border:1px solid #78350f;min-height:140px;">
            <div style="display:flex;justify-content:space-between;font-size:11px;color:#fcd34d;font-weight:700;margin-bottom:5px;">
              <span>Trivia</span><span>${this._triviaIdx + 1}/${QUESTIONS.length}</span>
            </div>
            <div style="font-size:12px;line-height:1.4;margin-bottom:7px;">${q.q}</div>
            <div style="display:flex;flex-direction:column;gap:5px;">
              ${q.choices.map((choice, i) => {
                let bg = '#4c1d95';
                if (answered && i === q.answer) bg = '#15803d';
                else if (answered && i === this._answered) bg = '#b91c1c';
                return html`
                  <button @click=${() => this._answer(i)} ?disabled=${answered}
                    style="padding:5px 8px;border-radius:7px;border:0;background:${bg};color:#fff;font-size:11px;cursor:${answered ? 'default' : 'pointer'};text-align:left;opacity:${answered && i !== q.answer && i !== this._answered ? 0.55 : 1};">${choice}</button>
                `;
              })}
            </div>
            ${this._feedback ? html`<div style="margin-top:6px;font-size:11px;color:${correct ? '#86efac' : '#fca5a5'};">${this._feedback}</div>` : ''}
            ${triviaDone ? html`<div style="margin-top:4px;font-size:11px;color:#fde047;">🏆 Trivia champion! Shubh Deepavali!</div>` : ''}
            ${answered && correct && !triviaDone ? html`
              <button @click=${() => this._nextTrivia()} style="margin-top:6px;padding:4px 10px;border-radius:6px;border:0;background:#f59e0b;color:#2a0a18;font-weight:800;font-size:11px;cursor:pointer;">Next question →</button>
            ` : ''}
          </div>
        </div>

        <aiux-credit author="RAMPRIYA SUNDARAMOORTHY" url="https://www.linkedin.com/posts/rampriya-s_servicenow-luxui-aiux-share-7524983284565471232-pR00/"></aiux-credit>
      </div>
    `;
  }
}
