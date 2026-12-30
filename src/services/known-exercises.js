/** Makes yoga poses and the exercises somebody wrote known to the whole app, next to the library. */
import { POSE_EXERCISES } from '../content/pose-exercises.js';
import { EXERCISE_BY_ID, registerExercises } from '../domain/exercises.js';
import { createLost, isOwnId, readMade } from '../domain/own-exercise.js';

registerExercises(POSE_EXERCISES);

/** Call whenever the saved data was read or the profile changed. */
export function learnExercises({ profile, sessions }) {
  registerExercises(readMade(profile));
  // A workout may have come from a device whose profile did not come along.
  const lost = Object.values(sessions)
    .flatMap(({ ex }) => ex)
    .filter(({ id }) => isOwnId(id) && !EXERCISE_BY_ID[id]);
  registerExercises(lost.map(createLost));
}
