/**
 * Yoga sessions and pelvic floor training, fitted to one person. The answers are kept in `profile.care`:
 * `sex` (m, f, or x for both), `stage`, `signs`, `aims`. Finished sessions are in the `practice` collection.
 * The reasons and sources are in docs/health-rules.md. Keep the two in step.
 */
import { getRoundMoves } from './kegels.js';
import { addDays, toDateKey } from './dates.js';
import { EXERCISE_BY_ID } from './exercises.js';
import { hasCondition, needsGentlePlan } from './health.js';
import { POSES } from './poses.js';
import { getWhys } from './steps.js';

/** Time to read the next pose and get into it. */
export const SETTLE_SECONDS = 8;
export const YOGA_MINUTES = [5, 10, 15, 20];
const PELVIC_ROUNDS_A_DAY = 3;

/**
 * `flow` is the order of the poses, and `first` the ones that matter most when time is short.
 * @type {Record<string, { sex: string, helps: string[], flow: string[], first: string[] }>}
 */
export const PROGRAMMES = {
  'm-hips': {
    sex: 'm',
    helps: ['hips'],
    flow: ['catcow', 'lunge', 'runner', 'downdog', 'squat', 'hamstring', 'butterfly', 'seatfold', 'rest'],
    first: ['lunge', 'hamstring', 'squat'],
  },
  'm-chest': {
    sex: 'm',
    helps: ['upper'],
    flow: ['mountain', 'chest', 'sidebend', 'halflift', 'catcow', 'downdog', 'sphinx', 'child', 'rest'],
    first: ['chest', 'sphinx', 'child'],
  },
  'm-back': {
    sex: 'm',
    helps: ['back'],
    flow: ['catcow', 'birddog', 'chair', 'locust', 'sphinx', 'bridge', 'child', 'knees', 'rest'],
    first: ['birddog', 'bridge', 'catcow'],
  },
  'w-hips': {
    sex: 'f',
    helps: ['hips', 'back'],
    flow: ['catcow', 'birddog', 'warrior', 'lunge', 'squat', 'bridge', 'butterfly', 'child', 'rest'],
    first: ['birddog', 'bridge', 'warrior'],
  },
  'w-posture': {
    sex: 'f',
    helps: ['upper'],
    flow: ['seat', 'sidebend', 'chest', 'halflift', 'catcow', 'sphinx', 'child', 'bridge', 'rest'],
    first: ['chest', 'sphinx', 'catcow'],
  },
  'w-period': {
    sex: 'f',
    helps: ['period'],
    flow: ['seat', 'catcow', 'child', 'butterfly', 'seatfold', 'sphinx', 'knees', 'wall', 'rest'],
    first: ['child', 'butterfly', 'knees'],
  },
  'w-balance': {
    sex: 'f',
    helps: ['balance'],
    flow: ['mountain', 'chair', 'warrior', 'tree', 'sidebend', 'squat', 'halflift', 'bridge', 'rest'],
    first: ['warrior', 'tree', 'chair'],
  },
  sleep: {
    sex: 'x',
    helps: ['sleep'],
    flow: ['seat', 'catcow', 'seatfold', 'butterfly', 'child', 'knees', 'wall', 'rest'],
    first: ['child', 'wall', 'seat'],
  },
  pregnancy: {
    sex: 'f',
    helps: [],
    flow: ['seat', 'sidebend', 'catcow', 'birddog', 'child', 'warrior', 'halflift', 'butterfly', 'seat'],
    first: ['catcow', 'birddog', 'butterfly'],
  },
  recovery: {
    sex: 'x',
    helps: [],
    flow: ['seat', 'mountain', 'sidebend', 'catcow', 'child', 'knees', 'seat'],
    first: ['seat', 'catcow', 'child'],
  },
};

/** Stages where only one gentle programme fits. */
const STAGE_PROGRAMME = { preg: 'pregnancy', baby6: 'recovery', pros: 'recovery' };
/** Nothing at all until the hospital team says so. */
/** With a catheter in, or numbness that needs a doctor today, nothing opens. */
export const isWaitingForTeam = (care) => care?.stage === 'cath' || Boolean(care?.signs?.includes('numb'));

