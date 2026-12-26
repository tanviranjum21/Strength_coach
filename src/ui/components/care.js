/** The questions that fit yoga and pelvic floor training to one person, a few at a time. */
import {
  AIM_OPTIONS,
  SEXES,
  STAGE_NOTES,
  getAimOptions,
  getSignOptions,
  getStageOptions,
} from '../../content/practice.js';
import { getCare, saveCare } from '../../services/practice.js';
import { wantsKegels } from '../../domain/training.js';
import { getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { onActions, onForms } from '../events.js';
import { $, html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';
import { choices } from './fields.js';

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

const STEPS = [
  {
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
  },
  {
    title: 'Do any of these apply?',
    hint: 'They change what is safe for you. Choose none if nothing fits.',
    fields: ({ sex, stage, signs }) => html`
      ${choices('stage', getStageOptions(sex), stage, { large: true })}
      <p class="question"><b>And any of these?</b></p>
      ${choices('signs', getSignOptions(sex), signs, { type: 'checkbox', large: true })}
    `,
    read: (form) => ({ stage: form.get('stage') ?? 'none', signs: form.getAll('signs') }),
  },
  {
    title: () => (area === 'yoga' ? 'What do you want help with?' : 'What do you need them for?'),
    hint: () => (area === 'yoga' ? 'Choose as many as you like, or none.' : 'Choose at least one.'),
    fields: ({ sex, aims, agreed }) => html`
      ${choices('aims', AIM_OPTIONS[area](sex), aims, { type: 'checkbox', large: true })}
      <label class="consent">
        <input type="checkbox" id="care-agree" name="agree" value="1" ${agreed ? 'checked' : ''} />
        <span>
          I agree to this site keeping these answers to choose my sessions.
          <a href="privacy.html" target="_blank">How they are kept</a>
        </span>
      </label>
    `,
    // What was chosen on the other screen stays.
    read: (form, { aims }) => {
      const asked = AIM_OPTIONS[area]('x').map(({ value }) => value);
      const others = aims.filter((aim) => !asked.includes(aim));
      return { aims: [...others, ...form.getAll('aims')], agreed: form.has('agree') };
    },
    getError({ aims, agreed }) {
      const needs = AIM_OPTIONS.kegels('x').map(({ value }) => value);
      if (area === 'kegels' && !aims.some((aim) => needs.includes(aim))) return 'Choose at least one reason.';
      return agreed ? '' : 'Tick the box to agree, so we can use your answers.';
    },
  },
];

const KEGEL_INTRO =
  'Kegels train the muscles that hold your bladder and bowel. They answer a specific need, so they join your app only if you ask for them.';

function getHeading() {
  if (isEditing) return 'Change your answers';
  return area === 'yoga' ? 'Yoga made for you' : 'Do you need Kegels?';
}

const getText = (text) => (typeof text === 'function' ? text() : text);

export function careForm(askedBy) {
  if (area !== askedBy) {
    area = askedBy;
    answers = null;
    // The rest was answered for yoga, so only the reason is missing.
    step = getCare() && !isEditing ? STEPS.length - 1 : 0;
  }
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;
  return html`
    <section class="container container--narrow section">
      <h1 class="heading-large">${getHeading()}</h1>
      ${area === 'kegels' && isAskingAboutKegels() && html`<p class="lead">${KEGEL_INTRO}</p>`}
      ${(!getCare() || isEditing) && html`<p class="muted">Question ${step + 1} of ${STEPS.length}</p>`}
      <form class="setup" data-form="care" novalidate>
        <fieldset>
          <legend tabindex="-1" id="care-question">${getText(current.title)}</legend>
          <p class="muted">${getText(current.hint)}</p>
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
            ${isLast ? 'Show my exercises' : 'Next'}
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
  const note = STAGE_NOTES[getCare()?.stage];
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
    const next = { ...getAnswers(), ...STEPS[step].read(new FormData(form), getAnswers()) };
    const error = STEPS[step].getError?.(next);
    answers = next;
    if (error) return void ($('#care-error').textContent = error);
    if (step < STEPS.length - 1) return goToStep(step + 1);
    const { sex, stage, signs, aims } = next;
    saveCare({
      sex,
      // Somebody who switches version keeps no answer that no longer shows.
      stage: only(getStageOptions(sex), [stage])[0] ?? 'none',
      signs: only(getSignOptions(sex), signs),
      aims: only(getAimOptions(sex), aims),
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
