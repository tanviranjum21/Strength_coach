/**
 * What somebody trains: `profile.train` is lift, mix, yoga or none (only small habits), and `profile.yogaDays` how often they do yoga.
 * Profiles from before that choice have neither. They keep every tab, and yoga stays an extra.
 */
import { addDays, mondayOf, weekdayOf } from './dates.js';
import { getProgrammes, isPelvic } from './practice.js';
import { isOwnPlan } from './own-plan.js';
import { getFinishedSessions } from './schedule.js';

export const TRAINING = ['lift', 'mix', 'yoga', 'none'];
const USUAL_YOGA_DAYS = { mix: 2, yoga: 3 };
const YOGA_DAY_OPTIONS = { mix: [1, 2, 3, 4], yoga: [2, 3, 4, 5, 7] };

export const doesLift = ({ train }) => !['yoga', 'none'].includes(train);
export const doesYoga = ({ train }) => !['lift', 'none'].includes(train);

/** Lifting days and yoga days together fit in one week. */
export const getYogaDayOptions = ({ train, days }) =>
  (YOGA_DAY_OPTIONS[train] ?? []).filter((count) => train === 'yoga' || count + days <= 7);

/** The saved number of yoga days, or the usual one where it does not fit. */
export function getYogaDays(profile) {
  const options = getYogaDayOptions(profile);
  if (options.includes(profile.yogaDays)) return profile.yogaDays;
  return options.includes(USUAL_YOGA_DAYS[profile.train])
    ? USUAL_YOGA_DAYS[profile.train]
    : (options[0] ?? 0);
}

export function getWeekGoal(profile) {
  const lifts = doesLift(profile) ? profile.days : 0;
  const yoga = getYogaDays(profile);
  return { lifts, yoga, total: lifts + yoga };
}

/** Oldest first. Two sessions on one day count once. */
export const getYogaDates = (practice, since = '') => [
  ...new Set(
    Object.values(practice)
      .filter((entry) => !isPelvic(entry) && entry.date >= since)
      .map(({ date }) => date)
      .sort(),
  ),
];

/** A workout counts for the day once most of its sets are ticked, so one can be left out for a sore joint. */
const ENOUGH_SETS = 0.75;
export function countSets({ ex }) {
  const sets = ex.flatMap((entry) => entry.sets);
  const done = sets.filter((set) => set.done).length;
  const needed = Math.ceil(sets.length * ENOUGH_SETS);
  return { done, total: sets.length, needed, isEnough: done >= needed };
}

/** Every day with a workout or yoga. Kegels are too short to count. supabase/reminders.sql repeats this. */
export const getTrainedDays = ({ sessions, practice = {} }) =>
  new Set([...getFinishedSessions(sessions).map(({ date }) => date), ...getYogaDates(practice)]);

/**
 * What is up today. In a mix, yoga goes on the day after lifting, while the muscles recover, and fills the week
 * once the lifting is done.
 * @returns {{ kind: 'lift'|'yoga'|'none', isDone: boolean }}
 */
export function getTodaysTraining(profile, { sessions, practice }, today) {
  const goal = getWeekGoal(profile);
  const yogaDates = getYogaDates(practice, mondayOf(today));
  const didYoga = yogaDates.includes(today);
  if (!goal.total) return { kind: 'none', isDone: didYoga };
  if (!goal.lifts) return { kind: 'yoga', isDone: didYoga };

  const liftDates = getFinishedSessions(sessions).map(({ date }) => date);
  if (liftDates.includes(today)) return { kind: 'lift', isDone: true };
  if (!goal.yoga) return { kind: 'lift', isDone: false };
  if (didYoga) return { kind: 'yoga', isDone: true };

  const canDoYoga = !profile.care || getProgrammes(profile).length > 0;
  // Somebody who built their own week decides which days are for lifting.
  if (isOwnPlan(profile)) {
    const isPlanned = profile.myWeek.days.some(({ wd }) => wd === weekdayOf(today));
    return { kind: !isPlanned && canDoYoga && yogaDates.length < goal.yoga ? 'yoga' : 'lift', isDone: false };
  }
  const isRecovering = liftDates.includes(addDays(today, -1));
  const isLiftingDone = liftDates.filter((date) => date >= mondayOf(today)).length >= goal.lifts;
  const isYogaNext = canDoYoga && yogaDates.length < goal.yoga && (isRecovering || isLiftingDone);
  return { kind: isYogaNext ? 'yoga' : 'lift', isDone: false };
}

const KEGEL_NEEDS = ['leaks', 'erect'];

/** Kegels answer a specific need, so they stay out of sight until somebody asks for them. */
export const wantsKegels = ({ care }, practice) =>
  Boolean(
    care &&
    (care.kegels ??
      (care.aims?.some((aim) => KEGEL_NEEDS.includes(aim)) || Object.values(practice).some(isPelvic))),
  );

const STAGES_WITH_LEAKS = ['preg', 'baby6', 'meno', 'pros'];
/** People who often need them and have not said yes or no. */
export const mayNeedKegels = ({ care }, practice) =>
  care?.kegels === undefined && STAGES_WITH_LEAKS.includes(care?.stage) && !wantsKegels({ care }, practice);
