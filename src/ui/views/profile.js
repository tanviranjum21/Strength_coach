import { EQUIPMENT_SUMMARY, GOALS, LEVELS } from '../../content/options.js';
import { convertWeight } from '../../domain/loads.js';
import { getTopGains } from '../../domain/progression.js';
import { getFinishedSessions } from '../../domain/schedule.js';
import { getWeeksInARow, getWorkoutStreak } from '../../domain/streak.js';
import { TRAINING_TEXT, describeWeek } from '../../content/training.js';
import { doesLift, getTrainedDays, getYogaDates, wantsKegels } from '../../domain/training.js';
import { account } from '../../services/account.js';
import { getNextSteps } from '../../services/coach-notes.js';
import {
  getBodyUnit,
  getCardioMinutesThisWeek,
  getName,
  getProfile,
  getWeightsOldestFirst,
} from '../../services/selectors.js';
import { state, userId } from '../../services/store.js';
import { getWeekLog } from '../../services/training.js';
import { progressBar } from '../components/fields.js';
import { fold } from '../components/fold.js';
import { describeConditions } from '../components/health.js';
import { trainingChoice } from '../components/training-choice.js';
import { nameForm } from '../components/name-form.js';
import { figures } from '../components/plan-summary.js';
import { formatBodyWeight, formatDay, formatNumber, pluralize } from '../../content/format.js';
import { html } from '../html.js';

const MILESTONES = [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000];

function getHeadline(profile) {
  const { goal, dates } = getWeekLog();
  const trained = getTrainedDays(state);
  if (!trained.size)
    return `Your first ${doesLift(profile) ? 'workout' : 'session'} is the hardest one to start. Everything after builds on it.`;
  if (dates.length >= goal.total) return 'You hit your plan this week. Well done.';
  const weeks = getWeeksInARow(trained);
  if (weeks > 1) return `You have trained ${weeks} weeks in a row. Keep it going.`;
  return `${pluralize(trained.size, 'training day')} since ${formatDay([...trained].sort()[0])}.`;
}

const nextSteps = () => html`
  <section class="container section">
    <h2>Your next steps</h2>
    <ul class="list">
      ${getNextSteps().map(
        ({ title, detail, action, value, label }, i) => html`
          <li class="step">
            <div>
              <h3>${title}</h3>
              <p class="muted">${detail}</p>
            </div>
            ${
              action &&
              html`
                <button
                  type="button"
                  class="button ${i === 0 ? 'button--primary' : ''}"
                  data-action="${action}"
                  data-value="${value}"
                  aria-label="${label}: ${title}"
                >
                  ${label}
                </button>
              `
            }
          </li>
        `,
      )}
    </ul>
  </section>
`;

function totals(sessions, profile) {
  const { goal, dates } = getWeekLog();
  const kind = doesLift(profile) ? 'workout' : 'yoga session';
  const count = doesLift(profile) ? sessions.length : getYogaDates(state.practice).length;
  const next = MILESTONES.find((milestone) => milestone > count) || count + 100;
  return html`
    <section class="container section">
      <h2>Your progress so far</h2>
      ${figures([
        [count, `${kind}${count === 1 ? '' : 's'}`],
        [`${dates.length} of ${goal.total}`, 'done this week'],
        [getWorkoutStreak(getTrainedDays(state), profile.rem), 'training streak'],
        [getCardioMinutesThisWeek(), 'cardio minutes this week'],
      ])}
      <div class="milestone">
        <div class="cluster cluster--apart">
          <b>Next milestone: ${pluralize(next, kind)}</b>
          <span class="muted">${next - count} to go</span>
        </div>
        ${progressBar(count / next)}
      </div>
    </section>
  `;
}

