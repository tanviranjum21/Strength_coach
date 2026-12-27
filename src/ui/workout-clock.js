/** How long the workout has been going, or how much of the chosen time is left. */
import { formatClock } from '../content/format.js';
import { getWorkoutClock } from '../domain/duration.js';
import { getWorkoutCalories } from '../services/body.js';
import { $, html } from './html.js';
import { keepScreenOn } from './screen.js';
import { chime } from './sound.js';

let last = { id: null, left: null };

function describe({ limit, left, elapsed }) {
  if (limit && left <= 0) return html`<b>Time is up</b> Finish here, or carry on if you can.`;
  if (limit) return html`<b>${formatClock(left)}</b> left of ${limit} min`;
  return html`<b>${formatClock(elapsed)}</b> so far`;
}

function getText(session) {
  const clock = getWorkoutClock(session, Date.now());
  const kcal = getWorkoutCalories(session);
  return clock && html`${describe(clock)}${kcal && html`<span>, about ${kcal} calories</span>`}`;
}

/** Redrawn by the tick below, so it never moves the page or the keyboard. */
export const workoutClock = (session) => html`
  <p class="workout-clock" id="workout-clock" role="timer">${getText(session)}</p>
`;

/**
 * @param {() => object|null} getSession The workout on screen, or null.
 * @param {() => boolean} isPractising Yoga needs the screen on as well.
 */
export function startWorkoutClock(getSession, isPractising) {
  setInterval(() => {
    const session = getSession();
    keepScreenOn(Boolean(session) || isPractising());
    const line = $('#workout-clock');
    if (!session || !line) return;
    const text = String(getText(session) ?? '');
    if (line.innerHTML !== text) line.innerHTML = text;
    const { left = null } = getWorkoutClock(session, Date.now()) ?? {};
    // Only when it runs out in front of them, not on opening an old workout.
    if (last.id === session.id && last.left > 0 && left !== null && left <= 0) chime();
    last = { id: session.id, left };
  }, 500);
}
