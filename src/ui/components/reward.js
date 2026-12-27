/** The reward somebody sets for themselves: choosing it, getting closer, and earning it. */
import { pluralize } from '../../content/format.js';
import { REWARD_IDEAS } from '../../content/rewards.js';
import { getMyReward, getMyRewardStops, removeReward, setReward } from '../../services/rewards.js';
import { onActions, onForms } from '../events.js';
import { $, html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';
import { choices, progressBar } from './fields.js';

let isChoosing = false;
addEventListener('hashchange', () => (isChoosing = false));

const rewardForm = () => {
  const stops = getMyRewardStops();
  return html`
    <form class="stack" data-form="reward">
      <div class="field">
        <label for="reward-name">What will you treat yourself to?</label>
        <input id="reward-name" name="name" maxlength="40" autocomplete="off" required />
      </div>
      <div class="cluster" role="group" aria-label="Ideas">
        ${REWARD_IDEAS.map(
          (idea) => html`<button type="button" class="idea" data-action="reward:idea">${idea}</button>`,
        )}
      </div>
      <fieldset>
        <legend>After how many finished days?</legend>
        ${choices(
          'at',
          stops.map((days) => ({ value: days, label: `${days} days` })),
          stops[0],
        )}
      </fieldset>
      <button class="button button--primary">Set my reward</button>
    </form>
  `;
};

export function rewardSection() {
  const reward = getMyReward();
  const canChange = reward && !isChoosing;
  return html`
    <section class="container section" id="reward">
      <h2>Your reward</h2>
      ${
        canChange
          ? html`
              <div class="cluster cluster--apart">
                <b>${reward.name}</b>
                <span>${reward.isEarned ? 'You earned it' : `${pluralize(reward.left, 'day')} to go`}</span>
              </div>
              ${progressBar(reward.share)}
              <p class="cluster">
                <button
                  type="button"
                  class="button ${reward.isEarned ? 'button--primary' : 'button--link'}"
                  data-action="reward:change"
                >
                  ${reward.isEarned ? 'Pick my next reward' : 'Change it'}
                </button>
                ${
                  !reward.isEarned &&
                  html`<button type="button" class="button button--link" data-action="reward:remove">
                    Remove it
                  </button>`
                }
              </p>
            `
          : rewardForm()
      }
    </section>
  `;
}

onActions({
  'reward:idea'({ textContent }) {
    const input = $('#reward-name');
    input.value = textContent.trim();
    input.focus();
  },
  'reward:change'() {
    isChoosing = true;
    renderInPlace('reward-name');
  },
  'reward:remove'() {
    const undo = removeReward();
    renderInPlace(null);
    showToast('Reward removed.', () => {
      undo();
      renderInPlace(null);
    });
  },
});

onForms({
  reward(form) {
    const name = form.elements.name.value.trim();
    if (!name) return showToast('Write down your reward first.');
    setReward({ name, at: Number(new FormData(form).get('at')) });
    isChoosing = false;
    renderInPlace(null);
    showToast(`${name} is waiting for you.`);
  },
});
