/** The Sunday letter: what one week added up to, and one change for the next. */
import { getPattern } from './barriers.js';
import { addDays, mondayOf, weekdayOf } from './dates.js';
import { getActiveDays } from './streak.js';
import { getTrainedDays } from './training.js';

const LONGEST_LOOK_BACK = 26;
/** Better than this many weeks before it is worth saying. */
const FEWEST_BEATEN = 2;

/** On Sunday the week that ends today, and on other days the one before. */
export function getLetterMonday(today) {
  return weekdayOf(today) === 0 ? mondayOf(today) : addDays(mondayOf(today), -7);
}

/** The last week that was at least as good, when there were a few in between that were not. */
function findBestSince(trained, monday, count) {
  if (count < 2) return null;
  const first = [...trained].sort()[0];
  for (let ago = 1; ago <= LONGEST_LOOK_BACK; ago++) {
    const start = addDays(monday, -7 * ago);
    if (addDays(start, 6) < first) return ago > FEWEST_BEATEN ? { isEver: true } : null;
    const days = [...trained].filter((date) => date >= start && date <= addDays(start, 6)).length;
    if (days >= count) return ago > FEWEST_BEATEN ? { date: start } : null;
  }
  return null;
}

/**
 * One change, or none. A hard week never leads to more.
 * @returns {'lighter'|'small'|'breathe'|'pain'|'free'|'steady'}
 */
function chooseChange({ trained, goal, top, day }) {
  if (goal && trained * 2 < goal) return 'lighter';
  if (top === 'pain') return 'pain';
  if (trained >= goal) return 'steady';
  if (top === 'stress') return 'breathe';
  if (day !== null && top !== 'time') return 'free';
  return 'small';
}

/** @param {{ goal: number, day: number|null }} options The week's training goal and the hardest weekday. */
export function getLetter(log, today, { goal, day }) {
  const monday = getLetterMonday(today);
  const sunday = addDays(monday, 6);
  const isInWeek = (date) => date >= monday && date <= sunday;
  const kept = getActiveDays(log);
  // Nothing to say to somebody who began after it.
  if (![...kept].some((date) => date <= sunday)) return null;
  const trainedDays = getTrainedDays(log);
  const trained = [...trainedDays].filter(isInWeek).length;
  const days = Object.fromEntries(Object.entries(log.days).filter(([, { date }]) => isInWeek(date)));
  const { reasons } = getPattern({ ...log, days }, sunday);
  const top = reasons[0]?.[0] ?? null;
  return {
    monday,
    target: addDays(monday, 7),
    trained,
    goal,
    shownUp: [...kept].filter(isInWeek).length,
    best: findBestSince(trainedDays, monday, trained),
    top,
    day,
    change: chooseChange({ trained, goal, top, day }),
  };
}
