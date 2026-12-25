/** Milestones as earned plates, with the next one to work towards. */
import { MILESTONE_KINDS } from '../../content/milestones.js';
import { getMilestones } from '../../domain/milestones.js';
import { state } from '../../services/store.js';
import { html } from '../html.js';
import { progressBar } from './fields.js';

const COLOURS = ['black', 'green', 'yellow', 'blue', 'red'];
const MAX_SHOWN = 8;

const earnedPlate = (index) => html`
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <circle class="plate--${COLOURS[index % COLOURS.length]}" cx="20" cy="20" r="19" />
    <circle class="earned__ring" cx="20" cy="20" r="13" />
    <circle class="earned__hub" cx="20" cy="20" r="5" />
  </svg>
`;

export const milestoneList = () => html`
  <ul class="milestones">
    ${getMilestones(state.sessions).map(({ kind, count, passed, next, share }) => {
      const { title, describe, name } = MILESTONE_KINDS[kind];
      return html`
        <li>
          <div class="cluster cluster--apart">
            <h3>${title}</h3>
            <span class="milestones__count">${describe(count)}</span>
          </div>
          <div class="earned" role="img" aria-label="${passed.length} milestones passed">
            ${passed.slice(-MAX_SHOWN).map((_, i) => earnedPlate(i))}
            ${!passed.length && html`<span class="muted">Your first plate is waiting.</span>`}
          </div>
          ${next && progressBar(share)}
          <p class="small muted">${next ? `Next: ${name(next)}` : 'Every milestone passed. Remarkable.'}</p>
        </li>
      `;
    })}
  </ul>
`;
