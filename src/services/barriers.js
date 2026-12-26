/** Why something did not happen today. Kept with the log only for people who agreed to that. */
import { REASONS, getPattern } from '../domain/barriers.js';
import { suggestSize } from '../domain/sizes.js';
import { getDraft, setDraft } from './drafts.js';
import { getProfile, today } from './selectors.js';
import { getDaysAway, getMood } from './steps.js';
import { restore, save, state } from './store.js';

const DRAFT = 'reasons';

const hasAskedToday = () => getDraft(DRAFT)?.date === today();

/** Every time for training, and once a day for the small things. */
export const shouldAskWhy = (key) => !getProfile().noReasons && (key === 'train' || !hasAskedToday());

export const isKeepingReasons = () => Boolean(getProfile().reasonsAgreed);

export function setAskWhy(isOn) {
  save('profile', { ...getProfile(), noReasons: isOn ? undefined : true });
}

export const noteAsked = () => setDraft(DRAFT, { date: today() });

/** @param {boolean} mayKeep Whether they ticked the box this time. */
export function giveReason(key, reason, mayKeep) {
  if (!REASONS.includes(reason)) return;
  noteAsked();
  if (mayKeep && !isKeepingReasons()) save('profile', { ...getProfile(), reasonsAgreed: today() });
  if (!isKeepingReasons()) return;
  const date = today();
  const day = state.days[date];
  save(`days/${date}`, { ...day, date, reasons: { ...day?.reasons, [key]: reason } });
}

/** Takes the agreement back and erases every answer. @returns {() => void} Undo. */
export function forgetReasons() {
  const before = getProfile();
  const erased = Object.entries(state.days).filter(([, day]) => day.reasons);
  for (const [id, { reasons: _reasons, ...day }] of erased) save(`days/${id}`, day);
  save('profile', { ...before, reasonsAgreed: null });
  return () => {
    for (const [id, day] of erased) restore(`days/${id}`, day);
    save('profile', { ...getProfile(), reasonsAgreed: before.reasonsAgreed });
  };
}

export const getMyPattern = () => getPattern(state, today());

export const getSuggestedSize = () =>
  suggestSize({
    profile: getProfile(),
    sessions: state.sessions,
    days: state.days,
    mood: getMood(),
    daysAway: getDaysAway(),
    today: today(),
  });

/** @param {string|undefined} size Undefined lets the app suggest one again. */
export const setUsualSize = (size) => save('profile', { ...getProfile(), size });
