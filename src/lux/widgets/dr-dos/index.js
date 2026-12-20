import "../../components/credit-footer.js";
import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXWidgetElement, decorators } from '@servicenow/aiux/aiux-components-core';
const { name, description } = decorators;

@customElement('aiux-dr-dos')
@name('Dr Dos')
@description('1986 pure-black DOS terminal (NOW:\\>) with DIR, CD, TYPE, ECHO, REN, COPY, DEL.')
export default class DrDosWidget extends AIUXWidgetElement {
  static properties = {
    _lines: { type: Array, state: true },
    _cmd: { type: String, state: true },
    _dir: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._dir = 'NOW:\\';
    this._cmd = '';
    this._fs = {
      'README.TXT': 'DR-DOS 1986 ServiceNow Edition. Type HELP for commands.',
      'INCIDENT.TBL': 'INC0010001 | P1 | Email relay down\nINC0010002 | P2 | VPN timeout',
      'CHANGE.TBL': 'CHG0004012 | Standard | Patch MID Server',
    };
    this._lines = [
      'DR-DOS Version 3.41 (C) 1986 ServiceNow Edition',
      'Type HELP, DIR, TYPE INCIDENT.TBL, ECHO, COPY, REN, DEL, CLS',
    ];
  }

  _run(e) {
    e.preventDefault();
    const raw = this._cmd.trim();
    if (!raw) return;
    const out = [...this._lines, `${this._dir}> ${raw}`];
    const [opRaw, ...rest] = raw.split(/\s+/);
    const op = opRaw.toUpperCase();
    const arg = rest.join(' ');
    const f1 = (rest[0] || '').toUpperCase();
    const f2 = (rest[1] || '').toUpperCase();

    if (op === 'HELP') out.push('Commands: DIR, CD, TYPE <file>, ECHO <text>, COPY <a> <b>, REN <a> <b>, DEL <file>, CLS');
    else if (op === 'CLS') { this._lines = []; this._cmd = ''; return; }
    else if (op === 'DIR') {
      out.push(` Directory of ${this._dir}`);
      Object.entries(this._fs).forEach(([k, v]) => out.push(`  ${k.padEnd(16)} ${String(v.length).padStart(5)} bytes`));
    } else if (op === 'CD') {
      this._dir = !f1 || f1 === '\\' || f1 === '..' ? 'NOW:\\' : `NOW:\\${f1}`;
    } else if (op === 'TYPE') {
      out.push(this._fs[f1] || `File not found - ${f1}`);
    } else if (op === 'ECHO') {
      out.push(arg);
    } else if (op === 'COPY' && f1 && f2 && this._fs[f1]) {
      this._fs[f2] = this._fs[f1];
      out.push(`        1 file(s) copied.`);
    } else if (op === 'REN' && f1 && f2 && this._fs[f1]) {
      this._fs[f2] = this._fs[f1];
      delete this._fs[f1];
      out.push(`Renamed ${f1} to ${f2}.`);
    } else if (op === 'DEL' && f1 && this._fs[f1]) {
      delete this._fs[f1];
      out.push(`Deleted ${f1}.`);
    } else {
      out.push(`Bad command or file name: ${raw}`);
    }
    this._lines = out.slice(-14);
    this._cmd = '';
  }

  render() {
    return html`
      <div style="max-width:520px;margin:0 auto;padding:16px;background:#000;color:#22c55e;border-radius:12px;border:1px solid #14532d;font-family:'Courier New',monospace;font-size:13px;">
        <div style="min-height:210px;white-space:pre-wrap;line-height:1.45;margin-bottom:10px;">
          ${this._lines.map((l) => html`<div>${l}</div>`)}
        </div>
        <form @submit=${(e) => this._run(e)} style="display:flex;gap:6px;align-items:center;border-top:1px solid #14532d;padding-top:8px;">
          <span>${this._dir}&gt;</span>
          <input .value=${this._cmd} @input=${(e) => { this._cmd = e.target.value; }} placeholder="DIR" style="flex:1;background:#000;color:#22c55e;border:0;outline:none;font-family:inherit;font-size:13px;" />
          <button type="submit" style="padding:3px 10px;background:#14532d;color:#86efac;border:0;border-radius:4px;cursor:pointer;font-family:inherit;">Run</button>
        </form>
        <aiux-credit author="Tom Hauri" url="https://www.linkedin.com/posts/tom-hauri_thanks-nathan-firth-for-the-lux-game-challenge-ugcPost-7504486332585422848-vP91/"></aiux-credit>
      </div>
    `;
  }
}
