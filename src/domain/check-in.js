/** Fits a planned workout to the day a person is having: their time, equipment, soreness and energy. */
import { daysBetween, toDateKey, weekdayOf } from './dates.js';
import { SECONDS_PER_SET, WARM_UP_MINUTES, countSeconds, secondsFor } from './duration.js';
import { EXERCISE_BY_ID } from './exercises.js';
import { needsGentlePlan } from './health.js';
import { getHistory } from './progression.js';
import {
  AVAILABLE,
  COMPOUND_PATTERNS,
  countPlannedSets,
  countRecentSets,
  getCandidates,
  getFinishedSessions,
  getMostSets,
} from './schedule.js';

export const SORE_JOINTS = ['knee', 'back', 'shoulder'];
const SORE_MUSCLES = {
  legs: ['Quads', 'Hamstrings', 'Glutes', 'Calves'],
  upper: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'],
};
/** Five minutes is one lift, with less weight because the warm-up is short. */
const STARTER_MINUTES = 5;
export const TIME_LIMITS = [STARTER_MINUTES, 10, 20, 40];

/** With high blood pressure or heart disease the long rests stay, and five minutes has no room for them. */
export const getTimeLimits = (profile) =>
  TIME_LIMITS.filter((limit) => limit !== STARTER_MINUTES || !needsGentlePlan(profile));

/** Longest rest between sets when time is short: big lifts, then small ones. */
const SHORT_RESTS = { 5: [60, 45], 10: [90, 45], 20: [90, 45], 40: [120, 60] };
const FEWEST_SETS = 2;
const FUELLED_LIFTS = 2;

const PACE_SESSIONS = 5;
const PACE_LIMITS = [0.7, 1.5];

const REPEAT_WINDOW = 5;
const REPEAT_COUNT = 3;
const REPEAT_DAYS = 30;

/**
 * @typedef {object} CheckIn
 * @property {number|'full'} time Minutes available.
 * @property {'g'|'d'|'b'} place Equipment within reach today.
 * @property {string[]} sore Joints and muscle groups.
 * @property {'strong'|'ok'|'tired'|'ill'} feel
 */

/** @returns {CheckIn} */
export const getUsualDay = (profile) => ({ time: 'full', place: profile.eq, sore: [], feel: 'ok' });

const isCompound = (slot) => COMPOUND_PATTERNS.includes(slot.pat);
const mainMuscle = (slot) => EXERCISE_BY_ID[slot.ex].muscles[0];

const countSets = (slots) => slots.reduce((total, slot) => total + slot.sets, 0);

export function estimateMinutes(slots, { pace = 1, time = 'full' } = {}) {
  const seconds = countSeconds(slots, pace);
  return Math.max(5, Math.round((seconds / 60 + WARM_UP_MINUTES[time]) / 5) * 5);
}

/** How long this person really takes, compared with the estimate: 1.2 is a fifth longer. */
export function getPace(sessions) {
  const ratios = getFinishedSessions(sessions)
    .map((session) => {
      const actual = (session.last - session.start) / 1000;
      const expected = session.ex.reduce(
        (total, entry) => {
          const done = entry.sets.filter((set) => set.done).length;
          return total + done * ((entry.rest || 90) + SECONDS_PER_SET);
        },
        WARM_UP_MINUTES[session.checkIn?.time ?? 'full'] * 60,
      );
      return actual / expected;
    })
    // Leaves out workouts ticked off afterwards, or left open for hours.
    .filter((ratio) => ratio > 0.4 && ratio < 2.5)
    .slice(0, PACE_SESSIONS)
    .sort((a, b) => a - b);
  if (ratios.length < 3) return 1;
  const [quickest, slowest] = PACE_LIMITS;
  return Math.max(quickest, Math.min(slowest, ratios[Math.floor(ratios.length / 2)]));
}

/** What somebody tends to answer on this weekday, once they have said it twice running. */
export function getHabits(profile, sessions, today = toDateKey()) {
  const [last, before] = getFinishedSessions(sessions).filter(
    (session) => session.checkIn && weekdayOf(session.date) === weekdayOf(today),
  );
  if (!before) return {};
  const habits = {};
  if (last.checkIn.time !== 'full' && last.checkIn.time === before.checkIn.time) {
    habits.time = last.checkIn.time;
  }
  const isAway = ({ checkIn }) => checkIn.usual === profile.eq && checkIn.place !== profile.eq;
  if (isAway(last) && isAway(before) && last.checkIn.place === before.checkIn.place) {
    habits.place = last.checkIn.place;
  }
  return habits;
}

