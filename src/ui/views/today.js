/** Today: one small step at a time, and nothing else to decide. Everything else is in log.js. */
import { getFinish, queueFinish, takeFinish } from '../../services/finish.js';
import { REASON_REPLIES, REASON_TEXT, SIZES, SIZE_REASONS } from '../../content/barriers.js';
import { LIFE, TIME_NAMES, greet, replyToKept, replyToMood, replyToSkip } from '../../content/coach.js';
import { OVER_TEXT, PROGRAMMES, getPartText } from '../../content/lean.js';
import {
  formatClockTime,
  formatDay,
  formatList,
  formatTime,
  parseNumber,
  pluralize,
} from '../../content/format.js';
import { PROGRAMME_TEXT } from '../../content/practice.js';
import { QUOTES } from '../../content/quotes.js';
import {
  GENTLE,
  JOURNEY_TEXT,
  MOODS,
  SKIPPED_REPLIES,
  STEP_NOTES,
  getHabitName,
  getShortName,
  getStepText,
} from '../../content/steps.js';
import { estimateMinutes, getPace } from '../../domain/check-in.js';
import { DAY_MS, addDays, parseDateKey } from '../../domain/dates.js';
import { getHoldReason } from '../../domain/health.js';
import { canStartLean, getProgrammeFor } from '../../domain/lean.js';
import { isDayOff } from '../../domain/life.js';
import { getFlowSeconds } from '../../domain/practice.js';
import { buildWeek, getFinishedSessions, getNextWorkoutIndex, isLighterWeek } from '../../domain/schedule.js';
import { getSizes } from '../../domain/sizes.js';
import { getHabitKeys, getWhys, isAboutLastNight, isStepLeft } from '../../domain/steps.js';
import { countSets, doesLift, doesYoga } from '../../domain/training.js';
import { giveReason, isKeepingReasons, noteAsked, setAskWhy, shouldAskWhy } from '../../services/barriers.js';
import { getCardioCalories } from '../../services/body.js';
import { getCheckIn, planToday } from '../../services/check-in.js';
import {
  declineLean,
  getMyFacts,
  getMyLeanWeek,
  getMyTrial,
  getSuggestedSize,
  isLetterNew,
} from '../../services/coach.js';
import { setDraft } from '../../services/drafts.js';
import {
  askForTime,
  dropMoved,
  getHalfway,
  getLaterTime,
  isOnBreak,
  moveWorkout,
  takeBreak,
} from '../../services/pause.js';
import { getSuggestion } from '../../services/practice.js';
import { getActiveSession, getName, getProfile, today } from '../../services/selectors.js';
import {
  addHabit,
  answerStep,
  getCardio,
  getCurrentStreak,
  getDaysAway,
  getFinishedDays,
  getExtras,
  getHabitOffer,
  getMood,
  getMoved,
  getMyStreakState,
  getProgress,
  getShortWorkout,
  getSteps,
  getTimes,
  logCardio,
  needsATalk,
  pickForToday,
  postponeHabit,
  setMood,
} from '../../services/steps.js';
import { getMyReward } from '../../services/rewards.js';
import { state } from '../../services/store.js';
import { getTodays, getWeekLog } from '../../services/training.js';
import { barbell } from '../components/barbell.js';
import { caloriesToday } from '../components/calories-used.js';
import { cardioCard, getCardioEntry, resetCardio } from '../components/cardio-card.js';
import { stageNotice } from '../components/care.js';
import { progressBar } from '../components/fields.js';
import { holdNotice } from '../components/health.js';
import { icon } from '../components/icons.js';
import { installCard } from '../components/install-card.js';
import { nameForm } from '../components/name-form.js';
import { breakCard, movedAwayNote, movedCard, moveCard, pauseCard } from '../components/halfway.js';
import { pushCard } from '../components/push-card.js';
import { button, card, optionList } from '../components/step-card.js';
import { showFinish } from '../components/finish.js';
import { showMoment } from '../components/moment.js';
import { describeStakes, flame, weekRow } from '../components/streak.js';
import { todaysWeights } from '../components/todays-weights.js';
import { trainingOffer } from '../components/training-choice.js';
import { onActions, onForms } from '../events.js';
import { $, html } from '../html.js';
import { getCurrentView, navigate, renderInPlace } from '../router.js';
import { stopRest } from '../rest-timer.js';
import { showToast } from '../toast.js';
import { chooseLightYoga, getChosenFlow } from './yoga.js';

