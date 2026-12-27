/** The days ahead: mark what is different, and the plan moves around it. */
import { LIFE } from '../../content/coach.js';
import { formatDay } from '../../content/format.js';
import { hasCondition } from '../../domain/health.js';
import { LIFE_KEYS, getWeekly } from '../../domain/life.js';
import { getCaloriesThisWeek } from '../../services/body.js';
import { getWeekDays, markDay } from '../../services/coach.js';
import { getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { getWeekLog } from '../../services/training.js';
import { selectOptions } from '../components/fields.js';
import { onChanges } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';

const OPTIONS = [
  { value: '', label: 'A usual day' },
  ...LIFE_KEYS.map((value) => ({ value, label: LIFE[value].name })),
];

const FASTING_ADVICE =
  'Ask your GP, pharmacist or diabetes team before you fast with diabetes, as some medicines can make blood sugar drop. Training is off on days you mark as fasting.';

function dayRow(date) {
  const life = state.days[date]?.life;
  const moved = Object.values(state.sessions).find(({ status, to }) => status === 'moved' && to === date);
  const hasDiabetes = life === 'fasting' && hasCondition(getProfile(), 't2');
  return html`
    <li class="week-day">
      <label for="life-${date}">
        <b>${date === today() ? 'Today' : formatDay(date)}</b>
      </label>
      <select id="life-${date}" name="${date}" data-change="week:mark">
        ${selectOptions(OPTIONS, life ?? '')}
      </select>
      ${moved && html`<p class="small">You finish ${moved.name} on this day.</p>`}
      ${life && html`<p class="small">${hasDiabetes ? FASTING_ADVICE : LIFE[life].effect}</p>`}
    </li>
  `;
}

export const weekView = {
  tab: 'today',
  render() {
    const { goal, dates } = getWeekLog();
    const kcal = getCaloriesThisWeek();
    const weekly = getWeekly(getProfile(), today());
    return html`
      <section class="hero">
        <div class="container container--narrow section">
          <h1>My week</h1>
          <p class="lead">
            Shifts, travel, a full house: mark the days that are different, and your training moves around
            them.
          </p>
        </div>
      </section>
      <div class="container--narrow today__rest">
        ${
          goal.total > 0 &&
          html`<section class="container section">
            <p class="lead" id="week-goal">
              ${Math.min(dates.length, goal.total)} of ${goal.total} training days this week.
              ${weekly?.isHalf && 'It is a lighter week, as we agreed.'}
            </p>
            ${
              kcal &&
              html`<p>About ${kcal} calories used in training so far. It is an estimate, and no target.</p>`
            }
          </section>`
        }
        <section class="container section">
          <ul class="week-days">
            ${getWeekDays().map(dayRow)}
          </ul>
          <p class="small muted">
            Marks are kept with your log and shown to nobody else. Leave out anything you would rather not
            store.
          </p>
          <p><a href="#today">Back to Today</a></p>
        </section>
      </div>
    `;
  },
};

onChanges({
  'week:mark'({ name, value, id }) {
    markDay(name, value);
    renderInPlace(id);
  },
});
