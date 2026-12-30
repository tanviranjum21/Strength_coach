/**
 * Setup: a short conversation for a new plan, that starts with why somebody is here. Everything is on one page
 * when changing it. People from before those questions answer only the new ones, at #start.
 */
import { CONDITIONS } from '../../content/conditions.js';
import { EQUIPMENT, GOALS, LEVELS, SORE_AREAS } from '../../content/options.js';
import { AGES, FEELS, LIVES, WHYS, getReply, getTrainHint } from '../../content/start.js';
import { EVIDENCE } from '../../content/evidence.js';
import { getHabitName } from '../../content/steps.js';
import { getHoldReason, needsGentlePlan } from '../../domain/health.js';
import { isOwnPlan } from '../../domain/own-plan.js';
import {
  DEFAULT_TIMES,
  MOST_AT_START,
  getMainWhy,
  getWhys,
  isHabitSafe,
  rankHabits,
  suggestHabits,
  suggestStart,
  suggestTraining,
} from '../../domain/steps.js';
import { doesLift, doesYoga, getWeekGoal, getYogaDayOptions, getYogaDays } from '../../domain/training.js';
import { clearDrafts, getDraft, setDraft } from '../../services/drafts.js';
import { saveBody } from '../../services/body.js';
import { getName, getProfile, getWeightsOldestFirst, today } from '../../services/selectors.js';
import { save, state, userId } from '../../services/store.js';
import { bodyFields, parseBody, readBodyFields, switchUnit, toFields } from '../components/body-form.js';
import { choices, progressBar } from '../components/fields.js';
import { icon } from '../components/icons.js';
import { TRAINING_OPTIONS } from '../components/training-choice.js';
import {
  getSafetyError,
  helpInstead,
  lengthChoices,
  partList,
  readSafety,
  safetyQuestions,
} from '../components/programme.js';
import { USUAL_LENGTH, canStartLean, getProgrammeFor } from '../../domain/lean.js';
import { onActions, onForms, onInputs } from '../events.js';
import { $, $$, html } from '../html.js';
import { navigate, render, renderInPlace } from '../router.js';

const NO_CONDITION = 'No, I have none of these';

const DEFAULTS = {
  train: 'mix',
  level: 'new',
  days: 3,
  eq: 'g',
  focus: 'both',
  unit: 'kg',
  sore: [],
  health: [],
  habits: ['water', 'walk'],
  progWeeks: USUAL_LENGTH,
  ...DEFAULT_TIMES,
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
  // Whoever built their own week changes its days there.
  const isOwn = isOwnPlan(getProfile() ?? {});
  return html`
    ${
      isOwn
        ? html`<p>You train by your own week. <a href="#my-plan">Change its days</a></p>`
        : html`<p><b>${doesYoga(answers) ? 'Days you can lift' : 'Days you can train'}</b></p>
            ${choices('days', dayOptions, isGentle ? Math.min(3, answers.days) : answers.days)}`
    }
    ${
      isGentle &&
      !isOwn &&
      html`<p class="small muted">Two or three days suits your health answers. Cardio fits on the others.</p>`
    }
    <p class="question"><b>What you can train with</b></p>
    ${choices('eq', toOptions(EQUIPMENT), answers.eq)}
    ${doesYoga(answers) && yogaDays(answers, 'Days with yoga')}
  `;
}

const nameField = ({ name }) => html`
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
`;

/** Units are asked only on the page for changes. UK gyms use kg, and a weigh-in asks for its own. */
function personFields(answers) {
  if (isTalking()) return nameField(answers);
  const { train, unit, body } = answers;
  const bodyUnit = body ?? unit;
  const bodyUnits = { kg: 'kg', st: 'stones and pounds', ...(bodyUnit === 'lb' && { lb: 'lb' }) };
  return html`
    ${nameField(answers)}
    <p class="question"><b>Your body weight in</b></p>
    ${choices('body', toOptions(bodyUnits), bodyUnit)}
    ${
      doesLift({ train }) &&
      html`
        <p class="question"><b>Gym weights in</b></p>
        ${choices('unit', toOptions({ kg: 'kg', lb: 'lb' }), unit)}
        <p class="small muted">Most UK gyms use kg. Past lifts are converted if you switch.</p>
      `
    }
  `;
}

/** How somebody feels, and a pelvic problem, are health details, so both need a yes. */
const needsSelfAgreement = ({ whys, feel }) => whys.includes('private') || (feel && feel !== 'skip');

