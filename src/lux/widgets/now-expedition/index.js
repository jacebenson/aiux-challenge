import '../../components/credit-footer.js';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const STYLE = `
aiux-now-expedition { display: block; }
aiux-now-expedition .wrap { max-width: 480px; margin: 0 auto; padding: 16px; background: linear-gradient(160deg, #061326, #0b2545 65%, #082f49); color: #e0f2fe; border-radius: 16px; border: 1px solid #06b6d4; font-family: system-ui, sans-serif; box-shadow: 0 0 30px rgba(6, 182, 212, 0.16); box-sizing: border-box; }
aiux-now-expedition .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 12px; }
aiux-now-expedition .top strong { color: #22d3ee; font-size: 14px; letter-spacing: 0.3px; }
aiux-now-expedition .hud { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
aiux-now-expedition .pill { background: rgba(15, 23, 42, 0.8); border: 1px solid #155e75; border-radius: 999px; padding: 2px 8px; white-space: nowrap; }
aiux-now-expedition .mute { border: 1px solid #155e75; background: rgba(15, 23, 42, 0.8); color: #e0f2fe; border-radius: 6px; padding: 2px 7px; cursor: pointer; }
aiux-now-expedition .trail { display: grid; grid-template-columns: repeat(9, 1fr); gap: 4px; margin-bottom: 12px; }
aiux-now-expedition .node { position: relative; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; background: #0f172a; color: #64748b; border: 1px solid #164e63; transition: all 0.25s ease; }
aiux-now-expedition .node.done { background: linear-gradient(180deg, #22d3ee, #0891b2); color: #04121f; border-color: #67e8f9; box-shadow: 0 0 8px rgba(34, 211, 238, 0.35); }
aiux-now-expedition .node.cur { background: #0ea5e9; color: #04121f; border-color: #a5f3fc; animation: aiux-exp-pulse 1.4s ease-in-out infinite; }
    @keyframes aiux-exp-pulse { 0%, 100% { box-shadow: 0 0 6px rgba(34, 211, 238, 0.5); transform: translateY(0); } 50% { box-shadow: 0 0 16px rgba(34, 211, 238, 0.95); transform: translateY(-2px); } }
aiux-now-expedition .bar { height: 6px; background: #0f172a; border-radius: 999px; overflow: hidden; margin-bottom: 12px; border: 1px solid #164e63; }
aiux-now-expedition .bar > div { height: 100%; background: linear-gradient(90deg, #06b6d4, #67e8f9); transition: width 0.3s ease; }
aiux-now-expedition .card { padding: 14px; background: rgba(15, 23, 42, 0.82); border: 1px solid #164e63; border-radius: 12px; animation: aiux-exp-fade 0.25s ease; }
    @keyframes aiux-exp-fade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
aiux-now-expedition .stage-name { font-size: 11px; color: #38bdf8; letter-spacing: 0.6px; text-transform: uppercase; margin-bottom: 4px; }
aiux-now-expedition .q { font-size: 15px; font-weight: 650; margin-bottom: 12px; line-height: 1.35; }
aiux-now-expedition .opts { display: flex; flex-direction: column; gap: 8px; }
aiux-now-expedition .opt { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 9px; border: 1px solid #0891b2; background: #0c2d48; color: #e0f2fe; text-align: left; cursor: pointer; font-size: 13px; transition: transform 0.12s ease, background 0.12s ease; }
aiux-now-expedition .opt:hover { background: #114b6b; transform: translateX(2px); }
aiux-now-expedition .key { display: inline-flex; width: 20px; height: 20px; align-items: center; justify-content: center; border-radius: 5px; background: #164e63; color: #a5f3fc; font-size: 11px; font-weight: 800; flex: 0 0 auto; }
aiux-now-expedition .feedback { margin-top: 10px; font-size: 12px; line-height: 1.45; padding: 8px 10px; border-radius: 8px; background: rgba(8, 47, 73, 0.7); border: 1px solid #155e75; color: #67e8f9; }
aiux-now-expedition .feedback.ok { color: #86efac; border-color: #166534; background: rgba(20, 83, 45, 0.35); }
aiux-now-expedition .feedback.warn { color: #fde68a; border-color: #92400e; background: rgba(120, 53, 15, 0.35); }
aiux-now-expedition .end { padding: 18px 14px; background: rgba(6, 182, 212, 0.12); border: 1px solid #22d3ee; border-radius: 12px; text-align: center; animation: aiux-exp-fade 0.3s ease; }
aiux-now-expedition .end .trophy { font-size: 36px; margin-bottom: 4px; }
aiux-now-expedition .end h3 { margin: 0 0 4px; font-size: 20px; color: #a5f3fc; }
aiux-now-expedition .end .sub { font-size: 12px; color: #bae6fd; margin-bottom: 12px; }
aiux-now-expedition .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
aiux-now-expedition .stat { background: rgba(15, 23, 42, 0.75); border: 1px solid #155e75; border-radius: 8px; padding: 8px 4px; font-size: 11px; color: #7dd3fc; }
aiux-now-expedition .stat b { display: block; font-size: 17px; color: #f0f9ff; }
aiux-now-expedition .btn { padding: 8px 16px; border: 0; border-radius: 8px; background: #22d3ee; color: #04121f; font-weight: 800; cursor: pointer; font-size: 13px; }
aiux-now-expedition .hint { margin-top: 8px; font-size: 11px; color: #7dd3fc; opacity: 0.85; }
  `;

