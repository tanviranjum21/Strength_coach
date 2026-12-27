/** "Lose fat, keep strength": who it is for, where somebody is, and strength next to the scales. */
import { formatNumber, formatShortDate, pluralize } from '../../content/format.js';
import { LENGTH_TEXT, OVER_TEXT, PROGRAMMES, getPartText } from '../../content/lean.js';
import { getHabitName } from '../../content/steps.js';
import { addDays } from '../../domain/dates.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { getHoldReason, hasCondition } from '../../domain/health.js';
import {
  LENGTHS,
  PART_HABITS,
  USUAL_LENGTH,
  canStartLean,
  getProgrammeFor,
  getStrengthChanges,
  getWeightTrend,
} from '../../domain/lean.js';
import { convertWeight } from '../../domain/loads.js';
import { MOST_HABITS, getHabitKeys, getWhys, isHabitSafe } from '../../domain/steps.js';
import { doesLift } from '../../domain/training.js';
import { hideCalories } from '../../services/body.js';
import { getMyLeanWeek, setLeanLength, setScales, startLean, stopLean } from '../../services/coach.js';
import { getBodyUnit, getProfile, today } from '../../services/selectors.js';
import { answerStep, getFinishedDays, toggleHabit } from '../../services/steps.js';
import { state } from '../../services/store.js';
import { setTraining } from '../../services/training.js';
import { progressBar, segmented } from '../components/fields.js';
import {
  getSafetyError,
  helpInstead,
  lengthChoices,
  partList,
  readSafety,
  safetyQuestions,
} from '../components/programme.js';
import { holdNotice } from '../components/health.js';
import { firstWorkout, startButton, thisWeek, todaysHabits } from '../components/this-week.js';
import { onActions, onChanges, onForms, onInputs } from '../events.js';
import { $, html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const SHOWN_LIFTS = 3;
/** Set by an answer that means this is not the right programme. It is never saved. */
let isNotForThem = false;
/** Kept only while the page is open, because of the safety answers. */
let draft = { weeks: USUAL_LENGTH };

const hero = (title, lead, action = null) => html`
  <section class="hero">
    <div class="container container--narrow section">
      <h1>${title}</h1>
      <p class="lead">${lead}</p>
      ${action && html`<div class="cluster">${action}</div>`}
    </div>
  </section>
`;

const notForNow = () => html`
  ${hero('This one is not for you right now', 'That is about the programme, not about you. Your training and habits stay exactly as they are.')}
  <div class="container--narrow today__rest">
    <section class="container section">
      ${helpInstead()}
      <p class="cluster">
        <a class="button" href="#today">Back to Today</a> <a href="#support">Talk to somebody</a>
      </p>
    </section>
  </div>
`;

/** Losing weight unless they came for a healthier life. */
const getOffered = () => getProgrammeFor(getWhys(getProfile())) ?? 'lean';

function joinForm() {
  const id = getOffered();
  const { weeks, ...safety } = draft;
  return html`
    ${hero(PROGRAMMES[id].name, PROGRAMMES[id].lead)}
    <div class="container--narrow today__rest">
      <section class="container section">
        <form class="stack" data-form="lean-join" data-input="lean:answer" novalidate>
          <h2>How long?</h2>
          <p>
            12 weeks is long enough to see progress, and it is what the NHS plan uses.
            <a href="#why">Why this works</a>
          </p>
          ${lengthChoices(weeks)}
          ${
            id === 'lean' &&
            html`<h2>Is it right for you?</h2>
              ${safetyQuestions(safety)}`
          }
          <p class="form-error" id="error-lean" role="alert"></p>
          <button class="button button--primary button--large">Join and start week 1</button>
        </form>
      </section>
      ${firstWorkout()}
      <section class="container section">
        <h2>What the ${weeks} weeks look like</h2>
        ${partList({ id, weeks })}
        ${
          id === 'lean' &&
          html`<p>
            You do not have to count what you eat. It looks at your strength as much as your weight, and you
            can hide the scales altogether. A steady loss is 0.5 to 1 kg a week.
          </p>`
        }
      </section>
    </div>
  `;
}

function scalesText(trend) {
  if (!trend) return 'Log your weight now and then. After a week or so, the weekly average shows here.';
  const unit = getBodyUnit() === 'kg' ? 'kg' : 'lb';
  const change = convertWeight(trend.change, 'kg', unit);
  if (Math.abs(change) < 0.2) return 'Your weekly average is steady.';
  return `Your weekly average is ${change < 0 ? 'down' : 'up'} ${formatNumber(Math.abs(change))} ${unit} since you started.`;
}

const strengthItem = ({ id, share }) => {
  const percent = Math.round(share * 100);
  return html`<li>
    <b>${EXERCISE_BY_ID[id].name}</b>
    ${percent === 0 ? 'the same' : `${percent > 0 ? 'up' : 'down'} ${Math.abs(percent)}%`}
  </li>`;
};

function progress({ prog, unit, hideScales }) {
  const lifts = getStrengthChanges(state.sessions, unit, prog.since);
  const isLean = prog.id === 'lean';
  const trend = isLean && getWeightTrend(state.weights, prog.since, today());
  const days = [...getFinishedDays()].filter((date) => date >= prog.since).length;
  return html`
    <section class="container section">
      <h2>Your progress</h2>
      <p class="lead">
        ${days ? `You showed up on ${pluralize(days, 'day')} since you started.` : 'Your first workout or habit starts the count.'}
      </p>
      <h3>Strength</h3>
      ${
        lifts.length
          ? html`<ul class="list" id="lean-strength">
                ${lifts.slice(0, SHOWN_LIFTS).map(strengthItem)}
              </ul>
              <p class="small muted">
                From an estimate of the most you could lift once. Easy days are left out.
              </p>`
          : html`<p>Do the same lift twice and it shows here.</p>`
      }
      ${
        isLean &&
        !hideScales &&
        html`<h3>Scales</h3>
          <p id="lean-scales">${scalesText(trend)}</p>`
      }
      ${
        trend?.isTooFast &&
        html`<div class="panel" id="lean-too-fast">
          <h3>That is quicker than it needs to be</h3>
          <p>
            More than 1 kg a week can cost you muscle. Eat a little more, with protein, and ease off. If you
            are not trying to lose this much, or you feel unwell, see your GP.
          </p>
        </div>`
      }
      ${
        isLean &&
        html`<label class="check-line">
          <input type="checkbox" id="show-scales" data-change="lean:scales" ${hideScales ? '' : 'checked'} />
          <span>Show my weight in the app</span>
        </label>`
      }
    </section>
  `;
}

function habits({ id, part }) {
  const profile = getProfile();
  const chosen = getHabitKeys(profile);
  return html`
    <section class="container section">
      <h2>Choose your habits for these weeks</h2>
      <p>One is enough. None is fine too.</p>
      ${PART_HABITS[id][part.key]
        .filter((key) => isHabitSafe(key, profile))
        .map(
          (key) => html`
            <label class="check-line">
              <input
                type="checkbox"
                id="lean-habit-${key}"
                value="${key}"
                data-change="lean:habit"
                ${chosen.includes(key) ? 'checked' : ''}
              />
              <span>${getHabitName(key, profile)}</span>
            </label>
          `,
        )}
      <p><a href="#habits">All my habits</a></p>
    </section>
  `;
}

function programme() {
  const profile = getProfile();
  const lean = getMyLeanWeek();
  const { id, weeks, week, part, isOver } = lean;
  const text = isOver ? OVER_TEXT : getPartText(id, part.key);
  return html`
    ${hero(isOver ? text.name : `Week ${week} of ${weeks}: ${text.name.toLowerCase()}`, text.words, !isOver && startButton())}
    <div class="container--narrow today__rest">
      <section class="container section">
        ${progressBar(isOver ? 1 : week / weeks)}
        ${
          !isOver &&
          html`<p id="lean-joined">
            <b>You are in.</b> ${PROGRAMMES[id].name}, from ${formatShortDate(profile.prog.since)} to
            ${formatShortDate(addDays(profile.prog.since, weeks * 7 - 1))}.
          </p>`
        }
        ${
          isOver &&
          html`<div class="cluster" id="lean-again">
            ${LENGTHS.map(
              (length) =>
                html`<button
                  type="button"
                  class="button ${length === USUAL_LENGTH ? 'button--primary' : ''}"
                  data-action="lean:again"
                  data-value="${length}"
                >
                  ${length} more weeks
                </button>`,
            )}
          </div>`
        }
        ${
          id === 'lean' &&
          hasCondition(profile, 't2', 'bp', 'heart') &&
          html`<p>
            As you lose weight, your medicine may need to change. Keep your check-ups, and never change a dose
            yourself.
          </p>`
        }
        ${
          part.key === 'dip' &&
          !isOver &&
          html`<p class="cluster">
            ${doesLift(profile) && html`<a class="button" href="#plan">Swap an exercise</a>`}
            <a class="button" href="#week">Plan the weekend</a>
          </p>`
        }
      </section>
      ${holdNotice(profile)} ${!isOver && [thisWeek(), todaysHabits()]} ${progress(profile)} ${habits(lean)}
      <section class="container section">
        <h2>The whole ${weeks} weeks</h2>
        ${partList({ id, weeks, since: profile.prog.since, current: isOver ? null : part.key })}
        <h3>Shorter or longer?</h3>
        <p>Change it whenever you like. The weeks you did still count.</p>
        ${segmented({
          id: 'length',
          action: 'lean:length',
          options: LENGTHS.map((value) => ({ value, label: LENGTH_TEXT[value].name.split(',')[0] })),
          selected: weeks,
          label: 'How long the programme is',
        })}
        <p class="cluster">
          <a href="#why">Why this works</a>
          <button type="button" class="button button--link" data-action="lean:stop">
            ${isOver ? 'Finish the programme' : 'Stop the programme'}
          </button>
        </p>
      </section>
    </div>
  `;
}

export const leanView = {
  tab: 'today',
  render() {
    const profile = getProfile();
    const isLean = (profile.prog?.id ?? getOffered()) === 'lean';
    if (isNotForThem || (isLean && !canStartLean(profile))) return notForNow();
    return profile.prog ? programme() : joinForm();
  },
};

/** The next visit asks again, so a slip of the thumb is not for good. */
addEventListener('hashchange', () => {
  isNotForThem = false;
  draft = { weeks: draft.weeks };
});

/** Setup never asked people without training about equipment or experience. */
function addLifting(message) {
  setTraining(getProfile().train === 'yoga' ? 'mix' : 'lift');
  navigate('setup');
  showToast(message);
}

onForms({
  'lean-join'() {
    const id = getOffered();
    if (id === 'lean') {
      if (draft.not === 'yes') {
        isNotForThem = true;
        hideCalories();
        renderInPlace(null);
        return window.scrollTo(0, 0);
      }
      const error = getSafetyError(draft);
      if (error) {
        $('#error-lean').textContent = error;
        return $('#error-lean').scrollIntoView({ block: 'center' });
      }
    }
    const before = getProfile();
    startLean(id, draft.weeks);
    window.scrollTo(0, 0);
    if (id === 'life' || doesLift(before) || getHoldReason(before)) return renderInPlace(null);
    addLifting('You are in. Now check your days and equipment for lifting.');
  },
});

onInputs({
  'lean:answer'({ id }) {
    const form = new FormData($('[data-form="lean-join"]'));
    draft = { weeks: Number(form.get('progWeeks')), ...readSafety(form) };
    renderInPlace(id);
  },
});

onChanges({
  'lean:scales'({ checked, id }) {
    setScales(checked);
    renderInPlace(id);
  },
  'lean:habit'({ value, checked, id }) {
    const problem = toggleHabit(value, checked);
    renderInPlace(id);
    if (problem === 'many') showToast(`${MOST_HABITS} is the most. Take one off under My habits first.`);
    if (problem === 'last') showToast('Keep at least one.');
  },
});

onActions({
  'lean:lift': () => addLifting('Added. Now check your days and equipment for lifting.'),
  'lean:keep'({ dataset: { value } }) {
    const undo = answerStep(value, true);
    renderInPlace(null);
    showToast('Kept.', () => {
      undo();
      renderInPlace();
    });
  },
  'lean:length'({ dataset }) {
    setLeanLength(Number(dataset.value));
    renderInPlace();
  },
  'lean:again'({ dataset }) {
    startLean(getProfile().prog.id, Number(dataset.value));
    renderInPlace(null);
    window.scrollTo(0, 0);
    showToast('Week one again, from where you are now.');
  },
  'lean:stop'() {
    const undo = stopLean();
    renderInPlace(null);
    window.scrollTo(0, 0);
    showToast('Stopped. Your log, habits and plan stay.', () => {
      undo();
      renderInPlace();
    });
  },
});
