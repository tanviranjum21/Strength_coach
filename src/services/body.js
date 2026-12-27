/** Height, body weight and what they are used for: first weights, cardio and an estimate of the energy used. */
import { showsCalories } from '../domain/body.js';
import { chooseActivity, getActivityMet, getSettings } from '../domain/cardio.js';
import { mondayOf } from '../domain/dates.js';
import { getEnergy, getExerciseEnergy, getWorkoutEnergy, roundEnergy } from '../domain/energy.js';
import { EXERCISE_BY_ID } from '../domain/exercises.js';
import { getNextTarget } from '../domain/progression.js';
import { getActiveSession, getProfile, getSessionsThisWeek, getTrainee, today } from './selectors.js';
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

export const isMissingWeight = () => canShow() && !getTrainee().kilos;

const measureCardio = ({ type, min, set }) => getEnergy(getTrainee(), getActivityMet(type, set), min);
export const getCardioCalories = (entry) => toShow(measureCardio(entry));
export const getWorkoutCalories = (session) => toShow(getWorkoutEnergy(getTrainee(), session));
export const getPlannedCalories = (entry) =>
  toShow(getExerciseEnergy(getTrainee(), entry, { isPlanned: true }));

export function getCaloriesThisWeek() {
  const monday = mondayOf(today());
  const lifting = getSessionsThisWeek().map((session) => getWorkoutEnergy(getTrainee(), session));
  const cardio = getCardioEntries()
    .filter(({ date }) => date >= monday)
    .map(measureCardio);
  return toShow([...lifting, ...cardio].reduce((total, kcal) => total + (kcal ?? 0), 0));
}

/** First weights in a workout that is open already follow the new answers. Sets that were done stay. */
function refreshFirstWeights() {
  const session = getActiveSession();
  if (!session) return;
  const ease = session.deload ? 'week' : session.easy ? 'day' : null;
  for (const entry of session.ex) {
    if (!entry.start || !EXERCISE_BY_ID[entry.id].load || entry.sets.some(({ done }) => done)) continue;
    const { w } = getNextTarget(getTrainee(), state.sessions, { ex: entry.id, sets: 1 }, ease);
    entry.sets.forEach((set) => (set.w = w));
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
