/** Ties together what was learned, the week ahead, trials, the letter and the weight programme. */
import { addDays, mondayOf, weekdayOf } from '../domain/dates.js';
import { getLeanLifts, getLeanSize, getLeanWeek } from '../domain/lean.js';
import { getLearned } from '../domain/learned.js';
import { getLetter, getLetterMonday } from '../domain/letter.js';
import { getLifeSize, getWeekly } from '../domain/life.js';
import { MOST_HABITS, getHabitKeys, getMainWhy, getWhys, isHabitSafe } from '../domain/steps.js';
import { suggestSize } from '../domain/sizes.js';
import { getWeekGoal } from '../domain/training.js';
import { getTrial, getTrialSize } from '../domain/trials.js';
import { getProfile, today } from './selectors.js';
import { getDaysAway, getMood } from './steps.js';
import { restore, save, state } from './store.js';

const change = (changes) => save('profile', { ...getProfile(), ...changes });

/* What was learned */

export const getMyFacts = () => getLearned({ ...state, profile: getProfile() }, today());

/** @param {string} value `auto` goes by the log again, and `none` is "that is not true". */
export function correct(fact, value) {
  if (fact === 'size') return change({ size: ['auto', 'none'].includes(value) ? undefined : value });
  const settled = value === 'auto' ? undefined : fact === 'day' && value !== 'none' ? Number(value) : value;
  change({ known: { ...getProfile().known, [fact]: settled } });
}

/** The most specific reason wins: today, then this week, then a trial, then the person. */
export function getSuggestedSize() {
  const profile = getProfile();
  const facts = getMyFacts();
  const isHardDay = facts.day.value === weekdayOf(today());
  const weekly = getWeekly(profile, today());
  const prefer =
    getLifeSize(profile, state.days, today()) ??
    (weekly?.size && { size: weekly.size, reason: 'weekly' }) ??
    getTrialSize(profile) ??
    (!profile.size && isHardDay ? { size: 'small', reason: 'hardDay' } : null) ??
    (profile.size ? null : getLeanSize(profile, today()));
  return suggestSize({
    profile,
    sessions: state.sessions,
    days: state.days,
    mood: getMood(),
    daysAway: getDaysAway(),
    today: today(),
    prefer,
    comeback: facts.comeback.value,
  });
}

/* The week */

/** @returns {() => void} Undo. */
export function markDay(date, life) {
  const before = state.days[date];
  save(`days/${date}`, { ...before, date, life: life || undefined });
  return () => restore(`days/${date}`, before);
}

export const getWeekDays = () => {
  const monday = mondayOf(today());
  return Array.from({ length: 14 }, (_, i) => addDays(monday, i)).filter((date) => date >= today());
};

/* Trials */

export const getMyTrial = () => (getProfile().trial ? getTrial(getProfile().trial, state, today()) : null);

const tieWalkToDinner = (profile) => {
  const habits = getHabitKeys(profile);
  if (!habits.includes('walk') && habits.length >= MOST_HABITS) return null;
  return { habits: [...new Set([...habits, 'walk'])], cues: { ...profile.cues, walk: 'dinner' } };
};

export function canTry(id) {
  return id !== 'walk' || (isHabitSafe('walk', getProfile()) && tieWalkToDinner(getProfile()) !== null);
}

export function startTrial(id) {
  change({ ...(id === 'walk' && tieWalkToDinner(getProfile())), trial: { id, since: today() } });
}

/** Ends it, and keeps the change only when they want it. */
export function endTrial(isKept) {
  const profile = getProfile();
  const { id, since, before, after } = getMyTrial();
  const keeps = {
    morning: { known: { ...profile.known, time: 'morning' } },
    evening: { known: { ...profile.known, time: 'evening' } },
    small: { size: 'small' },
    walk: {},
  };
  change({
    ...(isKept && keeps[id]),
    ...(!isKept && id === 'walk' && { cues: { ...profile.cues, walk: undefined } }),
    trial: undefined,
    trials: [...(profile.trials ?? []), { id, since, before, after, isKept }].slice(-10),
  });
}

/* The letter */

export const getMyLetter = () => {
  const profile = getProfile();
  const goal = getWeekGoal(profile);
  // Measured against the goal that week really had.
  const monday = getLetterMonday(today());
  const halved = profile.weekly?.monday === monday && profile.weekly.isHalf;
  const lifts = getLeanLifts(profile, goal.lifts, monday);
  const total = halved ? Math.max(1, Math.ceil((lifts + goal.yoga) / 2)) : lifts + goal.yoga;
  return getLetter(state, today(), { goal: goal.total && total, day: getMyFacts().day.value });
};

export function isLetterNew() {
  const letter = getMyLetter();
  return (
    Boolean(letter) && getProfile().letterRead !== letter.monday && [0, 1, 2].includes(weekdayOf(today()))
  );
}

export const markLetterRead = (monday) =>
  getProfile().letterRead !== monday && change({ letterRead: monday });

export const hasAgreed = ({ target }) => getProfile().weekly?.monday === target;

const canAddBreathing = () => {
  const habits = getHabitKeys(getProfile());
  return habits.includes('breathe') || habits.length < MOST_HABITS;
};

/** Applies the change to the coming week only. @returns {() => void} Undo. */
export function agreeToChange({ change: kind, target, day }) {
  const before = getProfile();
  const plans = {
    lighter: { size: 'small', isHalf: true },
    small: { size: 'small' },
  };
  change({ weekly: { monday: target, kind, ...plans[kind] } });
  if (kind === 'breathe' && canAddBreathing())
    change({ habits: [...new Set([...getHabitKeys(before), 'breathe'])] });
  const undoDay = kind === 'free' && markDay(addDays(target, (day + 6) % 7), 'off');
  return () => {
    save('profile', before);
    if (undoDay) undoDay();
  };
}

/* How the coach talks */

export const setVoice = (voice) => change({ voice });
export const setChat = (chat) => change({ chat });

/* The weight programme */

export const getMyLeanWeek = () => getLeanWeek(getProfile(), today());

/** @param {'lean'|'life'} id */
export function startLean(id, weeks) {
  const prog = { id, weeks, since: today() };
  if (id === 'life') return change({ prog });
  const whys = [...new Set([...getWhys(getProfile()), 'weight'])];
  change({ prog, focus: 'fat', whys, why: getMainWhy(getWhys({ whys })) });
}

export const setLeanLength = (weeks) => change({ prog: { ...getProfile().prog, weeks } });

/** @returns {() => void} Undo. */
export function stopLean() {
  const before = getProfile();
  change({ prog: undefined });
  return () => save('profile', before);
}

export const declineLean = () => change({ leanAsked: true });
export const setScales = (isShown) => change({ hideScales: isShown ? undefined : true });
