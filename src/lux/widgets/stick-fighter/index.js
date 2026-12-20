import "../../components/credit-footer.js";
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

function scopeCss(text, prefix) {
  let out = '';
  let i = 0;
  while (i < text.length) {
    let j = i;
    while (j < text.length && text[j] !== '{' && text[j] !== '}') j++;
    if (j >= text.length) { out += text.slice(i); break; }
    if (text[j] === '}') { out += text.slice(i, j + 1); i = j + 1; continue; }
    const prelude = text.slice(i, j).trim();
    if (prelude.startsWith('@keyframes')) {
      let depth = 0, k = j;
      for (; k < text.length; k++) {
        if (text[k] === '{') depth++;
        else if (text[k] === '}') { depth--; if (depth === 0) break; }
      }
      out += text.slice(i, k + 1);
      i = k + 1;
      continue;
    }
    if (prelude.startsWith('@')) { out += `${prelude} {`; i = j + 1; continue; }
    if (!prelude) { out += '{'; i = j + 1; continue; }
    const sels = prelude.split(',').map((s) => {
      s = s.trim();
      return s === ':host' ? `.${prefix}` : `.${prefix} ${s}`;
    }).join(', ');
    out += `${sels} {`;
    i = j + 1;
    const k = text.indexOf('}', i);
    if (k === -1) { out += text.slice(i); break; }
    out += text.slice(i, k + 1);
    i = k + 1;
  }
  return out;
}

const CLASSES = [
  { name: 'Brawler', atk: 12, sp: 24, icon: '🥊' },
  { name: 'Swordsman', atk: 14, sp: 28, icon: '⚔️' },
  { name: 'Spearman', atk: 11, sp: 26, icon: '🔱' },
];
const LABELS = { strike: 'Strike', block: 'Block', special: 'Special' };

