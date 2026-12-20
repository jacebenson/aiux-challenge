import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const SAVE_KEY = 'aiux_instance_idle_v1';
const TIERS = [
  { name: 'Junior Admin', cost: 10, rps: 1, cap: 2 },
  { name: 'Business Rule', cost: 40, rps: 4, cap: 5 },
  { name: 'Flow Designer', cost: 150, rps: 12, cap: 13 },
  { name: 'Virtual Agent', cost: 500, rps: 35, cap: 33 },
  { name: 'IntegrationHub', cost: 1800, rps: 95, cap: 80 },
  { name: 'Predictive Intel', cost: 6000, rps: 260, cap: 190 },
  { name: 'Now Assist', cost: 20000, rps: 750, cap: 450 },
  { name: 'Autonomous Ops', cost: 75000, rps: 2200, cap: 1050 },
];
const PRESTIGE_AT = 1000;
const P1_WINDOW = 7;

@customElement('aiux-instance-idle')
@name('Instance Idle')
@description('Dark-mode incremental game: resolve tickets (+RP), buy 8 automation tiers, balance SLA capacity vs demand, handle P1 alerts, and prestige.')
export default class InstanceIdleWidget extends AIUXWidgetElement {
  static properties = {
    _rp: { type: Number, state: true },
    _owned: { type: Array, state: true },
    _prestige: { type: Number, state: true },
    _resolved: { type: Number, state: true },
    _p1: { type: Boolean, state: true },
    _p1Left: { type: Number, state: true },
    _muted: { type: Boolean, state: true },
    _msg: { type: String, state: true },
    _offline: { type: String, state: true },
    _confirmPrestige: { type: Boolean, state: true },
    _confirmReset: { type: Boolean, state: true },
  };
  static styles = css`
    :host { display: block; }
    button { font-family: inherit; }
    @keyframes pulseRed { 0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,.55); } 50% { box-shadow: 0 0 0 8px rgba(239,68,68,0); } }
    @keyframes pop { 0% { transform: scale(1); } 40% { transform: scale(1.04); } 100% { transform: scale(1); } }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._rp = 0;
    this._owned = TIERS.map(() => 0);
    this._prestige = 0;
    this._resolved = 0;
    this._p1 = false;
    this._p1Left = 0;
    this._msg = 'Resolve tickets by hand until your automation takes over.';
    this._offline = '';
    this._confirmPrestige = false;
    this._confirmReset = false;
    this._timer = null;
    this._lastTick = 0;
    this._saveClock = 0;
    this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        if (Array.isArray(data.owned) && data.owned.length === TIERS.length) {
          this._owned = data.owned.map((n) => Math.max(0, Math.floor(Number(n) || 0)));
        }
        this._rp = Math.max(0, Number(data.rp) || 0);
        this._prestige = Math.max(0, Math.floor(Number(data.prestige) || 0));
        this._resolved = Math.max(0, Math.floor(Number(data.resolved) || 0));
        this._savedAt = Number(data.last) || 0;
      }
    } catch { /* storage unavailable or corrupt */ }
  }

  _save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        rp: this._rp, owned: this._owned, prestige: this._prestige,
        resolved: this._resolved, last: Date.now(),
      }));
    } catch { /* storage unavailable */ }
  }

  connectedCallback() {
    super.connectedCallback();
    this._lastTick = performance.now();
    this._saveClock = 0;
    // Offline earnings (capped at 4 hours) from the previously saved session.
    const last = this._savedAt || 0;
    if (last > 0) {
      const awaySec = Math.min(4 * 3600, Math.max(0, (Date.now() - last) / 1000));
      const base = this._baseRps();
      const gain = Math.floor(this._effectiveRps(base) * awaySec);
      if (awaySec > 30 && gain > 0) {
        this._rp += gain;
        const mins = Math.round(awaySec / 60);
        this._offline = `Welcome back — earned ${gain.toLocaleString()} RP while away (${mins} min, 4h cap).`;
      }
      this._savedAt = 0;
    }
    this._timer = setInterval(() => this._tick(), 250);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._timer);
    if (this._timer) this._save();
  }

  _mult() { return 1 + this._prestige * 0.5; }
  _baseRps() { return TIERS.reduce((s, t, i) => s + t.rps * this._owned[i], 0) * this._mult(); }
  _capacity() { return 8 + TIERS.reduce((s, t, i) => s + t.cap * this._owned[i], 0); }
  _demand(base) { return 6 + Math.round(base * 0.15) + this._prestige * 30; }
  _efficiency(base, cap, demand) { return demand > cap ? Math.max(0.25, cap / demand) : 1; }
  _effectiveRps(base) {
    const cap = this._capacity();
    const demand = this._demand(base);
    return base * this._efficiency(base, cap, demand);
  }
  _rps() { return this._effectiveRps(this._baseRps()); }
  _cost(i) { return Math.round(TIERS[i].cost * Math.pow(1.18, this._owned[i])); }

  _tick() {
    const now = performance.now();
    const dt = Math.min(0.5, Math.max(0, (now - this._lastTick) / 1000));
    this._lastTick = now;
    const base = this._baseRps();
    const rps = this._effectiveRps(base);
    if (rps > 0) this._rp += rps * dt;

    const cap = this._capacity();
    const demand = this._demand(base);
    const overload = demand > cap ? Math.min(2, (demand - cap) / Math.max(1, cap)) : 0;

    if (this._p1) {
      this._p1Left = Math.max(0, this._p1Left - dt);
      if (this._p1Left <= 0) {
        this._p1 = false;
        const penalty = Math.floor(this._rp * 0.1);
        this._rp = Math.max(0, this._rp - penalty);
        this._msg = penalty > 0 ? `P1 breached — SLA penalty −${penalty.toLocaleString()} RP.` : 'P1 breached — no RP to penalize.';
        playSfx('gameover');
      }
    } else if (Math.random() < (0.045 + overload * 0.09) * dt) {
      this._p1 = true;
      this._p1Left = P1_WINDOW;
      this._msg = 'P1 incident detected — resolve it before the SLA timer expires!';
      playSfx('hit');
    }

    this._saveClock += dt;
    if (this._saveClock >= 2) {
      this._saveClock = 0;
      this._save();
    }
  }

  _resolveManual() {
    const gain = this._mult();
    this._rp += gain;
    this._resolved += 1;
    this._msg = `Ticket resolved (+${gain.toFixed(1)} RP).`;
    playSfx('blip');
  }

  _resolveP1() {
    if (!this._p1) return;
    const bonus = Math.floor(Math.max(25, this._rps() * 6));
    this._rp += bonus;
    this._p1 = false;
    this._p1Left = 0;
    this._resolved += 1;
    this._msg = `P1 resolved — bonus +${bonus.toLocaleString()} RP.`;
    playSfx('win');
  }

  _buy(i, ev) {
    const max = Boolean(ev && ev.shiftKey);
    let bought = 0;
    let spent = 0;
    while (this._rp >= this._cost(i) && (!max || bought < 100)) {
      const c = this._cost(i);
      this._rp -= c;
      spent += c;
      const next = [...this._owned];
      next[i] += 1;
      this._owned = next;
      bought++;
      if (!max) break;
    }
    if (!bought) return;
    this._msg = `Bought ${bought}× ${TIERS[i].name} for ${Math.round(spent).toLocaleString()} RP.`;
    playSfx('score');
    this._save();
  }

  _doPrestige() {
    if (this._rp < PRESTIGE_AT) return;
    if (!this._confirmPrestige) {
      this._confirmPrestige = true;
      this._msg = 'Prestige resets RP and automation for a permanent +50% multiplier. Click again to confirm.';
      return;
    }
    this._prestige += 1;
    this._rp = 0;
    this._owned = TIERS.map(() => 0);
    this._p1 = false;
    this._confirmPrestige = false;
    this._msg = `Instance upgraded! Permanent multiplier is now x${this._mult().toFixed(1)}. Rebuild automation to meet demand.`;
    playSfx('win');
    this._save();
  }

  _resetAll() {
    if (!this._confirmReset) {
      this._confirmReset = true;
      this._msg = 'Click "Confirm reset" to wipe this saved instance.';
      return;
    }
    try { localStorage.removeItem(SAVE_KEY); } catch { /* storage unavailable */ }
    this._rp = 0;
    this._owned = TIERS.map(() => 0);
    this._prestige = 0;
    this._resolved = 0;
    this._p1 = false;
    this._p1Left = 0;
    this._offline = '';
    this._confirmReset = false;
    this._confirmPrestige = false;
    this._msg = 'Saved instance wiped. Fresh start!';
    playSfx('blip');
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  render() {
    const base = this._baseRps();
    const rps = this._effectiveRps(base);
    const cap = this._capacity();
    const demand = this._demand(base);
    const overloaded = demand > cap;
    const eff = this._efficiency(base, cap, demand);
    const loadPct = Math.min(100, Math.round((demand / Math.max(1, cap)) * 100));
    const affordable = TIERS.filter((_, i) => this._rp >= this._cost(i)).length;
    const canPrestige = this._rp >= PRESTIGE_AT;

    return html`
      <div style="max-width:500px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#0f172a,#0a1020);color:#e2e8f0;border-radius:16px;border:1px solid #1e293b;box-shadow:0 18px 40px rgba(2,6,23,.45);font-family:system-ui,sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:12px;">
          <div>
            <div style="font-size:16px;font-weight:800;letter-spacing:.2px;">Instance Idle</div>
            <div style="font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.8px;">On-call automation tycoon</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button aria-label="${this._muted ? 'Unmute' : 'Mute'} sound" title="${this._muted ? 'Unmute' : 'Mute'}" @click=${() => this._toggleMute()} style="padding:4px 7px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:12px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:6px;margin-bottom:10px;">
          <div style="background:#111c33;border:1px solid #1e293b;border-radius:10px;padding:10px;">
            <div style="font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.6px;">Release Points</div>
            <div style="font-size:22px;font-weight:900;color:#4ade80;line-height:1.15;">${Math.floor(this._rp).toLocaleString()} <span style="font-size:11px;color:#86efac;font-weight:600;">RP</span></div>
          </div>
          <div style="background:#111c33;border:1px solid #1e293b;border-radius:10px;padding:10px;">
            <div style="font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.6px;">Income</div>
            <div style="font-size:16px;font-weight:800;color:#38bdf8;line-height:1.3;">${rps.toFixed(1)}<span style="font-size:10px;"> RP/s</span></div>
          </div>
          <div style="background:#111c33;border:1px solid #1e293b;border-radius:10px;padding:10px;">
            <div style="font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.6px;">Prestige</div>
            <div style="font-size:16px;font-weight:800;color:#c084fc;line-height:1.3;">x${this._mult().toFixed(1)}<span style="font-size:10px;color:#a78bfa;"> · P${this._prestige}</span></div>
          </div>
        </div>

