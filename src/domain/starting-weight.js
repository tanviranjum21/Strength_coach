/**
 * The first weight to try on an exercise somebody has never done. See docs/health-rules.md for where it comes from.
 * It is meant to be too light rather than too heavy: the first set and the effort answer correct it.
 */
import { getAge, getSex, getStrengthWeight, isExpecting } from './body.js';
import { needsGentlePlan } from './health.js';
import { convertWeight, roundToRack } from './loads.js';

/** For a man of 18 to 39 who is new to it, as a share of body weight. One dumbbell, where there are two. */
const SHARES = {
  legp: 0.7,
  hack: 0.35,
  bsq: 0.4,
  gsq: 0.15,
  sumo: 0.18,
  lext: 0.3,
  bench: 0.38,
  cpress: 0.35,
  dbp: 0.12,
  idbp: 0.1,
  ohp: 0.25,
  mohp: 0.22,
  dohp: 0.09,
  ngp: 0.11,
  hkp: 0.08,
  crow: 0.4,
  csrow: 0.35,
  drow: 0.15,
  bbrow: 0.35,
  latp: 0.4,
  dpo: 0.12,
  d2row: 0.12,
  slat: 0.18,
  rdl: 0.4,
  hthr: 0.45,
  drdl: 0.14,
  dbridge: 0.18,
  dl: 0.5,
  bss: 0.07,
  rlunge: 0.08,
  sldl: 0.08,
  stepup: 0.08,
  lcurl: 0.25,
  slegc: 0.28,
  dlcurl: 0.06,
  latr: 0.05,
  clatr: 0.05,
  fpull: 0.15,
  rfly: 0.04,
  curl: 0.08,
  ham: 0.08,
  bcurl: 0.2,
  ccurl: 0.18,
  pdown: 0.2,
  otri: 0.17,
  dtri: 0.06,
  dkick: 0.04,
  calf: 0.45,
  dcalf: 0.14,
  scalf: 0.3,
  cabc: 0.22,
};
const LOWER_PATTERNS = ['squat', 'quad', 'hinge', 'lunge', 'ham', 'calf'];
/** Women start lower, and more so for the arms and back than for the legs. Not said counts as lower too. */
const WOMEN = { lower: 0.8, upper: 0.65 };
const LEVEL = { new: 1, some: 1.3, exp: 1.6 };
const GENTLE = 0.9;
const EXPECTING = 0.75;
/** Without a body weight. On the light side for most adults. */
const USUAL_KILOS = 65;
const byAge = (age) => (age < 40 ? 1 : age < 50 ? 0.9 : age < 60 ? 0.8 : 0.7);
/** How much lighter a set gets when it is longer, after the same estimate as the one-rep max. */
const forReps = (reps) => 1 / (1 + reps / 30);

/**
 * @param {object} exercise As this person does it, so with their own reps.
 * @param {object} profile With `kilos`, their body weight, when it is known.
 * @param {[number, number]} usualReps The reps the share is meant for.
 */
export function getStartingWeight(exercise, profile, usualReps) {
  const share = SHARES[exercise.id];
  if (!share) return null;
  const isLower = LOWER_PATTERNS.includes(exercise.pattern);
  const bySex = getSex(profile) === 'm' ? 1 : WOMEN[isLower ? 'lower' : 'upper'];
  const isGentle = needsGentlePlan(profile);
  const kilos =
    getStrengthWeight({ ...profile, kilos: profile.kilos || USUAL_KILOS }) *
    share *
    bySex *
    byAge(getAge(profile)) *
    (LEVEL[profile.level] ?? 1) *
    (isGentle ? GENTLE : 1) *
    (isExpecting(profile) ? EXPECTING : 1) *
    (forReps(exercise.reps[0] + (isGentle ? 5 : 3)) / forReps(usualReps[0] + 3));
  return roundToRack(convertWeight(kilos, 'kg', profile.unit), exercise, profile.unit);
}

/** Every exercise this file has a first weight for. */
export const STARTING_IDS = Object.keys(SHARES);
