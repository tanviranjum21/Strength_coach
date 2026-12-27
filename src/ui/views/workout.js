/** Logging a workout, set by set, and the summary afterwards. */
import { PLACE_SUMMARY, SORE_NAMES, describeSlotChange } from '../../content/check-in.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { SORE_JOINTS } from '../../domain/check-in.js';
import { adaptExercise, getHoldReason, needsGentlePlan } from '../../domain/health.js';
import { moveOnRack, platesPerSide, warmUpSets } from '../../domain/loads.js';
import { getBestScore, getHistory, getNextTarget, getPersonalBests } from '../../domain/progression.js';
import { buildWeek, getNextWorkoutIndex, getSwapOptions } from '../../domain/schedule.js';
import { getLiftedKilos } from '../../domain/milestones.js';
import { getStyle } from '../../domain/splits.js';
import { countSets } from '../../domain/training.js';
import { compareWeight } from '../../content/milestones.js';
import { createId, getActiveSession, getProfile, getTrainee, today } from '../../services/selectors.js';
import {
  fillMissingWeights,
  getExerciseCalories,
  getPlannedCalories,
  getWorkoutCalories,
} from '../../services/body.js';
import { clearCheckIn } from '../../services/check-in.js';
import { endPause, pickUp } from '../../services/pause.js';
import { isSugarStopping } from '../../services/readings.js';
import { remove, save, state } from '../../services/store.js';
import { barbell } from '../components/barbell.js';
import { weightPrompt } from '../components/calories-used.js';
import { weekPicture } from '../components/week-picture.js';
import { demoPlayer, playDemos } from '../components/demo.js';
import { selectOptions } from '../components/fields.js';
import { mistakeList } from '../components/guide.js';
import { workoutSafety } from '../components/health.js';
import { calories, stepper } from '../components/stepper.js';
import { closeDialog, openDialog } from '../dialog.js';
import { onActions, onChanges, onInputs } from '../events.js';
import {
  formatDay,
  formatList,
  formatNumber,
  formatSets,
  formatWhole,
  parseNumber,
  pluralize,
} from '../../content/format.js';
import { $, html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';
import { startHold, startRest, stopRest, whenHeld } from '../rest-timer.js';
import { canKeepScreenOn } from '../screen.js';
import { allowSound } from '../sound.js';
import { workoutClock } from '../workout-clock.js';
import { clearChosenWorkout } from './log.js';
import { getAfterWorkout, nextStepButton, todayView } from './today.js';

const EFFORTS = { easy: 'Easy', right: 'Just right', hard: 'Very hard' };
/** Only the first exercises need warm-up sets. */
const WARMED_UP_AFTER = 2;
const MAX_NOTE_LENGTH = 2000;

/** Set while a finished workout is being corrected. */
let editingId = null;
let summaryId = null;
let isFreshSummary = false;

export const isEditingWorkout = () => editingId !== null;
/** The exercise on screen, and the workout it belongs to. */
let shown = { id: null, index: 0 };
let celebrates = false;

export const stopEditing = () => (editingId = null);

const getSession = () => (editingId ? state.sessions[editingId] : getActiveSession());
const saveSession = (session) => save(`sessions/${session.id}`, session);

const getEase = (session) => (session.deload ? 'week' : session.easy ? 'day' : null);

function createEntry(slot, ease, note = null) {
  const target = getNextTarget(getTrainee(), state.sessions, slot, ease);
  return {
    id: slot.ex,
    key: slot.key,
    today: Boolean(slot.insteadOf),
    rest: slot.rest,
    why: [note, target.why].filter(Boolean).join(' '),
    effort: null,
    // The next target may correct a first weight at once.
    ...(target.isStart && { start: true }),
    sets: Array.from({ length: target.sets }, () => ({ w: target.w, r: target.r, done: false })),
  };
}

function loadingAdvice(entry, session, index) {
  const exercise = EXERCISE_BY_ID[entry.id];
  const weight = entry.sets[0]?.w;
  const { unit } = session;
  if (!weight || !exercise.load) return null;
  const loading = exercise.barbell && platesPerSide(weight, unit);
  const isBelowBar = exercise.barbell && !loading;
  const maxWarmUps = needsGentlePlan(getProfile()) ? 2 : 3;
  const warmUps = index < WARMED_UP_AFTER ? warmUpSets(weight, exercise, unit).slice(0, maxWarmUps) : [];
  return html`
    ${
      isBelowBar &&
      html`<p class="small">
        That is lighter than the usual bar. Take a short bar from the rack, or two light dumbbells.
      </p>`
    }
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
          ${warmUps.map((set) => `${set.reps} reps with ${formatNumber(set.weight)} ${unit}`).join(', then ')}.
        </p>
      `
    }
  `;
}

/** Exercises done with one dumbbell. With the others there is one in each hand. */
const ONE_DUMBBELL = ['gsq', 'sumo', 'hkp', 'drow', 'dpo', 'dbridge', 'dlcurl', 'sldl'];
const hasPair = ({ id, equipment, load }) =>
  equipment === 'd' && load === 'dumbbell' && !ONE_DUMBBELL.includes(id);

/** Such as "90 seconds" or "2½ minutes". */
function formatRest(seconds) {
  const minutes = Math.floor(seconds / 60);
  if (seconds < 120 && seconds !== 60) return `${seconds} seconds`;
  if (seconds % 60 === 0) return pluralize(minutes, 'minute');
  return seconds % 60 === 30 ? `${minutes}½ minutes` : `${seconds} seconds`;
}

/** What to do, in one sentence that needs no gym words, and the buttons to change it. */
function instructions(entry, exercise, session, index) {
  const open = entry.sets.filter((set) => !set.done);
  if (editingId) return null;
  if (!open.length) {
    const kcal = getExerciseCalories(entry);
    return kcal && html`<p class="do-this"><b>Done.</b> ${calories(kcal)} used here.</p>`;
  }
  const { w, r } = open[0];
  const { unit } = session;
  const isStarted = open.length < entry.sets.length;
  const measure = exercise.timed ? 'second' : 'rep';
  const how = !w
    ? ''
    : hasPair(exercise)
      ? ` with ${formatNumber(w)} ${unit} in each hand`
      : exercise.equipment === 'd'
        ? ` with a ${formatNumber(w)} ${unit} dumbbell`
        : ` with ${formatNumber(w)} ${unit}`;
  const dial = (field, label, text) =>
    stepper({ id: `${field}-dial-${index}`, label, text, action: 'workout:adjust', data: { field, index } });
  return html`
    <div class="do-this">
      <p class="do-this__title">
        ${isStarted ? 'Still to do:' : 'Do'} ${pluralize(open.length, 'set')} of
        ${r ? pluralize(r, measure) : `${measure}s`}${how}
      </p>
      ${exercise.load && dial('w', 'Weight', w ? `${formatNumber(w)} ${unit}` : 'None')}
      ${dial('r', exercise.timed ? 'Seconds' : 'Reps', r ?? '-')}
      <p class="small">
        Rest ${formatRest(entry.rest || 90)} between sets. ${calories(getPlannedCalories(entry))}
      </p>
    </div>
  `;
}

/** Without a body weight the first weights are for anybody, so say how to make them fit. */
function bodyPrompt(entry, exercise) {
  if (editingId || !entry.start || !exercise.load || getTrainee().kilos) return null;
  return html`<p class="small">
    I do not know your size yet, so this is a guess. <a href="#body">Make it fit me</a>
  </p>`;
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

/** For exercises held for time: counts down, then ticks the set by itself. */
function holdButton(entry, exercise, index) {
  const setIndex = entry.sets.findIndex((set) => !set.done);
  if (!exercise.timed || editingId || setIndex === -1) return null;
  const seconds = entry.sets[setIndex].r;
  return html`
    <button
      type="button"
      class="button button--accent button--large button--wide"
      id="hold-${index}"
      data-action="workout:hold"
      data-index="${index}"
      data-set="${setIndex}"
    >
      Start timer: ${seconds ? `${seconds} seconds` : `set ${setIndex + 1}`}
    </button>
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
  const isElsewhere = ({ id }) => session.ex.some((other) => other !== entry && other.id === id);
  const options = getSwapOptions(exercise.pattern, getProfileToday(session)).filter(
    (option) => !isElsewhere(option),
  );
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

/** The last sets that beat everything logged before, or null. */
function findNewBest(entry, session) {
  const exercise = EXERCISE_BY_ID[entry.id];
  const done = entry.sets.filter((set) => set.done && set.r > 0);
  const earlier = getHistory(state.sessions, entry.id, session.unit).filter(
    (past) => past.start < session.start,
  );
  if (!done.length || !earlier.length) return null;
  const before = Math.max(...earlier.map((past) => getBestScore(past, exercise)));
  const score = (set) => getBestScore({ sets: [set] }, exercise);
  const best = done.reduce((a, b) => (score(b) > score(a) ? b : a));
  return score(best) > before + 0.01 ? best : null;
}

function newBest(entry, exercise, session) {
  const best = findNewBest(entry, session);
  if (!best) return null;
  const what = exercise.load
    ? `${formatNumber(best.w)} ${session.unit} for ${best.r}`
    : `${best.r} ${exercise.timed ? 'seconds' : 'reps'}`;
  return html`<p class="new-best ${celebrates && 'new-best--fresh'}">New personal best: ${what}</p>`;
}

/** Where to go once every set is ticked. */
function nextButton(session, index) {
  if (!isFinished(session.ex[index])) return null;
  const next = findUnfinished(session, index);
  if (next === -1) {
    return html`<p class="lead" role="status">Every set is done. Finish the workout below.</p>`;
  }
  return html`
    <button
      type="button"
      class="button button--accent button--large button--wide"
      data-action="workout:go"
      data-index="${next}"
    >
      Next: ${EXERCISE_BY_ID[session.ex[next].id].name}
    </button>
  `;
}

function exerciseCard(session, index) {
  const entry = session.ex[index];
  const exercise = adaptExercise(EXERCISE_BY_ID[entry.id], getProfile());
  const [low, high] = exercise.reps;
  const canRemoveSet = entry.sets.length > 1 && !entry.sets.at(-1).done;
  return html`
    <article class="exercise-card" id="exercise-${index}">
      <div class="exercise-card__demo">${demoPlayer(exercise.id)}</div>
      <div class="exercise-card__sets">
        <header>
          <h2>${exercise.name}</h2>
          <p class="exercise-card__range">Goal: ${low} to ${high} ${exercise.timed ? 'seconds' : 'reps'}</p>
        </header>
        <div id="do-this-${index}">${instructions(entry, exercise, session, index)}</div>
        <p>${entry.why}</p>
        ${bodyPrompt(entry, exercise)}
        <div id="loading-${index}">${loadingAdvice(entry, session, index)}</div>
        <div class="set-row set-row--head ${exercise.load ? '' : 'set-row--unloaded'}" aria-hidden="true">
          <span>Set</span>
          ${exercise.load && html`<span>${session.unit}${hasPair(exercise) ? ' each' : ''}</span>`}
          <span>${exercise.timed ? 'Seconds' : 'Reps'}</span>
          <span></span>
        </div>
        <ol class="set-list">
          ${entry.sets.map((set, setIndex) => setRow({ set, index, setIndex, exercise }))}
        </ol>
        <div id="hold-button-${index}">${holdButton(entry, exercise, index)}</div>
        <div role="status">${newBest(entry, exercise, session)}</div>
        <div class="cluster">
          <button
            type="button"
            class="button button--link"
            data-action="workout:add-set"
            data-index="${index}"
          >
            Add set
          </button>
          ${
            canRemoveSet &&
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
        ${entry.sets.some((set) => set.done) && effortPicker(entry, index)} ${nextButton(session, index)}
        ${swapPicker(session, exercise, index)}
      </div>
      <div class="exercise-card__form">
        <h3>Do it well</h3>
        <p>${exercise.cue}</p>
        <h3>Three common mistakes</h3>
        ${mistakeList(exercise.id)}
      </div>
    </article>
  `;
}

const isFinished = (entry) => entry.sets.every((set) => set.done);

/** The next exercise with sets left, looking forward first. -1 when there is none. */
function findUnfinished(session, from = -1) {
  const isOpen = (entry) => !isFinished(entry);
  const ahead = session.ex.findIndex((entry, i) => i > from && isOpen(entry));
  return ahead === -1 ? session.ex.findIndex(isOpen) : ahead;
}

function getCurrentIndex(session) {
  if (shown.id !== session.id) shown = { id: session.id, index: Math.max(0, findUnfinished(session)) };
  return Math.min(shown.index, session.ex.length - 1);
}

/** Every exercise of the workout, to see how far along it is and to jump about. */
function exerciseRail(session) {
  const current = getCurrentIndex(session);
  return html`
    <ol class="rail">
      ${session.ex.map((entry, index) => {
        const done = entry.sets.filter((set) => set.done).length;
        return html`
          <li>
            <button
              type="button"
              class="rail__item ${isFinished(entry) ? 'is-done' : ''}"
              id="rail-${index}"
              data-action="workout:go"
              data-index="${index}"
              ${index === current && html`aria-current="step"`}
            >
              <b>${EXERCISE_BY_ID[entry.id].name}</b>
              <span>
                ${isFinished(entry) ? 'Done' : `${done} of ${pluralize(entry.sets.length, 'set')}`}
              </span>
            </button>
          </li>
        `;
      })}
      ${
        !editingId &&
        getAfterWorkout().map(
          ([name, note]) => html`
            <li>
              <div class="rail__item rail__item--after"><b>Then: ${name}</b><span>${note}</span></div>
            </li>
          `,
        )
      }
    </ol>
  `;
}

/** One plate for each finished exercise. */
function loadedBar(session, { animate = null } = {}) {
  return barbell(session.ex.filter(isFinished).length, session.ex.length, { animate });
}

function centreRail() {
  const rail = $('.rail');
  const item = $('[aria-current]', rail)?.parentElement;
  if (item) rail.scrollLeft = item.offsetLeft - (rail.clientWidth - item.clientWidth) / 2;
}

function redrawProgress(session, animate) {
  if (!$('#workout-rail')) return;
  $('#workout-rail').innerHTML = exerciseRail(session);
  $('#workout-bar').innerHTML = loadedBar(session, { animate });
  centreRail();
}

/** Redraws one exercise, so the rest of the page and the keyboard stay put. */
function redrawExercise(index, { celebrate = false, animateBar = null } = {}) {
  const session = getSession();
  celebrates = celebrate;
  const card = $(`#exercise-${index}`);
  // A timer can end while another exercise is on screen.
  if (!card) return redrawProgress(session, animateBar);
  // The demo carries on from where it was.
  const demo = $('.demo', card);
  card.outerHTML = exerciseCard(session, index);
  celebrates = false;
  const next = $(`#exercise-${index} .demo`);
  if (next.dataset.id === demo.dataset.id) next.replaceWith(demo);
  redrawProgress(session, animateBar);
  playDemos();
}

function describeToday({ checkIn }) {
  const place = checkIn && checkIn.place !== checkIn.usual && PLACE_SUMMARY[checkIn.place];
  const time = checkIn && checkIn.time !== 'full' && `${checkIn.time} minutes`;
  const fitted = [time, place].filter(Boolean).join(' ');
  return `${fitted && `Fitted to ${fitted}. `}Tick each set as you finish it, and the rest timer starts.${canKeepScreenOn() ? ' Your screen stays on.' : ''}`;
}

export const workoutView = {
  tab: 'today',
  render() {
    const session = getSession();
    return html`
      <section class="hero">
        <div class="container workout-header">
          <div>
            <h1>${session.name}</h1>
            <p class="lead">${editingId ? `Editing ${formatDay(session.date)}` : describeToday(session)}</p>
          </div>
          <div id="workout-bar">${loadedBar(session)}</div>
        </div>
      </section>
      <section class="container section">
        ${workoutSafety(getProfile())} ${!editingId && workoutClock(session)}
        <nav id="workout-rail" aria-label="Exercises in this workout">${exerciseRail(session)}</nav>
        ${exerciseCard(session, getCurrentIndex(session))}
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
  mount: centreRail,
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

function workoutCalories(session) {
  const kcal = getWorkoutCalories(session);
  return (
    kcal &&
    html`<p>
      ${calories(kcal)} used, on top of what your body burns at rest. It is an estimate from your weight and
      your sets. ${weightPrompt()}
    </p>`
  );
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
    const likeness = compareWeight(getLiftedKilos(session));
    const minutes = Math.max(1, Math.round((session.last - session.start) / 60_000));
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
              ${pluralize(minutes, 'minute')}${volume > 0 && `, ${formatWhole(volume)} ${session.unit} lifted`}.
              ${likeness && `That is ${likeness}.`}
            </p>
            ${workoutCalories(session)} ${nextStepButton()}
          </div>
          ${weekPicture({ animate })}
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
  endPause();
  saveSession({
    id: createId(),
    date: today(),
    start: now,
    last: now,
    day: index,
    days: profile.days,
    style: getStyle(profile),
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

/** Ending early is allowed. It just has to be a choice, because it leaves the day open. */
function askAboutTheRest({ done, total, needed }) {
  openDialog(html`
    <h2 id="dialog-title">${pluralize(needed - done, 'set')} short</h2>
    <p>
      You did ${done} of ${total}. It is saved either way, but ${needed} are needed for the workout to count
      towards your streak.
    </p>
    <button
      type="button"
      class="button button--primary button--large button--wide"
      data-action="dialog:close"
    >
      Keep going
    </button>
    <button type="button" class="dialog__choice" data-action="workout:finish-early">
      <b>Stop here for now</b><span>You can pick it up again later today.</span>
    </button>
    <button type="button" class="dialog__choice" data-action="go:today">
      <b>I need a break, or another day</b><span>Your sets are kept.</span>
    </button>
  `);
}

function finishWorkout({ isSure = false } = {}) {
  const session = getSession();
  if (!session.ex.some((entry) => entry.sets.some((set) => set.done))) {
    return showToast('Tick at least one set first.');
  }
  const wasEditing = editingId !== null;
  const count = countSets(session);
  if (!wasEditing && !isSure && !count.isEnough) return askAboutTheRest(count);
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

const focusTick = (index, setIndex) =>
  $(`#exercise-${index} .set-row__tick[data-set="${setIndex}"]`).focus({ preventScroll: true });

/** A finished set is never undone by a stray tap. */
function askWhyUntick(entry, index, setIndex) {
  const reason = (value, label, detail) => html`
    <button
      type="button"
      class="dialog__choice"
      data-action="workout:untick"
      data-value="${value}"
      data-index="${index}"
      data-set="${setIndex}"
    >
      <b>${label}</b><span>${detail}</span>
    </button>
  `;
  openDialog(html`
    <h2 id="dialog-title">Set ${setIndex + 1} is already done</h2>
    <p>${EXERCISE_BY_ID[entry.id].name}. Did something go wrong?</p>
    <button
      type="button"
      class="button button--primary button--large button--wide"
      data-action="dialog:close"
    >
      No, keep it done
    </button>
    ${reason('mistake', 'I ticked it by mistake', 'Takes the tick off.')}
    ${reason('unfinished', 'I have not finished the reps', 'Takes you back to this set.')}
  `);
}

function toggleSet(index, setIndex) {
  const session = getSession();
  const entry = session.ex[index];
  const set = entry.sets[setIndex];
  if (set.done) return askWhyUntick(entry, index, setIndex);
  if (askForMissingValue(set, EXERCISE_BY_ID[entry.id], index, setIndex)) return;
  if (!editingId) allowSound();
  finishSet(session, index, setIndex);
  focusTick(index, setIndex);
}

function finishSet(session, index, setIndex) {
  const entry = session.ex[index];
  const set = entry.sets[setIndex];
  const bestBefore = findNewBest(entry, session);
  set.done = true;
  if (!editingId) {
    session.last = Date.now();
    if (findUnfinished(session) === -1) stopRest();
    else startRest(entry.rest || 90);
  }
  saveSession(session);
  redrawExercise(index, {
    celebrate: findNewBest(entry, session) !== bestBefore,
    animateBar: isFinished(entry) ? 'last' : null,
  });
}

/** The timer of a held set ran out, or was stopped early. */
whenHeld(({ sessionId, exerciseId, index, setIndex }, seconds) => {
  const session = getActiveSession();
  const entry = session?.ex[index];
  // The workout may have been finished or changed on another device meanwhile.
  if (editingId || session?.id !== sessionId || entry?.id !== exerciseId) return;
  const set = entry.sets[setIndex];
  if (!set || set.done) return;
  set.r = seconds;
  finishSet(session, index, setIndex);
});

onActions({
  'workout:finish': () => finishWorkout(),
  'workout:finish-early'() {
    closeDialog();
    finishWorkout({ isSure: true });
  },
  /** Carries on with a workout that was ended early today. */
  'workout:reopen'({ dataset }) {
    const session = state.sessions[dataset.value];
    if (!session || getActiveSession()) return navigate('today');
    pickUp(session);
    fillMissingWeights();
    editingId = null;
    navigate('workout');
  },
  'workout:resume'() {
    fillMissingWeights();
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
  'workout:hold'({ dataset }) {
    const session = getSession();
    const index = Number(dataset.index);
    const setIndex = Number(dataset.set);
    const entry = session.ex[index];
    const set = entry.sets[setIndex];
    if (askForMissingValue(set, EXERCISE_BY_ID[entry.id], index, setIndex)) return;
    allowSound();
    startHold(set.r, { sessionId: session.id, exerciseId: entry.id, index, setIndex });
  },
  /** The plus and minus change every set that is still to do. */
  'workout:adjust'({ id, dataset }) {
    const session = getSession();
    const index = Number(dataset.index);
    const entry = session.ex[index];
    const exercise = EXERCISE_BY_ID[entry.id];
    const direction = Number(dataset.value);
    const open = entry.sets.filter((set) => !set.done);
    const [{ w, r }] = open;
    const step = exercise.timed ? 5 : 1;
    for (const set of open) {
      if (dataset.field === 'w') set.w = moveOnRack(w, exercise, session.unit, direction);
      else set.r = Math.max(step, (r || 0) + direction * step);
    }
    saveSession(session);
    redrawExercise(index);
    document.getElementById(id).focus({ preventScroll: true });
  },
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
    if (sets.length > 1 && !sets.at(-1).done) sets.pop();
    saveSession(session);
    redrawExercise(dataset.index);
  },
  'workout:go'({ dataset }) {
    shown = { id: getSession().id, index: Number(dataset.index) };
    render();
    $('#workout-rail').scrollIntoView({ block: 'start' });
    $(`#rail-${dataset.index}`).focus({ preventScroll: true });
  },
  /** The only way to take back a tick, and only after saying why. */
  'workout:untick'({ dataset }) {
    const index = Number(dataset.index);
    const setIndex = Number(dataset.set);
    const session = getSession();
    session.ex[index].sets[setIndex].done = false;
    saveSession(session);
    if (!editingId) stopRest();
    closeDialog();
    redrawExercise(index);
    if (dataset.value === 'unfinished') {
      const reps = $(`#r-${index}-${setIndex}`);
      reps.focus();
      reps.select();
      showToast(`Back to set ${setIndex + 1}. Tick it once your reps are done.`);
    } else {
      focusTick(index, setIndex);
      showToast(`Set ${setIndex + 1} is not ticked any more.`);
    }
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
    const exercise = EXERCISE_BY_ID[entry.id];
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
    if (dataset.field === 'r') {
      $(`#hold-button-${index}`).innerHTML = holdButton(entry, exercise, index) ?? '';
    }
    $(`#do-this-${index}`).innerHTML = instructions(entry, exercise, session, index) ?? '';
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
