/**
 * Blood pressure and blood sugar: what a reading means for lifting today, and how readings change over time.
 * The limits and their sources are in docs/health-rules.md. Change them only with a source.
 *
 * @typedef {{ type: 'bp', date: string, at: number, sys: number, dia: number }} PressureReading
 * @typedef {{ type: 'glu', date: string, at: number, v: number, unit: 'mg'|'mmol', when: string }} SugarReading
 * @typedef {PressureReading|SugarReading} Reading
 */
import { daysBetween } from './dates.js';
import { hasCondition } from './health.js';

const MG_PER_MMOL = 18;
const SUGAR_LASTS_MS = 3 * 60 * 60 * 1000;
/** An older reading cannot show that blood pressure is fine now. */
const PRESSURE_LASTS_DAYS = 30;
const RECENT_DAYS = 5;
const FEWEST_DAYS = 3;

const PRESSURE_LIMITS = { urgent: [180, 120], high: [160, 100], raised: [135, 85], low: [90, 60] };
/** In mmol/L, as UK meters show it. */
export const SUGAR_LIMITS = { low: 4, snack: 7, easy: 13, high: 16.7 };

const TYPED_LIMITS = { sys: [60, 260], dia: [30, 160], mg: [20, 600], mmol: [1.1, 33.3] };
const isWithin = (value, [low, high]) => value !== null && value >= low && value <= high;

export const isValidPressure = ({ sys, dia }) =>
  isWithin(sys, TYPED_LIMITS.sys) && isWithin(dia, TYPED_LIMITS.dia) && sys > dia;
export const isValidSugar = ({ v, unit }) => isWithin(v, TYPED_LIMITS[unit]);

export function convertSugar(value, from, to) {
  if (from === to) return value;
  return to === 'mg' ? value * MG_PER_MMOL : value / MG_PER_MMOL;
}

const reaches = ({ sys, dia }, [sysLimit, diaLimit]) => sys >= sysLimit || dia >= diaLimit;

/** @returns {'urgent'|'high'|'low'|'ok'} */
export function ratePressure(reading) {
  if (reaches(reading, PRESSURE_LIMITS.urgent)) return 'urgent';
  if (reaches(reading, PRESSURE_LIMITS.high)) return 'high';
  const [sys, dia] = PRESSURE_LIMITS.low;
  return reading.sys < sys || reading.dia < dia ? 'low' : 'ok';
}

/**
 * A snack matters only when a medicine can push blood sugar down further. "Not sure" counts as yes.
 * @returns {'low'|'snack'|'ok'|'easy'|'high'}
 */
export function rateSugar(reading, profile) {
  // Rounded to what a meter shows, so both units change over at the same reading.
  const value = Math.round(convertSugar(reading.v, reading.unit, 'mmol') * 10) / 10;
  if (value < SUGAR_LIMITS.low) return 'low';
  if (value >= SUGAR_LIMITS.high) return 'high';
  if (value >= SUGAR_LIMITS.easy) return 'easy';
  const canDropLow = ['yes', 'dk'].includes(profile.check?.meds);
  return value < SUGAR_LIMITS.snack && canDropLow ? 'snack' : 'ok';
}

export const rateReading = (reading, profile) =>
  reading.type === 'bp' ? ratePressure(reading) : rateSugar(reading, profile);

/** @returns {Reading[]} Oldest first. */
export const getReadings = (readings, type) =>
  Object.values(readings)
    .filter((reading) => reading.type === type)
    .sort((a, b) => a.at - b.at);

/** What the latest blood sugar means for a workout now, or null when it is too old to say. */
export function getSugarNow(readings, profile, now = Date.now()) {
  const latest = getReadings(readings, 'glu').at(-1);
  if (!latest || now - latest.at > SUGAR_LASTS_MS) return null;
  return rateSugar(latest, profile);
}

/** The safety answers after a blood pressure reading. A high one closes workouts for anybody. */
export function applyPressure(profile, latest, today) {
  const { bp, ...others } = profile.check || {};
  if (!latest)
    return bp === 'high' && !hasCondition(profile, 'bp') ? others : { ...others, ...(bp && { bp }) };
  if (reaches(latest, PRESSURE_LIMITS.high)) return { ...others, bp: 'high' };
  const isRecent = daysBetween(latest.date, today) <= PRESSURE_LASTS_DAYS;
  return isRecent ? { ...others, bp: 'ok' } : { ...others, ...(bp && { bp }) };
}

const average = (values) => values.reduce((total, value) => total + value, 0) / values.length;

/** One point a day, so three readings on one morning do not outweigh a week. */
export function getDailyAverages(readings, getValues) {
  const days = Map.groupBy(readings, ({ date }) => date);
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => {
      const rows = list.map(getValues);
      return { date, values: rows[0].map((_, i) => average(rows.map((row) => row[i]))) };
    });
}

/** The first days logged against the latest ones, or null until there is enough to compare. */
export function compareDays(days) {
  const count = Math.min(RECENT_DAYS, Math.floor(days.length / 2));
  if (count < FEWEST_DAYS) return null;
  const averageOf = (list) => list[0].values.map((_, i) => average(list.map(({ values }) => values[i])));
  return { count, before: averageOf(days.slice(0, count)), after: averageOf(days.slice(-count)) };
}

/** Whether blood pressure at home stays raised in somebody who has not told us about it. */
export function isWorthShowing(days, profile) {
  if (hasCondition(profile, 'bp') || days.length < FEWEST_DAYS) return false;
  const [sys, dia] = [0, 1].map((i) => average(days.slice(-RECENT_DAYS).map(({ values }) => values[i])));
  return reaches({ sys, dia }, PRESSURE_LIMITS.raised);
}