        <div style="background:#111c33;border:1px solid ${overloaded ? '#ef4444' : '#1e293b'};border-radius:10px;padding:9px 10px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;margin-bottom:5px;">
            <span style="color:#cbd5e1;">SLA load · <b>${demand.toLocaleString()}</b> demand / <b>${cap.toLocaleString()}</b> cap</span>
            <span style="font-weight:800;color:${overloaded ? '#f87171' : '#4ade80'};">${overloaded ? `OVERLOADED · ${Math.round(eff * 100)}% output` : 'HEALTHY'}</span>
          </div>
          <div style="height:7px;border-radius:99px;background:#0b1220;overflow:hidden;">
            <div style="height:100%;width:${loadPct}%;border-radius:99px;background:${overloaded ? 'linear-gradient(90deg,#f97316,#ef4444)' : 'linear-gradient(90deg,#22c55e,#38bdf8)'};transition:width .25s;"></div>
          </div>
        </div>

        ${this._offline ? html`
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#052e16;border:1px solid #16a34a;color:#bbf7d0;border-radius:8px;padding:7px 10px;margin-bottom:10px;font-size:12px;">
            <span>${this._offline}</span>
            <button aria-label="Dismiss offline earnings" @click=${() => { this._offline = ''; }} style="border:0;background:transparent;color:#86efac;cursor:pointer;font-size:13px;">✕</button>
          </div>
        ` : ''}

