/** The reward after a workout, cardio or a whole day: what you did, what it reached and what went up. */
import { nameCardio } from '../../content/cardio.js';
import { formatNumber, formatWhole, pluralize } from '../../content/format.js';
import { MILESTONE_KINDS, compareWeight } from '../../content/milestones.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { compareWithLast, getMilestoneNews, getMusclesWorked } from '../../domain/finish.js';
import { getLiftedKilos } from '../../domain/milestones.js';
import { countSets } from '../../domain/training.js';
import { getCaloriesToday, getCardioCalories, getWorkoutCalories } from '../../services/body.js';
import { getFinish, takeFinish } from '../../services/finish.js';
import { getCardioMinutesThisWeek, getProfile, today } from '../../services/selectors.js';
import { getCurrentStreak, getFinishedDays, getSteps } from '../../services/steps.js';
import { state } from '../../services/store.js';
import { getWeekLog } from '../../services/training.js';
import { closeDialog, openDialog } from '../dialog.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { navigate } from '../router.js';
import { chime } from '../sound.js';
import { barbell } from './barbell.js';
import { bodyMap } from './body-map.js';
import { progressBar } from './fields.js';
import { drawFigure, getSkeleton } from './figure.js';
import { fallingPlates } from './moment.js';

const MOST_GAINS = 3;
const LIFT_MS = 1400;
/** Seen from the front, with the bar at the shoulders and then overhead. */
const LIFTER = {
  view: 'front',
  e: 1,
  poses: [
    { h: [120, 76], sho: [120, 32], f: [132, 146], a: [148, 34] },
    { h: [120, 76], sho: [120, 32], f: [132, 146], a: [142, -9] },
  ],
};
const wantsStillness = matchMedia('(prefers-reduced-motion: reduce)');

/** The pages that are open, which one is up, and what the last button says. */
let open = { pages: [], index: 0, nextLabel: '' };
let frame = 0;

/** Figures on competition plates. @param {[value: string, label: string][]} figures */
const plates = (figures) => html`
  <ul class="finish__plates">
    ${figures.map(
      ([value, label], i) => html`
        <li style="--order:${i};--colour:var(--plate-${['yellow', 'green', 'blue'][i]})">
          <b>${value}</b><span>${label}</span>
        </li>
      `,
    )}
  </ul>
`;

/** Presses the bar overhead, and smiles because it is done. `share` is how far up the bar is. */
function drawLifter(share) {
  const { head, near, far } = getSkeleton(LIFTER, share);
  const [[right, height], [left]] = [near.arm.end, far.arm.end];
  const plate = (x, tall) =>
    html`<rect
      class="finish__plate"
      x="${x - 4}"
      y="${height - tall / 2}"
      width="8"
      height="${tall}"
      rx="2"
    />`;
  return html`
    <path class="finish__bar" d="M${left - 38} ${height}H${right + 38}" />
    ${[left - 24, right + 24].map((x) => plate(x, 44))} ${[left - 33, right + 33].map((x) => plate(x, 30))}
    ${drawFigure(LIFTER, [], share)}
    <path
      class="finish__smile"
      d="M${head[0] - 3} ${head[1] - 2}v0.1M${head[0] + 3} ${head[1] - 2}v0.1M${head[0] - 4} ${head[1] + 2}q4 4 8 0"
    />
  `;
}

const lifter = () => html`
  <svg class="stage finish__figure" viewBox="40 -40 160 194" aria-hidden="true">${drawLifter(1)}</svg>
`;

/** Lifts for as long as the picture is there. */
function animate(now) {
  const stage = $('.finish__figure');
  if (!stage) return (frame = 0);
  stage.innerHTML = drawLifter((1 - Math.cos((now / LIFT_MS) * Math.PI)) / 2);
  frame = requestAnimationFrame(animate);
}

const cheer = (title, words, figures) => ({
  isParty: true,
  title,
  body: html`${lifter()} ${plates(figures.filter(Boolean))} ${words && html`<p class="lead">${words}</p>`}`,
});

function getCardioToday() {
  return Object.values(state.cardio)
    .filter(({ date }) => date === today())
    .reduce((sum, { min }) => sum + min, 0);
}