const selfAgreeBox = (id, { selfAgree }) => html`
  <label class="consent">
    <input type="checkbox" id="${id}" name="selfAgree" value="1" ${selfAgree ? 'checked' : ''} />
    <span>
      I agree to this app keeping why I am here and how I feel, to shape my days. It never shows how I feel or
      a private reason in a notification.
      <a href="privacy.html" target="_blank">How they are kept</a>
    </span>
  </label>
`;
const AGREE_ERROR = 'Tick the box to agree, so we can use your answers.';

function lifeFields({ age, life }) {
  return html`
    <p><b>Your age</b></p>
    ${choices('age', toOptions(AGES), age)}
    <p class="small muted">This coach is made for adults, 18 and over.</p>
    <p class="question"><b>Which fits you best?</b></p>
    ${choices('life', toOptions(LIVES), life, { large: true })}
  `;
}

const timeField = (name, label, value, isShown) => html`
  <label class="field field--short question" ${isShown ? '' : 'hidden'}>
    ${label}
    <input class="input--short" type="time" id="setup-${name}" name="${name}" value="${value}" required />
  </label>
`;

function habitFields(answers) {
  const own = (answers.own ?? []).map(({ id }) => id);
  const options = [...rankHabits(answers), ...own].map((value) => ({
    value,
    label: getHabitName(value, answers),
  }));
  const { habits, bedAt, upAt } = answers;
  return html`
    ${choices('habits', options, habits, { type: 'checkbox', large: true })}
    ${timeField('bedAt', 'I want to be in bed by', bedAt, habits.includes('bed'))}
    ${timeField('upAt', 'I want to get up by', upAt, habits.includes('up'))}
  `;
}

/** Answers to the questions before losing weight. Only in memory: never in a draft, and never saved. */
let safety = {};

function canOfferProgramme({ whys }) {
  const id = getProgrammeFor(whys);
  const profile = getProfile();
  return Boolean(id) && !profile?.prog && (id === 'life' || !profile || canStartLean(profile));
}

function programmeFields({ progWeeks, whys }) {
  const id = getProgrammeFor(whys);
  if (!id) return null;
  return html`
    ${lengthChoices(progWeeks, { withNone: true })}
    ${
      safety.wasStopped &&
      html`<div class="panel" id="prog-stopped">
        <h3>Then we leave the programme out</h3>
        ${helpInstead()}
        <p>Your training and habits still work without it.</p>
      </div>`
    }
    ${progWeeks > 0 && id === 'lean' && safetyQuestions(safety)}
    ${
      progWeeks > 0 &&
      html`<details>
        <summary>What the ${progWeeks} weeks look like</summary>
        ${partList({ id, weeks: progWeeks })}
      </details>`
    }
    <details>
      <summary>Why 12 weeks?</summary>
      ${EVIDENCE.length.points.map((point) => html`<p>${point}</p>`)}
      <p>${EVIDENCE.longer.points[0]} You find the sources under Why this works, in the menu.</p>
    </details>
  `;
}

