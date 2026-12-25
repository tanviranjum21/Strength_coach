/** Saves health readings, and keeps the safety answers in step with the latest blood pressure. */
import { toDateKey } from '../domain/dates.js';
import { getHoldReason, hasCondition } from '../domain/health.js';
import { applyPressure, getReadings, getSugarNow, rateReading } from '../domain/readings.js';
import { createId, getProfile, today } from './selectors.js';
import { remove, restore, save, state } from './store.js';

/** Kinds worth measuring for this person's conditions. */
export const getUsefulTypes = (profile) =>
  [hasCondition(profile, 'bp', 'heart') && 'bp', hasCondition(profile, 'pre', 't2') && 'glu'].filter(Boolean);

export const getLatest = (type) => getReadings(state.readings, type).at(-1);
export const getLatestToday = (type) => {
  const latest = getLatest(type);
  return latest?.date === today() ? latest : null;
};
/** True while a recent blood sugar reading means no training. */
export const isSugarStopping = () => ['low', 'high'].includes(getSugarNow(state.readings, getProfile()));
export const rate = (reading) => rateReading(reading, getProfile());

function saveCheck(check) {
  const next = { ...getProfile(), check };
  save('profile', { ...next, hold: getHoldReason(next) !== null });
}

const syncPressure = () => saveCheck(applyPressure(getProfile(), getLatest('bp'), today()));

/** @returns {() => void} Undo. */
export function addReading(values) {
  const before = getProfile().check;
  const key = `readings/${createId()}`;
  const isToday = values.date === today();
  save(key, { ...values, at: isToday ? Date.now() : new Date(`${values.date}T12:00`).getTime() });
  if (!getProfile().readingsAgreed) save('profile', { ...getProfile(), readingsAgreed: toDateKey() });
  if (values.type === 'bp') syncPressure();
  return () => {
    remove(key);
    if (values.type === 'bp') saveCheck(before);
  };
}

/** @returns {() => void} Undo. */
export function deleteReading(id) {
  const key = `readings/${id}`;
  const reading = state.readings[id];
  const before = getProfile().check;
  // A doctor may have cleared an old high reading, so only the latest one counts.
  const decides = reading.type === 'bp' && reading === getLatest('bp');
  remove(key);
  if (decides) syncPressure();
  return () => {
    restore(key, reading);
    if (decides) saveCheck(before);
  };
}

/** Takes back the agreement, with everything it covered. */
export function deleteAllReadings() {
  Object.keys(state.readings).forEach((id) => remove(`readings/${id}`));
  save('profile', { ...getProfile(), readingsAgreed: null });
  syncPressure();
}
