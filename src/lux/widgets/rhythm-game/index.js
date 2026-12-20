import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import '../../components/credit-footer.js';
const { name, description } = decorators;

// 32-beat chart at 120 BPM (500ms per beat): 'r' = Red Bass (D/F), 'b' = Blue Snare (J/K)
const CHART = [
  { beat: 2, type: 'r' }, { beat: 3, type: 'b' }, { beat: 4, type: 'r' }, { beat: 5, type: 'r' },
  { beat: 6, type: 'b' }, { beat: 7, type: 'r' }, { beat: 8, type: 'b' }, { beat: 8.5, type: 'b' },
  { beat: 10, type: 'r' }, { beat: 11, type: 'b' }, { beat: 12, type: 'r' }, { beat: 12.5, type: 'b' },
  { beat: 13, type: 'r' }, { beat: 14, type: 'b' }, { beat: 15, type: 'r' }, { beat: 16, type: 'b' },
  { beat: 18, type: 'r' }, { beat: 18.5, type: 'r' }, { beat: 19, type: 'b' }, { beat: 20, type: 'r' },
  { beat: 21, type: 'b' }, { beat: 22, type: 'r' }, { beat: 22.5, type: 'b' }, { beat: 23, type: 'r' },
  { beat: 24, type: 'b' }, { beat: 25, type: 'r' }, { beat: 25.5, type: 'r' }, { beat: 26, type: 'b' },
  { beat: 27, type: 'r' }, { beat: 28, type: 'b' }, { beat: 29, type: 'r' }, { beat: 30, type: 'b' },
];
const BPM = 120;
const BEAT_MS = 60000 / BPM;
const TOTAL_BEATS = 33;

@customElement('aiux-rhythm-game')
@name('Rhythm Game')
@description('120 BPM Web Audio rhythm game with Red Bass (D/F) and Blue Snare (J/K) synced to a live beat.')
export default class RhythmGameWidget extends AIUXWidgetElement {
  static properties = {
    _score: { type: Number, state: true },
    _combo: { type: Number, state: true },
    _maxCombo: { type: Number, state: true },
    _hits: { type: Number, state: true },
    _running: { type: Boolean, state: true },
    _finished: { type: Boolean, state: true },
    _feedback: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _copied: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._score = 0;
    this._combo = 0;
    this._maxCombo = 0;
    this._hits = 0;
    this._running = false;
    this._finished = false;
    this._feedback = 'Hit Red (D/F) or Blue (J/K) when notes reach the target ring!';
    this._muted = false;
    this._copied = false;
    this._notes = [];
    this._flash = null;
    this._startTime = 0;
    this._lastBeatPlayed = -1;
  }

  _getAudio() {
    if (typeof window === 'undefined') return null;
    if (!this._ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this._ac = new AC();
    }
    if (this._ac && this._ac.state === 'suspended') this._ac.resume().catch(() => {});
    return this._ac;
  }

