/** Turns the log into one line of coaching and a short list of what to do next. */
import { HOLD_MESSAGES } from '../content/hold-messages.js';
import { addDays, daysBetween, weekdayOf } from '../domain/dates.js';
import { EXERCISE_BY_ID } from '../domain/exercises.js';
import { getHoldReason, hasCondition, needsGentlePlan } from '../domain/health.js';
import { getBestScore, getHistory, getNextTarget } from '../domain/progression.js';
import { buildWeek, getFinishedSessions, getNextWorkoutIndex, isLighterWeek } from '../domain/schedule.js';
import { isPelvic } from '../domain/practice.js';
import { doesLift, getWeekGoal, getYogaDates } from '../domain/training.js';
import { getCardioGoal } from '../domain/targets.js';
import { formatNumber, pluralize } from '../content/format.js';
import { READING_TYPES } from '../content/readings.js';
import { account } from './account.js';
import { getLatest, getUsefulTypes } from './readings.js';
import {
  getActiveSession,
  getCardioMinutesThisWeek,
  getProfile,
  getTrainee,
  getProteinTarget,
  getProteinToday,
  getSessionsThisWeek,
  getWeightsOldestFirst,
  today,
} from './selectors.js';
import { state, userId } from './store.js';
import { getTodays, getWeekLog } from './training.js';

const MAX_STEPS = 3;

/** An exercise that has not improved over its last three sessions. */
function findStalledExercise(profile) {
  const slots = buildWeek(profile).flatMap((workout) => workout.slots);
  const stalled = slots.find(({ ex }) => {
    const exercise = EXERCISE_BY_ID[ex];
    const history = getHistory(state.sessions, ex, profile.unit, { includeLighter: false });
    if (history.length <= 3) return false;
    const recent = history.slice(0, 3).map((entry) => getBestScore(entry, exercise));
    return Math.max(...recent) <= getBestScore(history[3], exercise);
  });
  return stalled && EXERCISE_BY_ID[stalled.ex];
}

const wasMostlyHard = (session) =>
  session.ex.filter((entry) => entry.effort === 'hard').length > session.ex.length / 2;

function getYogaNote() {
  const { goal, yoga } = getWeekLog();
  if (!goal.total) return 'Keep it small. The same step at the same time of day is what turns into a habit.';
  const all = getYogaDates(state.practice);
  if (!all.length) {
    return 'Start with the easier version of each pose. A stretch should feel firm, never sharp, and you should always be able to breathe slowly.';
  }
  const daysOff = daysBetween(all.at(-1), today());
  if (daysOff >= 10) return `It has been ${daysOff} days. Five minutes today is enough to get going again.`;
  const left = goal.yoga - yoga.length;
  if (left <= 0) return 'You have done your yoga for this week. More is fine if it feels good.';
  return `${pluralize(left, 'session')} left this week. Try to breathe a little slower than last time.`;
}

export function getCoachNote() {
  const profile = getProfile();
  if (!doesLift(profile)) return getYogaNote();
  const finished = getFinishedSessions(state.sessions);
  const doneThisWeek = getSessionsThisWeek().length;
  if (!finished.length) {
    const spare = needsGentlePlan(profile) ? 'four or five' : 'two or three';
    return `Leave ${spare} reps in the tank on every set this week. Learning the movements comes first, and the weight follows.`;
  }
  const daysOff = daysBetween(finished[0].date, today());
  if (daysOff >= 10) {
    return `It has been ${daysOff} days. Start with one workout, and do not try to make up what you missed.`;
  }
  if (doneThisWeek >= profile.days) {
    return `All ${profile.days} workouts are done this week. Muscle grows while you recover, so eat well and sleep seven hours or more.`;
  }
  if (isLighterWeek(profile, state.sessions)) {
    return 'This is a lighter week after five solid ones. Fewer sets and less weight will let you push again next week.';
  }
  const stalled = findStalledExercise(profile);
  if (stalled) {
    return `${stalled.name} has not moved in three sessions. Check sleep and protein first, then swap it for a similar exercise for a few weeks.`;
  }
  if (finished.length >= 3 && finished.slice(0, 3).every(wasMostlyHard)) {
    return 'Your last three workouts mostly felt very hard. Stop each set one rep sooner this week.';
  }
  const daysLeft = 7 - ((weekdayOf(today()) + 6) % 7);
  const workoutsLeft = profile.days - doneThisWeek;
  if (workoutsLeft >= daysLeft) {
    return `${pluralize(workoutsLeft, 'workout')} left and ${pluralize(daysLeft, 'day')} to go this week. Today is a good day to train.`;
  }
  return `${pluralize(workoutsLeft, 'workout')} left this week. Try to beat last time by one rep on at least one exercise.`;
}

/** @typedef {{ title: string, detail: string, action?: string, value?: string, label?: string }} Step */

