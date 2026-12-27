/** Which cardio suits somebody, how fast, and how hard it is. See docs/health-rules.md for the sources. */
import { getAge, getBmi, isExpecting } from './body.js';
import { needsGentlePlan } from './health.js';

const KM_PER_MILE = 1.609;
/** Above this people run. */
const RUNNING_FROM = 6.4;
/** Pairs of a setting and its MET value, from the 2024 Adult Compendium. Between them it is a straight line. */
const WALKING = [
  [3.2, 2.8],
  [4, 3],
  [5, 3.8],
  [6, 4.8],
];
const PEDALLING = [
  [30, 3.5],
  [50, 4],
  [60, 5],
  [95, 6],
  [113, 6.8],
  [138, 8],
];
const CYCLING = [
  [12, 4],
  [16, 6.8],
];

function interpolate(points, value) {
  if (value <= points[0][0]) return points[0][1];
  const next = points.findIndex(([x]) => x >= value);
  if (next === -1) return points.at(-1)[1];
  const [[x0, y0], [x1, y1]] = [points[next - 1], points[next]];
  return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0);
}

/** Flat speeds from the Compendium. Running and slopes with the equations of the ACSM. */
function getTreadmillMet({ speed, incline = 0 }) {
  const metresAMinute = (speed * 1000) / 60;
  const climb = (metresAMinute * incline) / 100 / 3.5;
  return speed >= RUNNING_FROM
    ? (0.2 * metresAMinute + 3.5) / 3.5 + 0.9 * climb
    : interpolate(WALKING, speed) + 1.8 * climb;
}

const SPEED = { unit: 'km/h', step: 0.5 };
/**
 * `levels` are the settings for level 1 to 4, and `dials` what can be changed. Keys are saved with the log.
 * Activities without a `met` have no figure, because "Other" can be anything.
 */
export const ACTIVITIES = {
  Treadmill: {
    dials: {
      speed: { ...SPEED, min: 2, max: 16 },
      incline: { unit: '%', step: 1, min: 0, max: 15 },
    },
    levels: [
      { speed: 4, incline: 0 },
      { speed: 5, incline: 0 },
      { speed: 5.5, incline: 1 },
      { speed: 6, incline: 3 },
    ],
    met: getTreadmillMet,
  },
  'Exercise bike': {
    dials: { watts: { unit: 'watts', step: 10, min: 20, max: 250 } },
    levels: [{ watts: 30 }, { watts: 50 }, { watts: 70 }, { watts: 90 }],
    met: ({ watts }) => interpolate(PEDALLING, watts),
  },
  'Cross trainer': { met: () => 5 },
  Walk: {
    dials: { speed: { ...SPEED, min: 2, max: 7 } },
    levels: [{ speed: 4 }, { speed: 5 }, { speed: 5.5 }, { speed: 6 }],
    met: getTreadmillMet,
  },
  Run: {
    dials: { speed: { ...SPEED, min: 6.5, max: 18 } },
    levels: [{ speed: 6.5 }, { speed: 6.5 }, { speed: 7.5 }, { speed: 8.5 }],
    // Newcomers walk in between, which has its own value.
    met: ({ speed }) => (speed < 7 ? 6 : getTreadmillMet({ speed })),
  },
  Cycle: {
    dials: { speed: { ...SPEED, step: 1, min: 8, max: 35 } },
    levels: [{ speed: 12 }, { speed: 13 }, { speed: 14 }, { speed: 16 }],
    met: ({ speed }) => interpolate(CYCLING, speed),
  },
  Swim: { met: () => 5.8 },
  Row: { met: () => 5 },
  Football: { met: () => 7 },
  'Racket sport': { met: () => 4.5 },
  'Dance or class': { met: () => 5 },
  Gardening: { met: () => 3.8 },
};
const NEEDS_GYM = ['Treadmill', 'Exercise bike', 'Cross trainer', 'Row'];
/** Times at one setting before the next one up. */
const TIMES_BEFORE_MORE = 3;
const HIGHEST_GENTLE_LEVEL = 2;
const HIGH_BMI = 30;

const isGentle = (profile) => needsGentlePlan(profile) || isExpecting(profile);

/** From 1, an easy pace, to 4, a brisk one. */
export function getCardioLevel(profile, isTired = false) {
  let level = { new: 2, some: 3, exp: 4 }[profile.level] ?? 2;
  if (getAge(profile) >= 60) level -= 1;
  if (getBmi(profile) >= HIGH_BMI) level -= 1;
  if (isGentle(profile)) level = Math.min(level - 1, HIGHEST_GENTLE_LEVEL);
  if (isTired) level -= 1;
  return Math.max(1, level);
}

