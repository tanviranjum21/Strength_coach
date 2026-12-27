/**
 * The cardio that is going on now. It keeps the time it began, not a count of ticks, so it carries on when a phone
 * closes the app.
 */
import { getRunClock } from '../domain/cardio.js';
import { today } from './selectors.js';
import { readLocal, removeLocal, writeLocal } from './storage.js';

const KEY = 'cardio-run';

/**
 * @typedef {object} CardioRun
 * @property {string} date
 * @property {{ type: string, min: number, set?: object }} entry What gets logged.
 * @property {number} easy Minutes to begin and end slowly.
 * @property {number} before Milliseconds from before the last pause.
 * @property {number|null} since When it began or carried on. Null while paused.
 */

/** @type {CardioRun|null} */
let run = readLocal(KEY);

/** One from another day is over. */
export function getCardioRun() {
  if (run && run.date !== today()) dropCardioRun();
  return run;
}

function keep(next) {
  run = next;
  writeLocal(KEY, run);
}

export const startCardioRun = (entry, easy) =>
  keep({ date: today(), entry, easy, before: 0, since: Date.now() });

export function pauseCardioRun() {
  keep({ ...run, before: getRunClock(run, Date.now()).elapsed * 1000, since: null });
}

export const resumeCardioRun = () => keep({ ...run, since: Date.now() });

/** From where the time ran out, and not from when somebody looked. */
export const extendCardioRun = (minutes) =>
  keep({
    ...run,
    entry: { ...run.entry, min: run.entry.min + minutes },
    before: run.entry.min * 60_000,
    since: Date.now(),
  });

/** For undo. It comes back paused. */
export const restoreCardioRun = (old) => keep({ ...old, since: null });

export function dropCardioRun() {
  run = null;
  removeLocal(KEY);
}
