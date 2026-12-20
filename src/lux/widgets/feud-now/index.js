import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

const ROUNDS = [
  {
    prompt: 'Name a ServiceNow table every admin queries daily',
    answers: [
      { text: 'incident', pts: 38 },
      { text: 'sys_user', pts: 24 },
      { text: 'cmdb_ci', pts: 16 },
      { text: 'sc_req_item', pts: 12 },
      { text: 'sys_update_xml', pts: 10 },
    ],
  },
  {
    prompt: 'Name something that breaks right before a production go-live',
    answers: [
      { text: 'ACL / Permissions', pts: 35 },
      { text: 'Update Set Conflict', pts: 28 },
      { text: 'MID Server Down', pts: 19 },
      { text: 'Flow Designer Trigger', pts: 11 },
      { text: 'Email Notification', pts: 7 },
    ],
  },
];

const TEAM_ONE = [
  { name: 'Ada', tier: 'EXPERT' }, { name: 'Ben', tier: 'AVERAGE' },
  { name: 'Cleo', tier: 'EXPERT' }, { name: 'Dan', tier: 'POOR' }, { name: 'Eva', tier: 'AVERAGE' },
];
const TEAM_TWO = [
  { name: 'Finn', tier: 'AVERAGE' }, { name: 'Gia', tier: 'EXPERT' },
  { name: 'Hal', tier: 'POOR' }, { name: 'Ivy', tier: 'EXPERT' }, { name: 'Jay', tier: 'AVERAGE' },
];

