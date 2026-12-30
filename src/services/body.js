/** Height, body weight and what they are used for: first weights, cardio and an estimate of the energy used. */
import { TYPICAL_KILOS, showsCalories } from '../domain/body.js';
import { chooseActivity, getActivityMet, getSettings } from '../domain/cardio.js';
import { addDays, mondayOf } from '../domain/dates.js';
import {
  getEnergy,
  getExerciseEnergy,
  getWorkoutEnergy,
  getYogaEnergy,
  roundEnergy,
} from '../domain/energy.js';
import { EXERCISE_BY_ID } from '../domain/exercises.js';
import { isPelvic } from '../domain/practice.js';
import { getNextTarget } from '../domain/progression.js';
import { getActiveSession, getProfile, getTrainee, today } from './selectors.js';
import { save, state } from './store.js';

/** Newest first. */
const getCardioEntries = () =>
  Object.values(state.cardio).sort((a, b) => b.date.localeCompare(a.date) || (b.at ?? 0) - (a.at ?? 0));

export const suggestActivity = () => chooseActivity(getTrainee(), getCardioEntries());
export const suggestSettings = (type, isTired) =>
  getSettings(getTrainee(), type, getCardioEntries(), isTired);

const canShow = () => showsCalories(getTrainee());
/** Rounded calories, or null when they are hidden or unknown. */
const toShow = (kcal) => (canShow() && kcal ? roundEnergy(kcal) || null : null);

/** For somebody who gave no weight the estimate is for a typical one, and `isMissingWeight` says so. */
const getBody = () => ({ ...getTrainee(), kilos: getTrainee().kilos ?? TYPICAL_KILOS });

/**
 * What the suggestions need and nobody has said yet. "I would rather not say" is an answer, and somebody who hid the
 * scales is not asked for a weight.
 * @returns {('weight'|'height'|'age'|'sex')[]}
 */
export function getMissingDetails() {
  const { kilos, height, age, sex, care, hideScales } = getTrainee();
  return [
    !kilos && !hideScales && 'weight',
    !height && 'height',
    !(age ?? care?.age) && 'age',
    !(sex ?? care?.sex) && 'sex',
  ].filter(Boolean);
}

export const isMissingWeight = () => canShow() && !getTrainee().kilos;

const measureCardio = ({ type, min, set }) => getEnergy(getBody(), getActivityMet(type, set), min);
export const getCardioCalories = (entry) => toShow(measureCardio(entry));
export const getWorkoutCalories = (session) => toShow(getWorkoutEnergy(getBody(), session));
export const getPlannedCalories = (entry) => toShow(getExerciseEnergy(getBody(), entry, { isPlanned: true }));

/** The ticked sets of one exercise. */
export const getExerciseCalories = (entry) => toShow(getExerciseEnergy(getBody(), entry));

/** Every ticked set counts, also in a workout that is still open, with cardio and yoga. */
function measureDays(isIncluded) {
  const body = getBody();
  const onDays = (collection) => Object.values(collection).filter(({ date }) => isIncluded(date));
  const parts = [
    ...onDays(state.sessions).map((session) => getWorkoutEnergy(body, session)),
    ...onDays(state.cardio).map(measureCardio),
    ...onDays(state.practice)
      .filter((entry) => !isPelvic(entry))
      .map(({ min }) => getYogaEnergy(body, min)),
  ];
  return parts.reduce((total, kcal) => total + (kcal ?? 0), 0);
}

/** 0 before any training, and null when calories are hidden. */
export const getCaloriesToday = () =>
  canShow() ? roundEnergy(measureDays((date) => date === today())) : null;

export function getCaloriesThisWeek() {
  const monday = mondayOf(today());
  return toShow(measureDays((date) => date >= monday));
}

/** Oldest first, and today last. */
export const getCaloriesByDay = (count = 7) =>
  Array.from({ length: count }, (_, i) => {
    const date = addDays(today(), i + 1 - count);
    return { date, kcal: roundEnergy(measureDays((day) => day === date)) };
  });

/** First weights in a workout that is open already follow the new answers. Sets that were done stay. */
function refreshFirstWeights() {
  const session = getActiveSession();
  if (!session) return;
  const ease = session.deload ? 'week' : session.easy ? 'day' : null;
  for (const entry of session.ex) {
    if (!entry.start || !EXERCISE_BY_ID[entry.id].load || entry.sets.some(({ done }) => done)) continue;
    const { w } = getNextTarget(
      getTrainee(),
      state.sessions,
      { ex: entry.id, sets: 1, reps: entry.reps },
      ease,
    );
    entry.sets.forEach((set) => (set.w = w));
  }
  save(`sessions/${session.id}`, session);
}

/** A workout begun in an older version may have no weights yet. What somebody typed stays. */
export function fillMissingWeights() {
  const session = getActiveSession();
  if (!session) return;
  const ease = session.deload ? 'week' : session.easy ? 'day' : null;
  const isEmpty = ({ id, sets }) => EXERCISE_BY_ID[id].load && sets.every(({ w, done }) => !w && !done);
  const empty = session.ex.filter(isEmpty);
  if (!empty.length) return;
  for (const entry of empty) {
    const { w, isStart } = getNextTarget(
      getTrainee(),
      state.sessions,
      { ex: entry.id, sets: 1, reps: entry.reps },
      ease,
    );
    entry.sets.forEach((set) => (set.w = w));
    if (isStart) entry.start = true;
  }
  save(`sessions/${session.id}`, session);
}

/**
 * @param {{ sex?: string, height?: number, weight?: { w: number, unit: string }, hideCalories?: boolean }} facts
 * @param {object} [profile] What to add them to, when it is about to change as well.
 */
export function saveBody({ weight, ...facts }, profile = getProfile()) {
  save('profile', { ...profile, ...facts });
  if (weight) save(`weights/${today()}`, { date: today(), ...weight });
  refreshFirstWeights();
}

export const hideCalories = () => save('profile', { ...getProfile(), hideCalories: true });
