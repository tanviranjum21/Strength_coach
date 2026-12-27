import { WEEKDAYS, WEEKDAYS_FROM_MONDAY } from '../../content/options.js';
import { pluralize } from '../../content/format.js';
import { addDays, mondayOf } from '../../domain/dates.js';
import { MOST_RESTS } from '../../domain/streak.js';
import { getWeekGoal } from '../../domain/training.js';
import { getProfile, today } from '../../services/selectors.js';
import { getFinishedDays, getMyStreakState } from '../../services/steps.js';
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
function getDayStatus(day, kept, used) {
  if (kept.has(day)) return 'kept';
  if (used.has(day)) return 'saved';
  if (day >= today()) return 'ahead';
  return 'off';
}

function describeStreak(count, kept) {
  if (!count) return 'Finish everything on today’s list and it begins.';
  if (kept.has(today())) return 'Today is finished. One day off is always fine.';
  return kept.has(addDays(today(), -1))
    ? 'A day counts once everything on its list is done.'
    : describeStakes();
}

/** What happens to the streak if today is not finished. */
export function describeStakes() {
  const { streak, saved } = getMyStreakState();
  const days = pluralize(streak, 'day');
  if (!streak) return 'A streak begins with a finished day.';
  if (getFinishedDays().has(addDays(today(), -1))) return `One day off is fine, and your ${days} stay.`;
  if (saved) return `Yesterday was off too, so a saved rest day would keep your ${days}.`;
  return `Yesterday was off too, so your ${days} end tonight unless today is finished.`;
}

/** Rest days earned with finished days. They are used by themselves. */
function restDays({ saved, untilNext }) {
  const next =
    saved === MOST_RESTS
      ? 'That is the most you can hold.'
      : `${pluralize(untilNext, 'more finished day')} to earn ${saved ? 'another' : 'one'}.`;
  return html`
    <div class="rest-days" id="rest-days">
      <span class="rest-days__marks" aria-hidden="true">
        ${Array.from(
          { length: MOST_RESTS },
          (_, i) => html`<i data-state="${i < saved ? 'saved' : 'empty'}">${icon('rest')}</i>`,
        )}
      </span>
      <p>
        <b>${pluralize(saved, 'saved rest day')}</b><br />
        Keeps your streak if you miss two days in a row. ${next}
      </p>
    </div>
  `;
}

const STATUS_NAMES = { kept: 'finished', saved: 'saved rest day used', ahead: 'to come', off: 'day off' };

/** This week, a mark for each day somebody showed up. */
export function weekRow() {
  const kept = getFinishedDays();
  const { used } = getMyStreakState();
  const monday = mondayOf(today());
  return html`
    <ol class="streak__week" aria-label="This week">
      ${WEEKDAYS_FROM_MONDAY.map((weekday, i) => {
        const day = addDays(monday, i);
        const status = getDayStatus(day, kept, used);
        return html`
          <li class="${day === today() ? 'is-today' : ''}">
            ${WEEKDAYS[weekday].slice(0, 3)}
            <span class="streak__day" data-status="${status}" role="img" aria-label="${STATUS_NAMES[status]}">
              ${status === 'kept' ? icon('check') : status === 'saved' && icon('rest')}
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
  const kept = getFinishedDays();
  const rest = getMyStreakState();
  const count = rest.streak;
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
        ${restDays(rest)}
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
