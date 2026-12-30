/** Turns a profile into a training week. */
import { addDays, mondayOf, toDateKey } from './dates.js';
import { WARM_UP_MINUTES, countSeconds } from './duration.js';
import { EXERCISES, EXERCISE_BY_ID, MUSCLES } from './exercises.js';
import { adaptExercise, isAllowed, needsGentlePlan } from './health.js';
import { getOwnIndex, getOwnWeek, isOwnPlan } from './own-plan.js';
import { getSplit, getStyle } from './splits.js';

export const COMPOUND_PATTERNS = ['squat', 'hpush', 'vpush', 'hpull', 'vpull', 'hinge', 'lunge'];
/** Equipment a person can use, best first. */
export const AVAILABLE = { g: ['g', 'd', 'b'], d: ['d', 'b'], b: ['b'] };

/** Slots a session of this many minutes keeps at least. */
const FEWEST_SLOTS = 3;
const FEWEST_SETS = 2;
const HEAVY_EXTRA_REST = 30;
export const SET_LIMITS = { fewest: 1, most: 6, mostInOwnPlan: 10, mostWhenGentle: 3 };

const EXERCISES_BY_PATTERN = {};
for (const exercise of EXERCISES) (EXERCISES_BY_PATTERN[exercise.pattern] ??= []).push(exercise);

export const isUsable = (exercise, profile) =>
  AVAILABLE[profile.eq].includes(exercise.equipment) && isAllowed(exercise, profile);

/** Every exercise a slot may be swapped to, including harder ones. */
export const getSwapOptions = (pattern, profile) =>
  (EXERCISES_BY_PATTERN[pattern] ?? []).filter((exercise) => isUsable(exercise, profile));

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
  candidates = preferIfAny(candidates, (e) => !e.optional);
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
  if (needsGentlePlan(profile)) return isCompound ? 150 : 105;
  const extra = isCompound && profile.reps === 'heavy' ? HEAVY_EXTRA_REST : 0;
  return (isCompound ? 120 : 75) + extra;
}

const mainMuscle = (slot) => EXERCISE_BY_ID[slot.ex].muscles[0];
const isCompoundSlot = (slot) => COMPOUND_PATTERNS.includes(slot.pat);
const isPriority = (slot, profile) => Boolean(profile.priority?.includes(mainMuscle(slot)));

const createSlot = (key, exercise, profile) => {
  const isCompound = COMPOUND_PATTERNS.includes(exercise.pattern);
  return {
    key,
    pat: exercise.pattern,
    ex: exercise.id,
    sets: countSets(isCompound, profile),
    rest: countRestSeconds(isCompound, profile),
  };
};

/** One workout as the split describes it, with the person's swaps. */
function fillSlots(patterns, dayIndex, profile, timesUsed) {
  const slots = [];
  for (const pattern of patterns) {
    const count = slots.filter((slot) => slot.pat === pattern).length;
    const key = `${dayIndex}:${pattern}${count ? `:${count + 1}` : ''}`;
    const turn = (timesUsed[pattern] = (timesUsed[pattern] ?? -1) + 1);
    const isUsed = ({ id }) => slots.some((slot) => slot.ex === id);
    const all = getCandidates(pattern, profile);
    const rotation = all.slice(0, 2);
    const swap = EXERCISE_BY_ID[profile.swaps?.[key]];
    const useSwap = swap?.pattern === pattern && isUsable(swap, profile);
    const planned = rotation[turn % rotation.length];
    // The same exercise twice in one workout is no variety, so take another or leave the slot out.
    const exercise = useSwap ? swap : count && isUsed(planned) ? all.find((e) => !isUsed(e)) : planned;
    if (exercise) slots.push(createSlot(key, exercise, profile));
  }
  return slots;
}

/** Takes sets, then the smallest exercises, until the session fits the length somebody chose. */
function fitLength(slots, profile) {
  const limit = Number(profile.length);
  if (!limit) return slots;
  let fitted = slots.map((slot) => ({ ...slot }));
  const isTooLong = () => countSeconds(fitted) / 60 + WARM_UP_MINUTES.full > limit;
  const lastWhere = (test) => fitted.findLast((slot) => test(slot) && !isPriority(slot, profile)) ?? null;
  while (isTooLong()) {
    const small = lastWhere((slot) => !isCompoundSlot(slot));
    if (small?.sets > FEWEST_SETS) small.sets -= 1;
    else if (small && fitted.length > FEWEST_SLOTS) fitted = fitted.filter((slot) => slot !== small);
    else {
      const big = fitted.findLast((slot) => slot.sets > FEWEST_SETS);
      if (big) big.sets -= 1;
      else if (fitted.length > FEWEST_SLOTS) fitted = fitted.slice(0, -1);
      else break;
    }
  }
  return fitted;
}