/** Those they can do where they train, with the best one first. @returns {{ type: string, reason: string }} */
export function chooseActivity(profile, entries = []) {
  const isInGym = profile.eq === 'g';
  const [last, before] = entries;
  // The daily walk logs itself, so it says nothing about what somebody likes.
  if (
    last &&
    last.type === before?.type &&
    (isInGym || !NEEDS_GYM.includes(last.type)) &&
    last.type !== 'Walk'
  )
    return { type: last.type, reason: 'usual' };
  const isSore = (joint) => profile.sore?.includes(joint);
  if (!isInGym) return { type: 'Walk', reason: isSore('knee') ? 'kneeOutside' : 'outside' };
  if (isSore('knee')) return { type: 'Exercise bike', reason: 'knee' };
  if (getBmi(profile) >= HIGH_BMI) return { type: 'Exercise bike', reason: 'joints' };
  return { type: 'Treadmill', reason: isSore('back') ? 'back' : 'simple' };
}

const DIAL_THAT_GROWS = {
  Treadmill: 'speed',
  'Exercise bike': 'watts',
  Walk: 'speed',
  Run: 'speed',
  Cycle: 'speed',
};
/** Past these, a faster walk is a run, so it stops here. */
const TOP_OF_WALKING = 6;

export function clampSetting(type, name, value) {
  const { min, max } = ACTIVITIES[type].dials[name];
  return Math.round(Math.min(max, Math.max(min, value)) * 10) / 10;
}

/**
 * The settings for one activity: the last ones, a step up after a few times, or a first guess.
 * @param {object[]} entries What was logged before, newest first.
 * @returns {{ settings: object, reason: 'first'|'same'|'more'|'less' }}
 */
export function getSettings(profile, type, entries = [], isTired = false) {
  const { dials, levels } = ACTIVITIES[type] ?? {};
  if (!dials) return { settings: {}, reason: 'first' };
  const past = entries.filter((entry) => entry.type === type && entry.set);
  if (!past.length) return { settings: levels[getCardioLevel(profile, isTired) - 1], reason: 'first' };
  const [last] = past;
  const dial = DIAL_THAT_GROWS[type];
  const move = (steps) => ({
    ...last.set,
    [dial]: clampSetting(type, dial, last.set[dial] + steps * dials[dial].step),
  });
  if (last.hard || isTired) return { settings: move(-1), reason: isTired ? 'tired' : 'less' };
  const recent = past.slice(0, TIMES_BEFORE_MORE);
  const isSteady =
    recent.length === TIMES_BEFORE_MORE &&
    recent.every(
      ({ hard, set }) => !hard && Object.keys(dials).every((name) => set[name] === last.set[name]),
    );
  const isWalking = ['Treadmill', 'Walk'].includes(type) && last.set.speed <= TOP_OF_WALKING;
  const isAtTop =
    (isWalking && last.set.speed >= TOP_OF_WALKING) ||
    (isGentle(profile) && last.set[dial] >= levels[HIGHEST_GENTLE_LEVEL - 1][dial]);
  if (isSteady && !isAtTop) return { settings: move(1), reason: 'more' };
  return { settings: last.set, reason: 'same' };
}

export const getActivityMet = (type, settings) => {
  const { met, dials, levels } = ACTIVITIES[type] ?? {};
  if (!met) return null;
  return met(dials ? { ...levels[1], ...settings } : {});
};

export const isRunning = (type, { speed } = {}) =>
  type === 'Run' || (type === 'Treadmill' && speed >= RUNNING_FROM);

/** Minutes to begin and end slowly. Shorter for somebody who is warm from lifting. */
export function getEasyMinutes(minutes, isWarm = false) {
  if (minutes < 8) return 1;
  return minutes < 20 ? (isWarm ? 1 : 2) : isWarm ? 2 : 4;
}

export const toMiles = (kilometres) => Math.round((kilometres / KM_PER_MILE) * 10) / 10;

/**
 * Where somebody is in their cardio. It stops at the planned time, because nobody knows what came after.
 * @param {import('../services/cardio-run.js').CardioRun} run
 * @returns {{ elapsed: number, left: number, isOver: boolean, phase: 'warm'|'steady'|'cool'|'over' }} In seconds.
 */
export function getRunClock({ entry, easy, before, since }, now) {
  const total = entry.min * 60;
  const passed = Math.floor((before + (since ? Math.max(0, now - since) : 0)) / 1000);
  const elapsed = Math.min(total, passed);
  const left = total - elapsed;
  const phase = !left ? 'over' : elapsed < easy * 60 ? 'warm' : left <= easy * 60 ? 'cool' : 'steady';
  return { elapsed, left, isOver: !left, phase };
}

/** Whole minutes to log, or 0 when it was hardly begun. */
export const countRunMinutes = ({ elapsed }) => (elapsed < 30 ? 0 : Math.max(1, Math.round(elapsed / 60)));
