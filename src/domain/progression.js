/** Double progression: add reps at the same weight, then add weight and start the reps again. */
import { DAY_MS } from './dates.js';
import { EXERCISE_BY_ID } from './exercises.js';
import { adaptExercise, needsGentlePlan } from './health.js';
import { convertWeight, estimateOneRepMax, moveOnRack, roundLoad, roundToRack, weightStep } from './loads.js';
import { getFinishedSessions } from './schedule.js';
import { getStartingWeight } from './starting-weight.js';

const LONG_BREAK_MS = 21 * DAY_MS;
const EASE_BACK = 0.9;
/** The most a first weight that was too light goes up. */
const MOST_ADDED = 1.25;
const SECONDS_STEP = 5;
const EASE_REASONS = {
  week: 'Lighter week. Move well and leave feeling fresh.',
  day: 'Lighter today. Your usual weight is waiting for next time.',
};

/**
 * Each time an exercise was trained, newest first, with only the sets that were ticked.
 * Lighter weeks and easy days say nothing about strength, so targets are set without them.
 */
export function getHistory(sessions, exerciseId, unit, { includeLighter = true } = {}) {
  return getFinishedSessions(sessions)
    .filter((session) => includeLighter || !(session.deload || session.easy))
    .flatMap((session) =>
      session.ex
        .filter((entry) => entry.id === exerciseId)
        .map((entry) => ({
          date: session.date,
          start: session.start,
          sessionId: session.id,
          effort: entry.effort,
          isStart: Boolean(entry.start),
          sets: entry.sets
            .filter((set) => set.done && set.r > 0)
            .map((set) => ({ w: convertWeight(set.w, session.unit, unit), r: set.r })),
        })),
    )
    .filter((entry) => entry.sets.length);
}

/** One number for a session: estimated one-rep max when loaded, otherwise the most reps. */
export function getBestScore(entry, exercise) {
  return Math.max(
    ...entry.sets.map((set) => (exercise.load && set.w ? estimateOneRepMax(set.w, set.r) : set.r)),
  );
}

const topWeight = (entry) => Math.max(...entry.sets.map((set) => set.w || 0));
const repsAt = (entry, weight) => entry.sets.filter((set) => (set.w || 0) === weight).map((set) => set.r);

function firstTarget(exercise, sets, profile, ease, start) {
  const [low] = exercise.reps;
  const spare = needsGentlePlan(profile) ? 5 : 3;
  const base = { sets, r: low, isStart: true };
  if (!exercise.load) {
    const measure = exercise.timed ? 'seconds' : 'reps';
    return { ...base, w: null, why: `First time. Do ${low} ${measure} and stop with a little left.` };
  }
  if (start) {
    const planned = convertWeight(start.w, start.unit, profile.unit);
    return {
      ...base,
      w: ease ? roundToRack(planned * EASE_BACK, exercise, profile.unit) : planned,
      why: 'The weight you planned.',
    };
  }
  const weight = getStartingWeight(exercise, profile, EXERCISE_BY_ID[exercise.id].reps);
  if (!weight)
    return { ...base, w: null, why: `First time. Pick a weight that leaves about ${spare} reps to spare.` };
  return {
    ...base,
    w: ease ? roundToRack(weight * EASE_BACK, exercise, profile.unit) : weight,
    why: `A light start, because it is your first time. It is right if you could do about ${spare} more at the end. If not, change it.`,
  };
}

/** The first weight was a guess, so one answer is enough to correct it. */
function correctedStart({ exercise, sets, profile, history, weight, reps, was }) {
  const [low] = exercise.reps;
  const [{ effort, isStart }] = history;
  const { unit } = profile;
  if (!isStart || history.length > 1) return null;
  const lowest = Math.min(...reps);
  if (effort === 'easy' && lowest >= low && !needsGentlePlan(profile)) {
    const added = weightStep(exercise, unit) * 2;
    const w = Math.min(
      weight + added,
      Math.max(roundToRack(weight * MOST_ADDED, exercise, unit), moveOnRack(weight, exercise, unit, 1)),
    );
    return { sets, w, r: low, why: `${was} That was too light for you, so go up to ${w} ${unit}.` };
  }
  const w = Math.min(roundToRack(weight * EASE_BACK, exercise, unit), weight);
  if ((effort === 'hard' || lowest < low - 1) && w < weight) {
    return { sets, w, r: low, why: `${was} That was too heavy to start with, so take ${w} ${unit}.` };
  }
  return null;
}

