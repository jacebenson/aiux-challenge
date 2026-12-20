import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

const BOOT_LINES = [
  'Award Modular BIOS v6.00PG (2004)',
  'Memory Test: 524288K OK',
  'Detecting IDE Drives ... ServiceNow_XP_HD0',
  'CMDB Agent: standby',
];

const BOT_REPLIES = [
  'brb grabbing Mountain Dew, ping me on MSN!',
  'Did you reboot after the last patch? :-P',
  'lol my ticket queue just turned red, help!',
  'Patch it before Friday 5PM or we are toast!',
  'u still there? my messenger nudge is stuck',
];

@customElement('aiux-desktop-2004')
@name('Desktop 2004')
@description('Nostalgic 2000s CRT BIOS boot into a Windows XP Bliss-style desktop. Patch the server, chat on Messenger, and reboot.')
export default class Desktop2004Widget extends AIUXWidgetElement {
  static properties = {
    _booted: { type: Boolean, state: true },
    _bootStep: { type: Number, state: true },
    _chatOpen: { type: Boolean, state: true },
    _messages: { type: Array, state: true },
    _draft: { type: String, state: true },
    _muted: { type: Boolean, state: true },
    _startOpen: { type: Boolean, state: true },
    _patch: { type: Number, state: true },
    _patching: { type: Boolean, state: true },
    _patched: { type: Boolean, state: true },
    _note: { type: String, state: true },
    _clock: { type: String, state: true },
  };
  static styles = css`
    :host { display: block; }
    .bezel { max-width: 620px; margin: 0 auto; padding: 12px; background: #1e293b; border-radius: 16px; border: 3px solid #475569; box-shadow: inset 0 0 0 2px #0f172a; font-family: Tahoma, system-ui, sans-serif; }
    .screen { position: relative; height: 340px; overflow: hidden; border-radius: 6px; background: #000; }
    .screen::after { content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 30; background: repeating-linear-gradient(0deg, rgba(0,0,0,.16) 0px, rgba(0,0,0,.16) 1px, transparent 1px, transparent 3px); box-shadow: inset 0 0 60px rgba(0,0,0,.55); }
    .boot { height: 100%; background: #050505; color: #cbd5e1; font-family: monospace; font-size: 12px; padding: 14px; box-sizing: border-box; display: flex; flex-direction: column; }
    .boot .hi { color: #4ade80; }
    .progress { height: 10px; width: 100%; background: #1e293b; border: 1px solid #475569; border-radius: 2px; overflow: hidden; margin-top: 8px; }
    .progress > div { height: 100%; background: linear-gradient(90deg, #2563eb, #38bdf8); transition: width .2s linear; }
    .desktop { position: relative; height: 100%; background: linear-gradient(180deg, #3b82f6 0%, #93c5fd 42%, #bae6fd 50%, #4ade80 52%, #16a34a 100%); overflow: hidden; }
    .hills { position: absolute; left: -10%; right: -10%; bottom: 28px; height: 46%; background: radial-gradient(ellipse at 30% 100%, #166534 0 55%, transparent 56%), radial-gradient(ellipse at 75% 100%, #15803d 0 52%, transparent 53%); opacity: .85; }
    .icons { position: absolute; top: 10px; left: 8px; display: flex; flex-direction: column; gap: 4px; width: 78px; z-index: 2; }
    .icon { background: transparent; border: 0; color: #fff; text-shadow: 0 1px 2px #000; font-size: 10px; line-height: 1.2; cursor: pointer; padding: 5px 2px; border-radius: 3px; display: flex; flex-direction: column; align-items: center; gap: 2px; }
    .icon:hover { background: rgba(255,255,255,.22); }
    .icon span:first-child { font-size: 22px; filter: drop-shadow(0 1px 1px rgba(0,0,0,.5)); }
    .win { position: absolute; background: #ece9d8; color: #111; border: 2px solid #1d4ed8; border-radius: 6px 6px 4px 4px; box-shadow: 0 8px 22px rgba(0,0,0,.45); font-size: 11px; z-index: 5; overflow: hidden; }
    .titlebar { background: linear-gradient(90deg, #1d4ed8, #3b82f6); color: #fff; padding: 4px 8px; display: flex; justify-content: space-between; align-items: center; font-weight: 700; letter-spacing: .2px; }
    .xbtn { background: #ef4444; color: #fff; border: 0; border-radius: 3px; cursor: pointer; padding: 0 6px; font-weight: 700; }
    .chat { top: 14px; right: 12px; width: 280px; }
    .chatlog { height: 122px; overflow: auto; background: #fff; padding: 6px; border-bottom: 1px solid #cbd5e1; }
    .chatlog .from { color: #1d4ed8; }
    .patchwin { top: 46px; left: 50%; transform: translateX(-50%); width: 250px; }
    .taskbar { position: absolute; bottom: 0; left: 0; right: 0; height: 28px; background: linear-gradient(180deg, #2563eb, #1e40af); display: flex; align-items: center; justify-content: space-between; padding: 0 8px; color: #fff; font-size: 11px; z-index: 10; border-top: 1px solid #60a5fa; }
    .start { background: #16a34a; padding: 3px 12px; border-radius: 0 8px 8px 0; font-weight: 700; font-style: italic; border: 0; color: #fff; cursor: pointer; }
    .startmenu { position: absolute; bottom: 28px; left: 0; width: 170px; background: #ece9d8; color: #111; border: 2px solid #1d4ed8; border-bottom: 0; border-radius: 0 8px 0 0; padding: 4px 0; z-index: 12; }
    .startmenu button { display: block; width: 100%; text-align: left; background: transparent; border: 0; padding: 6px 10px; font-size: 11px; cursor: pointer; }
    .startmenu button:hover { background: #2563eb; color: #fff; }
    .tray { display: flex; align-items: center; gap: 6px; }
    .tray button { background: transparent; border: 0; color: #fff; cursor: pointer; font-size: 12px; }
    .note { position: absolute; bottom: 36px; left: 50%; transform: translateX(-50%); background: #fef9c3; color: #422006; border: 1px solid #ca8a04; padding: 4px 10px; border-radius: 4px; font-size: 11px; z-index: 20; box-shadow: 0 2px 8px rgba(0,0,0,.3); }
    .blink { animation: blink 1s steps(1) infinite; }
    @keyframes blink { 50% { opacity: 0; } }
  `;

