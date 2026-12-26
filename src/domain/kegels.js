/** The pelvic floor exercises, and which of them make up a round for one person. */

/**
 * `rep` is one repetition, as [type, seconds] pairs. `position` is set where the exercise needs its own.
 * @typedef {{ hold: number, rest: number, reps: number, quick: number }} Dose
 * @type {Record<string, { fromLevel: number, position?: string, reps: (dose: Dose) => number,
 *   rep: (dose: Dose) => [string, number][] }>}
 */
export const KEGELS = {
  breath: {
    fromLevel: 1,
    reps: () => 3,
    rep: () => [
      ['breath-in', 4],
      ['breath-lift', 5],
    ],
  },
  long: {
    fromLevel: 1,
    reps: ({ reps }) => reps,
    rep: ({ hold, rest }) => [
      ['squeeze', hold],
      ['let-go', rest],
    ],
  },
  quick: {
    fromLevel: 1,
    reps: ({ quick }) => quick,
    rep: () => [
      ['quick', 1],
      ['quick-rest', 2],
    ],
  },
  half: {
    fromLevel: 1,
    reps: () => 3,
    // Half the effort can be held for longer.
    rep: ({ hold }) => [
      ['half', hold + 5],
      ['half-rest', 5],
    ],
  },
  knack: {
    fromLevel: 1,
    reps: () => 5,
    rep: () => [
      ['brace', 2],
      ['cough', 1],
      ['cough-rest', 4],
    ],
  },
  steps: {
    fromLevel: 2,
    reps: () => 4,
    rep: () => [
      ['up1', 2],
      ['up2', 2],
      ['up3', 2],
      ['down', 4],
      ['loose', 4],
    ],
  },
  bridge: {
    fromLevel: 2,
    position: 'lying',
    reps: () => 8,
    rep: () => [
      // Two seconds to rise, and five at the top.
      ['bridge-up', 7],
      ['bridge-down', 5],
    ],
  },
  stand: {
    fromLevel: 2,
    position: 'chair',
    reps: () => 6,
    rep: () => [
      ['rise', 4],
      ['sit', 5],
    ],
  },
  thigh: {
    fromLevel: 2,
    position: 'pillow',
    reps: () => 8,
    rep: () => [
      ['press', 5],
      ['release', 5],
    ],
  },
  squat: {
    fromLevel: 3,
    position: 'standing',
    reps: () => 8,
    rep: () => [
      ['squat-down', 4],
      ['squat-up', 6],
      ['squat-loose', 2],
    ],
  },
  walk: {
    fromLevel: 3,
    position: 'moving',
    reps: () => 8,
    rep: () => [
      ['walk-squeeze', 5],
      ['walk-loose', 5],
    ],
  },
  fallout: {
    fromLevel: 1,
    position: 'lying',
    reps: () => 5,
    rep: () => [
      ['knee-out', 3],
      ['knee-in', 4],
    ],
  },
  fallouts: {
    fromLevel: 1,
    position: 'lying',
    reps: () => 10,
    rep: () => [
      ['knees-out', 3],
      ['knees-in', 4],
    ],
  },
  drive: {
    fromLevel: 1,
    position: 'kneeling',
    reps: () => 10,
    rep: () => [
      ['drive-back', 3],
      ['drive-up', 3],
    ],
  },
  baby: {
    fromLevel: 1,
    position: 'lying',
    reps: () => 1,
    rep: () => [['baby-hold', 20]],
  },
  lunge: {
    fromLevel: 1,
    position: 'kneeling',
    reps: () => 1,
    rep: () => [['lunge-hold', 15]],
  },
  relax: {
    fromLevel: 1,
    reps: () => 3,
    rep: () => [
      ['in', 4],
      ['out', 6],
    ],
  },
};

/** What each need asks of the muscles, most useful first. Every round has long holds and quick lifts as well. */
const EXTRAS = {
  fade: ['half', 'walk', 'bridge', 'thigh'],
  soft: ['thigh', 'bridge', 'squat', 'steps'],
  rare: ['half', 'bridge', 'steps'],
  varies: ['steps', 'half', 'walk'],
  finish: ['steps', 'half', 'walk'],
  cough: ['knack', 'stand', 'squat'],
  urge: ['half', 'steps'],
  drip: ['steps', 'half'],
};
const GENERAL = ['half', 'steps', 'bridge', 'thigh', 'stand', 'squat', 'walk'];
/** The exercise that each level is known for comes round as well, whatever the need. */
const NEW_AT_LEVEL = { 2: 'bridge', 3: 'squat', 4: 'stand', 5: 'stand' };
const EXTRAS_IN_TURN = 4;

