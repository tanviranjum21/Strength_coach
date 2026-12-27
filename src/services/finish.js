/** What still has to be celebrated. Kept in the browser, because a phone may close the app before it was seen. */
import { today } from './selectors.js';
import { readLocal, removeLocal, writeLocal } from './storage.js';

const KEY = 'finish';

/** @returns {{ kind: 'workout'|'cardio'|'day', date: string, id?: string, entry?: object }|null} */
export function getFinish() {
  const finish = readLocal(KEY);
  return finish?.date === today() ? finish : null;
}

/** A workout tells the story of what came after it as well, so nothing takes its place. */
export function queueFinish(finish) {
  if (!getFinish()) writeLocal(KEY, { ...finish, date: today() });
}

export function takeFinish() {
  const finish = getFinish();
  removeLocal(KEY);
  return finish;
}
