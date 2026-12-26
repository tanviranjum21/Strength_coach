/** Sums up a stretch of training and health readings for somebody's doctor. Counts and averages only. */
import { addDays, daysBetween } from './dates.js';
import { convertWeight } from './loads.js';
import { getTopGains } from './progression.js';
import {
  compareDays,
  convertSugar,
  getDailyAverages,
  getReadings,
  ratePressure,
  rateSugar,
} from './readings.js';
import { isPelvic } from './practice.js';
import { getFinishedSessions } from './schedule.js';
import { countCardioMinutes } from './targets.js';

export const REPORT_WEEKS = [4, 12, 26];
/** Shorter or longer than this was not timed as a workout. */
const PLAUSIBLE_MINUTES = [5, 180];

const average = (values) => values.reduce((total, value) => total + value, 0) / values.length;
const range = (values) => [Math.min(...values), Math.max(...values)];

function countAnswers(sessions) {
  const counts = {};
  for (const { checkIn } of sessions) {
    for (const area of checkIn?.sore ?? []) counts[area] = (counts[area] || 0) + 1;
  }
  return Object.entries(counts).sort(([, a], [, b]) => b - a);
}

function getTypicalMinutes(sessions) {
  const [shortest, longest] = PLAUSIBLE_MINUTES;
  const minutes = sessions
    .map((session) => (session.last - session.start) / 60_000)
    .filter((length) => length >= shortest && length <= longest)
    .sort((a, b) => a - b);
  return minutes.length >= 3 ? Math.round(minutes[Math.floor(minutes.length / 2)]) : null;
}

function summarizePressure(readings) {
  if (!readings.length) return null;
  const days = getDailyAverages(readings, ({ sys, dia }) => [sys, dia]);
  return {
    count: readings.length,
    days,
    average: [0, 1].map((i) => average(days.map(({ values }) => values[i]))),
    upper: range(readings.map(({ sys }) => sys)),
    lower: range(readings.map(({ dia }) => dia)),
    comparison: compareDays(days),
    high: readings.filter((reading) => ['high', 'urgent'].includes(ratePressure(reading))).length,
  };
}

/** Each time of day on its own, because they are not comparable. */
function summarizeSugar(readings, profile) {
  if (!readings.length) return null;
  const { unit } = readings.at(-1);
  const inUnit = (reading) => convertSugar(reading.v, reading.unit, unit);
  const count = (...ratings) =>
    readings.filter((reading) => ratings.includes(rateSugar(reading, profile))).length;
  return {
    unit,
    count: readings.length,
    low: count('low'),
    high: count('easy', 'high'),
    times: [...Map.groupBy(readings, ({ when }) => when)].map(([when, list]) => ({
      when,
      count: list.length,
      average: average(list.map(inUnit)),
      range: range(list.map(inUnit)),
    })),
  };
}

function summarizeWeight(weights, unit) {
  if (!weights.length) return null;
  const inUnit = (entry) => convertWeight(entry.w, entry.unit, unit);
  return { unit, first: inUnit(weights[0]), last: inUnit(weights.at(-1)), since: weights[0].date };
}

/**
 * @param {{ profile: object, sessions: object, cardio: object, weights: object, readings: object }} state
 * @returns {object|null} Null when nothing was logged in that time.
 */
export function buildReport(state, weeks, today) {
  const { profile } = state;
  const from = addDays(today, 1 - weeks * 7);
  const isInside = ({ date }) => date >= from && date <= today;
  const within = (collection) =>
    Object.values(collection)
      .filter(isInside)
      .sort((a, b) => a.date.localeCompare(b.date));

  const sessions = getFinishedSessions(state.sessions).filter(isInside);
  const cardio = within(state.cardio);
  const weights = within(state.weights);
  const pressure = getReadings(state.readings, 'bp').filter(isInside);
  const sugar = getReadings(state.readings, 'glu').filter(isInside);
  const yoga = within(state.practice ?? {}).filter((entry) => !isPelvic(entry));
  const dates = [sessions, cardio, yoga, weights, pressure, sugar].flat().map(({ date }) => date);
  if (!dates.length) return null;

  // Somebody who started ten days ago has not trained for twelve weeks.
  const start = dates.reduce((a, b) => (a < b ? a : b));
  const weeksLogged = Math.max(1, (daysBetween(start, today) + 1) / 7);
  const sessionsById = Object.fromEntries(sessions.map((session) => [session.id, session]));
  return {
    from: start,
    to: today,
    workouts: {
      count: sessions.length,
      perWeek: sessions.length / weeksLogged,
      minutes: getTypicalMinutes(sessions),
      dates: [...new Set(sessions.map(({ date }) => date))],
    },
    yoga: {
      count: yoga.length,
      minutesPerWeek: yoga.reduce((total, { min }) => total + min, 0) / weeksLogged,
    },
    cardioPerWeek: cardio.reduce((total, entry) => total + countCardioMinutes(entry), 0) / weeksLogged,
    gains: getTopGains(sessionsById, profile.unit),
    weight: summarizeWeight(weights, profile.unit),
    pressure: summarizePressure(pressure),
    sugar: summarizeSugar(sugar, profile),
    soreness: countAnswers(sessions),
    readings: [...pressure, ...sugar].sort((a, b) => a.at - b.at),
  };
}
