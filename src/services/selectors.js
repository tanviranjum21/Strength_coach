/** Questions the screens ask about saved data. */
import { mondayOf, toDateKey } from '../domain/dates.js';
import { convertWeight } from '../domain/loads.js';
import { getFinishedSessions } from '../domain/schedule.js';
import { countCardioMinutes, getProteinGoal } from '../domain/targets.js';
import { account } from './account.js';
import { state } from './store.js';

export const today = () => toDateKey();
export const getProfile = () => state.profile;
export const getName = () => (state.profile?.name || account?.getName() || '').trim();

export const getActiveSession = () =>
  Object.values(state.sessions)
    .filter((session) => session.status === 'active')
    .sort((a, b) => b.start - a.start)[0];

/** Oldest first. */
export function getSessionsThisWeek() {
  const monday = mondayOf(today());
  return getFinishedSessions(state.sessions)
    .filter((session) => session.date >= monday)
    .reverse();
}

export function getCardioMinutesThisWeek() {
  const monday = mondayOf(today());
  return Object.values(state.cardio)
    .filter((entry) => entry.date >= monday)
    .reduce((total, entry) => total + countCardioMinutes(entry), 0);
}

export const getWeightsOldestFirst = () =>
  Object.values(state.weights).sort((a, b) => a.date.localeCompare(b.date));

/** The profile with the latest body weight in kilos, for first weights, cardio and energy. */
export function getTrainee() {
  const latest = getWeightsOldestFirst().at(-1);
  return { ...state.profile, kilos: latest && convertWeight(latest.w, latest.unit, 'kg') };
}

export const getProteinTarget = () => getProteinGoal(state.profile, getWeightsOldestFirst().at(-1));

export const getProteinToday = () => state.days[today()]?.protein || 0;

export const getBodyUnit = () => state.profile.body ?? state.profile.unit;

export const createId = () => `${today()}-${Math.random().toString(36).slice(2, 8)}`;
