/** What somebody trains, and how this week is going. */
import { mondayOf } from '../domain/dates.js';
import { getLeanLifts } from '../domain/lean.js';
import { getWeekly } from '../domain/life.js';
import { getTodaysTraining, getWeekGoal, getYogaDates, getYogaDays } from '../domain/training.js';
import { getProfile, getSessionsThisWeek, today } from './selectors.js';
import { save, state } from './store.js';

/** @returns {() => void} Undo. */
export function setTraining(train) {
  const before = getProfile();
  const next = { ...before, train, yogaDays: undefined };
  save('profile', { ...next, yogaDays: getYogaDays(next) });
  return () => save('profile', before);
}

export const getTodays = () => getTodaysTraining(getProfile(), state, today());
export const getYogaDatesThisWeek = () => getYogaDates(state.practice, mondayOf(today()));

/** The week's goal, smaller at the start of the weight programme and in a week that was agreed to be lighter. */
function getGoal() {
  const profile = getProfile();
  const { lifts: planned, yoga } = getWeekGoal(profile);
  const lifts = getLeanLifts(profile, planned, today());
  const total = lifts + yoga;
  return { lifts, yoga, total: getWeekly(profile, today())?.isHalf ? Math.ceil(total / 2) : total };
}

/** Workouts, and yoga where it is part of the plan. Dates are oldest first. */
export function getWeekLog() {
  const goal = getGoal();
  const lifts = goal.lifts ? getSessionsThisWeek().map(({ date }) => date) : [];
  const yoga = goal.yoga ? getYogaDatesThisWeek() : [];
  return { goal, lifts, yoga, dates: [...lifts, ...yoga].sort() };
}