/** The changes somebody made by hand always win. */
function applyEdits(slots, dayIndex, profile) {
  const { sets = {}, off = [], added = {} } = profile.edits ?? {};
  const extra = (added[dayIndex] ?? []).flatMap((id) => {
    const key = `${dayIndex}:+${id}`;
    const exercise = EXERCISE_BY_ID[id];
    if (!exercise || !isUsable(exercise, profile)) return [];
    const swap = EXERCISE_BY_ID[profile.swaps?.[key]];
    const isSwapped = swap?.pattern === exercise.pattern && isUsable(swap, profile);
    return [createSlot(key, isSwapped ? swap : exercise, profile)];
  });
  const kept = [...slots, ...extra].filter(({ key }) => !off.includes(key));
  return (kept.length ? kept : slots.slice(0, 1)).map((slot) => ({
    ...slot,
    sets: Math.min(sets[slot.key] ?? slot.sets, getMostSets(profile)),
  }));
}

export const getMostSets = (profile) =>
  needsGentlePlan(profile) ? SET_LIMITS.mostWhenGentle : SET_LIMITS.most;
export const getMostOwnSets = (profile) =>
  needsGentlePlan(profile) ? SET_LIMITS.mostWhenGentle : SET_LIMITS.mostInOwnPlan;

/** What the coach would suggest for an exercise, to start from. */
export function suggestSlot(id, profile) {
  const exercise = EXERCISE_BY_ID[id];
  const { sets, rest } = createSlot('', exercise, profile);
  return { ex: id, sets, rest, reps: adaptExercise(exercise, profile).reps };
}

/** Exactly as somebody built it. Only their health answers still count: they swap an exercise or take sets off. */
function buildOwnWeek(profile) {
  return getOwnWeek(profile).map(({ name, wd, slots }) => {
    const used = new Set(slots.map(({ ex }) => ex));
    const fitted = slots.flatMap((slot, i) => {
      const exercise = EXERCISE_BY_ID[slot.ex];
      if (!exercise) return [];
      const base = {
        key: `own:${wd}:${i}`,
        pat: exercise.pattern,
        ex: exercise.id,
        sets: Math.min(slot.sets, getMostOwnSets(profile)),
        rest: slot.rest,
      };
      if (isAllowed(exercise, profile))
        return [{ ...base, reps: slot.reps, ...(slot.w && { start: slot.w }) }];
      const instead = getCandidates(exercise.pattern, profile).find(({ id }) => !used.has(id));
      if (!instead) return [];
      used.add(instead.id);
      return [{ ...base, ex: instead.id }];
    });
    // A workout is never empty, whatever the answers rule out.
    return {
      name,
      wd,
      slots: fitted.length
        ? fitted
        : [createSlot(`own:${wd}:0`, getCandidates('squat', profile)[0], profile)],
    };
  });
}

/**
 * @typedef {{ key: string, pat: string, ex: string, sets: number, rest: number, reps?: [number, number],
 *   start?: { w: number, unit: string } }} Slot `reps` and `start` (the first weight) only in a week built by hand.
 * @returns {{ name: string, slots: Slot[] }[]}
 */
export function buildWeek(profile) {
  if (isOwnPlan(profile)) return buildOwnWeek(profile);
  const timesUsed = {};
  const wantsMore = (slot) => !needsGentlePlan(profile) && isPriority(slot, profile);
  return getSplit(profile).map(({ name, patterns }, dayIndex) => {
    const slots = fillSlots(patterns, dayIndex, profile, timesUsed).map((slot) =>
      wantsMore(slot) ? { ...slot, sets: slot.sets + 1 } : slot,
    );
    return { name, slots: applyEdits(fitLength(slots, profile), dayIndex, profile) };
  });
}

export function getFinishedSessions(sessions) {
  return Object.values(sessions)
    .filter((session) => session.status === 'done')
    .sort((a, b) => b.start - a.start);
}

/** Workouts are done in order, whatever day of the week it is. A week built by hand has its own days. */
export function getNextWorkoutIndex(profile, sessions, today = toDateKey()) {
  if (isOwnPlan(profile)) {
    return getOwnIndex(profile, new Set(getFinishedSessions(sessions).map(({ date }) => date)), today);
  }
  const style = getStyle(profile);
  // One that moved to another day keeps its turn, so the next one is not the same again.
  const inOrder = Object.values(sessions)
    .filter(({ status }) => status === 'done' || status === 'moved')
    .sort((a, b) => (b.firstStart ?? b.start) - (a.firstStart ?? a.start));
  const last = inOrder.find(
    (session) =>
      session.days === profile.days && getStyle({ days: session.days, style: session.style }) === style,
  );
  return last ? (last.day + 1) % profile.days : 0;
}

/** A lighter week follows five full training weeks. Newcomers do not need one, and who builds a week plans that too. */
export function isLighterWeek(profile, sessions, today = toDateKey()) {
  if (profile.level === 'new' || isOwnPlan(profile)) return false;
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
  // A stretch is no strength work.
  if (exercise?.pattern === 'yoga') return;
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
