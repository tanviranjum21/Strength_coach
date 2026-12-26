/** Setup: one question at a time for a new plan, or everything on one page when changing it. */
import { CONDITIONS } from '../../content/conditions.js';
import { EQUIPMENT, GOALS, LEVELS, SORE_AREAS } from '../../content/options.js';
import { getHoldReason, needsGentlePlan } from '../../domain/health.js';
import { doesLift, doesYoga, getYogaDayOptions, getYogaDays } from '../../domain/training.js';
import { clearDrafts, getDraft, setDraft } from '../../services/drafts.js';
import { getName, getProfile, today } from '../../services/selectors.js';
import { save, userId } from '../../services/store.js';
import { barbell } from '../components/barbell.js';
import { bodyWeightFields, readBodyWeight } from '../components/body-weight.js';
import { choices } from '../components/fields.js';
import { icon } from '../components/icons.js';
import { TRAINING_OPTIONS } from '../components/training-choice.js';
import { onActions, onForms, onInputs } from '../events.js';
import { $, $$, html } from '../html.js';
import { navigate, render, renderInPlace } from '../router.js';
import { NO_CONDITION } from './welcome.js';

const DEFAULTS = {
  train: 'mix',
  level: 'new',
  days: 3,
  eq: 'g',
  focus: 'both',
  unit: 'kg',
  sore: [],
  health: [],
};
const SAFETY_ANSWERS = ['sym', 'heart', 'bp', 'meds'];
/** Which extra question each condition brings. */
const FOLLOW_UPS = { heart: 'heart', bp: 'bp', t2: 'meds' };

const toOptions = (record) => Object.entries(record).map(([value, label]) => ({ value, label }));
const toDetailedOptions = (record) =>
  Object.entries(record).map(([value, { name, detail }]) => ({ value, label: name, detail }));

const QUESTIONS = {
  sym: {
    text: 'In the last month, have you had chest pain, fainted, or been breathless at rest or with light effort?',
    options: [
      { value: 'no', label: 'No' },
      { value: 'yes', label: 'Yes' },
    ],
  },
  heart: {
    text: 'Has your GP or heart team said this kind of exercise is fine for you?',
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'Not yet' },
    ],
  },
  bp: {
    text: 'What was your last blood pressure reading?',
    options: [
      { value: 'ok', label: 'Below 160 over 100', detail: 'Both numbers are lower' },
      { value: 'high', label: '160 over 100 or higher', detail: 'Either number counts' },
      { value: 'dk', label: 'I do not know' },
    ],
  },
  meds: {
    text: 'Do you use insulin, or tablets that can cause low blood sugar?',
    options: [
      { value: 'yes', label: 'Yes', detail: 'Gliclazide is one example' },
      { value: 'no', label: 'No' },
      { value: 'dk', label: 'Not sure' },
    ],
  },
};

const getAskedQuestions = (health) => [
  'sym',
  ...Object.keys(FOLLOW_UPS)
    .filter((condition) => health.includes(condition))
    .map((condition) => FOLLOW_UPS[condition]),
];

function healthFields({ health, none, agree }) {
  const options = [
    { value: 'none', label: html`${icon('check')}${NO_CONDITION}` },
    ...Object.entries(CONDITIONS).map(([value, { name }]) => ({ value, label: html`${icon(value)}${name}` })),
  ];
  const selected = health.length ? health : none ? 'none' : [];
  return html`
    ${choices('health', options, selected, { type: 'checkbox', large: true })}
    ${
      health.length > 0 &&
      html`
        <label class="consent">
          <input type="checkbox" id="agree" name="agree" value="1" ${agree ? 'checked' : ''} />
          <span>
            I agree to this site keeping my health answers to shape my plan.
            <a href="privacy.html" target="_blank">How they are kept</a>
          </span>
        </label>
      `
    }
  `;
}

const safetyFields = ({ health, check = {} }) =>
  getAskedQuestions(health).map(
    (key) => html`
      <div class="question" role="group" aria-label="${QUESTIONS[key].text}">
        <p><b>${QUESTIONS[key].text}</b></p>
        ${choices(key, QUESTIONS[key].options, check[key] || '')}
      </div>
    `,
  );