const STAGES = [
  { name: '1. Scope', q: 'Best first step for an Agentic Blueprint?', opts: ['Define bounded outcomes', 'Give admin to all'], ans: 0, why: 'Bounded outcomes keep the agent focused and testable.' },
  { name: '2. Grounding', q: 'How to prevent hallucinated KB answers?', opts: ['Increase model temperature', 'Ground answers in vetted KB via RAG'], ans: 1, why: 'RAG over vetted knowledge keeps answers tied to approved sources.' },
  { name: '3. Tools', q: 'How should agent tools be scoped?', opts: ['Least-privilege ACLs for each tool', 'Unrestricted shell access'], ans: 0, why: 'Least privilege limits the blast radius of any tool call.' },
  { name: '4. Guardrails', q: 'Before a destructive write, the agent should:', opts: ['Execute silently to save time', 'Require human approval before destructive writes'], ans: 1, why: 'High-impact writes need a human checkpoint.' },
  { name: '5. Memory', q: 'Where should durable case state live?', opts: ['Ephemeral prompt context only', 'Durable case state in ServiceNow records'], ans: 1, why: 'ServiceNow records survive sessions and stay auditable.' },
  { name: '6. Handoff', q: 'When confidence is low, what happens?', opts: ['Loop until it guesses correctly', 'Escalate to a live agent with context'], ans: 1, why: 'Escalation with context protects the experience and the agent.' },
  { name: '7. Evals', q: 'How do you validate skill quality?', opts: ['Golden test datasets with regression checks', 'Ship and hope for the best'], ans: 0, why: 'Golden datasets catch regressions before users do.' },
  { name: '8. Telemetry', q: 'What must be logged per run?', opts: ['Nothing; telemetry is optional', 'Tool calls, outcomes, and latency per run'], ans: 1, why: 'Per-run traces make quality and cost observable.' },
  { name: '9. Launch', q: 'Safest production rollout pattern?', opts: ['100% big-bang launch', 'Shadow mode, then canary rollout'], ans: 1, why: 'Shadow mode proves behavior before a gradual canary rollout.' },
];