/** The step tapped in the list, in place of the next one. */
let selected = null;
/** Shows the gentle choices in place of the workout. */
let wantsLighter = false;
let isFreshPlate = false;
/** The step that was just skipped, and why once they said so. @type {{ key: string, undo: () => void, reason?: string }|null} */
let skipped = null;
/** Choosing something for today, in place of `insteadOf` or on top. @type {{ insteadOf?: string }|null} */
let picking = null;
/** Choosing another day for a workout that was left halfway. */
let isMoving = false;

function resetCard() {
  selected = null;
  wantsLighter = false;
  skipped = null;
  picking = null;
  isMoving = false;
  resetCardio();
}

/* What the coach says first */

function getGreeting() {
  const away = getDaysAway();
  const streak = getCurrentStreak();
  const kind =
    away === null
      ? 'first'
      : away >= 3
        ? 'back'
        : away === 2 && streak
          ? 'missed'
          : streak
            ? 'streak'
            : 'fresh';
  return greet(getProfile(), kind, streak);
}

function getCoachLine(steps, mood) {
  const profile = getProfile();
  const done = steps.filter(({ status }) => status === 'done').length;
  if (!steps.some(({ status }) => status === 'open')) return null;
  const { streak, used } = getMyStreakState();
  if (!mood && used.has(addDays(today(), -1)))
    return `A saved rest day kept your ${pluralize(streak, 'day')}. Good to see you.`;
  // Somebody who wants quiet still gets an answer on a rough day, and a welcome after a while away.
  if (profile.chat === 'quiet' && mood !== 'rough' && !(getDaysAway() >= 3 && !mood)) return null;
  if (!mood) return getGreeting();
  return done ? replyToKept(profile, done) : replyToMood(profile, mood);
}

/** What was learned about the time of day, for those who like to hear it. */
function getTimeLine() {
  const { chat, trial } = getProfile();
  if (['morning', 'evening'].includes(trial?.id)) return `You are trying ${trial.id}s for two weeks.`;
  const { value } = getMyFacts().time;
  return value && chat !== 'quiet' ? `${TIME_NAMES[value]} usually work for you.` : '';
}

/* The card for each kind of step */

/** The same workout in up to three sizes. The one that usually gets done is marked, and all are on offer. */
function sizeList(index, workout) {
  const minutes = estimateMinutes(workout.slots, { pace: getPace(state.sessions) });
  const sizes = getSizes(getProfile(), minutes);
  const suggested = getSuggestedSize();
  return html`
    <div class="tap-list" id="sizes">
      ${sizes.map(({ key, time }) => {
        const isSuggested = suggested?.size === key;
        const { slots } = planToday(index, { ...getCheckIn(), time });
        return html`
          <button
            type="button"
            class="tap-list__item ${isSuggested ? 'tap-list__item--suggested' : ''}"
            id="size-${key}"
            data-action="workout:size"
            data-value="${time}"
          >
            <b>${SIZES[key]}</b>
            <span
              >${time === 'full' ? `About ${minutes}` : time} minutes,
              ${pluralize(slots.length, 'exercise')}</span
            >
            ${isSuggested && html`<small>${SIZE_REASONS[suggested.reason]}</small>`}
          </button>
        `;
      })}
    </div>
  `;
}

function getNextWorkout(profile) {
  return buildWeek(profile)[getNextWorkoutIndex(profile, state.sessions) % profile.days];
}

