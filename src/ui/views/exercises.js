/** The exercise library: every exercise with its demo, and a way to add it to a workout. */
import { PLACES } from '../../content/check-in.js';
import { matchesSearch } from '../../domain/exercise-names.js';
import { EXERCISES, EXERCISE_BY_ID, MUSCLES } from '../../domain/exercises.js';
import { buildWeek, isUsable } from '../../domain/schedule.js';
import { addToPlan } from '../../services/plan.js';
import { getProfile } from '../../services/selectors.js';
import { demoThumbnail } from '../components/demo.js';
import { selectOptions } from '../components/fields.js';
import { openGuide } from '../components/guide.js';
import { closeDialog } from '../dialog.js';
import { onActions, onForms, onInputs } from '../events.js';
import { $, html } from '../html.js';
import { render } from '../router.js';
import { showToast } from '../toast.js';
import { getShownDay } from './plan.js';

const filters = { text: '', muscle: '', equipment: '' };

function findExercises() {
  return EXERCISES.filter(
    (exercise) =>
      matchesSearch(exercise, filters.text) &&
      (!filters.muscle || exercise.muscles.includes(filters.muscle)) &&
      (!filters.equipment || exercise.equipment === filters.equipment),
  );
}

function results() {
  const found = findExercises();
  return html`
    <p class="muted" role="status">
      ${found.length === 1 ? '1 exercise' : `${found.length || 'No'} exercises`}${!found.length && '. Try fewer filters.'}
    </p>
    <ul class="library">
      ${found.map(
        ({ id, name, muscles, equipment }) => html`
          <li>
            <button type="button" class="library__item" data-action="library:open" data-id="${id}">
              ${demoThumbnail(id)}
              <b>${name}</b>
              <span class="small">${muscles[0]}. ${PLACES[equipment]}.</span>
            </button>
          </li>
        `,
      )}
    </ul>
  `;
}

const filterField = (name, label, options) => html`
  <label class="field">
    ${label}
    <select name="${name}" id="library-${name}">
      ${selectOptions([{ value: '', label: 'Any' }, ...options], filters[name])}
    </select>
  </label>
`;

export const exercisesView = {
  tab: 'plan',
  render: () => html`
    <section class="container section">
      <h1>Exercises</h1>
      <p class="lead">Tap one to see it move, and the three mistakes to avoid.</p>
      <form class="library-filters" data-form="library" data-input="library:filter">
        <label class="field">
          Search
          <input type="search" name="text" id="library-text" value="${filters.text}" placeholder="Row" />
        </label>
        ${filterField(
          'muscle',
          'Muscle',
          MUSCLES.map((muscle) => ({ value: muscle, label: muscle })),
        )}
        ${filterField(
          'equipment',
          'Equipment',
          Object.entries(PLACES).map(([value, label]) => ({ value, label })),
        )}
      </form>
      <div id="library-results">${results()}</div>
    </section>
  `,
};

/** Offered only when the exercise suits this person's equipment and health. */
function addForm(id) {
  const profile = getProfile();
  if (!isUsable(EXERCISE_BY_ID[id], profile)) {
    return html`<p class="muted">
      Your plan leaves this one out, because of your equipment or your health answers.
    </p>`;
  }
  return html`
    <form class="field__row guide__add" data-form="library-add" data-id="${id}">
      <select name="day" id="library-day" aria-label="Workout">
        ${selectOptions(
          buildWeek(profile).map(({ name }, i) => ({ value: i, label: name })),
          getShownDay(),
        )}
      </select>
      <button class="button button--primary">Add to workout</button>
    </form>
  `;
}

onActions({ 'library:open': ({ dataset }) => openGuide(dataset.id, addForm(dataset.id)) });

onInputs({
  'library:filter'({ name, value }) {
    filters[name] = value;
    $('#library-results').innerHTML = results();
  },
});

onForms({
  library: () => {},
  'library-add'(form) {
    const day = Number(form.elements.day.value);
    const workout = buildWeek(getProfile())[day].name;
    const undo = addToPlan(day, form.dataset.id);
    closeDialog();
    if (!undo) return showToast(`${workout} already has this one.`);
    showToast(`Added to ${workout}.`, () => {
      undo();
      render();
    });
  },
});
