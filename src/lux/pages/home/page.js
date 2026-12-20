import { html, css } from 'lit';
import { customElement } from 'lit/decorators.js';
import { AIUXElement } from '@servicenow/aiux/aiux-components-core';

const BUILT_GAMES = [
  { num: 1, slug: 'release-run', title: 'Release Run (Snake A–Z)', author: 'Paweł Pietryka' },
  { num: 2, slug: 'feud-now', title: 'FeudNow', author: 'Roger Poore' },
  { num: 3, slug: 'breakout-8bit', title: 'Breakout 8-Bit', author: 'Kamil Teřl' },
  { num: 4, slug: 'rhythm-game', title: 'Rhythm Game', author: 'Leo Francia' },
  { num: 5, slug: 'memory', title: 'Memory', author: 'Jace Benson' },
  { num: 6, slug: 'galaxy-defender', title: 'Galaxy Defender', author: 'Leeon Passi' },
  { num: 7, slug: 'night-shift', title: 'Night Shift', author: 'Feodor Venetsianov' },
  { num: 8, slug: 'tetris', title: 'Tetris', author: 'Martin Rudack' },
  { num: 9, slug: 'instance-down', title: 'INSTANCE//DOWN', author: 'Kyle Burns' },
  { num: 10, slug: 'portal-kombat', title: 'Portal Kombat', author: 'Leo Francia' },
  { num: 11, slug: 'ticket-catcher', title: 'Ticket Catcher', author: 'Aleksandra Kovalchuk' },
  { num: 12, slug: 'flappy-now', title: 'Flappy Now', author: 'Travis Rogers' },
  { num: 13, slug: 'csdm-city', title: 'CSDM City', author: 'Feodor Venetsianov' },
  { num: 14, slug: 'nowcraft', title: 'NowCraft', author: 'Robert Sander' },
  { num: 15, slug: 'fruit-ninja', title: 'Fruit Ninja', author: 'Prathviraj B' },
  { num: 16, slug: 'instance-idle', title: 'Instance Idle', author: 'Roman Haas' },
  { num: 17, slug: 'dr-dos', title: 'Dr Dos', author: 'Tom Hauri' },
  { num: 18, slug: 'now-space', title: 'NowSpace', author: 'TUSHAR JAIN' },
  { num: 19, slug: 'now-platform-defender', title: 'Now Platform Defender', author: 'Gary Kenyon-Leigh' },
  { num: 20, slug: 'space-fighter', title: 'Space Fighter', author: 'Tushar Mishra' },
  { num: 21, slug: 'emulator-now', title: 'EmulatorNow', author: 'Nick Simonelli' },
  { num: 22, slug: 'ultimate-bladers', title: 'Ultimate Bladers', author: 'Anirban Roy' },
  { num: 23, slug: 'now-stalgia', title: 'NowStalgia', author: 'Deepak Ved Negi' },
  { num: 24, slug: 'data-center', title: 'Data Center (UpTime)', author: 'Roger Poore' },
  { num: 25, slug: 'abel-tutor-typing', title: 'Abel Tutor Teaches Typing', author: 'Brad Steinberg' },
  { num: 26, slug: 'now-expedition', title: 'Now Expedition', author: 'Mukul Garg' },
  { num: 27, slug: 'league-of-legends', title: 'League of Legends', author: 'Thibaut Deflandre' },
  { num: 28, slug: 'instance-city', title: 'Instance City', author: 'Maori Benhassine' },
  { num: 29, slug: 'lux-arcade', title: 'LUX Arcade', author: 'Krishan N.' },
  { num: 30, slug: 'backlog', title: 'Backlog', author: 'Douglas Borges' },
  { num: 31, slug: 'squirrel-scramble', title: 'Squirrel Scramble', author: 'Michael Herron' },
  { num: 32, slug: 'bomb-now', title: 'BombNow', author: 'Hely Gesler Pasqual' },
  { num: 33, slug: 'blast-radius', title: 'Blast Radius', author: 'Chrystal Maria' },
  { num: 34, slug: 'agent-control-tower', title: 'Agent Control Tower', author: 'Diego Beltrame' },
  { num: 35, slug: 'sla-breach', title: 'SLA Breach', author: 'Antonio Rodriguez Esquire' },
  { num: 36, slug: 'diwali-across-india', title: 'Diwali Across India', author: 'RAMPRIYA SUNDARAMOORTHY' },
  { num: 37, slug: 'timeline-hero', title: 'Timeline Visualization Hero', author: 'Scott Lathlean' },
  { num: 38, slug: 'voidstrike', title: 'Voidstrike', author: 'Skyler Martin' },
  { num: 39, slug: 'commet-run', title: 'Commet Run', author: 'Ceanna Adams' },
  { num: 40, slug: 'desktop-2004', title: 'Desktop 2004', author: 'Isaac Vicentini' },
  { num: 41, slug: 'battleship', title: 'Battleship', author: 'Pankaj Jadhav' },
  { num: 42, slug: 'operation-zero', title: 'Operation Zero', author: 'Gurjot Singh Joshi' },
  { num: 43, slug: 'sla-breach-tetris', title: 'SLA Breach Tetris', author: 'Pritika Singh' },
  { num: 44, slug: 'retro-arcade-sim', title: 'Retro Arcade Simulator', author: 'Nishant Kehar' },
  { num: 45, slug: 'hunter-assassin', title: 'Hunter Assassin', author: 'Kanam Ramu' },
  { num: 47, slug: 'canyon-run', title: 'Canyon Run 2.0', author: 'Riduan Zaini' },
  { num: 48, slug: 'stick-fighter', title: 'Stick Fighter', author: 'Deepak kumar Mishra' },
  { num: 49, slug: 'stride-runner', title: 'Stride-Runner', author: 'Christopher Burks' },
  { num: 50, slug: 'queue-defender', title: 'Queue Defender', author: 'Flavio Martinelli' },
  { num: 51, slug: 'kensei', title: 'Kensei', author: 'Yogesh Shinde' },
];

