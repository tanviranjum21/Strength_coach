/** Turns a profile into a training week. */
import { addDays, mondayOf, toDateKey } from './dates.js';
import { EXERCISES, EXERCISE_BY_ID, MUSCLES } from './exercises.js';
import { isAllowed, needsGentlePlan } from './health.js';

export const COMPOUND_PATTERNS = ['squat', 'hpush', 'vpush', 'hpull', 'vpull', 'hinge', 'lunge'];
/** Equipment a person can use, best first. */
export const AVAILABLE = { g: ['g', 'd', 'b'], d: ['d', 'b'], b: ['b'] };

/** Workout names are repeated in supabase/reminders.sql: change both. */
const SPLITS = {
  2: [
    ['Full body A', 'squat hpush hpull ham bi core'],
    ['Full body B', 'hinge vpush vpull lunge tri calf'],
  ],
  3: [
    ['Full body A', 'squat hpush hpull side core'],
    ['Full body B', 'hinge vpush vpull lunge bi'],
    ['Full body C', 'squat hpush hpull ham tri calf'],
  ],
  4: [
    ['Upper A', 'hpush hpull vpush vpull bi tri'],
    ['Lower A', 'squat hinge lunge calf core'],
    ['Upper B', 'vpull hpush hpull side tri bi'],
    ['Lower B', 'hinge squat ham calf core'],
  ],
  5: [
    ['Upper', 'hpush hpull vpush vpull side'],
    ['Lower', 'squat hinge ham calf core'],
    ['Push', 'hpush vpush side tri'],
    ['Pull', 'vpull hpull rear bi'],
    ['Legs', 'squat hinge lunge ham core'],
  ],
};

/** Every exercise a slot may be swapped to, including harder ones. */
export function getSwapOptions(pattern, profile) {
  return EXERCISES.filter(
    (exercise) =>
      exercise.pattern === pattern &&
      AVAILABLE[profile.eq].includes(exercise.equipment) &&
      isAllowed(exercise, profile),
  );
}

/** Exercises the plan may choose by itself: kind to sore joints and suited to experience. */
export function getCandidates(pattern, profile) {
  const sore = profile.sore || [];
  const preferIfAny = (list, test) => {
    const kept = list.filter(test);
    return kept.length ? kept : list;
  };
  let candidates = getSwapOptions(pattern, profile);
  candidates = preferIfAny(candidates, (e) => !sore.some((joint) => e.stresses?.includes(joint)));
  if (profile.level === 'new') candidates = preferIfAny(candidates, (e) => !e.advanced);
  const order = AVAILABLE[profile.eq];
  return candidates.sort((a, b) => order.indexOf(a.equipment) - order.indexOf(b.equipment));
}

function countSets(isCompound, profile) {
  if (needsGentlePlan(profile)) return isCompound && profile.level === 'exp' ? 3 : 2;
  if (isCompound) return profile.level === 'exp' ? 4 : 3;
  const wantsVolume = ['muscle', 'both'].includes(profile.focus);
  return profile.level === 'new' || !wantsVolume ? 2 : 3;
}

function countRestSeconds(isCompound, profile) {
  return (isCompound ? 120 : 75) + (needsGentlePlan(profile) ? 30 : 0);
}

/**
 * @typedef {{ key: string, pat: string, ex: string, sets: number, rest: number }} Slot
 * @returns {{ name: string, slots: Slot[] }[]}
 */
export function buildWeek(profile) {
  const timesUsed = {};
  return SPLITS[profile.days].map(([name, patterns], dayIndex) => ({
    name,
    slots: patterns.split(' ').map((pattern) => {
      const key = `${dayIndex}:${pattern}`;
      const turn = (timesUsed[pattern] = (timesUsed[pattern] ?? -1) + 1);
      const rotation = getCandidates(pattern, profile).slice(0, 2);
      const swap = EXERCISE_BY_ID[profile.swaps?.[key]];
      const useSwap = getSwapOptions(pattern, profile).includes(swap);
      const isCompound = COMPOUND_PATTERNS.includes(pattern);
      return {
        key,
        pat: pattern,
        ex: useSwap ? swap.id : rotation[turn % rotation.length].id,
        sets: countSets(isCompound, profile),
        rest: countRestSeconds(isCompound, profile),
      };
    }),
  }));
}

export function getFinishedSessions(sessions) {
  return Object.values(sessions)
    .filter((session) => session.status === 'done')
    .sort((a, b) => b.start - a.start);
}

/** Workouts are done in order, whatever day of the week it is. */
export function getNextWorkoutIndex(profile, sessions) {
  const last = getFinishedSessions(sessions).find((session) => session.days === profile.days);
  return last ? (last.day + 1) % profile.days : 0;
}

/** A lighter week follows five full training weeks. Newcomers do not need one. */
export function isLighterWeek(profile, sessions, today = toDateKey()) {
  if (profile.level === 'new') return false;
  const finished = getFinishedSessions(sessions);
  const inWeek = (monday) => finished.filter((session) => mondayOf(session.date) === monday);
  const thisMonday = mondayOf(today);
  const current = inWeek(thisMonday);
  if (current.length) return current.some((session) => session.deload);
  for (let weeksAgo = 1; weeksAgo <= 5; weeksAgo++) {
    const week = inWeek(addDays(thisMonday, -7 * weeksAgo));
    if (week.length < Math.min(2, profile.days) || week.some((session) => session.deload)) return false;
  }
  return true;
}

const emptyTally = () => Object.fromEntries(MUSCLES.map((muscle) => [muscle, 0]));

function addSets(tally, exercise, sets) {
  exercise?.muscles.forEach((muscle, i) => (tally[muscle] += i === 0 ? sets : sets / 2));
}

export function countPlannedSets(profile) {
  const tally = emptyTally();
  for (const { slots } of buildWeek(profile)) {
    for (const slot of slots) addSets(tally, EXERCISE_BY_ID[slot.ex], slot.sets);
  }
  return tally;
}

/** Sets done per muscle over the last seven days. */
export function countRecentSets(sessions, today = toDateKey()) {
  const from = addDays(today, -6);
  const tally = emptyTally();
  for (const session of getFinishedSessions(sessions)) {
    if (session.date < from || session.date > today) continue;
    for (const entry of session.ex) {
      addSets(tally, EXERCISE_BY_ID[entry.id], entry.sets.filter((set) => set.done && set.r > 0).length);
    }
  }
  return tally;
}