function liftCard(profile, isMix) {
  const week = buildWeek(profile);
  const workout = week[getNextWorkoutIndex(profile, state.sessions) % profile.days];
  const isLighter = isLighterWeek(profile, state.sessions);
  const detail =
    getMood() === 'tired'
      ? 'We make it lighter and shorter, and it counts in full.'
      : `How much do you want to do? Every size counts, once it is finished.${isLighter ? ' It is a lighter week.' : ''} ${getTimeLine()}`;
  return card(
    `Today is ${workout.name}`,
    detail,
    html`
      ${sizeList(week.indexOf(workout), workout)} ${todaysWeights()}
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
    html`<div class="cluster">
        ${button('practice:yoga', 'Start yoga', { kind: 'primary' })}
        ${button('step:gentle', 'Just five minutes', { value: 'yoga', kind: 'secondary', id: 'yoga-small' })}
      </div>
      ${other}`,
  );
}

/** On a tired day there is an easier way. On any other day the smallest size is the easy one. */
const otherWays = (instead) => html`
  <div class="cluster">
    ${instead && button(instead[1], instead[0], { kind: 'link', id: 'instead' })}
    ${getMood() === 'tired' && button('step:lighter', 'Something lighter', { kind: 'link' })}
    ${button('step:skip', 'Not today', { kind: 'link', value: 'train' })}
  </div>
`;

function trainCard(profile) {
  const short = getShortWorkout();
  if (short) return pauseCard(short);
  const moved = getMoved();
  if (moved) return movedCard(moved);
  const { kind } = getTodays();
  const isMix = doesLift(profile) && doesYoga(profile);
  return kind === 'yoga' ? yogaCard(profile, isMix) : liftCard(profile, isMix);
}

/** A hard day never decides for somebody: training stays on offer, next to the gentle things. */
function trainAnyway(profile) {
  if (getHoldReason(profile)) return null;
  const options = [
    doesLift(profile) && ['workout:start', 'Do my workout', 'With less weight, in any size you like'],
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
  const options = ['breathe', canDoYoga && 'yoga', !isOnHold && 'outside', !canGoBack && 'rest'].filter(
    Boolean,
  );
  return card(
    canGoBack ? 'Something lighter' : 'What would help today?',
    canGoBack ? 'Do one of these in place of the workout, and it counts.' : null,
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
        ${!isAboutLastNight(key) && button('step:swap', 'Swap it', { value: key, kind: 'link' })}
      </div>
    `,
  );
}

