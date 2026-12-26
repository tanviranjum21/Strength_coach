/** Today: one small step at a time, and nothing else to decide. Everything else is in log.js. */
import { formatClockTime, pluralize } from '../../content/format.js';
import { PROGRAMME_TEXT } from '../../content/practice.js';
import { QUOTES } from '../../content/quotes.js';
import {
  GENTLE,
  HABIT_TEXT,
  JOURNEY_TEXT,
  KEPT_REPLIES,
  MOODS,
  MOOD_REPLIES,
  SHORT_NAMES,
  SKIPPED_REPLIES,
  SKIPPED_REPLY,
  getStepText,
} from '../../content/steps.js';
import { estimateMinutes, getPace } from '../../domain/check-in.js';
import { DAY_MS, parseDateKey } from '../../domain/dates.js';
import { getHoldReason } from '../../domain/health.js';
import { getFlowSeconds } from '../../domain/practice.js';
import { buildWeek, getNextWorkoutIndex, isLighterWeek } from '../../domain/schedule.js';
import { getHabitKeys, getWhys } from '../../domain/steps.js';
import { doesLift, doesYoga } from '../../domain/training.js';
import { setDraft } from '../../services/drafts.js';
import { getSuggestion } from '../../services/practice.js';
import { getActiveSession, getName, getProfile, today } from '../../services/selectors.js';
import {
  addHabit,
  answerStep,
  getCurrentStreak,
  getDaysAway,
  getDaysShownUp,
  getHabitOffer,
  getMood,
  getProgress,
  getSteps,
  getTimes,
  needsATalk,
  postponeHabit,
  setMood,
} from '../../services/steps.js';
import { state } from '../../services/store.js';
import { getTodays } from '../../services/training.js';
import { barbell } from '../components/barbell.js';
import { stageNotice } from '../components/care.js';
import { progressBar } from '../components/fields.js';
import { holdNotice } from '../components/health.js';
import { icon } from '../components/icons.js';
import { installCard } from '../components/install-card.js';
import { nameForm } from '../components/name-form.js';
import { pushCard } from '../components/push-card.js';
import { flame } from '../components/streak.js';
import { trainingOffer } from '../components/training-choice.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';
import { chooseLightYoga, getChosenFlow } from './yoga.js';

/** The step tapped in the list, in place of the next one. */
let selected = null;
/** Shows the gentle choices in place of the workout. */
let wantsLighter = false;
let isFreshPlate = false;

const button = (action, label, { value = '', kind = 'accent', id = '' } = {}) => html`
  <button
    type="button"
    class="button button--${kind} ${kind === 'link' ? '' : 'button--large'}"
    data-action="${action}"
    data-value="${value}"
    id="${id || `${action.replace(':', '-')}${value && `-${value}`}`}"
  >
    ${label}
  </button>
`;

const card = (title, detail, buttons) => html`
  <div class="next-step" id="next-step">
    <h2 tabindex="-1">${title}</h2>
    ${detail && html`<p>${detail}</p>`} ${buttons}
  </div>
`;

const optionList = (action, options) => html`
  <div class="tap-list">
    ${options.map(
      ([value, name, detail]) => html`
        <button
          type="button"
          class="tap-list__item"
          id="${action.replace(':', '-')}-${value}"
          data-action="${action}"
          data-value="${value}"
        >
          <b>${name}</b>${detail && html`<span>${detail}</span>`}
        </button>
      `,
    )}
  </div>
`;

/* What the coach says first */

function getGreeting() {
  const away = getDaysAway();
  const streak = getCurrentStreak();
  if (away === null) return 'This is day one. We keep it small.';
  if (away >= 3) return 'It is good to see you. Nothing to catch up on. We start with today.';
  if (away === 2 && streak)
    return `Yesterday got away, and that is fine. Today keeps your ${pluralize(streak, 'day')}.`;
  return streak ? `${pluralize(streak, 'day')} so far. Here is today.` : 'A new start, one small step.';
}

function getCoachLine(steps, mood) {
  const done = steps.filter(({ status }) => status === 'done').length;
  if (!steps.some(({ status }) => status === 'open')) return null;
  if (!mood) return getGreeting();
  return done ? KEPT_REPLIES[(done - 1) % KEPT_REPLIES.length] : MOOD_REPLIES[mood];
}

/* The card for each kind of step */