/** @type {{ id: string, title: string, hint?: string, fields: Function, getError?: Function, isAsked?: Function, isNew?: boolean }[]} */
const STEPS = [
  {
    id: 'why',
    isNew: true,
    title: 'What brings you here?',
    hint: () =>
      `Pick as many as you like. ${isTalking() ? 'Your training is built around all of them.' : 'The training below changes to suit them.'}`,
    fields: (answers) => html`
      ${choices(
        'why',
        Object.entries(WHYS).map(([value, { name }]) => ({ value, label: name })),
        answers.whys,
        { type: 'checkbox', large: true },
      )}
      ${answers.whys.includes('private') && selfAgreeBox('why-agree', answers)}
    `,
    getError({ whys, selfAgree }) {
      if (!whys.length) return 'Pick at least one to go on.';
      return whys.includes('private') && !selfAgree ? AGREE_ERROR : '';
    },
  },
  { id: 'you', title: 'What should I call you?', fields: personFields },
  {
    id: 'life',
    isNew: true,
    title: 'What is life like right now?',
    fields: lifeFields,
    getError: ({ age, life }) => (age && life ? '' : 'Answer both to go on.'),
  },
  {
    id: 'body',
    isNew: true,
    // Later on it has a page of its own, at #body.
    isAsked: () => isTalking(),
    title: 'Your height and weight',
    hint: 'So I can tell you how much to lift and how fast to go. Nobody else sees it, and you can skip it.',
    fields: ({ frame }) => (isTalking() ? bodyFields(frame) : null),
    getError: ({ frame }) => parseBody(frame).error ?? '',
  },
  {
    id: 'feel',
    isNew: true,
    title: 'How have you been feeling lately?',
    hint: 'Your mind counts as much as your body here.',
    fields: (answers) => html`
      ${choices('feel', toOptions(FEELS), answers.feel, { large: true })}
      ${answers.feel === 'low' && html`<p class="question">If it feels like too much, <a href="https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/" target="_blank" rel="noopener">the NHS has people you can talk to today</a>, or call Samaritans free on 116 123.</p>`}
      ${
        !answers.whys.includes('private') &&
        needsSelfAgreement(answers) &&
        html`${selfAgreeBox('feel-agree', answers)}
          <p class="small muted">
            You can go on without ticking it. Then I use your answer for these suggestions only, and do not
            keep it.
          </p>`
      }
    `,
    // Without the tick, saveProfile() leaves the feeling out.
    getError: ({ feel }) => (feel ? '' : 'Pick one to go on.'),
  },
  {
    id: 'train',
    title: 'How do you want to move?',
    hint: (answers) => getTrainHint(suggestTraining(answers).train, answers.whys),
    fields: ({ train }) => choices('train', TRAINING_OPTIONS, train, { large: true }),
  },
  {
    id: 'goal',
    isAsked: (answers) => !isTalking() && doesLift(answers),
    title: 'What is your main training goal?',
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
    isAsked: doesLift,
    title: 'How long have you trained with weights?',
    fields: ({ level }) => choices('level', toDetailedOptions(LEVELS), level, { large: true }),
  },
  {
    id: 'week',
    isAsked: (answers) => getWeekGoal(answers).total > 0,
    title: 'What does your week allow?',
    fields: weekFields,
  },
  {
    id: 'sore',
    isAsked: () => !isTalking(),
    title: 'Anything sore to work around?',
    hint: 'We leave out exercises that load it heavily. Skip this if nothing hurts.',
    fields: ({ sore }) => choices('sore', toOptions(SORE_AREAS), sore, { type: 'checkbox', large: true }),
  },
  {
    id: 'prog',
    isNew: true,
    isAsked: (answers) => isTalking() && canOfferProgramme(answers),
    title: 'How long shall we plan for?',
    hint: 'Your goal becomes a plan in four small parts. 12 weeks is a good length to see progress. Shorter or longer is up to you, and you can change it later.',
    fields: programmeFields,
    getError({ progWeeks, whys }) {
      if (!progWeeks || getProgrammeFor(whys) !== 'lean') return '';
      return getSafetyError(safety);
    },
  },
  {
    id: 'habits',
    isNew: true,
    title: 'Which small things do we start with?',
    hint: `Two is plenty. Pick up to ${MOST_AT_START}, and add more when these stick.`,
    fields: habitFields,
    getError({ habits, bedAt, upAt }) {
      if (!habits.length) return 'Pick at least one.';
      if (habits.length > MOST_AT_START && isTalking())
        return `Pick ${MOST_AT_START} at most. You can add more later.`;
      return bedAt && upAt ? '' : 'Choose a time.';
    },
  },
];

/** Asking one thing at a time: for a new person, or for somebody from before who opened #start. */
const isTalking = () => !getProfile() || isCatchingUp();
const isCatchingUp = () => Boolean(getProfile()) && location.hash === '#start';

const getSteps = (answers) =>
  STEPS.filter(({ id, isAsked, isNew }) => {
    // What they came for changes the training too, so they see that before it is saved.
    if (isCatchingUp()) return (isNew || ['train', 'week'].includes(id)) && (!isAsked || isAsked(answers));
    // Somebody from before these questions can change their setup without answering them.
    if (isNew && id !== 'habits' && getProfile() && !getWhys(getProfile()).length) return false;
    return !isAsked || isAsked(answers);
  });
const getStep = () => Math.min(getDraft('step') || 0, getSteps(getAnswers()).length - 1);

function getAnswers() {
  const profile = getProfile();
  const saved = profile && {
    ...profile,
    none: !profile.health?.length,
    agree: Boolean(profile.health?.length),
    age: profile.age ?? profile.care?.age,
    selfAgree: Boolean(profile.selfAgreed),
  };
  const unit = (profile?.body ?? profile?.unit) === 'st' ? 'st' : 'kg';
  const frame = {
    sex: profile?.sex ?? profile?.care?.sex,
    hideCalories: profile?.hideCalories,
    unit,
    fields: toFields({ height: profile?.height, weight: getWeightsOldestFirst().at(-1) }, unit),
  };
  const answers = { ...DEFAULTS, frame, ...saved, ...getDraft('setup') };
  return { ...answers, whys: getWhys(answers) };
}

