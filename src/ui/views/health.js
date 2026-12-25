/** Blood pressure and blood sugar, beside the training that may be moving them. */
import { formatDay, formatNumber, pluralize } from '../../content/format.js';
import {
  HOW_TO_MEASURE,
  READING_TYPES,
  SUGAR_TIMES,
  SUGAR_UNITS,
  formatPressure,
  formatReading,
} from '../../content/readings.js';
import { compareDays, getDailyAverages, getReadings, isWorthShowing } from '../../domain/readings.js';
import { getFinishedSessions } from '../../domain/schedule.js';
import {
  deleteAllReadings,
  deleteReading,
  getLatest,
  getLatestToday,
  getUsefulTypes,
} from '../../services/readings.js';
import { getProfile } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { segmented } from '../components/fields.js';
import { checkList } from '../components/health.js';
import { forgetCharts, mountLineChart } from '../components/line-chart.js';
import { readingAdvice, readingForm, toUnit } from '../components/readings.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { render, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const toOptions = (record) => Object.entries(record).map(([value, label]) => ({ value, label }));
const PAGE_SIZE = 10;

let chosenType = null;
let chosenTime = null;
let listLimit = PAGE_SIZE;

const getType = () => chosenType ?? getUsefulTypes(getProfile())[0] ?? (getLatest('glu') ? 'glu' : 'bp');

/** Before breakfast and after a meal are not comparable, so each time of day has its own chart. */
function getTimes(readings) {
  const count = (when) => readings.filter((reading) => reading.when === when).length;
  return Object.keys(SUGAR_TIMES)
    .filter(count)
    .toSorted((a, b) => count(b) - count(a));
}

function getChart() {
  const type = getType();
  const readings = getReadings(state.readings, type);
  if (!readings.length) return null;
  if (type === 'bp') {
    return {
      type,
      days: getDailyAverages(readings, ({ sys, dia }) => [sys, dia]),
      unit: 'mmHg',
      names: ['Upper', 'Lower'],
      format: formatPressure,
    };
  }
  const times = getTimes(readings);
  const when = times.includes(chosenTime) ? chosenTime : times[0];
  const { unit } = readings.at(-1);
  const chosen = readings.filter((reading) => reading.when === when);
  return {
    type,
    when,
    times,
    days: getDailyAverages(chosen, (reading) => [toUnit(reading, unit)]),
    unit: SUGAR_UNITS[unit],
    format: ([value]) => formatNumber(value),
  };
}

const getWorkoutDates = (days) => {
  const dates = getFinishedSessions(state.sessions).map(({ date }) => date);
  return [...new Set(dates)].filter((date) => date >= days[0].date && date <= days.at(-1).date);
};

const getWorkoutName = (date) =>
  getFinishedSessions(state.sessions).find((session) => session.date === date)?.name;

function comparison({ days, unit, format }) {
  const compared = compareDays(days);
  if (!compared) {
    return html`<p>Log readings on six different days to compare your first ones with your latest.</p>`;
  }
  const { count, before, after } = compared;
  const workouts = getWorkoutDates(days).length;
  return html`
    <p class="lead">
      Your first ${count} days averaged ${format(before)}, and your latest ${count} average
      <b>${format(after)} ${unit}</b>.
      ${workouts > 0 && `You trained on ${pluralize(workouts, 'day')} in between.`}
    </p>
    <p class="small muted">
      Medicine, sleep, food and stress move these numbers too, so do not change a dose on your own.
    </p>
  `;
}

const results = (chart) => html`
  <div>
    <h2>${READING_TYPES[chart.type]} and training</h2>
    ${
      chart.times?.length > 1 &&
      segmented({
        id: 'sugar-time',
        action: 'health:time',
        options: toOptions(SUGAR_TIMES).filter(({ value }) => chart.times.includes(value)),
        selected: chart.when,
        label: 'Time of day',
      })
    }
    <div id="reading-chart"></div>
    ${comparison(chart)}
    <a class="button" href="#report">Make a report for my GP</a>
    ${
      chart.type === 'bp' &&
      isWorthShowing(chart.days, getProfile()) &&
      html`
        <div class="panel">
          <h3>Show these to your GP</h3>
          <p>
            Your latest days average 135 over 85 or higher, which counts as high at home. If your GP says you
            have high blood pressure, add it in
            <a href="#setup">Change my setup</a> and your plan will adapt.
          </p>
        </div>
      `
    }
  </div>
`;