function liftCard(profile, isMix) {
  const week = buildWeek(profile);
  const workout = week[getNextWorkoutIndex(profile, state.sessions) % profile.days];
  const minutes = estimateMinutes(workout.slots, { pace: getPace(state.sessions) });
  const isLighter = isLighterWeek(profile, state.sessions);
  const detail =
    getMood() === 'tired'
      ? 'We make it lighter and shorter. Turning up is the part that counts.'
      : `${workout.slots.length} exercises, about ${minutes} minutes.${isLighter ? ' It is a lighter week.' : ''}`;
  return card(
    `Today is ${workout.name}`,
    detail,
    html`
      <div class="cluster">${button('workout:start', 'Start workout', { kind: 'primary' })}</div>
      ${otherWays(isMix && ['Yoga instead', 'go:yoga'])}
    `,
  );
}

function yogaCard(profile, isMix) {
  const other = otherWays(isMix && ['Lift instead', 'workout:start']);
  if (!profile.care) {
    return card(
      'Today is yoga',
      'Three short questions fit it to you.',
      html`<div class="cluster">
          <a class="button button--primary button--large" href="#yoga">Set up my yoga</a>
        </div>
        ${other}`,
    );
  }
  const { id, flow } = getChosenFlow();
  return card(
    `Today is yoga: ${PROGRAMME_TEXT[id].name.toLowerCase()}`,
    `About ${Math.round(getFlowSeconds(flow) / 60)} minutes.${isMix ? ' Your muscles get a rest from lifting.' : ''}`,
    html`<div class="cluster">${button('practice:yoga', 'Start yoga', { kind: 'primary' })}</div>
      ${other}`,
  );
}

/** There is always an easier way to keep the day. */
const otherWays = (instead) => html`
  <div class="cluster">
    ${instead && button(instead[1], instead[0], { kind: 'link', id: 'instead' })}
    ${button('step:lighter', 'Something lighter', { kind: 'link' })}
    ${button('step:skip', 'Not today', { kind: 'link', value: 'train' })}
  </div>
`;

function trainCard(profile) {
  const { kind } = getTodays();
  const isMix = doesLift(profile) && doesYoga(profile);
  return kind === 'yoga' ? yogaCard(profile, isMix) : liftCard(profile, isMix);
}

/** A hard day never decides for somebody: training stays on offer, next to the gentle things. */
function trainAnyway(profile) {
  if (getHoldReason(profile)) return null;
  const options = [
    doesLift(profile) && ['workout:start', 'Do my workout', 'Lighter and shorter, and you can stop any time'],
    doesYoga(profile) && !profile.care && ['go:yoga', 'Do yoga', 'Three short questions fit it to you'],
  ].filter(Boolean);
  if (!options.length) return null;
  return html`
    <div class="tap-list" id="train-anyway">
      ${options.map(
        ([action, name, detail]) => html`
          <button
            type="button"
            class="tap-list__item"
            id="rough-${action.replace(':', '-')}"
            data-action="${action}"
          >
            <b>${name}</b><span>${detail}</span>
          </button>
        `,
      )}
    </div>
    <p>Or something gentle:</p>
  `;
}

function gentleCard({ canGoBack }) {
  const profile = getProfile();
  const isOnHold = Boolean(getHoldReason(profile));
  const canDoYoga = !isOnHold && profile.care && getSuggestion();
  const options = ['breathe', canDoYoga && 'yoga', !isOnHold && 'outside', 'rest'].filter(Boolean);
  return card(
    canGoBack ? 'Something lighter' : 'What would help today?',
    canGoBack ? 'Any of these keeps your day.' : null,
    html`
      ${!canGoBack && trainAnyway(profile)}
      ${optionList(
        'step:gentle',
        options.map((key) => [key, GENTLE[key].name, GENTLE[key].detail]),
      )}
      <div class="cluster">
        ${canGoBack ? button('step:lighter', 'Back to the plan', { kind: 'link' }) : html`<a href="#support">I would like to talk to somebody</a>`}
      </div>
    `,
  );
}

function habitCard(key) {
  const { title, detail, yes, no } = getStepText(key, getTimes());
  return card(
    title,
    detail,
    html`
      <div class="cluster">
        ${
          yes
            ? button('step:keep', yes, { value: key, kind: 'primary' })
            : button('step:breathe', 'Start', { kind: 'primary', id: 'start-breathing' })
        }
        ${button('step:skip', no ?? 'Not today', { value: key, kind: no ? 'secondary' : 'link' })}
      </div>
    `,
  );
}

function stepCard({ key }) {
  if (key === 'gentle') return gentleCard({ canGoBack: false });
  if (key === 'train') return wantsLighter ? gentleCard({ canGoBack: true }) : trainCard(getProfile());
  if (key !== 'kegels') return habitCard(key);
  return card(
    'Do one round of Kegels',
    'A few minutes, sitting or lying down. Nobody can tell.',
    html`<div class="cluster">
      <a class="button button--primary button--large" href="#kegels">Open Kegels</a>
      ${button('step:skip', 'Not today', { value: key, kind: 'link' })}
    </div>`,
  );
}

