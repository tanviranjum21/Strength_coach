/**
 * A week somebody built by hand, for people who know what they want to train.
 *
 * `profile.myWeek` holds it, and it is in use while `profile.style` is `own`. `profile.days` is then the number of
 * workouts in it. `before` remembers the coach's plan, so it is one tap to go back.
 *
 * @typedef {{ ex: string, sets: number, reps: [number, number], rest: number, w?: { w: number, unit: string } }} OwnSlot
 * @typedef {{ wd: number, name: string, slots: OwnSlot[] }} OwnDay `wd` is the weekday: 0 is Sunday.
 */
import { addDays, weekdayOf } from './dates.js';
import { EXERCISE_BY_ID, MUSCLES } from './exercises.js';
import { OWN_STYLE } from './splits.js';

export const MOST_EXERCISES = 20;
export const LIMITS = {
  sets: { least: 1, most: 10, step: 1 },
  reps: { least: 1, most: 50, step: 1 },
  seconds: { least: 5, most: 300, step: 5 },
  rest: { least: 15, most: 600, step: 15 },
  weight: { least: 0.5, most: 500 },
};

/** Monday first. */
const inWeek = (a, b) => ((a.wd + 6) % 7) - ((b.wd + 6) % 7);
export const sortDays = (days) => days.toSorted(inWeek);

export const isOwnPlan = ({ style, days, myWeek }) =>
  style === OWN_STYLE && myWeek?.days?.length > 0 && myWeek.days.length === days;

export const getOwnWeek = ({ myWeek }) => sortDays(myWeek.days);

/** Keeps a number inside what makes sense. */
export const clamp = (value, { least, most }) => Math.max(least, Math.min(most, value));

/** Moves one end of a range, and takes the other end along when they would cross. */
export function moveReps([low, high], end, by, isTimed) {
  const limits = isTimed ? LIMITS.seconds : LIMITS.reps;
  // From 8 seconds the next stop is 10, not 13.
  const next = (value) =>
    clamp(
      (by > 0 ? Math.floor(value / limits.step) : Math.ceil(value / limits.step)) * limits.step +
        by * limits.step,
      limits,
    );
  if (end === 'low') {
    const value = next(low);
    return [value, Math.max(value, high)];
  }
  const value = next(high);
  return [Math.min(low, value), value];
}

/** What a workout is called when nobody named it: the two muscles it trains most. */
export function suggestName(slots) {
  const sets = Object.fromEntries(MUSCLES.map((muscle) => [muscle, 0]));
  let yoga = 0;
  for (const { ex, sets: count } of slots) {
    const exercise = EXERCISE_BY_ID[ex];
    if (exercise?.pattern === 'yoga') yoga++;
    else if (exercise) sets[exercise.muscles[0]] += count;
  }
  if (yoga > slots.length / 2) return 'Yoga';
  const trained = MUSCLES.filter((muscle) => sets[muscle]).sort((a, b) => sets[b] - sets[a]);
  if (!trained.length) return 'Workout';
  if (trained.length > 5) return 'Full body';
  return trained.length === 1 ? trained[0] : `${trained[0]} and ${trained[1].toLowerCase()}`;
}

/**
 * The workout of today. On a rest day the one missed yesterday, or the first one still to come.
 * @param {Set<string>} trained Dates with a finished workout.
 */
export function getOwnIndex(profile, trained, today) {
  const weekdays = getOwnWeek(profile).map(({ wd }) => wd);
  const find = (date) => weekdays.indexOf(weekdayOf(date));
  if (!trained.has(today)) {
    if (find(today) >= 0) return find(today);
    const yesterday = addDays(today, -1);
    if (find(yesterday) >= 0 && !trained.has(yesterday) && yesterday >= (profile.rem?.since ?? '')) {
      return find(yesterday);
    }
  }
  for (let ahead = 1; ahead < 7; ahead++) {
    const index = find(addDays(today, ahead));
    if (index >= 0) return index;
  }
  return 0;
}

const ORDER = ['b', 'd', 'g'];
/** The equipment a week asks for, and never less than somebody said they have. */
export function getNeededEquipment(days, has) {
  const needed = days.flatMap(({ slots }) => slots.map(({ ex }) => EXERCISE_BY_ID[ex]?.equipment ?? 'b'));
  return [has, ...needed].reduce((a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a));
}
