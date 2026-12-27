/** Rewards somebody sets for themselves, and which milestones they have been shown. */
import { getMoment, getReward, getRewardStops } from '../domain/rewards.js';
import { getProfile, today } from './selectors.js';
import { getFinishedDays } from './steps.js';
import { save } from './store.js';

export const getMyReward = () => getReward(getProfile(), getFinishedDays().size);
export const getMyRewardStops = () => getRewardStops(getFinishedDays().size);

/** @param {{ name: string, at: number }} reward */
export const setReward = ({ name, at }) =>
  save('profile', { ...getProfile(), reward: { name, at, from: getFinishedDays().size } });

/** @returns {() => void} Undo. */
export function removeReward() {
  const before = getProfile();
  const { reward: _reward, ...rest } = before;
  save('profile', rest);
  return () => save('profile', before);
}

/** The milestone to celebrate now, or null. Asking marks it as celebrated. */
export function takeMoment() {
  const finished = getFinishedDays();
  const moment = getMoment(getProfile(), finished.size, finished.has(today()));
  if (moment) save('profile', { ...getProfile(), celebrated: moment });
  return moment;
}
