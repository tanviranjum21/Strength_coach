/** What to do in place of an exercise: when its machine is taken, when it is too hard, or when it hurts. */
import { EXERCISES, EXERCISE_BY_ID } from './exercises.js';
import { moveOnRack, roundToRack } from './loads.js';
import { getSwapOptions } from './schedule.js';

/** How hard each one is to learn and to do, from 1 to 4. Our own judgement, and never shown as a number. */
export const DIFFICULTY = {
  ...{ boxsq: 1, legp: 1, hack: 2, gsq: 2, tsq: 2, sumo: 2, bsq: 4, lext: 1 },
  ...{ cpress: 1, ipush: 1, dbp: 2, pushup: 3, idbp: 3, bench: 4, fpush: 4 },
  ...{ mohp: 1, ngp: 1, dohp: 2, hkp: 3, cgpu: 3, pike: 4, ohp: 4 },
  ...{ crow: 1, csrow: 1, swim: 1, drow: 2, irow: 3, bbrow: 4 },
  ...{ latp: 1, slat: 1, revsnow: 1, apull: 2, d2row: 3, dpo: 2, bpullup: 4, pullup: 4 },
  ...{ gbr: 1, dbridge: 2, slb: 2, drdl: 3, rdl: 3, hthr: 3, dl: 4 },
  ...{ sidel: 1, bstep: 2, blunge: 2, rlunge: 3, stepup: 3, sldl: 3, bss: 4 },
  ...{ lcurl: 1, slegc: 1, dlcurl: 2, slcurl: 3 },
  ...{ latr: 1, clatr: 2, plank2: 2, wallsl: 1, fpull: 2, rfly: 2 },
  ...{ curl: 1, ham: 1, ccurl: 1, tcurl: 1, bcurl: 2 },
  ...{ pdown: 1, dkick: 1, kpu: 2, dtri: 2, otri: 2, bdip: 3 },
  ...{ scalf: 1, calf: 1, dcalf: 2, bcalf: 3 },
  ...{ dbug: 1, plank: 2, splank: 3, cabc: 2, bdog: 1, hkr: 4 },
};
/** For one that somebody wrote, nobody has judged it. */
const getDifficulty = (id) => DIFFICULTY[id] ?? 2;
const LIGHTER_SHARE = 0.8;
const FEWER_REPS_SHARE = 0.7;

const getMatch = (exercise, other) =>
  (exercise.muscles[0] === other.muscles[0] ? 4 : 0) +
  exercise.muscles.filter((muscle) => other.muscles.includes(muscle)).length;

const stressesAny = (exercise, joints) => joints.some((joint) => exercise.stresses?.includes(joint));

/**
 * The best one first: the same muscles, not much harder, and kind to sore joints.
 * @param {string} id The exercise to replace.
 * @param {object} profile With the equipment they have today.
 * @param {{ taken?: string[], reason?: 'busy'|'hard'|'pain' }} [options] `taken` are ids in the workout already.
 * @returns {object[]} Exercises.
 */
export function getAlternatives(id, profile, { taken = [], reason = 'busy' } = {}) {
  const exercise = EXERCISE_BY_ID[id];
  // Another exercise for the same muscle is no answer to a yoga pose.
  if (exercise.pattern === 'yoga') return [];
  const isFree = (other) => other.id !== id && !taken.includes(other.id);
  const patterns = [...new Set(EXERCISES.map(({ pattern }) => pattern))];
  const same = getSwapOptions(exercise.pattern, profile).filter(isFree);
  // A few kinds of movement have one exercise only. Another for the same muscle will do for a day.
  const nearby = patterns
    .filter((pattern) => pattern !== exercise.pattern)
    .flatMap((pattern) => getSwapOptions(pattern, profile))
    .filter((other) => isFree(other) && other.muscles[0] === exercise.muscles[0]);
  const joints = [...(profile.sore ?? []), ...(reason === 'pain' ? (exercise.stresses ?? []) : [])];
  const suits = (other) =>
    !stressesAny(other, joints) &&
    (profile.level === 'exp' || !other.advanced) &&
    (reason !== 'hard' || getDifficulty(other.id) <= getDifficulty(id));
  const found = same.filter(suits);
  /** In a queue, something as demanding. When it was too much, the gentlest one. */
  const getStep = (other) => {
    const harder = getDifficulty(other.id) - getDifficulty(id);
    if (reason !== 'busy') return harder;
    return Math.max(0, harder) + (exercise.load && !other.load ? 2 : 0);
  };
  const score = (other) =>
    getMatch(exercise, other) - getStep(other) + (other.equipment === exercise.equipment ? 0.5 : 0);
  const byScore = (a, b) => score(b) - score(a);
  return [...found.sort(byScore), ...(found.length > 1 ? [] : nearby.filter(suits).sort(byScore))];
}

/** About a fifth less, and always at least one step down. Null when there is nothing lighter. */
export function getLighter(weight, exercise, unit) {
  if (!weight || !exercise.load) return null;
  const down = moveOnRack(weight, exercise, unit, -1);
  const lighter = Math.min(down, roundToRack(weight * LIGHTER_SHARE, exercise, unit));
  return lighter > 0 && lighter < weight ? lighter : null;
}

/** Null when it is short already. */
export function getFewer(reps, exercise) {
  const step = exercise.timed ? 5 : 1;
  const fewer = Math.max(step * 3, Math.round((reps * FEWER_REPS_SHARE) / step) * step);
  return reps && fewer < reps ? fewer : null;
}

/**
 * Puts another exercise in place of one. Sets that were done are never lost: they stay as an exercise of their own.
 * @returns {{ ex: object[], index: number }} The new list, and where to carry on.
 */
export function replaceEntry(ex, index, entry) {
  const old = ex[index];
  const done = old.sets.filter((set) => set.done);
  const instead = done.length ? [{ ...old, sets: done }, entry] : [entry];
  return { ex: ex.toSpliced(index, 1, ...instead), index: index + instead.length - 1 };
}

/** Does it last, so a machine has time to come free. */
export const moveToEnd = (ex, index) => [...ex.toSpliced(index, 1), ex[index]];
