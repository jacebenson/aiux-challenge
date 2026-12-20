import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const STYLE = `
aiux-abel-tutor-typing { display: block; }
aiux-abel-tutor-typing .wrap { max-width: 520px; margin: 0 auto; padding: 16px; background: #111827; color: #f8fafc; border-radius: 16px; border: 1px solid #334155; font-family: system-ui, sans-serif; box-sizing: border-box; }
aiux-abel-tutor-typing .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 12px; margin-bottom: 8px; }
aiux-abel-tutor-typing .top strong { font-size: 14px; }
aiux-abel-tutor-typing .hud { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
aiux-abel-tutor-typing .pill { background: #1e293b; border: 1px solid #334155; border-radius: 999px; padding: 2px 8px; white-space: nowrap; }
aiux-abel-tutor-typing .time { color: #facc15; font-weight: 700; min-width: 34px; text-align: right; }
aiux-abel-tutor-typing .stage { position: relative; border-radius: 12px; overflow: hidden; border: 2px solid #475569; background: #0b1220; }
aiux-abel-tutor-typing canvas { width: 100%; height: auto; display: block; }
aiux-abel-tutor-typing .overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; padding: 16px; background: rgba(2, 6, 23, 0.82); backdrop-filter: blur(2px); }
aiux-abel-tutor-typing .overlay h3 { margin: 0; font-size: 22px; letter-spacing: 0.5px; }
aiux-abel-tutor-typing .overlay p { margin: 0; font-size: 12px; color: #cbd5e1; }
aiux-abel-tutor-typing .stats { display: flex; gap: 12px; margin: 4px 0; font-size: 12px; }
aiux-abel-tutor-typing .stats b { color: #38bdf8; font-size: 16px; display: block; }
aiux-abel-tutor-typing .btn { padding: 8px 16px; border: 0; border-radius: 8px; background: #38bdf8; color: #0f172a; font-weight: 800; cursor: pointer; font-size: 13px; }
aiux-abel-tutor-typing .btn.alt { background: #1e293b; color: #e2e8f0; border: 1px solid #475569; }
aiux-abel-tutor-typing .phrase { margin: 10px 0; padding: 10px 12px; background: #0f172a; border: 1px solid #1e293b; border-radius: 8px; font-family: ui-monospace, monospace; font-size: 14px; line-height: 1.5; letter-spacing: 0.4px; min-height: 42px; }
aiux-abel-tutor-typing .done { color: #22c55e; }
aiux-abel-tutor-typing .cur { background: #facc15; color: #111; padding: 0 2px; border-radius: 2px; }
aiux-abel-tutor-typing .rest { color: #94a3b8; }
aiux-abel-tutor-typing .controls { display: flex; gap: 8px; }
aiux-abel-tutor-typing input { flex: 1; min-width: 0; padding: 9px 10px; border-radius: 8px; border: 1px solid #475569; background: #1e293b; color: #fff; font-family: ui-monospace, monospace; font-size: 13px; }
aiux-abel-tutor-typing input:disabled { opacity: 0.55; }
aiux-abel-tutor-typing .hint { margin-top: 8px; font-size: 11px; color: #94a3b8; line-height: 1.4; }
aiux-abel-tutor-typing .mute { border: 1px solid #334155; background: #1e293b; color: #fff; border-radius: 6px; padding: 2px 7px; cursor: pointer; }
  `;

const PHRASES = [
  'glide record query incident active true',
  'servicenow workflow automates enterprise speed',
  'abel tutor teaches rapid highway typing',
  'resolve priority one tickets before breach',
];
const RUN_MS = 60000;

@customElement('aiux-abel-tutor-typing')
@name('Abel Tutor Teaches Typing')
@description('First-person highway windshield typing test: accurate keys accelerate, typos splat bugs.')
export default class AbelTutorTypingWidget extends AIUXWidgetElement {
  static properties = {
    _phrase: { type: String, state: true },
    _idx: { type: Number, state: true },
    _speed: { type: Number, state: true },
    _wpm: { type: Number, state: true },
    _bestWpm: { type: Number, state: true },
    _splats: { type: Array, state: false },
    _status: { type: String, state: true },
    _timeLeft: { type: Number, state: true },
    _errors: { type: Number, state: false },
    _correctChars: { type: Number, state: false },
    _phrases: { type: Number, state: false },
    _muted: { type: Boolean, state: true },
    _accuracy: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._muted = isMuted();
    this._bestWpm = 0;
    try { this._bestWpm = Number(localStorage.getItem('jsn_abel_best_wpm') || 0) || 0; } catch {}
    this._reset();
  }

  _reset() {
    this._phrase = PHRASES[0];
    this._idx = 0;
    this._speed = 35;
    this._wpm = 0;
    this._accuracy = 100;
    this._timeLeft = 60;
    this._status = 'idle';
    this._errors = 0;
    this._correctChars = 0;
    this._phrases = 0;
    this._splats = [];
    this._roadOffset = 0;
    this._start = null;
    this._endAt = null;
    this._lastShownSec = 60;
  }