const moodCard = () => card('How are you today?', null, optionList('mood:choose', Object.entries(MOODS)));

const activeCard = (session) => {
  const ticked = session.ex.flatMap(({ sets }) => sets).filter(({ done }) => done).length;
  return card(
    'Carry on with your workout',
    `${session.name} is in progress, ${ticked} sets ticked.`,
    html`<div class="cluster">${button('workout:resume', 'Continue workout', { kind: 'primary' })}</div>`,
  );
};

/** The end of the day: what it added up to, and permission to stop. */
function doneCard(steps) {
  const total = getDaysShownUp().size;
  const streak = getCurrentStreak();
  if (!getDaysShownUp().has(today())) {
    return card(
      'Not every day has room',
      streak
        ? `Your ${pluralize(streak, 'day')} are safe if you come back tomorrow.`
        : 'Come back tomorrow. One step is enough.',
      null,
    );
  }
  const [name, words] = JOURNEY_TEXT[total] ?? [];
  const didTrain = steps.some(({ key, status }) => key === 'train' && status === 'done');
  const { bedAt } = getTimes();
  const tonight =
    getHabitKeys(getProfile()).includes('bed') && `Tonight, be in bed by ${formatClockTime(bedAt)}.`;
  return card(
    name ? `${name}. You are done for today` : 'You are done for today',
    words ??
      `That makes ${pluralize(total, 'day')} you showed up. ${didTrain ? 'Rest well.' : 'You can put the phone down now.'}`,
    tonight && html`<p>${tonight}</p>`,
  );
}

/* Under the card */

/** A line to end the day on. The same one all day. */
function quoteOfTheDay() {
  const [text, source] = QUOTES[Math.round(parseDateKey(today()) / DAY_MS) % QUOTES.length];
  return html`
    <figure class="container section quote">
      <blockquote>${text}</blockquote>
      <figcaption>${source}</figcaption>
    </figure>
  `;
}

const STATUS_NAMES = { done: 'done', skipped: 'not today', open: 'to do' };

const stepList = (steps, current) => html`
  <section class="container section" aria-label="Today's steps">
    <ol class="day-steps">
      ${steps.map(
        ({ key, status }) => html`
          <li>
            <button
              type="button"
              class="day-steps__item"
              id="step-${key}"
              data-action="step:open"
              data-value="${key}"
              data-status="${status}"
              aria-current="${key === current?.key ? 'step' : 'false'}"
            >
              <span class="day-steps__mark">${status === 'done' && icon('check')}</span>
              <span>${SHORT_NAMES[key]}<span class="visually-hidden">, ${STATUS_NAMES[status]}</span></span>
            </button>
          </li>
        `,
      )}
    </ol>
  </section>
`;

export function journeyLine() {
  const total = getDaysShownUp().size;
  const { next, share } = getProgress();
  if (!next) return null;
  return html`
    <a class="journey-line" href="#journey">
      <span class="cluster cluster--apart">
        <b>${JOURNEY_TEXT[next][0]}</b>
        <span>${total} of ${pluralize(next, 'day')}</span>
      </span>
      ${progressBar(share)}
    </a>
  `;
}

function habitOffer() {
  const options = getHabitOffer();
  if (!options.length) return null;
  return html`
    <section class="container section" id="habit-offer">
      <h2>Ready for one more?</h2>
      <p>
        You have kept this up for ${pluralize(getDaysShownUp().size, 'day')}. Add one small thing from
        tomorrow, or stay as you are.
      </p>
      ${optionList(
        'habit-offer:add',
        options.map((key) => [key, HABIT_TEXT[key].name]),
      )}
      ${button('habit-offer:later', 'Stay as I am', { kind: 'link' })}
    </section>
  `;
}

/** People from before the app asked why they are here. */
const personalOffer = () =>
  !getWhys(getProfile()).length &&
  html`
    <section class="container section" id="personal-offer">
      <h2>Make this yours</h2>
      <p>
        Tell me what you want from this and how life is now. It takes a minute, and your log stays as it is.
      </p>
      <a class="button button--primary" href="#start">Answer a few questions</a>
    </section>
  `;

/** One request at a time, and only once something was done today. */
const getOffer = () =>
  personalOffer() ||
  trainingOffer() ||
  pushCard() ||
  habitOffer() ||
  installCard() ||
  (!getName() && html`<section class="container section">${nameForm('What should we call you?')}</section>`);

