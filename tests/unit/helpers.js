import { addDays, parseDateKey } from '../../src/domain/dates.js';

export const TODAY = '2026-06-17'; // A Wednesday.
export const NOW = parseDateKey(TODAY).getTime();
export const daysAgo = (count) => addDays(TODAY, -count);

export const createProfile = (changes = {}) => ({
  unit: 'kg',
  level: 'some',
  days: 3,
  eq: 'g',
  focus: 'muscle',
  sore: [],
  health: [],
  check: { sym: 'no' },
  swaps: {},
  since: daysAgo(60),
  ...changes,
});

/** @param {[weight: number|null, reps: number][]} sets */
export const createSession = (ago, exerciseId, sets, changes = {}) => {
  const date = daysAgo(ago);
  const { effort = null, ...rest } = changes;
  return {
    id: `session-${ago}`,
    date,
    start: parseDateKey(date).getTime(),
    status: 'done',
    days: 3,
    day: 0,
    unit: 'kg',
    deload: false,
    ex: [{ id: exerciseId, effort, sets: sets.map(([w, r]) => ({ w, r, done: true })) }],
    ...rest,
  };
};

export const byId = (...sessions) => Object.fromEntries(sessions.map((session) => [session.id, session]));