@customElement('aiux-stick-fighter')
@name('Stick Fighter')
@description('2D night-mountain arena fighter with 1P vs CPU and 2P hot-seat modes, Brawler/Swordsman/Spearman classes, charged specials, Web Audio SFX, and Best-of-3 rounds.')
export default class StickFighterWidget extends AIUXWidgetElement {
  static properties = {
    _mode: { type: String, state: true },
    _cls: { type: Number, state: true },
    _eCls: { type: Number, state: true },
    _pHp: { type: Number, state: true },
    _eHp: { type: Number, state: true },
    _charge: { type: Number, state: true },
    _eCharge: { type: Number, state: true },
    _pWins: { type: Number, state: true },
    _eWins: { type: Number, state: true },
    _round: { type: Number, state: true },
    _phase: { type: String, state: true },
    _pAction: { type: Object, state: true },
    _pAnim: { type: Object, state: true },
    _eAnim: { type: Object, state: true },
    _pFloat: { type: Object, state: true },
    _eFloat: { type: Object, state: true },
    _log: { type: String, state: true },
    _over: { type: Object, state: true },
    _muted: { type: Boolean, state: true },
  };
  static _css = `
    :host { display: block; }
    .wrap {
      max-width: 470px; margin: 0 auto; padding: 14px; border-radius: 16px;
      background: linear-gradient(180deg, #0f172a 0%, #1e1b4b 58%, #0b1120 100%);
      border: 1px solid #4338ca; color: #e2e8f0; font-family: system-ui, sans-serif;
      box-shadow: 0 12px 34px rgba(30,27,75,.55);
    }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
    .title { font-size: 14px; font-weight: 800; }
    .icon-btn { border: 1px solid #4338ca; background: #1e1b4b; color: #e2e8f0; border-radius: 7px; padding: 3px 8px; cursor: pointer; font-size: 12px; }
    .mode-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
    .seg { display: inline-flex; background: #0b1120; border: 1px solid #312e81; border-radius: 8px; padding: 2px; }
    .seg button { border: 0; background: transparent; color: #94a3b8; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; cursor: pointer; font-family: inherit; }
    .seg button.on { background: #4338ca; color: #fff; }
    .picks { display: flex; flex-direction: column; gap: 5px; margin-bottom: 8px; }
    .pick-row { display: flex; align-items: center; gap: 5px; font-size: 10px; color: #94a3b8; }
    .pick-row b { width: 28px; flex: 0 0 28px; }
    .pick { flex: 1; padding: 4px 6px; border-radius: 6px; border: 1px solid #312e81; background: #111827; color: #cbd5e1; font-size: 10px; cursor: pointer; font-family: inherit; white-space: nowrap; }
    .pick.on.p1 { background: #0e7490; border-color: #22d3ee; color: #fff; }
    .pick.on.p2 { background: #991b1b; border-color: #f87171; color: #fff; }
    .health-row { display: flex; gap: 10px; margin-bottom: 8px; font-size: 10px; }
    .side { flex: 1; min-width: 0; }
    .side .name { display: flex; justify-content: space-between; margin-bottom: 3px; }
    .bar { height: 9px; background: #1e293b; border-radius: 99px; overflow: hidden; border: 1px solid #334155; }
    .bar > div { height: 100%; transition: width .18s ease-out; border-radius: 99px; }
    .hp-p1 { background: linear-gradient(90deg, #22c55e, #86efac); }
    .hp-p2 { background: linear-gradient(90deg, #ef4444, #fca5a5); }
    .charge { height: 5px; margin-top: 3px; background: #111827; border-radius: 99px; overflow: hidden; }
    .charge > div { height: 100%; background: linear-gradient(90deg, #f59e0b, #fde047); transition: width .18s; }
    .arena {
      position: relative; height: 168px; border-radius: 10px; overflow: hidden;
      border: 1px solid #312e81; background: linear-gradient(180deg, #020617 0%, #0b1235 42%, #1e1b4b 66%, #0f172a 66%, #050814 100%);
    }
    .stars {
      position: absolute; inset: 0 0 40% 0; opacity: .8;
      background-image:
        radial-gradient(1.2px 1.2px at 24px 18px, #fef9c3, transparent),
        radial-gradient(1px 1px at 78px 40px, #e0f2fe, transparent),
        radial-gradient(1.4px 1.4px at 130px 14px, #fef9c3, transparent),
        radial-gradient(1px 1px at 190px 34px, #fff, transparent),
        radial-gradient(1.2px 1.2px at 250px 12px, #fde68a, transparent),
        radial-gradient(1px 1px at 310px 42px, #e0f2fe, transparent),
        radial-gradient(1.4px 1.4px at 360px 20px, #fff, transparent),
        radial-gradient(1px 1px at 406px 46px, #fef9c3, transparent);
      background-repeat: no-repeat;
    }
    .moon {
      position: absolute; right: 30px; top: 16px; width: 32px; height: 32px; border-radius: 50%;
      background: radial-gradient(circle at 35% 32%, #fefce8, #facc15 58%, #a16207);
      box-shadow: 0 0 24px rgba(250,204,21,.55);
    }
    .mtn { position: absolute; bottom: 34%; left: 0; right: 0; height: 62%; }
    .mtn.far {
      background: #1e1b4b; clip-path: polygon(0 100%, 0 68%, 10% 44%, 20% 66%, 31% 30%, 44% 64%, 55% 46%, 66% 72%, 78% 38%, 90% 62%, 100% 48%, 100% 100%);
    }
    .mtn.near {
      background: #312e81; height: 44%; clip-path: polygon(0 100%, 0 76%, 14% 48%, 28% 78%, 42% 52%, 58% 80%, 72% 50%, 86% 76%, 100% 56%, 100% 100%);
      opacity: .85;
    }
    .ground {
      position: absolute; left: 0; right: 0; bottom: 0; height: 34%;
      background: linear-gradient(180deg, #1e1b4b 0%, #0b1120 70%, #020617 100%);
      border-top: 1px solid #6366f1;
    }
    .fighter { position: absolute; bottom: 24px; width: 84px; height: 92px; transition: transform .1s; }
    .fighter.p1 { left: 40px; color: #38bdf8; }
    .fighter.p2 { right: 40px; color: #f87171; }
    .fighter .sprite { width: 100%; height: 100%; }
    .fighter.p2 .sprite { transform: scaleX(-1); }
    .fighter.atk.p1 { animation: lungeR .24s ease-out; }
    .fighter.atk.p2 { animation: lungeL .24s ease-out; }
    .fighter.blocking { filter: drop-shadow(0 0 9px #60a5fa); }
    .fighter.hurt { animation: hurtShake .28s; }
    .arena.shake { animation: arenaShake .22s; }
    .float {
      position: absolute; bottom: 118px; font-weight: 900; font-size: 15px; pointer-events: none;
      text-shadow: 0 2px 0 #000, 0 0 10px currentColor; animation: floatUp .5s ease-out;
    }
    .float.p1 { left: 58px; color: #7dd3fc; }
    .float.p2 { right: 58px; color: #fca5a5; }
    .round-tag { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); font-size: 9px; letter-spacing: 1px; color: #c7d2fe; background: rgba(2,6,23,.65); padding: 2px 8px; border-radius: 99px; border: 1px solid #312e81; }
    .overlay {
      position: absolute; inset: 0; background: rgba(2,6,23,.86); display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 7px; text-align: center; padding: 12px; z-index: 2;
    }
    .overlay h3 { margin: 0; font-size: 20px; letter-spacing: 1.5px; }
    .overlay p { margin: 0; font-size: 12px; color: #cbd5e1; }
    .log { text-align: center; font-size: 11px; color: #7dd3fc; margin: 8px 0; min-height: 28px; display: flex; align-items: center; justify-content: center; line-height: 1.3; }
    .turn { text-align: center; font-size: 10px; letter-spacing: .8px; color: #fde047; min-height: 14px; margin-bottom: 4px; }
    .controls { display: flex; flex-direction: column; gap: 6px; }
    .ctrl-row { display: flex; gap: 6px; align-items: center; }
    .ctrl-row .who { width: 28px; font-size: 10px; font-weight: 800; color: #94a3b8; flex: 0 0 28px; }
    .ctrl {
      flex: 1; padding: 8px 4px; border-radius: 8px; border: 0; font-family: inherit; font-weight: 800;
      font-size: 11px; cursor: pointer; color: #fff; transition: transform .07s, opacity .12s;
    }
    .ctrl:active:not(:disabled) { transform: scale(.96); }
    .ctrl:disabled { opacity: .35; cursor: not-allowed; }
    .ctrl.strike { background: linear-gradient(180deg, #ef4444, #b91c1c); }
    .ctrl.block { background: linear-gradient(180deg, #3b82f6, #1d4ed8); }
    .ctrl.special { background: linear-gradient(180deg, #facc15, #ca8a04); color: #1c1917; }
    .btn { border: 0; border-radius: 8px; padding: 8px 14px; font-family: inherit; font-weight: 800; font-size: 12px; cursor: pointer; }
    .btn-cyan { background: #38bdf8; color: #082f49; }
    .btn-ghost { background: #1e293b; color: #e2e8f0; border: 1px solid #475569; }
    .keys { text-align: center; font-size: 9px; color: #64748b; margin-top: 8px; line-height: 1.5; }
    @keyframes lungeR { 50% { transform: translateX(26px) rotate(-4deg); } }
    @keyframes lungeL { 50% { transform: translateX(-26px) rotate(4deg); } }
    @keyframes hurtShake { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
    @keyframes arenaShake { 20% { transform: translateX(-2px); } 60% { transform: translateX(2px); } 100% { transform: translateX(0); } }
    @keyframes floatUp { from { opacity: 1; transform: translateY(4px); } to { opacity: .85; transform: translateY(-10px); } }
  `;