function workoutPage(session) {
  const { done, total, isEnough } = countSets(session);
  const kilos = getLiftedKilos(session);
  const lifted = session.ex
    .flatMap(({ sets }) => sets.filter((set) => set.done))
    .reduce((sum, { w, r }) => sum + (w || 0) * r, 0);
  const kcal = getWorkoutCalories(session);
  const minutes = Math.max(1, Math.round((session.last - session.start) / 60_000));
  const cardio = getCardioToday();
  const likeness = compareWeight(kilos);
  return cheer(
    isEnough ? 'Workout complete!' : 'You showed up!',
    [
      likeness && `You lifted ${likeness}.`,
      cardio > 0 && `And ${pluralize(cardio, 'minute')} of cardio.`,
      !isEnough && 'Some is a lot more than none.',
    ]
      .filter(Boolean)
      .join(' '),
    [
      [`${done}/${total}`, 'sets'],
      lifted > 0 && [formatWhole(lifted), `${session.unit} lifted`],
      kcal ? [formatWhole(kcal), 'calories'] : [minutes, minutes === 1 ? 'minute' : 'minutes'],
    ],
  );
}

function musclePage(session) {
  const muscles = getMusclesWorked(state.sessions, session, getProfile());
  return {
    title: `You worked ${pluralize(muscles.length, 'muscle group')}`,
    body: html`
      <div class="finish__panel">
        ${bodyMap(muscles)}
        <p class="finish__key small">
          <span class="muscle-key">Worked most</span>
          ${muscles.some(({ isMain }) => !isMain) && html`<span class="muscle-key muscle-key--second">Helped</span>`}
        </p>
        <h3>Sets in the last 7 days</h3>
        <ul class="finish__muscles">
          ${muscles
            .filter(({ isMain }) => isMain)
            .map(
              ({ name, week, goal }) => html`
                <li>
                  <span>${name}</span>${progressBar(week / goal)}
                  <b>${week >= goal ? 'Goal met' : `${formatNumber(week)} of ${formatNumber(goal)}`}</b>
                </li>
              `,
            )}
        </ul>
      </div>
    `,
  };
}

function gainLine({ id, isBest, kind, from, to }, unit) {
  const { name, timed } = EXERCISE_BY_ID[id];
  const what = kind === 'weight' ? unit : timed ? 'seconds' : 'reps in all';
  return html`
    <li>
      <span>${name}${isBest && html` <em>New best</em>`}</span>
      <b>${formatNumber(from)} to ${formatNumber(to)} ${what}</b>
    </li>
  `;
}

function describeStart({ first, compared }, session) {
  if (session.deload || session.easy) return 'An easier workout on purpose. That is how muscles catch up.';
  if (!compared)
    return `You have a starting point for ${pluralize(first, 'exercise')}. Next time you see here what went up.`;
  return 'You kept your level. Most weeks look like this, and they are what the next step is built on.';
}

const describeDay = () => {
  const steps = getSteps();
  const done = steps.filter(({ status }) => status === 'done').length;
  return getFinishedDays().has(today())
    ? `Day finished. That is ${pluralize(getCurrentStreak(), 'day')} in a row.`
    : `${done} of ${pluralize(steps.length, 'step')} done today. Finish them all and your streak grows.`;
};

/** More sets is more work, but only a best set says that somebody is stronger. */
function getTitle(gains) {
  if (gains.some(({ isBest }) => isBest)) return 'You got stronger';
  return gains.length ? 'More than last time' : 'Your progress';
}

function progressPage(session) {
  const news = compareWithLast(state.sessions, session);
  const { passed, next } = getMilestoneNews(state.sessions, session);
  const { goal, lifts } = getWeekLog();
  const kind = next && MILESTONE_KINDS[next.kind];
  return {
    title: getTitle(news.gains),
    body: html`
      <div class="finish__panel">
        ${passed.map(
          ({ kind: key, step }) =>
            html`<p class="finish__new">New milestone: <b>${MILESTONE_KINDS[key].name(step)}</b></p>`,
        )}
        ${
          news.gains.length
            ? html`<h3>Up since last time</h3>
                <ul class="finish__gains">
                  ${news.gains.slice(0, MOST_GAINS).map((gain) => gainLine(gain, session.unit))}
                </ul>
                ${
                  news.gains.length > MOST_GAINS &&
                  html`<p class="small">And ${news.gains.length - MOST_GAINS} more.</p>`
                }`
            : html`<p>${describeStart(news, session)}</p>`
        }
        ${
          goal.lifts > 0 &&
          html`<h3>Workout ${lifts.length} of ${Math.max(goal.lifts, lifts.length)} this week</h3>
            ${barbell(lifts.length, goal.lifts, { animate: 'last' })}`
        }
        ${
          next &&
          html`<h3>Next milestone: ${kind.name(next.next)}</h3>
            ${progressBar(next.share)}
            <p class="small">${kind.describe(next.count)} so far.</p>`
        }
      </div>
      <p>${describeDay()}</p>
    `,
  };
}