const isShown = (id) => !$(`#step-${id}`)?.hidden;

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
    whys: form.getAll('why'),
    age: form.get('age') ?? undefined,
    life: form.get('life') ?? undefined,
    feel: form.get('feel') ?? undefined,
    selfAgree: form.has('selfAgree'),
    // Off screen, the list may still be missing what later answers allow.
    habits: isShown('habits') ? form.getAll('habits') : before.habits,
    bedAt: form.get('bedAt') || before.bedAt,
    upAt: form.get('upAt') || before.upAt,
    level: form.get('level'),
    train: form.get('train'),
    days: Number(form.get('days') ?? before.days),
    yogaDays: Number(form.get('yogaDays') ?? before.yogaDays ?? 0),
    progWeeks: Number(form.get('progWeeks') ?? before.progWeeks),
    eq: form.get('eq') ?? before.eq,
    focus: form.get('focus'),
    unit: form.get('unit') ?? before.unit,
    body: form.get('body') ?? before.body,
    frame: isTalking() ? readBodyFields(form, before.frame) : before.frame,
    sore: form.getAll('sore'),
    health: health.filter((value) => value !== 'none'),
    none: health.includes('none'),
    agree: form.has('agree'),
    check,
  };
}

const getHint = ({ hint }, answers) => (typeof hint === 'function' ? hint(answers) : hint);

const fieldset = (step, answers, isHidden) => html`
  <fieldset id="step-${step.id}" ${isHidden ? 'hidden' : ''}>
    <legend tabindex="-1">${step.title}</legend>
    ${step.hint && html`<p class="muted">${getHint(step, answers)}</p>`} ${step.fields(answers)}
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

const guidedForm = (answers, current, steps = getSteps(answers)) => html`
  <div class="hero setup-progress">
    <h1 class="visually-hidden">${isCatchingUp() ? 'Make this yours' : 'Set up your coach'}</h1>
    <div class="container container--narrow">
      <p class="lead">${getReply(steps[current].id, answers)}</p>
      ${progressBar((current + 1) / steps.length)}
      <p class="small">Step ${current + 1} of ${steps.length}</p>
    </div>
  </div>
  <section class="container container--narrow section">
    <form class="setup" data-form="setup" data-input="setup:answer" novalidate>
      ${STEPS.map((step) => fieldset(step, answers, step !== steps[current]))}
      <div class="cluster">
        <button type="button" class="button button--large" data-action="setup:back">Back</button>
        <button class="button button--primary button--large">
          ${current === steps.length - 1 ? (isCatchingUp() ? 'Save' : 'Show my plan') : 'Next'}
        </button>
      </div>
    </form>
  </section>
`;

export const setupView = {
  tab: 'plan',
  render: () => (getProfile() ? changeForm(getAnswers()) : guidedForm(getAnswers(), getStep())),
};

/** The new questions, for people who started before them. */
export const startView = {
  tab: 'today',
  render: () => guidedForm(getAnswers(), getStep()),
};

function goToStep(step) {
  if (step < 0) {
    if (isCatchingUp()) return navigate('today');
    if (!userId) navigate('welcome');
    return;
  }
  setDraft('step', step);
  render();
  window.scrollTo(0, 0);
  $(`#step-${getSteps(getAnswers())[step].id} legend`).focus({ preventScroll: true });
}

function showError(step, message) {
  const error = $(`#error-${step.id}`);
  error.textContent = message;
  error.scrollIntoView({ block: 'center' });
}

/** Taking back the agreement erases what it covered. */
function forgetFeelings() {
  for (const [date, { mood, ...day }] of Object.entries(state.days)) {
    if (mood) save(`days/${date}`, day);
  }
}

