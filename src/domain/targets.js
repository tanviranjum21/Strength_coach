/** Weekly and daily targets outside the workouts themselves. */
import { daysBetween, mondayOf, toDateKey } from './dates.js';
import { hasCondition, needsGentlePlan } from './health.js';
import { convertWeight } from './loads.js';

const CARDIO_MINUTES = { muscle: 75, both: 120, fit: 150, fat: 200, health: 150 };
const CARDIO_WITH_CONDITION = 150;
const CARDIO_RAMP = { start: 60, perWeek: 20 };
const SETS_PER_MUSCLE = { new: 6, some: 8, exp: 10 };
const FIRST_FAT_LOSS_SHARE = 0.05;

/** The full weekly goal, before any gradual start. */
export function getFullCardioGoal(profile) {
  const byFocus = CARDIO_MINUTES[profile.focus] || CARDIO_MINUTES.both;
  return Math.max(byFocus, profile.health?.length ? CARDIO_WITH_CONDITION : 0);
}

/** Newcomers with a condition, or aiming for fat loss or health, build up week by week. */
export function getCardioGoal(profile, today = toDateKey()) {
  const full = getFullCardioGoal(profile);
  const startsGently = profile.health?.length || ['fat', 'health'].includes(profile.focus);
  const hasStartDate = /^\d{4}-/.test(profile.since || '');
  if (profile.level !== 'new' || !hasStartDate || !startsGently) return full;
  const weeks = Math.max(0, Math.round(daysBetween(mondayOf(profile.since), mondayOf(today)) / 7));
  return Math.min(full, CARDIO_RAMP.start + CARDIO_RAMP.perWeek * weeks);
}

/** The cardio goal split into sessions, such as 3 × 20 minutes. */
export function getCardioPlan(profile, today) {
  const goal = getCardioGoal(profile, today);
  const sessions = goal <= 80 ? 3 : goal <= 120 ? 4 : 5;
  return { goal, sessions, minutes: Math.ceil(goal / sessions / 5) * 5 };
}

/** Grams a day, to the nearest 5. Lower per kilo where kidney trouble is more common. */
export function getProteinGoal(profile, latestWeight) {
  if (!latestWeight) return null;
  const perKilo = hasCondition(profile, 't2', 'bp', 'heart') ? 1.2 : 1.6;
  return Math.round((convertWeight(latestWeight.w, latestWeight.unit, 'kg') * perKilo) / 5) * 5;
}

/** UK guidelines count a minute of hard effort as two easier ones. */
export const countCardioMinutes = ({ min, hard }) => min * (hard ? 2 : 1);

/** Weekly sets per muscle to aim for. */
export const getSetGoal = (profile) => (needsGentlePlan(profile) ? 4 : SETS_PER_MUSCLE[profile.level]);

/** Progress towards losing the first 5%, or null when that is not the goal. */
export function getFatLossMilestone(profile, weightsOldestFirst) {
  if (profile.focus !== 'fat' || !weightsOldestFirst.length) return null;
  const inUnit = (entry) => convertWeight(entry.w, entry.unit, profile.unit);
  const start = inUnit(weightsOldestFirst[0]);
  const current = inUnit(weightsOldestFirst.at(-1));
  const goal = Math.round(start * (1 - FIRST_FAT_LOSS_SHARE) * 2) / 2;
  const progress = Math.max(0, Math.min(1, (start - current) / (start - goal)));
  return { start, current, goal, progress };
}
