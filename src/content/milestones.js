/** Words for milestones. The weights are well-known rough figures, so they are always given as "about". */
import { formatWhole, pluralize } from './format.js';

/** Kilograms, lightest first, matching MILESTONES.lifted. */
const HEAVY_THINGS = [
  [650, 'a classic Mini', 'classic Minis'],
  [1_900, 'a black cab', 'black cabs'],
  [7_500, 'a Routemaster bus', 'Routemaster buses'],
  [13_700, 'Big Ben, the bell', 'Big Bens'],
  [25_000, 'a Stonehenge sarsen', 'Stonehenge sarsens'],
  [78_700, 'an empty Concorde', 'empty Concordes'],
  [250_000, 'three Concordes', null],
];
const EVERYDAY_THINGS = [
  [10, 'a car tyre', 'car tyres'],
  [70, 'a washing machine', 'washing machines'],
  [500, 'a grand piano', 'grand pianos'],
];

/** "about 6 classic Minis", or null when there is too little to compare. */
export function compareWeight(kilos) {
  const thing = [...EVERYDAY_THINGS, ...HEAVY_THINGS].findLast(
    ([weight, , plural]) => plural && kilos >= weight,
  );
  if (!thing) return null;
  const [weight, one, many] = thing;
  const count = Math.round(kilos / weight);
  return `about ${count === 1 ? one : `${count} ${many}`}`;
}

export const MILESTONE_KINDS = {
  workouts: {
    title: 'Workouts',
    describe: (count) => pluralize(count, 'workout'),
    name: (step) => pluralize(step, 'workout'),
  },
  lifted: {
    title: 'Total lifted',
    describe: (count) => `${formatWhole(count)} kg`,
    name: (step) => HEAVY_THINGS.find(([weight]) => weight === step)[1],
  },
  bests: {
    title: 'Personal bests',
    describe: (count) => pluralize(count, 'best'),
    name: (step) => pluralize(step, 'personal best'),
  },
  weeks: {
    title: 'Weeks in a row',
    describe: (count) => pluralize(count, 'week'),
    name: (step) => `${step} weeks in a row`,
  },
};
