/** What gets in somebody's way, and what brings them back. Keys are stored in `days/<date>.reasons`. */
import { addDays, weekdayOf } from './dates.js';
import { getYogaDates } from './training.js';
import { getFinishedSessions } from './schedule.js';
import { getSizeOf } from './sizes.js';

export const REASONS = ['tired', 'stress', 'time', 'pain', 'fancy', 'other'];
/** Fewer answers than this say nothing about a person. */
export const FEWEST_REASONS = 3;
const LOOK_BACK_DAYS = 60;
const COMEBACK_DAYS = 7;

const countBy = (keys) => {
  const counts = new Map();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
};

/** The one that clearly leads, or null for a tie or a single case. */
function getLeader(counts) {
  const [first, second] = counts;
  return first && first[1] >= 2 && first[1] > (second?.[1] ?? 0) ? first[0] : null;
}

/** What they did the next time they trained, within a week of saying "not today". */
function getComebacks(skippedDays, { sessions, practice = {} }) {
  const trained = [
    ...getFinishedSessions(sessions).map(({ date, checkIn }) => ({ date, how: getSizeOf(checkIn?.time) })),
    ...getYogaDates(practice).map((date) => ({ date, how: 'yoga' })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const found = skippedDays
    .map((day) => trained.find(({ date }) => date > day && date <= addDays(day, COMEBACK_DAYS)))
    .filter(Boolean);
  // Two skipped days before one workout are one comeback.
  return [...new Set(found)].map(({ how }) => how);
}

/**
 * @returns {{ total: number, reasons: [string, number][], top: string|null, hardestDay: number|null, comeback: string|null }}
 */
export function getPattern({ days, sessions, practice }, today) {
  const recent = Object.values(days).filter(({ date }) => date > addDays(today, -LOOK_BACK_DAYS));
  const given = recent.flatMap(({ reasons }) => Object.values(reasons ?? {}));
  const reasons = countBy(given.filter((reason) => REASONS.includes(reason)));
  const skipped = recent.filter(({ kept }) => kept?.train === false).map(({ date }) => date);
  return {
    total: reasons.reduce((sum, [, count]) => sum + count, 0),
    reasons,
    top: getLeader(reasons),
    hardestDay: getLeader(countBy(skipped.map(weekdayOf))),
    comeback: getLeader(countBy(getComebacks(skipped, { sessions, practice }))),
  };
}