function loadedTarget({ exercise, sets, profile, history, weight, reps, was }) {
  const [low, high] = exercise.reps;
  const { effort } = history[0];
  const { unit } = profile;
  const lowest = Math.min(...reps);
  const same = { sets, w: weight, r: Math.max(low, lowest) };

  if (lowest >= high && reps.length >= Math.min(sets, 2)) {
    if (effort === 'hard') {
      return {
        ...same,
        r: high,
        why: `${was} It felt very hard, so own this weight once more before adding.`,
      };
    }
    const isDoubleJump = effort === 'easy' && exercise.load === 'lower' && !needsGentlePlan(profile);
    const added = weightStep(exercise, unit) * (isDoubleJump ? 2 : 1);
    return {
      sets,
      w: weight + added,
      r: low,
      why: `${was} You hit the top of the range, so add ${added} ${unit}.`,
    };
  }

  if (lowest < low && profile.reps === 'light' && !needsGentlePlan(profile)) {
    // The weight comes from a time of fewer reps, so work out one that suits the new range.
    const lighter = roundLoad(
      (getBestScore(history[0], exercise) / (1 + low / 30)) * EASE_BACK,
      exercise,
      unit,
    );
    if (lighter < weight) {
      return {
        sets,
        w: lighter,
        r: low,
        why: `${was} Less weight today, so you can do ${low} reps or more.`,
      };
    }
  }

  if (lowest < low) {
    const previous = history[1];
    const missedTwice =
      previous && topWeight(previous) === weight && Math.min(...repsAt(previous, weight)) < low;
    if (!missedTwice) return { ...same, why: `${was} Same weight, and aim for ${low} on every set.` };
    return {
      ...same,
      w: Math.min(roundLoad(weight * EASE_BACK, exercise, unit), weight),
      why: `${was} Two sessions below ${low} reps, so drop 10% and build back.`,
    };
  }

  if (effort === 'hard') {
    return { ...same, r: lowest, why: `${was} It felt very hard, so match it with cleaner reps.` };
  }
  const next = Math.min(high, lowest + (effort === 'easy' ? 2 : 1));
  return { ...same, r: next, why: `${was} Same weight, aim for ${next} on every set.` };
}

function unloadedTarget({ exercise, sets, history, reps, was }) {
  const lowest = Math.min(...reps);
  const base = { sets, w: null };
  if (lowest >= exercise.reps[1]) {
    return {
      ...base,
      r: lowest,
      why: `${was} You have outgrown this one. Swap to a harder version, or take three seconds to lower each rep.`,
    };
  }
  if (history[0].effort === 'hard') {
    return { ...base, r: Math.max(lowest, 1), why: `${was} It felt very hard, so match it.` };
  }
  const next = lowest + (exercise.timed ? SECONDS_STEP : 1);
  return { ...base, r: next, why: `${was} Aim for ${next}.` };
}

/**
 * What to do next on one exercise, and why.
 * @param {null|'week'|'day'} ease Take a set and some weight off, for a lighter week or a tired day.
 * @param {object} profile With `kilos`, their body weight, so that a first weight can fit them.
 * @returns {{ sets: number, w: number|null, r: number, why: string, isStart?: boolean }}
 */
export function getNextTarget(profile, sessions, slot, ease = null, now = Date.now()) {
  const exercise = adaptExercise(EXERCISE_BY_ID[slot.ex], profile, slot.reps);
  const { unit } = profile;
  const [low] = exercise.reps;
  const history = getHistory(sessions, exercise.id, unit, { includeLighter: false });
  const sets = ease ? Math.max(1, slot.sets - 1) : slot.sets;
  const last = history[0];
  const weight = last && exercise.load ? topWeight(last) : null;
  // Logged without a weight, so there is nothing to build on yet.
  if (!last || weight === 0) return firstTarget(exercise, sets, profile, ease, slot.start);

  const reps = exercise.load ? repsAt(last, weight) : last.sets.map((set) => set.r);
  const lighterWeight = exercise.load ? roundLoad(weight * EASE_BACK, exercise, unit) : null;
  const was = exercise.load
    ? `Last time ${weight} ${unit} for ${reps.join(', ')}.`
    : `Last time ${reps.join(', ')} ${exercise.timed ? 'seconds' : 'reps'}.`;

  if (ease) {
    return { sets, w: lighterWeight, r: low, why: EASE_REASONS[ease] };
  }
  if (now - last.start > LONG_BREAK_MS) {
    return { sets, w: lighterWeight, r: low, why: `${was} That was over three weeks ago, so ease back in.` };
  }
  const context = { exercise, sets, profile, history, weight, reps, was };
  return exercise.load ? (correctedStart(context) ?? loadedTarget(context)) : unloadedTarget(context);
}

/** Exercises in this session that beat every earlier one. */
export function getPersonalBests(sessions, session) {
  return session.ex.flatMap((entry) => {
    const exercise = EXERCISE_BY_ID[entry.id];
    const history = getHistory(sessions, entry.id, session.unit);
    const current = history.find((past) => past.sessionId === session.id);
    const earlier = history.filter((past) => past.start < session.start);
    if (!exercise || !current || !earlier.length) return [];
    const now = getBestScore(current, exercise);
    const before = Math.max(...earlier.map((past) => getBestScore(past, exercise)));
    return now > before + 0.01 ? [{ id: entry.id, now, before }] : [];
  });
}

/** The exercises that improved most, from the first session to the latest. */
export function getTopGains(sessions, unit, limit = 4) {
  const ids = new Set(getFinishedSessions(sessions).flatMap(({ ex }) => ex.map(({ id }) => id)));
  return [...ids]
    .flatMap((id) => {
      const exercise = EXERCISE_BY_ID[id];
      const history = exercise ? getHistory(sessions, id, unit) : [];
      if (history.length < 2) return [];
      const first = getBestScore(history.at(-1), exercise);
      const latest = getBestScore(history[0], exercise);
      return [{ exercise, first, latest, gain: (latest - first) / first }];
    })
    .filter(({ gain }) => gain > 0.005)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, limit);
}
