import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const STAGES = [
  { name: '1. Scope', q: 'Best first step for an Agentic Blueprint?', opts: ['Define bounded outcomes', 'Give admin to all'], ans: 0 },
  { name: '2. Grounding', q: 'How to prevent hallucinated KB answers?', opts: ['RAG over vetted KB', 'Higher temperature'], ans: 0 },
  { name: '3. Tools', q: 'How should agent tools be scoped?', opts: ['Least-privilege ACLs', 'Unrestricted shell'], ans: 0 },
  { name: '4. Guardrails', q: 'Before a destructive write, the agent should:', opts: ['Require human approval', 'Execute silently'], ans: 0 },
  { name: '5. Memory', q: 'Where should durable case state live?', opts: ['ServiceNow records', 'Ephemeral prompt only'], ans: 0 },
  { name: '6. Handoff', q: 'When confidence is low, what happens?', opts: ['Escalate to live agent', 'Loop infinitely'], ans: 0 },
  { name: '7. Evals', q: 'How do you validate skill quality?', opts: ['Golden test datasets', 'Ship & pray'], ans: 0 },
  { name: '8. Telemetry', q: 'What must be logged per run?', opts: ['Tool calls & latency', 'Nothing'], ans: 0 },
  { name: '9. Launch', q: 'Safest production rollout pattern?', opts: ['Shadow mode -> canary', '100% big bang'], ans: 0 },
];

@customElement('aiux-now-expedition')
@name('Now Expedition')
@description('9-stage gamified Agentic Blueprint Clinic with dark-navy/cyan futuristic UI and glowing stage trail.')
export default class NowExpeditionWidget extends AIUXWidgetElement {
  static properties = {
    _stage: { type: Number, state: true },
    _xp: { type: Number, state: true },
    _feedback: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._reset();
  }

  _reset() {
    this._stage = 0;
    this._xp = 0;
    this._feedback = 'Guide the Explorer across all 9 Agentic Blueprint stages!';
  }

  _choose(idx) {
    if (this._stage >= STAGES.length) return;
    if (idx === STAGES[this._stage].ans) {
      this._xp += 100;
      this._stage += 1;
      this._feedback = this._stage >= STAGES.length ? '🏆 Expedition Complete! Agentic Blueprint Certified!' : '✅ Stage cleared! Trail illuminated.';
    } else {
      this._xp = Math.max(0, this._xp - 25);
      this._feedback = '⚠️ Guardrail warning! Try the safer blueprint option.';
    }
  }

  render() {
    const done = this._stage >= STAGES.length;
    const cur = STAGES[Math.min(this._stage, STAGES.length - 1)];
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:linear-gradient(160deg,#061326,#0b2545);color:#e0f2fe;border-radius:14px;border:1px solid #06b6d4;font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:12px;">
          <strong style="color:#22d3ee;">🧭 Now Expedition</strong>
          <span>Stage ${Math.min(this._stage + 1, 9)}/9 • ${this._xp} XP</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(9,1fr);gap:4px;margin-bottom:12px;">
          ${STAGES.map((s, i) => html`
            <div title=${s.name} style="height:26px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;background:${i < this._stage ? '#06b6d4' : i === this._stage ? '#0ea5e9' : '#0f172a'};color:${i <= this._stage ? '#04121f' : '#64748b'};box-shadow:${i === this._stage ? '0 0 10px #22d3ee' : 'none'};">
              ${i === this._stage ? '🧭' : i + 1}
            </div>
          `)}
        </div>
        ${done ? html`
          <div style="padding:14px;background:rgba(6,182,212,0.15);border:1px solid #22d3ee;border-radius:10px;text-align:center;">
            <div style="font-size:20px;margin-bottom:6px;">🏆 Blueprint Certified</div>
            <div style="font-size:12px;margin-bottom:10px;">All 9 Agentic AI stages completed with ${this._xp} XP.</div>
            <button @click=${() => this._reset()} style="padding:7px 14px;border:0;border-radius:8px;background:#22d3ee;color:#04121f;font-weight:700;cursor:pointer;">Play Again</button>
          </div>
        ` : html`
          <div style="padding:12px;background:rgba(15,23,42,0.8);border:1px solid #164e63;border-radius:10px;">
            <div style="font-size:11px;color:#38bdf8;margin-bottom:4px;">${cur.name}</div>
            <div style="font-size:14px;font-weight:600;margin-bottom:10px;">${cur.q}</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${cur.opts.map((opt, idx) => html`
                <button @click=${() => this._choose(idx)} style="padding:9px 12px;border-radius:8px;border:1px solid #0891b2;background:#0c2d48;color:#e0f2fe;text-align:left;cursor:pointer;font-size:13px;">${opt}</button>
              `)}
            </div>
          </div>
        `}
        <div style="margin-top:8px;font-size:11px;color:#67e8f9;">${this._feedback}</div>
        <aiux-credit author="Mukul Garg" url="https://www.linkedin.com/posts/mukulgarg27_servicenow-agenticai-ai-ugcPost-7516721544430219264-RGtF/"></aiux-credit>
      </div>
    `;
  }
}
