/** The pelvic floor exercises, and which of them make up a round for one person. */

/**
 * `rep` is one repetition, as [type, seconds] pairs. `position` is set where the exercise needs its own.
 * @typedef {{ hold: number, rest: number, reps: number, quick: number }} Dose
 * @type {Record<string, { fromLevel: number, position?: string, reps: (dose: Dose) => number,
 *   rep: (dose: Dose) => [string, number][] }>}
 */
export const KEGELS = {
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
  if (id === 'thigh') return care.stage !== 'preg';
  if (id === 'bridge') return !['preg', 'baby6', 'pros'].includes(care.stage);
  if (id === 'squat') return !['baby6', 'pros'].includes(care.stage);
  return true;
}

/** Everything this person can do at some level, in the order of the table above. */
export const getKegelsFor = (profile) => Object.keys(KEGELS).filter((id) => canDo(id, profile));

/**
 * Long holds, quick lifts, one more that changes every round, and letting go.
 * That makes a varied day without making any round long.
 */
export function getRoundMoves(profile, { level, roundsDone }) {
  const [first, ...others] = [...getKegelNeeds(profile.care).flatMap((need) => EXTRAS[need]), ...GENERAL];
  const wanted = [first, NEW_AT_LEVEL[level], ...others].filter(Boolean);
  const extras = [...new Set(wanted)]
    .filter((id) => canDo(id, profile) && KEGELS[id].fromLevel <= level)
    .slice(0, EXTRAS_IN_TURN);
  return ['long', 'quick', extras[roundsDone % extras.length], 'relax'];
}

const FIRST_READY_SECONDS = 10;
const READY_SECONDS = 7;
const RELAX_ONLY_BREATHS = 12;

/** @returns {{ type: string, move: string, seconds: number, count?: number, of?: number }[]} */
export function getKegelSteps({ mode, moves, ...dose }) {
  const isRelaxOnly = mode === 'relax';
  return moves.flatMap((move, i) => {
    const of = isRelaxOnly ? RELAX_ONLY_BREATHS : KEGELS[move].reps(dose);
    const reps = Array.from({ length: of }, (_, rep) =>
      KEGELS[move].rep(dose).map(([type, seconds]) => ({ type, move, seconds, count: rep + 1, of })),
    ).flat();
    const seconds = i ? READY_SECONDS : FIRST_READY_SECONDS;
    return isRelaxOnly ? reps : [{ type: 'ready', move, seconds, count: i + 1, of: moves.length }, ...reps];
  });
}
