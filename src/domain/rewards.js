/** What somebody promised themselves after a number of finished days, and the moments worth stopping for. */
import { JOURNEY_DAYS } from './steps.js';

/** Sooner than this is not something to work towards. */
const SHORTEST = 3;

/** The numbers of finished days a reward can wait at: the next stops on the path. */
export function getRewardStops(total) {
  const stops = JOURNEY_DAYS.filter((days) => days - total >= SHORTEST).slice(0, 3);
  return stops.length ? stops : [total + 30, total + 100];
}

/** @returns {{ name: string, at: number, left: number, share: number, isEarned: boolean }|null} */
export function getReward(profile, total) {
  if (!profile.reward) return null;
  const { name, from, at } = profile.reward;
  const left = Math.max(0, at - total);
  return { name, at, left, share: Math.max(0, total - from) / Math.max(1, at - from), isEarned: !left };
}

/** The number of days to celebrate now, or null. Each one is celebrated once. */
export function getMoment(profile, total, isTodayFinished) {
  if (!isTodayFinished || total <= (profile.celebrated ?? 0)) return null;
  return JOURNEY_DAYS.includes(total) || total === profile.reward?.at ? total : null;
}
