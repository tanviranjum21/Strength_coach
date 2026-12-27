/** Today's steps, the streak they build, and how somebody feels today. */
import { addDays, daysBetween, mondayOf } from '../domain/dates.js';
import { isWaitingForTeam, countPelvicRounds } from '../domain/practice.js';
import { getHoldReason } from '../domain/health.js';
import { getWeekly, isDayOff, isTrainingDue } from '../domain/life.js';
import { getMovedTo } from '../domain/pause.js';
import {
  DEFAULT_TIMES,
  MOST_HABITS,
  getDaySteps,
  getHabitKeys,
  getJourney,
  getNextHabits,
  isAboutLastNight,
  isHavingAHardTime,
  isStepLeft,
  isWholeDay,
  rankHabits,
} from '../domain/steps.js';
import { getActiveDays, getKeptDays, getStreakState } from '../domain/streak.js';
import { countCardioMinutes, getCardioGoal, getCardioToday } from '../domain/targets.js';
import { countSets, doesLift, getTrainedDays, getYogaDates, wantsKegels } from '../domain/training.js';
import { getCheckIn, keepCheckIn } from './check-in.js';
import { clearDrafts, getDraft, setDraft } from './drafts.js';
import { getPelvic, getSuggestion } from './practice.js';
import { createId, getCardioMinutesThisWeek, getProfile, today } from './selectors.js';
import { remove, restore, save, state, whenSaved } from './store.js';
import { getTodays, getWeekLog } from './training.js';

const MOOD_DRAFT = 'mood';
const WALK_MINUTES = 10;
/** Enough on a tired day, and on one that is different. */
const SHORT_CARDIO = 10;
/** Steps that also fill one of the daily plates. */
const PLATE_OF = { water: 'drinks', veg: 'veg' };

export const getTimes = () => ({ ...DEFAULT_TIMES, ...getProfile() });
const getDay = () => state.days[today()] ?? {};

/** Kept with the log only for people who agreed. For everybody else it lasts until the end of the day. */
export function getMood() {
  const draft = getDraft(MOOD_DRAFT);
  return getDay().mood ?? (draft?.date === today() ? draft.mood : undefined);
}

export function setMood(mood) {
  const date = today();
  if (getProfile().selfAgreed) save(`days/${date}`, { ...getDay(), date, mood: mood ?? undefined });
  if (mood) setDraft(MOOD_DRAFT, { date, mood });
  else clearDrafts(MOOD_DRAFT);
  // The workout is fitted to it as well.
  const checkIn = getCheckIn();
  if (['tired', 'rough'].includes(mood)) keepCheckIn({ ...checkIn, feel: 'tired' });
  else if (checkIn.feel === 'tired') keepCheckIn({ ...checkIn, feel: 'ok' });
  settleDay();
}

export const needsATalk = () => isHavingAHardTime(state.days, today());

/** Today's workout when it was ended with too many sets left, or undefined. */
export function getShortWorkout() {
  const finished = Object.values(state.sessions).filter(
    ({ date, status }) => date === today() && status === 'done',
  );
  return finished.some((session) => countSets(session).isEnough) ? undefined : finished[0];
}

/** A workout that somebody moved to today, or undefined. */
export function getMoved() {
  const profile = getProfile();
  const canTrain = doesLift(profile) && !isDayOff(profile, state.days, today());
  return canTrain ? getMovedTo(state.sessions, today()) : undefined;
}

/** Null when today is for rest, or a doctor has to say yes first. */
function getTraining() {
  const profile = getProfile();
  const { kind, isDone } = getTodays();
  const trained = getTrainedDays(state);
  if (trained.has(today())) {
    const didYoga = getYogaDates(state.practice, today()).length > 0;
    return !didYoga && getShortWorkout() ? 'short' : 'done';
  }
  if (kind === 'none' || getHoldReason(profile)) return null;
  if (getDay().pause === 'moved') return null;
  if (getMoved()) return 'todo';
  if (kind === 'yoga' && profile.care && !getSuggestion()) return null;
  const { goal, dates } = getWeekLog();
  if (dates.length >= goal.total || !isTrainingDue(profile, trained, state.days, today())) return null;
  return isDone ? 'done' : 'todo';
}