const yogaDays = (answers, title) => html`
  <p class="${doesLift(answers) ? 'question' : ''}"><b>${title}</b></p>
  ${choices(
    'yogaDays',
    getYogaDayOptions(answers).map((days) => ({ value: days, label: days === 7 ? 'Every day' : days })),
    getYogaDays(answers),
  )}
  ${doesLift(answers) && html`<p class="small muted">On the days between, while your muscles recover.</p>`}
`;

function weekFields(answers) {
  const isGentle = needsGentlePlan(answers);
  if (!doesLift(answers)) return yogaDays(answers, 'Days you want to do yoga');
  const dayOptions = (isGentle ? [2, 3] : [2, 3, 4, 5]).map((days) => ({ value: days, label: days }));
  return html`
    <p><b>${doesYoga(answers) ? 'Days you can lift' : 'Days you can train'}</b></p>
    ${choices('days', dayOptions, isGentle ? Math.min(3, answers.days) : answers.days)}
    ${
      isGentle &&
      html`<p class="small muted">Two or three days suits your health answers. Cardio fits on the others.</p>`
    }
    <p class="question"><b>What you can train with</b></p>
    ${choices('eq', toOptions(EQUIPMENT), answers.eq)}
    ${doesYoga(answers) && yogaDays(answers, 'Days with yoga')}
  `;
}

function personFields({ train, name, unit, body, weight, pounds }) {
  const isNew = !getProfile();
  const bodyUnit = body ?? unit;
  const bodyUnits = { kg: 'kg', st: 'stones and pounds', ...(bodyUnit === 'lb' && { lb: 'lb' }) };
  return html`
    <label class="field field--short">
      First name
      <input
        id="setup-name"
        name="name"
        autocomplete="given-name"
        maxlength="40"
        value="${name ?? getName()}"
      />
    </label>
    <p class="question"><b>Your body weight in</b></p>
    ${choices('body', toOptions(bodyUnits), bodyUnit)}
    ${
      isNew &&
      html`
        <div class="cluster question">
          ${bodyWeightFields('setup-weight', bodyUnit, { weight, pounds, hint: 'Your weight' })}
        </div>
        <p class="small muted">Used for your protein target. You can leave it empty.</p>
      `
    }
    ${
      doesLift({ train }) &&
      html`
        <p class="question"><b>Gym weights in</b></p>
        ${choices('unit', toOptions({ kg: 'kg', lb: 'lb' }), unit)}
        <p class="small muted">Most UK gyms use kg. ${!isNew && 'Past lifts are converted if you switch.'}</p>
      `
    }
  `;
}

/** @type {{ id: string, title: string, hint?: string, fields: Function, getError?: Function, isLifting?: boolean }[]} */
const STEPS = [
  {
    id: 'train',
    title: 'What do you want to train?',
    hint: 'The app shows only what you choose. Kegels are separate: add them from the menu if you need them.',
    fields: ({ train }) => choices('train', TRAINING_OPTIONS, train, { large: true }),
  },
  {
    id: 'goal',
    isLifting: true,
    title: 'What is your main goal?',
    hint: 'It sets how much you lift and how much cardio you get. You can change it later.',
    fields: ({ focus }) => {
      const options = toDetailedOptions(GOALS).map((option) => ({
        ...option,
        label: html`${icon(option.value)}${option.label}`,
      }));
      return choices('focus', options, focus, { large: true });
    },
  },
  {
    id: 'health',
    title: 'Do any of these apply to you?',
    hint: 'Choose all that fit and your plan changes to suit them. If none do, choose the first one and carry on.',
    fields: healthFields,
    getError({ health, none, agree }) {
      if (!health.length && !none) return `Choose any that apply, or “${NO_CONDITION}”.`;
      return health.length && !agree ? 'Tick the box to agree, so we can use your answers.' : '';
    },
  },
  {
    id: 'safety',
    title: 'A quick safety check',
    hint: 'Honest answers keep you safe. They only affect your plan.',
    fields: safetyFields,
    getError: ({ health, check }) =>
      getAskedQuestions(health).every((key) => check[key]) ? '' : 'Answer each question to go on.',
  },
  {
    id: 'level',
    isLifting: true,
    title: 'How long have you trained with weights?',
    fields: ({ level }) => choices('level', toDetailedOptions(LEVELS), level, { large: true }),
  },
  { id: 'week', title: 'What does your week allow?', fields: weekFields },
  {
    id: 'sore',
    title: 'Anything sore to work around?',
    hint: 'We leave out exercises that load it heavily. Skip this if nothing hurts.',
    fields: ({ sore }) => choices('sore', toOptions(SORE_AREAS), sore, { type: 'checkbox', large: true }),
  },
  {
    id: 'you',
    title: 'About you',
    fields: personFields,
    getError: ({ weight, pounds, body }) =>
      (weight?.trim() || pounds?.trim()) && !readBodyWeight({ weight, pounds }, body)
        ? 'That weight does not look right. Check it, or leave it empty.'
        : '',
  },
];

