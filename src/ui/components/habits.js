/** Today's habits as five weight plates. Each fills up as it is logged. */
import { formatNumber } from '../../content/format.js';
import { GENTLE_MOVE_IDEAS, HABITS, MOVE_IDEAS } from '../../content/habits.js';
import { DAY_MS, parseDateKey } from '../../domain/dates.js';
import { HABIT_LIMITS, getDailyHabits } from '../../domain/habits.js';
import { getHoldReason, hasCondition, needsGentlePlan } from '../../domain/health.js';
import { countYogaMinutes } from '../../domain/practice.js';
import { getFinishedSessions } from '../../domain/schedule.js';
import { getProfile, getProteinTarget, today } from '../../services/selectors.js';
import { save, state } from '../../services/store.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';

const RADIUS = 43;
const AROUND = 2 * Math.PI * RADIUS;
const PROTEIN_STEPS = [10, 20, 30, 40];
const SLEEP_HOURS = [4, 5, 6, 7, 8, 9];

/** The daily step that a plate belongs to, where the names differ. */
const STEP_OF = { drinks: 'water' };

let chosen = null;
export const chooseHabit = (key) => (chosen = key);

export function getHabitsToday() {
  const isToday = ({ date }) => date === today();
  return getDailyHabits({
    day: state.days[today()],
    sessions: getFinishedSessions(state.sessions).filter(isToday),
    cardio: Object.values(state.cardio).filter(isToday),
    yogaMinutes: countYogaMinutes(state.practice, today()),
    proteinGoal: getProteinTarget(),
  });
}

const plate = ({ key, value, goal, share, isDone }, isChosen) => html`
  <button
    type="button"
    class="habit habit--${key} ${isDone ? 'is-done' : ''}"
    id="habit-${key}"
    data-action="habit:choose"
    data-value="${key}"
    aria-pressed="${isChosen ? 'true' : 'false'}"
    aria-label="${HABITS[key].name}: ${formatNumber(value)} of ${goal} ${HABITS[key].unit}"
  >
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle class="habit__track" cx="50" cy="50" r="${RADIUS}" />
      <circle
        class="habit__fill"
        cx="50"
        cy="50"
        r="${RADIUS}"
        stroke-dasharray="${share * AROUND} ${AROUND}"
        transform="rotate(-90 50 50)"
      />
      <circle class="habit__face" cx="50" cy="50" r="33" />
      <text class="habit__value" x="50" y="59">${formatNumber(value)}</text>
    </svg>
    <span>${HABITS[key].name}</span>
  </button>
`;

const logButton = (key, amount, label, isOff = false) => html`
  <button
    type="button"
    class="button button--compact"
    id="habit-${key}-${amount}"
    data-action="habit:add"
    data-name="${key}"
    data-value="${amount}"
    ${isOff ? 'disabled' : ''}
  >
    ${label}
  </button>
`;

const CONTROLS = {
  move: () => html`
    <button type="button" class="button button--primary" data-action="go:field" data-value="cardio">
      Log some movement
    </button>
  `,
  veg: ({ value }) => [logButton('veg', 1, 'Add a portion'), logButton('veg', -1, 'Take one off', !value)],
  protein: ({ value }) => [
    PROTEIN_STEPS.map((grams) => logButton('protein', grams, `+${grams} g`)),
    logButton('protein', -10, 'Take 10 off', !value),
  ],
  drinks: ({ value }) => [
    logButton('drinks', 1, 'Add a drink'),
    logButton('drinks', -1, 'Take one off', !value),
  ],
  sleep: ({ value }) =>
    SLEEP_HOURS.map(
      (hours) => html`
        <button
          type="button"
          class="segmented__option"
          id="habit-sleep-${hours}"
          data-action="habit:sleep"
          data-value="${hours}"
          aria-pressed="${value === hours ? 'true' : 'false'}"
        >
          ${hours === SLEEP_HOURS.at(-1) ? `${hours}+` : hours}
        </button>
      `,
    ),
};

function getHint(key, profile) {
  if (key === 'move') {
    const isGentle = needsGentlePlan(profile) || getHoldReason(profile);
    const ideas = isGentle ? GENTLE_MOVE_IDEAS : MOVE_IDEAS;
    return ideas[Math.round(parseDateKey(today()) / DAY_MS) % ideas.length];
  }
  // Some people with heart trouble are told to drink less, not more.
  if (key === 'drinks' && hasCondition(profile, 'heart')) {
    return 'If you have been told to limit fluids, follow that and leave this one out.';
  }
  return HABITS[key].hint;
}

function describeGoal({ key, value, goal, isDone }) {
  const { unit } = HABITS[key];
  const amount = `${formatNumber(value)} of ${goal}${unit && ` ${unit}`}`;
  return isDone ? `${amount}. Done for today.` : `${amount} today`;
}

export function habitPlates() {
  const habits = getHabitsToday();
  const profile = getProfile();
  const done = habits.filter(({ isDone }) => isDone).length;
  const current = habits.find(({ key }) => key === chosen);
  return html`
    <section class="container section" id="habits">
      <div class="cluster cluster--apart">
        <h2>Today’s plates</h2>
        <p class="habits__count">
          ${done === habits.length ? 'All five loaded. What a day.' : `${done} of ${habits.length} loaded`}
        </p>
      </div>
      <div class="habits" role="group" aria-label="Daily habits">
        ${habits.map((habit) => plate(habit, habit === current))}
      </div>
      ${
        current &&
        html`
          <div class="habit-panel" id="habit-panel">
            <h3>${HABITS[current.key].name}</h3>
            <p>${describeGoal(current)}</p>
            <div class="cluster">${CONTROLS[current.key](current)}</div>
            <p class="small muted">${getHint(current.key, profile)}</p>
          </div>
        `
      }
    </section>
  `;
}

/** Keeps the rest of the day's log, because all habits share one entry. */
function logToday(key, value) {
  const date = today();
  chosen = key;
  const day = state.days[date];
  // Logging something is showing up, whichever screen it happens on.
  const kept = value > (day?.[key] ?? 0) ? { ...day?.kept, [STEP_OF[key] ?? key]: true } : day?.kept;
  save(`days/${date}`, { ...day, date, [key]: value, ...(kept && { kept }) });
  renderInPlace();
}

onActions({
  /** A second tap closes the panel. */
  'habit:choose'({ dataset }) {
    chosen = chosen === dataset.value ? null : dataset.value;
    renderInPlace();
  },
  'habit:add'({ dataset: { name, value } }) {
    const now = state.days[today()]?.[name] ?? 0;
    logToday(name, Math.max(0, Math.min(HABIT_LIMITS[name], now + Number(value))));
  },
  'habit:sleep': ({ dataset }) => logToday('sleep', Number(dataset.value)),
});
