/** The long view: the streak, this week, and a path of milestones that a break never takes back. */
import { pluralize } from '../../content/format.js';
import { describeWhys } from '../../content/start.js';
import { JOURNEY_TEXT } from '../../content/steps.js';
import { JOURNEY_DAYS, getWhys } from '../../domain/steps.js';
import { getProfile } from '../../services/selectors.js';
import { getDaysShownUp, getProgress } from '../../services/steps.js';
import { progressBar } from '../components/fields.js';
import { icon } from '../components/icons.js';
import { programmePlan } from '../components/programme.js';
import { streakPanel } from '../components/streak.js';
import { html } from '../html.js';

/** Shown ahead, so the path is never a wall. */
const AHEAD = 2;

function path(total) {
  const { next, share } = getProgress();
  const shown = JOURNEY_DAYS.filter((days, i) => days <= total || i < JOURNEY_DAYS.indexOf(next) + AHEAD);
  return html`
    <ol class="path">
      ${shown.map((days) => {
        const isReached = days <= total;
        const [name, words] = JOURNEY_TEXT[days];
        return html`
          <li class="path__stop" data-state="${isReached ? 'reached' : days === next ? 'next' : 'ahead'}">
            <span class="path__mark">${isReached ? icon('check') : days}</span>
            <div>
              <h3>${name}</h3>
              ${isReached && html`<p>${words}</p>`}
              ${
                days === next &&
                html`<p>${pluralize(days - total, 'day')} to go</p>
                  ${progressBar(share)}`
              }
            </div>
          </li>
        `;
      })}
    </ol>
  `;
}

export const journeyView = {
  tab: 'today',
  render() {
    const total = getDaysShownUp().size;
    const whys = getWhys(getProfile());
    return html`
      <section class="hero">
        <div class="container container--narrow section">
          <h1>${total ? `You showed up ${pluralize(total, 'day')}` : 'Your journey starts today'}</h1>
          <p class="lead">
            ${whys.length ? `All of it for ${describeWhys(whys)}.` : 'Every one of them counts.'} A break
            never takes a day away from you.
          </p>
        </div>
      </section>
      <div class="container--narrow today__rest">
        ${programmePlan()} ${streakPanel()}
        <section class="container section">
          <h2>Your path</h2>
          ${path(total)}
        </section>
      </div>
    `;
  },
};
