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

const CARDIO_ON_A_TRAINING_DAY = { usual: 10, more: 15 };
const MUCH_CARDIO = 120;
const LONGEST_CARDIO = 40;

/**
 * Today's part of the weekly cardio: a short one after training, and the rest of it on the days between.
 * @param {object} options
 * @param {number} options.goal Minutes a week.
 * @param {number} options.before Minutes this week before today, so that the target stays put during the day.
 * @param {number} options.trainingDaysLeft This week, after today.
 * @param {number} options.daysLeft This week, today included.
 * @returns {number} Minutes, or 0 when the week's cardio is done.
 */
export function getCardioToday({ goal, before, isTrainingDay, trainingDaysLeft, daysLeft }) {
  const left = goal - before;
  if (left <= 0) return 0;
  const short = CARDIO_ON_A_TRAINING_DAY[goal > MUCH_CARDIO ? 'more' : 'usual'];
  if (isTrainingDay) return short;
  const share = (left - short * trainingDaysLeft) / Math.max(1, daysLeft - trainingDaysLeft);
  return Math.min(LONGEST_CARDIO, Math.max(10, Math.ceil(share / 5) * 5));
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
