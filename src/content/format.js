import { parseDateKey } from '../domain/dates.js';
import { convertWeight } from '../domain/loads.js';

/** At most one decimal: 62.5, 60. */
export const formatNumber = (value) => String(Math.round(value * 10) / 10);

export const pluralize = (count, noun) => `${formatNumber(count)} ${noun}${count === 1 ? '' : 's'}`;

const formatDate = (key, options) => parseDateKey(key).toLocaleDateString('en-GB', options);
export const formatDay = (key) => formatDate(key, { weekday: 'short', day: 'numeric', month: 'short' });
export const formatShortDate = (key) => formatDate(key, { day: 'numeric', month: 'short' });
export const formatWeekday = (key) => formatDate(key, { weekday: 'short' });

export const formatTime = (timestamp) =>
  new Date(timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const formatReps = ([low, high], isTimed) => `${low} to ${high}${isTimed ? ' s' : ''}`;

/** "60 kg × 10, 10, 9" when every set used one weight, otherwise "60×10, 55×12". */
export function formatSets(entry, exercise, unit) {
  const done = entry.sets.filter((set) => set.done);
  const weights = new Set(done.map((set) => set.w));
  if (weights.size > 1) return done.map((set) => `${formatNumber(set.w || 0)}×${set.r}`).join(', ');
  const [weight] = weights;
  const load = weight == null ? '' : `${formatNumber(weight)} ${unit} × `;
  return `${load}${done.map((set) => set.r).join(', ')}${exercise.timed ? ' s' : ''}`;
}

const LB_PER_STONE = 14;

/** A body weight the way this person says it: "72.5 kg", or "11 st 6 lb". */
export function formatBodyWeight({ w, unit }, bodyUnit) {
  if (bodyUnit !== 'st') return `${formatNumber(convertWeight(w, unit, bodyUnit))} ${bodyUnit}`;
  const pounds = Math.round(convertWeight(w, unit, 'lb'));
  return `${Math.floor(pounds / LB_PER_STONE)} st ${pounds % LB_PER_STONE} lb`;
}

/** Whole numbers with commas: 12,650. */
export const formatWhole = (value) => Math.round(value).toLocaleString('en-GB');

/** Joins as "a", "a and b" or "a, b and c". */
export function formatList(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/** Reads a typed number, accepting a comma as the decimal point. Null when it is not one. */
export function parseNumber(text) {
  const value = parseFloat(String(text ?? '').replace(',', '.'));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** 75 is 1:15, and 3675 is 1:01:15. */
export function formatClock(seconds) {
  const two = (number) => String(number).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(seconds % 60)}`;
}

/** "22:30" becomes "10:30pm", and "07:00" becomes "7am". */
export function formatClockTime(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return `${hours % 12 || 12}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}${hours < 12 ? 'am' : 'pm'}`;
}
