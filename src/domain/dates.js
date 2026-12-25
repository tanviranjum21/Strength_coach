/** Dates are stored as local `YYYY-MM-DD` keys, so a late workout never lands on the wrong day. */

export const DAY_MS = 86_400_000;

export function toDateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Noon avoids daylight saving changes moving the date. */
export function parseDateKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function addDays(key, count) {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + count);
  return toDateKey(date);
}

export function daysBetween(from, to) {
  return Math.round((parseDateKey(to) - parseDateKey(from)) / DAY_MS);
}

export function mondayOf(key) {
  return addDays(key, -((parseDateKey(key).getDay() + 6) % 7));
}

export const weekdayOf = (key) => parseDateKey(key).getDay();
