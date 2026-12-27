/** Weights: unit conversion, sensible jumps, plate maths and warm-up sets. */

const KG_TO_LB = 2.20462;
const STEP = {
  kg: { lower: 5, upper: 2.5, dumbbell: 2 },
  lb: { lower: 10, upper: 5, dumbbell: 5 },
};
const BAR_WEIGHT = { kg: 20, lb: 45 };
const PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };
const WARM_UP = [
  { share: 0.5, reps: 8 },
  { share: 0.7, reps: 5 },
  { share: 0.85, reps: 2 },
];

/** The weights on a gym floor: up to `to`, they go up by `step`. */
const RACK = {
  kg: {
    dumbbell: [
      { to: 10, step: 1 },
      { to: Infinity, step: 2 },
    ],
    upper: [{ to: Infinity, step: 2.5 }],
    lower: [{ to: Infinity, step: 5 }],
  },
  lb: {
    dumbbell: [
      { to: 25, step: 2.5 },
      { to: Infinity, step: 5 },
    ],
    upper: [{ to: Infinity, step: 5 }],
    lower: [{ to: Infinity, step: 10 }],
  },
};

const toHalf = (value) => Math.round(value * 2) / 2;

export function convertWeight(weight, from, to) {
  if (weight == null || from === to) return weight;
  return toHalf(from === 'kg' ? weight * KG_TO_LB : weight / KG_TO_LB);
}

/** How much to add when the top of the rep range is reached. */
export const weightStep = (exercise, unit) => STEP[unit][exercise.load];

/** Rounds to a weight that exists on the rack. */
export function roundLoad(weight, exercise, unit) {
  const isDumbbell = exercise.load === 'dumbbell';
  const smallest = unit === 'kg' ? (isDumbbell ? 1 : 2.5) : isDumbbell ? 2.5 : 5;
  return Math.max(smallest, Math.round(weight / smallest) * smallest);
}

/** Epley estimate, capped at 15 reps because it drifts beyond that. */
export function estimateOneRepMax(weight, reps) {
  return reps <= 1 ? weight : weight * (1 + Math.min(reps, 15) / 30);
}

/** Plates for each side of the bar, or null when the weight is lighter than the bar. */
export function platesPerSide(weight, unit) {
  const bar = BAR_WEIGHT[unit];
  let remaining = (weight - bar) / 2;
  if (remaining < 0) return null;
  const plates = [];
  for (const plate of PLATES[unit]) {
    while (remaining >= plate - 1e-9) {
      plates.push(plate);
      remaining -= plate;
    }
  }
  return { bar, plates };
}

export function warmUpSets(weight, exercise, unit) {
  const lightest = exercise.barbell ? BAR_WEIGHT[unit] : 0;
  return WARM_UP.map(({ share, reps }) => ({
    weight: Math.max(lightest, roundLoad(weight * share, exercise, unit)),
    reps,
  })).filter((set, i, sets) => set.weight < weight && (i === 0 || set.weight > sets[i - 1].weight));
}

const findRack = (weight, exercise, unit) => RACK[unit][exercise.load].find(({ to }) => weight <= to);

/** The next lighter weight that a gym has. */
export function roundToRack(weight, exercise, unit) {
  const { step } = findRack(weight, exercise, unit);
  return Math.max(RACK[unit][exercise.load][0].step, Math.floor(weight / step + 1e-9) * step);
}

/** One weight up or down on the rack. @param {1|-1} direction */
export function moveOnRack(weight, exercise, unit, direction) {
  const current = weight || 0;
  // Going down from 12 kg passes the end of the small steps, so the step below it counts.
  const { step } = findRack(direction > 0 ? current + 0.01 : current - 0.01, exercise, unit);
  const snapped = direction > 0 ? Math.floor(current / step + 1e-9) : Math.ceil(current / step - 1e-9);
  return Math.max(RACK[unit][exercise.load][0].step, (snapped + direction) * step);
}
