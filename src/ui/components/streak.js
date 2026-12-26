import { WEEKDAYS, WEEKDAYS_FROM_MONDAY } from '../../content/options.js';
import { addDays, mondayOf } from '../../domain/dates.js';
import { getKeptDays, getStreak } from '../../domain/streak.js';
import { getWeekGoal } from '../../domain/training.js';
import { getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { navigate } from '../router.js';
import { icon } from './icons.js';

export const flame = (isLit) => html`
  <svg class="flame ${isLit ? 'flame--lit' : ''}" viewBox="0 0 44 54" aria-hidden="true">
    <path
      class="flame__outer"
      d="M23 1c3 9 17 15 17 32a18 18 0 0 1-36 2c-.6-8 4-12 6-18 3 2 5 5 5 8C21 19 24 11 23 1z"
    />
    <path class="flame__inner" d="M23 26c1 5 8 8 8 15a9 9 0 0 1-18 0c0-4 3-6 4-9 2 1 3 2 3 4 2-3 3-6 3-10z" />
  </svg>
`;

/** Missing one day is fine, so a single gap reads as rest. */
function getDayStatus(day, kept) {
  if (kept.has(day)) return 'kept';
  if (day >= today()) return 'ahead';
  return 'off';
}

function describeStreak(count, kept) {
  if (!count) return 'One small step today starts it.';
  if (kept.has(today())) return 'Today is in. Miss a day and you are fine. Two in a row and it starts again.';
  return kept.has(addDays(today(), -1))
    ? 'Miss a day and you are fine. Two in a row and it starts again.'
    : 'You missed yesterday, and that is fine. One small step today keeps it.';
}

/** This week, a mark for each day somebody showed up. */
export function weekRow() {
  const kept = getKeptDays(state);
  const monday = mondayOf(today());
  return html`
    <ol class="streak__week" aria-label="This week">
      ${WEEKDAYS_FROM_MONDAY.map((weekday, i) => {
        const day = addDays(monday, i);
        const status = getDayStatus(day, kept);
        return html`
          <li class="${day === today() ? 'is-today' : ''}">
            ${WEEKDAYS[weekday].slice(0, 3)}
            <span class="streak__day" data-status="${status}" role="img" aria-label="${status}">
              ${status === 'kept' && icon('check')}
            </span>
          </li>
        `;
      })}
    </ol>
  `;
}

export function streakPanel() {
  const profile = getProfile();
  const { rem: reminder } = profile;
  const kept = getKeptDays(state);
  const count = getStreak(state, reminder, today());
  const isTraining = getWeekGoal(profile).total > 0;
  return html`
    <section class="container section streak" aria-label="Your streak">
      <div class="streak__count">
        ${flame(count > 0)}
        <p><span class="figure">${count}</span> <b>${count === 1 ? 'day' : 'days'} in a row</b></p>
      </div>
      <div>
        ${weekRow()}
        <p>${describeStreak(count, kept)}</p>
        ${
          isTraining &&
          html`<button
            type="button"
            class="button ${reminder?.days?.length ? 'button--link' : ''}"
            data-action="streak:choose-days"
          >
            ${reminder?.days?.length ? 'Days and reminders' : 'Pick my training days'}
          </button>`
        }
      </div>
    </section>
  `;
}

onActions({ 'streak:choose-days': () => navigate('reminders') });
