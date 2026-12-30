/** What the programme asks for this week: the workouts with their exercises, a way to start, and today's habits. */
import { SIZES } from '../../content/barriers.js';
import { formatShortDate, pluralize } from '../../content/format.js';
import { getHabitName } from '../../content/steps.js';
import { estimateMinutes, getPace } from '../../domain/check-in.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { adaptExercise, getHoldReason } from '../../domain/health.js';
import { getNextTarget } from '../../domain/progression.js';
import { buildWeek, getNextWorkoutIndex } from '../../domain/schedule.js';
import { getSizes } from '../../domain/sizes.js';
import { getHabitKeys } from '../../domain/steps.js';
import { doesLift } from '../../domain/training.js';
import { getCheckIn, planToday } from '../../services/check-in.js';
import { getSuggestedSize } from '../../services/coach.js';
import { getActiveSession, getProfile, getSessionsThisWeek, getTrainee } from '../../services/selectors.js';
import { getSteps } from '../../services/steps.js';
import { state } from '../../services/store.js';
import { getWeekLog } from '../../services/training.js';
import { html } from '../html.js';
import { exerciseRow } from './exercise-row.js';
import { icon } from './icons.js';

/** The next workout in the size the programme suggests, or null when there is nothing to lift. */
export function getNextUp() {
  const profile = getProfile();
  if (!doesLift(profile) || getHoldReason(profile)) return null;
  const index = getNextWorkoutIndex(profile, state.sessions) % profile.days;
  const full = estimateMinutes(buildWeek(profile)[index].slots, { pace: getPace(state.sessions) });
  const sizes = getSizes(profile, full);
  const size = sizes.find(({ key }) => key === getSuggestedSize()?.size) ?? sizes.at(-1);
  return { index, size, sizes, full };
}

const getMinutes = (time, full) => (time === 'full' ? `About ${full} minutes` : `${time} minutes`);

const exerciseList = (index, time) => {
  const profile = getProfile();
  const { slots, ease } = planToday(index, { ...getCheckIn(), time });
  return html`
    <ul class="list">
      ${slots.map((slot) =>
        exerciseRow({
          exercise: adaptExercise(EXERCISE_BY_ID[slot.ex], profile, slot.reps),
          target: getNextTarget(getTrainee(), state.sessions, slot, ease),
          unit: profile.unit,
        }),
      )}
    </ul>
  `;
};

/** The big button. It stands at the top of the programme, so nobody has to look for a way to begin. */
export function startButton() {
  const active = getActiveSession();
  if (active) {
    return html`<button
      type="button"
      class="button button--accent button--large"
      id="programme-start"
      data-action="workout:resume"
    >
      Continue workout
    </button>`;
  }
  const next = getNextUp();
  if (!next) return null;
  const { goal, lifts } = getWeekLog();
  const isExtra = lifts.length >= goal.lifts;
  return html`<button
    type="button"
    class="button button--${isExtra ? 'ghost' : 'accent'} button--large"
    id="programme-start"
    data-action="workout:size"
    data-value="${next.size.time}"
  >
    ${isExtra ? 'Do an extra workout' : `Start workout ${lifts.length + 1}`}
  </button>`;
}