/** @returns {Step} */
function getWorkoutStep(profile, nextWorkout) {
  const holdReason = getHoldReason(profile);
  if (holdReason) {
    return {
      title: HOLD_MESSAGES[holdReason].title,
      detail: 'Your workouts are waiting until then.',
      action: 'go:today',
      label: 'Read more',
    };
  }
  const active = getActiveSession();
  const { kind, isDone } = getTodays();
  if (kind === 'none' && !active) {
    return {
      title: 'Take today’s next small step',
      detail: 'One is enough.',
      action: 'go:today',
      label: 'Open',
    };
  }
  if (kind === 'yoga' && !active) {
    return isDone
      ? { title: 'Rest until your next session', detail: 'Yoga is done for today.' }
      : { title: 'Do today’s yoga', detail: 'Five minutes counts.', action: 'go:yoga', label: 'Open' };
  }
  if (active) {
    return {
      title: 'Finish your workout',
      detail: `${active.name} is still open.`,
      action: 'workout:resume',
      label: 'Continue',
    };
  }
  const thisWeek = getSessionsThisWeek();
  if (thisWeek.some((session) => session.date === today())) {
    return {
      title: 'Recover until your next workout',
      detail: `${nextWorkout.name} is next. Give sore muscles about 48 hours.`,
    };
  }
  if (thisWeek.length >= profile.days) {
    return { title: 'Enjoy your rest', detail: `All ${profile.days} workouts are done this week.` };
  }
  return {
    title: `Do ${nextWorkout.name}`,
    detail: `${pluralize(profile.days - thisWeek.length, 'workout')} left to hit ${profile.days} this week.`,
    action: 'workout:start',
    label: 'Start',
  };
}

function needsToMove(profile) {
  if (getHoldReason(profile) || !hasCondition(profile, 'pre', 't2')) return false;
  const lastActive = [
    ...getFinishedSessions(state.sessions),
    ...Object.values(state.cardio),
    ...Object.values(state.practice).filter((entry) => !isPelvic(entry)),
  ]
    .map((entry) => entry.date)
    .sort()
    .at(-1);
  return Boolean(lastActive) && lastActive < addDays(today(), -2);
}

const isRecentlyMeasured = (type) => getLatest(type)?.date > addDays(today(), -7);

/** @returns {Step|null} */
function getHeavierStep(profile, nextWorkout) {
  const isLighter = isLighterWeek(profile, state.sessions);
  for (const slot of nextWorkout.slots) {
    const exercise = EXERCISE_BY_ID[slot.ex];
    const [last] = getHistory(state.sessions, slot.ex, profile.unit, { includeLighter: false });
    if (!exercise.load || !last) continue;
    const target = getNextTarget(getTrainee(), state.sessions, slot, isLighter ? 'week' : null);
    if (target.w > Math.max(...last.sets.map((set) => set.w || 0))) {
      return {
        title: `Go up to ${formatNumber(target.w)} ${profile.unit} on ${exercise.name}`,
        detail: `You earned it last time. It comes up in ${nextWorkout.name}.`,
      };
    }
  }
  return null;
}

/** The most useful things to do now, most important first. */
export function getNextSteps() {
  const profile = getProfile();
  const nextWorkout = buildWeek(profile)[getNextWorkoutIndex(profile, state.sessions)];
  const logStep = (value) => ({ action: 'go:field', value, label: 'Log it' });
  const steps = [getWorkoutStep(profile, nextWorkout)];

  if (needsToMove(profile)) {
    steps.push({
      title: 'Move today',
      detail: 'More than two days without activity lets blood sugar creep up. A walk counts.',
      ...logStep('cardio'),
    });
  }
  const due = getUsefulTypes(profile).find((type) => !isRecentlyMeasured(type));
  if (due) {
    steps.push({
      title: `Log your ${READING_TYPES[due].toLowerCase()}`,
      detail: 'A reading a week shows how your training is helping.',
      action: 'go:health',
      label: 'Log it',
    });
  }
  if (account && !userId) {
    steps.push({
      title: 'Save your progress to an account',
      detail: 'Right now it is only on this device.',
      action: 'go:account',
      label: 'Sign in',
    });
  }
  if (getWeekGoal(profile).total && !profile.rem?.days?.length) {
    steps.push({
      title: 'Pick your training days',
      detail: 'The other days ask only for something small.',
      action: 'streak:choose-days',
      label: 'Choose',
    });
  }
  const heavier = doesLift(profile) && getHeavierStep(profile, nextWorkout);
  if (heavier) steps.push(heavier);

  const proteinGoal = getProteinTarget();
  const protein = getProteinToday();
  if (proteinGoal && protein < proteinGoal) {
    steps.push({
      title: `Eat ${proteinGoal - protein} g more protein today`,
      detail: `You are at ${protein} of ${proteinGoal} g.`,
      ...logStep('protein'),
    });
  }
  const cardioLeft = getCardioGoal(profile) - getCardioMinutesThisWeek();
  if (cardioLeft > 0) {
    steps.push({
      title: `Get ${Math.min(30, cardioLeft)} minutes of cardio`,
      detail: `${cardioLeft} minutes left this week. A brisk walk counts.`,
      ...logStep('cardio'),
    });
  }
  const lastWeighIn = getWeightsOldestFirst().at(-1);
  const weighInAge = lastWeighIn ? daysBetween(lastWeighIn.date, today()) : null;
  if (weighInAge === null || weighInAge > 6) {
    steps.push({
      title: 'Weigh yourself',
      detail: lastWeighIn ? `Your last weigh-in was ${weighInAge} days ago.` : 'It sets your protein target.',
      ...logStep('weight'),
    });
  }
  return steps.slice(0, MAX_STEPS);
}