const getSteps = (answers) => STEPS.filter(({ isLifting }) => !isLifting || doesLift(answers));
const getStep = () => Math.min(getDraft('step') || 0, getSteps(getAnswers()).length - 1);

function getAnswers() {
  const profile = getProfile();
  const saved = profile && {
    ...profile,
    none: !profile.health?.length,
    agree: Boolean(profile.health?.length),
  };
  return { ...DEFAULTS, ...saved, ...getDraft('setup') };
}

function readForm() {
  const form = new FormData($('[data-form=setup]'));
  const health = form.getAll('health');
  // Questions that are not on screen keep the answer they had.
  const before = getAnswers();
  const check = Object.fromEntries(
    SAFETY_ANSWERS.map((key) => [key, form.get(key)]).filter(([, value]) => value),
  );
  return {
    name: form.get('name').trim(),
    level: form.get('level'),
    train: form.get('train'),
    days: Number(form.get('days') ?? before.days),
    yogaDays: Number(form.get('yogaDays') ?? before.yogaDays ?? 0),
    eq: form.get('eq') ?? before.eq,
    focus: form.get('focus'),
    unit: form.get('unit') ?? before.unit,
    body: form.get('body'),
    weight: form.get('weight') ?? undefined,
    pounds: form.get('pounds') ?? undefined,
    sore: form.getAll('sore'),
    health: health.filter((value) => value !== 'none'),
    none: health.includes('none'),
    agree: form.has('agree'),
    check,
  };
}

const fieldset = (step, answers, isHidden) => html`
  <fieldset id="step-${step.id}" ${isHidden ? 'hidden' : ''}>
    <legend tabindex="-1">${step.title}</legend>
    ${step.hint && html`<p class="muted">${step.hint}</p>`} ${step.fields(answers)}
    <p class="form-error" id="error-${step.id}" role="alert"></p>
  </fieldset>
`;

const changeForm = (answers) => html`
  <section class="container section">
    <h1>Change your setup</h1>
    <p class="lead">Your logged workouts stay as they are.</p>
    <form class="setup setup--all" data-form="setup" data-input="setup:answer" novalidate>
      ${STEPS.map((step) => fieldset(step, answers, !getSteps(answers).includes(step)))}
      <div class="cluster">
        <button class="button button--primary button--large">Save changes</button>
        <a class="button button--link" href="#today">Cancel</a>
      </div>
    </form>
  </section>
`;

let isMovingForward = false;