/** An easier pose that does the same job, tried before a pose is left out. */
const STAND_INS = {
  downdog: 'halflift',
  fold: 'halflift',
  wall: 'knees',
  locust: 'birddog',
  chair: 'warrior',
};

function getAvoidedTags(profile) {
  const { stage, signs = [] } = profile.care ?? {};
  const sore = profile.sore ?? [];
  return new Set([
    ...(sore.includes('knee') ? ['deepKnee', 'kneel'] : []),
    ...(sore.includes('back') ? ['bend', 'arch'] : []),
    ...(sore.includes('shoulder') ? ['shoulder', 'wrists'] : []),
    ...(needsGentlePlan(profile) ? ['headDown', 'legsUp'] : []),
    ...(signs.includes('eye') ? ['headDown', 'legsUp'] : []),
    ...(signs.includes('bone') ? ['bend', 'headDown'] : []),
    ...(stage === 'preg' ? ['onBack', 'onFront', 'headDown', 'legsUp', 'arch', 'balance'] : []),
    ...(['baby6', 'pros'].includes(stage)
      ? ['onFront', 'headDown', 'legsUp', 'arch', 'effort', 'balance']
      : []),
  ]);
}

export function isPoseAllowed(id, profile) {
  const avoided = getAvoidedTags(profile);
  return !POSES[id].tags.some((tag) => avoided.has(tag));
}

/** The programmes offered to this person. */
export function getProgrammes({ care }) {
  if (!care || isWaitingForTeam(care)) return [];
  if (STAGE_PROGRAMME[care.stage]) return [STAGE_PROGRAMME[care.stage]];
  const staged = Object.values(STAGE_PROGRAMME);
  return Object.keys(PROGRAMMES).filter((id) => {
    const { sex } = PROGRAMMES[id];
    return !staged.includes(id) && (sex === 'x' || care.sex === 'x' || sex === care.sex);
  });
}

/** Hard poses are held for less time by newcomers and by people whose blood pressure matters. */
function getHoldLimits(id, profile) {
  const { hold, most = hold, tags } = POSES[id];
  const isHard = tags.includes('effort');
  if (isHard && needsGentlePlan(profile)) return [15, 20];
  if (profile.level === 'new') return isHard ? [15, 20] : [Math.min(hold, 30), most];
  return [hold, most];
}

const costOfPose = (id, seconds) => (POSES[id].sides ?? 1) * (seconds + SETTLE_SECONDS);

/** Long sessions go through the middle again, instead of holding each pose for ages. */
function addRounds(poses, minutes, profile) {
  const lengthOf = (ids) =>
    ids.reduce((total, id) => total + costOfPose(id, getHoldLimits(id, profile)[1]), 0);
  const [first, ...middle] = poses.slice(0, -1);
  let rounds = [first, ...middle];
  while (middle.length && lengthOf([...rounds, poses.at(-1)]) < minutes * 60) rounds = [...rounds, ...middle];
  return [...rounds, poses.at(-1)];
}

/** @returns {string[]} The programme with every pose this person should leave out replaced or removed. */
function fitPoses(programme, profile) {
  const seen = new Set();
  const poses = programme.flow
    .map((id) => (isPoseAllowed(id, profile) ? id : STAND_INS[id]))
    .filter((id, i, all) => {
      if (!id || !isPoseAllowed(id, profile)) return false;
      const isLast = i === all.length - 1;
      if (seen.has(id) && !isLast) return false;
      // A stand-in must not push out the same pose later in the flow.
      if (id !== programme.flow[i] && programme.flow.includes(id)) return false;
      seen.add(id);
      return true;
    });
  return isPoseAllowed(programme.flow.at(-1), profile) ? poses : [...poses, 'seat'];
}

/**
 * One session, about as long as asked. Every session ends in a resting pose, and spare time goes there.
 * @returns {{ id: string, seconds: number }[]} Seconds are for each side.
 */
