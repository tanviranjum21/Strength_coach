/** Two weeks of doing one thing differently, next to the two weeks before. Keys are stored in `profile.trial`. */
import { addDays, daysBetween } from './dates.js';
import { getTrainedDays } from './training.js';

export const TRIAL_KEYS = ['morning', 'evening', 'small', 'walk'];
export const TRIAL_DAYS = 14;

const countBetween = (dates, from, to) => dates.filter((date) => date >= from && date <= to).length;

function getDates(id, { days, sessions, practice }) {
  if (id !== 'walk') return [...getTrainedDays({ sessions, practice })];
  return Object.values(days)
    .filter(({ kept }) => kept?.walk)
    .map(({ date }) => date);
}

/** Days with training, or with a walk. A two-week count is small, so it can be chance. */
export function getTrial({ id, since }, log, today) {
  const dates = getDates(id, log);
  const day = Math.min(TRIAL_DAYS, daysBetween(since, today) + 1);
  return {
    id,
    since,
    day,
    isOver: daysBetween(since, today) >= TRIAL_DAYS,
    before: countBetween(dates, addDays(since, -TRIAL_DAYS), addDays(since, -1)),
    after: countBetween(dates, since, addDays(since, TRIAL_DAYS - 1)),
  };
}

export const getTrialSize = ({ trial }) =>
  trial?.id === 'small' ? { size: 'small', reason: 'trial' } : null;
