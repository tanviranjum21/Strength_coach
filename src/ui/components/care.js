/** The questions that fit yoga and pelvic floor training to one person, a few at a time. */
import {
  AIM_OPTIONS,
  SEXES,
  STAGE_NOTES,
  getAimOptions,
  getSignOptions,
  getStageOptions,
} from '../../content/practice.js';
import { AGE_OPTIONS, LEAK_OPTIONS, MORNING_OPTIONS, NOW_OPTIONS } from '../../content/kegels.js';
import { getCare, saveCare } from '../../services/practice.js';
import { wantsKegels } from '../../domain/training.js';
import { getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { onActions, onForms } from '../events.js';
import { $, html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';
import { choices, progressBar } from './fields.js';
import { kegelDemo } from './kegel-demo.js';
import { milestones } from './kegel-guide.js';

const NEW = { sex: null, stage: 'none', signs: [], aims: [] };
/** Which screen is asking: yoga or kegels. */
let area = 'yoga';
let isEditing = false;
let step = 0;
let answers = null;

const isAskingAboutKegels = () => !wantsKegels(getProfile(), state.practice);
export const isAskingCare = (forArea) =>
  !getCare() || isEditing || (forArea === 'kegels' && isAskingAboutKegels());

function editCare() {
  isEditing = true;
  step = 0;
  answers = null;
}

const getAnswers = () => (answers ??= { ...NEW, ...getCare() });
const only = (options, chosen) => chosen.filter((key) => options.some(({ value }) => value === key));

const agreeBox = ({ agreed }) => html`
  <label class="consent">
    <input type="checkbox" id="care-agree" name="agree" value="1" ${agreed ? 'checked' : ''} />
    <span>
      I agree to this site keeping these answers to choose my sessions.
      <a href="privacy.html" target="_blank">How they are kept</a>
    </span>
  </label>
`;
const getAgreeError = ({ agreed }) => (agreed ? '' : 'Tick the box to agree, so we can use your answers.');

const SEX_STEP = {
  title: 'Which version do you want?',
  hint: 'Bodies differ, so the programmes do too.',
  fields: ({ sex }) =>
    choices(
      'sex',
      Object.entries(SEXES).map(([value, { name, detail }]) => ({ value, label: name, detail })),
      sex,
      { large: true },
    ),
  read: (form) => ({ sex: form.get('sex') }),
  getError: ({ sex }) => (sex ? '' : 'Choose one to go on.'),
};

const SAFETY_STEP = {
  title: 'Do any of these apply?',
  hint: 'They change what is safe for you. Choose none if nothing fits.',
  fields: ({ sex, stage, signs }) => html`
    ${choices('stage', getStageOptions(sex), stage, { large: true })}
    <p class="question"><b>And any of these?</b></p>
    ${choices('signs', getSignOptions(sex), signs, { type: 'checkbox', large: true })}
  `,
  read: (form) => ({ stage: form.get('stage') ?? 'none', signs: form.getAll('signs') }),
};

// What was chosen on the other screen stays.
const readAims = (form, { aims }) => {
  const asked = AIM_OPTIONS[area]('x').map(({ value }) => value);
  return { aims: [...aims.filter((aim) => !asked.includes(aim)), ...form.getAll('aims')] };
};
const aimFields = ({ sex, aims }) =>
  choices('aims', AIM_OPTIONS[area](sex), aims, { type: 'checkbox', large: true });

const YOGA_STEPS = [
  SEX_STEP,
  SAFETY_STEP,
  {
    title: 'What do you want help with?',
    hint: 'Choose as many as you like, or none.',
    fields: (care) => html`${aimFields(care)} ${agreeBox(care)}`,
    read: (form, care) => ({ ...readAims(form, care), agreed: form.has('agree') }),
    getError: getAgreeError,
  },
];

/** One question with one answer. */
const pickStep = (key, title, hint, options, isAsked) => ({
  title,
  hint,
  isAsked,
  fields: (care) => choices(key, options, care[key], { large: true }),
  read: (form) => ({ [key]: form.get(key) }),
  getError: (care) => (care[key] ? '' : 'Choose one to go on.'),
});
const wantsErections = ({ aims }) => aims.includes('erect');

const KEGEL_STEPS = [
  SEX_STEP,
  pickStep(
    'age',
    'How old are you?',
    'This plan is for adults. Causes and advice change with age.',
    AGE_OPTIONS,
  ),
  {
    title: 'What do you need them for?',
    hint: 'Choose at least one.',
    fields: aimFields,
    read: readAims,
    getError({ sex, aims }) {
      const needs = AIM_OPTIONS.kegels(sex).map(({ value }) => value);
      return aims.some((aim) => needs.includes(aim)) ? '' : 'Choose at least one reason.';
    },
  },
  pickStep(
    'now',
    'What are your erections like now?',
    'Pick the closest. It decides what you train.',
    NOW_OPTIONS,
    wantsErections,
  ),
  pickStep(
    'morning',
    'Do you still wake up with erections?',
    'It is a clue to the cause.',
    MORNING_OPTIONS,
    wantsErections,
  ),
  {
    title: 'When do you leak?',
    hint: 'Choose all that fit.',
    isAsked: ({ aims }) => aims.includes('leaks'),
    fields: ({ leak }) => choices('leak', LEAK_OPTIONS, leak ?? [], { type: 'checkbox', large: true }),
    read: (form) => ({ leak: form.getAll('leak') }),
    getError: ({ leak }) => (leak?.length ? '' : 'Choose at least one.'),
  },
  {
    title: 'What you can achieve',
    hint: 'With a few minutes a day.',
    fields: (care) => html`
      ${kegelDemo('long', care.sex)} ${milestones(care)}
      <p>Results differ, and nobody can promise them. Starting early and practising daily helps most.</p>
    `,
    read: () => ({}),
  },
  {
    ...SAFETY_STEP,
    fields: (care) => html`${SAFETY_STEP.fields(care)} ${agreeBox(care)}`,
    read: (form) => ({ ...SAFETY_STEP.read(form), agreed: form.has('agree') }),
    getError: getAgreeError,
  },
];

const getSteps = () =>
  area === 'yoga' ? YOGA_STEPS : KEGEL_STEPS.filter(({ isAsked }) => !isAsked || isAsked(getAnswers()));

const KEGEL_INTRO =
  'Kegels train the muscles that hold your bladder and bowel. They answer a specific need, so they join your app only if you ask for them.';

function getHeading() {
  if (isEditing) return 'Change your answers';
  return area === 'yoga' ? 'Yoga made for you' : 'Do you need Kegels?';
}

export function careForm(askedBy) {
  if (area !== askedBy) {
    area = askedBy;
    answers = null;
    // Which version was answered for yoga already.
    step = getCare() && !isEditing ? 1 : 0;
  }
  const steps = getSteps();
  const current = steps[step];
  const isLast = step === steps.length - 1;
  return html`
    <section class="container container--narrow section">
      <h1 class="heading-large">${getHeading()}</h1>
      ${area === 'kegels' && isAskingAboutKegels() && step <= (getCare() ? 1 : 0) && html`<p class="lead">${KEGEL_INTRO}</p>`}
      <div class="care-progress">${progressBar((step + 1) / steps.length)}</div>
      <p class="muted">Step ${step + 1} of ${steps.length}</p>
      <form class="setup" data-form="care" novalidate>
        <fieldset>
          <legend tabindex="-1" id="care-question">${current.title}</legend>
          <p class="muted">${current.hint}</p>
          ${current.fields(getAnswers())}
          <p class="form-error" id="care-error" role="alert"></p>
        </fieldset>
        <div class="cluster">
          ${
            (step > 0 || isEditing) &&
            html`<button type="button" class="button button--large" data-action="care:back">
              ${step ? 'Back' : 'Cancel'}
            </button>`
          }
          <button class="button button--primary button--large">
            ${isLast ? (area === 'yoga' ? 'Show my yoga' : 'Show my plan') : 'Next'}
          </button>
          ${
            getCare() &&
            html`<button type="button" class="button button--link" data-action="care:erase">
              Erase my answers
            </button>`
          }
        </div>
      </form>
    </section>
  `;
}

/** Which version is on screen, and the way to change it. */
export const careSummary = () => html`
  <section class="container section">
    <p class="cluster cluster--apart small">
      <span class="muted">Showing: ${SEXES[getCare().sex].name.toLowerCase()}</span>
      <button type="button" class="button button--link" data-action="care:edit">Change my answers</button>
    </p>
  </section>
`;

/** What somebody's stage means for the whole app, not only for yoga. */
export function stageNotice() {
  const care = getCare();
  const note = care?.signs?.includes('numb') ? STAGE_NOTES.numb : STAGE_NOTES[care?.stage];
  return (
    note &&
    html`
      <section class="container section">
        <div class="panel" id="stage-note">
          <h2>${note.title}</h2>
          <p>${note.body}</p>
        </div>
      </section>
    `
  );
}

function goToStep(next) {
  step = next;
  render();
  window.scrollTo(0, 0);
  $('#care-question')?.focus({ preventScroll: true });
}

onForms({
  care(form) {
    const current = getSteps()[step];
    const next = { ...getAnswers(), ...current.read(new FormData(form), getAnswers()) };
    const error = current.getError?.(next);
    answers = next;
    if (error) return void ($('#care-error').textContent = error);
    if (step < getSteps().length - 1) return goToStep(step + 1);
    const { sex, stage, signs, age, now, morning, leak } = next;
    const aims = only(getAimOptions(sex), next.aims);
    saveCare({
      sex,
      age,
      ...(aims.includes('erect') && { now, morning }),
      ...(aims.includes('leaks') && { leak }),
      // Somebody who switches version keeps no answer that no longer shows.
      stage: only(getStageOptions(sex), [stage])[0] ?? 'none',
      signs: only(getSignOptions(sex), signs),
      aims,
      agreed: getCare()?.agreed ?? today(),
      kegels: area === 'kegels' ? true : getCare()?.kegels,
    });
    isEditing = false;
    step = 0;
    answers = null;
    navigate(area);
  },
});

onActions({
  'care:edit'() {
    editCare();
    render();
    window.scrollTo(0, 0);
  },
  'care:back'() {
    if (step) return goToStep(step - 1);
    isEditing = false;
    answers = null;
    render();
  },
  'care:erase'() {
    const undo = saveCare(null);
    editCare();
    isEditing = false;
    render();
    showToast('Your answers were erased.', () => {
      undo();
      render();
    });
  },
});
