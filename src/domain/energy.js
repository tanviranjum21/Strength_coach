/**
 * Energy used by training, as an estimate. Sources are in docs/health-rules.md.
 * It counts what training adds to what the body would have used at rest, so it is lower than on most machines.
 */
import { getAge, getSex } from './body.js';
import { EXERCISE_BY_ID } from './exercises.js';
import { SECONDS_PER_SET } from './duration.js';

/** Multiples of resting energy, from the 2024 Adult Compendium of Physical Activities. */
const LIFTING = { loaded: 3.5, unloaded: 3 };
/** Hatha and general yoga, from the same tables. */
const YOGA = 2.3;
const HOURS_A_DAY = 24;
const USUAL_REST = 90;

/** Calories an hour at rest: Mifflin-St Jeor when the height is known, otherwise one per kilo. */
export function getRestingPerHour(profile) {
  const { kilos, height } = profile;
  if (!height) return kilos;
  const bySex = { m: 5, f: -161 }[getSex(profile)] ?? -78;
  return (10 * kilos + 6.25 * height - 5 * getAge(profile) + bySex) / HOURS_A_DAY;
}

/** @returns {number|null} Null without a body weight, or for an activity nobody has measured. */
export function getEnergy(profile, met, minutes) {
  if (!profile.kilos || !met || !minutes) return null;
  return Math.max(0, ((met * profile.kilos - getRestingPerHour(profile)) * minutes) / 60);
}

/** One exercise of a workout. Sets that are not ticked count only when `isPlanned`. */
export function getExerciseEnergy(profile, entry, { isPlanned = false } = {}) {
  const sets = entry.sets.filter((set) => isPlanned || set.done).length;
  const minutes = (sets * (SECONDS_PER_SET + (entry.rest || USUAL_REST))) / 60;
  const exercise = EXERCISE_BY_ID[entry.id];
  const met = exercise?.pattern === 'yoga' ? YOGA : LIFTING[exercise?.load ? 'loaded' : 'unloaded'];
  return getEnergy(profile, met, minutes);
}

export const getWorkoutEnergy = (profile, session) =>
  session.ex.reduce((total, entry) => total + (getExerciseEnergy(profile, entry) ?? 0), 0);

export const getYogaEnergy = (profile, minutes) => getEnergy(profile, YOGA, minutes);

/** Rounded, because it is not more exact than that. */
export const roundEnergy = (kcal) => (kcal < 50 ? Math.round(kcal / 5) * 5 : Math.round(kcal / 10) * 10);
