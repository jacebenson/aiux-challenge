import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXElement } from '@servicenow/aiux/aiux-components-core';

const BUILT_GAMES = [
  { num: 1, slug: 'release-run', title: 'Release Run (Snake A–Z)', author: 'Paweł Pietryka', desc: 'Collect all 26 ServiceNow releases A–Z with live glide.buildtag detection.' },
  { num: 2, slug: 'feud-now', title: 'FeudNow', author: 'Roger Poore', desc: 'Family Feud–style ServiceNow trivia board with Team One vs. Team Two.' },
  { num: 3, slug: 'breakout-8bit', title: 'Breakout 8-Bit', author: 'Kamil Teřl', desc: 'Classic 8-bit Arkanoid/Breakout with 5 rainbow brick rows.' },
  { num: 4, slug: 'rhythm-game', title: 'Rhythm Game', author: 'Leo Francia', desc: 'Taiko-style rhythm track with D/F (red) and J/K (blue) drum hits.' },
  { num: 5, slug: 'memory', title: 'Memory', author: 'Jace Benson', desc: 'Emoji card matching game with move counter.' },
  { num: 6, slug: 'galaxy-defender', title: 'Galaxy Defender', author: 'Leeon Passi', desc: 'Galaga-style vertical space shooter with alien formation.' },
  { num: 7, slug: 'night-shift', title: 'Night Shift', author: 'Feodor Venetsianov', desc: 'Mini-Doom 3D Canvas raycaster inside a dark data center.' },
  { num: 8, slug: 'tetris', title: 'Tetris', author: 'Martin Rudack', desc: 'Clean Horizon 10x20 Tetris with Score, Level, Lines & touch controls.' },
  { num: 9, slug: 'instance-down', title: 'INSTANCE//DOWN', author: 'Kyle Burns', desc: 'Vampire Survivors auto-shooter: on-call admin vs. P1 tickets.' },
  { num: 10, slug: 'portal-kombat', title: 'Portal Kombat', author: 'Leo Francia', desc: '2D fighter with 1P/2P toggle, health bars & special strikes.' },
];

@customElement('aiux-challenge-home-page')
export default class ChallengeHomePage extends AIUXElement {
  static styles = css`:host { display: block; }`;

  render() {
    return html`
      <div style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;color:#f3f4f6;">
        <div style="margin-bottom:20px;">
          <div style="font-size:12px;color:#38bdf8;font-weight:700;letter-spacing:.1em;text-transform:uppercase;">AIUX Game Challenge</div>
          <h1 style="margin:6px 0 4px;font-size:28px;color:#fff;">Playable Arcade (${BUILT_GAMES.length} Built)</h1>
          <p style="margin:0;color:#9ca3af;font-size:14px;">Every game is a standalone Lit 3 widget deployable via <code>jsn-aiux</code> to UI Pages &amp; Service Portal.</p>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;">
          ${BUILT_GAMES.map((g) => html`
            <a href="/?widget=${g.slug}" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;padding:16px;background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;text-decoration:none;color:inherit;">
              <div>
                <div style="font-size:12px;color:#9ca3af;margin-bottom:4px;">#${g.num} • by ${g.author}</div>
                <div style="font-size:17px;font-weight:700;color:#fff;margin-bottom:6px;">${g.title}</div>
                <div style="font-size:13px;color:#9ca3af;">${g.desc}</div>
              </div>
              <div style="font-size:13px;color:#38bdf8;font-weight:600;">Play →</div>
            </a>
          `)}
        </div>
      </div>
    `;
  }
}
