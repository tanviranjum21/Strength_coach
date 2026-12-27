/** Today's small steps, the streak they build, and how somebody feels today. */
import { addDays, daysBetween } from '../domain/dates.js';
import { isWaitingForTeam, countPelvicRounds } from '../domain/practice.js';
import { getHoldReason } from '../domain/health.js';
import { isTrainingDue } from '../domain/life.js';
import {
  DEFAULT_TIMES,
  MOST_HABITS,
  getDaySteps,
  getHabitKeys,
  getJourney,
  getNextHabits,
  isAboutLastNight,
  isHavingAHardTime,
  rankHabits,
} from '../domain/steps.js';
import { getKeptDays, getStreak } from '../domain/streak.js';
import { getTrainedDays, wantsKegels } from '../domain/training.js';
import { getCheckIn, keepCheckIn } from './check-in.js';
import { clearDrafts, getDraft, setDraft } from './drafts.js';
import { getPelvic, getSuggestion } from './practice.js';
import { getProfile, today } from './selectors.js';
import { remove, restore, save, state } from './store.js';
import { getTodays, getWeekLog } from './training.js';

const MOOD_DRAFT = 'mood';
const WALK_MINUTES = 10;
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
}

export const needsATalk = () => isHavingAHardTime(state.days, today());

/** Null when today is for rest, or a doctor has to say yes first. */
function getTraining() {
  const profile = getProfile();
  const { kind, isDone } = getTodays();
  const trained = getTrainedDays(state);
  if (trained.has(today())) return 'done';
  if (kind === 'none' || getHoldReason(profile)) return null;
  if (kind === 'yoga' && profile.care && !getSuggestion()) return null;
  const { goal, dates } = getWeekLog();
  if (dates.length >= goal.total || !isTrainingDue(profile, trained, state.days, today())) return null;
  return isDone ? 'done' : 'todo';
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
    kegels: getKegels(),
    today: today(),
  });

export const getCurrentStreak = () => getStreak(state, getProfile().rem, today());
export const getDaysShownUp = () => getKeptDays(state);
/** Days since the last day shown up before today, or null for somebody new. */
export function getDaysAway() {
  const last = [...getDaysShownUp()]
    .filter((date) => date < today())
    .sort()
    .at(-1);
  return last ? daysBetween(last, today()) : null;
}
export const getProgress = () => getJourney(getDaysShownUp().size);
export const getHabitOffer = () => getNextHabits(getProfile(), getDaysShownUp().size, today());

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
    (key) => !shown.includes(key) && !isAboutLastNight(key),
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
