/** The kinds of training. Keys are stored in `profile.train`, so never rename them. */
import { doesLift, doesYoga, getWeekGoal } from '../domain/training.js';
import { pluralize } from './format.js';

export const TRAINING_TEXT = {
  lift: { name: 'Strength', detail: 'Lifting and cardio' },
  mix: { name: 'A mix of everything', detail: 'Lifting and cardio, with yoga on the days between' },
  yoga: { name: 'Only yoga', detail: 'No lifting, just yoga that suits you' },
  none: { name: 'Just small habits for now', detail: 'No workouts. Add them whenever you like' },
};

const times = (count) => ({ 1: 'once', 2: 'twice', 7: 'every day' })[count] ?? `${count} times`;

/** Such as "Lifting 3 times and yoga twice a week". */
export function describeWeek(profile) {
  const { lifts, yoga, total } = getWeekGoal(profile);
  if (!total) return 'Small daily habits';
  const parts = [
    doesLift(profile) && `Lifting ${times(lifts)}`,
    doesYoga(profile) && yoga > 0 && `${doesLift(profile) ? 'yoga' : 'Yoga'} ${times(yoga)}`,
  ].filter(Boolean);
  return `${parts.join(' and ')}${yoga === 7 ? '' : ' a week'}`;
}

/** What one entry in the week is called. */
export const nameSessions = (profile, count) =>
  pluralize(count, doesLift(profile) && !getWeekGoal(profile).yoga ? 'workout' : 'session');
