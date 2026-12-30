import { EQUIPMENT_SUMMARY, GOALS, SORE_AREAS, WEEKDAYS } from '../../content/options.js';
import { formatList, formatReps, pluralize } from '../../content/format.js';
import { LENGTHS, MAX_PRIORITIES, REP_CHOICES, STYLES } from '../../content/plan-options.js';
import { estimateMinutes } from '../../domain/check-in.js';
import { EXERCISE_BY_ID, MUSCLES } from '../../domain/exercises.js';
import { adaptExercise, needsGentlePlan } from '../../domain/health.js';
import { buildWeek, getMostSets, getNextWorkoutIndex, getSwapOptions } from '../../domain/schedule.js';
import { isOwnPlan } from '../../domain/own-plan.js';
import { getStyle, getStyles } from '../../domain/splits.js';
import {
  changeSets,
  hasEdits,
  removeFromPlan,
  resetEdits,
  setPlanOption,
  setStyle,
  swapInPlan,
  useCoachPlan,
} from '../../services/plan.js';
import { getProfile } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { doesYoga } from '../../domain/training.js';
import { describeWeek } from '../../content/training.js';
import { choices, segmented, selectOptions } from '../components/fields.js';
import { stageNotice } from '../components/care.js';
import { fold, isFoldOpen } from '../components/fold.js';
import { guideButton } from '../components/guide.js';
import { ownPlanInvite } from '../components/own-plan-invite.js';
import { healthChanges, holdNotice } from '../components/health.js';
import { goalTargets } from '../components/plan-summary.js';
import { programmeInvite, programmePlan } from '../components/programme.js';
import { onActions, onChanges } from '../events.js';
import { $$, html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

/** The workout on screen. Starts at the one that is up next. */
let shownDay = null;
let tab = 'workouts';
export const getShownDay = () => {
  const profile = getProfile();
  return Math.min(shownDay ?? getNextWorkoutIndex(profile, state.sessions), profile.days - 1);
};

const toOptions = (record) => Object.entries(record).map(([value, label]) => ({ value, label }));
const toDetailedOptions = (record) =>
  Object.entries(record).map(([value, { name, detail }]) => ({ value, label: name, detail }));

function describePlan(profile) {
  const { eq, sore } = profile;
  if (isOwnPlan(profile)) return 'You built this week yourself. I set the weights and keep count.';
  const avoided = sore?.length
    ? `, avoiding heavy load on your ${formatList(sore.map((area) => SORE_AREAS[area].toLowerCase()))}`
    : '';
  return `Built for ${eq === 'g' ? 'a ' : ''}${EQUIPMENT_SUMMARY[eq]}${avoided}. Do the workouts in order on any days you like, with a day between hard sessions when you can.`;
}

function setStepper(slot, exercise, profile) {
  const idFor = (name) => `${name}-${slot.key.replace(/\W/g, '-')}`;
  const button = (name, by, sign, isOff) => html`
    <button
      type="button"
      class="stepper__button"
      id="${idFor(name)}"
      data-action="plan:sets"
      data-key="${slot.key}"
      data-value="${by}"
      aria-label="${name === 'more' ? 'Add' : 'Take away'} a set of ${exercise.name}"
      ${isOff ? 'disabled' : ''}
    >
      ${sign}
    </button>
  `;
  return html`
    <div class="stepper">
      ${button('fewer', -1, '−', slot.sets <= 1)}
      <span><b>${slot.sets}</b> × ${formatReps(exercise.reps, exercise.timed)}</span>
      ${button('more', 1, '+', slot.sets >= getMostSets(profile))}
    </div>
  `;
}

function planSlot(slot, profile, slots) {
  const isElsewhere = ({ id }) => slots.some((other) => other !== slot && other.ex === id);
  const exercise = adaptExercise(EXERCISE_BY_ID[slot.ex], profile);
  const options = getSwapOptions(slot.pat, profile).filter((option) => !isElsewhere(option));
  return html`
    <li class="plan-slot">
      ${guideButton(exercise.id)}
      <div>
        <h3>${exercise.name}</h3>
        <p class="small muted">
          ${slot.sets} × ${formatReps(exercise.reps, exercise.timed)}, rest ${slot.rest} s
        </p>
      </div>
      <details
        class="plan-slot__change"
        data-fold="slot-${slot.key}"
        ${isFoldOpen(`slot-${slot.key}`) ? 'open' : ''}
      >
        <summary aria-label="Change ${exercise.name}">Change</summary>
        <div>
          ${setStepper(slot, exercise, profile)}
          <div class="plan-slot__actions">
            ${
              options.length > 1 &&
              html`
                <select
                  id="plan-swap-${slot.key.replace(/\W/g, '-')}"
                  data-change="plan:swap"
                  data-key="${slot.key}"
                  aria-label="Swap ${exercise.name}"
                >
                  ${selectOptions(
                    options.map(({ id, name }) => ({ value: id, label: name })),
                    exercise.id,
                  )}
                </select>
              `
            }
            ${
              slots.length > 1 &&
              html`
                <button
                  type="button"
                  class="button button--link"
                  data-action="plan:remove"
                  data-key="${slot.key}"
                  aria-label="Remove ${exercise.name}"
                >
                  Remove
                </button>
              `
            }
          </div>
        </div>
      </details>
    </li>
  `;
}

function workoutEditor(profile) {
  const week = buildWeek(profile);
  const day = getShownDay();
  const { name, slots } = week[day];
  return html`
    <section class="container section" id="workouts">
      <h2 class="visually-hidden">Your workouts</h2>
      ${segmented({
        id: 'plan-day',
        action: 'plan:day',
        options: week.map((workout, i) => ({ value: i, label: workout.name })),
        selected: day,
        label: 'Workout',
      })}
      <p class="plan-length">
        About ${estimateMinutes(slots)} minutes, ${pluralize(slots.length, 'exercise')}.
      </p>
      <ul class="plan-slots" aria-label="${name}">
        ${slots.map((slot) => planSlot(slot, profile, slots))}
      </ul>
      <div class="cluster">
        <a class="button button--primary" href="#exercises">Add an exercise</a>
        ${hasEdits(profile) && html`<button type="button" class="button" data-action="plan:reset">Undo all my changes</button>`}
      </div>
    </section>
  `;
}

/** A week somebody built: shown as it is, and changed in the builder. */
function ownWorkouts(profile) {
  const week = buildWeek(profile);
  const day = getShownDay();
  const { name, wd, slots } = week[day];
  return html`
    <section class="container section" id="workouts">
      ${segmented({
        id: 'plan-day',
        action: 'plan:day',
        options: week.map((workout, i) => ({ value: i, label: WEEKDAYS[workout.wd].slice(0, 3) })),
        selected: day,
        label: 'Day',
      })}
      <h2 class="own-title">${name}</h2>
      <p class="plan-length">
        About ${estimateMinutes(slots)} minutes, ${pluralize(slots.length, 'exercise')}.
      </p>
      <ul class="plan-slots" aria-label="${name}">
        ${slots.map((slot) => {
          const exercise = adaptExercise(EXERCISE_BY_ID[slot.ex], profile, slot.reps);
          return html`
            <li class="plan-slot plan-slot--own">
              ${guideButton(exercise.id)}
              <div>
                <h3>${exercise.name}</h3>
                <p class="small muted">
                  ${slot.sets} × ${formatReps(exercise.reps, exercise.timed)}, rest ${slot.rest} s
                </p>
              </div>
            </li>
          `;
        })}
      </ul>
      <div class="cluster">
        <button type="button" class="button button--primary" data-action="own:day" data-value="${wd}">
          Change ${WEEKDAYS[wd]}
        </button>
        <button type="button" class="button button--link" data-action="plan:coach">
          Go back to my coach’s plan
        </button>
      </div>
    </section>
  `;
}

const styleOptions = ({ days }) =>
  toDetailedOptions(STYLES).filter(({ value }) => getStyles(days).includes(value));

/** Choices that reshape the whole week. */
function planShape(profile) {
  const isGentle = needsGentlePlan(profile);
  return html`
    <section class="container section">
      <h2 class="visually-hidden">Make it yours</h2>
      <form class="plan-shape" data-change="plan:shape">
        <fieldset>
          <legend>How your week is split</legend>
          ${choices('style', styleOptions(profile), getStyle(profile))}
        </fieldset>
        <fieldset>
          <legend>Time for each workout</legend>
          ${choices('length', toOptions(LENGTHS).reverse(), profile.length ?? 'full')}
        </fieldset>
        ${
          isGentle
            ? html`<p class="muted">
                Your health answers set the weights and reps, so those stay as they are.
              </p>`
            : html`
                <fieldset>
                  <legend>How you like to lift</legend>
                  ${choices('reps', toDetailedOptions(REP_CHOICES), profile.reps ?? 'mix')}
                </fieldset>
                <fieldset>
                  <legend>Muscles to put first</legend>
                  <p class="small muted">Pick up to ${MAX_PRIORITIES}. They get an extra set each time.</p>
                  ${choices(
                    'priority',
                    MUSCLES.map((muscle) => ({ value: muscle, label: muscle })),
                    profile.priority ?? [],
                    { type: 'checkbox' },
                  )}
                </fieldset>
              `
        }
      </form>
      ${ownPlanInvite({ isQuiet: true })}
    </section>
  `;
}

const howItWorks = (profile) =>
  fold({
    id: 'targets',
    title: 'How your targets move',
    note: '3 rules',
    body: html`<div class="columns">
      <div>
        <h3>Add reps, then weight</h3>
        <p>
          You add a rep at the same weight until every set reaches the top of the range. Then the weight goes
          up and the reps start again.
        </p>
      </div>
      <div>
        <h3>Stop just short of failure</h3>
        <p>
          ${
            needsGentlePlan(profile)
              ? 'End every set with four or five good reps left, and breathe out on the hard part.'
              : 'End most sets with one to three good reps left. The last set of small exercises can go closer.'
          }
        </p>
      </div>
      <div>
        <h3>Back off on purpose</h3>
        <p>
          Two sessions below the range drop the weight by 10%.
          ${profile.level !== 'new' && !isOwnPlan(profile) && 'After five steady weeks you get a lighter one.'}
        </p>
      </div>
    </div>`,
  });

const TABS = { workouts: 'Workouts', shape: 'Make it yours', goal: 'Goal' };

/** What each tab shows. */
const PANELS = {
  workouts: (profile) => (isOwnPlan(profile) ? ownWorkouts(profile) : workoutEditor(profile)),
  shape: planShape,
  goal: (profile) => html`
    <section class="container section">
      <h2>Your goal: ${GOALS[profile.focus].name.toLowerCase()}</h2>
      ${goalTargets(profile)}
      <p>${describePlan(profile)}</p>
    </section>
    ${healthChanges(profile)}
    <div class="container folds">${howItWorks(profile)}</div>
  `,
};

export const planView = {
  render() {
    const profile = getProfile();
    const isOwn = isOwnPlan(profile);
    const { shape: _shape, ...ownTabs } = TABS;
    const shown = isOwn && tab === 'shape' ? 'workouts' : tab;
    return html`
      <section class="hero">
        <div class="container plan-header">
          <h1>
            ${doesYoga(profile) && profile.train ? describeWeek(profile) : `${profile.days} days a week`}
          </h1>
          <div class="cluster">
            ${
              isOwn
                ? html`<a class="button button--accent" href="#my-plan">Change my week</a>`
                : html`<a class="button button--ghost" href="#setup">Change setup</a>`
            }
            <a class="button button--ghost" href="#exercises">All exercises</a>
          </div>
        </div>
      </section>
      ${holdNotice(profile)} ${stageNotice()} ${programmePlan() ?? programmeInvite()}
      ${!isOwn && profile.level !== 'new' && html`<div class="container own-invite">${ownPlanInvite()}</div>`}
      <div class="container tabs-row">
        ${segmented({
          id: 'plan-tab',
          action: 'plan:tab',
          options: toOptions(isOwn ? ownTabs : TABS),
          selected: shown,
          label: 'Part of the plan',
          isTabs: true,
        })}
      </div>
      ${PANELS[shown](profile)}
    `;
  },
};

/** Redraws after a change, and offers to take it back. */
function showChange(message, undo, focusId) {
  renderInPlace(focusId);
  showToast(message, () => {
    undo();
    renderInPlace();
  });
}

onChanges({
  'plan:swap'({ id, value, dataset }) {
    showChange('Swapped in your plan.', swapInPlan(dataset.key, value), id);
  },
  'plan:shape'({ id, name, value }) {
    if (name === 'style') {
      shownDay = 0;
      const hadEdits = hasEdits(getProfile());
      const message = hadEdits ? 'Week changed. Your own swaps were cleared.' : 'Week changed.';
      return showChange(message, setStyle(value), id);
    }
    if (name === 'priority') {
      const chosen = $$('[name=priority]:checked').map((input) => input.value);
      if (chosen.length > MAX_PRIORITIES) {
        document.getElementById(id).checked = false;
        return showToast(`Pick up to ${MAX_PRIORITIES}. Take one off first.`);
      }
      return showChange('Priorities saved.', setPlanOption('priority', chosen), id);
    }
    showChange('Plan updated.', setPlanOption(name, value), id);
  },
});

onActions({
  'plan:tab'({ id, dataset }) {
    tab = dataset.value;
    renderInPlace(id);
  },
  'plan:day'({ id, dataset }) {
    shownDay = Number(dataset.value);
    renderInPlace(id);
  },
  'plan:sets'({ id, dataset }) {
    changeSets(dataset.key, Number(dataset.value));
    renderInPlace(id);
  },
  'plan:remove'({ dataset }) {
    showChange(
      'Removed from your plan.',
      removeFromPlan(getShownDay(), dataset.key),
      'plan-day-' + getShownDay(),
    );
  },
  'plan:reset': () => showChange('Back to the plan as it was made.', resetEdits()),
  'plan:coach'() {
    shownDay = null;
    showChange('Back to your coach’s plan. Your own week is kept.', useCoachPlan());
  },
  'go:plan': () => navigate('plan'),
});
