/**
 * A workout that was left halfway. Somebody can take more time (`session.later`), stop for the day, or finish it on
 * another day: `session.status` is then `moved` until `session.to`. What today does about it is in `days/<date>.pause`.
 */
import { addDays, weekdayOf } from './dates.js';
import { isDayOff } from './life.js';

const MINUTE_MS = 60_000;
/** Longer than any rest or queue for a machine. supabase/reminders.sql repeats it. */
const LEFT_AFTER_MS = 30 * MINUTE_MS;
export const MORE_TIME_MS = 60 * MINUTE_MS;
const LOOK_AHEAD_DAYS = 6;
const MOST_DAYS = 4;

/** Nothing was ticked for a while, and any extra time they asked for is over. */
export const isLeftAlone = ({ last, later = 0 }, now) => now >= Math.max(last + LEFT_AFTER_MS, later);

/** The workout that was moved to today or to a day that has passed, oldest first. */
export const getMovedTo = (sessions, today) =>
  Object.values(sessions)
    .filter(({ status, to }) => status === 'moved' && to <= today)
    .sort((a, b) => a.to.localeCompare(b.to))[0];

/** @returns {{ date: string, isTraining: boolean }[]} The next days that are not marked off. */
export function getDaysToMoveTo(profile, days, today) {
  return Array.from({ length: LOOK_AHEAD_DAYS }, (_, i) => addDays(today, i + 1))
    .filter((date) => !isDayOff(profile, days, date))
    .slice(0, MOST_DAYS)
    .map((date) => ({ date, isTraining: Boolean(profile.rem?.days?.includes(weekdayOf(date))) }));
}

/**
 * The same workout on its new day. The sets already done stay in it, and `firstStart` keeps its place in the order of
 * workouts.
 */
export const bringBack = (session, today, now) => ({
  ...session,
  status: 'active',
  ...(session.status === 'moved' && {
    date: today,
    start: now,
    firstStart: session.firstStart ?? session.start,
  }),
  last: now,
  to: undefined,
  later: undefined,
});

/** Moving is part of life once. After that the workout stays on the day's list, or it would never get done. */
export const canStillCount = ({ moves = 0 }) => moves === 0;
