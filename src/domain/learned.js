/** What the log says about a person. They can correct every part of it, and their word always wins. */
import { getPattern } from './barriers.js';
import { getFinishedSessions } from './schedule.js';
import { suggestSize } from './sizes.js';

export const TIMES = ['morning', 'afternoon', 'evening'];
const RECENT_WORKOUTS = 12;
const FEWEST_WORKOUTS = 4;
const CLEAR_SHARE = 0.6;

export function getTimeOf(timestamp) {
  const hour = new Date(timestamp).getHours();
  if (hour < 12) return 'morning';
  return hour < 17 ? 'afternoon' : 'evening';
}

/** The part of the day most workouts start in, once it is clear. */
function findTime(sessions) {
  const times = getFinishedSessions(sessions)
    .slice(0, RECENT_WORKOUTS)
    .map(({ start }) => getTimeOf(start));
  if (times.length < FEWEST_WORKOUTS) return null;
  return (
    TIMES.find((time) => times.filter((other) => other === time).length >= times.length * CLEAR_SHARE) ?? null
  );
}

/** Their own word, nothing when they said it is wrong, or what the log says. */
const settle = (known, found) => (known === undefined ? found : known === 'none' ? null : known);

/**
 * @returns {Record<'time'|'size'|'day'|'comeback', { found: string|number|null, value: string|number|null }>}
 *   `found` is what the log says, and `value` is what the app goes by.
 */
export function getLearned({ profile, sessions, days, practice }, today) {
  const { known = {}, size } = profile;
  const { hardestDay, comeback } = getPattern({ days, sessions, practice }, today);
  const usual = suggestSize({
    profile: { ...profile, size: undefined },
    sessions,
    days: {},
    daysAway: 1,
    today,
  });
  const found = { time: findTime(sessions), size: usual?.size ?? null, day: hardestDay, comeback };
  return {
    time: { found: found.time, value: settle(known.time, found.time) },
    size: { found: found.size, value: size ?? found.size },
    day: { found: found.day, value: settle(known.day, found.day) },
    comeback: { found: found.comeback, value: settle(known.comeback, found.comeback) },
  };
}
