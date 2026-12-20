import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
import { playSfx, setMuted, isMuted } from '../../components/sfx.js';
const { name, description } = decorators;

function makeFs() {
  return {
      'AUTOEXEC.BAT': '@ECHO OFF\nPATH NOW:\\;NOW:\\SYSTEM\nPROMPT $P$G\nECHO Instance boot complete.',
      'CONFIG.SYS': 'DEVICE=NOWHIMEM.SYS\nFILES=32\nBUFFERS=12',
      'README.TXT': 'DR-DOS 1986 ServiceNow Edition\n\nTry:\n  DIR\n  CD SYSTEM\n  TYPE CONFIG.SYS\n  TYPE ..\\README.TXT\n  ECHO Hello operators\n  COPY README.TXT NOTES.TXT\n  REN NOTES.TXT TODO.TXT\n  DEL TODO.TXT\n  CLS\n  VER\n  REBOOT\n\nType HELP for all commands.',
      'INCIDENT.TBL': 'INC0010001 | P1 | Email relay down\nINC0010002 | P2 | VPN timeout\nINC0010003 | P3 | Printer queue stalled',
      'CHANGE.TBL': 'CHG0004012 | Standard | Patch MID Server\nCHG0004013 | Normal | Rotate integration certificate',
      'LOGS': {
        'AGENT.LOG': '00:01:02 agent connected\n00:01:04 email relay timeout after 30s\n00:01:05 retry queued (3 attempts)',
        'KERNEL.LOG': '00:00:00 NOW kernel 3.41 boot\n00:00:01 SLA daemon started',
      },
      'SYSTEM': {
        'CONFIG.SYS': 'FILES=32\nBUFFERS=12\nLASTDRIVE=Z',
        'HIMEM.SYS': 'HIMEM driver v3.41 ... loaded',
      },
  };
}

const BOOT_LINES = [
  'DR-DOS Version 3.41 (C) 1986 ServiceNow Edition',
  'Type HELP for commands, or try DIR, CD, TYPE, ECHO, COPY, REN, DEL, CLS, REBOOT.',
];

@customElement('aiux-dr-dos')
@name('Dr Dos')
@description('1986 pure-black DOS terminal (NOW:\\>) with DIR, CD, TYPE, ECHO, REN, COPY, DEL, command history, and CRT styling.')
export default class DrDosWidget extends AIUXWidgetElement {
  static properties = {
    _lines: { type: Array, state: true },
    _cmd: { type: String, state: true },
    _dir: { type: String, state: true },
    _muted: { type: Boolean, state: true },
  };
  static styles = css`
    :host { display: block; }
    @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
    input::placeholder { color: #166534; }
    ::-webkit-scrollbar { width: 8px; }
    ::-webkit-scrollbar-thumb { background: #14532d; border-radius: 8px; }
  `;

  constructor() {
    super();
    this._fs = makeFs();
    this._cwd = [];
    this._dir = 'NOW:\\';
    this._cmd = '';
    this._lines = [...BOOT_LINES];
    this._history = [];
    this._histIdx = -1;
    this._muted = isMuted();
    this._input = null;
  }

  _displayDir(parts = this._cwd) {
    return parts.length ? `NOW:\\${parts.join('\\')}` : 'NOW:\\';
  }

