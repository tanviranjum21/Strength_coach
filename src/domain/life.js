/** Days that are different, and one week made lighter. Keys are stored in `days/<date>.life`, so never rename them. */
import { addDays, mondayOf, weekdayOf } from './dates.js';
import { hasCondition } from './health.js';
import { isTrainingDay } from './steps.js';

export const LIFE_KEYS = ['late', 'night', 'travel', 'kids', 'fasting', 'off'];
const LONGEST_GAP = 7;
/** The size that has a chance on such a day. */
const LIFE_SIZES = { late: 'mid', travel: 'mid', kids: 'small', fasting: 'small' };

/** Training moves off these days. Fasting with type 2 diabetes is for a diabetes team to plan, not for an app. */
export function isDayOff(profile, days, date) {
  const life = days[date]?.life;
  return ['night', 'off'].includes(life) || (life === 'fasting' && hasCondition(profile, 't2'));
}

/** Like isTrainingDay(), but a chosen day that was marked off moves to the next free one. */
export function isTrainingDue(profile, trained, days, today) {
  if (isDayOff(profile, days, today)) return false;
  // A workout that moved to a day of its own was not missed.
  const settled = new Set([...trained, ...Object.keys(days).filter((date) => days[date].pause === 'moved')]);
  if (isTrainingDay(profile, settled, today)) return true;
  const { days: chosen, since } = profile.rem;
  for (let ago = 1; ago <= LONGEST_GAP; ago++) {
    const day = addDays(today, -ago);
    if (!isDayOff(profile, days, day)) return false;
    if (chosen.includes(weekdayOf(day)) && day >= since && !settled.has(day)) return true;
  }
  return false;
}

/** What a marked day suggests, or null. */
export function getLifeSize(profile, days, today) {
  const life = days[today]?.life;
  return LIFE_SIZES[life] ? { size: LIFE_SIZES[life], reason: life } : null;
}

/** Without the gym on the road or at home with the children. */
export function getLifePlace(profile, days, today) {
  const life = days[today]?.life;
  if (life === 'travel') return 'b';
  return life === 'kids' && profile.eq === 'g' ? 'b' : null;
}

/** The change agreed for this week, or null once the week is over. */
export const getWeekly = ({ weekly }, today) => (weekly?.monday === mondayOf(today) ? weekly : null);