const talkNotice = () =>
  needsATalk() &&
  html`
    <section class="container section">
      <div class="panel" id="talk-notice">
        <h2>It has been a hard week</h2>
        <p>You do not have to sort that out alone, and an app is not enough for it.</p>
        <a class="button" href="#support">See who you can talk to</a>
      </div>
    </section>
  `;

export const todayView = {
  render() {
    const profile = getProfile();
    const active = getActiveSession();
    const steps = getSteps();
    const mood = getMood();
    const open = steps.filter(({ status }) => status === 'open');
    const current = steps.find(({ key, status }) => key === selected && status !== 'done') ?? open[0];
    const isAskingMood = !active && !mood && open.length > 0;
    const done = steps.filter(({ status }) => status === 'done').length;
    const streak = getCurrentStreak();
    const plates =
      !isAskingMood && !active && barbell(done, steps.length, { animate: isFreshPlate ? 'last' : null });
    isFreshPlate = false;
    const main = active
      ? activeCard(active)
      : isAskingMood
        ? moodCard()
        : current
          ? stepCard(current)
          : doneCard(steps);
    const line = active ? null : getCoachLine(steps, mood);
    return html`
      <section class="hero hero--today">
        <div class="container container--narrow">
          <div class="cluster cluster--apart">
            <h1>Hey ${getName() || 'there'}</h1>
            <a
              class="streak-chip"
              href="#journey"
              aria-label="${pluralize(streak, 'day')} in a row. See your journey"
            >
              ${flame(streak > 0)}<span class="figure">${streak}</span>
            </a>
          </div>
          ${line && html`<p class="lead">${line}</p>`} ${plates} ${main}
        </div>
      </section>
      <div class="container--narrow today__rest">
        ${holdNotice(profile)} ${talkNotice()} ${!isAskingMood && !active && stepList(steps, current)}
        ${!active && !isAskingMood && done > 0 && getOffer()}
        <section class="container section today__links">
          ${journeyLine()}
          <div class="cluster cluster--apart">
            <a href="#log">Log and extras</a>
            ${mood && !active && open.length > 0 && button('mood:change', 'I feel different now', { kind: 'link' })}
          </div>
        </section>
        ${stageNotice()} ${!active && !open.length && quoteOfTheDay()}
      </div>
    `;
  },
};

/** Moves on to the next step, and says so to people who cannot see the plate slide on. */
function moveOn(message, undo) {
  selected = null;
  wantsLighter = false;
  renderInPlace(null);
  window.scrollTo(0, 0);
  $('#next-step h2')?.focus({ preventScroll: true });
  showToast(message, () => {
    undo();
    renderInPlace();
  });
}

export function keep(key) {
  const undo = answerStep(key, true);
  isFreshPlate = true;
  const steps = getSteps();
  const done = steps.filter(({ status }) => status === 'done').length;
  moveOn(`Kept. ${done} of ${steps.length} today.`, undo);
}

/** Breathing is a habit of its own, and also a gentle way to keep a hard day. */
function startBreathing(step) {
  setDraft('breathe-for', step);
  navigate('breathe');
}

onActions({
  'mood:choose'({ dataset }) {
    setMood(dataset.value);
    selected = null;
    wantsLighter = false;
    renderInPlace(null);
    $('#next-step h2')?.focus({ preventScroll: true });
  },
  'mood:change'() {
    setMood(null);
    renderInPlace(null);
    window.scrollTo(0, 0);
    $('#next-step h2')?.focus({ preventScroll: true });
  },
  'step:keep': ({ dataset }) => keep(dataset.value),
  'step:skip'({ dataset }) {
    const undo = answerStep(dataset.value, false);
    moveOn(SKIPPED_REPLIES[dataset.value] ?? SKIPPED_REPLY, undo);
  },
  'step:open'({ dataset }) {
    selected = dataset.value;
    wantsLighter = false;
    renderInPlace();
    window.scrollTo(0, 0);
  },
  'step:breathe': () => startBreathing('breathe'),
  'step:lighter'() {
    wantsLighter = !wantsLighter;
    renderInPlace(null);
    $('#next-step h2').focus({ preventScroll: true });
  },
  'step:gentle'({ dataset: { value } }) {
    if (value === 'breathe') return startBreathing('gentle');
    if (value === 'yoga') {
      chooseLightYoga();
      return navigate('yoga');
    }
    keep('gentle');
  },
  'habit-offer:add'({ dataset: { value } }) {
    const undo = addHabit(value);
    renderInPlace(null);
    showToast(`Added. It starts tomorrow.`, () => {
      undo();
      renderInPlace();
    });
  },
  'habit-offer:later'() {
    postponeHabit();
    renderInPlace(null);
  },
});