  constructor() {
    super();
    this._mode = '1p';
    this._cls = 0;
    this._eCls = 2;
    this._muted = isMuted();
    this._timers = [];
    this._onKey = (e) => this._handleKey(e);
    this._resetMatch('Choose a fighter, then Strike! Best of 3 rounds.');
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') window.addEventListener('keydown', this._onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this._onKey);
    this._clearTimers();
  }

  _play(type) {
    if (this._muted) return;
    playSfx(type);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _clearTimers() {
    for (const id of this._timers) clearTimeout(id);
    this._timers = [];
  }

  _later(ms, fn) {
    const id = setTimeout(() => {
      this._timers = this._timers.filter((t) => t !== id);
      fn();
    }, ms);
    this._timers.push(id);
  }

  _oppName() {
    return this._mode === '2p' ? 'P2' : 'CPU';
  }

  _handleKey(e) {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (k === 'r') { e.preventDefault(); if (!e.repeat) this._resetMatch(); return; }
    if (!['a', 's', 'd', 'j', 'k', 'l'].includes(k)) return;
    if (!e.repeat) {
      const map = { a: 'strike', s: 'block', d: 'special' };
      const map2 = { j: 'strike', k: 'block', l: 'special' };
      if (map[k]) { e.preventDefault(); this._choose('p', map[k]); }
      else if (map2[k] && this._mode === '2p') { e.preventDefault(); this._choose('e', map2[k]); }
    }
  }

  _startRound(msg) {
    this._pHp = 100;
    this._eHp = 100;
    this._charge = 0;
    this._eCharge = 0;
    this._pAction = null;
    this._pAnim = null;
    this._eAnim = null;
    this._pFloat = null;
    this._eFloat = null;
    this._phase = 'p1';
    this._log = msg || `Round ${this._round} — ${this._mode === '2p' ? 'P1 chooses first.' : 'choose your action!'}`;
  }

  _resetMatch(msg) {
    this._clearTimers();
    this._pWins = 0;
    this._eWins = 0;
    this._round = 1;
    this._over = null;
    this._startRound(msg || 'New match — Best of 3 rounds!');
  }

  _setMode(mode) {
    if (this._mode === mode) return;
    this._mode = mode;
    this._resetMatch(mode === '2p' ? '2-Player mode! P1 chooses, then P2 counters.' : '1-Player mode vs CPU!');
    this._play('blip');
  }

  _setClass(side, idx) {
    if (side === 'p') this._cls = idx;
    else this._eCls = idx;
    const who = side === 'p' ? CLASSES[this._cls].name : `${this._oppName()} ${CLASSES[this._eCls].name}`;
    this._resetMatch(`${who} locked in — new Best-of-3 match!`);
    this._play('blip');
  }

  _cpuAction() {
    const r = Math.random();
    if (this._eCharge >= 100 && r < 0.5) return 'special';
    if (r < 0.72) return 'block';
    return 'strike';
  }

  _choose(side, type) {
    if (this._over || this._phase === 'pause') return;
    if (side === 'p') {
      if (this._mode === '2p' && this._phase !== 'p1') return;
      if (type === 'special' && this._charge < 100) return;
      if (this._mode === '2p') {
        this._pAction = type;
        this._phase = 'p2';
        this._log = `P2 (${CLASSES[this._eCls].name}) — choose your counter!`;
        this._play('blip');
        return;
      }
      this._resolve(type, this._cpuAction());
      return;
    }
    if (side === 'e') {
      if (this._mode !== '2p' || this._phase !== 'p2') return;
      if (type === 'special' && this._eCharge < 100) return;
      const pAction = this._pAction || 'strike';
      this._pAction = null;
      this._resolve(pAction, type);
    }
  }

  _damage(action, clsIdx) {
    const c = CLASSES[clsIdx];
    if (action === 'strike') return c.atk + Math.floor(Math.random() * 6);
    if (action === 'special') return c.sp;
    return 0;
  }

  _resolve(pAction, eAction) {
    const opp = this._oppName();
    // Update charge meters
    const nextCharge = (charge, action) => {
      if (action === 'special') return 0;
      if (action === 'strike') return Math.min(100, charge + 35);
      if (action === 'block') return Math.min(100, charge + 25);
      return charge;
    };
    this._charge = nextCharge(this._charge, pAction);
    this._eCharge = nextCharge(this._eCharge, eAction);

    let pDmg = this._damage(pAction, this._cls);
    let eDmg = this._damage(eAction, this._eCls);
    if (eAction === 'block' && pDmg > 0) pDmg = Math.max(0, Math.round(pDmg * 0.25));
    if (pAction === 'block' && eDmg > 0) eDmg = Math.max(0, Math.round(eDmg * 0.25));

    this._eHp = Math.max(0, this._eHp - pDmg);
    this._pHp = Math.max(0, this._pHp - eDmg);
    this._pAnim = pAction;
    this._eAnim = eAction;
    this._pFloat = pAction === 'block' && eDmg === 0 ? 'BLOCK' : (eDmg > 0 ? `-${eDmg}` : pAction === 'strike' && pDmg === 0 ? 'MISS' : null);
    this._eFloat = eAction === 'block' && pDmg === 0 ? 'BLOCK' : (pDmg > 0 ? `-${pDmg}` : eAction === 'strike' && eDmg === 0 ? 'MISS' : null);

    if (pAction === 'special' || eAction === 'special') this._play('shoot');
    else if (pDmg > 0 || eDmg > 0) this._play('hit');
    else this._play('blip');

    this._later(260, () => { this._pAnim = null; this._eAnim = null; });
    this._later(520, () => { this._pFloat = null; this._eFloat = null; });

    const pDead = this._pHp <= 0;
    const eDead = this._eHp <= 0;
    if (pDead || eDead) {
      this._phase = 'pause';
      if (pDead && eDead) {
        this._log = 'Double K.O.! Round replayed.';
        this._later(1150, () => this._startRound());
        return;
      }
      if (eDead) {
        this._pWins += 1;
        this._log = `K.O.! ${CLASSES[this._cls].name} takes round ${this._round}!`;
        this._play('score');
      } else {
        this._eWins += 1;
        this._log = `K.O.! ${opp} (${CLASSES[this._eCls].name}) takes round ${this._round}!`;
      }
      this._later(950, () => {
        if (this._pWins >= 2 || this._eWins >= 2) this._endMatch(this._pWins >= 2 ? 'p' : 'e');
        else {
          this._round += 1;
          this._startRound();
        }
      });
      return;
    }

    const parts = [];
    if (pDmg > 0) parts.push(`P1 ${LABELS[pAction]} → ${pDmg} dmg`);
    else if (pAction === 'block') parts.push('P1 guards');
    if (eDmg > 0) parts.push(`${opp} ${LABELS[eAction]} → ${eDmg} dmg`);
    else if (eAction === 'block') parts.push(`${opp} guards`);
    if (!parts.length) parts.push('Both fighters circle each other!');
    this._phase = 'p1';
    this._log = parts.join(' · ');
  }

  _endMatch(winner) {
    this._over = winner;
    this._phase = 'pause';
    this._log = winner === 'p'
      ? `🏆 VICTORY! P1 wins the Best-of-3 (${this._pWins}–${this._eWins})!`
      : `💀 DEFEAT! ${this._oppName()} wins the Best-of-3 (${this._eWins}–${this._pWins})!`;
    this._play(winner === 'p' ? 'win' : 'gameover');
  }

  _svg(clsIdx, side) {
    const weapon = clsIdx === 0
      ? html`
          <circle cx="72" cy="40" r="7" fill="currentColor" stroke="#0f172a" stroke-width="2"/>
          <circle cx="20" cy="46" r="7" fill="currentColor" stroke="#0f172a" stroke-width="2"/>
          <line x1="48" y1="40" x2="66" y2="40" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
          <line x1="42" y1="42" x2="26" y2="45" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
        `
      : clsIdx === 1
        ? html`
            <line x1="48" y1="40" x2="66" y2="38" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
            <line x1="64" y1="38" x2="86" y2="10" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/>
            <line x1="58" y1="36" x2="70" y2="30" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
            <line x1="42" y1="42" x2="26" y2="50" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
          `
        : html`
            <line x1="48" y1="40" x2="66" y2="38" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
            <line x1="14" y1="66" x2="82" y2="18" stroke="#d6b47a" stroke-width="4" stroke-linecap="round"/>
            <polygon points="82,18 94,10 88,22" fill="#f8fafc"/>
            <line x1="42" y1="42" x2="26" y2="50" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
          `;
    return html`
      <svg class="sprite" viewBox="0 0 96 100" aria-hidden=${side === 'p' ? 'false' : 'true'}>
        <ellipse cx="48" cy="96" rx="26" ry="4" fill="rgba(0,0,0,.45)"/>
        <circle cx="48" cy="20" r="12" fill="#0f172a" stroke="currentColor" stroke-width="5"/>
        <line x1="48" y1="32" x2="48" y2="62" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
        <line x1="48" y1="62" x2="32" y2="88" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
        <line x1="48" y1="62" x2="64" y2="88" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
        <line x1="30" y1="90" x2="36" y2="90" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
        <line x1="60" y1="90" x2="66" y2="90" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
        ${weapon}
      </svg>
    `;
  }

  render() {
    const f = CLASSES[this._cls];
    const ef = CLASSES[this._eCls];
    const opp = this._oppName();
    const p1Active = !this._over && this._phase !== 'pause' && (this._mode === '1p' || this._phase === 'p1');
    const p2Active = this._mode === '2p' && !this._over && this._phase === 'p2';
    const p1Atk = this._pAnim === 'strike' || this._pAnim === 'special';
    const p2Atk = this._eAnim === 'strike' || this._eAnim === 'special';
    const p1Block = this._pAnim === 'block';
    const p2Block = this._eAnim === 'block';
    const p1Hurt = !p1Atk && !p1Block && !!(this._pFloat && this._pFloat.startsWith('-'));
    const p2Hurt = !p2Atk && !p2Block && !!(this._eFloat && this._eFloat.startsWith('-'));
    const shake = !!(this._pFloat || this._eFloat) && ((this._pFloat && this._pFloat.startsWith('-')) || (this._eFloat && this._eFloat.startsWith('-')));
    return html`
      <div class="sf">
      <style>${STYLES}</style>
      <div class="wrap">
        <div class="head">
          <div class="title">🥋 Stick Fighter <span style="font-size:11px;color:#94a3b8;font-weight:600;">(${this._pWins}–${this._eWins})</span></div>
          <div style="display:flex;gap:5px;align-items:center;">
            <button class="icon-btn" title="Mute" aria-label="Mute" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
            <button class="icon-btn" @click=${() => this._resetMatch()}>↺ Reset</button>
          </div>
        </div>
        <div class="mode-row">
          <div class="seg">
            <button class=${this._mode === '1p' ? 'on' : ''} @click=${() => this._setMode('1p')}>1P vs CPU</button>
            <button class=${this._mode === '2p' ? 'on' : ''} @click=${() => this._setMode('2p')}>2P Hot-Seat</button>
          </div>
          <span style="font-size:10px;color:#94a3b8;">Best of 3 · Round ${this._round}</span>
        </div>
        <div class="picks">
          <div class="pick-row">
            <b style="color:#38bdf8;">P1</b>
            ${CLASSES.map((c, i) => html`
              <button class="pick p1 ${i === this._cls ? 'on' : ''}" @click=${() => this._setClass('p', i)}>${c.icon} ${c.name}</button>
            `)}
          </div>
          <div class="pick-row">
            <b style="color:#f87171;">${opp}</b>
            ${CLASSES.map((c, i) => html`
              <button class="pick p2 ${i === this._eCls ? 'on' : ''}" @click=${() => this._setClass('e', i)}>${c.icon} ${c.name}</button>
            `)}
          </div>
        </div>
        <div class="health-row">
          <div class="side">
            <div class="name"><span>P1 ${f.name} ${'●'.repeat(this._pWins)}${'○'.repeat(Math.max(0, 2 - this._pWins))}</span><span>${this._pHp}%</span></div>
            <div class="bar"><div class="hp-p1" style="width:${this._pHp}%"></div></div>
            <div class="charge"><div style="width:${this._charge}%"></div></div>
          </div>
          <div class="side">
            <div class="name"><span>${this._eWins ? '●'.repeat(this._eWins) : ''}${'○'.repeat(Math.max(0, 2 - this._eWins))} ${opp} ${ef.name}</span><span>${this._eHp}%</span></div>
            <div class="bar"><div class="hp-p2" style="width:${this._eHp}%"></div></div>
            <div class="charge"><div style="width:${this._eCharge}%"></div></div>
          </div>
        </div>
        <div class="arena ${shake ? 'shake' : ''}">
          <div class="stars"></div>
          <div class="moon"></div>
          <div class="mtn far"></div>
          <div class="mtn near"></div>
          <div class="ground"></div>
          <div class="round-tag">ROUND ${this._round} · FIRST TO 2</div>
          <div class="fighter p1 ${p1Atk ? 'atk' : ''} ${p1Block ? 'blocking' : ''} ${p1Hurt ? 'hurt' : ''}">${this._svg(this._cls, 'p')}</div>
          <div class="fighter p2 ${p2Atk ? 'atk' : ''} ${p2Block ? 'blocking' : ''} ${p2Hurt ? 'hurt' : ''}">${this._svg(this._eCls, 'e')}</div>
          ${this._pFloat ? html`<div class="float p1">${this._pFloat}</div>` : ''}
          ${this._eFloat ? html`<div class="float p2">${this._eFloat}</div>` : ''}
          ${this._over ? html`
            <div class="overlay">
              <h3 style="color:${this._over === 'p' ? '#4ade80' : '#f87171'};">${this._over === 'p' ? '🏆 VICTORY!' : '💀 DEFEAT'}</h3>
              <p>P1 ${f.name} ${this._pWins} – ${this._eWins} ${opp} ${ef.name}</p>
              <div style="display:flex;gap:8px;margin-top:3px;">
                <button class="btn btn-cyan" @click=${() => this._resetMatch()}>Rematch</button>
                <button class="btn btn-ghost" @click=${() => this._setMode(this._mode === '1p' ? '2p' : '1p')}>Switch to ${this._mode === '1p' ? '2P' : '1P'}</button>
              </div>
            </div>
          ` : ''}
        </div>
        <div class="log">${this._log}</div>
        ${this._mode === '2p' && !this._over ? html`<div class="turn">${this._phase === 'p2' ? `▶ P2 (${ef.name}) — counter with J / K / L` : `▶ P1 (${f.name}) — act with A / S / D`}</div>` : ''}
        <div class="controls">
          <div class="ctrl-row">
            <span class="who" style="color:#38bdf8;">P1</span>
            <button class="ctrl strike" ?disabled=${!p1Active} @click=${() => this._choose('p', 'strike')}>Strike (A)</button>
            <button class="ctrl block" ?disabled=${!p1Active} @click=${() => this._choose('p', 'block')}>Block (S)</button>
            <button class="ctrl special" ?disabled=${!p1Active || this._charge < 100} @click=${() => this._choose('p', 'special')}>Special (D) ${this._charge}%</button>
          </div>
          ${this._mode === '2p' ? html`
            <div class="ctrl-row">
              <span class="who" style="color:#f87171;">P2</span>
              <button class="ctrl strike" ?disabled=${!p2Active} @click=${() => this._choose('e', 'strike')}>Strike (J)</button>
              <button class="ctrl block" ?disabled=${!p2Active} @click=${() => this._choose('e', 'block')}>Block (K)</button>
              <button class="ctrl special" ?disabled=${!p2Active || this._eCharge < 100} @click=${() => this._choose('e', 'special')}>Special (L) ${this._eCharge}%</button>
            </div>
          ` : html`
            <div class="ctrl-row">
              <span class="who" style="color:#f87171;">${opp}</span>
              <div style="flex:1;font-size:10px;color:#94a3b8;">${ef.name} · ATK ${ef.atk} / SPECIAL ${ef.sp} · charge ${this._eCharge}%</div>
            </div>
          `}
        </div>
        <div class="keys">1P keys: A strike · S block · D special · R reset &nbsp;|&nbsp; 2P adds J / K / L for P2. Specials need 100% charge.</div>
        <aiux-credit author="Deepak kumar Mishra" url="https://www.linkedin.com/posts/deepak-kumar-mishra-2b0b56201_servicenow-lux-aiux-ugcPost-7538514403332198400-5qgx/"></aiux-credit>
      </div>
      </div>
    `;
  }
}

const STYLES = scopeCss(StickFighterWidget._css, 'sf');
