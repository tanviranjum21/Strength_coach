/** The full-screen moment at a milestone, or on the day a reward is earned. */
import { pluralize } from '../../content/format.js';
import { JOURNEY_TEXT } from '../../content/steps.js';
import { getMyReward, takeMoment } from '../../services/rewards.js';
import { closeDialog, openDialog } from '../dialog.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { navigate } from '../router.js';
import { shareBadge } from '../share-badge.js';
import { showToast } from '../toast.js';
import { badge } from './badge.js';

const FALLING = ['yellow', 'blue', 'white', 'green'];
const FALLING_COUNT = 16;

export const getBadgeName = (days) => JOURNEY_TEXT[days]?.[0] ?? `${days} days`;

/** Plates fall once behind the words. Each has its own place, size and start. */
export const fallingPlates = () => html`
  <div class="moment__plates" aria-hidden="true">
    ${Array.from(
      { length: FALLING_COUNT },
      (_, i) =>
        html`<i
          class="moment__plate"
          style="--x:${(i * 37) % 100}%;--size:${1 + ((i * 7) % 5) / 4}rem;--wait:${(i * 130) % 900}ms;--colour:var(--plate-${FALLING[i % FALLING.length]})"
        ></i>`,
    )}
  </div>
`;

function rewardLine(reward) {
  if (!reward) return null;
  return reward.isEarned
    ? html`<p class="moment__reward">You promised yourself: <b>${reward.name}</b>. You earned it.</p>`
    : html`<p>${pluralize(reward.left, 'more day')} until your reward: <b>${reward.name}</b>.</p>`;
}

/** @returns {boolean} Whether there was one. */
export function showMoment() {
  const days = takeMoment();
  if (!days) return false;
  const reward = getMyReward();
  openDialog(
    html`
      <div class="moment">
        ${fallingPlates()} ${badge(days)}
        <h2 id="dialog-title">${getBadgeName(days)}</h2>
        <p>${JOURNEY_TEXT[days]?.[1]}</p>
        ${rewardLine(reward)}
        <button
          type="button"
          class="button button--accent button--large"
          data-action="dialog:close"
          autofocus
        >
          Carry on
        </button>
        <div class="cluster moment__more">
          <button type="button" class="button button--link" data-action="badge:share" data-value="${days}">
            Share my badge
          </button>
          ${
            (!reward || reward.isEarned) &&
            html`<button type="button" class="button button--link" data-action="reward:pick">
              ${reward ? 'Pick my next reward' : 'Pick a reward to work towards'}
            </button>`
          }
        </div>
      </div>
    `,
    { kind: 'full' },
  );
  return true;
}

onActions({
  async 'badge:share'({ dataset }) {
    const days = Number(dataset.value);
    const result = await shareBadge(days, getBadgeName(days));
    if (result === 'saved') {
      closeDialog();
      showToast('Your badge is saved as a picture.');
    }
  },
  'reward:pick'() {
    closeDialog();
    navigate('journey');
    document.getElementById('reward')?.scrollIntoView();
  },
});