  _playTone(kind) {
    if (this._muted) return;
    const ac = this._getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.connect(gain);
    gain.connect(ac.destination);

    if (kind === 'red') {
      // Punchy bass drum
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.14);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now); osc.stop(now + 0.16);
    } else if (kind === 'blue') {
      // Crisp rimshot / snare
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now); osc.stop(now + 0.11);
    } else if (kind === 'metronome') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.start(now); osc.stop(now + 0.05);
    }
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const k = e.key.toLowerCase();
        if (k === 'd' || k === 'f') this._hit('r');
        if (k === 'j' || k === 'k') this._hit('b');
      };
      window.addEventListener('keydown', this._onKey);
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._onKey) window.removeEventListener('keydown', this._onKey);
    cancelAnimationFrame(this._raf);
  }

  _start() {
    this._getAudio();
    this._score = 0;
    this._combo = 0;
    this._maxCombo = 0;
    this._hits = 0;
    this._finished = false;
    this._copied = false;
    this._feedback = 'Listen to the beat!';
    this._notes = CHART.map((n, i) => ({ ...n, id: i, hit: false, missed: false }));
    this._startTime = performance.now();
    this._lastBeatPlayed = -1;
    this._running = true;
    cancelAnimationFrame(this._raf);
    this._loop();
  }

  _hit(type) {
    this._playTone(type === 'r' ? 'red' : 'blue');
    if (!this._running) return;
    const nowBeat = (performance.now() - this._startTime) / BEAT_MS;
    let best = null;
    let bestDiff = 999;
    for (const n of this._notes) {
      if (n.hit || n.missed || n.type !== type) continue;
      const diff = Math.abs(n.beat - nowBeat);
      if (diff < bestDiff) { bestDiff = diff; best = n; }
    }
    if (best && bestDiff <= 0.42) {
      best.hit = true;
      this._hits += 1;
      this._combo += 1;
      if (this._combo > this._maxCombo) this._maxCombo = this._combo;
      const perfect = bestDiff <= 0.18;
      this._score += (perfect ? 150 : 80) + this._combo * 10;
      this._feedback = perfect ? `PERFECT! (${this._combo}x)` : `GOOD! (${this._combo}x)`;
      this._flash = { color: perfect ? '#22c55e' : '#facc15', life: 1 };
    } else {
      this._combo = 0;
      this._feedback = 'MISS';
      this._flash = { color: '#ef4444', life: 1 };
    }
  }

  _shareScore() {
    const acc = Math.round((this._hits / CHART.length) * 100);
    const txt = `I scored ${this._score} (${acc}% accuracy, ${this._maxCombo}x max combo) on Rhythm Game in ServiceNow!`;
    try { navigator.clipboard.writeText(txt); } catch {}
    this._copied = true;
    setTimeout(() => { this._copied = false; }, 2000);
  }

  _loop() {
    if (!this._running) return;
    const nowBeat = (performance.now() - this._startTime) / BEAT_MS;
    const wholeBeat = Math.floor(nowBeat);
    if (wholeBeat > this._lastBeatPlayed && wholeBeat < TOTAL_BEATS) {
      this._lastBeatPlayed = wholeBeat;
      this._playTone('metronome');
    }

    for (const n of this._notes) {
      if (!n.hit && !n.missed && nowBeat - n.beat > 0.45) {
        n.missed = true;
        this._combo = 0;
        this._feedback = 'MISS';
      }
    }

    if (nowBeat >= TOTAL_BEATS) {
      this._running = false;
      this._finished = true;
    }

    const canvas = this.querySelector('canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      const targetX = 88;
      const pxPerBeat = 135;

      // Track background
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Center rail
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

      // Beat markers
      for (let b = Math.max(0, Math.floor(nowBeat)); b < nowBeat + 5; b++) {
        const bx = targetX + (b - nowBeat) * pxPerBeat;
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx, 12); ctx.lineTo(bx, h - 12); ctx.stroke();
      }

      // Target ring
      ctx.save();
      ctx.strokeStyle = this._flash ? this._flash.color : '#facc15';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(targetX, h / 2, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      if (this._flash) {
        this._flash.life -= 0.08;
        if (this._flash.life <= 0) this._flash = null;
      }

      // Notes
      for (const n of this._notes) {
        if (n.hit || n.missed) continue;
        const nx = targetX + (n.beat - nowBeat) * pxPerBeat;
        if (nx < -30 || nx > w + 30) continue;
        ctx.save();
        ctx.shadowColor = n.type === 'r' ? '#ef4444' : '#38bdf8';
        ctx.shadowBlur = 12;
        ctx.fillStyle = n.type === 'r' ? '#ef4444' : '#0284c7';
        ctx.beginPath(); ctx.arc(nx, h / 2, 20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(n.type === 'r' ? 'D/F' : 'J/K', nx, h / 2);
        ctx.restore();
      }

      // Progress bar
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(0, h - 5, w, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, h - 5, w * Math.min(1, nowBeat / TOTAL_BEATS), 5);
    }

    if (this._running) this._raf = requestAnimationFrame(() => this._loop());
  }

  render() {
    const acc = Math.round((this._hits / CHART.length) * 100);
    return html`
      <div style="max-width:660px;margin:0 auto;padding:22px;background:#0f172a;color:#f8fafc;border-radius:16px;border:1px solid #334155;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div>
            <h2 style="margin:0;font-size:22px;">Rhythm Game <span style="font-size:12px;color:#38bdf8;font-weight:600;">120 BPM</span></h2>
            <div style="font-size:13px;color:#94a3b8;">Score <strong style="color:#fff;">${this._score}</strong> • Combo <strong style="color:#facc15;">${this._combo}x</strong> • ${this._feedback}</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button @click=${() => { this._muted = !this._muted; }} style="padding:7px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._start()} style="padding:8px 16px;border-radius:8px;border:0;background:#38bdf8;color:#0f172a;font-weight:800;cursor:pointer;">${this._running ? 'Restart' : 'Start Song'}</button>
          </div>
        </div>

        <div style="position:relative;margin-bottom:14px;">
          <canvas width="616" height="130" style="width:100%;border-radius:12px;border:2px solid #334155;display:block;"></canvas>
          ${this._finished ? html`
            <div style="position:absolute;inset:0;background:rgba(15,23,42,.9);border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;">
              <div style="font-size:20px;font-weight:900;color:#34d399;">SONG COMPLETE!</div>
              <div style="font-size:13px;color:#e2e8f0;">Score <strong>${this._score}</strong> • Accuracy <strong>${acc}%</strong> • Max Combo <strong>${this._maxCombo}x</strong></div>
              <div style="display:flex;gap:8px;">
                <button @click=${() => this._start()} style="padding:7px 14px;border:0;border-radius:8px;background:#38bdf8;color:#0f172a;font-weight:800;cursor:pointer;">Play Again</button>
                <button @click=${() => this._shareScore()} style="padding:7px 12px;border:1px solid #475569;border-radius:8px;background:#1e293b;color:#fff;cursor:pointer;">${this._copied ? 'Copied!' : 'Share Score'}</button>
              </div>
            </div>
          ` : ''}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <button @click=${() => this._hit('r')} style="height:76px;border-radius:12px;border:2px solid #f87171;background:linear-gradient(180deg,#ef4444,#b91c1c);color:#fff;font-size:16px;font-weight:800;cursor:pointer;">RED — Bass Drum (D / F)</button>
          <button @click=${() => this._hit('b')} style="height:76px;border-radius:12px;border:2px solid #38bdf8;background:linear-gradient(180deg,#0284c7,#0369a1);color:#fff;font-size:16px;font-weight:800;cursor:pointer;">BLUE — Snare Drum (J / K)</button>
        </div>

        <aiux-credit author="Leo Francia" url="https://www.linkedin.com/posts/leojmfrancia_taking-up-the-challenge-from-pawe%C5%82-pietryka-ugcPost-7501308178832367616-tGp5/"></aiux-credit>
      </div>
    `;
  }
}
