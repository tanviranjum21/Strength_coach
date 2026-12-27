/** When an exercise does not work out: the machine is taken, it is too hard, or it hurts. */
import { PAIN_ADVICE, getNeed } from '../../content/alternatives.js';
import { formatList, formatNumber, pluralize } from '../../content/format.js';
import { getAlternatives, getFewer, getLighter } from '../../domain/alternatives.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { openDialog } from '../dialog.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { demoThumbnail } from './demo.js';

const EASIER_SHOWN = 3;

/** @type {{ reason: 'busy'|'hard'|'pain', index: number, refused: Set<string>, seen: Set<string> }|null} */
let asking = null;
/** @type {{ getSession: () => object, getProfile: (session: object) => object, swap: Function, ease: Function, later: Function }} */
let workout;
export const setUpChanges = (handlers) => (workout = handlers);

const choice = (action, value, title, detail) => html`
  <button type="button" class="dialog__choice" data-action="${action}" data-value="${value}">
    <b>${title}</b><span>${detail}</span>
  </button>
`;

/** Right under what to do, so nobody has to look for a way out. */
export const problemButtons = (entry, index) => html`
  <p class="problems__title" id="problems-title-${index}">Something wrong? Change it:</p>
  <div class="problems" role="group" aria-labelledby="problems-title-${index}">
    ${[getNeed(entry.id) && ['busy', 'Not available'], ['hard', 'Too hard'], ['pain', 'It hurts']]
      .filter(Boolean)
      .map(
        ([reason, label]) => html`
          <button
            type="button"
            class="button"
            id="problem-${reason}-${index}"
            data-action="change:ask"
            data-value="${reason}"
            data-index="${index}"
          >
            ${label}
          </button>
        `,
      )}
  </div>
`;

const getEntry = () => workout.getSession().ex[asking.index];

function findAlternatives() {
  const session = workout.getSession();
  const taken = session.ex.map(({ id }) => id);
  return getAlternatives(getEntry().id, workout.getProfile(session), { taken, reason: asking.reason });
}

const describeMuscles = ({ muscles }) => formatList(muscles.map((muscle) => muscle.toLowerCase()));

/** Doing it at the end helps with a queue, and not with pain. */
const laterChoice = () =>
  asking.reason === 'busy' &&
  asking.index < workout.getSession().ex.length - 1 &&
  choice(
    'change:later',
    '',
    `Do ${EXERCISE_BY_ID[getEntry().id].name.toLowerCase()} at the end`,
    'It may be free by then.',
  );

/** One suggestion at a time, and the question about its machine before anything changes. */
function suggestion() {
  const { name } = EXERCISE_BY_ID[getEntry().id];
  const options = findAlternatives();
  const next = options.find(({ id }) => !asking.seen.has(id) && !asking.refused.has(getNeed(id)));
  const advice = asking.reason === 'pain' && html`<p class="notice small">${PAIN_ADVICE}</p>`;
  if (!next) {
    return html`
      <h2 id="dialog-title">${options.length ? 'That was the last one' : 'No good match today'}</h2>
      ${advice}
      <p>Nothing else fits in place of ${name.toLowerCase()}. Leave it out, and go on with the rest.</p>
      ${laterChoice()}
      ${options.length > 0 && choice('change:again', '', 'Show me them again', 'From the first one.')}
      <button type="button" class="button button--link" data-action="dialog:close">Close</button>
    `;
  }
  const need = getNeed(next.id);
  return html`
    <h2 id="dialog-title">Best alternative: ${next.name}</h2>
    ${advice}
    <div class="alternative">
      <span class="thumbnail">${demoThumbnail(next.id)}</span>
      <p>
        In place of ${name.toLowerCase()}. Works your ${describeMuscles(next)}.
        ${!need && html`<b>You need nothing for it.</b>`}
      </p>
    </div>
    ${need && html`<p class="lead" id="change-question">It needs ${need}. Can you use that now?</p>`}
    <button
      type="button"
      class="button button--primary button--large button--wide"
      data-action="change:use"
      data-value="${next.id}"
    >
      ${need ? 'Yes, use it' : 'Do this one'}
    </button>
    <button
      type="button"
      class="button button--large button--wide"
      data-action="change:next"
      data-value="${next.id}"
    >
      ${need ? 'No, show me another' : 'Show me another'}
    </button>
    ${laterChoice()}
    <button type="button" class="button button--link" data-action="change:all">See every option</button>
  `;
}

function easier() {
  const entry = getEntry();
  const { unit } = workout.getSession();
  const exercise = EXERCISE_BY_ID[entry.id];
  const { w, r } = entry.sets.find((set) => !set.done);
  const lighter = getLighter(w, exercise, unit);
  const fewer = getFewer(r, exercise);
  const measure = exercise.timed ? 'second' : 'rep';
  const easy = findAlternatives().slice(0, EASIER_SHOWN);
  return html`
    <h2 id="dialog-title">Let us make it easier</h2>
    <p>
      ${
        lighter || fewer || easy.length
          ? 'That is a good call, not giving up. Pick one:'
          : 'This is the gentlest one there is. Rest longer between sets, or leave it out today.'
      }
    </p>
    ${lighter && choice('change:ease', 'w', `Same exercise with ${formatNumber(lighter)} ${unit}`, `In place of ${formatNumber(w)} ${unit}.`)}
    ${fewer && choice('change:ease', 'r', `Only ${pluralize(fewer, measure)}`, `In place of ${r}, for the sets that are left.`)}
    ${easy.length > 0 && html`<h3>Or change the exercise</h3>`}
    ${easy.map(({ id, name }) =>
      choice('change:use', id, name, getNeed(id) ? `Needs ${getNeed(id)}.` : 'Needs nothing.'),
    )}
    <button type="button" class="button button--link" data-action="dialog:close">Keep it as it is</button>
  `;
}

const everyOption = () => html`
  <h2 id="dialog-title">Every option</h2>
  ${findAlternatives().map(({ id, name }) =>
    choice('change:use', id, name, getNeed(id) ? `Needs ${getNeed(id)}.` : 'Needs nothing.'),
  )}
  <button type="button" class="button button--link" data-action="change:back">Back</button>
`;

const show = (content) => {
  openDialog(content);
  // The next question starts at its top, also for somebody who scrolled.
  $('#dialog').scrollTop = 0;
};
const showNext = () => show(asking.reason === 'hard' ? easier() : suggestion());

onActions({
  'change:ask'({ dataset }) {
    const index = Number(dataset.index);
    const reason = dataset.value;
    // What is taken is taken for every exercise that needs it.
    const refused = reason === 'busy' ? [getNeed(workout.getSession().ex[index].id)] : [];
    asking = { reason, index, refused: new Set(refused), seen: new Set() };
    showNext();
  },
  'change:next'({ dataset: { value } }) {
    asking.seen.add(value);
    if (getNeed(value)) asking.refused.add(getNeed(value));
    showNext();
  },
  'change:again'() {
    asking.seen.clear();
    asking.refused.clear();
    showNext();
  },
  'change:all': () => show(everyOption()),
  'change:back': showNext,
  /** Too hard today is too hard next week as well. A queue or a bad day says nothing about the plan. */
  'change:use': ({ dataset }) =>
    workout.swap(asking.index, dataset.value, { isForToday: asking.reason !== 'hard' }),
  'change:ease': ({ dataset }) => workout.ease(asking.index, dataset.value),
  'change:later': () => workout.later(asking.index),
});