export function buildFlow(programmeId, minutes, profile) {
  const programme = PROGRAMMES[programmeId];
  const poses = addRounds(fitPoses(programme, profile), minutes, profile);
  const last = poses.length - 1;
  const sidesOf = (i) => POSES[poses[i]].sides ?? 1;
  const limits = poses.map((id) => getHoldLimits(id, profile));

  let left = minutes * 60 - costOfPose(poses[last], limits[last][0]);
  const byWorth = poses
    .map((_, i) => i)
    .slice(0, -1)
    .sort((a, b) => programme.first.includes(poses[b]) - programme.first.includes(poses[a]) || a - b);
  const chosen = new Set([last]);
  for (const i of byWorth) {
    const cost = costOfPose(poses[i], limits[i][0]);
    if (cost > left) continue;
    chosen.add(i);
    left -= cost;
  }

  const seconds = limits.map(([hold]) => hold);
  // Longer holds, five seconds at a time, until the time is used.
  for (let didGrow = true; didGrow;) {
    didGrow = false;
    for (const i of chosen) {
      if (seconds[i] + 5 > limits[i][1] || sidesOf(i) * 5 > left) continue;
      seconds[i] += 5;
      left -= sidesOf(i) * 5;
      didGrow = true;
    }
  }
  return poses.map((id, i) => ({ id, seconds: seconds[i] })).filter((_, i) => chosen.has(i));
}

export const getFlowSeconds = (flow) =>
  flow.reduce((total, { id, seconds }) => total + costOfPose(id, seconds), 0);

/** What the player goes through, one thing at a time. */
export const getYogaSteps = (flow) =>
  flow.flatMap(({ id, seconds }) =>
    Array.from({ length: POSES[id].sides ?? 1 }, (_, i) => {
      const side = POSES[id].sides ? i + 1 : 0;
      return [
        { type: 'settle', pose: id, side, seconds: SETTLE_SECONDS },
        { type: 'hold', pose: id, side, seconds },
      ];
    }).flat(),
  );

const LOWER = ['Quads', 'Glutes', 'Hamstrings', 'Calves'];

/** Which half of the body was trained most, today or yesterday. */
export function getRecentFocus(sessions, today) {
  const yesterday = addDays(today, -1);
  const recent = Object.values(sessions).filter(({ status, date }) => status === 'done' && date >= yesterday);
  const muscles = recent
    .flatMap(({ ex }) => ex)
    .filter(({ sets }) => sets.some(({ done }) => done))
    .map(({ id }) => EXERCISE_BY_ID[id]?.muscles[0])
    .filter(Boolean);
  if (!muscles.length) return null;
  const lower = muscles.filter((muscle) => LOWER.includes(muscle)).length;
  return lower * 2 >= muscles.length ? 'lower' : 'upper';
}

/** The yoga that answers a reason for coming. */
const WHY_NEEDS = { calm: ['sleep'], flexible: ['hips', 'back'] };

/**
 * Today's programme: what was trained comes first, then what the person asked for, then whatever is due.
 * @returns {{ id: string, reason: 'stage'|'lower'|'upper'|'aim'|'turn' } | null}
 */
export function suggestProgramme(profile, { sessions, practice }, today) {
  const programmes = getProgrammes(profile);
  if (!programmes.length) return null;
  if (programmes.length === 1) return { id: programmes[0], reason: 'stage' };
  const lastDone = (id) =>
    Object.values(practice)
      .filter(({ program }) => program === id)
      .map(({ date }) => date)
      .sort()
      .at(-1) ?? '';
  const yesterday = addDays(today, -1);
  const isFresh = (id) => lastDone(id) < yesterday;
  const helps = (id, ...needs) => PROGRAMMES[id].helps.some((need) => needs.includes(need));
  const leastRecent = (ids) => ids.toSorted((a, b) => lastDone(a).localeCompare(lastDone(b)))[0];

  const focus = getRecentFocus(sessions, today);
  const need = focus && { lower: 'hips', upper: 'upper' }[focus];
  const afterTraining = need && programmes.filter((id) => helps(id, need) && isFresh(id));
  if (afterTraining?.length) return { id: leastRecent(afterTraining), reason: focus };
  // Balance and leg strength matter more from menopause, when bones get thinner.
  const aims = [
    ...(profile.care.aims ?? []),
    ...getWhys(profile).flatMap((why) => WHY_NEEDS[why] ?? []),
    ...(profile.care.stage === 'meno' ? ['balance'] : []),
  ];
  const wanted = programmes.filter((id) => helps(id, ...aims));
  if (wanted.length) return { id: leastRecent(wanted), reason: 'aim' };
  return { id: leastRecent(programmes), reason: 'turn' };
}

