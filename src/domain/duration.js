/** How long training takes. */
export const SECONDS_PER_SET = 45;
/** Minutes set aside for warming up, by the time available. */
export const WARM_UP_MINUTES = { 10: 2, 20: 3, 40: 5, full: 8 };

export const secondsFor = (slot, sets = slot.sets, pace = 1) => sets * (slot.rest + SECONDS_PER_SET) * pace;

export const countSeconds = (slots, pace = 1) =>
  slots.reduce((total, slot) => total + secondsFor(slot, slot.sets, pace), 0);