function gainsList(sessions, { unit }) {
  const gains = getTopGains(state.sessions, unit);
  const largest = Math.max(0.01, ...gains.map(({ gain }) => gain));
  const unitOf = (exercise) => (exercise.load ? unit : exercise.timed ? 's' : 'reps');
  return fold({
    id: 'gains',
    title: 'Where you got stronger',
    note: gains.length ? `Up in ${pluralize(gains.length, 'exercise')}` : 'Nothing yet',
    body: html`
      ${gains.map(
        ({ exercise, first, latest, gain }) => html`
          <div class="gain">
            <div class="cluster cluster--apart">
              <b>${exercise.name}</b>
              <span>
                ${formatNumber(first)} to ${formatNumber(latest)} ${unitOf(exercise)}, up
                ${Math.max(1, Math.round(gain * 100))}%
              </span>
            </div>
            ${progressBar(gain / largest)}
          </div>
        `,
      )}
      <p class="${gains.length ? 'small muted' : ''}">
        ${
          gains.length
            ? 'First session against latest. Weights are your estimated one-rep max.'
            : 'Train the same exercise twice and your gains show up here.'
        }
      </p>
      <a class="button button--link" href="#progress">See all charts</a>
    `,
  });
}

function weightSummary() {
  const unit = getBodyUnit();
  const weights = getWeightsOldestFirst();
  const title = 'Body weight';
  if (!weights.length) return fold({ id: 'body', title, note: 'Not logged yet', body: 'Log it on Today.' });
  const [first] = weights;
  const last = weights.at(-1);
  const changeUnit = unit === 'st' ? 'lb' : unit;
  const change =
    convertWeight(last.w, last.unit, changeUnit) - convertWeight(first.w, first.unit, changeUnit);
  const direction = change > 0 ? 'Up' : 'Down';
  const summary =
    weights.length === 1
      ? `Logged ${formatDay(first.date)}`
      : `${Math.abs(change) < 0.05 ? 'No change' : `${direction} ${formatNumber(Math.abs(change))} ${changeUnit}`} since ${formatDay(first.date)}`;
  return fold({ id: 'body', title, note: formatBodyWeight(last, unit), body: html`<p>${summary}</p>` });
}

const trainingFold = (profile) =>
  fold({
    id: 'training',
    title: 'What you train',
    note: TRAINING_TEXT[profile.train]?.name ?? 'Choose',
    body: html`
      ${trainingChoice()}
      <p>${describeWeek(profile)}. <a href="#setup">Change the days</a></p>
      <p class="small muted">
        ${wantsKegels(profile, state.practice) ? 'You also do Kegels.' : 'Kegels are for a specific need.'}
        <a href="#kegels">${wantsKegels(profile, state.practice) ? 'Open Kegels' : 'Do I need them?'}</a>
      </p>
    `,
  });

function details(profile) {
  const conditions = describeConditions(profile);
  return fold({
    id: 'details',
    title: 'Your details',
    note: 'Name, setup and account',
    body: html`
      ${nameForm('Name')}
      <p>
        ${describeWeek(profile)}.
        ${doesLift(profile) && `${LEVELS[profile.level].summary}, ${EQUIPMENT_SUMMARY[profile.eq]}. Focus on ${GOALS[profile.focus].summary}. `}
        ${conditions && `Adjusted for ${conditions}.`}
      </p>
      <div class="cluster">
        <a class="button button--link" href="#setup">Change setup</a>
        ${account && html`<a class="button button--link" href="#account">${userId ? 'Account settings' : 'Sign in'}</a>`}
      </div>
    `,
  });
}

export const profileView = {
  render() {
    const profile = getProfile();
    const sessions = getFinishedSessions(state.sessions);
    const name = getName();
    return html`
      <section class="hero">
        <div class="container profile-header">
          <span class="avatar avatar--large" aria-hidden="true">${(name || 'Y')[0].toUpperCase()}</span>
          <div>
            <h1>${name || 'Your profile'}</h1>
            <p class="lead">${getHeadline(profile)}</p>
          </div>
        </div>
      </section>
      ${nextSteps()} ${totals(sessions, profile)}
      <div class="container folds">
        ${trainingFold(profile)} ${doesLift(profile) && gainsList(sessions, profile)} ${weightSummary()}
        ${details(profile)}
      </div>
    `;
  },
};