/** Joints from today's answers that keep coming back and are not in the plan yet. */
export function getRecurringSoreness(profile, sessions, sore, today = toDateKey()) {
  const recent = getFinishedSessions(sessions)
    .filter((session) => session.checkIn && daysBetween(session.date, today) <= REPEAT_DAYS)
    .slice(0, REPEAT_WINDOW - 1);
  return SORE_JOINTS.filter((joint) => {
    if (!sore.includes(joint) || profile.sore?.includes(joint)) return false;
    return 1 + recent.filter(({ checkIn }) => checkIn.sore.includes(joint)).length >= REPEAT_COUNT;
  });
}

/** Keeps the planned exercise unless it is out of reach or hard on something sore. */
function fitExercise(slot, { profile, sessions, checkIn }, used) {
  const planned = EXERCISE_BY_ID[slot.ex];
  const isInReach = (exercise) => AVAILABLE[checkIn.place].includes(exercise.equipment);
  const getSoreJoint = (exercise) => checkIn.sore.find((joint) => exercise.stresses?.includes(joint));
  const reason = isInReach(planned) ? getSoreJoint(planned) : 'place';
  if (!reason) return slot;

  const todaysProfile = { ...profile, eq: checkIn.place, sore: [...(profile.sore || []), ...checkIn.sore] };
  const options = getCandidates(slot.pat, todaysProfile).filter(
    (exercise) => !getSoreJoint(exercise) && !used.has(exercise.id),
  );
  // One they have done before already has a target.
  const isKnown = (exercise) => getHistory(sessions, exercise.id, profile.unit).length > 0;
  const choice = options.find(isKnown) ?? options[0];
  return choice
    ? { ...slot, ex: choice.id, reps: undefined, start: undefined, insteadOf: slot.ex, reason }
    : null;
}

/** Big lifts first, then whatever has been trained least over the last seven days. */
function rankSlots(slots, { profile, sessions, today }) {
  const planned = countPlannedSets(profile);
  const recent = countRecentSets(sessions, today);
  const shareLeft = (muscle) => Math.max(0, 1 - recent[muscle] / (planned[muscle] || 1));
  const left = [...slots];
  const ranked = [];
  const score = (slot) => {
    const isRepeat = ranked.some((other) => mainMuscle(other) === mainMuscle(slot));
    return (isCompound(slot) ? 2 : 0) + shareLeft(mainMuscle(slot)) - (isRepeat ? 1.5 : 0);
  };
  while (left.length) {
    const best = left.reduce((a, b) => (score(b) > score(a) ? b : a));
    ranked.push(best);
    left.splice(left.indexOf(best), 1);
  }
  return ranked;
}

/** Drops the least useful exercises first, then shares out the sets that still fit. */
function fitTime(slots, { profile, sessions, checkIn, pace, today }) {
  const { time } = checkIn;
  const fitsWhole = (list) => countSeconds(list, pace) + WARM_UP_MINUTES[time] * 60 <= time * 60;
  if (time === 'full' || fitsWhole(slots)) return slots;

  const [bigRest, smallRest] = SHORT_RESTS[time];
  // Full rests are part of the plan for high blood pressure and heart disease.
  const shorten = (slot) => Math.min(slot.rest, isCompound(slot) ? bigRest : smallRest);
  const ranked = rankSlots(
    slots.map((slot) => (needsGentlePlan(profile) ? slot : { ...slot, rest: shorten(slot) })),
    { profile, sessions, today },
  );
  let secondsLeft = (time - WARM_UP_MINUTES[time]) * 60;
  const sets = new Map();
  ranked.forEach((slot, i) => {
    const fewest = Math.min(FEWEST_SETS, slot.sets);
    const cost = secondsFor(slot, fewest, pace);
    if (i > 0 && cost > secondsLeft) return;
    // The first one always goes in, so in five minutes it may have to be a single set.
    const isTooLong = time === STARTER_MINUTES && cost > secondsLeft;
    sets.set(slot.key, isTooLong ? 1 : fewest);
    secondsLeft -= isTooLong ? secondsFor(slot, 1, pace) : cost;
  });
  for (const slot of ranked) {
    const cost = secondsFor(slot, 1, pace);
    while (sets.has(slot.key) && sets.get(slot.key) < slot.sets && cost <= secondsLeft) {
      sets.set(slot.key, sets.get(slot.key) + 1);
      secondsLeft -= cost;
    }
  }
  const byKey = new Map(ranked.map((slot) => [slot.key, slot]));
  return slots
    .filter(({ key }) => sets.has(key))
    .map(({ key }) => ({ ...byKey.get(key), sets: sets.get(key) }));
}