        <button @click=${() => this._resolveManual()} style="width:100%;margin-bottom:10px;padding:11px;border-radius:10px;border:0;background:linear-gradient(180deg,#22c55e,#16a34a);color:#052e16;font-weight:900;font-size:14px;cursor:pointer;">
          + Resolve Ticket <span style="font-weight:600;opacity:.8;font-size:11px;">(+${this._mult().toFixed(1)} RP)</span>
        </button>

        ${this._p1 ? html`
          <button @click=${() => this._resolveP1()} style="width:100%;margin-bottom:10px;padding:9px 10px;border-radius:10px;border:1px solid #ef4444;background:#7f1d1d;color:#fff;font-weight:800;cursor:pointer;animation:pulseRed 1s infinite;text-align:left;">
            <div style="display:flex;justify-content:space-between;font-size:12px;">
              <span>🚨 P1 ALERT — click to resolve</span>
              <span>${this._p1Left.toFixed(1)}s</span>
            </div>
            <div style="height:5px;border-radius:99px;background:#450a0a;margin-top:6px;overflow:hidden;">
              <div style="height:100%;width:${(this._p1Left / P1_WINDOW) * 100}%;background:#fca5a5;"></div>
            </div>
          </button>
        ` : ''}

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px;">
          ${TIERS.map((t, i) => {
            const c = this._cost(i);
            const can = this._rp >= c;
            return html`
              <button ?disabled=${!can} title="${can ? 'Click to buy 1 · Shift-click to buy max' : `Need ${c.toLocaleString()} RP`}" @click=${(e) => this._buy(i, e)} style="text-align:left;padding:8px 9px;border-radius:9px;border:1px solid ${can ? '#38bdf8' : '#1e293b'};background:${can ? '#16233f' : '#131c31'};color:${can ? '#fff' : '#64748b'};cursor:${can ? 'pointer' : 'default'};font-size:11px;transition:border-color .15s,transform .1s;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                  <span style="font-weight:700;">${t.name}</span>
                  <span style="font-size:10px;padding:1px 5px;border-radius:99px;background:${this._owned[i] ? '#0c4a6e' : '#0b1220'};color:${this._owned[i] ? '#7dd3fc' : '#64748b'};">×${this._owned[i]}</span>
                </div>
                <div style="margin-top:3px;color:${can ? '#93c5fd' : '#64748b'};">Cost: <b>${c.toLocaleString()}</b> RP</div>
                <div style="color:#94a3b8;">+${t.rps}/s · +${t.cap} SLA cap</div>
              </button>
            `;
          })}
        </div>

