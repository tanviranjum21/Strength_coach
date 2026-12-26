/** One page for a doctor's appointment. It is made in the browser and goes nowhere by itself. */
import { CONDITIONS } from '../../content/conditions.js';
import { SORE_NAMES } from '../../content/check-in.js';
import { formatDay, formatList, formatNumber, formatShortDate, pluralize } from '../../content/format.js';
import { SUGAR_TIMES, SUGAR_UNITS, formatPressure, formatReading } from '../../content/readings.js';
import { needsGentlePlan } from '../../domain/health.js';
import { SUGAR_LIMITS, convertSugar } from '../../domain/readings.js';
import { REPORT_WEEKS, buildReport } from '../../domain/report.js';
import { doesLift } from '../../domain/training.js';
import { getCardioGoal } from '../../domain/targets.js';
import { getDraft, setDraft } from '../../services/drafts.js';
import { getName, getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { segmented } from '../components/fields.js';
import { getConditions } from '../components/health.js';
import { drawStaticChart } from '../components/line-chart.js';
import { onActions, onChanges, onInputs } from '../events.js';
import { $, html } from '../html.js';
import { renderInPlace } from '../router.js';

const QUESTIONS_DRAFT = 'report-questions';
const MAX_QUESTIONS_LENGTH = 400;
const PAPER_WIDTH = 680;

let weeks = 12;
let showsReadings = false;

const getReport = () => buildReport(state, weeks, today());

const row = (label, value) => html`
  <div>
    <dt>${label}</dt>
    <dd>${value}</dd>
  </div>
`;

function describeWorkouts({ workouts }, profile) {
  if (!workouts.count) return 'None logged';
  const length = workouts.minutes ? `, usually ${workouts.minutes} minutes` : '';
  return `${workouts.count} in total, ${formatNumber(workouts.perWeek)} a week (plan: ${profile.days})${length}`;
}

function describeWeight({ first, last, unit, since }) {
  const change = last - first;
  if (Math.abs(change) < 0.05)
    return `${formatNumber(last)} ${unit}, no change since ${formatShortDate(since)}`;
  return `${formatNumber(last)} ${unit}, ${change > 0 ? 'up' : 'down'} ${formatNumber(Math.abs(change))} since ${formatShortDate(since)}`;
}

const unitOf = (exercise, unit) => (exercise.load ? unit : exercise.timed ? 's' : 'reps');

const training = (report, profile) => html`
  <section>
    <h3>Training</h3>
    <dl class="report__facts">
      ${doesLift(profile) && row('Strength workouts', describeWorkouts(report, profile))}
      ${report.yoga.count > 0 && row('Yoga', `${pluralize(report.yoga.count, 'session')}, about ${Math.round(report.yoga.minutesPerWeek)} minutes a week`)}
      ${doesLift(profile) && row('Kind of lifting', needsGentlePlan(profile) ? 'Lighter weights, 10 to 15 reps or more, long rests, no long holds' : 'Moderate weights, mostly 6 to 15 reps, stopping a few reps early')}
      ${row('Cardio', `${Math.round(report.cardioPerWeek)} minutes a week logged, with hard minutes counted twice (goal now: ${getCardioGoal(profile)})`)}
      ${report.weight && row('Body weight', describeWeight(report.weight))}
      ${
        report.gains.length > 0 &&
        row(
          'Strength gained',
          report.gains
            .slice(0, 3)
            .map(
              ({ exercise, first, latest }) =>
                `${exercise.name} ${formatNumber(first)} to ${formatNumber(latest)} ${unitOf(exercise, profile.unit)}`,
            )
            .join('; '),
        )
      }
      ${
        report.soreness.length > 0 &&
        row(
          'Sore before training',
          formatList(
            report.soreness
              .slice(0, 3)
              .map(([area, count]) => `${SORE_NAMES[area]} (${pluralize(count, 'time')})`),
          ),
        )
      }
    </dl>
  </section>
`;

function pressureSection({ pressure }) {
  if (!pressure) return null;
  const { comparison } = pressure;
  return html`
    <section>
      <h3>Blood pressure at home</h3>
      <dl class="report__facts">
        ${row('Average', html`<b>${formatPressure(pressure.average)} mmHg</b> over ${pluralize(pressure.days.length, 'day')}, ${pluralize(pressure.count, 'reading')}`)}
        ${comparison && row('Change', `First ${comparison.count} days ${formatPressure(comparison.before)}, latest ${comparison.count} days ${formatPressure(comparison.after)}`)}
        ${row('Range', `Upper ${pressure.upper.join(' to ')}, lower ${pressure.lower.join(' to ')}`)}
        ${row('At 160/100 or higher', pluralize(pressure.high, 'reading'))}
      </dl>
      ${
        pressure.days.length > 1 &&
        html`
          <svg
            class="report__chart no-print"
            id="report-chart"
            role="img"
            aria-label="Blood pressure for each day"
          ></svg>
          <svg
            class="report__chart report__chart--paper"
            id="report-chart-paper"
            role="img"
            aria-label="Blood pressure for each day"
          ></svg>
          <p class="small muted">Average for each day. Each mark underneath is a strength workout.</p>
        `
      }
    </section>
  `;
}

function sugarSection({ sugar }) {
  if (!sugar) return null;
  const unit = SUGAR_UNITS[sugar.unit];
  const limit = (mmol) => `${formatNumber(convertSugar(mmol, 'mmol', sugar.unit))} ${unit}`;
  return html`
    <section>
      <h3>Blood sugar at home</h3>
      <dl class="report__facts">
        ${sugar.times.map(({ when, count, average, range }) =>
          row(
            SUGAR_TIMES[when],
            html`<b>${formatNumber(average)} ${unit}</b> average, ${range.map(formatNumber).join(' to ')},
              ${pluralize(count, 'reading')}`,
          ),
        )}
        ${row(`Below ${limit(SUGAR_LIMITS.low)}`, pluralize(sugar.low, 'reading'))}
        ${row(`At ${limit(SUGAR_LIMITS.easy)} or higher`, pluralize(sugar.high, 'reading'))}
      </dl>
    </section>
  `;
}

/** So a doctor can correct the limits the app works with. */
function limitsSection(report, profile) {
  const conditions = getConditions(profile);
  const usesPressure = report.pressure || conditions.some((key) => ['bp', 'heart'].includes(key));
  const usesSugar = report.sugar || conditions.includes('t2');
  if (!usesPressure && !usesSugar) return null;
  return html`
    <section>
      <h3>Limits the app uses</h3>
      <p>
        ${usesPressure && 'No lifting at 160/100 mmHg or higher. '}
        ${usesSugar && 'No training with blood sugar below 4 mmol/L or at 16.7 or higher, and lighter training from 13. '}
        Should mine be different?
      </p>
    </section>
  `;
}

const allReadings = ({ readings }) => html`
  <section class="report__readings">
    <h3>Every reading</h3>
    <ul>
      ${readings.map(
        (reading) => html`
          <li>
            ${formatDay(reading.date)}:
            <b>${formatReading(reading)}</b
            >${reading.type === 'glu' && ` ${SUGAR_TIMES[reading.when].toLowerCase()}`}
          </li>
        `,
      )}
    </ul>
  </section>
`;

function sheet(report, profile) {
  const conditions = getConditions(profile).map((key) => CONDITIONS[key].name);
  const questions = getDraft(QUESTIONS_DRAFT) ?? '';
  return html`
    <article class="report" id="report">
      <header>
        <h2>${getName() ? `Training and health summary for ${getName()}` : 'Training and health summary'}</h2>
        <p>
          ${formatDay(report.from)} to ${formatDay(report.to)} ${report.to.slice(0, 4)}. Logged by the patient
          in Strength Coach and not checked by a clinician.
        </p>
      </header>
      ${
        profile.check?.sym === 'yes' &&
        html`
          <p class="report__alert">
            <b
              >Reported chest pain, fainting, or breathlessness at rest or with light effort in the last
              month.</b
            >
            Workouts are on hold until a doctor has cleared it.
          </p>
        `
      }
      <p>
        <b>Conditions reported:</b>
        ${conditions.length ? formatList(conditions.map((name) => name.toLowerCase())) : 'none'}
      </p>
      ${pressureSection(report)} ${sugarSection(report)} ${training(report, profile)}
      ${limitsSection(report, profile)}
      <section id="report-questions" ${questions ? '' : 'hidden'}>
        <h3>What I want to ask</h3>
        <p class="report__questions">${questions}</p>
      </section>
      ${showsReadings && report.readings.length > 0 && allReadings(report)}
    </article>
  `;
}

const controls = (report) => html`
  <section class="hero no-print">
    <div class="container section">
      <h1>Report for my GP</h1>
      <p class="lead">One page to print or save as a PDF. It is made on this device and sent to nobody.</p>
      ${segmented({
        id: 'report-weeks',
        action: 'report:weeks',
        options: REPORT_WEEKS.map((value) => ({
          value,
          label: value === 26 ? '6 months' : `${value} weeks`,
        })),
        selected: weeks,
        label: 'Time covered',
      })}
    </div>
  </section>
  ${
    report &&
    html`
      <section class="container section no-print report-options">
        <label class="field">
          What do you want to ask? (optional)
          <textarea
            id="report-question-text"
            rows="3"
            maxlength="${MAX_QUESTIONS_LENGTH}"
            placeholder="Can I lift heavier now?"
            data-input="report:questions"
          >
${getDraft(QUESTIONS_DRAFT) ?? ''}</textarea>
        </label>
        ${
          report.readings.length > 0 &&
          html`
            <label class="consent">
              <input
                type="checkbox"
                id="report-all"
                data-change="report:readings"
                ${showsReadings ? 'checked' : ''}
              />
              <span>Add every reading on an extra page</span>
            </label>
          `
        }
        <button type="button" class="button button--primary button--large" data-action="report:print">
          Print or save as PDF
        </button>
        <p class="small muted">To send it, choose “Save as PDF” in the print window, then share the file.</p>
      </section>
    `
  }
`;

export const reportView = {
  tab: 'progress',
  render() {
    const report = getReport();
    return html`
      ${controls(report)}
      <section class="container section report-page">
        ${
          report
            ? sheet(report, getProfile())
            : html`
                <h2>Nothing logged in this time yet</h2>
                <p>Finish a workout or log a reading, and your report fills itself in.</p>
                <a class="button button--primary" href="#today">Go to Today</a>
              `
        }
      </section>
    `;
  },
  mount() {
    if (!$('#report-chart')) return;
    const { pressure, workouts } = getReport();
    const { days } = pressure;
    const chart = {
      points: days,
      names: ['Upper', 'Lower'],
      workouts: workouts.dates.filter((date) => date >= days[0].date && date <= days.at(-1).date),
    };
    drawStaticChart($('#report-chart'), chart);
    drawStaticChart($('#report-chart-paper'), chart, PAPER_WIDTH);
  },
};

onActions({
  'report:weeks'({ id, dataset }) {
    weeks = Number(dataset.value);
    renderInPlace(id);
  },
  'report:print'() {
    // Browsers offer the title as the file name.
    const { title } = document;
    document.title = `Strength Coach report ${today()}`;
    window.print();
    document.title = title;
  },
});

onChanges({
  'report:readings'(checkbox) {
    showsReadings = checkbox.checked;
    renderInPlace(checkbox.id);
  },
});

onInputs({
  'report:questions'({ value }) {
    const text = value.slice(0, MAX_QUESTIONS_LENGTH);
    setDraft(QUESTIONS_DRAFT, text);
    $('#report-questions').hidden = !text.trim();
    $('.report__questions').textContent = text;
  },
});