/** @returns {string[]} Such as ['fade', 'cough'], by the names above. */
export const getKegelNeeds = ({ aims = [], now, leak = [] }) => [
  ...(aims.includes('erect') && now ? [now] : []),
  ...(aims.includes('finish') ? ['finish'] : []),
  ...(aims.includes('leaks') ? leak : []),
];

/** Pregnancy rules out lying on the back and pressing the knees together. Recent surgery or birth rules out loads. */
function canDo(id, { care, sore = [] }) {
  if (['stand', 'squat'].includes(id) && sore.includes('knee')) return false;
  if (['drive', 'lunge'].includes(id) && sore.includes('knee')) return false;
  if (['thigh', 'fallout', 'fallouts', 'baby'].includes(id)) return care.stage !== 'preg';
  if (id === 'bridge') return !['preg', 'baby6', 'pros'].includes(care.stage);
  if (id === 'squat') return !['baby6', 'pros'].includes(care.stage);
  return true;
}

/** Everything this person can do at some level, in the order of the table above. */
export const getKegelsFor = (profile) => Object.keys(KEGELS).filter((id) => canDo(id, profile));

/**
 * Breathwork, long holds, quick lifts, one more that changes every round, and letting go.
 * That makes a varied day without making any round long.
 */
export function getRoundMoves(profile, { level, roundsDone }) {
  const [first, ...others] = [...getKegelNeeds(profile.care).flatMap((need) => EXTRAS[need]), ...GENERAL];
  const wanted = [first, NEW_AT_LEVEL[level], ...others].filter(Boolean);
  const extras = [...new Set(wanted)]
    .filter((id) => canDo(id, profile) && KEGELS[id].fromLevel <= level)
    .slice(0, EXTRAS_IN_TURN);
  return ['breath', 'long', 'quick', extras[roundsDone % extras.length], 'relax'];
}

/** Strength and release in turns, for about ten minutes. */
const ROUTINE = [
  { move: 'breath' },
  { move: 'fallout', side: 1 },
  { move: 'fallout', side: 2 },
  { move: 'baby' },
  { move: 'fallouts' },
  { move: 'baby' },
  { move: 'bridge', reps: 5 },
  { move: 'baby' },
  { move: 'bridge', reps: 5 },
  { move: 'baby' },
  { move: 'drive' },
  { move: 'lunge', side: 1 },
  { move: 'lunge', side: 2 },
  { move: 'drive' },
  { move: 'lunge', side: 1 },
  { move: 'lunge', side: 2 },
];

/** @returns {typeof ROUTINE} Empty for people who should not do loaded work, or work on their back, yet. */
export const getRoutine = (profile) =>
  ['preg', 'baby6', 'pros'].includes(profile.care.stage)
    ? []
    : ROUTINE.filter(({ move }) => canDo(move, profile));

const FIRST_READY_SECONDS = 10;
const READY_SECONDS = 7;
const RELAX_ONLY_BREATHS = 12;

const getReps = ({ move, side = 0, of }, dose) =>
  Array.from({ length: of }, (_, rep) =>
    KEGELS[move].rep(dose).map(([type, seconds]) => ({ type, move, side, seconds, count: rep + 1, of })),
  ).flat();

/** Each exercise starts with a moment to get into place. */
const withReady = (items, dose) =>
  items.flatMap((item, i) => {
    const { move, side = 0, reps } = item;
    const seconds = i ? READY_SECONDS : FIRST_READY_SECONDS;
    return [
      { type: 'ready', move, side, seconds, count: i + 1, of: items.length },
      ...getReps({ move, side, of: reps ?? KEGELS[move].reps(dose) }, dose),
    ];
  });

/** @returns {{ type: string, move: string, side: number, seconds: number, count: number, of: number }[]} */
export const getKegelSteps = ({ mode, moves, ...dose }) =>
  mode === 'relax'
    ? getReps({ move: 'relax', of: RELAX_ONLY_BREATHS }, dose)
    : withReady(
        moves.map((move) => ({ move })),
        dose,
      );
export const getRoutineSteps = (profile) => withReady(getRoutine(profile), {});

/** Days of practice for each milestone. The words are in content/kegels.js, in the same order. */
export const MILESTONE_DAYS = [3, 14, 28, 56, 84, 168];

/** @returns {{ index: number, from: number, to: number, days: number, share: number } | null} Null once all are reached. */
export function getNextMilestone(days) {
  const index = MILESTONE_DAYS.findIndex((target) => days < target);
  if (index < 0) return null;
  const to = MILESTONE_DAYS[index];
  const from = MILESTONE_DAYS[index - 1] ?? 0;
  return { index, from, to, days, share: (days - from) / (to - from) };
}