@customElement('aiux-challenge-home-page')
export default class ChallengeHomePage extends AIUXElement {
  static properties = {
    _search: { type: String, state: true },
  };
  static styles = css`:host { display: block; }`;

  constructor() {
    super();
    this._search = '';
  }

  _gameHref(slug) {
    const id = slug.replace(/-/g, '_');
    const override = { memory: 'memory_game', tetris: 'tetris_game' }[slug] || id;
    if (typeof window !== 'undefined') {
      const p = window.location.pathname || '';
      if (p.includes('$sp.do') || p.startsWith('/sp')) return `/$sp.do?id=${override}`;
      if (p.endsWith('.do')) return `/${override}.do`;
    }
    return `/?widget=${slug}`;
  }

  render() {
    const q = this._search.toLowerCase();
    const list = BUILT_GAMES.filter(
      (g) => !q || g.title.toLowerCase().includes(q) || g.author.toLowerCase().includes(q)
    );

    return html`
      <div style="background:#111827;min-height:100vh;padding:24px;font-family:system-ui,sans-serif;color:#f3f4f6;">
      <div style="max-width:1100px;margin:0 auto;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:14px;margin-bottom:20px;">
          <div>
            <div style="font-size:12px;color:#38bdf8;font-weight:700;letter-spacing:.1em;text-transform:uppercase;">AIUX Game Challenge</div>
            <h1 style="margin:6px 0 4px;font-size:28px;color:#fff;">Playable Arcade (${BUILT_GAMES.length} Games)</h1>
            <p style="margin:0;color:#9ca3af;font-size:14px;">Every game is a standalone Lit 3 widget deployable via <code>jsn-aiux</code> to UI Pages &amp; Service Portal.</p>
          </div>
          <input type="search" placeholder="Search 50 games or authors..." .value=${this._search} @input=${(e) => { this._search = e.target.value; }} style="padding:8px 12px;border:1px solid #333;border-radius:8px;background:#151515;color:#f3f4f6;font-size:14px;min-width:240px;" />
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;">
          ${list.map((g) => html`
            <a href="${this._gameHref(g.slug)}" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:14px 16px;background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;text-decoration:none;color:inherit;">
              <div>
                <div style="font-size:12px;color:#9ca3af;margin-bottom:4px;">#${g.num} • by ${g.author}</div>
                <div style="font-size:16px;font-weight:700;color:#fff;">${g.title}</div>
              </div>
              <div style="font-size:13px;color:#38bdf8;font-weight:600;">Play →</div>
            </a>
          `)}
        </div>
      </div>
      </div>
    `;
  }
}
