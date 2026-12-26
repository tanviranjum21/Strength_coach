/** How to do one pelvic floor exercise, what to avoid, and what training can achieve. */
import { HOW_IT_WORKS, KEGEL_TEXT, getMilestones, getProof } from '../../content/kegels.js';
import { MILESTONE_DAYS } from '../../domain/kegels.js';
import { openDialog } from '../dialog.js';
import { html } from '../html.js';
import { mistakes } from './guide.js';
import { icon } from './icons.js';
import { kegelDemo, playGuideDemo } from './kegel-demo.js';

export function openKegelGuide(id, sex) {
  const { name, how, feel, helps, forMen, avoid } = KEGEL_TEXT[id];
  openDialog(
    html`
      <header class="dialog__header">
        <h2 id="dialog-title">${name}</h2>
        <button type="button" class="button" data-action="dialog:close">Close</button>
      </header>
      <div class="guide">
        ${kegelDemo(id, sex, { isGuide: true })}
        <div>
          <h3>How to do it</h3>
          <ol class="how-steps">
            ${how.map((line) => html`<li>${line}</li>`)}
          </ol>
          <p><b>You should feel:</b> ${feel}</p>
          <p><b>Good for:</b> ${helps} ${sex !== 'f' && forMen}</p>
          <h3>What to avoid</h3>
          ${mistakes(avoid)}
        </div>
      </div>
    `,
    { isWide: true },
  );
  playGuideDemo();
}

const formatTarget = (days) => `${days} days`;

/** One milestone: what to do, and what it gives. */
export const milestoneCard = ({ name, todo, result }) => html`
  <div>
    <b class="kegel-path__name">${name}</b>
    <p><b>Do this:</b> ${todo}</p>
    <p><b>You get:</b> ${result}</p>
  </div>
`;

/** @param {number} days Practised so far, to mark what was reached. */
export const milestones = (care, days = 0) => html`
  ${care.aims?.includes('erect') && html`<p>${HOW_IT_WORKS}</p>`}
  <ol class="kegel-path">
    ${getMilestones(care).map((milestone, i) => {
      const isReached = days >= MILESTONE_DAYS[i];
      return html`
        <li class="${isReached ? 'is-reached' : ''}">
          <span class="kegel-path__when"
            >${isReached ? icon('check') : ''}${formatTarget(MILESTONE_DAYS[i])}</span
          >
          ${milestoneCard(milestone)}
        </li>
      `;
    })}
  </ol>
  <p class="small muted">Only days with a round count. Results differ, and nobody can promise them.</p>
  ${getProof(care).map((line) => html`<p class="small muted">${line}</p>`)}
`;