const emptyResults = (type) => html`
  <div>
    <h2>${READING_TYPES[type]} and training</h2>
    <p>Your chart appears here after two days of readings, with a mark for every workout.</p>
  </div>
`;

function readingList(type) {
  const entries = Object.entries(state.readings)
    .filter(([, reading]) => reading.type === type)
    .sort(([, a], [, b]) => b.at - a.at);
  if (!entries.length) return null;
  return html`
    <section class="container section">
      <h2>All readings</h2>
      <ul class="list">
        ${entries.slice(0, listLimit).map(
          ([id, reading]) => html`
            <li class="cluster cluster--apart">
              <span>
                <b>${formatReading(reading)}</b><br />
                <span class="small muted">
                  ${formatDay(reading.date)}${type === 'glu' && `, ${SUGAR_TIMES[reading.when].toLowerCase()}`}
                </span>
              </span>
              <button
                type="button"
                class="button button--link"
                data-action="health:delete"
                data-value="${id}"
              >
                Delete
              </button>
            </li>
          `,
        )}
      </ul>
      ${entries.length > listLimit && html`<button type="button" class="button" data-action="health:more">Show older</button>`}
      <details>
        <summary>Stop keeping my readings</summary>
        <p>
          This deletes every blood pressure and blood sugar reading, here and in your account. It cannot be
          undone.
        </p>
        <button type="button" class="button" data-action="health:delete-all">Delete all my readings</button>
      </details>
    </section>
  `;
}

export const healthView = {
  tab: 'progress',
  render() {
    forgetCharts();
    const type = getType();
    const chart = getChart();
    const latest = getLatestToday(type);
    return html`
      <section class="hero">
        <div class="container section">
          <h1>Health readings</h1>
          <p class="lead">The numbers your GP asks about, beside your training.</p>
          ${segmented({
            id: 'reading-type',
            action: 'health:type',
            options: toOptions(READING_TYPES),
            selected: type,
            label: 'Reading',
          })}
        </div>
      </section>
      <section class="container section split">
        <div>
          <h2>Add a reading</h2>
          ${readingForm(type)} ${latest && readingAdvice(latest)}
          ${
            type === 'bp' &&
            html`
              <details>
                <summary>How to get a true reading</summary>
                ${checkList(HOW_TO_MEASURE)}
              </details>
            `
          }
          <p class="small muted">General guidance, not medical advice. Your GP’s limits come first.</p>
        </div>
        ${chart ? results(chart) : emptyResults(type)}
      </section>
      ${readingList(type)}
    `;
  },
  mount() {
    const chart = getChart();
    if (!chart) return;
    const workouts = getWorkoutDates(chart.days);
    mountLineChart($('#reading-chart'), {
      points: chart.days.map((day) => ({ ...day, detail: getWorkoutName(day.date) })),
      unit: chart.unit,
      names: chart.names,
      format: chart.format,
      workouts,
      detailLabel: 'Workout',
      caption: `Average for each day.${workouts.length ? ' Each mark underneath is a workout.' : ''}`,
    });
  },
};

onActions({
  'health:type'({ id, dataset }) {
    chosenType = dataset.value;
    listLimit = PAGE_SIZE;
    renderInPlace(id);
  },
  'health:time'({ id, dataset }) {
    chosenTime = dataset.value;
    renderInPlace(id);
  },
  'health:more'() {
    listLimit += PAGE_SIZE;
    renderInPlace();
  },
  'health:delete'({ dataset }) {
    const undo = deleteReading(dataset.value);
    renderInPlace();
    showToast('Reading deleted.', () => {
      undo();
      renderInPlace();
    });
  },
  'health:delete-all'() {
    deleteAllReadings();
    render();
    window.scrollTo(0, 0);
    showToast('All your readings are deleted.');
  },
});
