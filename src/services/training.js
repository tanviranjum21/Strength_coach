/** What somebody trains, and how this week is going. */
import { mondayOf } from '../domain/dates.js';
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

/** Workouts, and yoga where it is part of the plan. Dates are oldest first. */
export function getWeekLog() {
  const goal = getWeekGoal(getProfile());
  const lifts = goal.lifts ? getSessionsThisWeek().map(({ date }) => date) : [];
  const yoga = goal.yoga ? getYogaDatesThisWeek() : [];
  return { goal, lifts, yoga, dates: [...lifts, ...yoga].sort() };
}