/** Each level is held a little longer, and done in a harder position. */
const PELVIC_LEVELS = [
  { fromDays: 0, hold: 3, rest: 5, reps: 5, quick: 5, position: 'lying', grows: { fromDays: 7, hold: 5 } },
  { fromDays: 14, hold: 5, rest: 5, reps: 8, quick: 8, position: 'sitting' },
  {
    fromDays: 28,
    hold: 7,
    rest: 10,
    reps: 10,
    quick: 10,
    position: 'standing',
    grows: { fromDays: 42, hold: 10 },
  },
  { fromDays: 56, hold: 10, rest: 10, reps: 10, quick: 10, position: 'moving' },
  { fromDays: 84, hold: 10, rest: 10, reps: 10, quick: 10, position: 'moving', rounds: 2 },
];
/** After an aching round, the muscles only let go for this many days. */
const ACHE_REST_DAYS = 2;

/** Nobody pregnant is asked to lie flat on their back. */
export const getPelvicLevels = ({ care }) =>
  PELVIC_LEVELS.map((level) =>
    level.position === 'lying' && care.stage === 'preg' ? { ...level, position: 'side' } : level,
  );

export const isPelvic = ({ kind }) => kind === 'pelvic';
export const countPelvicRounds = (practice, today) =>
  Object.values(practice).filter((entry) => isPelvic(entry) && entry.date === today).length;

const RELAX_ONLY = { mode: 'relax', moves: ['relax'], rounds: PELVIC_ROUNDS_A_DAY };

/**
 * Squeezing makes a tight or painful pelvic floor worse, so those people get letting go instead.
 * @returns {{ mode: 'wait'|'relax'|'squeeze', moves?: string[], rounds?: number, isResting?: boolean, level?: number, hold?: number, rest?: number, reps?: number,
 *   quick?: number, position?: string, days?: number }}
 */
export function getPelvicPlan(profile, practice, today = toDateKey()) {
  const { care } = profile;
  if (isWaitingForTeam(care)) return { mode: 'wait' };
  if (care.signs?.includes('pain')) return RELAX_ONLY;
  const done = Object.values(practice)
    .filter((entry) => isPelvic(entry) && ['squeeze', 'routine'].includes(entry.program))
    .sort((a, b) => a.at - b.at);
  const days = new Set(done.map(({ date }) => date)).size;
  const last = done.at(-1);
  if (last?.feel === 'ache' && addDays(last.date, ACHE_REST_DAYS) >= today) {
    return { ...RELAX_ONLY, isResting: true, days };
  }
  const earned = PELVIC_LEVELS.findLastIndex(({ fromDays }) => days >= fromDays);
  const isTooHard = last?.feel === 'hard';
  const level = Math.max(0, earned - (isTooHard ? 1 : 0));
  const { hold, rest, reps, quick, position, grows, rounds } = getPelvicLevels(profile)[level];
  const hasGrown = grows && days >= grows.fromDays && !(isTooHard && level === earned);
  return {
    mode: 'squeeze',
    moves: getRoundMoves(profile, { level: level + 1, roundsDone: done.length }),
    level: level + 1,
    hold: hasGrown ? grows.hold : hold,
    // Letting go fully matters as much as the squeeze.
    rest,
    reps,
    quick,
    position,
    rounds: rounds ?? PELVIC_ROUNDS_A_DAY,
    days,
  };
}

export const getStepsSeconds = (steps) => steps.reduce((total, { seconds }) => total + seconds, 0);

export const countYogaMinutes = (practice, since) =>
  Object.values(practice)
    .filter((entry) => !isPelvic(entry) && entry.date >= since)
    .reduce((total, { min }) => total + min, 0);

/** Low sugar can come on during any exercise. */
export const needsSugarNearby = (profile) => hasCondition(profile, 't2');
