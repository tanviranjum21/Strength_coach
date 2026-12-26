import { CARDIO_TYPES } from '../../content/options.js';
import { QUOTES } from '../../content/quotes.js';
import { estimateMinutes, getPace } from '../../domain/check-in.js';
import { DAY_MS, parseDateKey } from '../../domain/dates.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { getHoldReason, needsGentlePlan } from '../../domain/health.js';
import { getNextTarget } from '../../domain/progression.js';
import { buildWeek, getNextWorkoutIndex, isLighterWeek } from '../../domain/schedule.js';
import { getCardioGoal } from '../../domain/targets.js';
import { getCoachNote } from '../../services/coach-notes.js';
import { clearDrafts, getDraft, setDraft } from '../../services/drafts.js';
import {
  createId,
  getActiveSession,
  getBodyUnit,
  getCardioMinutesThisWeek,
  getName,
  getProfile,
  getSessionsThisWeek,
  getWeightsOldestFirst,
  today,
} from '../../services/selectors.js';
import { remove, restore, save, state } from '../../services/store.js';
import { trainingOffer } from '../components/training-choice.js';
import { weekPicture } from '../components/week-picture.js';
import { stageNotice } from '../components/care.js';
import { fold, foldLink, openFold } from '../components/fold.js';
import { exerciseRow } from '../components/exercise-row.js';
import { bodyWeightFields, readBodyWeight } from '../components/body-weight.js';
import { progressBar, selectOptions } from '../components/fields.js';
import { chooseHabit, habitPlates } from '../components/habits.js';
import { getDailyTip, holdNotice } from '../components/health.js';
import { installCard } from '../components/install-card.js';
import { nameForm } from '../components/name-form.js';
import { pushCard } from '../components/push-card.js';
import { streakPanel } from '../components/streak.js';
import { getTreatToday, treatPanel } from '../components/treats.js';
import { onActions, onChanges, onForms, onInputs } from '../events.js';
import { PROGRAMME_TEXT } from '../../content/practice.js';
import { TREAT_OPTIONS } from '../../content/treats.js';
import {
  PELVIC_ROUNDS_A_DAY,
  countPelvicRounds,
  getFlowSeconds,
  isWaitingForTeam,
} from '../../domain/practice.js';
import { doesLift, doesYoga, wantsKegels } from '../../domain/training.js';
import { getTodays } from '../../services/training.js';
import { getSuggestion } from '../../services/practice.js';
import { READING_TYPES, formatReading } from '../../content/readings.js';
import { getLatest, getUsefulTypes } from '../../services/readings.js';
import { formatBodyWeight, formatDay, parseNumber } from '../../content/format.js';
import { $, $$, html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';
import { getChosenFlow } from './yoga.js';

/** A workout picked in place of the next one, until it is started. */
let chosenWorkout = null;
export const getChosenWorkout = () => chosenWorkout;
export const clearChosenWorkout = () => (chosenWorkout = null);

function describeDay({ active, workout, didTrain, isLighter }) {
  if (active) {
    const ticked = active.ex.flatMap((entry) => entry.sets).filter((set) => set.done).length;
    return `${active.name} is in progress, ${ticked} sets ticked`;
  }
  if (didTrain) return `You are done for today. Rest up, and ${workout.name} is next.`;
  const length = `${workout.slots.length} exercises, about ${estimateMinutes(workout.slots, { pace: getPace(state.sessions) })} minutes`;
  return `Today is ${workout.name}: ${length}${isLighter ? '. Lighter week.' : ''}`;
}

function startButton({ active, didTrain }) {
  if (getHoldReason(getProfile())) return null;
  if (active) {
    return html`
      <button type="button" class="button button--accent button--large" data-action="workout:resume">
        Continue workout
      </button>
    `;
  }
  return html`
    <button
      type="button"
      class="button button--large ${didTrain ? 'button--ghost' : 'button--accent'}"
      data-action="workout:start"
    >
      ${didTrain ? 'Train again anyway' : 'Start workout'}
    </button>
  `;
}

const YOGA_WAITS = 'Yoga waits until your care team says you are ready.';

/** The headline when yoga is up, for people who only do yoga and for the days between lifting. */
function yogaHero(profile, { isDone }, nextWorkout) {
  const isMix = doesLift(profile);
  const isOnHold = Boolean(getHoldReason(profile));
  const ghost = (action, label) => html`
    <button type="button" class="button button--ghost button--large" data-action="${action}">${label}</button>
  `;
  const liftButton = isMix && !isOnHold && ghost('workout:start', isDone ? 'Lift as well' : 'Lift instead');
  if (!profile.care) {
    return {
      lead: 'It is a good day for yoga. Three short questions fit it to you.',
      buttons: html`<a class="button button--accent button--large" href="#yoga">Set up my yoga</a
        >${liftButton}`,
    };
  }
  if (!getSuggestion()) return { lead: YOGA_WAITS, buttons: null };
  const { id, flow } = getChosenFlow();
  if (isDone) {
    return {
      programme: id,
      lead: `Yoga is done for today. ${isMix ? `Next is ${nextWorkout.name}.` : 'Rest well, and come back when you like.'}`,
      buttons: isOnHold ? null : isMix ? liftButton : ghost('practice:yoga', 'Do some more'),
    };
  }
  const minutes = Math.round(getFlowSeconds(flow) / 60);
  return {
    programme: id,
    lead: `Today is yoga: ${PROGRAMME_TEXT[id].name.toLowerCase()}, about ${minutes} minutes.${isMix ? ' Your muscles get a rest from lifting.' : ''}`,
    buttons:
      !isOnHold &&
      html`
        <button type="button" class="button button--accent button--large" data-action="practice:yoga">
          Start yoga
        </button>
        ${liftButton}
      `,
  };
}

/** The same line all day, and a new one tomorrow. */
function quoteOfTheDay() {
  const [text, source] = QUOTES[Math.round(parseDateKey(today()) / DAY_MS) % QUOTES.length];
  return html`
    <figure class="container section quote">
      <blockquote>${text}</blockquote>
      <figcaption>Quote of the day. ${source}</figcaption>
    </figure>
  `;
}

function workoutFold({ profile, week, index, workout, isLighter, title }) {
  const minutes = estimateMinutes(workout.slots, { pace: getPace(state.sessions) });
  return fold({
    id: 'workout',
    title,
    note: `${workout.name}, ${minutes} min`,
    body: html`
      <label class="field field--short">
        Do a different one
        <select id="pick-workout" data-change="today:pick">
          ${selectOptions(
            week.map(({ name }, i) => ({ value: i, label: name })),
            index,
          )}
        </select>
      </label>
      <ul class="list">
        ${workout.slots.map((slot) => {
          const exercise = EXERCISE_BY_ID[slot.ex];
          const target = getNextTarget(profile, state.sessions, slot, isLighter ? 'week' : null);
          return exerciseRow({ exercise, target, unit: profile.unit });
        })}
      </ul>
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
  const rounds = Math.min(countPelvicRounds(state.practice, today()), PELVIC_ROUNDS_A_DAY);
  return foldLink({
    href: '#kegels',
    title: 'Kegels',
    note: `${rounds} of ${PELVIC_ROUNDS_A_DAY} rounds`,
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
        <select id="cardio-type" name="type" aria-label="Activity" data-change="today:draft">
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
          data-input="today:draft"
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
          action: 'today:draft',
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

/** One request at a time, the most useful first. */
const getOffer = () =>
  trainingOffer() ||
  pushCard() ||
  installCard() ||
  (!getName() && html`<section class="container section">${nameForm('What should we call you?')}</section>`);

export const todayView = {
  render() {
    const profile = getProfile();
    const active = getActiveSession();
    const week = buildWeek(profile);
    const index = (chosenWorkout ?? getNextWorkoutIndex(profile, state.sessions)) % profile.days;
    const workout = week[index];
    const isLighter = isLighterWeek(profile, state.sessions);
    const training = getTodays();
    const isYoga = training.kind === 'yoga' && !active;
    const didTrain = getSessionsThisWeek().some((session) => session.date === today());
    const { lead, buttons, programme } = isYoga
      ? yogaHero(profile, training, workout)
      : {
          lead: describeDay({ active, workout, didTrain, isLighter }),
          buttons: startButton({ active, didTrain }),
        };
    return html`
      <section class="hero">
        <div class="container hero__grid">
          <div class="hero__copy">
            <h1>Hey ${getName() || 'there'}</h1>
            <p class="lead">${lead}</p>
            ${buttons && html`<div class="cluster">${buttons}</div>`}
          </div>
          ${weekPicture({ programme })}
        </div>
      </section>
      ${holdNotice(profile)} ${stageNotice()} ${!active && getOffer()} ${!active && streakPanel()}
      ${habitPlates()}
      <div class="container folds">
        ${
          doesLift(profile) &&
          workoutFold({
            profile,
            week,
            index,
            workout,
            isLighter,
            title: (didTrain || isYoga) && !active ? 'Next workout' : 'Workout',
          })
        }
        ${yogaRow(profile)} ${kegelRow(profile)} ${cardioFold(profile)} ${weightFold()}
        ${readingsFold(profile)} ${treatFold()} ${coachFold(getDailyTip(profile))}
      </div>
      ${quoteOfTheDay()}
    `;
  },
};

const keepDraft = (field) => setDraft(field.id, field.value);

onInputs({ 'today:draft': keepDraft });
onChanges({
  'today:draft': keepDraft,
  'today:pick'(select) {
    chosenWorkout = Number(select.value);
    render();
  },
});

onActions({
  'go:today': () => navigate('today'),
  'go:yoga': () => navigate('yoga'),
  'go:health': () => navigate('health'),
  'go:account': () => navigate('account'),
  /** Opens Today at one of its logs, ready to type. */
  'go:field'({ dataset }) {
    const isHabit = dataset.value === 'protein';
    if (isHabit) chooseHabit(dataset.value);
    else openFold(`${dataset.value}-log`);
    navigate('today');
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
    const key = `cardio/${createId()}`;
    save(key, {
      date: today(),
      type: form.elements.type.value,
      min: Math.round(minutes),
      hard: Boolean(form.elements.hard?.checked),
    });
    clearDrafts('cardio-minutes');
    render();
    showToast('Cardio added.', () => {
      remove(key);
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
