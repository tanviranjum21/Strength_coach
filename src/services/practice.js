/** Saves the answers and the finished sessions behind yoga and pelvic floor training. */
import { mondayOf } from '../domain/dates.js';
import { countYogaMinutes, getPelvicPlan, suggestProgramme } from '../domain/practice.js';
import { createId, getProfile, today } from './selectors.js';
import { save, state } from './store.js';

export const getCare = () => getProfile()?.care ?? null;

/** @returns {() => void} Undo. */
export function saveCare(care) {
  const before = getCare();
  save('profile', { ...getProfile(), care });
  return () => save('profile', { ...getProfile(), care: before });
}

export const getSuggestion = () => suggestProgramme(getProfile(), state, today());
export const getPelvic = () => getPelvicPlan(getProfile(), state.practice);
export const getYogaMinutesThisWeek = () => countYogaMinutes(state.practice, mondayOf(today()));

/** @returns {string} The key it was saved under. */
export function logPractice({ kind, program, seconds }) {
  const key = `practice/${createId()}`;
  save(key, {
    date: today(),
    at: Date.now(),
    kind,
    program,
    min: Math.max(1, Math.round(seconds / 60)),
  });
  return key;
}

/** How a round of squeezes felt. A hard one brings the next round down a level. */
export function ratePractice(key, feel) {
  const [collection, id] = key.split('/');
  save(key, { ...state[collection][id], feel });
}
