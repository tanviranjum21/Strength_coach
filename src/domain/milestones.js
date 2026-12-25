/** Things worth celebrating, counted from what somebody has logged. */
import { EXERCISE_BY_ID } from './exercises.js';
import { convertWeight } from './loads.js';
import { getBestScore } from './progression.js';
import { getFinishedSessions } from './schedule.js';
import { getLongestRunOfWeeks } from './streak.js';

export const MILESTONES = {
  workouts: [1, 5, 10, 25, 50, 100, 200, 365],
  lifted: [650, 1_900, 7_500, 13_700, 25_000, 78_700, 250_000],
  bests: [1, 5, 10, 25, 50, 100],
  weeks: [2, 4, 8, 12, 26, 52],
};

/** Kilograms moved: weight times reps over every ticked set. */
export function getLiftedKilos(session) {
  const done = session.ex.flatMap((entry) => entry.sets.filter((set) => set.done));
  const total = done.reduce((sum, set) => sum + (set.w || 0) * (set.r || 0), 0);
  return session.unit === 'kg' ? total : convertWeight(total, session.unit, 'kg');
}

/** Walks through the log once, oldest first, so a long log stays quick. */
function countBests(finished) {
  const best = {};
  let count = 0;
  for (const session of finished.toReversed()) {
    for (const entry of session.ex) {
      const exercise = EXERCISE_BY_ID[entry.id];
      const sets = entry.sets
        .filter((set) => set.done && set.r > 0)
        .map((set) => ({ r: set.r, w: convertWeight(set.w, session.unit, 'kg') }));
      if (!exercise || !sets.length) continue;
      const score = getBestScore({ sets }, exercise);
      if (score > best[entry.id] + 0.01) count++;
      best[entry.id] = Math.max(score, best[entry.id] ?? 0);
    }
  }
  return count;
}

/** For each kind: the count so far, the milestones passed, and the next one. */
export function getMilestones(sessions) {
  const finished = getFinishedSessions(sessions);
  const counts = {
    workouts: finished.length,
    lifted: finished.reduce((total, session) => total + getLiftedKilos(session), 0),
    bests: countBests(finished),
    weeks: getLongestRunOfWeeks(sessions),
  };
  return Object.entries(MILESTONES).map(([kind, steps]) => {
    const count = counts[kind];
    const passed = steps.filter((step) => step <= count);
    const next = steps.find((step) => step > count) ?? null;
    return { kind, count, passed, next, share: next ? count / next : 1 };
  });
}
