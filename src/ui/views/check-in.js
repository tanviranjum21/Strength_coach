/** "How are you today?": a few taps that fit the workout to the day. */
import {
  FEELINGS,
  PLACES,
  SORE_CHOICES,
  SORE_NAMES,
  describePlan,
  describeSlotChange,
} from '../../content/check-in.js';
import { READING_TYPES } from '../../content/readings.js';
import { TREAT_OPTIONS } from '../../content/treats.js';
import { formatList, pluralize } from '../../content/format.js';
import { SORE_JOINTS, getRecurringSoreness, getTimeLimits, getUsualDay } from '../../domain/check-in.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { getHoldReason, hasCondition, needsGentlePlan } from '../../domain/health.js';
import { getNextTarget } from '../../domain/progression.js';
import { isOwnPlan } from '../../domain/own-plan.js';
import { getNextWorkoutIndex } from '../../domain/schedule.js';
import { describeHabit, getCheckIn, getOpener, keepCheckIn, planToday } from '../../services/check-in.js';
import { getLatestToday, getUsefulTypes, isSugarStopping } from '../../services/readings.js';
import { getActiveSession, getName, getProfile, getTrainee, today } from '../../services/selectors.js';
import { save, state } from '../../services/store.js';
import { exerciseRow } from '../components/exercise-row.js';
import { choices } from '../components/fields.js';
import { checkList } from '../components/health.js';
import { missingDetails } from '../components/missing-details.js';
import { getTreatToday } from '../components/treats.js';
import { readingAdvice, readingForm } from '../components/readings.js';
import { onActions, onInputs } from '../events.js';
import { $, html } from '../html.js';
import { navigate } from '../router.js';
import { showToast } from '../toast.js';
import { getChosenWorkout } from './log.js';
import { todayView } from './today.js';
import { startWorkout } from './workout.js';

const getIndex = () =>
  (getChosenWorkout() ?? getNextWorkoutIndex(getProfile(), state.sessions)) % getProfile().days;
const toOptions = (record) => Object.entries(record).map(([value, label]) => ({ value, label }));

function timeOptions(selected) {
  const { minutes } = planToday(getIndex(), getUsualDay(getProfile()));
  return [
    ...getTimeLimits(getProfile())
      .filter((limit) => limit < minutes || limit === selected)
      .map((limit) => ({
        value: limit,
        label: `${limit} min`,
      })),
    { value: 'full', label: `All of it, about ${minutes} min` },
  ];
}

const question = (title, hint, fields) => html`
  <fieldset>
    <legend>${title}</legend>
    ${hint && html`<p class="small muted">${hint}</p>`} ${fields}
  </fieldset>
`;

function questions(checkIn) {
  const planned = getProfile().sore || [];
  const soreHint = planned.length
    ? `Your plan already works around your ${formatList(planned.map((joint) => SORE_NAMES[joint]))}. Tap anything that is sore today.`
    : 'Leave this empty if nothing is.';
  return html`
    ${question('How long have you got?', null, choices('time', timeOptions(checkIn.time), checkIn.time))}
    ${question('What can you train with?', null, choices('place', toOptions(PLACES), checkIn.place))}
    ${question('Anything sore?', soreHint, choices('sore', toOptions(SORE_CHOICES), checkIn.sore, { type: 'checkbox' }))}
    ${question('How do you feel?', null, choices('feel', toOptions(FEELINGS), checkIn.feel))}
    ${question('Had a treat today?', 'No guilt. It can shape the workout a little.', choices('treat', [{ value: 'none', label: 'No' }, ...TREAT_OPTIONS], getTreatToday() ?? 'none'))}
  `;
}

const restAdvice = (profile) => html`
  <h2>Rest today</h2>
  <p class="lead">Training while you are ill makes you feel worse and builds nothing. Your plan will wait.</p>
  <p>
    Start again when you have felt like yourself for a day. Pick “Tired” that day for an easier first workout.
  </p>
  <p>
    Call 999 for chest pain, fainting, or trouble breathing. For anything else that worries you, call 111.
    ${hasCondition(profile, 'pre', 't2') && 'Illness can also raise blood sugar, so check it if you normally do.'}
  </p>
`;

function sorenessAdvice(profile, checkIn) {
  const joints = checkIn.sore.filter((area) => SORE_JOINTS.includes(area));
  if (!joints.length) return null;
  // Nobody changes a week that somebody built themselves.
  const recurring = isOwnPlan(profile) ? [] : getRecurringSoreness(profile, state.sessions, checkIn.sore);
  return html`
    <div class="panel check-in__advice">
      ${recurring.map(
        (joint) => html`
          <p>
            <b>Your ${SORE_NAMES[joint]} keep coming up.</b> Leave the exercises that load them out of your
            plan?
          </p>
          <button type="button" class="button" data-action="check-in:protect" data-value="${joint}">
            Protect my ${SORE_NAMES[joint]}
          </button>
        `,
      )}
      <p>
        Skip anything that hurts. For sharp pain, swelling, numbness, or pain that lasts over a week, see a GP
        or physiotherapist first.
      </p>
    </div>
  `;
}

