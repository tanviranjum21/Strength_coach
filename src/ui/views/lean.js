/** "Lose fat, keep strength": who it is for, where somebody is, and strength next to the scales. */
import { formatNumber, pluralize } from '../../content/format.js';
import { LEAN_NAME, LEAN_OVER, LEAN_TEXT } from '../../content/lean.js';
import { getHabitName } from '../../content/steps.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { getHoldReason, hasCondition } from '../../domain/health.js';
import {
  LEAN_PARTS,
  LEAN_WEEKS,
  canStartLean,
  getStrengthChanges,
  getWeightTrend,
} from '../../domain/lean.js';
import { convertWeight } from '../../domain/loads.js';
import { MOST_HABITS, getHabitKeys, isHabitSafe } from '../../domain/steps.js';
import { doesLift } from '../../domain/training.js';
import { getMyLeanWeek, setScales, startLean, stopLean } from '../../services/coach.js';
import { getBodyUnit, getProfile, today } from '../../services/selectors.js';
import { getDaysShownUp, toggleHabit } from '../../services/steps.js';
import { state } from '../../services/store.js';
import { setTraining } from '../../services/training.js';
import { progressBar } from '../components/fields.js';
import { onActions, onChanges, onForms } from '../events.js';
import { $, html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const SHOWN_LIFTS = 3;
/** Set by an answer that means this is not the right programme. It is never saved. */
let isNotForThem = false;

const hero = (title, lead) => html`
  <section class="hero">
    <div class="container container--narrow section">
      <h1>${title}</h1>
      <p class="lead">${lead}</p>
    </div>
  </section>
`;

const notForNow = () => html`
  ${hero('This one is not for you right now', 'That is about the programme, not about you. Your training and habits stay exactly as they are.')}
  <div class="container--narrow today__rest">
    <section class="container section">
      <p>Your GP, midwife or health visitor can help with food and weight in a way that is safe for you.</p>
      <p>
        If food or your weight is on your mind a lot, you do not have to sort it out alone.
        <a href="https://www.beateatingdisorders.org.uk/" rel="noreferrer">Beat</a> supports anybody in the UK
        affected by an eating disorder, and your GP can help too.
      </p>
      <p class="cluster">
        <a class="button" href="#today">Back to Today</a> <a href="#support">Talk to somebody</a>
      </p>
    </section>
  </div>
`;

const parts = (current) => html`
  <ol class="lean-parts">
    ${LEAN_PARTS.map(({ key }) => {
      const { name, weeks, words } = LEAN_TEXT[key];
      return html`
        <li aria-current="${key === current ? 'step' : 'false'}">
          <p class="small muted">${weeks}</p>
          <h3>${name}</h3>
          <p>${words}</p>
        </li>
      `;
    })}
  </ol>
`;

const question = (name, title, no, yes) => html`
  <fieldset>
    <legend>${title}</legend>
    <div class="choices choices--large">
      ${[
        ['no', no],
        ['yes', yes],
      ].map(
        ([value, label]) => html`
          <label class="choice">
            <input type="radio" name="${name}" id="${name}-${value}" value="${value}" required />
            <span class="choice__label">${label}</span>
          </label>
        `,
      )}
    </div>
  </fieldset>
`;

const joinForm = () => html`
  ${hero(LEAN_NAME, 'Twelve weeks to lose fat slowly, keep your strength, and find your way back after a bad week.')}
  <div class="container--narrow today__rest">
    <section class="container section">
      ${parts(null)}
      <p>
        It counts no calories. It looks at your strength as much as your weight, and you can hide the scales
        altogether. A steady loss is 0.5 to 1 kg a week.
      </p>
    </section>
    <section class="container section">
      <h2>First, is it right for you?</h2>
      <form class="stack" data-form="lean-join">
        ${question(
          'lean-not',
          html`Is any of these true for you? You are pregnant or gave birth in the last six months. You are
          under 18. You are underweight. You have or had an eating disorder, or food and weight are on your
          mind a lot.`,
          'No, none of these',
          'Yes, at least one',
        )}
        ${question(
          'lean-meds',
          'Do you take insulin, other diabetes tablets that can cause low blood sugar, or weight-loss injections?',
          'No',
          'Yes',
        )}
        <p class="small muted">Your answers are used now and not saved.</p>
        <p class="form-error" id="error-lean" role="alert"></p>
        <button class="button button--primary button--large">Start week one</button>
      </form>
    </section>
  </div>
`;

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
  const trend = getWeightTrend(state.weights, prog.since, today());
  const days = [...getDaysShownUp()].filter((date) => date >= prog.since).length;
  return html`
    <section class="container section">
      <h2>What counts</h2>
      <p class="lead">You showed up on ${pluralize(days, 'day')} since you started.</p>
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
      <label class="check-line">
        <input type="checkbox" id="show-scales" data-change="lean:scales" ${hideScales ? '' : 'checked'} />
        <span>Show my weight in the app</span>
      </label>
    </section>
  `;
}