  constructor() {
    super();
    this._muted = isMuted();
    this._resetAll();
  }

  _resetAll() {
    this._booted = false;
    this._bootStep = 0;
    this._chatOpen = true;
    this._messages = [{ from: 'SysAdmin_04', text: 'nudge! Did you finish patching the XP SP2 server? :-)' }];
    this._draft = '';
    this._startOpen = false;
    this._patch = 0;
    this._patching = false;
    this._patched = false;
    this._note = '';
    this._clock = this._formatClock();
    this._botIdx = 0;
    this._patchMsg1 = false;
  }

  _formatClock() {
    try {
      return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch {
      return '12:04 PM';
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this._startBoot();
    this._clockTimer = setInterval(() => { this._clock = this._formatClock(); }, 15000);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this._bootTimer);
    clearTimeout(this._bootTimer2);
    clearTimeout(this._bootTimer3);
    clearInterval(this._progressTimer);
    clearInterval(this._clockTimer);
    clearTimeout(this._noteTimer);
  }

  _startBoot() {
    this._booted = false;
    this._bootStep = 0;
    clearInterval(this._progressTimer);
    clearTimeout(this._bootTimer);
    this._bootTimer = setTimeout(() => { this._bootStep = 2; }, 350);
    this._bootTimer2 = setTimeout(() => { this._bootStep = 4; playSfx('blip'); }, 850);
    this._bootTimer3 = setTimeout(() => { this._booted = true; }, 1500);
  }

  _skipBoot() {
    this._booted = true;
    playSfx('blip');
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  _flashNote(text) {
    this._note = text;
    clearTimeout(this._noteTimer);
    this._noteTimer = setTimeout(() => { this._note = ''; }, 2400);
  }

  _send() {
    const t = this._draft.trim();
    if (!t) return;
    const reply = BOT_REPLIES[this._botIdx % BOT_REPLIES.length];
    this._botIdx += 1;
    this._messages = [...this._messages, { from: 'You', text: t }, { from: 'SysAdmin_04', text: reply }];
    this._draft = '';
    playSfx('blip');
  }

  _startPatch() {
    if (this._patching || this._patched) return;
    this._startOpen = false;
    this._patching = true;
    this._patch = 0;
    playSfx('blip');
    clearInterval(this._progressTimer);
    this._progressTimer = setInterval(() => {
      this._patch = Math.min(100, this._patch + 7);
      if (this._patch >= 40 && !this._patchMsg1) {
        this._patchMsg1 = true;
        this._messages = [...this._messages, { from: 'SysAdmin_04', text: 'nice, 40%! do NOT unplug it this time' }];
      }
      if (this._patch >= 100) {
        clearInterval(this._progressTimer);
        this._patching = false;
        this._patched = true;
        this._patchMsg1 = false;
        this._messages = [...this._messages, { from: 'SysAdmin_04', text: 'SP2 installed!! You are a legend. Reboot when ready.' }];
        playSfx('win');
      }
    }, 220);
  }

  _reboot() {
    clearInterval(this._progressTimer);
    this._resetAll();
    this._startBoot();
    playSfx('gameover');
  }

  _openIcon(which) {
    this._startOpen = false;
    playSfx('blip');
    if (which === 'messenger') this._chatOpen = true;
    if (which === 'patch') this._startPatch();
    if (which === 'computer') this._flashNote('Local Disk (C:) — 8.4 GB free on ServiceNow_XP_HD0');
    if (which === 'recycle') this._flashNote('Recycle Bin — 0 old tickets');
    if (which === 'ie') this._flashNote('Dial-up: connecting at 56k... connected!');
  }

  render() {
    const shownLines = BOOT_LINES.slice(0, this._bootStep);
    return html`
      <style>${this.constructor.styles.cssText}</style>
      <div class="bezel">
        <div class="screen">
          ${!this._booted ? html`
            <div class="boot">
              ${shownLines.map(l => html`<div>${l}</div>`)}
              ${this._bootStep >= 4 ? html`<div class="hi" style="margin-top:12px;">Booting Windows XP Bliss...</div>` : html`<span class="blink">▌</span>`}
              <div class="progress"><div style="width:${Math.min(100, this._bootStep * 25)}%"></div></div>
              <div style="margin-top:auto;">
                <button @click=${() => this._skipBoot()} style="padding:5px 9px;background:#334155;color:#fff;border:1px solid #64748b;border-radius:3px;cursor:pointer;">Skip BIOS</button>
              </div>
            </div>
          ` : html`
            <div class="desktop">
              <div class="hills"></div>
              <div class="icons">
                <button class="icon" @click=${() => this._openIcon('messenger')}><span>💬</span>Messenger</button>
                <button class="icon" @click=${() => this._openIcon('patch')}><span>🛡️</span>Install SP2</button>
                <button class="icon" @click=${() => this._openIcon('computer')}><span>🖥️</span>My Computer</button>
                <button class="icon" @click=${() => this._openIcon('ie')}><span>🌐</span>Internet</button>
                <button class="icon" @click=${() => this._openIcon('recycle')}><span>🗑️</span>Recycle Bin</button>
              </div>

              ${this._patching || this._patched ? html`
                <div class="win patchwin">
                  <div class="titlebar"><span>🛡️ Windows Update — SP2</span>${this._patched ? html`<button class="xbtn" @click=${() => { this._patched = false; this._patch = 0; }}>×</button>` : ''}</div>
                  <div style="padding:8px;">
                    <div style="margin-bottom:5px;color:#1e3a8a;font-weight:700;">${this._patched ? '✔ Patch installed — reboot required' : 'Installing security patch...'}</div>
                    <div style="height:14px;background:#cbd5e1;border:1px solid #94a3b8;border-radius:3px;overflow:hidden;">
                      <div style="height:100%;width:${this._patch}%;background:repeating-linear-gradient(90deg,#2563eb 0 10px,#3b82f6 10px 13px);transition:width .18s linear;"></div>
                    </div>
                    <div style="text-align:right;margin-top:4px;font-size:10px;">${this._patch}%</div>
                  </div>
                </div>
              ` : ''}

              ${this._chatOpen ? html`
                <div class="win chat">
                  <div class="titlebar">
                    <span>💬 MSN Messenger — Chat</span>
                    <button class="xbtn" @click=${() => { this._chatOpen = false; }}>×</button>
                  </div>
                  <div class="chatlog">
                    ${this._messages.map(m => html`<div style="margin-bottom:4px;"><strong class="from">${m.from}:</strong> ${m.text}</div>`)}
                  </div>
                  <div style="display:flex;gap:4px;padding:5px;">
                    <input .value=${this._draft} @input=${e => { this._draft = e.target.value; }} @keydown=${e => { if (e.key === 'Enter') this._send(); }} placeholder="Type reply..." style="flex:1;font-size:11px;padding:3px 5px;" />
                    <button @click=${() => this._send()} style="padding:3px 8px;background:#2563eb;color:#fff;border:0;border-radius:3px;cursor:pointer;">Send</button>
                  </div>
                </div>
              ` : ''}

              ${this._note ? html`<div class="note">${this._note}</div>` : ''}

              ${this._startOpen ? html`
                <div class="startmenu">
                  <button @click=${() => this._openIcon('messenger')}>💬 Messenger</button>
                  <button @click=${() => this._openIcon('patch')}>🛡️ Install SP2</button>
                  <button @click=${() => this._openIcon('computer')}>🖥️ My Computer</button>
                  <button @click=${() => { this._startOpen = false; this._reboot(); }}>🖥️ Reboot</button>
                </div>
              ` : ''}

              <div class="taskbar">
                <button class="start" @click=${() => { this._startOpen = !this._startOpen; playSfx('blip'); }}>start</button>
                <div class="tray">
                  <button title=${this._patched ? 'Patch installed' : 'Patch pending'} @click=${() => this._openIcon('patch')}>🛡️</button>
                  <button title="Messenger" @click=${() => { this._chatOpen = !this._chatOpen; playSfx('blip'); }}>💬</button>
                  <button title="Mute" @click=${() => this._toggleMute()}>${this._muted ? '🔇' : '🔊'}</button>
                  <span>${this._clock}</span>
                </div>
              </div>
            </div>
          `}
        </div>
        <aiux-credit author="Isaac Vicentini" url="https://www.linkedin.com/posts/isaacvicentini_servicenow-luxframework-aiux-ugcPost-7526603971973599232-wh16/"></aiux-credit>
      </div>
    `;
  }
}