@customElement('aiux-feud-now')
@name('FeudNow')
@description('Family Feud–style ServiceNow trivia board with AI bot teams and theme toggle.')
export default class FeudNowWidget extends AIUXWidgetElement {
  static properties = {
    _roundIdx: { type: Number, state: true },
    _revealed: { type: Array, state: true },
    _team1: { type: Number, state: true },
    _team2: { type: Number, state: true },
    _boardPts: { type: Number, state: true },
    _status: { type: String, state: true },
    _dark: { type: Boolean, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._roundIdx = 0;
    this._revealed = [];
    this._team1 = 0;
    this._team2 = 0;
    this._boardPts = 0;
    this._status = 'Round 1 ready — click an answer or New Round';
    this._dark = true;
  }

  _reveal(idx) {
    if (this._revealed.includes(idx)) return;
    const ans = ROUNDS[this._roundIdx].answers[idx];
    this._revealed = [...this._revealed, idx];
    this._boardPts += ans.pts;
    this._status = `Revealed "${ans.text}" (+${ans.pts} pts on the board)`;
  }

  _award(team) {
    if (team === 1) this._team1 += this._boardPts;
    else this._team2 += this._boardPts;
    this._status = `Team ${team === 1 ? 'One' : 'Two'} wins ${this._boardPts} pts!`;
    this._boardPts = 0;
  }

  _newRound() {
    this._roundIdx = (this._roundIdx + 1) % ROUNDS.length;
    this._revealed = [];
    this._boardPts = 0;
    this._status = `Round ${this._roundIdx + 1} ready`;
  }

  _badge(tier) {
    if (tier === 'EXPERT') return 'background:#14532d;color:#86efac;';
    if (tier === 'AVERAGE') return 'background:#713f12;color:#fde047;';
    return 'background:#7f1d1d;color:#fca5a5;';
  }

  render() {
    const round = ROUNDS[this._roundIdx];
    const bg = this._dark ? '#0f1024' : '#f8fafc';
    const fg = this._dark ? '#f8fafc' : '#0f172a';
    const card = this._dark ? '#1b1d3a' : '#ffffff';
    const border = this._dark ? '#313566' : '#cbd5e1';

    return html`
      <div style="background:${bg};color:${fg};padding:20px;border-radius:16px;border:1px solid ${border};font-family:system-ui,sans-serif;max-width:960px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <div style="width:110px;"></div>
          <h2 style="margin:0;font-size:28px;color:#a855f7;letter-spacing:.04em;">FeudNow</h2>
          <button @click=${() => { this._dark = !this._dark; }} style="padding:6px 12px;border-radius:8px;border:1px solid ${border};background:${card};color:${fg};cursor:pointer;font-size:12px;">Toggle Theme</button>
        </div>

        <div style="display:grid;grid-template-columns:180px 1fr 180px;gap:14px;align-items:start;">
          <div style="background:${card};border:1px solid ${border};border-radius:12px;padding:12px;">
            <div style="font-weight:700;margin-bottom:8px;color:#38bdf8;">Team One</div>
            ${TEAM_ONE.map((p) => html`
              <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;font-size:12px;border-bottom:1px solid ${border};">
                <span>${p.name}</span>
                <span style="font-size:10px;padding:2px 6px;border-radius:999px;font-weight:700;${this._badge(p.tier)}">${p.tier}</span>
              </div>
            `)}
          </div>

          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;">
              <div style="background:${card};border:1px solid ${border};border-radius:10px;padding:10px;">
                <div style="font-size:11px;opacity:.7;">TEAM ONE</div>
                <div style="font-size:22px;font-weight:700;color:#38bdf8;">${this._team1}</div>
              </div>
              <div style="background:${card};border:1px solid #a855f7;border-radius:10px;padding:10px;">
                <div style="font-size:11px;opacity:.7;">ON THE BOARD</div>
                <div style="font-size:22px;font-weight:700;color:#a855f7;">${this._boardPts}</div>
              </div>
              <div style="background:${card};border:1px solid ${border};border-radius:10px;padding:10px;">
                <div style="font-size:11px;opacity:.7;">TEAM TWO</div>
                <div style="font-size:22px;font-weight:700;color:#f472b6;">${this._team2}</div>
              </div>
            </div>

            <div style="background:${card};border:1px solid ${border};border-radius:12px;padding:14px;">
              <div style="font-weight:600;margin-bottom:10px;text-align:center;">${round.prompt}</div>
              <div style="display:flex;flex-direction:column;gap:6px;">
                ${round.answers.map((a, i) => {
                  const open = this._revealed.includes(i);
                  return html`
                    <button @click=${() => this._reveal(i)} style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:8px;border:1px solid ${border};background:${open ? '#4c1d95' : bg};color:${open ? '#fff' : fg};cursor:pointer;font-size:14px;font-weight:600;">
                      <span>${open ? a.text : `#${i + 1} — Click to Reveal`}</span>
                      <span>${open ? a.pts : '??'}</span>
                    </button>
                  `;
                })}
              </div>
            </div>

            <div style="text-align:center;font-size:12px;opacity:.8;">STATUS: ${this._status}</div>

            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
              <button @click=${() => this._award(1)} style="padding:7px 12px;border-radius:8px;border:0;background:#38bdf8;color:#0f172a;font-weight:700;cursor:pointer;">Award Team 1</button>
              <button @click=${() => this._award(2)} style="padding:7px 12px;border-radius:8px;border:0;background:#f472b6;color:#0f172a;font-weight:700;cursor:pointer;">Award Team 2</button>
              <button @click=${() => this._newRound()} style="padding:7px 14px;border-radius:8px;border:0;background:#9333ea;color:#fff;font-weight:700;cursor:pointer;">NEW ROUND</button>
            </div>
          </div>

          <div style="background:${card};border:1px solid ${border};border-radius:12px;padding:12px;">
            <div style="font-weight:700;margin-bottom:8px;color:#f472b6;">Team Two</div>
            ${TEAM_TWO.map((p) => html`
              <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;font-size:12px;border-bottom:1px solid ${border};">
                <span>${p.name}</span>
                <span style="font-size:10px;padding:2px 6px;border-radius:999px;font-weight:700;${this._badge(p.tier)}">${p.tier}</span>
              </div>
            `)}
          </div>
        </div>
      
        <aiux-credit author="Roger Poore" url="https://www.linkedin.com/posts/roger-poore-1867374_servicenow-servicenowgamification-rogerwillcodeforfood-ugcPost-7501795880757391360-5dN1/"></aiux-credit>
      </div>
    `;
  }
}