@customElement('aiux-now-expedition')
@name('Now Expedition')
@description('9-stage gamified Agentic Blueprint Clinic with dark-navy/cyan futuristic UI and glowing stage trail.')
export default class NowExpeditionWidget extends AIUXWidgetElement {
  static properties = {
    _stage: { type: Number, state: true },
    _xp: { type: Number, state: true },
    _feedback: { type: String, state: true },
    _feedbackKind: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _streak: { type: Number, state: true },
    _bestStreak: { type: Number, state: true },
    _wrong: { type: Number, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._muted = isMuted();
    this._reset();
  }

  _reset(play = false) {
    this._stage = 0;
    this._xp = 0;
    this._streak = 0;
    this._bestStreak = 0;
    this._wrong = 0;
    this._feedbackKind = 'info';
    this._feedback = 'Guide the Explorer across all 9 Agentic Blueprint stages!';
    if (play) playSfx('blip');
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof document !== 'undefined') {
      this._styleEl = document.createElement('style');
      this._styleEl.textContent = STYLE;
      document.head.appendChild(this._styleEl);
    }
    this._kd = (e) => {
      if (e.key !== '1' && e.key !== '2') return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (this._stage >= STAGES.length) {
        if (e.key === '1') this._reset(true);
        return;
      }
      this._choose(e.key === '1' ? 0 : 1);
    };
    window.addEventListener('keydown', this._kd);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._styleEl?.remove();
    window.removeEventListener('keydown', this._kd);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _choose(idx) {
    if (this._stage >= STAGES.length) return;
    const cur = STAGES[this._stage];
    if (idx === cur.ans) {
      this._xp += 100;
      this._streak += 1;
      this._bestStreak = Math.max(this._bestStreak, this._streak);
      this._stage += 1;
      this._feedbackKind = 'ok';
      if (this._stage >= STAGES.length) {
        this._feedback = '🏆 Expedition Complete! Agentic Blueprint Certified!';
        playSfx('win');
      } else {
        this._feedback = `✅ Stage cleared! ${cur.why}`;
        playSfx('score');
      }
    } else {
      this._xp = Math.max(0, this._xp - 25);
      this._wrong += 1;
      this._streak = 0;
      this._feedbackKind = 'warn';
      this._feedback = `⚠️ Guardrail warning! ${cur.why}`;
      playSfx('hit');
    }
  }

  render() {
    const done = this._stage >= STAGES.length;
    const cur = STAGES[Math.min(this._stage, STAGES.length - 1)];
    const acc = done ? Math.round(((STAGES.length) / (STAGES.length + this._wrong)) * 100) : 0;
    return html`
      <div class="wrap">
        <div class="top">
          <strong>🧭 Now Expedition</strong>
          <div class="hud">
            <span class="pill">Stage ${Math.min(this._stage + 1, 9)}/9</span>
            <span class="pill">${this._xp} XP</span>
            <span class="pill">🔥 ${this._streak}</span>
            <button class="mute" title="Mute sound" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
          </div>
        </div>
        <div class="trail">
          ${STAGES.map((s, i) => html`
            <div class="node ${i < this._stage ? 'done' : i === this._stage && !done ? 'cur' : ''}" title=${s.name}>
              ${i < this._stage ? '✓' : i === this._stage && !done ? '🧭' : i + 1}
            </div>
          `)}
        </div>
        <div class="bar"><div style="width:${(this._stage / STAGES.length) * 100}%"></div></div>
        ${done ? html`
          <div class="end">
            <div class="trophy">🏆</div>
            <h3>Blueprint Certified</h3>
            <div class="sub">All 9 Agentic AI stages completed with ${this._xp} XP.</div>
            <div class="stats">
              <div class="stat"><b>${this._xp}</b>XP</div>
              <div class="stat"><b>${this._bestStreak}</b>Best streak</div>
              <div class="stat"><b>${acc}%</b>Accuracy</div>
            </div>
            <button class="btn" @click=${() => this._reset(true)}>Play Again</button>
          </div>
        ` : html`
          <div class="card">
            <div class="stage-name">${cur.name}</div>
            <div class="q">${cur.q}</div>
            <div class="opts">
              ${cur.opts.map((opt, idx) => html`
                <button class="opt" @click=${() => this._choose(idx)}>
                  <span class="key">${idx + 1}</span><span>${opt}</span>
                </button>
              `)}
            </div>
          </div>
        `}
        <div class="feedback ${this._feedbackKind}">${this._feedback}</div>
        <div class="hint">How to play: pick the safest Agentic Blueprint option — click an answer or press 1 / 2. Correct stages light the trail (+100 XP); unsafe answers cost 25 XP.</div>
        <aiux-credit author="Mukul Garg" url="https://www.linkedin.com/posts/mukulgarg27_servicenow-agenticai-ai-ugcPost-7516721544430219264-RGtF/"></aiux-credit>
      </div>
    `;
  }
}