/** Cardio belongs to a plan with lifting. Everybody else has the walk as a habit. */
export function getCardio() {
  const profile = getProfile();
  const life = getDay().life;
  if (!doesLift(profile) || getHoldReason(profile)) return null;
  if (isDayOff(profile, state.days, today()) || life === 'fasting') return null;
  const done = Object.values(state.cardio)
    .filter(({ date }) => date === today())
    .reduce((sum, entry) => sum + countCardioMinutes(entry), 0);
  // Moving the workout does not turn the day into a long cardio day.
  const isTrainingToday = Boolean(getTraining()) || Boolean(getDay().pause);
  const { goal: week, dates } = getWeekLog();
  const trainedBefore = dates.filter((date) => date < today()).length;
  const daysLeft = 7 - daysBetween(mondayOf(today()), today());
  const goal = getCardioToday({
    goal: getCardioGoal(profile) * (getWeekly(profile, today())?.isHalf ? 0.5 : 1),
    before: getCardioMinutesThisWeek() - done,
    isTrainingDay: isTrainingToday,
    trainingDaysLeft: Math.min(
      daysLeft - 1,
      Math.max(0, week.total - trainedBefore - (isTrainingToday ? 1 : 0)),
    ),
    daysLeft,
  });
  if (!goal) return null;
  return { done, goal: getMood() === 'tired' || life ? Math.min(goal, SHORT_CARDIO) : goal };
}

function getKegels() {
  const profile = getProfile();
  if (!wantsKegels(profile, state.practice) || isWaitingForTeam(profile.care)) return null;
  // One round makes it a step. The others are on the Kegels screen.
  return { done: countPelvicRounds(state.practice, today()), rounds: 1, ofDay: getPelvic().rounds };
}

export const getSteps = () =>
  getDaySteps({
    profile: getProfile(),
    day: { ...getDay(), mood: getMood() },
    training: getTraining(),
    cardio: getCardio(),
    kegels: getKegels(),
    today: today(),
  });

export const getMyStreakState = () => getStreakState(state, getProfile().rem, today());
export const getCurrentStreak = () => getMyStreakState().streak;
export const getFinishedDays = () => getKeptDays(state);
/** Days since anything was done before today, or null for somebody new. */
export function getDaysAway() {
  const last = [...getActiveDays(state)]
    .filter((date) => date < today())
    .sort()
    .at(-1);
  return last ? daysBetween(last, today()) : null;
}
export const getProgress = () => getJourney(getFinishedDays().size);
export const getHabitOffer = () => getNextHabits(getProfile(), getFinishedDays().size, today());

/**
 * Marks today as finished once every step is done, and notes what is left for the evening's notification.
 * A finished day opens again only when something is taken back, never because the plan changed.
 * @param {boolean} [isTakenBack]
 */
export function settleDay(isTakenBack = false) {
  if (!getProfile()) return;
  const date = today();
  const day = state.days[date];
  const steps = getSteps();
  const full = isWholeDay(steps) || (day?.full && !isTakenBack) || undefined;
  const isStarted = steps.some(({ status }) => status === 'done');
  // Nothing that would say how somebody feels, or why they are here.
  const open = steps.filter((step) => isStepLeft(step) && step.key !== 'kegels').map(({ key }) => key);
  const left = !full && isStarted && getMood() !== 'rough' && open.length ? open : undefined;
  if (full === day?.full && String(left) === String(day?.left)) return;
  save(`days/${date}`, { ...day, date, full, left });
}
whenSaved(settleDay);

/** Adds cardio to the log, with the speed or other settings when known. @returns {() => void} Undo. */
export function logCardio({ type, min, hard = false, set }) {
  const date = today();
  const before = state.days[date];
  const key = `cardio/${createId()}`;
  save(key, { date, type, min, hard, ...(set && { set }), at: Date.now() });
  if (min >= WALK_MINUTES) markKept('walk');
  return () => {
    remove(key);
    restore(`days/${date}`, before);
  };
}

