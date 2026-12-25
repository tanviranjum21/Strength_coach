/** Logging a workout, set by set, and the summary afterwards. */
import { PLACE_SUMMARY, SORE_NAMES, describeSlotChange } from '../../content/check-in.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { SORE_JOINTS } from '../../domain/check-in.js';
import { adaptExercise, getHoldReason, needsGentlePlan } from '../../domain/health.js';
import { platesPerSide, warmUpSets } from '../../domain/loads.js';
import { getNextTarget, getPersonalBests } from '../../domain/progression.js';
import { buildWeek, getNextWorkoutIndex, getSwapOptions } from '../../domain/schedule.js';
import {
  createId,
  getActiveSession,
  getProfile,
  getSessionsThisWeek,
  today,
} from '../../services/selectors.js';
import { clearCheckIn } from '../../services/check-in.js';
import { isSugarStopping } from '../../services/readings.js';
import { remove, save, state } from '../../services/store.js';
import { barbell } from '../components/barbell.js';
import { selectOptions } from '../components/fields.js';
import { workoutSafety } from '../components/health.js';
import { onActions, onChanges, onInputs } from '../events.js';
import {
  formatDay,
  formatList,
  formatNumber,
  formatSets,
  formatWeekday,
  parseNumber,
  pluralize,
} from '../../content/format.js';
import { $, html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';
import { allowSound, startRest, stopRest } from '../rest-timer.js';
import { clearChosenWorkout, todayView } from './today.js';

const EFFORTS = { easy: 'Easy', right: 'Just right', hard: 'Very hard' };
/** Only the first exercises need warm-up sets. */
const WARMED_UP_AFTER = 2;
const MAX_NOTE_LENGTH = 2000;

/** Set while a finished workout is being corrected. */
let editingId = null;
let summaryId = null;
let isFreshSummary = false;

export const isEditingWorkout = () => editingId !== null;
export const stopEditing = () => (editingId = null);

const getSession = () => (editingId ? state.sessions[editingId] : getActiveSession());
const saveSession = (session) => save(`sessions/${session.id}`, session);

const getEase = (session) => (session.deload ? 'week' : session.easy ? 'day' : null);

function createEntry(slot, ease, note = null) {
  const target = getNextTarget(getProfile(), state.sessions, slot, ease);
  return {
    id: slot.ex,
    key: slot.key,
    today: Boolean(slot.insteadOf),
    rest: slot.rest,
    why: [note, target.why].filter(Boolean).join(' '),
    effort: null,
    sets: Array.from({ length: target.sets }, () => ({ w: target.w, r: target.r, done: false })),
  };
}

function loadingAdvice(entry, session, index) {
  const exercise = EXERCISE_BY_ID[entry.id];
  const weight = entry.sets[0]?.w;
  const { unit } = session;
  if (!weight || !exercise.load) return null;
  const loading = exercise.barbell && platesPerSide(weight, unit);
  const maxWarmUps = needsGentlePlan(getProfile()) ? 2 : 3;
  const warmUps = index < WARMED_UP_AFTER ? warmUpSets(weight, exercise, unit).slice(0, maxWarmUps) : [];
  return html`
    ${
      loading &&
      html`
        <p class="small">
          Load
          ${loading.plates.length ? `each side: ${loading.plates.join(' + ')} ${unit}` : 'the empty bar'}, on
          a ${loading.bar} ${unit} bar.
        </p>
      `
    }
    ${
      warmUps.length > 0 &&
      html`
        <p class="small">
          Warm up first:
          ${warmUps.map((set) => `${formatNumber(set.weight)} ${unit} × ${set.reps}`).join(', then ')}.
        </p>
      `
    }
  `;
}

function setRow({ set, index, setIndex, exercise }) {
  const label = `${exercise.name} set ${setIndex + 1}`;
  const measure = exercise.timed ? 'seconds' : 'reps';
  const field = (name, value, inputMode, description) => html`
    <input
      id="${name}-${index}-${setIndex}"
      data-input="workout:set"
      data-field="${name}"
      data-index="${index}"
      data-set="${setIndex}"
      inputmode="${inputMode}"
      aria-label="${label} ${description}"
      value="${value}"
    />
  `;
  return html`
    <li class="set-row ${exercise.load ? '' : 'set-row--unloaded'}">
      <b>${setIndex + 1}</b>
      ${exercise.load && field('w', set.w, 'decimal', 'weight')} ${field('r', set.r, 'numeric', measure)}
      <button
        type="button"
        class="button set-row__tick"
        data-action="workout:tick"
        data-index="${index}"
        data-set="${setIndex}"
        aria-pressed="${set.done ? 'true' : 'false'}"
      >
        ${set.done ? 'Done' : 'Tick'}
      </button>
    </li>
  `;
}

const effortPicker = (entry, index) => html`
  <div class="cluster effort">
    <span>How was it?</span>
    ${Object.entries(EFFORTS).map(
      ([value, label]) => html`
        <button
          type="button"
          class="segmented__option"
          id="effort-${index}-${value}"
          data-action="workout:effort"
          data-index="${index}"
          data-value="${value}"
          aria-pressed="${entry.effort === value ? 'true' : 'false'}"
        >
          ${label}
        </button>
      `,
    )}
  </div>
`;

/** The person with the equipment they have with them today. */
function getProfileToday(session) {
  const profile = getProfile();
  return { ...profile, eq: session.checkIn?.place ?? profile.eq };
}

function swapPicker(session, exercise, index) {
  const entry = session.ex[index];
  const options = getSwapOptions(exercise.pattern, getProfileToday(session));
  if (options.length < 2 || entry.sets.some((set) => set.done)) return null;
  return html`
    <label class="field">
      Swap this exercise
      <select id="swap-${index}" data-change="workout:swap" data-index="${index}">
        ${selectOptions(
          options.map(({ id, name }) => ({ value: id, label: name })),
          exercise.id,
        )}
      </select>
    </label>
  `;
}

function exerciseCard(session, index) {
  const entry = session.ex[index];
  const exercise = adaptExercise(EXERCISE_BY_ID[entry.id], getProfile());
  const [low, high] = exercise.reps;
  const isDone = entry.sets.every((set) => set.done);
  return html`
    <article class="exercise-card ${isDone ? 'is-done' : ''}" id="exercise-${index}">
      <header class="cluster cluster--apart">
        <h2>${exercise.name}</h2>
        <span class="exercise-card__range">${low} to ${high} ${exercise.timed ? 'seconds' : 'reps'}</span>
      </header>
      <p>${entry.why}</p>
      <div id="loading-${index}">${loadingAdvice(entry, session, index)}</div>
      <div class="set-row set-row--head ${exercise.load ? '' : 'set-row--unloaded'}" aria-hidden="true">
        <span>Set</span>
        ${exercise.load && html`<span>${session.unit}${exercise.equipment === 'd' ? ' each' : ''}</span>`}
        <span>${exercise.timed ? 'Seconds' : 'Reps'}</span>
        <span></span>
      </div>
      <ol class="set-list">
        ${entry.sets.map((set, setIndex) => setRow({ set, index, setIndex, exercise }))}
      </ol>
      <div class="cluster">
        <button type="button" class="button button--link" data-action="workout:add-set" data-index="${index}">
          Add set
        </button>
        ${
          entry.sets.length > 1 &&
          html`
            <button
              type="button"
              class="button button--link"
              data-action="workout:remove-set"
              data-index="${index}"
            >
              Remove last set
            </button>
          `
        }
      </div>
      ${entry.sets.some((set) => set.done) && effortPicker(entry, index)}
      <details>
        <summary>Form and swaps</summary>
        <p>${exercise.cue}</p>
        ${swapPicker(session, exercise, index)}
      </details>
    </article>
  `;
}

/** Redraws one exercise, so the rest of the page and the keyboard stay put. */
function redrawExercise(index) {
  const card = $(`#exercise-${index}`);
  const wasOpen = $('details', card).open;
  card.outerHTML = exerciseCard(getSession(), index);
  $(`#exercise-${index} details`).open = wasOpen;
}

function describeToday({ checkIn }) {
  const place = checkIn && checkIn.place !== checkIn.usual && PLACE_SUMMARY[checkIn.place];
  const time = checkIn && checkIn.time !== 'full' && `${checkIn.time} minutes`;
  const fitted = [time, place].filter(Boolean).join(' ');
  return `${fitted && `Fitted to ${fitted}. `}Tick each set as you finish it, and the rest timer starts.`;
}

export const workoutView = {
  tab: 'today',
  render() {
    const session = getSession();
    return html`
      <section class="hero">
        <div class="container section">
          <h1>${session.name}</h1>
          <p class="lead">${editingId ? `Editing ${formatDay(session.date)}` : describeToday(session)}</p>
        </div>
      </section>
      <section class="container section">
        ${workoutSafety(getProfile())}
        <div class="exercise-grid">${session.ex.map((_, index) => exerciseCard(session, index))}</div>
        <label class="field">
          Notes
          <textarea
            id="workout-note"
            rows="2"
            maxlength="${MAX_NOTE_LENGTH}"
            placeholder="Sleep, energy, anything that hurt"
            data-input="workout:note"
          >
${session.note}</textarea>
        </label>
        <div class="cluster workout-actions">
          <button type="button" class="button button--primary button--large" data-action="workout:finish">
            ${editingId ? 'Save changes' : 'Finish workout'}
          </button>
          ${!editingId && html`<button type="button" class="button button--large" data-action="workout:discard">Discard</button>`}
        </div>
      </section>
    `;
  },
};

/** A closing word that fits the day they had. */
function describeEffort({ checkIn, easy }) {
  if (!checkIn) return null;
  if (easy && checkIn.feel === 'tired')
    return 'You were tired and trained anyway. Your usual weights are back next time.';
  const joints = checkIn.sore.filter((area) => SORE_JOINTS.includes(area));
  if (joints.length) {
    return `Notice how your ${formatList(joints.map((joint) => SORE_NAMES[joint]))} feel tomorrow, and say so at your next check-in.`;
  }
  if (checkIn.time !== 'full')
    return `You had ${checkIn.time} minutes and used them. Short workouts count in full.`;
  return null;
}

function personalBestText(best, exercise, unit) {
  if (!best) return null;
  if (!exercise.load) return html`<p>Best set ${best.now}, up from ${best.before}</p>`;
  return html`
    <p>Estimated one-rep max ${formatNumber(best.now)} ${unit}, up from ${formatNumber(best.before)}</p>
  `;
}

export const summaryView = {
  tab: 'today',
  render() {
    const session = state.sessions[summaryId];
    if (!session) return todayView.render();
    const profile = getProfile();
    const word = describeEffort(session);
    const bests = getPersonalBests(state.sessions, session);
    const sets = session.ex.flatMap((entry) => entry.sets.filter((set) => set.done));
    const volume = Math.round(sets.reduce((total, set) => total + (set.w || 0) * set.r, 0));
    const minutes = Math.max(1, Math.round((session.last - session.start) / 60_000));
    const thisWeek = getSessionsThisWeek();
    const next = buildWeek(profile)[getNextWorkoutIndex(profile, state.sessions)];
    const animate = isFreshSummary ? 'last' : null;
    isFreshSummary = false;
    return html`
      <section class="hero">
        <div class="container hero__grid">
          <div class="hero__copy">
            <h1>${session.name} done</h1>
            <p class="lead">
              ${pluralize(sets.length, 'set')} in
              ${pluralize(minutes, 'minute')}${volume > 0 && `, ${volume.toLocaleString()} ${session.unit} lifted`}
            </p>
            <button type="button" class="button button--accent button--large" data-action="go:today">
              Back to today
            </button>
          </div>
          ${barbell(thisWeek.length, profile.days, {
            labels: thisWeek.map(({ date }) => formatWeekday(date)),
            animate,
          })}
        </div>
      </section>
      <section class="container section split">
        <div>
          <h2>${bests.length ? pluralize(bests.length, 'new personal best') : 'What you did'}</h2>
          <ul class="list">
            ${session.ex
              .filter((entry) => entry.sets.some((set) => set.done))
              .map((entry) => {
                const exercise = EXERCISE_BY_ID[entry.id];
                const best = bests.find(({ id }) => id === entry.id);
                return html`
                  <li class="exercise-row">
                    <h3>${exercise.name}</h3>
                    <span class="exercise-row__target">${formatSets(entry, exercise, session.unit)}</span>
                    ${personalBestText(best, exercise, session.unit)}
                  </li>
                `;
              })}
          </ul>
        </div>
        <div>
          <h2>Before next time</h2>
          ${word && html`<p class="lead">${word}</p>`}
          <p>
            Eat a meal with 25 to 40 g of protein in the next few hours. Give the same muscles about 48 hours
            before you train them hard again.
          </p>
          <p>Next is ${next.name}. Your targets are already updated.</p>
        </div>
      </section>
    `;
  },
};

/** Opens today's version of a planned workout, made from the check-in. */
export function startWorkout(index, plan, checkIn) {
  const profile = getProfile();
  if (getHoldReason(profile) || isSugarStopping()) return navigate('today');
  const now = Date.now();
  editingId = null;
  clearChosenWorkout();
  clearCheckIn();
  saveSession({
    id: createId(),
    date: today(),
    start: now,
    last: now,
    day: index,
    days: profile.days,
    name: plan.name,
    unit: profile.unit,
    status: 'active',
    deload: plan.isLighter,
    easy: plan.ease === 'day',
    checkIn: { ...checkIn, usual: profile.eq },
    note: '',
    ex: plan.slots.map((slot) => createEntry(slot, plan.ease, describeSlotChange(slot, plan.pushOn))),
  });
  navigate('workout');
}

function finishWorkout() {
  const session = getSession();
  if (!session.ex.some((entry) => entry.sets.some((set) => set.done))) {
    return showToast('Tick at least one set first.');
  }
  const wasEditing = editingId !== null;
  session.status = 'done';
  saveSession(session);
  stopRest();
  editingId = null;
  if (wasEditing) return navigate('progress');
  summaryId = session.id;
  isFreshSummary = true;
  navigate('summary');
}

/** Points at the first empty box, or returns false when the set can be ticked. */
function askForMissingValue(set, exercise, index, setIndex) {
  const missing = exercise.load && !set.w ? 'w' : !set.r ? 'r' : null;
  if (!missing) return false;
  const what = missing === 'w' ? 'weight' : exercise.timed ? 'seconds' : 'reps';
  showToast(missing === 'w' ? 'Enter the weight first.' : `Enter your ${what} first.`);
  $(`#${missing}-${index}-${setIndex}`).focus();
  return true;
}

function toggleSet(index, setIndex) {
  const session = getSession();
  const entry = session.ex[index];
  const set = entry.sets[setIndex];
  if (!set.done && askForMissingValue(set, EXERCISE_BY_ID[entry.id], index, setIndex)) return;
  set.done = !set.done;
  if (set.done && !editingId) {
    session.last = Date.now();
    allowSound();
    const isLastSet = session.ex.every((other) => other.sets.every(({ done }) => done));
    if (isLastSet) stopRest();
    else startRest(entry.rest || 90);
  }
  saveSession(session);
  redrawExercise(index);
  $(`#exercise-${index} .set-row__tick[data-set="${setIndex}"]`).focus({ preventScroll: true });
}

onActions({
  'workout:finish': finishWorkout,
  'workout:resume'() {
    editingId = null;
    navigate('workout');
  },
  'workout:edit'({ dataset }) {
    editingId = dataset.id;
    navigate('workout');
  },
  'workout:discard'() {
    const session = getSession();
    remove(`sessions/${session.id}`);
    stopRest();
    navigate('today');
    showToast('Workout discarded.', () => {
      saveSession(session);
      render();
    });
  },
  'workout:tick': ({ dataset }) => toggleSet(Number(dataset.index), Number(dataset.set)),
  'workout:add-set'({ dataset }) {
    const session = getSession();
    const { sets } = session.ex[dataset.index];
    const { w, r } = sets.at(-1);
    sets.push({ w, r, done: false });
    saveSession(session);
    redrawExercise(dataset.index);
  },
  'workout:remove-set'({ dataset }) {
    const session = getSession();
    const { sets } = session.ex[dataset.index];
    const removed = sets.pop();
    saveSession(session);
    redrawExercise(dataset.index);
    if (!removed.done) return;
    showToast('Set removed.', () => {
      sets.push(removed);
      saveSession(session);
      render();
    });
  },
  'workout:effort'({ id, dataset }) {
    const session = getSession();
    const entry = session.ex[dataset.index];
    entry.effort = entry.effort === dataset.value ? null : dataset.value;
    saveSession(session);
    redrawExercise(dataset.index);
    document.getElementById(id).focus({ preventScroll: true });
  },
});

onInputs({
  'workout:note'(textarea) {
    const session = getSession();
    session.note = textarea.value.slice(0, MAX_NOTE_LENGTH);
    saveSession(session);
  },
  'workout:set'({ value, dataset }) {
    const session = getSession();
    const index = Number(dataset.index);
    const setIndex = Number(dataset.set);
    const entry = session.ex[index];
    entry.sets[setIndex][dataset.field] = parseNumber(value);
    if (dataset.field === 'w') {
      // A new weight carries to the later sets that are not done yet.
      entry.sets.forEach((set, i) => {
        if (i <= setIndex || set.done) return;
        set.w = entry.sets[setIndex].w;
        $(`#w-${index}-${i}`).value = set.w ?? '';
      });
      $(`#loading-${index}`).innerHTML = loadingAdvice(entry, session, index) ?? '';
    }
    saveSession(session);
  },
});

onChanges({
  'workout:swap'({ value, dataset }) {
    const session = getSession();
    const profile = getProfile();
    const old = session.ex[dataset.index];
    const ease = getEase(session);
    // Easing off drops a set when the entry is made, so ask for one more.
    const sets = old.sets.length + (ease ? 1 : 0);
    // A choice made for sore knees or a hotel room should not change the plan.
    const isForToday = old.today || getProfileToday(session).eq !== profile.eq;
    session.ex[dataset.index] = {
      ...createEntry({ ex: value, key: old.key, rest: old.rest, sets }, ease),
      today: isForToday,
    };
    saveSession(session);
    if (!editingId && !isForToday)
      save('profile', { ...profile, swaps: { ...profile.swaps, [old.key]: value } });
    redrawExercise(dataset.index);
    showToast(isForToday ? 'Swapped for today.' : 'Swapped here and in your plan.');
  },
});
