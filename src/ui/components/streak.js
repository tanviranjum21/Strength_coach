import { WEEKDAYS, WEEKDAYS_FROM_MONDAY } from '../../content/options.js';
import { addDays, mondayOf, weekdayOf } from '../../domain/dates.js';
import { getFinishedSessions } from '../../domain/schedule.js';
import { getWorkoutStreak } from '../../domain/streak.js';
import { getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { navigate } from '../router.js';
import { icon } from './icons.js';

const flame = (isLit) => html`
  <svg class="flame ${isLit ? 'flame--lit' : ''}" viewBox="0 0 44 54" aria-hidden="true">
    <path
      class="flame__outer"
      d="M23 1c3 9 17 15 17 32a18 18 0 0 1-36 2c-.6-8 4-12 6-18 3 2 5 5 5 8C21 19 24 11 23 1z"
    />
    <path class="flame__inner" d="M23 26c1 5 8 8 8 15a9 9 0 0 1-18 0c0-4 3-6 4-9 2 1 3 2 3 4 2-3 3-6 3-10z" />
  </svg>
`;

/** @returns {'trained'|'missed'|'planned'|'rest day'} */
function getDayStatus(day, { trained, isPlanned }) {
  if (trained.has(day)) return 'trained';
  if (!isPlanned(day)) return 'rest day';
  const yesterday = addDays(today(), -1);
  const isTooLate = day < yesterday || (day === yesterday && trained.has(today()));
  if (!isTooLate) return 'planned';
  return trained.has(addDays(day, 1)) ? 'rest day' : 'missed';
}

function findNextPlannedDay(reminder, trainedToday) {
  let day = trainedToday ? addDays(today(), 1) : today();
  while (!reminder.days.includes(weekdayOf(day))) day = addDays(day, 1);
  return day;
}

function describeStreak(reminder, count, { trained, isPlanned }) {
  if (!reminder?.days?.length) return 'Pick your workout days to build a streak.';
  const trainedToday = trained.has(today());
  const yesterday = addDays(today(), -1);
  if (isPlanned(yesterday) && !trained.has(yesterday) && !trainedToday && count) {
    return 'You missed yesterday. Train today to keep your streak.';
  }
  const next = `Next is ${WEEKDAYS[weekdayOf(findNextPlannedDay(reminder, trainedToday))]} at ${reminder.time}.`;
  if (trainedToday) return `Done today. ${next}`;
  return isPlanned(today()) ? `Planned for today at ${reminder.time}.` : `Rest day. ${next}`;
}

export function streakPanel() {
  const { rem: reminder } = getProfile();
  const count = getWorkoutStreak(state.sessions, reminder);
  const trained = new Set(getFinishedSessions(state.sessions).map((session) => session.date));
  const hasDays = Boolean(reminder?.days?.length);
  const isPlanned = (day) => hasDays && day >= reminder.since && reminder.days.includes(weekdayOf(day));
  const context = { trained, isPlanned };
  const monday = mondayOf(today());
  return html`
    <section class="container section streak" aria-label="Your streak">
      <div class="streak__count">
        ${flame(count > 0)}
        <p><span class="figure">${count}</span> <b>workout streak</b></p>
      </div>
      <div>
        <ol class="streak__week">
          ${WEEKDAYS_FROM_MONDAY.map((weekday, i) => {
            const day = addDays(monday, i);
            const status = getDayStatus(day, context);
            return html`
              <li class="${day === today() ? 'is-today' : ''}">
                ${WEEKDAYS[weekday].slice(0, 3)}
                <span class="streak__day" data-status="${status}" role="img" aria-label="${status}">
                  ${status === 'trained' && icon('check')}
                </span>
              </li>
            `;
          })}
        </ol>
        <div class="cluster">
          <span>${describeStreak(reminder, count, context)}</span>
          <button
            type="button"
            class="button ${hasDays ? 'button--link' : 'button--primary'}"
            data-action="streak:choose-days"
          >
            ${hasDays ? 'Days and reminders' : 'Pick my days'}
          </button>
        </div>
      </div>
    </section>
  `;
}

onActions({ 'streak:choose-days': () => navigate('reminders') });
