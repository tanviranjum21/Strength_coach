import { addDays, mondayOf } from '../../domain/dates.js';
import { EXERCISE_BY_ID, MUSCLES } from '../../domain/exercises.js';
import { convertWeight } from '../../domain/loads.js';
import { getBestScore, getHistory } from '../../domain/progression.js';
import { countPlannedSets, countRecentSets, getFinishedSessions } from '../../domain/schedule.js';
import { getSetGoal } from '../../domain/targets.js';
import { getBodyUnit, getProfile, getWeightsOldestFirst, today } from '../../services/selectors.js';
import { remove, restore, state } from '../../services/store.js';
import { toCsv } from '../../services/csv.js';
import { caloriesProgress } from '../components/calories-used.js';
import { weekPicture } from '../components/week-picture.js';
import { segmented, selectOptions } from '../components/fields.js';
import { fold, foldLink } from '../components/fold.js';
import { describePractice } from '../../content/practice.js';
import { forgetCharts, mountLineChart } from '../components/line-chart.js';
import { onActions, onChanges } from '../events.js';
import { compareWeight } from '../../content/milestones.js';
import { getLiftedKilos } from '../../domain/milestones.js';
import { countYogaMinutes, isPelvic } from '../../domain/practice.js';
import { doesLift, doesYoga, getWeekGoal, getYogaDates, wantsKegels } from '../../domain/training.js';
import { getYogaMinutesThisWeek } from '../../services/practice.js';
import { getFinishedDays } from '../../services/steps.js';
import { getYogaDatesThisWeek } from '../../services/training.js';
import { figures } from '../components/plan-summary.js';
import { milestoneList } from '../components/milestones.js';
import {
  formatBodyWeight,
  formatDay,
  formatNumber,
  formatSets,
  formatShortDate,
  formatWhole,
  pluralize,
} from '../../content/format.js';
import { $, html } from '../html.js';
import { render, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const WEEKS_SHOWN = 8;
const MAX_BLOCKS = 6;
const RECENT_CARDIO = 10;
const RECENT_WEIGHTS = 6;
const PAGE_SIZE = 20;

const TABS = { strength: 'Strength', yoga: 'Yoga', body: 'Body', log: 'Log', plates: 'Plates' };
const LIFTING_TABS = ['strength', 'plates'];
const getTabs = (profile) =>
  Object.keys(TABS).filter((name) =>
    name === 'yoga' ? doesYoga(profile) : doesLift(profile) || !LIFTING_TABS.includes(name),
  );

let tab = null;
const getTab = (profile) => (getTabs(profile).includes(tab) ? tab : getTabs(profile)[0]);
let selectedLift = null;
let historyLimit = 10;

function getTrainedExercises(sessions) {
  const ids = sessions.flatMap((session) =>
    session.ex.filter((entry) => entry.sets.some((set) => set.done)).map((entry) => entry.id),
  );
  return [...new Set(ids)].filter((id) => EXERCISE_BY_ID[id]);
}

/** Starts on the exercise with the most history. */
function chooseLift(ids, unit) {
  if (ids.includes(selectedLift)) return selectedLift;
  const count = (id) => getHistory(state.sessions, id, unit).length;
  return ids.toSorted((a, b) => count(b) - count(a))[0] ?? null;
}

const emptyState = (profile) => html`
  <section class="hero">
    <div class="container hero__grid">
      <div class="hero__copy">
        <h1>Your progress starts with one ${doesLift(profile) ? 'workout' : 'session'}</h1>
        <p class="lead">
          ${doesLift(profile) ? 'Strength, body weight and weekly volume' : 'Yoga and body weight'} appear
          here as you log.
        </p>
        <button type="button" class="button button--accent button--large" data-action="go:today">
          Go to today
        </button>
      </div>
      ${weekPicture()}
    </div>
  </section>
`;

const daysHero = (total = getFinishedDays().size) => html`
  <section class="hero">
    <div class="container section">
      <h1>${pluralize(total, 'day')} finished</h1>
      <p class="lead"><a class="hero__link" href="#journey">See your path</a></p>
    </div>
  </section>
`;

function yogaProgressHero() {
  const minutes = countYogaMinutes(state.practice, '');
  return html`
    <section class="hero">
      <div class="container hero__grid">
        <div class="hero__copy">
          <h1>${minutes ? `${pluralize(minutes, 'minute')} of yoga` : 'Your progress'}</h1>
          <p class="lead">
            Over ${pluralize(getYogaDates(state.practice).length, 'day')}, one breath at a time.
          </p>
        </div>
        ${weekPicture()}
      </div>
    </section>
  `;
}

function progressHero(sessions) {
  const kilos = sessions.reduce((total, session) => total + getLiftedKilos(session), 0);
  const likeness = compareWeight(kilos);
  return html`
    <section class="hero">
      <div class="container hero__grid">
        <div class="hero__copy">
          <h1>${likeness ? `You have lifted ${likeness}` : 'Your progress'}</h1>
          <p class="lead">
            ${kilos > 0 && `${formatWhole(kilos)} kg over `}${pluralize(sessions.length, 'workout')}${kilos > 0 ? ', one rep at a time.' : ' logged.'}
          </p>
        </div>
        ${weekPicture()}
      </div>
    </section>
  `;
}

const strengthChart = (ids) => html`
  <div>
    <div class="cluster cluster--apart">
      <h2>Strength</h2>
      ${
        ids.length > 0 &&
        html`
          <select class="input--auto" id="lift" data-change="progress:lift" aria-label="Exercise">
            ${selectOptions(
              ids.map((id) => ({ value: id, label: EXERCISE_BY_ID[id].name })),
              selectedLift,
            )}
          </select>
        `
      }
    </div>
    ${ids.length ? html`<div id="lift-chart"></div>` : html`<p>Finish a workout to see your strength here.</p>`}
  </div>
`;

/** @param {string[]} dates One for each workout or session. */
function weeklyBars(title, noun, dates) {
  const thisMonday = mondayOf(today());
  const weeks = Array.from({ length: WEEKS_SHOWN }, (_, i) => {
    const monday = addDays(thisMonday, -7 * (WEEKS_SHOWN - 1 - i));
    const nextMonday = addDays(monday, 7);
    const count = dates.filter((date) => date >= monday && date < nextMonday).length;
    return { monday, count };
  });
  return html`
    <div>
      <h2>${title}</h2>
      <ol class="week-bars">
        ${weeks.map(
          ({ monday, count }) => html`
            <li>
              <b>${count || ''}</b>
              ${Array.from({ length: Math.min(count, MAX_BLOCKS) }, () => html`<i></i>`)}
              <span>${formatShortDate(monday)}</span>
            </li>
          `,
        )}
      </ol>
      <p class="small muted">Weeks start on Monday. ${pluralize(dates.length, noun)} in total.</p>
    </div>
  `;
}

function muscleBars(profile) {
  const done = countRecentSets(state.sessions);
  const planned = countPlannedSets(profile);
  const goal = getSetGoal(profile);
  const scale = Math.max(12, ...Object.values(done));
  const toPercent = (sets) => (sets / scale) * 100;
  return fold({
    id: 'muscles',
    title: 'Sets per muscle',
    note: 'Last 7 days',
    body: html`
      <ul class="muscle-bars">
        ${MUSCLES.map(
          (muscle) => html`
            <li>
              <span>${muscle}</span>
              <div class="progress">
                <i style="width:${toPercent(done[muscle])}%"></i>
                <u style="left:${toPercent(Math.min(goal, planned[muscle] || goal))}%"></u>
              </div>
              <b>${formatNumber(done[muscle])}</b>
            </li>
          `,
        )}
      </ul>
      <p class="small muted">
        The line is your weekly target for that muscle. Muscles that only assist count as half a set.
      </p>
    `,
  });
}

const weightChart = (hasWeights) => html`
  <div>
    <h2>Body weight</h2>
    ${
      hasWeights
        ? html`<div id="weight-chart"></div>`
        : html`<p>Log your weight on the Today tab, ideally in the morning, two or three times a week.</p>`
    }
    <p class="small muted">
      ${
        getProfile().focus === 'fat'
          ? 'A steady loss is 0.5 to 1 kg a week, about 1 to 2 lb. One heavy day means nothing, so look at the line.'
          : 'To build muscle with little fat, aim to gain about 0.25% to 0.5% of body weight a week. If you are new to lifting, you can build muscle at a steady weight.'
      }
    </p>
  </div>
`;

const deleteButton = (key) => html`
  <button type="button" class="button button--link" data-action="progress:delete" data-key="${key}">
    Delete
  </button>
`;

const historyItem = (session) => html`
  <li>
    <details>
      <summary>${session.name}, ${formatDay(session.date)}${session.deload && ' (lighter)'}</summary>
      ${session.ex
        .filter((entry) => EXERCISE_BY_ID[entry.id] && entry.sets.some((set) => set.done))
        .map((entry) => {
          const exercise = EXERCISE_BY_ID[entry.id];
          return html`
            <div class="cluster cluster--apart">
              <span>${exercise.name}</span>
              <span class="muted">${formatSets(entry, exercise, session.unit)}</span>
            </div>
          `;
        })}
      ${session.note && html`<p>${session.note}</p>`}
      <div class="cluster">
        <button type="button" class="button button--link" data-action="workout:edit" data-id="${session.id}">
          Edit
        </button>
        ${deleteButton(`sessions/${session.id}`)}
      </div>
    </details>
  </li>
`;

const workoutHistory = (sessions) => html`
  <div>
    <div class="cluster cluster--apart">
      <h2>Workout history</h2>
      ${sessions.length > 0 && html`<button type="button" class="button" data-action="progress:copy">Copy as CSV</button>`}
    </div>
    <ul class="list">
      ${sessions.length ? sessions.slice(0, historyLimit).map(historyItem) : html`<li>No workouts yet.</li>`}
    </ul>
    ${
      sessions.length > historyLimit &&
      html`<button type="button" class="button" data-action="progress:more">Show older</button>`
    }
  </div>
`;

const recentList = ({ id, title, entries, total, collection, describe }) =>
  fold({
    id: `recent-${id ?? collection}`,
    title,
    note: total ? `${total} logged` : 'Nothing yet',
    body: html`<ul class="list">
      ${
        entries.length
          ? entries.map(
              ([id, entry]) => html`
                <li class="cluster cluster--apart">
                  <span
                    >${describe(entry)}<br /><span class="small muted">${formatDay(entry.date)}</span></span
                  >
                  ${deleteButton(`${collection}/${id}`)}
                </li>
              `,
            )
          : html`<li>Nothing logged yet.</li>`
      }
    </ul>`,
  });

const newestFirst = (collection) =>
  Object.entries(collection).sort(([, a], [, b]) => b.date.localeCompare(a.date));

function practiceList(title, id, isIncluded) {
  const entries = newestFirst(state.practice).filter(([, entry]) => isIncluded(entry));
  return recentList({
    id,
    title,
    entries: entries.slice(0, RECENT_CARDIO),
    total: entries.length,
    collection: 'practice',
    describe: (entry) => `${describePractice(entry)}, ${formatNumber(entry.min)} min`,
  });
}

/** What each tab shows. One tab at a time keeps the screen short. */
const PANELS = {
  strength: ({ profile, sessions, ids }) => html`
    <section class="container section split">
      ${strengthChart(ids)}${weeklyBars(
        'Workouts a week',
        'workout',
        sessions.map(({ date }) => date),
      )}
    </section>
    <div class="container folds">${muscleBars(profile)}</div>
  `,
  yoga: ({ profile }) => {
    const goal = getWeekGoal(profile).yoga;
    const week = getYogaDatesThisWeek().length;
    return html`
      <section class="container section">
        ${figures([
          [goal ? `${week} of ${goal}` : week, 'days with yoga this week'],
          [getYogaMinutesThisWeek(), 'minutes this week'],
        ])}
        ${weeklyBars('Days with yoga', 'day', getYogaDates(state.practice))}
      </section>
      <div class="container folds">${practiceList('Yoga sessions', 'yoga', (entry) => !isPelvic(entry))}</div>
    `;
  },
  body: () => {
    const weights = newestFirst(state.weights);
    return html`
      ${
        !getProfile().hideScales &&
        html`<section class="container section">${weightChart(weights.length > 0)}</section>`
      }
      <div class="container folds">
        ${foldLink({ href: '#health', title: 'Health readings', note: 'Blood pressure and sugar' })}
        ${foldLink({ href: '#report', title: 'Report for my GP', note: 'Print or save' })}
      </div>
    `;
  },
  log: ({ profile, sessions }) => {
    const cardio = newestFirst(state.cardio);
    const weights = newestFirst(state.weights);
    return html`
      ${(doesLift(profile) || sessions.length > 0) && html`<section class="container section">${workoutHistory(sessions)}</section>`}
      <div class="container folds">
        ${practiceList('Yoga', 'yoga', (entry) => !isPelvic(entry))}
        ${wantsKegels(profile, state.practice) && practiceList('Kegels', 'kegels', isPelvic)}
        ${recentList({
          title: 'Cardio',
          entries: cardio.slice(0, RECENT_CARDIO),
          total: cardio.length,
          collection: 'cardio',
          describe: ({ type, min, hard }) => `${type}, ${formatNumber(min)} min${hard ? ', hard' : ''}`,
        })}
        ${recentList({
          title: 'Weigh-ins',
          entries: weights.slice(0, RECENT_WEIGHTS),
          total: weights.length,
          collection: 'weights',
          describe: ({ w, unit }) => formatBodyWeight({ w, unit }, getBodyUnit()),
        })}
      </div>
    `;
  },
  plates: () => html`
    <section class="container section">
      <h2>Plates you have earned</h2>
      ${milestoneList()}
    </section>
  `,
};

export const progressView = {
  render() {
    forgetCharts();
    const profile = getProfile();
    const sessions = getFinishedSessions(state.sessions);
    const hasLog = ['cardio', 'weights', 'practice'].some((name) => Object.keys(state[name]).length);
    if (!sessions.length && !hasLog) return emptyState(profile);
    const ids = getTrainedExercises(sessions);
    selectedLift = chooseLift(ids, profile.unit);
    return html`
      ${doesLift(profile) ? progressHero(sessions) : doesYoga(profile) ? yogaProgressHero() : daysHero()}
      ${caloriesProgress()}
      <div class="container tabs-row">
        ${segmented({
          id: 'progress-tab',
          action: 'progress:tab',
          options: getTabs(profile).map((value) => ({ value, label: TABS[value] })),
          selected: getTab(profile),
          label: 'Kind of progress',
          isTabs: true,
        })}
      </div>
      ${PANELS[getTab(profile)]({ profile, sessions, ids })}
    `;
  },
  mount() {
    const { unit } = getProfile();
    const liftChart = $('#lift-chart');
    if (liftChart) {
      const exercise = EXERCISE_BY_ID[selectedLift];
      const describeSet = (set) => (exercise.load ? `${formatNumber(set.w || 0)}×${set.r}` : set.r);
      mountLineChart(liftChart, {
        points: getHistory(state.sessions, selectedLift, unit)
          .reverse()
          .map((entry) => ({
            date: entry.date,
            value: getBestScore(entry, exercise),
            detail: entry.sets.map(describeSet).join(', '),
          })),
        unit: exercise.load ? unit : exercise.timed ? 's' : 'reps',
        caption: exercise.load ? 'Estimated one-rep max, from your best set each time' : 'Best set each time',
      });
    }
    const bodyUnit = getBodyUnit();
    const chartUnit = bodyUnit === 'st' ? 'lb' : bodyUnit;
    const weightContainer = $('#weight-chart');
    if (weightContainer) {
      mountLineChart(weightContainer, {
        points: getWeightsOldestFirst().map((entry) => ({
          date: entry.date,
          // Stones are plotted in pounds, and written out in full.
          value: convertWeight(entry.w, entry.unit, chartUnit),
        })),
        unit: bodyUnit === 'st' ? '' : bodyUnit,
        format: ([value]) =>
          bodyUnit === 'st' ? formatBodyWeight({ w: value, unit: 'lb' }, 'st') : formatNumber(value),
        caption: `Morning weight is the steadiest${bodyUnit === 'st' ? '. The chart is in pounds.' : ''}`,
      });
    }
  },
};

onChanges({
  'progress:lift'(select) {
    selectedLift = select.value;
    render();
  },
});

onActions({
  'progress:tab'({ id, dataset }) {
    tab = dataset.value;
    renderInPlace(id);
  },
  'progress:more'() {
    historyLimit += PAGE_SIZE;
    render();
  },
  'progress:delete'({ dataset: { key } }) {
    const [collection, id] = key.split('/');
    const value = state[collection][id];
    remove(key);
    render();
    showToast('Deleted.', () => {
      restore(key, value);
      render();
    });
  },
  async 'progress:copy'() {
    try {
      await navigator.clipboard.writeText(toCsv(state.sessions));
      showToast('Copied. Paste it into a spreadsheet.');
    } catch {
      showToast('Your browser blocked copying.');
    }
  },
});