        <button ?disabled=${!canPrestige} @click=${() => this._doPrestige()} style="width:100%;padding:8px;border-radius:8px;border:0;background:${canPrestige ? '#a855f7' : '#1e293b'};color:${canPrestige ? '#fff' : '#64748b'};font-weight:800;font-size:12px;cursor:${canPrestige ? 'pointer' : 'default'};">
          ${this._confirmPrestige ? `Confirm prestige → x${(1 + (this._prestige + 1) * 0.5).toFixed(1)} (click again)` : `Upgrade Instance — prestige at ${PRESTIGE_AT.toLocaleString()} RP (+50% permanent)`}
        </button>

        <div aria-live="polite" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;min-height:16px;">
          <span style="font-size:11px;color:#94a3b8;flex:1;">${this._msg}</span>
          <span style="font-size:10px;color:#64748b;white-space:nowrap;">Tickets: ${this._resolved}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;font-size:10px;color:#64748b;">
          <span>Shift-click a tier to buy max · Autosaves locally · ${affordable} affordable</span>
          <button @click=${() => this._resetAll()} style="border:0;background:transparent;color:${this._confirmReset ? '#f87171' : '#64748b'};cursor:pointer;font-size:10px;text-decoration:underline;padding:0;">${this._confirmReset ? 'Confirm reset' : 'Reset save'}</button>
        </div>
        <aiux-credit author="Roman Haas" url="https://www.linkedin.com/posts/roman-haas_servicenow-aiux-servicenowdev-ugcPost-7504921958174613504-qpOA/"></aiux-credit>
      </div>
    `;
  }
}