function stepCard({ key }) {
  if (key === 'gentle') return gentleCard({ canGoBack: false });
  if (key === 'train') return wantsLighter ? gentleCard({ canGoBack: true }) : trainCard(getProfile());
  if (key === 'cardio') return cardioCard();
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

/* After "not today" */

function reasonCard() {
  return card(
    'What got in the way?',
    'One tap. No wrong answer.',
    html`
      <div class="tap-list tap-list--pairs">
        ${Object.entries(REASON_TEXT).map(
          ([value, name]) => html`
            <button
              type="button"
              class="tap-list__item"
              id="reason-${value}"
              data-action="reason:give"
              data-value="${value}"
            >
              <b>${name}</b>
            </button>
          `,
        )}
      </div>
      ${
        !isKeepingReasons() &&
        html`<label class="check-line">
          <input type="checkbox" id="keep-reasons" />
          <span>Remember my answers, to show me what gets in my way. You can erase them any time.</span>
        </label>`
      }
      <div class="cluster">
        ${button('reason:pass', 'Skip this', { kind: 'link' })}
        ${button('reason:back', 'Go back', { kind: 'link' })}
        ${button('reason:never', 'Stop asking me', { kind: 'link' })}
      </div>
    `,
  );
}

/**
 * What fits the reason for not training. Leaving it is always one of the answers. Something gentle takes the place of
 * the workout only for somebody who is worn out or hurt.
 */
function getAlternatives(reason) {
  const profile = getProfile();
  const small = doesLift(profile) && [
    'workout:size',
    getSizes(profile, Infinity)[0].time,
    SIZES.small,
    `${getSizes(profile, Infinity)[0].time} minutes, and you can stop any time`,
  ];
  const gentle = (key) => ['step:gentle', key, GENTLE[key].name, GENTLE[key].detail];
  const yoga = doesYoga(profile) && profile.care && getSuggestion() && gentle('yoga');
  const around = doesLift(profile) && [
    'workout:start',
    '',
    'Train around it',
    'Say what is sore and it is left out',
  ];
  const lists = {
    tired: [yoga, gentle('breathe'), small],
    stress: [gentle('breathe'), gentle('outside'), small],
    time: [small, yoga],
    pain: [around, gentle('breathe')],
    fancy: [yoga, small],
    other: [small, yoga],
  };
  return lists[reason].filter(Boolean);
}

function alternativesCard({ reason }) {
  const [title, words] = REASON_REPLIES[reason];
  return card(
    title,
    words,
    html`
      <div class="tap-list" id="alternatives">
        ${getAlternatives(reason).map(
          ([action, value, name, detail]) => html`
            <button type="button" class="tap-list__item" data-action="${action}" data-value="${value}">
              <b>${name}</b><span>${detail}</span>
            </button>
          `,
        )}
      </div>
      <div class="cluster">
        ${button('reason:pass', 'Leave it today', { kind: 'secondary', id: 'leave-it' })}
        ${reason === 'stress' && html`<a href="#support">I would like to talk to somebody</a>`}
      </div>
    `,
  );
}

const pickCard = () =>
  card(
    picking.insteadOf ? 'What would you rather do?' : 'Pick something for today',
    'It is for today only.',
    html`
      ${optionList(
        'step:pick',
        getExtras().map((key) => [key, getHabitName(key, getProfile())]),
      )}
      <div class="cluster">
        ${button('step:unpick', 'Back', { kind: 'link' })} <a href="#habits">Change my habits</a>
      </div>
    `,
  );

const moodCard = () => card('How are you today?', null, optionList('mood:choose', Object.entries(MOODS)));

/** Everything was answered, but not everything was done. There is still time. */
function unfinishedCard(steps) {
  const left = steps.filter(isStepLeft);
  const names = formatList(left.map(({ key }) => getStepName(key).toLowerCase()));
  return card(
    'Today does not count yet',
    `Still to do: ${names}. ${describeStakes()}`,
    html`<div class="cluster">
      ${button('step:open', `Do it now: ${getStepName(left[0].key).toLowerCase()}`, { value: left[0].key, kind: 'primary', id: 'step-pick-up' })}
    </div>`,
  );
}

/** The end of the day: what it added up to, and permission to stop. */
function doneCard(steps) {
  if (isOnBreak()) return breakCard();
  if (steps.some(isStepLeft) && getMood() !== 'rough') return unfinishedCard(steps);
  if (!getFinishedDays().has(today())) {
    const streak = getCurrentStreak();
    return card(
      'Rest well',
      streak
        ? `Your ${pluralize(streak, 'day')} are waiting. One gentle thing tomorrow is enough.`
        : 'Come back tomorrow. One gentle thing is enough.',
      null,
    );
  }
  const total = getFinishedDays().size;
  const streak = getCurrentStreak();
  const [name, words] = JOURNEY_TEXT[total] ?? [];
  const { bedAt } = getTimes();
  const tonight =
    getHabitKeys(getProfile()).includes('bed') && `Tonight, be in bed by ${formatClockTime(bedAt)}.`;
  return card(
    name ? `${name}. Day finished` : 'Day finished',
    html`${words} That is <b>${pluralize(streak, 'day')} in a row</b>. You can put the phone down now.`,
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

const STATUS_NAMES = { done: 'done', skipped: 'not done', open: 'to do' };

function getStepName(key) {
  if (key !== 'train') return getShortName(key, getProfile());
  const profile = getProfile();
  const moved = getMoved();
  if (moved) return moved.name;
  const { kind, isDone } = getTodays();
  if (isDone && kind !== 'yoga') {
    return getFinishedSessions(state.sessions).find(({ date }) => date === today())?.name ?? 'Workout';
  }
  return kind === 'yoga' ? 'Yoga' : getNextWorkout(profile).name;
}

/** The size of a step, so the whole day can be seen in one look. */
function getStepNote(key) {
  if (key === 'cardio') {
    const { done, goal } = getCardio();
    return done && done < goal ? `${done} of ${goal} min` : `${goal} min`;
  }
  if (key !== 'train') return STEP_NOTES[key]?.(getTimes());
  const profile = getProfile();
  const short = getShortWorkout() ?? getMoved();
  if (short) return `${countSets(short).done} of ${pluralize(countSets(short).total, 'set')}`;
  const { kind, isDone } = getTodays();
  if (isDone) return '';
  if (kind === 'yoga')
    return profile.care ? `${Math.round(getFlowSeconds(getChosenFlow().flow) / 60)} min` : '';
  // The size that is marked on the card, or all of it.
  const full = estimateMinutes(getNextWorkout(profile).slots, { pace: getPace(state.sessions) });
  const size = getSizes(profile, full).find((one) => one.key === getSuggestedSize()?.size);
  return `${size && size.time !== 'full' ? size.time : full} min`;
}

/** The whole day as a path: what is done, what is up, and what comes after it. */
function stepList(steps, current) {
  const left = steps.filter(isStepLeft).length;
  const streak = getCurrentStreak();
  return html`
    <section class="container section" aria-labelledby="day-title">
      <div class="cluster cluster--apart">
        <h2 class="day-title" id="day-title">Today’s path</h2>
        <span>${steps.length - left} of ${steps.length} done</span>
      </div>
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
                <b>${getStepName(key)}</b>
                <span class="day-steps__note">${getStepNote(key)}</span>
                <span class="visually-hidden">, ${STATUS_NAMES[status]}</span>
              </button>
            </li>
          `,
        )}
        ${
          steps[0]?.key !== 'gentle' &&
          getExtras().length > 0 &&
          html`<li>
            <button type="button" class="day-steps__item" id="step-add" data-action="step:add">
              <span class="day-steps__mark day-steps__mark--add" aria-hidden="true">+</span>
              <span>Add something</span>
            </button>
          </li>`
        }
      </ol>
      ${
        left > 0 &&
        html`<p class="day-steps__goal">
          ${flame(true)} ${left === 1 ? 'One more' : `${left} more`} and your streak
          ${streak ? `goes to ${streak + 1}` : 'begins'}.
        </p>`
      }
    </section>
  `;
}

/** What the day still asks for once this workout is over. */
export const getAfterWorkout = () =>
  getSteps()
    .filter(({ key, status }) => key === 'cardio' && status === 'open')
    .map(({ key }) => [getStepName(key), getStepNote(key)]);

/** What to do after a workout or yoga, for the screens that follow one. */
export function getNextLabel() {
  const next = getSteps().find(({ status }) => status === 'open');
  if (next) return `Next: ${[getStepName(next.key), getStepNote(next.key)].filter(Boolean).join(', ')}`;
  return getFinishedDays().has(today()) ? 'Finish the day' : 'Back to today';
}
export const nextStepButton = () => html`
  <button type="button" class="button button--accent button--large" data-action="go:today">
    ${getNextLabel()}
  </button>
`;

export function journeyLine() {
  const total = getFinishedDays().size;
  const { next, share } = getProgress();
  const reward = getMyReward();
  if (!next && !reward) return null;
  const [name, note, part] = reward
    ? [
        reward.name,
        reward.isEarned ? 'You earned it' : `${pluralize(reward.left, 'day')} to go`,
        reward.share,
      ]
    : [JOURNEY_TEXT[next][0], `${total} of ${pluralize(next, 'day')}`, share];
  return html`
    <a class="journey-line" href="#journey">
      <span class="cluster cluster--apart">
        <b>${name}</b>
        <span>${note}</span>
      </span>
      ${progressBar(part)}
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
        You have kept this up for ${pluralize(getFinishedDays().size, 'day')}. Add one small thing from
        tomorrow, or stay as you are.
      </p>
      ${optionList(
        'habit-offer:add',
        options.map((key) => [key, getHabitName(key, getProfile())]),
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

/** A new letter waits from Sunday to Tuesday. Somebody who wants quiet finds it in the menu. */
const letterCard = () =>
  getProfile().chat !== 'quiet' &&
  isLetterNew() &&
  html`
    <section class="container section">
      <a class="panel note-card" id="letter-card" href="#letter">
        <b>Your Sunday letter is here</b><span>What went well, and one change to say yes or no to</span>
      </a>
    </section>
  `;

const trialCard = () =>
  getMyTrial()?.isOver &&
  html`
    <section class="container section">
      <a class="panel note-card" id="trial-card" href="#known">
        <b>Your two-week trial is over</b><span>See how it went, and decide</span>
      </a>
    </section>
  `;

/** Why training is not on the list today. */
function dayOffNote() {
  const life = state.days[today()]?.life;
  if (!life || !isDayOff(getProfile(), state.days, today())) return null;
  return html`<p>${LIFE[life].name} today, so training waits. <a href="#week">My week</a></p>`;
}

function leanLine() {
  const lean = getMyLeanWeek();
  if (!lean) return null;
  const { id, weeks, week, part, isOver } = lean;
  const { goal, lifts } = getWeekLog();
  return html`
    <a class="journey-line" id="lean-line" href="#lean">
      <span class="cluster cluster--apart">
        <b>${PROGRAMMES[id].name}</b>
        <span
          >${isOver ? OVER_TEXT.name : `Week ${week} of ${weeks}: ${getPartText(id, part.key).name}`}</span
        >
      </span>
      ${progressBar(isOver ? 1 : week / weeks)}
      ${
        !isOver &&
        goal.lifts > 0 &&
        html`<span
          >${lifts.length} of ${pluralize(goal.lifts, 'workout')} done this week.
          <u>See the exercises</u></span
        >`
      }
    </a>
  `;
}

/** Offered until they answer, to people who came to lose weight or to live healthier. */
function leanOffer() {
  const profile = getProfile();
  const id = getProgrammeFor(getWhys(profile));
  if (!id || profile.prog || profile.leanAsked || (id === 'lean' && !canStartLean(profile))) return null;
  return html`
    <section class="container section" id="lean-offer">
      <h2>${PROGRAMMES[id].name}</h2>
      <p>
        Your goal as a plan, in four small parts. 12 weeks is a good length to see progress, and you can
        choose a shorter or longer one.
      </p>
      <div class="cluster">
        <a class="button button--primary" href="#lean">See the plan</a>
        ${button('lean:decline', 'No thanks', { kind: 'link' })}
      </div>
    </section>
  `;
}

const nameOffer = () =>
  !getName() && html`<section class="container section">${nameForm('What should we call you?')}</section>`;

/** One question at a time: the next comes up once this one is answered. Most wait until something was done today. */
const getInvitation = (hasStarted) =>
  (hasStarted && (personalOffer() || trainingOffer() || pushCard() || installCard())) ||
  leanOffer() ||
  (hasStarted && (habitOffer() || nameOffer()));

function getMainCard({ active, isAskingMood, steps, current }) {
  if (isMoving) return moveCard(getHalfway() ?? getMoved());
  if (active) return pauseCard(active);
  if (isAskingMood) return moodCard();
  if (picking) return pickCard();
  if (skipped) return skipped.reason ? alternativesCard(skipped) : reasonCard();
  return current ? stepCard(current) : doneCard(steps);
}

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
  /** A badge says that the day is finished, so it goes before the page that only says that. */
  mount() {
    if (getFinish()?.kind === 'day' && showMoment()) return takeFinish();
    return showFinish(getNextLabel()) || showMoment();
  },
  render() {
    const profile = getProfile();
    const active = getActiveSession();
    const steps = getSteps();
    const mood = getMood();
    const open = steps.filter(({ status }) => status === 'open');
    const current = steps.find((step) => step.key === selected && isStepLeft(step)) ?? open[0];
    const isAskingMood = !active && !mood && open.length > 0;
    const done = steps.length - steps.filter(isStepLeft).length;
    const streak = getCurrentStreak();
    const plates =
      !isAskingMood && !active && barbell(done, steps.length, { animate: isFreshPlate ? 'last' : null });
    isFreshPlate = false;
    const main = getMainCard({ active, isAskingMood, steps, current });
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
          ${line && html`<p class="lead">${line}</p>`} ${!isAskingMood && caloriesToday()} ${plates} ${main}
        </div>
      </section>
      <div class="container--narrow today__rest">
        ${holdNotice(profile)} ${talkNotice()} ${!isAskingMood && !active && stepList(steps, current)}
        ${!active && getMyLeanWeek() && html`<section class="container section">${leanLine()}</section>`}
        ${!active && !isAskingMood && [trialCard() || letterCard(), getInvitation(done > 0)]}
        <section class="container section today__links">
          ${!isAskingMood && !active && weekRow()} ${dayOffNote()} ${movedAwayNote()} ${journeyLine()}
          <div class="cluster cluster--apart">
            <a href="#habits">My habits</a>
            <a href="#week">My week</a>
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
  resetCard();
  renderInPlace(null);
  window.scrollTo(0, 0);
  $('#next-step h2')?.focus({ preventScroll: true });
  showToast(message, () => {
    undo();
    resetCard();
    renderInPlace();
  });
}

/** Shows another card in the same place. */
function showCard() {
  renderInPlace(null);
  window.scrollTo(0, 0);
  $('#next-step h2')?.focus({ preventScroll: true });
}

/** Says where the day stands after a step. */
export function celebrate(undo, kcal = null) {
  isFreshPlate = true;
  const steps = getSteps();
  const left = steps.filter(isStepLeft).length;
  if (!left) queueFinish({ kind: 'day' });
  const extra = kcal ? `About ${kcal} calories used. ` : '';
  moveOn(
    left
      ? `Done. ${extra}${steps.length - left} of ${steps.length} today.`
      : `Day finished. ${extra}${pluralize(getCurrentStreak(), 'day')} in a row.`,
    undo,
  );
}

/** After a workout its celebration comes next, with the cardio in it. */
export function finishCardio(entry) {
  const undo = logCardio(entry);
  const isAfterWorkout = getFinish()?.kind === 'workout';
  queueFinish({ kind: 'cardio', entry });
  const view = isAfterWorkout ? 'summary' : 'today';
  if (getCurrentView() !== view) navigate(view);
  celebrate(undo, getCardioCalories(entry));
}

export const keep = (key) => celebrate(answerStep(key, true));

/** Breathing is a habit of its own, and also a gentle way to keep a hard day. */
function startBreathing(step) {
  setDraft('breathe-for', step);
  navigate('breathe');
}

/** A question left half answered is not still there on the way back. It runs before the page is drawn. */
addEventListener('hashchange', resetCard);

onActions({
  'mood:choose'({ dataset }) {
    setMood(dataset.value);
    resetCard();
    renderInPlace(null);
    $('#next-step h2')?.focus({ preventScroll: true });
  },
  'mood:change'() {
    setMood(null);
    resetCard();
    renderInPlace(null);
    window.scrollTo(0, 0);
    $('#next-step h2')?.focus({ preventScroll: true });
  },
  'step:keep': ({ dataset }) => keep(dataset.value),
  'step:skip'({ dataset }) {
    const undo = answerStep(dataset.value, false);
    if (shouldAskWhy(dataset.value)) {
      // The way back is on the card, because a message would cover its answers.
      resetCard();
      skipped = { key: dataset.value, undo };
      return showCard();
    }
    moveOn(SKIPPED_REPLIES[dataset.value] ?? replyToSkip(getProfile()), undo);
  },
  'step:open'({ dataset }) {
    resetCard();
    selected = dataset.value;
    renderInPlace();
    window.scrollTo(0, 0);
  },
  'reason:give'({ dataset: { value } }) {
    giveReason(skipped.key, value, $('#keep-reasons')?.checked);
    // Only training has another way to do it. A small habit is simply left.
    skipped = skipped.key === 'train' ? { ...skipped, reason: value } : null;
    showCard();
  },
  'reason:pass'() {
    noteAsked();
    skipped = null;
    showCard();
  },
  'reason:back'() {
    const { key, undo } = skipped;
    undo();
    resetCard();
    selected = key;
    showCard();
  },
  'reason:never'() {
    setAskWhy(false);
    skipped = null;
    showCard();
    showToast('I will not ask again. The menu has it under What gets in my way.');
  },
  'step:add'() {
    resetCard();
    picking = {};
    showCard();
  },
  'step:swap'({ dataset }) {
    resetCard();
    picking = { insteadOf: dataset.value };
    showCard();
  },
  'step:unpick'() {
    picking = null;
    showCard();
  },
  'step:pick'({ dataset: { value } }) {
    const { insteadOf } = picking;
    const undo = pickForToday(value, insteadOf);
    moveOn(insteadOf ? 'Swapped for today.' : 'Added for today.', undo);
    selected = value;
    showCard();
  },
  'pause:time'() {
    const time = formatTime(getLaterTime());
    const undo = askForTime(getHalfway());
    stopRest();
    moveOn(`Take your time. See you at ${time}.`, undo);
  },
  'pause:break'() {
    const undo = takeBreak(getHalfway());
    stopRest();
    moveOn('Break it is. What you did is saved.', undo);
  },
  'pause:move'() {
    resetCard();
    isMoving = true;
    showCard();
  },
  'pause:back'() {
    isMoving = false;
    showCard();
  },
  'pause:day'({ dataset: { value } }) {
    const undo = moveWorkout(getHalfway() ?? getMoved(), value);
    stopRest();
    moveOn(`Moved to ${formatDay(value)}.`, undo);
  },
  'pause:drop'() {
    moveOn('Let go. We carry on with the plan.', dropMoved(getMoved()));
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
    if (value === 'rest') return moveOn('Rested. That is allowed.', answerStep('gentle', false));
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
  'lean:decline'() {
    declineLean();
    renderInPlace(null);
    showToast('Fine. It stays in the menu if you change your mind.');
  },
  'habit-offer:later'() {
    postponeHabit();
    renderInPlace(null);
  },
});

onForms({
  'cardio-step'(form) {
    const min = Math.round(parseNumber(form.elements.minutes.value) ?? 0);
    if (min < 1 || min > 1000) return showToast('Enter the minutes, from 1 to 1000.');
    const entry = getCardioEntry();
    finishCardio(entry);
  },
});
