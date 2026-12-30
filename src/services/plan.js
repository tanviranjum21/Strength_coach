/** Changes to the plan. Each one saves the profile and returns a way to undo it. */
import { readMade } from '../domain/own-exercise.js';
import { getNeededEquipment, isOwnPlan, sortDays } from '../domain/own-plan.js';
import { buildWeek, getMostSets, suggestSlot } from '../domain/schedule.js';
import { OWN_STYLE } from '../domain/splits.js';
import { doesLift } from '../domain/training.js';
import { getProfile, today } from './selectors.js';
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
  const profile = getProfile();
  const { slots } = buildWeek(profile)[dayIndex];
  if (isOwnPlan(profile)) {
    const days = sortDays(profile.myWeek.days);
    const day = days[dayIndex];
    if (day.slots.some(({ ex }) => ex === id)) return null;
    const { ex, sets, reps, rest } = suggestSlot(id, profile);
    const slot = { ex, sets, reps, rest };
    return useOwnWeek(days.with(dayIndex, { ...day, slots: [...day.slots, slot] }));
  }
  const { added } = getEdits();
  if (slots.some((slot) => slot.ex === id) || added[dayIndex]?.includes(id)) return null;
  return changeEdits({ added: { ...added, [dayIndex]: [...(added[dayIndex] ?? []), id] } });
}

const isSame = (a, b) => String(a?.toSorted()) === String(b?.toSorted());

/** New training days count from today, so a change never breaks a streak already earned. */
function changeTrainingDays(rem, days) {
  if (isSame(rem?.days, days)) return rem;
  if (days) return { ...rem, days, since: today() };
  if (!rem) return rem;
  const { days: _days, ...others } = rem;
  return others;
}

/** Trains by a week somebody built. The coach's plan is kept, for whoever wants it back. */
export function useOwnWeek(days) {
  const profile = getProfile();
  const { days: count, style, eq, train, yogaDays, rem } = profile;
  const before = isOwnPlan(profile)
    ? profile.myWeek.before
    : { days: count, style, eq, train, yogaDays, remDays: rem?.days };
  return change({
    myWeek: { days: sortDays(days), before },
    style: OWN_STYLE,
    days: days.length,
    eq: getNeededEquipment(days, eq),
    // Whoever did only yoga keeps it, next to the week they built.
    ...(!doesLift(profile) && { train: train === 'yoga' ? 'mix' : 'lift' }),
    rem: changeTrainingDays(
      rem,
      sortDays(days).map(({ wd }) => wd),
    ),
  });
}

/** The week somebody built stays in the profile, ready to be used again. */
export function useCoachPlan() {
  const profile = getProfile();
  const { remDays, eq, ...before } = profile.myWeek.before;
  // Equipment that was changed since then stays as it is.
  const isUntouched = profile.eq === getNeededEquipment(profile.myWeek.days, eq);
  return change({ ...before, ...(isUntouched && { eq }), rem: changeTrainingDays(profile.rem, remDays) });
}

export const getMade = () => readMade(getProfile());
/** Kept for good, because workouts from before point at them. `isGone` takes one out of the lists. */
export const saveMade = (exercise) => change({ made: { ...getProfile().made, [exercise.id]: exercise } });
