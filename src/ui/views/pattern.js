/** What gets in the way, what brings somebody back, and one change to try. */
import { COMEBACK_TEXT, REASON_TEXT, REASON_TIPS, SIZES } from '../../content/barriers.js';
import { pluralize } from '../../content/format.js';
import { WEEKDAYS } from '../../content/options.js';
import { FEWEST_REASONS } from '../../domain/barriers.js';
import { SIZE_KEYS } from '../../domain/sizes.js';
import { doesLift } from '../../domain/training.js';
import {
  forgetReasons,
  getMyPattern,
  isKeepingReasons,
  setAskWhy,
  setUsualSize,
} from '../../services/barriers.js';
import { getProfile } from '../../services/selectors.js';
import { progressBar, segmented } from '../components/fields.js';
import { onActions, onChanges } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

function getLead({ total }) {
  if (total >= FEWEST_REASONS)
    return 'This is not a list of failures. It shows what to change so it gets easier.';
  if (!isKeepingReasons())
    return 'When you tap Not today, you can say why in one tap. Tick “Remember my answers” there, and your pattern shows up here.';
  const left = FEWEST_REASONS - total;
  return `${left === 1 ? 'One more answer' : `${left} more answers`} and your pattern shows up here.`;
}

const reasonBars = ({ reasons, total }) => html`
  <ul class="reason-bars">
    ${reasons.map(
      ([key, count]) => html`
        <li>
          <span class="cluster cluster--apart">
            <b>${REASON_TEXT[key]}</b><span>${pluralize(count, 'time')}</span>
          </span>
          ${progressBar(count / total)}
        </li>
      `,
    )}
  </ul>
`;

function findings({ hardestDay, comeback }) {
  const lines = [
    hardestDay !== null && `${WEEKDAYS[hardestDay]} is the day training gets skipped most.`,
    comeback && `What usually gets you going again is ${COMEBACK_TEXT[comeback]}.`,
  ].filter(Boolean);
  return (
    lines.length > 0 &&
    html`<ul class="list">
      ${lines.map((line) => html`<li>${line}</li>`)}
    </ul>`
  );
}

function tip({ top }) {
  if (!top) return null;
  const [text, label, view] = REASON_TIPS[top];
  return html`
    <div class="panel" id="pattern-tip">
      <h2>One thing to try</h2>
      <p>${text}</p>
      ${label && html`<a class="button" href="#${view}">${label}</a>`}
    </div>
  `;
}

const sizeChoice = () => html`
  <section class="container section" id="usual-size">
    <h2>My usual workout size</h2>
    <p>It is only filled in for you. Every size is there every day.</p>
    ${segmented({
      id: 'size',
      action: 'pattern:size',
      options: [
        { value: 'auto', label: 'Suggest one' },
        ...SIZE_KEYS.map((value) => ({ value, label: SIZES[value] })),
      ],
      selected: getProfile().size ?? 'auto',
      label: 'My usual workout size',
    })}
  </section>
`;

export const patternView = {
  tab: 'today',
  render() {
    const pattern = getMyPattern();
    const hasPattern = pattern.total >= FEWEST_REASONS;
    return html`
      <section class="hero">
        <div class="container container--narrow section">
          <h1>What gets in my way</h1>
          <p class="lead">${getLead(pattern)}</p>
        </div>
      </section>
      <div class="container--narrow today__rest">
        ${
          hasPattern &&
          html`<section class="container section">
            <h2>The last 60 days</h2>
            ${reasonBars(pattern)} ${findings(pattern)} ${tip(pattern)}
          </section>`
        }
        ${doesLift(getProfile()) && sizeChoice()}
        <section class="container section">
          <h2>Your choice</h2>
          <label class="check-line">
            <input
              type="checkbox"
              id="ask-why"
              data-change="pattern:ask"
              ${getProfile().noReasons ? '' : 'checked'}
            />
            <span>Ask me why when I tap Not today</span>
          </label>
          ${
            isKeepingReasons() &&
            html`<button type="button" class="button button--link" data-action="pattern:forget">
              Erase my answers and stop keeping them
            </button>`
          }
          <p><a href="#today">Back to Today</a></p>
        </section>
      </div>
    `;
  },
};

onChanges({
  'pattern:ask'({ checked }) {
    setAskWhy(checked);
    showToast(checked ? 'I will ask.' : 'I will not ask any more.');
  },
});

onActions({
  'pattern:size'({ dataset }) {
    setUsualSize(dataset.value === 'auto' ? undefined : dataset.value);
    renderInPlace();
  },
  'pattern:forget'() {
    const undo = forgetReasons();
    renderInPlace(null);
    showToast('Erased.', () => {
      undo();
      renderInPlace();
    });
  },
});
