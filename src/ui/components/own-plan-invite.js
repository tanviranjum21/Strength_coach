/** The way to a week somebody builds themselves. Beginners get a quiet line, because the coach decides for them. */
import { getProfile } from '../../services/selectors.js';
import { html } from '../html.js';

export function ownPlanInvite({ isQuiet = false } = {}) {
  const hasOne = getProfile().myWeek?.days?.length > 0;
  const label = hasOne ? 'Open my own week' : 'Build my own plan';
  if (isQuiet) {
    return html`<p class="own-quiet">
      Know exactly what you want to do? <a href="#my-plan" id="own-plan-link">${label}</a>
    </p>`;
  }
  return html`
    <div class="panel own-card" id="own-plan-card">
      <div>
        <h2>Know what you are doing?</h2>
        <p>Pick your own days, exercises, sets and reps.</p>
      </div>
      <a class="button button--primary" href="#my-plan">${label}</a>
    </div>
  `;
}
