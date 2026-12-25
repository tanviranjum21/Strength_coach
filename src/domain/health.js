/**
 * How health conditions change training. See docs/health-rules.md for the reasoning and sources.
 * These rules keep people safe: change them only with a source, and update the tests with them.
 */

/** Long holds, head-down positions and all-out efforts raise blood pressure sharply. */
const STRAINING_EXERCISES = ['pike', 'plank', 'splank', 'bpullup'];
const GENTLE_REPS = [10, 15];

export function hasCondition(profile, ...conditions) {
  return (profile.health || []).some((condition) => conditions.includes(condition));
}

/** High blood pressure and heart disease call for lighter loads and more reps. */
export const needsGentlePlan = (profile) => hasCondition(profile, 'bp', 'heart');

export function isAllowed(exercise, profile) {
  if (!needsGentlePlan(profile)) return true;
  return !exercise.advanced && !STRAINING_EXERCISES.includes(exercise.id);
}

/** The exercise as this person should do it. */
export function adaptExercise(exercise, profile) {
  if (!needsGentlePlan(profile) || exercise.timed) return exercise;
  const [low, high] = exercise.reps;
  return { ...exercise, reps: [Math.max(GENTLE_REPS[0], low), Math.max(GENTLE_REPS[1], high)] };
}

/**
 * Why lifting must wait for a doctor, or null when it is fine to train.
 * The stricter published blood pressure limit is used: 160 over 100.
 * @returns {'symptoms'|'heart'|'pressureHigh'|'pressureUnknown'|null}
 */
export function getHoldReason(profile) {
  const answers = profile.check || {};
  if (answers.sym === 'yes') return 'symptoms';
  if (hasCondition(profile, 'heart') && answers.heart !== 'yes') return 'heart';
  if (hasCondition(profile, 'bp') && answers.bp !== 'ok') {
    return answers.bp === 'high' ? 'pressureHigh' : 'pressureUnknown';
  }
  // Somebody without the condition can still log a high reading.
  if (answers.bp === 'high') return 'pressureHigh';
  return null;
}

/** The safety answers once a doctor has cleared the given reason. */
export function clearHold(answers, reason, today) {
  const cleared = { ...answers, cleared: today };
  if (reason === 'symptoms') cleared.sym = 'no';
  else if (reason === 'heart') cleared.heart = 'yes';
  else cleared.bp = 'ok';
  return cleared;
}
