/** What to lift today, before the workout is started. */
import { formatNumber } from '../../content/format.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { adaptExercise } from '../../domain/health.js';
import { getNextTarget } from '../../domain/progression.js';
import { getCheckIn, planToday } from '../../services/check-in.js';
import { getProfile, getTrainee } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { html } from '../html.js';
import { fold } from './fold.js';
import { getNextUp } from './this-week.js';

function describeTarget({ sets, r, w }, { timed }, unit) {
  const work = `${sets} sets of ${r}${timed ? ' seconds' : ''}`;
  return w ? `${work}, ${formatNumber(w)} ${unit}` : work;
}

export function todaysWeights() {
  const next = getNextUp();
  if (!next) return null;
  const profile = getProfile();
  const { slots, ease } = planToday(next.index, { ...getCheckIn(), time: next.size.time });
  const rows = slots.map((slot) => ({
    exercise: adaptExercise(EXERCISE_BY_ID[slot.ex], profile, slot.reps),
    target: getNextTarget(getTrainee(), state.sessions, slot, ease),
  }));
  const weights = rows.map(({ target }) => target.w).filter(Boolean);
  const [least, most] = [Math.min(...weights), Math.max(...weights)];
  const range = least === most ? formatNumber(most) : `${formatNumber(least)} to ${formatNumber(most)}`;
  return fold({
    id: 'todays-weights',
    title: weights.length ? 'Your weights' : 'Your exercises',
    note: weights.length ? `${range} ${profile.unit}` : `${rows.length}`,
    body: html`
      <ul class="todays-weights">
        ${rows.map(
          ({ exercise, target }) => html`
            <li>
              <span>${exercise.name}</span>
              <b>${describeTarget(target, exercise, profile.unit)}</b>
            </li>
          `,
        )}
      </ul>
    `,
  });
}
