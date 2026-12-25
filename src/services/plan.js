/** Changes to the plan. Each one saves the profile and returns a way to undo it. */
import { buildWeek, getMostSets } from '../domain/schedule.js';
import { getProfile } from './selectors.js';
import { save } from './store.js';

/** @returns {() => void} Undo. */
function change(changes) {
  const before = getProfile();
  save('profile', { ...before, ...changes });
  return () => save('profile', before);
}

const NO_EDITS = { sets: {}, off: [], added: {} };
const getEdits = () => ({ ...NO_EDITS, ...getProfile().edits });
const changeEdits = (changes) => change({ edits: { ...getEdits(), ...changes } });

export const hasEdits = ({ edits, swaps }) =>
  Object.keys(swaps ?? {}).length > 0 ||
  Object.values(edits ?? {}).some((value) => Object.values(value).flat().length > 0);

export const setPlanOption = (name, value) => change({ [name]: value });
/** Another style has other workouts, so changes made by hand no longer fit. */
export const setStyle = (style) => change({ style, swaps: {}, edits: NO_EDITS });
export const resetEdits = () => change({ swaps: {}, edits: NO_EDITS });

export const swapInPlan = (key, id) => change({ swaps: { ...getProfile().swaps, [key]: id } });

export function changeSets(key, by) {
  const profile = getProfile();
  const slot = buildWeek(profile)
    .flatMap(({ slots }) => slots)
    .find((other) => other.key === key);
  const sets = Math.max(1, Math.min(getMostSets(profile), slot.sets + by));
  return changeEdits({ sets: { ...getEdits().sets, [key]: sets } });
}

export function removeFromPlan(dayIndex, key) {
  const { off, added, sets } = getEdits();
  const addedId = key.split(':+')[1];
  if (!addedId) return changeEdits({ off: [...off, key] });
  const { [key]: _sets, ...otherSets } = sets;
  const { [key]: _swap, ...swaps } = getProfile().swaps ?? {};
  const left = (added[dayIndex] ?? []).filter((id) => id !== addedId);
  return change({ swaps, edits: { ...getEdits(), added: { ...added, [dayIndex]: left }, sets: otherSets } });
}

/** @returns {(() => void)|null} Undo, or null when that workout already has it. */
export function addToPlan(dayIndex, id) {
  const { slots } = buildWeek(getProfile())[dayIndex];
  const { added } = getEdits();
  if (slots.some((slot) => slot.ex === id) || added[dayIndex]?.includes(id)) return null;
  return changeEdits({ added: { ...added, [dayIndex]: [...(added[dayIndex] ?? []), id] } });
}
