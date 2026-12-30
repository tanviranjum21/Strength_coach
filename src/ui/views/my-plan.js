/** Building a week by hand, for people who know what they want to train: the week, and one day of it. */
import { formatNumber, formatReps, parseNumber, pluralize } from '../../content/format.js';
import { WEEKDAYS, WEEKDAYS_FROM_MONDAY } from '../../content/options.js';
import { STARTERS } from '../../content/own-plan.js';
import { estimateMinutes } from '../../domain/check-in.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { getHoldReason } from '../../domain/health.js';
import { LIMITS, MOST_EXERCISES, clamp, moveReps, suggestName } from '../../domain/own-plan.js';
import { getMostOwnSets } from '../../domain/schedule.js';
import { getStyle } from '../../domain/splits.js';
import { doesLift } from '../../domain/training.js';
import { getDraft, setDraft } from '../../services/drafts.js';
import {
  changeSlot,
  clearDay,
  copyDay,
  dropChanges,
  getDay,
  getDays,
  isChanged,
  isInUse,
  moveSlot,
  nameDay,
  removeSlot,
  saveWeek,
  setDay,
  startFrom,
} from '../../services/own-plan.js';
import { getProfile } from '../../services/selectors.js';
import { selectOptions } from '../components/fields.js';
import { isFoldOpen } from '../components/fold.js';
import { guideButton } from '../components/guide.js';
import { icon } from '../components/icons.js';
import { stepper } from '../components/stepper.js';
import { onActions, onChanges, onInputs } from '../events.js';
import { html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const DAY = 'my-day';
/** The weekday being filled. */
export const getOpenDay = () => getDraft(DAY) ?? 1;
export function openDay(wd) {
  setDraft(DAY, Number(wd));
  navigate('my-plan-day');
}

const showUndo = (message, undo) =>
  showToast(message, () => {
    undo();
    renderInPlace();
  });

const hasExercises = ({ slots }) => slots.length > 0;

function dayRow(wd) {
  const day = getDay(wd);
  const isRest = !hasExercises(day);
  return html`
    <li>
      <button
        type="button"
        class="own-day ${isRest ? 'own-day--rest' : ''}"
        id="own-day-${wd}"
        data-action="own:day"
        data-value="${wd}"
      >
        <span class="own-day__name">${WEEKDAYS[wd].slice(0, 3)}</span>
        <span>
          <b>${isRest ? 'Rest' : nameDay(day)}</b>
          <small>
            ${
              isRest
                ? 'Tap to add a workout'
                : `${pluralize(day.slots.length, 'exercise')}, about ${estimateMinutes(day.slots)} min`
            }
          </small>
        </span>
        ${icon(isRest ? 'plus' : 'next')}
      </button>
    </li>
  `;
}

const starter = (value, name, detail) => html`
  <button type="button" class="tap-list__item" data-action="own:start-from" data-value="${value}">
    <b>${name}</b><span>${detail}</span>
  </button>
`;

/** The coach's plan of this moment, or the one from before when a week built by hand is in use. */
function getCoachSplit() {
  const profile = getProfile();
  const { days, style } = isInUse() ? profile.myWeek.before : profile;
  return { days, style: getStyle({ days, style }) };
}

const starters = () => html`
  <details class="own-start">
    <summary>Start from a ready-made week</summary>
    <div class="tap-list">
      ${doesLift(getProfile()) && starter('coach', 'My coach’s plan', `${getCoachSplit().days} days`)}
      ${STARTERS.map(({ id, name, detail }) => starter(id, name, detail))}
    </div>
  </details>
`;

function saveBar() {
  const count = getDays().filter(hasExercises).length;
  if (!count) return null;
  const isSaved = isInUse() && !isChanged();
  return html`
    <div class="own-bar">
      <b>${pluralize(count, 'workout')} a week</b>
      ${
        isSaved
          ? html`<a class="button" href="#plan">See my plan</a>`
          : html`<button
              type="button"
              class="button button--primary button--large"
              id="own-save"
              data-action="own:save"
            >
              ${isInUse() ? 'Save changes' : 'Use this plan'}
            </button>`
      }
    </div>
  `;
}

export const myPlanView = {
  tab: 'plan',
  render: () => html`
    <section class="container container--narrow section own">
      <a href="#${doesLift(getProfile()) ? 'plan' : 'today'}">Back</a>
      <h1>Build my own plan</h1>
      <p class="lead">Tap a day and pick your exercises. Leave a day empty to rest.</p>
      ${starters()}
      <ul class="own-week">
        ${WEEKDAYS_FROM_MONDAY.map(dayRow)}
      </ul>
      ${
        isChanged() &&
        html`<button type="button" class="button button--link" data-action="own:drop">
          Undo everything I have not saved
        </button>`
      }
    </section>
    ${saveBar()}
  `,
};

function startWeight(slot, index, exercise) {
  if (!exercise.load) return null;
  return html`
    <label class="own-weight">
      <span>Start with, if you like</span>
      <span class="unit-field">
        <input
          id="own-weight-${index}"
          data-change="own:weight"
          data-index="${index}"
          inputmode="decimal"
          autocomplete="off"
          value="${slot.w ? formatNumber(slot.w.w) : ''}"
        />
        ${slot.w?.unit ?? getProfile().unit}
      </span>
    </label>
  `;
}

function slotRow(slot, index, slots) {
  const exercise = EXERCISE_BY_ID[slot.ex];
  if (!exercise) return null;
  const { timed, name } = exercise;
  const [low, high] = slot.reps;
  const suffix = timed ? ' s' : '';
  const dial = (field, label, text) =>
    stepper({ id: `own-${field}-${index}`, label, text, action: 'own:step', data: { field, index } });
  const isOpen = isFoldOpen(`own-${slot.ex}`);
  const move = (by, label, isOff) => html`
    <button
      type="button"
      class="button"
      id="own-${by < 0 ? 'up' : 'down'}-${index}"
      data-action="own:move"
      data-index="${index}"
      data-value="${by}"
      aria-label="Move ${name} ${label.toLowerCase()}"
      ${isOff ? 'disabled' : ''}
    >
      ${label}
    </button>
  `;
  return html`
    <li class="own-slot">
      ${guideButton(slot.ex)}
      <details data-fold="own-${slot.ex}" ${isOpen ? 'open' : ''}>
        <summary>
          <b>${name}</b>
          <span>${slot.sets} × ${formatReps(slot.reps, timed)}, rest ${slot.rest} s</span>
          <u>Change</u>
        </summary>
        <div class="own-slot__dials">
          ${dial('sets', 'Sets', slot.sets)}
          ${dial('low', timed ? 'Shortest' : 'Fewest reps', `${low}${suffix}`)}
          ${dial('high', timed ? 'Longest' : 'Most reps', `${high}${suffix}`)}
          ${dial('rest', 'Rest', `${slot.rest} s`)} ${startWeight(slot, index, exercise)}
          <div class="cluster">
            ${move(-1, 'Up', index === 0)} ${move(1, 'Down', index === slots.length - 1)}
            <button
              type="button"
              class="button button--link"
              data-action="own:remove"
              data-index="${index}"
              aria-label="Remove ${name}"
            >
              Remove
            </button>
          </div>
        </div>
      </details>
    </li>
  `;
}

const copyField = (wd) => html`
  <label class="field">
    Do this workout on another day too
    <select id="own-copy" data-change="own:copy">
      ${selectOptions(
        [
          { value: '', label: 'Pick a day' },
          ...WEEKDAYS_FROM_MONDAY.filter((other) => other !== wd).map((other) => ({
            value: other,
            label: `${WEEKDAYS[other]}${hasExercises(getDay(other)) ? `, in place of ${nameDay(getDay(other))}` : ''}`,
          })),
        ],
        '',
      )}
    </select>
  </label>
`;

export const myPlanDayView = {
  tab: 'plan',
  render() {
    const wd = getOpenDay();
    const { name, slots } = getDay(wd);
    return html`
      <section class="container container--narrow section own">
        <a href="#my-plan">My week</a>
        <h1>${WEEKDAYS[wd]}</h1>
        ${
          slots.length
            ? html`
                <label class="field">
                  Name
                  <input
                    id="own-name"
                    data-input="own:name"
                    maxlength="30"
                    autocomplete="off"
                    value="${name}"
                    placeholder="${suggestName(slots)}"
                  />
                </label>
                <p class="plan-length">
                  About ${estimateMinutes(slots)} minutes, ${pluralize(slots.length, 'exercise')}.
                </p>
                <ul class="own-slots">
                  ${slots.map(slotRow)}
                </ul>
              `
            : html`<p class="lead">
                Nothing here yet, so this is a rest day. Pick your exercises and I fill in sets, reps and rest
                for you to change.
              </p>`
        }
        ${
          slots.length < MOST_EXERCISES &&
          html`<a
            class="button button--large button--wide ${slots.length ? '' : 'button--primary'}"
            id="own-add"
            href="#my-plan-add"
          >
            ${icon('plus')} Add exercises
          </a>`
        }
        ${
          slots.length > 0 &&
          html`<div class="own-more">
            ${copyField(wd)}
            <button type="button" class="button button--link" data-action="own:clear">
              Make ${WEEKDAYS[wd]} a rest day
            </button>
          </div>`
        }
      </section>
      ${
        slots.length > 0 &&
        html`<div class="own-bar">
          <a class="button button--primary button--large button--wide" id="own-done" href="#my-plan">
            Done with ${WEEKDAYS[wd]}
          </a>
        </div>`
      }
    `;
  },
};

onActions({
  'own:day': ({ dataset }) => openDay(dataset.value),
  'own:start-from'({ dataset: { value } }) {
    const split = value === 'coach' ? getCoachSplit() : STARTERS.find(({ id }) => id === value);
    const undo =
      value === 'coach' && !isInUse() ? startFrom() : startFrom({ days: split.days, style: split.style });
    renderInPlace();
    window.scrollTo(0, 0);
    showUndo('Your week is filled in. Tap a day to change it.', undo);
  },
  'own:save'() {
    const wasInUse = isInUse();
    const undo = saveWeek();
    if (!undo) return showToast('Add an exercise to a day first.');
    navigate('plan');
    const isOnHold = getHoldReason(getProfile());
    showUndo(
      wasInUse
        ? 'Changes saved.'
        : `Your own plan is on.${isOnHold ? ' It starts once your doctor agrees.' : ''}`,
      undo,
    );
  },
  'own:drop'() {
    dropChanges();
    renderInPlace();
  },
  'own:step'({ id, dataset }) {
    const wd = getOpenDay();
    const index = Number(dataset.index);
    const by = Number(dataset.value);
    const slot = getDay(wd).slots[index];
    const { timed } = EXERCISE_BY_ID[slot.ex];
    const { field } = dataset;
    if (field === 'sets') {
      // Health answers can ask for fewer sets than somebody could otherwise choose.
      changeSlot(wd, index, {
        sets: clamp(slot.sets + by, { least: 1, most: getMostOwnSets(getProfile()) }),
      });
    } else if (field === 'rest') {
      changeSlot(wd, index, { rest: clamp(slot.rest + by * LIMITS.rest.step, LIMITS.rest) });
    } else changeSlot(wd, index, { reps: moveReps(slot.reps, field, by, timed) });
    renderInPlace(id);
  },
  'own:move'({ dataset }) {
    const index = Number(dataset.index);
    const by = Number(dataset.value);
    moveSlot(getOpenDay(), index, by);
    renderInPlace(`own-${by < 0 ? 'up' : 'down'}-${index + by}`);
  },
  'own:remove'({ dataset }) {
    const undo = removeSlot(getOpenDay(), Number(dataset.index));
    renderInPlace('own-add');
    showUndo('Removed.', undo);
  },
  'own:clear'() {
    const wd = getOpenDay();
    const undo = clearDay(wd);
    navigate('my-plan');
    showUndo(`${WEEKDAYS[wd]} is a rest day.`, undo);
  },
});

onInputs({ 'own:name': ({ value }) => setDay(getOpenDay(), { name: value }) });

onChanges({
  'own:copy'({ value }) {
    if (value === '') return;
    const undo = copyDay(getOpenDay(), Number(value));
    renderInPlace('own-copy');
    showUndo(`Copied to ${WEEKDAYS[value]}.`, undo);
  },
  'own:weight'({ value, dataset }) {
    const w = parseNumber(value);
    const isFine = w && w >= LIMITS.weight.least && w <= LIMITS.weight.most;
    if (value.trim() && !isFine) showToast(`Use a weight up to ${LIMITS.weight.most}.`);
    changeSlot(getOpenDay(), Number(dataset.index), {
      w: isFine ? { w, unit: getProfile().unit } : undefined,
    });
  },
});
