/** JSON in localStorage. Private windows and full disks fail quietly: the app still works in memory. */
const PREFIX = 'coach:';

export function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

export function writeLocal(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Nothing useful to do: the entry stays in memory and is still sent to the account.
  }
}

export function removeLocal(...keys) {
  for (const key of keys) localStorage.removeItem(PREFIX + key);
}
