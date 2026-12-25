import { GOALS, LEVELS } from '../../content/options.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { convertWeight } from '../../domain/loads.js';
import { getBestScore, getHistory } from '../../domain/progression.js';
import { getFinishedSessions } from '../../domain/schedule.js';
import { getWeeksInARow, getWorkoutStreak } from '../../domain/streak.js';
import { account } from '../../services/account.js';
import { getNextSteps } from '../../services/coach-notes.js';
import {
  getCardioMinutesThisWeek,
  getName,
  getProfile,
  getSessionsThisWeek,
  getWeightsOldestFirst,
} from '../../services/selectors.js';
import { state, userId } from '../../services/store.js';
import { progressBar } from '../components/fields.js';
import { describeConditions } from '../components/health.js';
import { nameForm } from '../components/name-form.js';
import { figures } from '../components/plan-summary.js';
import { formatDay, formatNumber, pluralize } from '../../content/format.js';
import { html } from '../html.js';
import { EQUIPMENT_SUMMARY } from './plan.js';

const MILESTONES = [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000];
const GAINS_SHOWN = 4;

/** The exercises that improved most, from the first session to the latest. */
function getTopGains(sessions, unit) {
  const ids = new Set(sessions.flatMap((session) => session.ex.map((entry) => entry.id)));
  return [...ids]
    .flatMap((id) => {
      const exercise = EXERCISE_BY_ID[id];
      const history = exercise ? getHistory(state.sessions, id, unit) : [];
      if (history.length < 2) return [];
      const first = getBestScore(history.at(-1), exercise);
      const latest = getBestScore(history[0], exercise);
      return [{ exercise, first, latest, gain: (latest - first) / first }];
    })
    .filter(({ gain }) => gain > 0.005)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, GAINS_SHOWN);
}

function getHeadline(sessions, profile) {
  if (!sessions.length)
    return 'Your first workout is the hardest one to start. Everything after builds on it.';
  if (getSessionsThisWeek().length >= profile.days) return 'You hit your plan this week. Well done.';
  const weeks = getWeeksInARow(state.sessions);
  if (weeks > 1) return `You have trained ${weeks} weeks in a row. Keep it going.`;
  return `${pluralize(sessions.length, 'workout')} in since ${formatDay(sessions.at(-1).date)}.`;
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
  const count = sessions.length;
  const next = MILESTONES.find((milestone) => milestone > count) || count + 100;
  return html`
    <section class="container section">
      <h2>Your progress so far</h2>
      ${figures([
        [count, count === 1 ? 'workout' : 'workouts'],
        [`${getSessionsThisWeek().length} of ${profile.days}`, 'done this week'],
        [getWorkoutStreak(state.sessions, profile.rem), 'workout streak'],
        [getCardioMinutesThisWeek(), 'cardio minutes this week'],
      ])}
      <div class="milestone">
        <div class="cluster cluster--apart">
          <b>Next milestone: ${pluralize(next, 'workout')}</b>
          <span class="muted">${next - count} to go</span>
        </div>
        ${progressBar(count / next)}
      </div>
    </section>
  `;
}

function gainsList(sessions, { unit }) {
  const gains = getTopGains(sessions, unit);
  const largest = Math.max(0.01, ...gains.map(({ gain }) => gain));
  const unitOf = (exercise) => (exercise.load ? unit : exercise.timed ? 's' : 'reps');
  return html`
    <div>
      <h2>Where you got stronger</h2>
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
    </div>
  `;
}

function weightSummary({ unit }) {
  const weights = getWeightsOldestFirst();
  if (!weights.length) return html`<p>Not logged yet.</p>`;
  const inUnit = (entry) => convertWeight(entry.w, entry.unit, unit);
  const first = weights[0];
  const change = inUnit(weights.at(-1)) - inUnit(first);
  const direction = change > 0 ? 'Up' : 'Down';
  const summary =
    weights.length === 1
      ? `Logged ${formatDay(first.date)}`
      : `${Math.abs(change) < 0.05 ? 'No change' : `${direction} ${formatNumber(Math.abs(change))} ${unit}`} since ${formatDay(first.date)}`;
  return html`
    <p class="figure">${formatNumber(inUnit(weights.at(-1)))} ${unit}</p>
    <p class="muted">${summary}</p>
  `;
}

function details(profile) {
  const conditions = describeConditions(profile);
  return html`
    <section class="log">
      <h2>Your details</h2>
      ${nameForm('Name')}
      <p>
        ${LEVELS[profile.level].summary}, ${profile.days} days a week, ${EQUIPMENT_SUMMARY[profile.eq]}. Focus
        on ${GOALS[profile.focus].summary}. ${conditions && `Adjusted for ${conditions}.`}
      </p>
      <div class="cluster">
        <a class="button button--link" href="#setup">Change setup</a>
        ${account && html`<a class="button button--link" href="#account">${userId ? 'Account settings' : 'Sign in'}</a>`}
      </div>
    </section>
  `;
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
            <p class="lead">${getHeadline(sessions, profile)}</p>
          </div>
        </div>
      </section>
      ${nextSteps()} ${totals(sessions, profile)}
      <section class="container section split">
        ${gainsList(sessions, profile)}
        <div>
          <section class="log">
            <h2>Body weight</h2>
            ${weightSummary(profile)}
          </section>
          ${details(profile)}
        </div>
      </section>
    `;
  },
};
