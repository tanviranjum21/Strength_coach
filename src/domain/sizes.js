/**
 * One workout in three sizes, and which one is likely to get done. It only ever suggests: every size is
 * always on offer. Size keys are stored in `profile.size`, so never rename them.
 */
import { addDays } from './dates.js';
import { needsGentlePlan } from './health.js';
import { getFinishedSessions } from './schedule.js';

export const SIZE_KEYS = ['small', 'mid', 'full'];
const RECENT_WORKOUTS = 6;
const FEWEST_WORKOUTS = 3;
const FINISHED_SHARE = 0.75;
const DAYS_AWAY = 3;
const SKIPS_IN_A_WEEK = 2;

/** With high blood pressure or heart disease a longer warm-up and full rests stay, so five minutes is too short. */
const getTimes = (profile) => ({ small: needsGentlePlan(profile) ? 10 : 5, mid: 20, full: 'full' });

export const getSizeTime = (profile, size) => getTimes(profile)[size];

export function getSizeOf(time = 'full') {
  if (time === 'full') return 'full';
  return time <= 10 ? 'small' : 'mid';
}

/** The sizes that are shorter than the whole workout, and the whole workout. */
export const getSizes = (profile, fullMinutes) =>
  SIZE_KEYS.map((key) => ({ key, time: getSizeTime(profile, key) })).filter(
    ({ time }) => time === 'full' || time < fullMinutes,
  );

function wasFinished({ ex }) {
  const sets = ex.flatMap((entry) => entry.sets);
  return sets.filter(({ done }) => done).length >= sets.length * FINISHED_SHARE;
}

/** What the last few workouts say, once there are enough of them. */
function learnFromWorkouts(sessions) {
  const recent = getFinishedSessions(sessions)
    .slice(0, RECENT_WORKOUTS)
    .map((session) => ({ size: getSizeOf(session.checkIn?.time), isWhole: wasFinished(session) }));
  if (recent.length < FEWEST_WORKOUTS) return null;
  const countWhole = (size) => recent.filter((one) => one.size === size && one.isWhole).length;
  const full = recent.filter(({ size }) => size === 'full');
  if (full.length >= 2 && countWhole('full') * 2 < full.length) return { size: 'mid', reason: 'unfinished' };
  // The newest wins a tie.
  const best = recent.reduce((a, b) => (countWhole(b.size) > countWhole(a.size) ? b : a));
  return countWhole(best.size) >= 2 ? { size: best.size, reason: 'finished' } : null;
}

/**
 * @param {{ profile: object, sessions: object, days: object, mood?: string, daysAway: number|null, today: string,
 *   prefer?: { size: string, reason: string }|null, comeback?: string|null }} options
 *   `prefer` is what the day or the week asks for, and `comeback` what brought them back before.
 * @returns {{ size: string, reason: string } | null} Null while there is nothing to go on.
 */
export function suggestSize({ profile, sessions, days, mood, daysAway, today, prefer, comeback }) {
  if (['tired', 'rough'].includes(mood)) return { size: 'small', reason: 'tired' };
  if (daysAway !== null && daysAway >= DAYS_AWAY)
    return SIZE_KEYS.includes(comeback)
      ? { size: comeback, reason: 'comeback' }
      : { size: 'small', reason: 'back' };
  if (prefer) return prefer;
  if (profile.size) return { size: profile.size, reason: 'chosen' };
  const skips = Object.values(days).filter(
    ({ date, kept }) => kept?.train === false && date < today && date >= addDays(today, -7),
  ).length;
  if (skips >= SKIPS_IN_A_WEEK) return { size: 'small', reason: 'skips' };
  return learnFromWorkouts(sessions);
}