  _splitPath(input) {
    let s = input.trim().toUpperCase().replace(/\//g, '\\');
    const absolute = s.startsWith('NOW:') || s.startsWith('\\');
    s = s.replace(/^NOW:/, '').replace(/^\\+/, '');
    const base = absolute ? [] : [...this._cwd];
    for (const seg of s.split('\\').filter(Boolean)) {
      if (seg === '.') continue;
      if (seg === '..') { if (base.length) base.pop(); continue; }
      base.push(seg);
    }
    return base;
  }

  _dirAt(parts) {
    let node = this._fs;
    const actual = [];
    for (const seg of parts) {
      if (!node || typeof node !== 'object') return null;
      const key = Object.keys(node).find((k) => k.toUpperCase() === seg);
      if (!key || typeof node[key] !== 'object') return null;
      node = node[key];
      actual.push(key);
    }
    return { node, parts: actual };
  }

  _fileRef(input) {
    const parts = this._splitPath(input);
    if (!parts.length) return null;
    const name = parts[parts.length - 1];
    const parent = this._dirAt(parts.slice(0, -1));
    if (!parent) return null;
    const key = Object.keys(parent.node).find((k) => k.toUpperCase() === name);
    return { parent, key, value: key ? parent.node[key] : undefined, name: key || name };
  }

  _entries(node) {
    return Object.keys(node).sort((a, b) => {
      const ad = typeof node[a] === 'object';
      const bd = typeof node[b] === 'object';
      return ad === bd ? a.localeCompare(b) : ad ? -1 : 1;
    });
  }

  _execRaw(rawInput) {
    const raw = rawInput.trim();
    if (!raw) return;
    if (this._history[this._history.length - 1] !== raw) this._history.push(raw);
    this._histIdx = -1;
    const out = [...this._lines, `${this._dir}> ${raw}`];
    const match = raw.match(/^(\S+)(?:\s+([\s\S]*))?$/);
    const op = match[1].toUpperCase();
    const argRaw = match[2] !== undefined ? match[2] : '';
    const rest = argRaw.trim() ? argRaw.trim().split(/\s+/) : [];
    const f1 = (rest[0] || '').toUpperCase();
    const f2 = (rest[1] || '').toUpperCase();
    let ok = true;

    if (op === 'HELP') {
      out.push(
        'Commands:',
        '  DIR [path]         List files and directories',
        '  CD [path]          Show or change current directory',
        '  TYPE <file>        Display a text file',
        '  ECHO <text>        Print text',
        '  COPY <src> <dst>   Copy a file',
        '  REN <src> <dst>    Rename a file',
        '  DEL <file>         Delete a file',
        '  VER                Show DOS version',
        '  CLS                Clear the screen',
        '  REBOOT             Restart the terminal and restore files'
      );
    } else if (op === 'CLS') {
      this._lines = [];
      this._cmd = '';
      return;
    } else if (op === 'VER') {
      out.push('DR-DOS Version 3.41 [ServiceNow Edition]');
    } else if (op === 'DIR') {
      const target = rest.length ? this._dirAt(this._splitPath(argRaw)) : this._dirAt(this._cwd);
      if (target) {
        const entries = this._entries(target.node);
        const dirs = entries.filter((k) => typeof target.node[k] === 'object');
        const files = entries.filter((k) => typeof target.node[k] !== 'object');
        out.push(` Volume in drive NOW is INSTANCE`, ` Directory of ${this._displayDir(target.parts)}`, '');
        for (const k of entries) {
          if (typeof target.node[k] === 'object') out.push(`  ${k.padEnd(16)} <DIR>`);
          else out.push(`  ${k.padEnd(16)} ${String(target.node[k].length).padStart(5)} bytes`);
        }
        out.push('', `  ${files.length} file(s)  ${dirs.length} dir(s)  ${((dirs.length + files.length) * 512).toLocaleString()} bytes free`);
      } else {
        ok = false;
        out.push(`Invalid directory - ${argRaw}`);
      }
    } else if (op === 'CD') {
      if (!argRaw) {
        out.push(this._dir);
      } else {
        const target = this._dirAt(this._splitPath(argRaw));
        if (target) {
          this._cwd = [...target.parts];
          this._dir = this._displayDir();
        } else {
          ok = false;
          out.push(`Invalid directory - ${argRaw}`);
        }
      }
    } else if (op === 'TYPE') {
      if (!f1) { ok = false; out.push('Syntax: TYPE <file>'); }
      else {
        const ref = this._fileRef(argRaw.trim());
        if (!ref || ref.value === undefined) out.push(`File not found - ${argRaw.trim().toUpperCase()}`);
        else if (typeof ref.value === 'object') { ok = false; out.push(`Access denied - ${ref.name} is a directory`); }
        else out.push(...ref.value.split('\n'));
      }
    } else if (op === 'ECHO') {
      out.push(argRaw);
    } else if (op === 'COPY') {
      const src = this._fileRef(argRaw.trim().split(/\s+/)[0] || '');
      if (!src || src.value === undefined || typeof src.value === 'object') { ok = false; out.push(`File not found - ${f1}`); }
      else if (!f2) { ok = false; out.push('Syntax: COPY <source> <dest>'); }
      else {
        let parent = src.parent;
        let destName = f2;
        let destParts = this._splitPath(f2);
        const maybeDir = this._dirAt(destParts);
        if (maybeDir) {
          parent = maybeDir;
          destName = src.name;
        } else {
          destName = destParts[destParts.length - 1] || f2;
        }
        const existingKey = Object.keys(parent.node).find((k) => k.toUpperCase() === destName);
        parent.node[existingKey || destName] = src.value;
        out.push('        1 file(s) copied.');
      }
    } else if (op === 'REN') {
      const ref = this._fileRef(argRaw.trim().split(/\s+/)[0] || '');
      if (!ref || ref.value === undefined || typeof ref.value === 'object') { ok = false; out.push(`File not found - ${f1}`); }
      else if (!f2) { ok = false; out.push('Syntax: REN <old> <new>'); }
      else if (f2.includes('\\')) { ok = false; out.push('REN only renames within the same directory.'); }
      else {
        const clash = Object.keys(ref.parent.node).find((k) => k.toUpperCase() === f2 && k !== ref.key);
        if (clash) { ok = false; out.push('Duplicate file name or file not found'); }
        else {
          ref.parent.node[f2] = ref.value;
          delete ref.parent.node[ref.key];
          out.push(`Renamed ${ref.key} to ${f2}.`);
        }
      }
    } else if (op === 'DEL') {
      const ref = this._fileRef(argRaw.trim());
      if (!ref || ref.value === undefined) { ok = false; out.push(`File not found - ${argRaw.trim().toUpperCase()}`); }
      else if (typeof ref.value === 'object') { ok = false; out.push(`Access denied - ${ref.name} is a directory`); }
      else {
        delete ref.parent.node[ref.key];
        out.push(`Deleted ${ref.key}.`);
      }
    } else if (op === 'REBOOT') {
      this._fs = makeFs();
      this._cwd = [];
      this._dir = 'NOW:\\';
      this._lines = [...BOOT_LINES, '', 'Rebooting instance ... files restored.'];
      this._cmd = '';
      playSfx('score');
      this._focus();
      return;
    } else {
      ok = false;
      out.push(`Bad command or file name - ${raw}`);
    }

    this._lines = out.slice(-200);
    this._cmd = '';
    playSfx(ok ? 'blip' : 'hit');
    this._focus();
  }

  _run(e) {
    e.preventDefault();
    this._execRaw(this._cmd);
  }

  _focus() {
    this.updateComplete.then(() => {
      const input = this.querySelector('input');
      if (input) input.focus();
    });
  }

  _onKey(e) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this._history.length) return;
      if (this._histIdx === -1) this._histIdx = this._history.length - 1;
      else this._histIdx = Math.max(0, this._histIdx - 1);
      this._cmd = this._history[this._histIdx];
      this._setCaretEnd();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this._histIdx === -1) return;
      if (this._histIdx >= this._history.length - 1) { this._histIdx = -1; this._cmd = ''; }
      else { this._histIdx += 1; this._cmd = this._history[this._histIdx]; }
      this._setCaretEnd();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      this._complete();
    }
  }

  _setCaretEnd() {
    this.updateComplete.then(() => {
      const input = this.querySelector('input');
      if (input) { input.selectionStart = input.value.length; input.selectionEnd = input.value.length; }
    });
  }

  _complete() {
    const dir = this._dirAt(this._cwd);
    if (!dir) return;
    const token = (this._cmd.split(/\s+/).pop() || '').toUpperCase();
    const before = this._cmd.slice(0, Math.max(0, this._cmd.length - token.length));
    const names = this._entries(dir.node);
    const matches = names.filter((n) => n.toUpperCase().startsWith(token));
    if (matches.length === 1) {
      this._cmd = before + matches[0];
      this._setCaretEnd();
    } else if (matches.length > 1) {
      this._lines = [...this._lines, `${this._dir}> ${this._cmd}`, ...matches.map((m) => `  ${m}`)].slice(-200);
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    setMuted(this._muted);
  }

  updated() {
    const screen = this.querySelector('.screen');
    if (screen) screen.scrollTop = screen.scrollHeight;
  }

  render() {
    const chips = ['DIR', 'HELP', 'TYPE README.TXT', 'TYPE INCIDENT.TBL', 'CLS'];
    return html`
      <div style="max-width:580px;margin:0 auto;padding:14px;background:#000;color:#22c55e;border-radius:14px;border:1px solid #14532d;box-shadow:0 18px 40px rgba(0,0,0,.5), inset 0 0 60px rgba(34,197,94,.06);font-family:'Courier New',monospace;font-size:13px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid #14532d;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="width:9px;height:9px;border-radius:50%;background:#22c55e;box-shadow:0 0 8px #22c55e;"></span>
            <span style="font-weight:700;letter-spacing:1px;font-size:11px;color:#86efac;">DR-DOS 3.41 <span style="color:#166534;">·</span> NOW:\\</span>
          </div>
          <div style="display:flex;gap:4px;">
            <button aria-label="${this._muted ? 'Unmute' : 'Mute'} sound" title="${this._muted ? 'Unmute' : 'Mute'}" @click=${() => this._toggleMute()} style="padding:3px 7px;border-radius:5px;border:1px solid #14532d;background:#030712;color:#86efac;font-size:11px;cursor:pointer;font-family:inherit;">${this._muted ? '🔇' : '🔊'}</button>
            <button @click=${() => this._execRaw('REBOOT')} style="padding:3px 9px;border-radius:5px;border:1px solid #14532d;background:#030712;color:#86efac;font-size:11px;cursor:pointer;font-family:inherit;">Reboot</button>
          </div>
        </div>

        <div style="position:relative;background:#000;border-radius:8px;overflow:hidden;">
          <div @click=${() => this._focus()} class="screen" style="height:270px;overflow-y:auto;padding:10px 12px;white-space:pre-wrap;line-height:1.5;text-shadow:0 0 6px rgba(34,197,94,.45);background:radial-gradient(ellipse at center,#021a0b 0%,#000 75%);">
            ${this._lines.map((l) => html`<div>${l}</div>`)}
            <form @submit=${(e) => this._run(e)} style="display:flex;gap:6px;align-items:center;margin-top:2px;">
              <span style="color:#4ade80;white-space:nowrap;">${this._dir}&gt;</span>
              <input .value=${this._cmd}
                @input=${(e) => { this._cmd = e.target.value; this._histIdx = -1; }}
                @keydown=${(e) => this._onKey(e)}
                autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="DOS command"
                placeholder="_" style="flex:1;min-width:40px;background:#000;color:#22c55e;border:0;outline:none;font-family:inherit;font-size:13px;caret-color:#4ade80;text-shadow:0 0 6px rgba(34,197,94,.45);" />
            </form>
          </div>
          <div style="position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0px,rgba(0,0,0,.22) 1px,transparent 1px,transparent 3px);mix-blend-mode:multiply;"></div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:8px;">
          ${chips.map((c) => html`<button @click=${() => this._execRaw(c)} style="padding:3px 7px;border-radius:5px;border:1px solid #14532d;background:#020617;color:#86efac;font-size:10px;font-family:inherit;cursor:pointer;">${c}</button>`)}
        </div>
        <div style="font-size:10px;color:#166534;margin-top:7px;">↑/↓ history · Tab completes files · Enter runs · click screen to focus</div>
        <aiux-credit author="Tom Hauri" url="https://www.linkedin.com/posts/tom-hauri_thanks-nathan-firth-for-the-lux-game-challenge-ugcPost-7504486332585422848-vP91/"></aiux-credit>
      </div>
    `;
  }
}
