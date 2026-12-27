import { formatNumber } from '../../content/format.js';
import { html } from '../html.js';
import { guideButton } from './guide.js';

function targetText(target, exercise, unit) {
  const reps = `${target.sets} × ${target.r}${exercise.timed ? ' s' : ''}`;
  return target.w == null ? reps : `${reps} at ${formatNumber(target.w)} ${unit}`;
}

/** One planned exercise: its name, target and reason. */
export const exerciseRow = ({ exercise, target, unit, note = null }) => html`
  <li class="exercise-row exercise-row--pictured">
    ${guideButton(exercise.id)}
    <h3>${exercise.name}</h3>
    <span class="exercise-row__target">${targetText(target, exercise, unit)}</span>
    ${note && html`<p class="exercise-row__note">${note}</p>`}
    <p>${target.isStart && target.w ? 'Your first time, so a light start.' : target.why}</p>
  </li>
`;