  _loadPhrase() {
    const pool = PHRASES.filter((p) => p !== this._phrase);
    this._phrase = pool[Math.floor(Math.random() * pool.length)] || PHRASES[0];
    this._idx = 0;
  }

  _startRun() {
    this._reset();
    this._status = 'running';
    this._start = Date.now();
    this._endAt = Date.now() + RUN_MS;
    this._loadPhrase();
    playSfx('blip');
    requestAnimationFrame(() => this.renderRoot?.querySelector('input')?.focus());
  }

  _finishRun() {
    const elapsed = Math.max(1, (Date.now() - this._start) / 1000);
    this._wpm = Math.round((this._correctChars / 5) / (elapsed / 60));
    const total = this._correctChars + this._errors;
    this._accuracy = total ? Math.round((this._correctChars / total) * 100) : 100;
    this._timeLeft = 0;
    this._status = 'done';
    if (this._wpm > this._bestWpm) {
      this._bestWpm = this._wpm;
      try { localStorage.setItem('jsn_abel_best_wpm', String(this._bestWpm)); } catch {}
    }
    playSfx('win');
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof document !== 'undefined') {
      this._styleEl = document.createElement('style');
      this._styleEl.textContent = STYLE;
      document.head.appendChild(this._styleEl);
    }
    this._timer = setInterval(() => {
      if (this._status === 'running' && this._endAt) {
        const leftMs = this._endAt - Date.now();
        if (leftMs <= 0) {
          this._finishRun();
        } else {
          const sec = Math.ceil(leftMs / 1000);
          if (sec !== this._lastShownSec) {
            this._lastShownSec = sec;
            this._timeLeft = sec;
            const elapsed = Math.max((Date.now() - this._start) / 1000, 0.2);
            this._wpm = Math.round((this._correctChars / 5) / (elapsed / 60));
          }
        }
      }
      this._draw();
    }, 40);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._styleEl?.remove();
    clearInterval(this._timer);
  }

  _onInput(e) {
    if (this._status !== 'running') return;
    const val = e.target.value;
    if (!val) return;
    const ch = val[val.length - 1];
    e.target.value = '';
    if (ch === this._phrase[this._idx]) {
      this._idx += 1;
      this._correctChars += 1;
      this._speed = Math.min(140, this._speed + 4);
      const elapsed = Math.max((Date.now() - this._start) / 1000, 0.2);
      this._wpm = Math.round((this._correctChars / 5) / (elapsed / 60));
      playSfx('blip');
      if (this._idx >= this._phrase.length) {
        this._phrases += 1;
        playSfx('score');
        this._loadPhrase();
      }
    } else {
      this._errors += 1;
      this._speed = Math.max(20, this._speed - 10);
      this._splats = [...this._splats.slice(-8), {
        x: 90 + Math.random() * 460,
        y: 105 + Math.random() * 150,
        r: 8 + Math.random() * 8,
      }];
      playSfx('hit');
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _draw() {
    const cv = this.renderRoot?.querySelector('canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = 640, H = 300;
    const running = this._status === 'running';
    this._roadOffset = (this._roadOffset + (running ? this._speed : 6) * 0.11) % 48;

    // Sky & sun
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#0c4a6e');
    sky.addColorStop(0.55, '#0ea5e9');
    sky.addColorStop(1, '#fbbf24');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 120);
    ctx.fillStyle = 'rgba(255, 241, 180, 0.9)';
    ctx.beginPath(); ctx.arc(520, 96, 30, 0, Math.PI * 2); ctx.fill();

    // Distant hills
    ctx.fillStyle = '#0f5132';
    ctx.beginPath();
    ctx.moveTo(0, 118);
    for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 96 + Math.sin(x * 0.021) * 14);
    ctx.lineTo(W, 120); ctx.lineTo(0, 120); ctx.fill();

    // Ground
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 112, W, 188);

    // Road in perspective
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(280, 108); ctx.lineTo(360, 108); ctx.lineTo(620, 300); ctx.lineTo(20, 300); ctx.fill();
    // Shoulder lines
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(280, 108); ctx.lineTo(20, 300); ctx.moveTo(360, 108); ctx.lineTo(620, 300); ctx.stroke();
    // Animated center dashes
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5; ctx.setLineDash([16, 22]); ctx.lineDashOffset = -this._roadOffset;
    ctx.beginPath(); ctx.moveTo(320, 110); ctx.lineTo(320, 300); ctx.stroke(); ctx.setLineDash([]);
    // Side retro posts
    for (let i = 0; i < 5; i++) {
      const p = ((i * 60 - this._roadOffset * 0.7) % 240 + 240) % 240;
      const y = 120 + p * 0.75;
      const spread = 60 + p * 2.2;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(320 - spread, y, 6 + p * 0.04, 18 + p * 0.12);
      ctx.fillRect(320 + spread, y, 6 + p * 0.04, 18 + p * 0.12);
    }

    // Speed streaks
    if (running && this._speed > 60) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const x = 60 + ((i * 97 + this._roadOffset * 6) % 520);
        const y = 120 + ((i * 53 + this._roadOffset * 3) % 170);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 14 - this._speed * 0.18); ctx.stroke();
      }
    }

    // Bug splats on windshield
    for (const s of this._splats) {
      ctx.fillStyle = 'rgba(163, 230, 53, 0.85)';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#14532d';
      ctx.beginPath(); ctx.arc(s.x - s.r * 0.3, s.y - s.r * 0.15, s.r * 0.28, 0, Math.PI * 2);
      ctx.arc(s.x + s.r * 0.35, s.y + s.r * 0.2, s.r * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(20, 83, 45, 0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.x - s.r * 0.8, s.y + s.r * 0.5); ctx.lineTo(s.x + s.r * 0.9, s.y - s.r * 0.4); ctx.stroke();
    }

    // Car hood at the bottom
    const hood = ctx.createLinearGradient(0, 252, 0, 300);
    hood.addColorStop(0, '#b91c1c'); hood.addColorStop(1, '#450a0a');
    ctx.fillStyle = hood;
    ctx.beginPath(); ctx.moveTo(0, 300); ctx.quadraticCurveTo(320, 224, W, 300); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 300); ctx.quadraticCurveTo(320, 236, 600, 300); ctx.stroke();

    // Speedometer arc
    ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
    ctx.beginPath(); ctx.arc(320, 300, 74, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(320, 300, 64, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    const ang = Math.PI * 1.1 + (Math.PI * 0.8) * Math.min(1, this._speed / 140);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(320, 300); ctx.lineTo(320 + Math.cos(ang) * 52, 300 + Math.sin(ang) * 52); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${this._speed} MPH`, 320, 290);
  }

  render() {
    const done = this._phrase.slice(0, this._idx);
    const cur = this._phrase[this._idx] || '';
    const rest = this._phrase.slice(this._idx + 1);
    const running = this._status === 'running';
    const finished = this._status === 'done';
    return html`
      <div class="wrap">
        <div class="top">
          <strong>🚗 Abel Tutor Teaches Typing</strong>
          <div class="hud">
            <span class="pill">${this._speed} MPH</span>
            <span class="pill">${this._wpm} WPM</span>
            <span class="pill">Best ${this._bestWpm}</span>
            <span class="pill time">${this._timeLeft}s</span>
            <button class="mute" title="Mute sound" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
          </div>
        </div>
        <div class="stage">
          <canvas width="640" height="300"></canvas>
          ${this._status === 'idle' ? html`
            <div class="overlay">
              <div style="font-size:34px;">🚗💨</div>
              <h3>Highway Typing Test</h3>
              <p>Type each phrase accurately for 60 seconds.<br/>Accurate keys speed you up — typos splat bugs and slow you down.</p>
              <button class="btn" @click=${() => this._startRun()}>Start Run</button>
            </div>
          ` : ''}
          ${finished ? html`
            <div class="overlay">
              <div style="font-size:32px;">🏁</div>
              <h3>Run Complete!</h3>
              <div class="stats">
                <div><b>${this._wpm}</b>WPM</div>
                <div><b>${this._accuracy}%</b>Accuracy</div>
                <div><b>${this._phrases}</b>Phrases</div>
                <div><b>${this._bestWpm}</b>Best</div>
              </div>
              <p>${this._wpm >= 40 ? 'Hazard-free highway cruising!' : 'Keep your eyes on the road and try again.'}</p>
              <button class="btn" @click=${() => this._startRun()}>Play Again</button>
            </div>
          ` : ''}
        </div>
        <div class="phrase" aria-live="polite">
          <span class="done">${done}</span><span class="cur">${cur || ' '}</span><span class="rest">${rest}</span>
        </div>
        <div class="controls">
          <input
            aria-label="Type the phrase"
            placeholder=${running ? 'Type the highlighted phrase here...' : 'Press Start Run, then type here'}
            ?disabled=${!running}
            @input=${(e) => this._onInput(e)}
          />
          ${running ? html`<button class="btn alt" @click=${() => this._loadPhrase()}>Skip</button>` : ''}
          <button class="btn" @click=${() => this._startRun()}>${finished ? 'Restart' : running ? 'Restart' : 'Start'}</button>
        </div>
        <div class="hint">
          <b>How to play:</b> Click the Start button and type the highlighted phrase in the box.
          Correct letters move the car faster; wrong letters splat a bug on the windshield and cost speed.
          Finish the 60-second run to see your WPM and accuracy.
        </div>
        <aiux-credit author="Brad Steinberg" url="https://www.linkedin.com/posts/steinbergbrad_servicenow-aiux-vibecode-ugcPost-7515210677196668928-EKHH/"></aiux-credit>
      </div>
    `;
  }
}
