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

/** Every day with a step kept, a workout or yoga. */
export const getKeptDays = ({ days = {}, sessions, practice }) =>
  new Set([
    ...getTrainedDays({ sessions, practice }),
    ...Object.values(days)
      .filter(hasShownUp)
      .map(({ date }) => date),
  ]);

/**
 * Days shown up. Missing one is fine, and two in a row start it again. Today cannot be missed until it is over.
 * supabase/reminders.sql repeats this rule: change both.
 */
export function getStreak(log, reminder, today = toDateKey()) {
  const kept = getKeptDays(log);
  const trained = getTrainedDays(log);
  const first = Object.values(log.days ?? {})
    .filter(hasShownUp)
    .map(({ date }) => date)
    .sort()[0];
  if (!first) return getWorkoutStreak(trained, reminder, today);
  let count = 0;
  let missed = 0;
  for (let day = today; day >= first; day = addDays(day, -1)) {
    if (kept.has(day)) {
      count++;
      missed = 0;
    } else if (day !== today && ++missed === 2) return count;
  }
  return count + getWorkoutStreak(trained, reminder, addDays(first, -1));
}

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
