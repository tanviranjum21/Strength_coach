import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { adaptExercise } from '../../domain/health.js';
import { buildWeek } from '../../domain/schedule.js';
import { getCardioPlan, getFatLossMilestone, getFullCardioGoal } from '../../domain/targets.js';
import { getBodyUnit, getProteinTarget, getWeightsOldestFirst } from '../../services/selectors.js';
import { formatBodyWeight, formatReps } from '../../content/format.js';
import { html } from '../html.js';
import { progressBar } from './fields.js';
import { getConditions } from './health.js';

/** Big numbers with a few words each. */
export const figures = (items) => html`
  <dl class="figures">
    ${items.map(
      ([value, label]) =>
        html`<div>
          <dt>${label}</dt>
          <dd>${value}</dd>
        </div>`,
    )}
  </dl>
`;

export const weekOverview = (profile) => html`
  <div class="week-grid">
    ${buildWeek(profile).map(
      ({ name, slots }) => html`
        <article class="panel">
          <h3>${name}</h3>
          <ul class="week-grid__list">
            ${slots.map((slot) => {
              const exercise = adaptExercise(EXERCISE_BY_ID[slot.ex], profile, slot.reps);
              return html`
                <li>
                  <span>${exercise.name}</span>
                  <b>${slot.sets} × ${formatReps(exercise.reps, exercise.timed)}</b>
                </li>
              `;
            })}
          </ul>
        </article>
      `,
    )}
  </div>
`;

function describeMilestone(profile, cardioGoal, fatLoss) {
  switch (profile.focus) {
    case 'muscle':
      return `Finish ${profile.days * 4} workouts in your first month, and add a rep or a little weight whenever the plan asks.`;
    case 'fit':
      return `Reach ${cardioGoal} minutes of cardio four weeks in a row.`;
    case 'fat':
      if (profile.hideScales) return 'Hit your workouts four weeks in a row, and get stronger at one lift.';
      return fatLoss
        ? `Reach ${formatBodyWeight({ w: fatLoss.goal, unit: profile.unit }, getBodyUnit())}, which is 5% less than your first weigh-in. Half a kilo a week is a good pace. Skip this if you are not overweight.`
        : 'Log your weight to set a first milestone of 5%.';
    case 'health':
      return getConditions(profile).length
        ? 'Hit your week four times in a row, then go over your numbers with your GP.'
        : 'Hit your workouts and your cardio four weeks in a row.';
    default:
      return 'Hit your workouts and your cardio in the same week, four weeks in a row.';
  }
}

export function goalTargets(profile) {
  const cardio = getCardioPlan(profile);
  const protein = getProteinTarget();
  const fatLoss = !profile.hideScales && getFatLossMilestone(profile, getWeightsOldestFirst());
  const items = [
    [profile.days, 'workouts a week'],
    [cardio.goal, `minutes of cardio, such as ${cardio.sessions} × ${cardio.minutes}`],
  ];
  if (protein) items.push([`${protein} g`, 'protein a day']);
  return html`
    ${figures(items)}
    <div class="panel">
      <h3>Your first milestone</h3>
      <p class="lead">${describeMilestone(profile, cardio.goal, fatLoss)}</p>
      ${fatLoss && fatLoss.current < fatLoss.start && progressBar(fatLoss.progress)}
    </div>
    ${
      cardio.goal < getFullCardioGoal(profile) &&
      html`<p class="small muted">Cardio starts low and goes up by 20 minutes a week.</p>`
    }
  `;
}
