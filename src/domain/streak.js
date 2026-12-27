import { addDays, daysBetween, mondayOf, toDateKey, weekdayOf } from './dates.js';
import { getFinishedSessions } from './schedule.js';
import { getTrainedDays } from './training.js';

const LONGEST_LOOK_BACK = 3000;

/**
 * Each training day adds one: `trained` comes from getTrainedDays(). Rest days are safe, and a chosen day may be done one day late.
 * Before any days were chosen, a gap of a week ends the streak.
 * It still counts the time before small steps were kept. supabase/reminders.sql repeats it: change both.
 */
export function getWorkoutStreak(trained, reminder, today = toDateKey()) {
  const chosenDays = reminder?.days || [];
  const chosenSince = reminder?.since;
  const canStillBeMadeUp = addDays(today, -1);
  let count = 0;
  let anchor = today;

  for (let i = 0, day = today; i <= LONGEST_LOOK_BACK; i++, day = addDays(day, -1)) {
    const didTrain = trained.has(day);
    if (didTrain) {
      count++;
      anchor = day;
    }
    if (chosenDays.length && day >= chosenSince) {
      const wasPlanned = chosenDays.includes(weekdayOf(day));
      if (wasPlanned && day < canStillBeMadeUp && !didTrain && !trained.has(addDays(day, 1))) return count;
      if (chosenSince < anchor) anchor = chosenSince;
    } else if (!didTrain && daysBetween(day, anchor) >= 7) {
      return count;
    }
  }
  return count;
}

const hasShownUp = ({ kept }) => Object.values(kept ?? {}).some(Boolean);
const getDates = (days, isIncluded) =>
  Object.values(days ?? {})
    .filter(isIncluded)
    .map(({ date }) => date);

/** From this day on, a day counts when all of it is done. Before it one step was enough, and those days stay earned. */
export const WHOLE_DAYS_FROM = '2026-12-27';

/** Every day with something done, however little. */
export const getActiveDays = (log) => new Set([...getTrainedDays(log), ...getDates(log.days, hasShownUp)]);

/** Every day that counts. services/steps.js marks a day as `full` when its last step is done. */
export const getKeptDays = (log) =>
  new Set([
    ...[...getActiveDays(log)].filter((date) => date < WHOLE_DAYS_FROM),
    ...getDates(log.days, ({ full }) => full),
  ]);

/** Every so many finished days save a rest day, and nobody holds more than a few. */
export const DAYS_PER_REST = 7;
export const MOST_RESTS = 2;

/**
 * The streak in finished days. Missing one is always fine. Each day missed after that uses up a saved rest day by itself,
 * and without one the streak starts again. Today cannot be missed until it is over.
 * supabase/reminders.sql repeats this rule: change both.
 * @returns {{ streak: number, saved: number, untilNext: number, used: Set<string> }} `used` holds the days a rest day covered.
 */
export function getStreakState(log, reminder, today = toDateKey()) {
  const kept = getKeptDays(log);
  const trained = getTrainedDays(log);
  const first = [...getDates(log.days, hasShownUp), WHOLE_DAYS_FROM].sort()[0];
  const used = new Set();
  const start = first > today ? today : addDays(first, -1);
  let streak = getWorkoutStreak(trained, reminder, start);
  let finished = 0;
  let missed = 0;
  let saved = 0;
  for (let day = first; day <= today; day = addDays(day, 1)) {
    if (kept.has(day)) {
      streak++;
      missed = 0;
      if (++finished % DAYS_PER_REST === 0) saved = Math.min(MOST_RESTS, saved + 1);
    } else if (day !== today && ++missed > 1 && streak) {
      if (saved) {
        saved--;
        used.add(day);
      } else streak = 0;
    }
  }
  return { streak, saved, untilNext: DAYS_PER_REST - (finished % DAYS_PER_REST), used };
}

export const getStreak = (...args) => getStreakState(...args).streak;

/** Weeks in a row with at least one training day. The current week cannot break the run. */
export function getWeeksInARow(trained, today = toDateKey()) {
  const weeks = new Set([...trained].map(mondayOf));
  let monday = mondayOf(today);
  if (!weeks.has(monday)) monday = addDays(monday, -7);
  let count = 0;
  while (weeks.has(monday)) {
    count++;
    monday = addDays(monday, -7);
  }
  return count;
}

/** The longest run ever, so a milestone is never taken back. */
export function getLongestRunOfWeeks(sessions) {
  const weeks = [...new Set(getFinishedSessions(sessions).map((session) => mondayOf(session.date)))].sort();
  let longest = 0;
  let run = 0;
  weeks.forEach((monday, i) => {
    run = weeks[i - 1] === addDays(monday, -7) ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return longest;
}
