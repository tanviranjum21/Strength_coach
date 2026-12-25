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
import { barbell } from '../components/barbell.js';
import { exerciseRow } from '../components/exercise-row.js';
import { bodyWeightFields, readBodyWeight } from '../components/body-weight.js';
import { progressBar, selectOptions } from '../components/fields.js';
import { chooseHabit, habitPlates } from '../components/habits.js';
import { getDailyTip, holdNotice } from '../components/health.js';
import { installCard } from '../components/install-card.js';
import { nameForm } from '../components/name-form.js';
import { pushCard } from '../components/push-card.js';
import { streakPanel } from '../components/streak.js';
import { treatPanel } from '../components/treats.js';
import { onActions, onChanges, onForms, onInputs } from '../events.js';
import { READING_TYPES, formatReading } from '../../content/readings.js';
import { getLatest, getUsefulTypes } from '../../services/readings.js';
import { formatBodyWeight, formatDay, formatWeekday, parseNumber } from '../../content/format.js';
import { $, $$, html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';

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

/** The same line all day, and a new one tomorrow. */
function quoteOfTheDay() {
  const [text, source] = QUOTES[Math.round(parseDateKey(today()) / DAY_MS) % QUOTES.length];
  return html`
    <div class="band band--chalk">
      <figure class="container quote">
        <blockquote>${text}</blockquote>
        <figcaption>Quote of the day. ${source}</figcaption>
      </figure>
    </div>
  `;
}

const workoutPreview = ({ profile, week, index, workout, isLighter, title }) => html`
  <div>
    <div class="cluster cluster--apart">
      <h2>${title}</h2>
      <select class="input--auto" id="pick-workout" aria-label="Choose a workout" data-change="today:pick">
        ${selectOptions(
          week.map(({ name }, i) => ({ value: i, label: name })),
          index,
        )}
      </select>
    </div>
    <ul class="list">
      ${workout.slots.map((slot) => {
        const exercise = EXERCISE_BY_ID[slot.ex];
        const target = getNextTarget(profile, state.sessions, slot, isLighter ? 'week' : null);
        return exerciseRow({ exercise, target, unit: profile.unit });
      })}
    </ul>
  </div>
`;

function cardioLog(profile) {
  const goal = getCardioGoal(profile);
  const minutes = getCardioMinutesThisWeek();
  return html`
    <section class="log">
      <h2>Cardio this week</h2>
      <p class="cluster cluster--baseline">
        <span class="figure">${minutes} min</span><span class="muted">of ${goal} min</span>
      </p>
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
    </section>
  `;
}

function weightLog() {
  const unit = getBodyUnit();
  const last = getWeightsOldestFirst().at(-1);
  const lastText = last && `Last ${formatBodyWeight(last, unit)}`;
  return html`
    <section class="log">
      <h2>Body weight</h2>
      <form class="field__row" id="weight" data-form="weight">
        ${bodyWeightFields('body-weight', unit, {
          weight: getDraft('body-weight') ?? '',
          pounds: getDraft('body-weight-lb') ?? '',
          hint: lastText,
          action: 'today:draft',
        })}
        <button class="button">Save</button>
      </form>
      ${unit === 'st' && last && html`<p class="small muted">${lastText}</p>`}
    </section>
  `;
}

function readingsLog(profile) {
  const types = getUsefulTypes(profile);
  if (!types.length) return null;
  return html`
    <section class="log">
      <h2>Health readings</h2>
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
    </section>
  `;
}

export const todayView = {
  render() {
    const profile = getProfile();
    const active = getActiveSession();
    const thisWeek = getSessionsThisWeek();
    const week = buildWeek(profile);
    const index = (chosenWorkout ?? getNextWorkoutIndex(profile, state.sessions)) % profile.days;
    const workout = week[index];
    const isLighter = isLighterWeek(profile, state.sessions);
    const didTrain = thisWeek.some((session) => session.date === today());
    const tip = getDailyTip(profile);
    return html`
      <section class="hero">
        <div class="container hero__grid">
          <div class="hero__copy">
            <h1>Hey ${getName() || 'there'}</h1>
            <p class="lead">${describeDay({ active, workout, didTrain, isLighter })}</p>
            ${startButton({ active, didTrain })}
          </div>
          ${barbell(thisWeek.length, profile.days, {
            labels: thisWeek.map((session) => formatWeekday(session.date)),
          })}
        </div>
      </section>
      ${holdNotice(profile)} ${quoteOfTheDay()}
      ${!getName() && html`<section class="container section">${nameForm('What should we call you?')}</section>`}
      ${!active && streakPanel()} ${!active && pushCard()} ${habitPlates()} ${treatPanel()}
      ${!active && installCard()}
      <section class="container section split">
        ${workoutPreview({
          profile,
          week,
          index,
          workout,
          isLighter,
          title: didTrain && !active ? 'Next workout' : 'Workout',
        })}
        <div>
          <aside class="panel">
            <h2>From your coach</h2>
            <p class="lead">${getCoachNote()}</p>
          </aside>
          ${
            tip &&
            html`
              <aside class="panel">
                <h2>For your health today</h2>
                <p class="lead">${tip}</p>
              </aside>
            `
          }
          ${cardioLog(profile)} ${weightLog()} ${readingsLog(profile)}
        </div>
      </section>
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
  'go:health': () => navigate('health'),
  'go:account': () => navigate('account'),
  /** Opens Today at one of its logs, ready to type. */
  'go:field'({ dataset }) {
    const isHabit = dataset.value === 'protein';
    if (isHabit) chooseHabit(dataset.value);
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
