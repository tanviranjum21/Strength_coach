/** Calories used in training: today on one line, and the last seven days for Progress. Always an estimate. */
import { formatWeekday } from '../../content/format.js';
import { TYPICAL_KILOS } from '../../domain/body.js';
import { getHoldReason } from '../../domain/health.js';
import { doesLift, doesYoga } from '../../domain/training.js';
import {
  getCaloriesByDay,
  getCaloriesThisWeek,
  getCaloriesToday,
  isMissingWeight,
} from '../../services/body.js';
import { getProfile, today } from '../../services/selectors.js';
import { html } from '../html.js';
import { figures } from './plan-summary.js';

const BAR_HEIGHT = 72;

/** Nothing used yet is worth showing only to people who are going to train. */
function hasTraining() {
  const profile = getProfile();
  return (doesLift(profile) || doesYoga(profile)) && !getHoldReason(profile);
}

/** Where the number is a guess, and how to make it theirs. */
export const weightPrompt = () =>
  isMissingWeight() &&
  html`<span class="weight-prompt"
    >A guess for somebody of ${TYPICAL_KILOS} kg. <a href="#body">Add your weight</a></span
  >`;

export function caloriesToday() {
  const kcal = getCaloriesToday();
  if (kcal === null || (!kcal && !hasTraining())) return null;
  return html`
    <div class="calories-today" id="calories-today">
      <a href="#progress">${kcal > 0 && 'About '}<b class="figure">${kcal}</b> calories used today</a>
      ${isMissingWeight() && html`<span class="small">${weightPrompt()}</span>`}
    </div>
  `;
}

export function caloriesProgress() {
  const kcal = getCaloriesToday();
  const week = getCaloriesThisWeek();
  const days = getCaloriesByDay();
  const most = Math.max(...days.map((day) => day.kcal));
  if (kcal === null || (!most && !hasTraining())) return null;
  return html`
    <section class="container section" id="calories-progress">
      <h2>Calories used</h2>
      ${figures([
        [kcal, 'today'],
        [week ?? 0, 'this week'],
      ])}
      <ol class="calorie-bars">
        ${days.map(
          (day) => html`
            <li>
              <b>${day.kcal || ''}</b>
              <i style="height:${most ? Math.round((day.kcal / most) * BAR_HEIGHT) : 0}px"></i>
              <span>${day.date === today() ? 'Today' : formatWeekday(day.date)}</span>
            </li>
          `,
        )}
      </ol>
      <p class="small muted">
        The last seven days, from training only. An estimate, and no target. The week starts on Monday.
        ${weightPrompt()}
      </p>
    </section>
  `;
}
