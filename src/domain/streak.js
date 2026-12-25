import { addDays, daysBetween, mondayOf, toDateKey, weekdayOf } from './dates.js';
import { getFinishedSessions } from './schedule.js';

const LONGEST_LOOK_BACK = 3000;

/**
 * Each training day adds one. Rest days are safe, and a chosen day may be done one day late.
 * Before any days were chosen, a gap of a week ends the streak.
 * supabase/reminders.sql repeats this rule for the emails: change both.
 */
export function getWorkoutStreak(sessions, reminder, today = toDateKey()) {
  const trained = new Set(getFinishedSessions(sessions).map((session) => session.date));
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

/** Weeks in a row with at least one workout. The current week cannot break the run. */
export function getWeeksInARow(sessions, today = toDateKey()) {
  const weeks = new Set(getFinishedSessions(sessions).map((session) => mondayOf(session.date)));
  let monday = mondayOf(today);
  if (!weeks.has(monday)) monday = addDays(monday, -7);
  let count = 0;
  while (weeks.has(monday)) {
    count++;
    monday = addDays(monday, -7);
  }
  return count;
}
