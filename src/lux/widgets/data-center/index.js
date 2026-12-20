import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const RACKS = ['PROD-DB-01', 'MID-SRV-02', 'AUTH-SSO-03', 'CMDB-NODE-04', 'FLOW-ENG-05', 'MAIL-GW-06'];
const LOADS = [72, 48, 63, 55, 81, 40];
const QUIPS = [
  'Sysadmin: "WHO UNPLUGGED PROD?!"',
  'PagerDuty: 14 P1 alerts firing!',
  'NOC: "It was definitely DNS."',
  'Sysadmin: "I JUST sat down for lunch!"',
  'VP Ops: "Where is our 99.99% SLA?!"',
];
const DEFAULT_LOG = 'All racks humming at 99.99% UpTime. Click a rack to pull the plug!';

@customElement('aiux-data-center')
@name('Data Center (UpTime)')
@description('Satirical 3x2 bare-metal server rack grid: pull the plug on servers, dodge sysadmin reboots, trigger a total outage, with Web Audio SFX.')
export default class DataCenterWidget extends AIUXWidgetElement {
  static properties = {
    _online: { type: Array, state: true },
    _annoyance: { type: Number, state: true },
    _best: { type: Number, state: true },
    _log: { type: String, state: true },
    _ended: { type: Boolean, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`
    :host { display: block; }
    .rack { transition: transform .12s ease, box-shadow .12s ease; }
    .rack:hover { transform: translateY(-2px); }
    .rack:focus-visible { outline: 2px solid #38bdf8; outline-offset: 2px; }
    .led { display: inline-block; width: 8px; height: 8px; border-radius: 50%; }
    .led.on { background: #22c55e; box-shadow: 0 0 8px #22c55e; animation: ledPulse 1.4s ease-in-out infinite; }
    .led.off { background: #ef4444; box-shadow: 0 0 7px rgba(239,68,68,.8); }
    .slot { height: 9px; border-radius: 2px; background: linear-gradient(90deg, #0f172a 0 62%, #1e293b 62% 100%); border: 1px solid #1e293b; display: flex; align-items: center; gap: 2px; padding: 0 3px; overflow: hidden; }
    .slot i { width: 3px; height: 3px; border-radius: 50%; background: #22c55e; display: inline-block; }
    .slot i.off { background: #7f1d1d; }
    .slot i.b { animation: blink 1.8s steps(1) infinite; }
    .blades { height: 3px; border-radius: 2px; background: #1e293b; margin: 2px 0; }
    .blades.busy { background: linear-gradient(90deg, #0ea5e9 var(--load), #1e293b var(--load)); }
    .grid-bg { background-image: linear-gradient(rgba(56,189,248,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,.045) 1px, transparent 1px); background-size: 18px 18px; }
    .alarm { animation: alarm 0.7s ease-in-out infinite alternate; }
    @keyframes ledPulse { 0%,100% { opacity: 1; } 50% { opacity: .45; } }
    @keyframes blink { 0%, 48% { opacity: 1; } 49%, 100% { opacity: .15; } }
    @keyframes alarm { from { box-shadow: 0 0 0 rgba(239,68,68,0); } to { box-shadow: 0 0 22px rgba(239,68,68,.55); } }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._best = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('jsn_datacenter_hi') || 0) : 0;
    this._resetAll();
  }

  _resetAll() {
    this._online = RACKS.map(() => true);
    this._annoyance = 0;
    this._ended = false;
    this._log = DEFAULT_LOG;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      this._onKey = (e) => {
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
        const n = Number(e.key);
        if (n >= 1 && n <= RACKS.length) {
          e.preventDefault();
          this._toggleRack(n - 1);
        } else if (e.code === 'KeyR' && e.type === 'keydown') {
          this._restart();
        }
      };
      window.addEventListener('keydown', this._onKey);
    }
    this._timer = setInterval(() => {
      if (this._ended) return;
      const down = this._online.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      if (down.length > 0 && Math.random() < 0.45) {
        const pick = down[Math.floor(Math.random() * down.length)];
        const next = [...this._online];
        next[pick] = true;
        this._online = next;
        this._log = `Sysadmin frantically rebooted ${RACKS[pick]}!`;
        playSfx('blip');
      }
    }, 2200);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (typeof window !== 'undefined' && this._onKey) window.removeEventListener('keydown', this._onKey);
    clearInterval(this._timer);
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
    if (!this._muted) playSfx('blip');
  }

  _restart() {
    this._resetAll();
    playSfx('blip');
  }

  _toggleRack(i) {
    if (this._ended) return;
    const next = [...this._online];
    if (!next[i]) return;
    next[i] = false;
    this._online = next;
    this._annoyance += 15;
    const quip = QUIPS[Math.floor(Math.random() * QUIPS.length)];
    this._log = `${RACKS[i]} DOWN — ${quip}`;
    playSfx('hit');
    if (next.every((v) => !v)) {
      this._ended = true;
      this._log = `TOTAL OUTAGE! All 6 racks down — ${quip}`;
      if (this._annoyance > this._best) {
        this._best = this._annoyance;
        try { localStorage.setItem('jsn_datacenter_hi', String(this._best)); } catch {}
      }
      playSfx('gameover');
    }
  }

  render() {
    const upCount = this._online.filter(Boolean).length;
    const uptime = Math.round((upCount / RACKS.length) * 100);
    const statusColor = uptime > 50 ? '#22c55e' : uptime > 0 ? '#f59e0b' : '#ef4444';
    return html`
      <div style="max-width:440px;margin:0 auto;padding:16px;background:linear-gradient(180deg,#0b0f19,#070a12);color:#e2e8f0;border-radius:14px;border:1px solid #1e293b;font-family:monospace;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;">
          <strong>🖥️ Data Center (UpTime)</strong>
          <span>BEST 😤 ${this._best}</span>
          <div style="display:flex;gap:6px;">
            <button @click=${() => this._toggleMute()} aria-label="${this._muted ? 'Unmute sound' : 'Mute sound'}" style="border:1px solid #334155;background:#111827;color:#fff;border-radius:6px;padding:2px 6px;cursor:pointer;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._restart()} style="border:1px solid #334155;background:#111827;color:#94a3b8;border-radius:6px;padding:2px 7px;cursor:pointer;font-family:inherit;font-size:11px;">RESET</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;margin-bottom:8px;gap:8px;">
          <span>UPTIME <b style="color:${statusColor}">${uptime}%</b> · RACKS ${upCount}/6</span>
          <span>😤 ANNOYANCE <b style="color:#fbbf24">${this._annoyance}</b></span>
        </div>
        <div style="height:6px;background:#111827;border:1px solid #1e293b;border-radius:999px;overflow:hidden;margin-bottom:10px;">
          <div style="height:100%;width:${uptime}%;background:linear-gradient(90deg,#ef4444 0%,#f59e0b 50%,#22c55e 100%);background-size:440px 100%;transition:width .25s ease;"></div>
        </div>
        <div class="grid-bg" style="position:relative;border:1px solid #1e293b;border-radius:10px;padding:10px;background-color:#080d17;">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:9px;">
            ${RACKS.map((label, i) => {
              const on = this._online[i];
              const load = LOADS[i];
              return html`
                <button class="rack ${on ? 'on' : 'off'}" @click=${() => this._toggleRack(i)} aria-label="${label} ${on ? 'online, click to power off' : 'offline'}" style="padding:9px 8px;border-radius:9px;border:1px solid ${on ? '#14532d' : '#7f1d1d'};background:${on ? 'linear-gradient(180deg,#101c2e,#0a1320)' : 'linear-gradient(180deg,#231010,#160909)'};color:#e2e8f0;cursor:${on ? 'pointer' : 'default'};text-align:left;font-family:inherit;box-shadow:${on ? 'inset 0 0 14px rgba(34,197,94,.06)' : 'inset 0 0 18px rgba(239,68,68,.14)'};">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
                    <span class="led ${on ? 'on' : 'off'}" style="animation-delay:${i * 0.23}s;"></span>
                    <span style="font-size:9px;font-weight:700;color:${on ? '#86efac' : '#fca5a5'};letter-spacing:.04em;">${on ? 'ONLINE' : 'OFFLINE'}</span>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:2px;margin-bottom:5px;opacity:${on ? 1 : 0.4};">
                    ${[0, 1, 2].map((s) => html`
                      <div class="slot">
                        <i class="${on ? 'b' : 'off'}" style="animation-delay:${(i + s) * 0.3}s;"></i>
                        <i class="${on ? 'b' : 'off'}" style="animation-delay:${(i + s) * 0.47 + 0.2}s;"></i>
                        <i class="${on ? '' : 'off'}"></i>
                      </div>
                    `)}
                  </div>
                  <div class="blades ${on ? 'busy' : ''}" style="--load:${on ? load : 0}%;opacity:${on ? 1 : 0.35};"></div>
                  <div class="blades" style="opacity:${on ? 0.8 : 0.25};"></div>
                  <div style="font-size:9px;font-weight:700;margin-top:5px;color:${on ? '#e2e8f0' : '#fca5a5'};">${label}</div>
                  <div style="font-size:8px;color:${on ? '#64748b' : '#b91c1c'};margin-top:2px;">${on ? `CPU ${load}% · PWR OK` : 'NO SIGNAL · 0%'}</div>
                </button>
              `;
            })}
          </div>
          ${this._ended ? html`
            <div class="alarm" style="position:absolute;inset:0;background:rgba(12,4,4,.88);border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;padding:16px;border:1px solid #ef4444;">
              <div style="font-size:24px;font-weight:900;color:#ef4444;letter-spacing:.04em;">🚨 TOTAL OUTAGE!</div>
              <div style="font-size:12px;color:#fecaca;">All 6 racks down · Annoyance <strong>${this._annoyance}</strong> · Best <strong>${this._best}</strong></div>
              <div style="font-size:11px;color:#fca5a5;">The VP Ops is asking for your badge.</div>
              <button @click=${() => this._restart()} style="padding:8px 16px;border:0;border-radius:8px;background:#22c55e;color:#052e16;font-weight:800;cursor:pointer;font-family:inherit;">RESTORE POWER</button>
            </div>
          ` : ''}
        </div>
        <div style="margin-top:10px;padding:8px 10px;background:#111827;border:1px solid #1e293b;border-left:3px solid #fbbf24;border-radius:6px;font-size:11px;color:#fbbf24;min-height:17px;">${this._log}</div>
        <div style="font-size:10px;color:#64748b;margin-top:6px;text-align:center;">Click racks or press 1–6 · R resets · sysadmin reboot chance every 2.2s</div>
        <aiux-credit author="Roger Poore" url="https://www.linkedin.com/posts/roger-poore-1867374_aiux-servicenow-aiexperiencelab-ugcPost-7513771700958978048--AZ-/"></aiux-credit>
      </div>
    `;
  }
}