function habits(part) {
  const profile = getProfile();
  const chosen = getHabitKeys(profile);
  return html`
    <section class="container section">
      <h2>Pick a habit for these weeks</h2>
      <p>One is enough. None is fine too.</p>
      ${part.habits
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
  const { week, part, isOver } = getMyLeanWeek();
  const text = isOver ? LEAN_OVER : LEAN_TEXT[part.key];
  return html`
    ${hero(isOver ? text.name : `Week ${week} of ${LEAN_WEEKS}: ${text.name.toLowerCase()}`, text.words)}
    <div class="container--narrow today__rest">
      <section class="container section">
        ${progressBar(isOver ? 1 : week / LEAN_WEEKS)}
        ${
          hasCondition(profile, 't2', 'bp', 'heart') &&
          html`<p>
            As you lose weight, your medicine may need to change. Keep your check-ups, and never change a dose
            yourself.
          </p>`
        }
        ${part.key === 'dip' && !isOver && html`<p class="cluster"><a class="button" href="#plan">Swap an exercise</a> <a class="button" href="#week">Plan the weekend</a></p>`}
      </section>
      ${progress(profile)} ${habits(part)}
      <section class="container section">
        <details>
          <summary>The whole twelve weeks</summary>
          ${parts(isOver ? null : part.key)}
        </details>
        <p>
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
    if (isNotForThem || !canStartLean(profile)) return notForNow();
    return profile.prog ? programme() : joinForm();
  },
};

/** The next visit asks again, so a slip of the thumb is not for good. */
addEventListener('hashchange', () => (isNotForThem = false));

onForms({
  'lean-join'(form) {
    const answers = new FormData(form);
    if (answers.get('lean-not') === 'yes') {
      isNotForThem = true;
      renderInPlace(null);
      return window.scrollTo(0, 0);
    }
    if (answers.get('lean-meds') === 'yes' && !form.elements['lean-checked']?.checked) {
      if (!form.elements['lean-checked']) {
        $('#error-lean').insertAdjacentHTML(
          'beforebegin',
          html`<label class="check-line">
            <input type="checkbox" name="lean-checked" id="lean-checked" />
            <span>My GP, pharmacist or care team knows I am losing weight, and agrees</span>
          </label>`.toString(),
        );
      }
      $('#error-lean').textContent =
        'Check with your GP, pharmacist or care team first, as your dose may need to change. Tick the box once you have.';
      return $('#lean-checked').focus();
    }
    const before = getProfile();
    startLean();
    window.scrollTo(0, 0);
    if (doesLift(before) || getHoldReason(before)) return renderInPlace(null);
    // Strength is half of it, and setup never asked them about equipment or experience.
    setTraining(before.train === 'yoga' ? 'mix' : 'lift');
    navigate('setup');
    showToast('Started. Now check your days and equipment for lifting.');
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
