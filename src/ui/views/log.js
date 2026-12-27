import { CARDIO_TYPES } from '../../content/options.js';
import { estimateMinutes, getPace } from '../../domain/check-in.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { getHoldReason, needsGentlePlan } from '../../domain/health.js';
import { getNextTarget } from '../../domain/progression.js';
import { buildWeek, getNextWorkoutIndex, isLighterWeek } from '../../domain/schedule.js';
import { getCardioGoal } from '../../domain/targets.js';
import { getCoachNote } from '../../services/coach-notes.js';
import { clearDrafts, getDraft, setDraft } from '../../services/drafts.js';
import {
  getBodyUnit,
  getCardioMinutesThisWeek,
  getProfile,
  getTrainee,
  getWeightsOldestFirst,
  today,
} from '../../services/selectors.js';
import { getCardioCalories } from '../../services/body.js';
import { restore, save, state } from '../../services/store.js';
import { fold, foldLink, openFold } from '../components/fold.js';
import { exerciseRow } from '../components/exercise-row.js';
import { bodyWeightFields, readBodyWeight } from '../components/body-weight.js';
import { progressBar, selectOptions } from '../components/fields.js';
import { chooseHabit, habitPlates } from '../components/habits.js';
import { getDailyTip, holdNotice } from '../components/health.js';
import { getTreatToday, treatPanel } from '../components/treats.js';
import { onActions, onChanges, onForms, onInputs } from '../events.js';
import { PROGRAMME_TEXT } from '../../content/practice.js';
import { TREAT_OPTIONS } from '../../content/treats.js';
import { countPelvicRounds, isWaitingForTeam } from '../../domain/practice.js';
import { doesLift, doesYoga, wantsKegels } from '../../domain/training.js';
import { getPelvic, getSuggestion } from '../../services/practice.js';
import { logCardio } from '../../services/steps.js';
import { READING_TYPES, formatReading } from '../../content/readings.js';
import { getLatest, getUsefulTypes } from '../../services/readings.js';
import { formatBodyWeight, formatDay, parseNumber } from '../../content/format.js';
import { $, $$, html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';

/** A workout picked in place of the next one, until it is started. */
let chosenWorkout = null;
export const getChosenWorkout = () => chosenWorkout;
export const clearChosenWorkout = () => (chosenWorkout = null);

function workoutFold({ profile, week, index, workout, isLighter }) {
  const minutes = estimateMinutes(workout.slots, { pace: getPace(state.sessions) });
  return fold({
    id: 'workout',
    title: 'Workout',
    note: `${workout.name}, ${minutes} min`,
    body: html`
      <label class="field field--short">
        Do a different one
        <select id="pick-workout" data-change="log:pick">
          ${selectOptions(
            week.map(({ name }, i) => ({ value: i, label: name })),
            index,
          )}
        </select>
      </label>
      <ul class="list">
        ${workout.slots.map((slot) => {
          const exercise = EXERCISE_BY_ID[slot.ex];
          const target = getNextTarget(getTrainee(), state.sessions, slot, isLighter ? 'week' : null);
          return exerciseRow({ exercise, target, unit: profile.unit });
        })}
      </ul>
      ${
        !getHoldReason(profile) &&
        html`<button type="button" class="button button--primary" data-action="workout:start">
          Start this workout
        </button>`
      }
    `,
  });
}

/** Today's yoga in one line. */
function yogaRow(profile) {
  const suggestion = profile.care && getSuggestion();
  if (!doesYoga(profile) || (profile.care && !suggestion)) return null;
  return foldLink({
    href: '#yoga',
    title: 'Yoga',
    note: suggestion ? PROGRAMME_TEXT[suggestion.id].name : 'Made for men or women',
  });
}

function kegelRow(profile) {
  if (!wantsKegels(profile, state.practice) || isWaitingForTeam(profile.care)) return null;
  const { rounds } = getPelvic();
  const done = Math.min(countPelvicRounds(state.practice, today()), rounds);
  return foldLink({
    href: '#kegels',
    title: 'Kegels',
    note: `${done} of ${rounds} rounds`,
  });
}

function cardioFold(profile) {
  const goal = getCardioGoal(profile);
  const minutes = getCardioMinutesThisWeek();
  return fold({
    id: 'cardio-log',
    title: 'Cardio',
    note: `${minutes} of ${goal} min this week`,
    body: html`
      ${progressBar(minutes / goal)}
      <form class="field__row" id="cardio" data-form="cardio">
        <select id="cardio-type" name="type" aria-label="Activity" data-change="log:draft">
          ${selectOptions(
            CARDIO_TYPES.map((type) => ({ value: type, label: type })),
            getDraft('cardio-type'),
          )}
        </select>
        <input
          id="cardio-minutes"
          name="minutes"
          inputmode="numeric"
          placeholder="Minutes"
          aria-label="Minutes"
          data-input="log:draft"
          value="${getDraft('cardio-minutes')}"
        />
        <button class="button">Add</button>
        ${
          !needsGentlePlan(profile) &&
          html`
            <label class="cardio-hard">
              <input type="checkbox" name="hard" value="1" id="cardio-hard" />
              <span>Hard effort: too breathless to chat. Counts double.</span>
            </label>
          `
        }
      </form>
      <p class="small muted">Go at a pace where you can talk but not sing.</p>
    `,
  });
}

function weightFold() {
  const unit = getBodyUnit();
  const last = getWeightsOldestFirst().at(-1);
  const lastText = last && `Last ${formatBodyWeight(last, unit)}`;
  return fold({
    id: 'weight-log',
    title: 'Body weight',
    note: last ? lastText : 'Not logged yet',
    body: html`
      <form class="field__row" id="weight" data-form="weight">
        ${bodyWeightFields('body-weight', unit, {
          weight: getDraft('body-weight') ?? '',
          pounds: getDraft('body-weight-lb') ?? '',
          hint: lastText,
          action: 'log:draft',
        })}
        <button class="button">Save</button>
      </form>
    `,
  });
}

function readingsFold(profile) {
  const types = getUsefulTypes(profile);
  if (!types.length) return null;
  const newest = getLatest(types[0]);
  return fold({
    id: 'readings-log',
    title: 'Health readings',
    note: newest ? formatReading(newest) : 'None yet',
    body: html`
      ${types.map((type) => {
        const latest = getLatest(type);
        return html`
          <p>
            ${READING_TYPES[type]}:
            ${latest ? html`<b>${formatReading(latest)}</b>, ${formatDay(latest.date)}` : 'none yet'}
          </p>
        `;
      })}
      <a class="button" href="#health">Log a reading</a>
    `,
  });
}

const treatFold = () =>
  fold({
    id: 'treat-log',
    title: 'Had a treat?',
    note: TREAT_OPTIONS.find(({ value }) => value === getTreatToday())?.label ?? 'Tap to log it',
    body: treatPanel(),
  });

const coachFold = (tip) =>
  fold({
    id: 'coach',
    title: 'From your coach',
    note: tip ? 'Advice and a health tip' : 'Today’s advice',
    body: html`<p>${getCoachNote()}</p>
      ${tip && html`<p><b>For your health today.</b> ${tip}</p>`}`,
  });

/** Everything that is not today's next step. Nobody has to open it, and nothing here is asked for. */
export const logView = {
  tab: 'today',
  render() {
    const profile = getProfile();
    const week = buildWeek(profile);
    const index = (chosenWorkout ?? getNextWorkoutIndex(profile, state.sessions)) % profile.days;
    return html`
      <section class="container section">
        <a href="#today">Back to today</a>
        <h1 class="heading-large log__title">Log and extras</h1>
        <p>Add what you like. Cardio logged here also counts for today’s step.</p>
      </section>
      ${holdNotice(profile)} ${habitPlates()}
      <div class="container folds">
        ${
          doesLift(profile) &&
          workoutFold({
            profile,
            week,
            index,
            workout: week[index],
            isLighter: isLighterWeek(profile, state.sessions),
          })
        }
        ${yogaRow(profile)} ${kegelRow(profile)} ${cardioFold(profile)} ${weightFold()}
        ${readingsFold(profile)} ${treatFold()} ${coachFold(getDailyTip(profile))}
      </div>
    `;
  },
};

const keepDraft = (field) => setDraft(field.id, field.value);

onInputs({ 'log:draft': keepDraft });
onChanges({
  'log:draft': keepDraft,
  'log:pick'(select) {
    chosenWorkout = Number(select.value);
    render();
  },
});

onActions({
  'go:today': () => navigate('today'),
  'go:yoga': () => navigate('yoga'),
  'go:health': () => navigate('health'),
  'go:account': () => navigate('account'),
  /** Opens one of the logs, ready to type. */
  'go:field'({ dataset }) {
    const isHabit = dataset.value === 'protein';
    if (isHabit) chooseHabit(dataset.value);
    else openFold(`${dataset.value}-log`);
    navigate('log');
    setTimeout(() => {
      const target = $(isHabit ? '#habit-panel' : `#${dataset.value}`);
      target.scrollIntoView({ block: 'center' });
      $$('input, button', target)[0]?.focus({ preventScroll: true });
    }, 80);
  },
});

onForms({
  cardio(form) {
    const minutes = parseNumber(form.elements.minutes.value);
    if (!minutes || minutes > 1000) return showToast('Enter the minutes, from 1 to 1000.');
    const entry = {
      type: form.elements.type.value,
      min: Math.round(minutes),
      hard: Boolean(form.elements.hard?.checked),
    };
    const undo = logCardio(entry);
    const kcal = getCardioCalories(entry);
    clearDrafts('cardio-minutes');
    render();
    showToast(`Cardio added.${kcal ? ` About ${kcal} calories used.` : ''}`, () => {
      undo();
      render();
    });
  },
  weight(form) {
    const unit = getBodyUnit();
    const entry = readBodyWeight(Object.fromEntries(new FormData(form)), unit);
    if (!entry) return showToast(`Enter your weight in ${unit === 'st' ? 'stones and pounds' : unit}.`);
    const date = today();
    const previous = state.weights[date];
    save(`weights/${date}`, { date, ...entry });
    clearDrafts('body-weight', 'body-weight-lb');
    render();
    showToast('Weight saved.', () => {
      restore(`weights/${date}`, previous);
      render();
    });
  },
});
