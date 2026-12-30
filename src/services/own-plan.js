/** The week somebody is building. It is kept while they work on it, and used only once they save it. */
import { isAllowed } from '../domain/health.js';
import { isPoseAllowed } from '../domain/practice.js';
import { MOST_EXERCISES, isOwnPlan, sortDays, suggestName } from '../domain/own-plan.js';
import { buildWeek, suggestSlot } from '../domain/schedule.js';
import { EXERCISE_BY_ID } from '../domain/exercises.js';
import { adaptExercise } from '../domain/health.js';
import { SUGGESTED_DAYS } from '../content/options.js';
import { getPoseId, isPose } from '../content/pose-exercises.js';
import { clearDrafts, getDraft, setDraft } from './drafts.js';
import { useOwnWeek } from './plan.js';
import { getProfile } from './selectors.js';

const DRAFT = 'my-week';

const getSaved = () => getProfile().myWeek?.days ?? [];
/** The days with a workout in them, or being filled now. */
export const getDays = () => getDraft(DRAFT) ?? structuredClone(getSaved());
const setDays = (days) => setDraft(DRAFT, days);
export const isChanged = () => {
  const draft = getDraft(DRAFT);
  return Boolean(draft) && JSON.stringify(getFilled()) !== JSON.stringify(getSaved());
};
export const dropChanges = () => clearDrafts(DRAFT);

export const getDay = (wd) => getDays().find((day) => day.wd === wd) ?? { wd, name: '', slots: [] };
/** @returns {() => void} Undo. */
export function setDay(wd, changes) {
  const before = getDays();
  const day = { ...getDay(wd), ...changes };
  const others = before.filter((other) => other.wd !== wd);
  setDays(sortDays(day.slots.length || day.name ? [...others, day] : others));
  return () => setDays(before);
}

/** Named by the person, or else after what it trains. */
export const nameDay = ({ name, slots }) => name.trim() || suggestName(slots);

const getFilled = () =>
  sortDays(getDays().filter(({ slots }) => slots.length)).map((day) => ({ ...day, name: nameDay(day) }));

/** Fits any exercise into the workout the way the coach would, so that one tap is enough. */
export function toggleExercise(wd, id) {
  const { slots } = getDay(wd);
  if (slots.some(({ ex }) => ex === id)) return setDay(wd, { slots: slots.filter(({ ex }) => ex !== id) });
  if (slots.length >= MOST_EXERCISES) return null;
  return setDay(wd, { slots: [...slots, suggestSlot(id, getProfile())] });
}

export function changeSlot(wd, index, changes) {
  const { slots } = getDay(wd);
  return setDay(wd, { slots: slots.with(index, { ...slots[index], ...changes }) });
}

export function moveSlot(wd, index, by) {
  const slots = [...getDay(wd).slots];
  const [slot] = slots.splice(index, 1);
  slots.splice(index + by, 0, slot);
  return setDay(wd, { slots });
}

export const removeSlot = (wd, index) => setDay(wd, { slots: getDay(wd).slots.toSpliced(index, 1) });
export const copyDay = (from, to) => {
  const { name, slots } = structuredClone(getDay(from));
  return setDay(to, { name, slots });
};
export const clearDay = (wd) => setDay(wd, { name: '', slots: [] });

/** Fills the week with one the coach makes, to change from there. @param {{ days: number, style: string }} [split] */
export function startFrom(split) {
  const before = getDays();
  const { edits: _edits, swaps: _swaps, ...plain } = getProfile();
  const profile = split ? { ...plain, ...split } : getProfile();
  const weekdays = SUGGESTED_DAYS[profile.days];
  setDays(
    buildWeek(profile).map(({ name, slots }, i) => ({
      wd: weekdays[i],
      name,
      slots: slots.map(({ ex, sets, rest }) => ({
        ex,
        sets,
        rest,
        reps: adaptExercise(EXERCISE_BY_ID[ex], profile).reps,
      })),
    })),
  );
  return () => setDays(before);
}

/** What the health answers rule out is not on offer. */
export function isOffered(exercise) {
  const profile = getProfile();
  return (
    !exercise.isGone &&
    isAllowed(exercise, profile) &&
    (!isPose(exercise.id) || isPoseAllowed(getPoseId(exercise.id), profile))
  );
}

/** @returns {(() => void)|null} Undo, or null when there is nothing in the week yet. */
export function saveWeek() {
  const days = getFilled();
  if (!days.length) return null;
  const undo = useOwnWeek(days);
  dropChanges();
  return undo;
}

export const isInUse = () => isOwnPlan(getProfile());