/** Marks a step as kept from anywhere in the app. */
export function markKept(key) {
  const date = today();
  const day = getDay();
  if (day.kept?.[key]) return;
  save(`days/${date}`, { ...day, date, kept: { ...day.kept, [key]: true } });
}

/** @returns {() => void} Undo. */
export function answerStep(key, isKept) {
  const date = today();
  const entry = `days/${date}`;
  const before = state.days[date];
  const next = { ...before, date, kept: { ...before?.kept, [key]: isKept } };
  const plate = isKept && PLATE_OF[key];
  if (plate) next[plate] = (before?.[plate] ?? 0) + 1;
  save(entry, next);
  const walk = `cardio/${date}-walk`;
  const isWalk = key === 'walk' && isKept;
  if (isWalk) save(walk, { date, type: 'Walk', min: WALK_MINUTES, hard: false });
  return () => {
    restore(entry, before);
    if (isWalk) remove(walk);
  };
}

/** Starts tomorrow, so a finished day stays finished. @returns {() => void} Undo. */
export function addHabit(key) {
  const before = getProfile();
  save('profile', {
    ...before,
    habits: [...getHabitKeys(before), key],
    newHabit: { key, from: addDays(today(), 1) },
    habitsAsked: today(),
  });
  return () => save('profile', before);
}

export const postponeHabit = () => save('profile', { ...getProfile(), habitsAsked: today() });

/** Things that can still be picked for today. Last night is over, so those are left out. */
export function getExtras() {
  const shown = getSteps().map(({ key }) => key);
  const profile = getProfile();
  return [...rankHabits(profile), ...(profile.own ?? []).map(({ id }) => id)].filter(
    // Cardio is the walk already.
    (key) => !shown.includes(key) && !isAboutLastNight(key) && !(key === 'walk' && shown.includes('cardio')),
  );
}

/** For today only, on top of the usual steps or in place of one. @returns {() => void} Undo. */
export function pickForToday(key, insteadOf) {
  const date = today();
  const before = state.days[date];
  const extra = [...(before?.extra ?? []).filter((other) => other !== key), key];
  const dropped = (before?.dropped ?? []).filter((other) => other !== key);
  if (insteadOf) dropped.push(insteadOf);
  save(`days/${date}`, { ...before, date, extra, dropped });
  return () => restore(`days/${date}`, before);
}

const saveHabits = (changes) => save('profile', { ...getProfile(), ...changes });

/** @returns {'many'|'last'|null} Why it was not possible, or null. */
export function toggleHabit(key, isOn) {
  const habits = getHabitKeys(getProfile());
  if (isOn && habits.length >= MOST_HABITS) return 'many';
  if (!isOn && habits.length === 1) return 'last';
  saveHabits({
    habits: isOn ? [...habits, key] : habits.filter((other) => other !== key),
    // Nobody can say yet how last night went with something chosen just now.
    ...(isOn && isAboutLastNight(key) && { newHabit: { key, from: addDays(today(), 1) } }),
  });
  return null;
}

export const setCue = (key, cue) => saveHabits({ cues: { ...getProfile().cues, [key]: cue || undefined } });

export const setHabitTime = (field, time) => saveHabits({ [field]: time });

/** @returns {boolean} Whether it fits in the day already. */
export function addOwnHabit(name) {
  const { own = [] } = getProfile();
  const habits = getHabitKeys(getProfile());
  const id = `own-${Date.now().toString(36)}`;
  const isOn = habits.length < MOST_HABITS;
  saveHabits({ own: [...own, { id, name }], habits: isOn ? [...habits, id] : habits });
  return isOn;
}

/** @returns {(() => void) | null} Undo, or null when it is the only habit. */
export function removeOwnHabit(id) {
  const before = getProfile();
  const habits = getHabitKeys(before).filter((key) => key !== id);
  if (!habits.length) return null;
  saveHabits({ own: before.own.filter((habit) => habit.id !== id), habits });
  return () => save('profile', before);
}