function todaysWorkout(plan, checkIn) {
  const profile = getProfile();
  const changes = describePlan(plan, checkIn);
  return html`
    <h2>${plan.name} today</h2>
    ${changes.length ? checkList(changes) : html`<p>Your planned workout, as it is.</p>`}
    ${sorenessAdvice(profile, checkIn)}
    <ul class="list">
      ${plan.slots.map((slot) => {
        const target = getNextTarget(getTrainee(), state.sessions, slot, plan.ease);
        const note = describeSlotChange(slot, plan.pushOn);
        return exerciseRow({ exercise: EXERCISE_BY_ID[slot.ex], target, note, unit: profile.unit });
      })}
    </ul>
    ${plan.wasCut && needsGentlePlan(profile) && html`<p class="small muted">Your longer rests stay, even on a short day.</p>`}
  `;
}

/** Blood pressure changes slowly, but blood sugar has to be measured on the day. */
const todaysReadings = (profile) =>
  getUsefulTypes(profile)
    .filter((type) => type === 'bp' || hasCondition(profile, 't2'))
    .map((type) => {
      const latest = getLatestToday(type);
      return html`
        <div class="check-in__reading">
          ${latest && readingAdvice(latest)}
          <details>
            <summary>${latest ? 'Add another' : 'Add today’s'} ${READING_TYPES[type].toLowerCase()}</summary>
            ${readingForm(type, { withDate: false })}
          </details>
        </div>
      `;
    });

function result(checkIn) {
  if (isSugarStopping()) return null;
  return checkIn.feel === 'ill'
    ? restAdvice(getProfile())
    : todaysWorkout(planToday(getIndex(), checkIn), checkIn);
}

function startBar(checkIn) {
  if (isSugarStopping()) {
    return html`
      <p role="status">Not yet. Check your blood sugar again first.</p>
      <a class="button button--large" href="#today">Back to Today</a>
    `;
  }
  if (checkIn.feel === 'ill') {
    return html`
      <p role="status">Today is for rest</p>
      <a class="button button--large" href="#today">Back to Today</a>
    `;
  }
  const { slots, minutes } = planToday(getIndex(), checkIn);
  return html`
    <p role="status">${pluralize(slots.length, 'exercise')}, about ${minutes} min</p>
    <button type="button" class="button button--primary button--large" data-action="check-in:start">
      Start workout
    </button>
  `;
}

export const checkInView = {
  tab: 'today',
  render() {
    if (getActiveSession() || getHoldReason(getProfile())) return todayView.render();
    const checkIn = getCheckIn();
    const habit = describeHabit();
    return html`
      <section class="hero">
        <div class="container section">
          <h1>How are you today${getName() && `, ${getName()}`}?</h1>
          <p class="lead">${getOpener()}</p>
        </div>
      </section>
      ${missingDetails()}
      <section class="container section split check-in">
        <div class="check-in__questions">
          ${todaysReadings(getProfile())}
          <form id="check-in" data-input="check-in:answer">
            ${habit && html`<p>${habit}</p>`} ${questions(checkIn)}
          </form>
        </div>
        <div id="check-in-result">${result(checkIn)}</div>
      </section>
      <div class="check-in-bar">
        <div class="container cluster cluster--apart" id="check-in-start">${startBar(checkIn)}</div>
      </div>
    `;
  },
};

/** Kept with the day, not the workout, so Today shows it as well. */
function keepTreat() {
  const answer = new FormData($('#check-in')).get('treat');
  const treat = answer === 'none' ? null : answer;
  if (treat === getTreatToday()) return;
  const date = today();
  save(`days/${date}`, { ...state.days[date], date, treat });
}

function readAnswers() {
  const form = new FormData($('#check-in'));
  const time = form.get('time');
  return {
    time: time === 'full' ? time : Number(time),
    place: form.get('place'),
    sore: form.getAll('sore'),
    feel: form.get('feel'),
  };
}

/** Redraws only the workout, so the answers keep their focus. */
function redrawResult() {
  const checkIn = getCheckIn();
  $('#check-in-result').innerHTML = result(checkIn);
  $('#check-in-start').innerHTML = startBar(checkIn);
}

onInputs({
  'check-in:answer'() {
    keepCheckIn(readAnswers());
    keepTreat();
    redrawResult();
  },
});

onActions({
  'workout:start': () => navigate('check-in'),
  'workout:size'({ dataset: { value } }) {
    keepCheckIn({ ...getCheckIn(), time: value === 'full' ? value : Number(value) });
    navigate('check-in');
  },
  'check-in:start'() {
    const checkIn = getCheckIn();
    startWorkout(getIndex(), planToday(getIndex(), checkIn), checkIn);
  },
  'check-in:protect'({ dataset }) {
    const profile = getProfile();
    const joint = dataset.value;
    const swaps = Object.fromEntries(
      Object.entries(profile.swaps || {}).filter(([, id]) => !EXERCISE_BY_ID[id]?.stresses?.includes(joint)),
    );
    const added = Object.fromEntries(
      Object.entries(profile.edits?.added ?? {}).map(([day, ids]) => [
        day,
        ids.filter((id) => !EXERCISE_BY_ID[id]?.stresses?.includes(joint)),
      ]),
    );
    const edits = profile.edits && { ...profile.edits, added };
    save('profile', { ...profile, swaps, edits, sore: [...(profile.sore || []), joint] });
    redrawResult();
    showToast(`Your plan now protects your ${SORE_NAMES[joint]}. Undo it any time in Change my setup.`);
  },
});
