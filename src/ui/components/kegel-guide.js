/** How to do one pelvic floor exercise, what to avoid, and what training can achieve. */
import { HOW_IT_WORKS, KEGEL_TEXT, getMilestones, getProof } from '../../content/kegels.js';
import { openDialog } from '../dialog.js';
import { html } from '../html.js';
import { mistakes } from './guide.js';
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

export const milestones = (care) => html`
  ${care.aims?.includes('erect') && html`<p>${HOW_IT_WORKS}</p>`}
  <ol class="milestones">
    ${getMilestones(care).map(({ when, what }) => html`<li><b>${when}</b><span>${what}</span></li>`)}
  </ol>
  ${getProof(care).map((line) => html`<p class="small muted">${line}</p>`)}
`;