const guidedForm = (answers, current, steps = getSteps(answers)) => html`
  <div class="hero setup-progress">
    <div class="container setup-progress__row">
      <p>
        <b>Step ${current + 1} of ${steps.length}</b><br />
        ${current ? 'One plate for each step done.' : 'Each step adds a plate.'}
      </p>
      ${barbell(current, steps.length, { animate: isMovingForward ? 'last' : null })}
    </div>
  </div>
  <section class="container section">
    <form class="setup" data-form="setup" data-input="setup:answer" novalidate>
      ${STEPS.map((step) => fieldset(step, answers, step !== steps[current]))}
      <div class="cluster">
        <button type="button" class="button button--large" data-action="setup:back">Back</button>
        <button class="button button--primary button--large">
          ${current === steps.length - 1 ? 'Show my plan' : 'Next'}
        </button>
      </div>
    </form>
  </section>
`;

export const setupView = {
  tab: 'plan',
  render: () => (getProfile() ? changeForm(getAnswers()) : guidedForm(getAnswers(), getStep())),
};

function goToStep(step) {
  if (step < 0) {
    if (!userId) navigate('welcome');
    return;
  }
  isMovingForward = step > getStep();
  setDraft('step', step);
  render();
  isMovingForward = false;
  window.scrollTo(0, 0);
  $(`#step-${getSteps(getAnswers())[step].id} legend`).focus({ preventScroll: true });
}

function showError(step, message) {
  const error = $(`#error-${step.id}`);
  error.textContent = message;
  error.scrollIntoView({ block: 'center' });
}

function saveProfile({ none: _none, agree: _agree, weight, pounds, ...answers }) {
  const previous = getProfile();
  const date = today();
  const check = answers.health.length ? answers.check : { sym: answers.check.sym };
  // A high reading still counts when setup did not ask about blood pressure.
  if (!check.bp && previous?.check?.bp === 'high') check.bp = 'high';
  const next = { ...answers, yogaDays: getYogaDays(answers), check };
  // Changes made by hand only make sense while the week keeps its shape.
  const keepsChanges =
    previous &&
    previous.eq === next.eq &&
    previous.days === next.days &&
    String(previous.sore) === String(next.sore) &&
    needsGentlePlan(previous) === needsGentlePlan(next);

  const bodyWeight = readBodyWeight({ weight, pounds }, next.body);
  if (bodyWeight) save(`weights/${date}`, { date, ...bodyWeight });
  clearDrafts('setup', 'step');
  save('profile', {
    ...previous,
    ...next,
    // Read by supabase/reminders.sql, so no one on hold is told to train.
    hold: getHoldReason(next) !== null,
    agreed: next.health.length ? previous?.agreed || date : null,
    swaps: keepsChanges ? previous.swaps || {} : {},
    edits: keepsChanges ? previous.edits : undefined,
    since: previous?.since || date,
  });
  if (!doesLift(next)) navigate(getHoldReason(next) ? 'today' : 'yoga');
  else navigate(previous ? 'plan' : 'ready');
}

onActions({
  'setup:back'() {
    setDraft('setup', readForm());
    goToStep(getStep() - 1);
  },
});

onForms({
  setup() {
    const answers = readForm();
    const isChanging = Boolean(getProfile());
    $$('.form-error').forEach((error) => (error.textContent = ''));
    const steps = getSteps(answers);
    const visibleSteps = isChanging ? steps : [steps[getStep()]];
    const invalid = visibleSteps.find((step) => step.getError?.(answers));
    if (invalid) return showError(invalid, invalid.getError(answers));

    setDraft('setup', answers);
    if (!isChanging && getStep() < steps.length - 1) return goToStep(getStep() + 1);
    saveProfile(answers);
  },
});

onInputs({
  'setup:answer'(input) {
    $('.form-error', input.closest('fieldset')).textContent = '';
    if (input.name === 'health' && input.checked) {
      // "None" and a condition cannot both be ticked.
      for (const other of $$('[name=health]')) {
        if (other !== input && (input.value === 'none' || other.value === 'none')) other.checked = false;
      }
    }
    const answers = readForm();
    // A number typed in kilograms means nothing in stones.
    if (input.name === 'body') Object.assign(answers, { weight: '', pounds: '' });
    setDraft('setup', answers);
    // Some answers change which questions and days are offered, and stones need a second box.
    if (['train', 'days', 'health', 'body'].includes(input.name)) renderInPlace(input.id);
  },
});
