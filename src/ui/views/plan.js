import { GOALS, SORE_AREAS } from '../../content/options.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { adaptExercise, needsGentlePlan } from '../../domain/health.js';
import { buildWeek, getSwapOptions } from '../../domain/schedule.js';
import { getProfile } from '../../services/selectors.js';
import { save } from '../../services/store.js';
import { selectOptions } from '../components/fields.js';
import { healthChanges, holdNotice } from '../components/health.js';
import { goalTargets } from '../components/plan-summary.js';
import { onChanges } from '../events.js';
import { formatList, formatReps } from '../../content/format.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

export const EQUIPMENT_SUMMARY = { g: 'full gym', d: 'dumbbells and a bench', b: 'body weight only' };

function describePlan({ eq, sore }) {
  const avoided = sore?.length
    ? `, avoiding heavy load on your ${formatList(sore.map((area) => SORE_AREAS[area].toLowerCase()))}`
    : '';
  return `Built for ${EQUIPMENT_SUMMARY[eq]}${avoided}. Do the workouts in order on any days you like, with a day between hard sessions when you can.`;
}

function slotDetails(slot, profile) {
  const exercise = adaptExercise(EXERCISE_BY_ID[slot.ex], profile);
  const options = getSwapOptions(slot.pat, profile);
  return html`
    <li>
      <div class="cluster cluster--apart">
        <b>${exercise.name}</b>
        <span>${slot.sets} × ${formatReps(exercise.reps, exercise.timed)}</span>
      </div>
      <p class="small muted">${exercise.muscles.join(', ')}. Rest ${slot.rest} s.</p>
      <details>
        <summary class="small">Form and swaps</summary>
        <p>${exercise.cue}</p>
        ${
          options.length > 1 &&
          html`
            <select
              id="plan-swap-${slot.key.replace(':', '-')}"
              data-change="plan:swap"
              data-key="${slot.key}"
              aria-label="Swap ${exercise.name}"
            >
              ${selectOptions(
                options.map(({ id, name }) => ({ value: id, label: name })),
                exercise.id,
              )}
            </select>
          `
        }
      </details>
    </li>
  `;
}

const howItWorks = (profile) => html`
  <section class="container section">
    <h2>How your targets move</h2>
    <div class="columns">
      <div>
        <h3>Add reps, then weight</h3>
        <p>
          You add a rep at the same weight until every set reaches the top of the range. Then the weight goes
          up and the reps start again.
        </p>
      </div>
      <div>
        <h3>Stop just short of failure</h3>
        <p>
          ${
            needsGentlePlan(profile)
              ? 'End every set with four or five good reps left, and breathe out on the hard part.'
              : 'End most sets with one to three good reps left. The last set of small exercises can go closer.'
          }
        </p>
      </div>
      <div>
        <h3>Back off on purpose</h3>
        <p>
          Two sessions below the range drop the weight by 10%.
          ${profile.level !== 'new' && 'After five steady weeks you get a lighter one.'}
        </p>
      </div>
    </div>
  </section>
`;

export const planView = {
  render() {
    const profile = getProfile();
    return html`
      <section class="container section">
        <div class="cluster cluster--apart">
          <h1>${profile.days} days a week</h1>
          <a class="button" href="#setup">Change setup</a>
        </div>
        <p class="lead">${describePlan(profile)}</p>
      </section>
      ${holdNotice(profile)}
      <section class="container section">
        <h2>Your goal: ${GOALS[profile.focus].name.toLowerCase()}</h2>
        ${goalTargets(profile)}
      </section>
      ${healthChanges(profile)}
      <section class="container section">
        <h2>Your workouts</h2>
        <div class="columns">
          ${buildWeek(profile).map(
            ({ name, slots }) => html`
              <article class="workout-column">
                <h3>${name}</h3>
                <ul class="list">
                  ${slots.map((slot) => slotDetails(slot, profile))}
                </ul>
              </article>
            `,
          )}
        </div>
      </section>
      ${howItWorks(profile)}
    `;
  },
};

onChanges({
  'plan:swap'({ id, value, dataset }) {
    const profile = getProfile();
    save('profile', { ...profile, swaps: { ...profile.swaps, [dataset.key]: value } });
    renderInPlace(id);
    showToast('Swapped in your plan.');
  },
});
