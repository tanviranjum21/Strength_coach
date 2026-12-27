/**
 * "Lose fat, keep strength": twelve weeks in four parts. It has no calories and no target to hit by a date.
 * `profile.prog` holds when it began. The limits and their source are in docs/health-rules.md.
 */
import { addDays, daysBetween } from './dates.js';
import { EXERCISE_BY_ID } from './exercises.js';
import { convertWeight } from './loads.js';
import { getBestScore, getHistory } from './progression.js';

export const LEAN_WEEKS = 12;
/** The habits each part offers. Nobody has to take one. */
export const LEAN_PARTS = [
  { key: 'start', from: 1, habits: ['walk', 'veg', 'drink'] },
  { key: 'build', from: 4, habits: ['protein', 'plate', 'walk'] },
  { key: 'dip', from: 7, habits: ['bed', 'plate', 'outside'] },
  { key: 'last', from: 10, habits: ['walk', 'protein', 'veg'] },
];
/** Lifting days while it is still new. */
const FIRST_PART_LIFTS = 2;
const FASTEST_KILOS_A_WEEK = 1;
/** Much of the first loss is water, so its pace says little. */
const WEEKS_BEFORE_PACE = 3;
const STAGES_TO_WAIT = ['preg', 'baby6'];

/** Not while pregnant or in the months after a birth. The other reasons are asked, and never saved. */
export const canStartLean = ({ care }) => !STAGES_TO_WAIT.includes(care?.stage);

/** @returns {{ week: number, part: object, isOver: boolean } | null} */
export function getLeanWeek({ prog }, today) {
  if (!prog) return null;
  const week = Math.floor(Math.max(0, daysBetween(prog.since, today)) / 7) + 1;
  const part = LEAN_PARTS.findLast(({ from }) => from <= week);
  return { week: Math.min(week, LEAN_WEEKS), part, isOver: week > LEAN_WEEKS };
}

const isFirstPart = (profile, today) => getLeanWeek(profile, today)?.part.key === 'start';

export const getLeanSize = (profile, today) =>
  isFirstPart(profile, today) ? { size: 'mid', reason: 'lean' } : null;

export const getLeanLifts = (profile, lifts, today) =>
  isFirstPart(profile, today) ? Math.min(lifts, FIRST_PART_LIFTS) : lifts;

const average = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;

/** Weekly averages, because one day says nothing. All in kilograms. */
export function getWeightTrend(weights, since, today) {
  const inKilos = Object.values(weights).map(({ date, w, unit }) => ({
    date,
    kilos: convertWeight(w, unit, 'kg'),
  }));
  const averageOf = (from, to) => {
    const list = inKilos.filter(({ date }) => date >= from && date <= to).map(({ kilos }) => kilos);
    return list.length ? average(list) : null;
  };
  // Up to a week before the start still says where somebody began.
  const start = averageOf(addDays(since, -7), addDays(since, 6));
  const now = averageOf(addDays(today, -6), today);
  if (start === null || now === null || daysBetween(since, today) < 7) return null;
  const twoWeeksAgo = averageOf(addDays(today, -20), addDays(today, -14));
  const perWeek = twoWeeksAgo === null ? null : (twoWeeksAgo - now) / 2;
  const isTooFast =
    perWeek !== null && perWeek > FASTEST_KILOS_A_WEEK && daysBetween(since, today) >= WEEKS_BEFORE_PACE * 7;
  return { change: now - start, perWeek, isTooFast };
}

/** How each lift changed since the start, most first. Lighter days are left out, as they were easy on purpose. */
export function getStrengthChanges(sessions, unit, since) {
  const ids = new Set(Object.values(sessions).flatMap(({ ex }) => ex.map(({ id }) => id)));
  return [...ids]
    .filter((id) => EXERCISE_BY_ID[id]?.load)
    .flatMap((id) => {
      const history = getHistory(sessions, id, unit, { includeLighter: false }).filter(
        ({ date }) => date >= since,
      );
      if (history.length < 2) return [];
      const [latest, first] = [history[0], history.at(-1)];
      const share = getBestScore(latest, EXERCISE_BY_ID[id]) / getBestScore(first, EXERCISE_BY_ID[id]) - 1;
      return [{ id, share }];
    })
    .sort((a, b) => b.share - a.share);
}
