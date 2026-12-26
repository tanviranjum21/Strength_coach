/** How long training takes. */
export const SECONDS_PER_SET = 45;
/** Minutes set aside for warming up, by the time available. */
export const WARM_UP_MINUTES = { 5: 1, 10: 2, 20: 3, 40: 5, full: 8 };

export const secondsFor = (slot, sets = slot.sets, pace = 1) => sets * (slot.rest + SECONDS_PER_SET) * pace;

export const countSeconds = (slots, pace = 1) =>
  slots.reduce((total, slot) => total + secondsFor(slot, slot.sets, pace), 0);

/** Left open since yesterday, a clock says nothing useful. */
const LONGEST_WORKOUT_SECONDS = 4 * 60 * 60;

/**
 * Seconds since the workout began and, with a time limit, the seconds left. Null for one left open for hours.
 * @returns {{ elapsed: number, limit: number|null, left: number|null } | null} `limit` in minutes.
 */
export function getWorkoutClock({ start, checkIn }, now) {
  const elapsed = Math.max(0, Math.floor((now - start) / 1000));
  if (elapsed > LONGEST_WORKOUT_SECONDS) return null;
  const limit = Number(checkIn?.time) || null;
  return { elapsed, limit, left: limit && limit * 60 - elapsed };
}
