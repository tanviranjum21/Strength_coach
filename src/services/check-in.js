/** What the coach remembers about somebody, and today's workout made from their answers. */
import { SORE_NAMES } from '../content/check-in.js';
import { formatList, pluralize } from '../content/format.js';
import { WEEKDAYS } from '../content/options.js';
import { fitWorkout, getHabits, getUsualDay } from '../domain/check-in.js';
import { daysBetween, weekdayOf } from '../domain/dates.js';
import { getLifePlace } from '../domain/life.js';
import { getSugarNow } from '../domain/readings.js';
import { buildWeek, getFinishedSessions, isLighterWeek } from '../domain/schedule.js';
import { getStreak } from '../domain/streak.js';
import { getSizeTime } from '../domain/sizes.js';
import { isWellFuelled } from '../domain/treats.js';
import { clearDrafts, getDraft, setDraft } from './drafts.js';
import { getProfile, today } from './selectors.js';
import { state } from './store.js';

const DRAFT = 'check-in';

export function getCheckIn() {
  const profile = getProfile();
  const draft = getDraft(DRAFT);
  const chosen = profile.size && { time: getSizeTime(profile, profile.size) };
  const usual = { ...getUsualDay(profile), ...getHabits(profile, state.sessions), ...chosen };
  const place = getLifePlace(profile, state.days, today());
  if (place) usual.place = place;
  return draft?.date === today() ? { ...usual, ...draft.answers } : usual;
}

export const keepCheckIn = (answers) => setDraft(DRAFT, { date: today(), answers });
/** Only once they have said so today. */
export const isUnwellToday = () => getCheckIn().feel === 'ill';
export const clearCheckIn = () => clearDrafts(DRAFT);

export function planToday(index, checkIn) {
  const profile = getProfile();
  const workout = buildWeek(profile)[index];
  const isLighter = isLighterWeek(profile, state.sessions);
  const isEasyDay = checkIn.feel === 'tired' || getSugarNow(state.readings, profile) === 'easy';
  const isFuelled = isWellFuelled(state.days, profile, today());
  const plan = fitWorkout({
    workout,
    profile,
    sessions: state.sessions,
    checkIn,
    isLighter,
    isEasyDay,
    isFuelled,
  });
  return { ...plan, name: workout.name, isLighter };
}

/** Picked up from the last workout, the way a trainer would. */
export function getOpener() {
  const [last] = getFinishedSessions(state.sessions);
  if (!last) return 'This is your first workout. Say how today looks and it will be fitted around you.';
  const daysOff = daysBetween(last.date, today());
  if (daysOff >= 10)
    return `It has been ${daysOff} days, and it is good to see you. What does today look like?`;
  const { sore = [], feel } = last.checkIn || {};
  if (sore.length) {
    return `Last time you had sore ${formatList(sore.map((key) => SORE_NAMES[key]))}. If that is still true, tap it below.`;
  }
  if (feel === 'tired') return 'You were tired last time and trained anyway. How is your energy now?';
  if (last.ex.filter((entry) => entry.effort === 'hard').length > last.ex.length / 2) {
    return `${last.name} felt very hard last time. Be honest about your energy today.`;
  }
  const streak = getStreak(state, getProfile().rem);
  if (streak >= 2) return `${pluralize(streak, 'day')} of showing up. This workout is part of it.`;
  return `${last.name} is behind you. What does today look like?`;
}

/** Says so when an answer was filled in from habit. */
export function describeHabit() {
  const { size } = getProfile();
  const { time: usualTime, place } = getHabits(getProfile(), state.sessions);
  const time = !size && usualTime;
  const parts = [time && `${time} minutes`, place && 'different equipment'].filter(Boolean);
  if (!parts.length) return null;
  return `You usually pick ${formatList(parts)} on a ${WEEKDAYS[weekdayOf(today())]}, so that is filled in.`;
}