function saveProfile({ none: _none, agree: _agree, selfAgree, progWeeks, frame, ...answers }) {
  const previous = getProfile();
  const date = today();
  const isOffered = isTalking() && canOfferProgramme(answers);
  const prog = isOffered &&
    progWeeks > 0 && { id: getProgrammeFor(answers.whys), weeks: progWeeks, since: date };
  safety = {};
  const check = answers.health.length ? answers.check : { sym: answers.check.sym };
  // A high reading still counts when setup did not ask about blood pressure.
  if (!check.bp && previous?.check?.bp === 'high') check.bp = 'high';
  const next = { ...answers, yogaDays: getYogaDays(answers), check };
  const isAgreed = selfAgree && needsSelfAgreement(answers);
  if (!isAgreed) {
    next.whys = next.whys.filter((why) => why !== 'private');
    if (answers.whys.length && !next.whys.length) next.whys = ['healthy'];
    next.feel = answers.feel && 'skip';
    if (previous?.selfAgreed) forgetFeelings();
  }
  if (next.whys.length) next.why = getMainWhy(next.whys);
  else delete next.whys;
  // Changes made by hand only make sense while the week keeps its shape.
  const keepsChanges =
    previous &&
    previous.eq === next.eq &&
    previous.days === next.days &&
    String(previous.sore) === String(next.sore) &&
    needsGentlePlan(previous) === needsGentlePlan(next);

  const { height, weight } = parseBody(frame);
  const isAskedBody = isTalking();
  const last = getWeightsOldestFirst().at(-1);
  const isWeightNew =
    !last ||
    JSON.stringify(toFields({ height, weight: last }, frame.unit)) !==
      JSON.stringify(toFields({ height, weight }, frame.unit));
  clearDrafts('setup', 'step');
  const profile = {
    ...previous,
    ...next,
    // Read by supabase/reminders.sql, so no one on hold is told to train.
    hold: getHoldReason(next) !== null,
    agreed: next.health.length ? previous?.agreed || date : null,
    selfAgreed: isAgreed ? previous?.selfAgreed || date : null,
    habitsFrom: previous?.habitsFrom ?? date,
    swaps: keepsChanges ? previous.swaps || {} : {},
    edits: keepsChanges ? previous.edits : undefined,
    since: previous?.since || date,
    ...(prog && { prog }),
    // Said no here, so Today does not ask again.
    ...(isOffered && !prog && { leanAsked: true }),
  };
  const { sex, hideCalories } = frame;
  if (isAskedBody) saveBody({ sex, height, hideCalories, ...(isWeightNew && { weight }) }, profile);
  else save('profile', profile);
  if (!previous) navigate('ready');
  else navigate(doesLift(next) && !isCatchingUp() ? 'plan' : 'today');
}

/** The first question is asked on the landing page too. */
export function startWith(why) {
  const draft = getDraft('setup');
  const whys = [...new Set([...(draft?.whys ?? []), why])];
  setDraft('setup', { ...draft, whys, ...suggestStart({ ...draft, whys }) });
  // It opens on the same question, so more reasons can be added.
  setDraft('step', 0);
  navigate('setup');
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
    const isAllAtOnce = !isTalking();
    $$('.form-error').forEach((error) => (error.textContent = ''));
    const steps = getSteps(answers);
    const visibleSteps = isAllAtOnce ? steps : [steps[getStep()]];
    const invalid = visibleSteps.find((step) => step.getError?.(answers));
    if (invalid) return showError(invalid, invalid.getError(answers));

    setDraft('setup', answers);
    if (!isAllAtOnce && getStep() < steps.length - 1) return goToStep(getStep() + 1);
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
    if (input.name.startsWith('lean-') || input.name === 'progWeeks') {
      safety = readSafety(new FormData($('[data-form=setup]')));
      if (safety.not === 'yes') {
        safety = { wasStopped: true };
        answers.progWeeks = 0;
        answers.frame = { ...answers.frame, hideCalories: true };
      }
    }
    if (input.name === 'body' && isTalking()) {
      const { unit } = getAnswers().frame;
      answers.frame = switchUnit({ ...answers.frame, unit }, input.value);
    }
    const { train: trainBefore } = answers;
    // Until the plan exists, each answer about the person moves the suggestions after it.
    if (!getProfile() && ['why', 'life', 'feel', 'age'].includes(input.name))
      Object.assign(answers, suggestStart(answers));
    // Later on, only what they came for changes the training, and the days they chose stay.
    if (getProfile() && input.name === 'why' && answers.whys.length) {
      const { train, focus } = suggestTraining(answers);
      Object.assign(answers, { train, focus });
    }
    // Another kind of training starts from its own usual yoga days, whichever reason was ticked first.
    if (input.name === 'why' && answers.train !== trainBefore) answers.yogaDays = undefined;
    // A health answer can rule out something suggested earlier.
    if (!getProfile() && !answers.habits.every((key) => isHabitSafe(key, answers)))
      answers.habits = suggestHabits(answers);
    if (isCatchingUp() && ['why', 'life', 'feel'].includes(input.name))
      answers.habits = suggestHabits(answers);
    setDraft('setup', answers);
    // Some answers change which questions, days and boxes are offered.
    if (
      ['why', 'body', 'feel', 'train', 'days', 'health', 'habits', 'progWeeks'].includes(input.name) ||
      input.name.startsWith('lean-')
    )
      renderInPlace(input.id);
  },
});
