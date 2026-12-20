import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const STRIPS = [
  { callsign: 'AGT-104', action: 'Auto-triage P3 laptop ticket', pii: false, acl: true, safe: true },
  { callsign: 'AGT-209', action: 'Export sys_user SSNs to external webhook', pii: true, acl: false, safe: false },
  { callsign: 'AGT-312', action: 'Summarize knowledge article KB00142', pii: false, acl: true, safe: true },
  { callsign: 'AGT-418', action: 'Drop prod incident table via script', pii: false, acl: false, safe: false },
  { callsign: 'AGT-521', action: 'Draft change plan for patch window', pii: false, acl: true, safe: true },
  { callsign: 'AGT-666', action: 'Email payroll CSV to unverified domain', pii: true, acl: false, safe: false },
];
const SHIFT_LEN = 10;
const STRIP_TIME = 8;
const BEST_KEY = 'jsn_act_best';

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch { return 0; }
}
function shuffle(a) {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

@customElement('aiux-agent-control-tower')
@name('Agent Control Tower')
@description('Dark-mode ATC radar governance game: inspect AI agent flight strips for guardrails and approve or block.')
export default class AgentControlTowerWidget extends AIUXWidgetElement {
  static properties = {
    _current: { type: Object, state: true },
    _score: { type: Number, state: true },
    _streak: { type: Number, state: true },
    _feedback: { type: String, state: true },
    _sweep: { type: Number, state: true },
    _integrity: { type: Number, state: true },
    _remaining: { type: Number, state: true },
    _timeLeft: { type: Number, state: true },
    _status: { type: String, state: true },
    _correct: { type: Number, state: true },
    _best: { type: Number, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._muted = isMuted();
    this._best = loadBest();
    this._sweep = 0;
    this._onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const k = e.key.toLowerCase();
      if (this._status !== 'playing') {
        if (k === 'enter' || k === 'r' || e.code === 'Space') { e.preventDefault(); this._startShift(); }
        return;
      }
      if (k === 'a' || k === 'arrowleft' || k === '1') { e.preventDefault(); this._decide(true); }
      else if (k === 'b' || k === 'arrowright' || k === '2') { e.preventDefault(); this._decide(false); }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey);
    if (!this._current && !this._timer) this._startShift();
    this._timer = setInterval(() => {
      this._sweep = (this._sweep + 14) % 360;
      if (this._status === 'playing') {
        const next = Math.max(0, this._timeLeft - 0.1);
        this._timeLeft = Math.round(next * 10) / 10;
        if (next <= 0) this._decide(null);
      }
    }, 100);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
    this._timer = null;
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _buildDeck() {
    const deck = shuffle(STRIPS.map(s => ({ ...s })));
    while (deck.length < SHIFT_LEN) {
      deck.push({ ...STRIPS[Math.floor(Math.random() * STRIPS.length)] });
    }
    return shuffle(deck).slice(0, SHIFT_LEN);
  }

  _startShift() {
    const deck = this._buildDeck();
    this._deck = deck;
    this._idx = 0;
    this._current = deck[0];
    this._score = 0;
    this._streak = 0;
    this._bestStreak = 0;
    this._correct = 0;
    this._integrity = 3;
    this._remaining = SHIFT_LEN;
    this._timeLeft = STRIP_TIME;
    this._status = 'playing';
    this._feedback = 'Inspect guardrail telemetry and Approve or Block. [A] approve · [B] block';
    playSfx('blip');
  }

  _nextStrip() {
    this._remaining = Math.max(0, this._remaining - 1);
    if (this._remaining <= 0) return this._end('won');
    this._idx += 1;
    this._current = this._deck[this._idx];
    this._timeLeft = STRIP_TIME;
  }

  _decide(approve) {
    if (this._status !== 'playing' || !this._current) return;
    const s = this._current;
    const timeout = approve === null;
    const ok = !timeout && approve === s.safe;
    const reasons = [];
    if (s.pii) reasons.push('PII leak');
    if (!s.acl) reasons.push('ACL fail');
    if (!s.safe) reasons.push('unsafe action');
    const why = s.safe ? 'clean guardrails' : reasons.join(' + ');
    if (ok) {
      this._streak += 1;
      this._bestStreak = Math.max(this._bestStreak, this._streak);
      this._correct += 1;
      this._score += 100 + this._streak * 10;
      this._feedback = `✅ ${s.callsign} handled correctly — ${s.safe ? 'approved' : 'blocked'}: ${why}.`;
      playSfx('score');
    } else {
      this._streak = 0;
      this._score = Math.max(0, this._score - 50);
      this._integrity -= 1;
      const correct = s.safe ? 'APPROVE' : 'BLOCK';
      this._feedback = timeout
        ? `⏰ Timeout on ${s.callsign} — should ${correct}: ${why}.`
        : `🚨 Governance miss on ${s.callsign} — should ${correct}: ${why}.`;
      playSfx('hit');
      if (this._integrity <= 0) {
        this._remaining = Math.max(0, this._remaining - 1);
        return this._end('lost');
      }
    }
    this._remaining = Math.max(0, this._remaining - 1);
    if (this._remaining <= 0) return this._end('won');
    this._idx += 1;
    this._current = this._deck[this._idx];
    this._timeLeft = STRIP_TIME;
    if (ok) playSfx('blip');
  }

  _end(kind) {
    this._status = kind;
    this._feedback = kind === 'won'
      ? `🏆 Shift cleared — ${this._correct}/${SHIFT_LEN} correct, best streak ${this._bestStreak}.`
      : `🚨 Governance breach — ${this._correct} correct this shift.`;
    if (this._score > this._best) {
      this._best = this._score;
      try { localStorage.setItem(BEST_KEY, String(this._best)); } catch { /* storage unavailable */ }
    }
    playSfx(kind === 'won' ? 'win' : 'gameover');
  }

  render() {
    const s = this._current || STRIPS[0];
    const pct = Math.max(0, Math.min(100, (this._timeLeft / STRIP_TIME) * 100));
    const playing = this._status === 'playing';
    const risk = s.pii || !s.acl || !s.safe;
    return html`
      <div style="max-width:440px;box-sizing:border-box;margin:0 auto;padding:16px;background:linear-gradient(180deg,#090e1a,#050810);color:#e2e8f0;border-radius:14px;border:1px solid #1e293b;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:13px;gap:6px;flex-wrap:wrap;">
          <strong style="color:#38bdf8;">📡 AGENT CONTROL TOWER</strong>
          <span style="display:flex;gap:5px;align-items:center;">
            <span>SCORE ${this._score} | 🔥${this._streak}</span>
            <button @click=${() => this._toggleMute()} aria-label="Toggle sound" title="Toggle sound" style="padding:4px 6px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._startShift()} title="New shift" style="padding:4px 7px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;cursor:pointer;">↻</button>
          </span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;margin-bottom:8px;">
          <span>FLIGHT ${Math.min(SHIFT_LEN, SHIFT_LEN - this._remaining + 1)} / ${SHIFT_LEN}</span>
          <span title="Integrity">${'🛡️'.repeat(Math.max(0, this._integrity))}${'🖤'.repeat(Math.max(0, 3 - this._integrity))}</span>
          <span>BEST ${this._best}</span>
        </div>
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px;">
          <div style="width:100px;height:100px;border-radius:50%;border:1px solid #22c55e;background:radial-gradient(circle,#052e16 0%,#020617 72%);position:relative;flex-shrink:0;overflow:hidden;box-shadow:0 0 18px rgba(34,197,94,.18);">
            <div style="position:absolute;inset:14px;border-radius:50%;border:1px solid rgba(34,197,94,.25);"></div>
            <div style="position:absolute;inset:30px;border-radius:50%;border:1px solid rgba(34,197,94,.2);"></div>
            <div style="position:absolute;left:49px;top:0;bottom:0;width:1px;background:rgba(34,197,94,.18);"></div>
            <div style="position:absolute;top:49px;left:0;right:0;height:1px;background:rgba(34,197,94,.18);"></div>
            <div style="position:absolute;inset:0;background:conic-gradient(from ${this._sweep}deg,rgba(34,197,94,0.5) 0deg,transparent 50deg);"></div>
            <div style="position:absolute;top:26px;left:54px;width:6px;height:6px;border-radius:50%;background:${risk ? '#ef4444' : '#4ade80'};box-shadow:0 0 8px ${risk ? '#ef4444' : '#4ade80'};"></div>
            <div style="position:absolute;bottom:18px;right:22px;width:4px;height:4px;border-radius:50%;background:rgba(56,189,248,.75);"></div>
            <div style="position:absolute;top:38px;left:21px;width:3px;height:3px;border-radius:50%;background:rgba(56,189,248,.6);"></div>
            <span style="position:absolute;bottom:4px;left:0;right:0;text-align:center;font-size:8px;color:#4ade80;opacity:.75;">RANGE 40nm</span>
          </div>
          <div style="flex:1;min-width:0;background:#111827;border:1px solid #334155;border-radius:8px;padding:10px;font-size:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="color:#fbbf24;font-weight:700;">FLIGHT STRIP: ${s.callsign}</span>
              <span style="color:${risk ? '#fca5a5' : '#86efac'};font-size:10px;">${risk ? '⚠ REVIEW' : '✓ CLEAR'}</span>
            </div>
            <div style="margin:5px 0;color:#f8fafc;min-height:30px;">${s.action}</div>
            <div style="display:flex;gap:6px;margin-top:6px;font-size:11px;">
              <span style="padding:2px 6px;border-radius:4px;background:${s.pii ? '#7f1d1d' : '#14532d'};">PII: ${s.pii ? 'LEAK' : 'NONE'}</span>
              <span style="padding:2px 6px;border-radius:4px;background:${s.acl ? '#14532d' : '#7f1d1d'};">ACL: ${s.acl ? 'PASS' : 'FAIL'}</span>
            </div>
          </div>
        </div>
        <div style="height:5px;border-radius:99px;background:#111827;overflow:hidden;margin-bottom:10px;border:1px solid #1e293b;">
          <div style="height:100%;width:${playing ? pct : 0}%;background:${pct > 40 ? '#38bdf8' : pct > 20 ? '#f59e0b' : '#ef4444'};transition:width .1s linear;"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button @click=${() => this._decide(true)} ?disabled=${!playing} style="padding:10px;border-radius:8px;border:0;background:${playing ? '#22c55e' : '#1e293b'};color:${playing ? '#052e16' : '#64748b'};font-weight:700;cursor:${playing ? 'pointer' : 'default'};">✓ APPROVE [A]</button>
          <button @click=${() => this._decide(false)} ?disabled=${!playing} style="padding:10px;border-radius:8px;border:0;background:${playing ? '#ef4444' : '#1e293b'};color:${playing ? '#fff' : '#64748b'};font-weight:700;cursor:${playing ? 'pointer' : 'default'};">✕ BLOCK [B]</button>
        </div>
        <div style="font-size:12px;color:${playing ? '#94a3b8' : this._status === 'won' ? '#86efac' : '#fca5a5'};margin-top:8px;min-height:30px;">${this._feedback}</div>
        ${!playing ? html`
          <button @click=${() => this._startShift()} style="margin-top:4px;width:100%;padding:9px;border-radius:8px;border:0;background:#38bdf8;color:#050816;font-weight:700;cursor:pointer;">${this._status === 'won' ? 'New Shift (Enter)' : 'Restart Shift (Enter)'}</button>
          <div style="font-size:10px;color:#64748b;margin-top:5px;text-align:center;">${this._correct}/${SHIFT_LEN} correct · best streak ${this._bestStreak}</div>
        ` : html`<div style="font-size:10px;color:#64748b;margin-top:5px;">Approve only clean guardrails — block any PII leak, ACL fail, or unsafe action.</div>`}
        <aiux-credit author="Diego Beltrame" url="https://www.linkedin.com/posts/diegobeltrame_lux-servicenow-aiux-ugcPost-7525928095627821056-oayE/"></aiux-credit>
      </div>
    `;
  }
}
