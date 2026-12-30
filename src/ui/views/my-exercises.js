/** Choosing the exercises for a day of somebody's own week, and adding one that is not in the library. */
import { formatList, pluralize } from '../../content/format.js';
import { PLACES } from '../../content/check-in.js';
import { WEEKDAYS } from '../../content/options.js';
import { KIT_TEXT, describeProblem } from '../../content/own-plan.js';
import { POSE_EXERCISES } from '../../content/pose-exercises.js';
import { matchesSearch } from '../../domain/exercise-names.js';
import { EXERCISES, EXERCISE_BY_ID, MUSCLES } from '../../domain/exercises.js';
import { needsGentlePlan } from '../../domain/health.js';
import {
  CUE_LENGTH,
  MOST_HELPERS,
  MOST_MADE,
  NAME_LENGTH,
  checkName,
  getKit,
  makeExercise,
  suggestMuscles,
} from '../../domain/own-exercise.js';
import { MOST_EXERCISES } from '../../domain/own-plan.js';
import { clearDrafts, getDraft, setDraft } from '../../services/drafts.js';
import { getDay, isOffered, setDay, toggleExercise } from '../../services/own-plan.js';
import { getMade, saveMade } from '../../services/plan.js';
import { getProfile } from '../../services/selectors.js';
import { choices, segmented, selectOptions } from '../components/fields.js';
import { guideButton } from '../components/guide.js';
import { icon } from '../components/icons.js';
import { onActions, onChanges, onForms, onInputs } from '../events.js';
import { $, $$, html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';
import { getOpenDay } from './my-plan.js';

const YOGA = 'yoga';
const MINE = 'mine';
const filters = { text: '', group: '', kit: '' };

const getAll = () => [...getMade().toReversed(), ...EXERCISES, ...POSE_EXERCISES].filter(isOffered);

function findExercises() {
  const isInGroup = ({ pattern, muscles, made }) => {
    if (!filters.group) return true;
    if (filters.group === MINE) return made;
    if (filters.group === YOGA) return pattern === YOGA;
    return pattern !== YOGA && muscles.includes(filters.group);
  };
  return getAll().filter(
    (exercise) =>
      matchesSearch(exercise, filters.text) &&
      isInGroup(exercise) &&
      (!filters.kit || exercise.equipment === filters.kit),
  );
}

const isPicked = (id) => getDay(getOpenDay()).slots.some(({ ex }) => ex === id);

const describe = ({ pattern, muscles }) =>
  `${pattern === YOGA ? 'Yoga. ' : ''}${formatList(muscles.map((muscle, i) => (i ? muscle.toLowerCase() : muscle)))}`;

const pickRow = (exercise) => html`
  <li class="pick">
    ${guideButton(exercise.id)}
    <button
      type="button"
      class="pick__choose"
      id="pick-${exercise.id}"
      data-action="own:pick"
      data-id="${exercise.id}"
      aria-pressed="${isPicked(exercise.id) ? 'true' : 'false'}"
    >
      <span><b>${exercise.name}</b><small>${describe(exercise)}</small></span>
      <span class="pick__mark">${icon('plus')}${icon('check')}</span>
    </button>
    ${
      exercise.made &&
      html`<button type="button" class="button button--link" data-action="own:edit" data-id="${exercise.id}">
        Change or delete ${exercise.name}
      </button>`
    }
  </li>
`;

function results() {
  const found = findExercises();
  const text = filters.text.trim();
  return html`
    <p class="muted" role="status">
      ${found.length ? pluralize(found.length, 'exercise') : filters.group === MINE ? 'You have not added any yet.' : 'Nothing found.'}
    </p>
    <ul class="picks">
      ${found.map(pickRow)}
    </ul>
    <div class="panel own-missing">
      <h2>Not in the list?</h2>
      <button
        type="button"
        class="button ${found.length ? '' : 'button--primary'}"
        id="own-make"
        data-action="own:make"
      >
        ${text && !found.length ? `Add “${text.slice(0, NAME_LENGTH.most)}” as my own` : 'Add my own exercise'}
      </button>
    </div>
  `;
}

const pickCount = () => {
  const count = getDay(getOpenDay()).slots.length;
  return count ? `Done, ${pluralize(count, 'exercise')}` : 'Done';
};

export const myPlanAddView = {
  tab: 'plan',
  render: () => html`
    <section class="container container--narrow section own">
      <a href="#my-plan-day">${WEEKDAYS[getOpenDay()]}</a>
      <h1>Pick your exercises</h1>
      <form class="own-filters" data-form="own-search">
        <label class="visually-hidden" for="own-search">Search</label>
        <input
          type="search"
          id="own-search"
          data-input="own:search"
          autocomplete="off"
          placeholder="Search, such as row or chest"
          value="${filters.text}"
        />
        <label class="visually-hidden" for="own-kit">Equipment</label>
        <select id="own-kit" data-change="own:kit">
          ${selectOptions(
            [
              { value: '', label: 'Any equipment' },
              ...Object.entries(PLACES).map(([value, label]) => ({ value, label })),
            ],
            filters.kit,
          )}
        </select>
      </form>
      <div class="own-groups">
        ${segmented({
          id: 'own-group',
          action: 'own:group',
          options: [
            { value: '', label: 'All' },
            ...MUSCLES.map((muscle) => ({ value: muscle, label: muscle })),
            { value: YOGA, label: 'Yoga' },
            { value: MINE, label: 'My own' },
          ],
          selected: filters.group,
          label: 'Muscle',
        })}
      </div>
      <div id="own-results">${results()}</div>
    </section>
    <div class="own-bar">
      <a class="button button--primary button--large button--wide" id="own-picked" href="#my-plan-day">
        ${pickCount()}
      </a>
    </div>
  `,
  // The chosen muscle may be out of sight in its row.
  mount: () => $('.own-groups [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }),
};

/* Adding one that is not in the library. */

const FORM = 'my-exercise';
const RANGES = {
  reps: { low: 8, high: 12, sets: 3, rest: 90 },
  time: { low: 30, high: 60, sets: 3, rest: 45 },
};
const NEW = { name: '', cue: '', muscle: '', helpers: [], kit: '', measure: 'reps', ...RANGES.reps };
const getAnswers = () => ({ ...NEW, ...getDraft(FORM) });
const keepAnswers = (changes) => setDraft(FORM, { ...getAnswers(), ...changes });

/** Only muscles that go with the name, so a wrong one cannot be picked by accident. */
function muscleFields({ name, muscle, helpers }) {
  const suited = suggestMuscles(name);
  const main = suited.length ? suited : MUSCLES;
  const chosen = main.includes(muscle) ? muscle : suited[0];
  const toChoices = (muscles) => muscles.map((value) => ({ value, label: value }));
  return html`
    <fieldset>
      <legend>Works most</legend>
      ${choices('muscle', toChoices(main), chosen ?? '')}
      <p class="form-error" id="own-error-muscle" role="alert"></p>
    </fieldset>
    <fieldset>
      <legend>Also works</legend>
      <p class="small muted">If any, up to ${MOST_HELPERS}.</p>
      ${choices('helpers', toChoices(MUSCLES.filter((other) => other !== chosen)), helpers, { type: 'checkbox' })}
    </fieldset>
  `;
}

const numberField = (name, label, value) => html`
  <label class="field">
    ${label}
    <input id="own-${name}" name="${name}" inputmode="numeric" autocomplete="off" value="${value}" />
  </label>
`;

export const myExerciseView = {
  tab: 'plan',
  render() {
    const answers = getAnswers();
    const { id, name, cue, kit, measure } = answers;
    const isTimed = measure === 'time';
    return html`
      <section class="container container--narrow section own">
        <a href="#my-plan-add">All exercises</a>
        <h1>${id ? 'Change my exercise' : 'Add my own exercise'}</h1>
        <form
          class="own-form"
          data-form="own-exercise"
          data-input="own:answer"
          data-change="own:answered"
          novalidate
        >
          <div>
            <label class="field">
              Name
              <input
                id="own-exercise-name"
                name="name"
                autocomplete="off"
                maxlength="${NAME_LENGTH.most}"
                placeholder="Close grip press"
                value="${name}"
                aria-describedby="own-error-name"
              />
            </label>
            <div class="form-error" id="own-error-name" role="alert"></div>
          </div>
          <div id="own-muscles">${muscleFields(answers)}</div>
          <fieldset>
            <legend>What you use</legend>
            ${choices(
              'kit',
              Object.entries(KIT_TEXT).map(([value, label]) => ({ value, label })),
              kit,
            )}
            <p class="form-error" id="own-error-kit" role="alert"></p>
          </fieldset>
          ${
            !needsGentlePlan(getProfile()) &&
            html`<fieldset>
              <legend>You count</legend>
              ${choices(
                'measure',
                [
                  { value: 'reps', label: 'Reps' },
                  { value: 'time', label: 'Seconds' },
                ],
                measure,
              )}
            </fieldset>`
          }
          <div>
            <div class="own-numbers">
              ${numberField('low', isTimed ? 'Shortest, in seconds' : 'Fewest reps', answers.low)}
              ${numberField('high', isTimed ? 'Longest, in seconds' : 'Most reps', answers.high)}
              ${!id && numberField('sets', 'Sets', answers.sets)}
              ${!id && numberField('rest', 'Rest, in seconds', answers.rest)}
            </div>
            <p class="form-error" id="own-error-numbers" role="alert"></p>
          </div>
          <div>
            <label class="field">
              How it is done
              <textarea id="own-cue" name="cue" rows="3" maxlength="${CUE_LENGTH}">${cue}</textarea>
            </label>
            <p class="small muted">You may leave this empty. You will see it during your workout.</p>
            <p class="form-error" id="own-error-cue" role="alert"></p>
          </div>
          <button class="button button--primary button--large button--wide">
            ${id ? 'Save' : `Add to ${WEEKDAYS[getOpenDay()]}`}
          </button>
          ${
            id &&
            html`<button type="button" class="button button--link" data-action="own:delete" data-id="${id}">
              Delete this exercise
            </button>`
          }
        </form>
      </section>
    `;
  },
};

const ERROR_PLACES = { reps: 'numbers', sets: 'numbers', rest: 'numbers' };

function showProblem(problem) {
  const place = $(`#own-error-${ERROR_PLACES[problem.field] ?? problem.field}`);
  place.innerHTML = html`
    ${describeProblem(problem)}
    ${
      problem.same &&
      html`<button type="button" class="button" data-action="own:use-same" data-id="${problem.same.id}">
        Use ${problem.same.name}
      </button>`
    }
  `;
  return place;
}

const clearProblems = () => $$('.own-form .form-error').forEach((place) => (place.innerHTML = ''));

function readForm(form) {
  const data = new FormData(form);
  const before = getAnswers();
  const read = (name) => (data.has(name) ? String(data.get(name)) : before[name]);
  return {
    ...before,
    ...Object.fromEntries(
      ['name', 'cue', 'muscle', 'kit', 'measure', 'low', 'high', 'sets', 'rest'].map((name) => [
        name,
        read(name),
      ]),
    ),
    helpers: data.getAll('helpers'),
  };
}

const createOwnId = () => `own-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;

/** Opens the form with a name already typed, or with an exercise to change. */
function openForm(answers) {
  setDraft(FORM, { ...NEW, ...answers });
  navigate('my-exercise');
}

onActions({
  'own:group'({ dataset }) {
    filters.group = dataset.value;
    renderInPlace(`own-group-${dataset.value}`);
  },
  'own:pick'(button) {
    const undo = toggleExercise(getOpenDay(), button.dataset.id);
    if (!undo) return showToast(`${MOST_EXERCISES} exercises is the most for one day.`);
    button.setAttribute('aria-pressed', String(isPicked(button.dataset.id)));
    $('#own-picked').textContent = pickCount();
  },
  'own:make'() {
    if (getMade().filter(({ isGone }) => !isGone).length >= MOST_MADE) {
      return showToast(`You have ${MOST_MADE} of your own. Delete one first.`);
    }
    const text = findExercises().length ? '' : filters.text.trim();
    openForm({ name: text.slice(0, NAME_LENGTH.most) });
  },
  'own:edit'({ dataset }) {
    const exercise = EXERCISE_BY_ID[dataset.id];
    const [muscle, ...helpers] = exercise.muscles;
    const [low, high] = exercise.reps;
    const { id, name, cue, timed } = exercise;
    openForm({
      id,
      name,
      cue,
      muscle,
      helpers,
      kit: getKit(exercise),
      measure: timed ? 'time' : 'reps',
      low,
      high,
    });
  },
  'own:delete'({ dataset }) {
    const { id } = dataset;
    const undo = saveMade({ ...EXERCISE_BY_ID[id], isGone: true });
    clearDrafts(FORM);
    navigate('my-plan-add');
    showToast('Deleted. Workouts you did with it stay.', () => {
      undo();
      renderInPlace();
    });
  },
  'own:use-same'({ dataset: { id } }) {
    clearDrafts(FORM);
    if (!isPicked(id)) toggleExercise(getOpenDay(), id);
    navigate('my-plan-day');
    showToast(`${EXERCISE_BY_ID[id].name} added.`);
  },
});

onInputs({
  'own:search'({ value }) {
    filters.text = value;
    $('#own-results').innerHTML = results();
  },
  'own:answer'(input) {
    const form = input.closest('form');
    input.closest('div:has(> .form-error), fieldset')?.querySelector('.form-error')?.replaceChildren();
    keepAnswers(readForm(form));
    if (input.name === 'name') {
      // A new name can mean other muscles, so an earlier choice goes with the old name.
      keepAnswers({ muscle: '' });
      $('#own-muscles').innerHTML = muscleFields(getAnswers());
    }
    if (input.name === 'muscle') {
      $('#own-muscles').innerHTML = muscleFields(getAnswers());
      document.getElementById(input.id).focus({ preventScroll: true });
    }
    if (input.name === 'measure') {
      keepAnswers(RANGES[input.value]);
      renderInPlace(input.id);
    }
    if (input.name === 'helpers' && getAnswers().helpers.length > MOST_HELPERS) {
      input.checked = false;
      keepAnswers(readForm(form));
      showToast(`Pick up to ${MOST_HELPERS}.`);
    }
  },
});

onChanges({
  'own:kit'({ value }) {
    filters.kit = value;
    $('#own-results').innerHTML = results();
  },
  /** Says at once when a name will not do. What is missing further down can wait. */
  'own:answered'(input) {
    if (input.name !== 'name' || !input.value.trim()) return;
    const { id, name, cue } = getAnswers();
    const problem = checkName(name, cue, getUsable(), id);
    if (problem) showProblem(problem);
  },
});

const getUsable = () => getMade().filter(({ isGone }) => !isGone);

onForms({
  'own-search': () => $('#own-search').blur(),
  'own-exercise'(form) {
    clearProblems();
    const answers = readForm(form);
    keepAnswers(answers);
    const toNumber = (text) => (/^\s*\d+\s*$/.test(text) ? Number(text) : NaN);
    const { exercise, slot, problem } = makeExercise(
      {
        ...answers,
        timed: answers.measure === 'time',
        ...Object.fromEntries(['low', 'high', 'sets', 'rest'].map((name) => [name, toNumber(answers[name])])),
      },
      answers.id ?? createOwnId(),
      getUsable(),
    );
    if (problem) {
      showProblem(problem).scrollIntoView({ block: 'center' });
      return;
    }
    saveMade(exercise);
    clearDrafts(FORM);
    filters.text = '';
    if (answers.id) {
      navigate('my-plan-add');
      return showToast('Saved.');
    }
    const wd = getOpenDay();
    const { slots } = getDay(wd);
    if (slots.length < MOST_EXERCISES) setDay(wd, { slots: [...slots, { ex: exercise.id, ...slot }] });
    navigate('my-plan-day');
    showToast(`${exercise.name} added.`);
  },
});
