import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXElement } from '@servicenow/aiux/aiux-components-core';

@customElement('aiux-credit')
export class AiuxCredit extends AIUXElement {
  static properties = {
    author: { type: String },
    url: { type: String },
  };
  render() {
    return html`
      <div style="margin-top:14px;padding-top:10px;border-top:1px solid rgba(148,163,184,.2);text-align:center;font-size:12px;color:#94a3b8;">
        Inspired by <strong style="color:inherit;">${this.author}</strong> from
        <a href="${this.url}" target="_blank" rel="noopener" style="color:#38bdf8;text-decoration:none;">original LinkedIn post →</a>
      </div>
    `;
  }
}