function workouts(next) {
  const profile = getProfile();
  const { goal, lifts } = getWeekLog();
  const week = buildWeek(profile);
  const left = Math.max(0, goal.lifts - lifts.length);
  const time = next.size.time;
  return html`
    <p class="lead" id="week-count">
      ${left ? `${lifts.length} of ${pluralize(goal.lifts, 'workout')} done.` : 'All your workouts are done. Rest counts too.'}
    </p>
    ${
      lifts.length > 0 &&
      html`<ul class="list" id="week-done">
        ${getSessionsThisWeek().map(({ name, date }) => html`<li>${icon('check')} <b>${name}</b>, ${formatShortDate(date)}</li>`)}
      </ul>`
    }
    ${Array.from({ length: left }, (_, i) => {
      const index = (next.index + i) % profile.days;
      const title = `Workout ${lifts.length + i + 1}: ${week[index].name}`;
      if (i) {
        return html`<details class="programme-workout">
          <summary>${title}</summary>
          ${exerciseList(index, time)}
        </details>`;
      }
      return html`
        <article class="panel" id="next-workout">
          <p class="small muted">Next. ${getMinutes(time, next.full)}, on any day you like</p>
          <h3>${title}</h3>
          ${exerciseList(index, time)}
          <div class="cluster">
            <button
              type="button"
              class="button button--primary button--large"
              data-action="workout:size"
              data-value="${time}"
            >
              Start this workout
            </button>
            <a href="#plan">Swap an exercise</a>
          </div>
          ${
            next.sizes.length > 1 &&
            html`<p class="small muted">Not that much time today? Or more?</p>
              <div class="cluster" id="other-sizes">
                ${next.sizes
                  .filter(({ key }) => key !== next.size.key)
                  .map(
                    ({ key, time: other }) =>
                      html`<button
                        type="button"
                        class="button"
                        data-action="workout:size"
                        data-value="${other}"
                      >
                        ${SIZES[key]}, ${other === 'full' ? `about ${next.full}` : other} min
                      </button>`,
                  )}
              </div>`
          }
        </article>
      `;
    })}
  `;
}

const yoga = ({ goal, yoga: dates }) => html`
  <article class="panel" id="programme-yoga">
    <h3>Yoga</h3>
    <p>${dates.length} of ${pluralize(goal.yoga, 'session')} done this week.</p>
    <a class="button ${doesLift(getProfile()) ? '' : 'button--primary'}" href="#yoga">Open yoga</a>
  </article>
`;

/** For people who only came for habits. Adding training stays their choice. */
const addTraining = () => html`
  <div class="panel" id="programme-add">
    <h3>Add your workouts</h3>
    <p>
      You have no strength training in your plan yet. Two short workouts a week are a good start, at home or
      in a gym.
    </p>
    <button type="button" class="button button--primary" data-action="lean:lift">
      Add two short workouts
    </button>
  </div>
`;

export function thisWeek() {
  const profile = getProfile();
  const log = getWeekLog();
  const next = getNextUp();
  return html`
    <section class="container section" id="this-week">
      <h2>This week</h2>
      ${next && workouts(next)} ${!getHoldReason(profile) && log.goal.yoga > 0 && yoga(log)}
      ${!doesLift(profile) && !getHoldReason(profile) && addTraining()}
    </section>
  `;
}

/** The habits of today, to tick off without leaving the programme. */
export function todaysHabits() {
  const profile = getProfile();
  const keys = getHabitKeys(profile);
  const steps = getSteps().filter(({ key }) => keys.includes(key));
  if (!steps.length) return null;
  return html`
    <section class="container section" id="programme-habits">
      <h2>Today's small habits</h2>
      <div class="tap-list">
        ${steps.map(({ key, status }) =>
          status === 'done'
            ? html`<p class="programme-kept">${icon('check')} ${getHabitName(key, profile)}</p>`
            : html`<button
                type="button"
                class="tap-list__item"
                id="programme-keep-${key}"
                data-action="lean:keep"
                data-value="${key}"
              >
                <b>${getHabitName(key, profile)}</b><span>Tap when it is done</span>
              </button>`,
        )}
      </div>
    </section>
  `;
}

/** Before joining: what the first workout is, so nobody signs up for something unseen. */
export function firstWorkout() {
  const next = getNextUp();
  if (!next) return null;
  const time = next.sizes.find(({ key }) => key === 'mid')?.time ?? 'full';
  return html`
    <section class="container section" id="first-workout">
      <h2>Your first workout</h2>
      <p>${buildWeek(getProfile())[next.index].name}. ${getMinutes(time, next.full)}.</p>
      ${exerciseList(next.index, time)}
    </section>
  `;
}