function cardioPage(entry) {
  const kcal = getCardioCalories(entry);
  const week = getCardioMinutesThisWeek();
  return cheer('Cardio done!', `${nameCardio(entry.type, entry.min)}. ${describeDay()}`, [
    [entry.min, entry.min === 1 ? 'minute' : 'minutes'],
    kcal && [formatWhole(kcal), 'calories'],
    [formatWhole(week), 'min this week'],
  ]);
}

function dayPage() {
  const done = getSteps().filter(({ status }) => status === 'done').length;
  const streak = getCurrentStreak();
  const total = getFinishedDays().size;
  const kcal = getCaloriesToday();
  return cheer('Day finished!', 'Every step on your list. This is how a habit is made.', [
    [done, done === 1 ? 'step done' : 'steps done'],
    [streak, streak === 1 ? 'day in a row' : 'days in a row'],
    kcal > 0 ? [formatWhole(kcal), 'calories'] : [total, total === 1 ? 'day in all' : 'days in all'],
  ]);
}

function getPages({ kind, id, entry }) {
  if (kind === 'cardio') return [cardioPage(entry)];
  if (kind === 'day') return getFinishedDays().has(today()) ? [dayPage()] : [];
  const session = state.sessions[id];
  if (session?.status !== 'done') return [];
  // A workout of only yoga stretched, and has no sets to count.
  const hasMuscles = getMusclesWorked(state.sessions, session, getProfile()).length > 0;
  return [workoutPage(session), hasMuscles && musclePage(session), progressPage(session)].filter(Boolean);
}

function show() {
  const { pages, index, nextLabel } = open;
  const { title, body, isParty } = pages[index];
  const isLast = index === pages.length - 1;
  openDialog(
    html`
      <div class="finish">
        ${isParty && fallingPlates()}
        ${
          pages.length > 1 &&
          html`<p class="finish__dots" role="img" aria-label="Page ${index + 1} of ${pages.length}">
            ${pages.map((_, i) => html`<i class="${i === index ? 'is-now' : ''}"></i>`)}
          </p>`
        }
        <div class="finish__main">
          <h2 id="dialog-title">${title}</h2>
          ${body}
        </div>
        <button
          type="button"
          class="button button--accent button--large button--wide"
          id="finish-next"
          data-action="${isLast ? 'finish:done' : 'finish:next'}"
        >
          ${isLast ? nextLabel : 'Continue'}
        </button>
        ${
          pages.length > 1 &&
          html`<button type="button" class="button button--link" data-action="finish:close">
            See every set
          </button>`
        }
      </div>
    `,
    { kind: 'full' },
  );
  $('#dialog').scrollTop = 0;
  $('#finish-next').focus({ preventScroll: true });
  if (isParty && !wantsStillness.matches) frame ||= requestAnimationFrame(animate);
}

/**
 * Shows what is waiting to be celebrated.
 * @param {string} nextLabel What the last button leads to.
 * @returns {boolean} Whether there was something.
 */
export function showFinish(nextLabel) {
  if (!getFinish()) return false;
  const finish = takeFinish();
  const pages = getPages(finish);
  if (!pages.length) return false;
  open = { pages, index: 0, nextLabel: finish.kind === 'day' ? 'Done for today' : nextLabel };
  show();
  chime();
  return true;
}

onActions({
  'finish:next'() {
    open.index++;
    show();
  },
  'finish:done'() {
    closeDialog();
    navigate('today');
  },
  'finish:close'() {
    closeDialog();
    navigate('summary');
  },
});
