/**
 * How a treat changes the day. Never as a punishment: exercise is not a way to pay for food. See
 * docs/health-rules.md. The keys are stored with each day, so never rename them.
 */
import { addDays } from './dates.js';
import { getHoldReason, needsGentlePlan } from './health.js';

export const TREATS = ['small', 'big'];
/** An easy walk after eating, in minutes. */
const WALK_MINUTES = { small: 10, big: 15 };
/** So that big meals never become a reason to train more and more. */
const MOST_FUELLED_IN_A_WEEK = 2;

/** Minutes of easy walking to offer, or 0 when moving more is not a good idea. */
export function getTreatWalk(treat, profile, { isUnwell = false } = {}) {
  if (isUnwell || getHoldReason(profile)) return 0;
  return WALK_MINUTES[treat] ?? 0;
}

/** True when today's big meal is good fuel for a little more lifting. */
export function isWellFuelled(days, profile, today) {
  if (days[today]?.treat !== 'big' || profile.level === 'new' || needsGentlePlan(profile)) return false;
  const earlier = [1, 2, 3, 4, 5, 6].filter((count) => days[addDays(today, -count)]?.treat === 'big');
  return earlier.length < MOST_FUELLED_IN_A_WEEK;
}