function fitSoreMuscles(slot, sore) {
  const group = sore.find((name) => SORE_MUSCLES[name]?.includes(mainMuscle(slot)));
  return group && slot.sets > 1 ? { ...slot, sets: slot.sets - 1, tender: group } : slot;
}

/** One more set on the first big lifts. */
function addFuelledSets(slots, profile) {
  const most = getMostSets(profile);
  const lifts = slots.filter((slot) => isCompound(slot) && slot.sets < most).slice(0, FUELLED_LIFTS);
  return slots.map((slot) => (lifts.includes(slot) ? { ...slot, sets: slot.sets + 1, isExtra: true } : slot));
}

/** The muscle that most needs today's work, when time forced a choice. */
function getNeglectedMuscle(slots, { profile, sessions, today }) {
  if (!getFinishedSessions(sessions).length) return null;
  const planned = countPlannedSets(profile);
  const recent = countRecentSets(sessions, today);
  const [lowest] = slots
    .filter(isCompound)
    .map((slot) => ({
      muscle: mainMuscle(slot),
      exercise: slot.ex,
      done: recent[mainMuscle(slot)],
      planned: planned[mainMuscle(slot)],
    }))
    .sort((a, b) => a.done / a.planned - b.done / b.planned);
  return lowest && lowest.done < lowest.planned / 2 ? lowest : null;
}

/**
 * Today's version of a planned workout, with what changed.
 * Each slot's `sets` is what `getNextTarget` expects, so give it the returned `ease` as well.
 */
export function fitWorkout({
  workout,
  profile,
  sessions,
  checkIn,
  isLighter = false,
  isEasyDay = checkIn.feel === 'tired',
  isFuelled = false,
  today = toDateKey(),
}) {
  const pace = getPace(sessions);
  const context = { profile, sessions, checkIn, pace, today };
  const isStarter = checkIn.time === STARTER_MINUTES;
  const ease = isLighter ? 'week' : isEasyDay || isStarter ? 'day' : null;
  const eased = (slot) => (ease ? { ...slot, sets: Math.max(1, slot.sets - 1) } : slot);

  // Some weeks ask for a movement twice in a day, and each time should be another exercise.
  const used = new Set(workout.slots.map(({ ex }) => ex));
  const possible = workout.slots.flatMap((slot) => {
    const fitted = fitExercise(slot, context, used);
    if (fitted) used.add(fitted.ex);
    return fitted ?? [];
  });
  // A big meal is extra fuel, but only on a day with nothing against it.
  const mayAddSets = isFuelled && !ease && !checkIn.sore.length && checkIn.time === 'full';
  const fuelled = mayAddSets ? addFuelledSets(possible, profile) : possible;
  const ready = fuelled.map((slot) => fitSoreMuscles(eased(slot), checkIn.sore));
  const chosen = fitTime(ready, context);
  const wasCut = chosen !== ready;
  const maySprint =
    checkIn.feel === 'strong' &&
    !ease &&
    !checkIn.sore.length &&
    profile.level !== 'new' &&
    !needsGentlePlan(profile);

  return {
    slots: chosen.map((slot) => (ease ? { ...slot, sets: slot.sets + 1 } : slot)),
    ease,
    /** Light only because it is so short. */
    isStarter: ease === 'day' && !isEasyDay,
    minutes: estimateMinutes(chosen, { pace, time: checkIn.time }),
    swapped: chosen.filter((slot) => slot.insteadOf),
    leftOut: workout.slots.filter(({ key }) => !chosen.some((slot) => slot.key === key)).map(({ ex }) => ex),
    wasCut,
    hasFewerSets: countSets(chosen) < countSets(ready),
    hasShortRests:
      wasCut &&
      !needsGentlePlan(profile) &&
      chosen.some((slot) => slot.rest < ready.find(({ key }) => key === slot.key).rest),
    neglected: wasCut ? getNeglectedMuscle(chosen, context) : null,
    pushOn: maySprint ? (chosen.find((slot) => !EXERCISE_BY_ID[slot.ex].timed)?.ex ?? null) : null,
  };
}
