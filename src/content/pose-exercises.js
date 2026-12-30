/** The yoga poses as exercises, for who puts them in a workout of their own. */
import { POSES } from '../domain/poses.js';
import { MOVEMENTS } from './movements.js';
import { POSE_TEXT } from './poses.js';

const START = 'yoga-';
export const isPose = (id) => id.startsWith(START);
export const getPoseId = (id) => id.slice(START.length);

/** Upside down or with the legs up is not for high blood pressure. `advanced` keeps them away, see domain/health.js. */
const RISKY_TAGS = ['headDown', 'legsUp'];

/** Lying down to rest is no exercise. */
export const POSE_EXERCISES = Object.entries(POSES)
  .filter(([id]) => id !== 'rest')
  .map(([id, { hold, most = hold, tags, sides }]) => {
    const { name, how, muscles } = POSE_TEXT[id];
    return {
      id: `${START}${id}`,
      name,
      pattern: 'yoga',
      equipment: 'b',
      reps: [hold, most],
      load: null,
      timed: true,
      muscles: muscles.length ? muscles : ['Core'],
      cue: sides ? `${how} One set is one side.` : how,
      advanced: tags.some((tag) => RISKY_TAGS.includes(tag)),
    };
  });

/** How an exercise looks, or null for one that somebody wrote. */
export const getMovement = (id) =>
  MOVEMENTS[id] ?? (isPose(id) ? POSE_TEXT[getPoseId(id)]?.movement : null) ?? null;
