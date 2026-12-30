/**
 * Everything a person has saved. A change shows at once, is kept in this browser, and is then sent to
 * their account when there is one. Anything not yet sent waits in `pending` and is tried again.
 *
 * Keys are `profile` or `collection/id`, such as `sessions/2026-12-25-ab12cd`.
 */
import { account } from './account.js';
import { learnExercises } from './known-exercises.js';
import { readLocal, removeLocal, writeLocal } from './storage.js';

const COLLECTIONS = ['sessions', 'cardio', 'weights', 'days', 'readings', 'devices', 'practice'];
const SAVE_DELAY_MS = 500;
const RETRY_MS = 15_000;
const SLOW_ACCOUNT_MS = 3000;
const LOCAL_USER = 'local';

const MESSAGES = {
  localOnly: 'Your log is kept on this device only.',
  offline: 'No signal. Keep going: everything is kept on this device and saved to your account later.',
  slow: 'Your saved log cannot be reached yet. This is the copy on this device.',
  notSent: 'Not saved to your account yet. Entries are kept on this device and will be sent again.',
};

const createEmptyState = () => ({
  profile: null,
  sessions: {},
  cardio: {},
  weights: {},
  days: {},
  readings: {},
  devices: {},
  practice: {},
});

/** Read-only outside this file: use save() and remove(). */
export let state = createEmptyState();
export let userId = null;
export let isReady = false;
/** What the bar at the top of the page should say, or an empty string. */
export let notice = '';

/** @type {Record<string, { v?: unknown, d?: 1 }>} Unsent changes: a value, or `d` for a deletion. */
let pending = {};
let sending = null;
let saveTimer = 0;
let retryTimer = 0;
let onChange = () => {};
let onSave = () => {};

export const countPending = () => Object.keys(pending).length;
export const cancelScheduledSaves = () => [saveTimer, retryTimer].forEach(clearTimeout);

const withDefaults = (saved) => ({ ...createEmptyState(), ...saved });

/** Not after someone signed out in another tab: their log must not come back. */
function persist() {
  if (account && !account.isSamePerson()) return;
  const owner = userId || LOCAL_USER;
  writeLocal('last', owner);
  writeLocal(`data:${owner}`, state);
  writeLocal(`dirty:${owner}`, pending);
}

function apply(key, value) {
  const [collection, id] = key.split('/');
  if (!id) state[collection] = value ?? null;
  else if (value === undefined) delete state[collection][id];
  else state[collection][id] = value;
}

function change(key, value, isTakenBack) {
  apply(key, value);
  if (key === 'profile') learnExercises(state);
  pending[key] = value === undefined ? { d: 1 } : { v: value };
  persist();
  scheduleSend(SAVE_DELAY_MS);
  onSave(isTakenBack);
}

/** @param {(isTakenBack: boolean) => void} listener Called after each change made here. */
export const whenSaved = (listener) => (onSave = listener);

export const save = (key, value) => change(key, value, false);
export const remove = (key) => change(key, undefined, true);
/** For undo: puts a value back, or removes it when there was none. */
export const restore = (key, value) => change(key, value, true);

function setNotice(message) {
  notice = message;
  onChange('notice');
}

function toPath(key) {
  return `data/users/${userId}/${key.includes('/') ? 'lists/' : ''}${key}`;
}

function scheduleSend(delay) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(sendPending, delay);
}

/** Whoever asks while changes are on their way waits for those. */
export function sendPending() {
  sending ??= sendAll().finally(() => (sending = null));
  return sending;
}

async function sendAll() {
  if (!account || !userId) return;
  let failed = false;
  for (const [key, entry] of Object.entries(pending)) {
    try {
      if (entry.d) await account.deleteRow(toPath(key));
      else await account.saveRow(toPath(key), structuredClone(entry.v));
      // It may have changed again while it was being sent.
      if (pending[key] === entry) delete pending[key];
    } catch {
      failed = true;
      clearTimeout(retryTimer);
      retryTimer = setTimeout(sendPending, RETRY_MS);
      break;
    }
  }
  persist();
  setNotice(failed ? (navigator.onLine ? MESSAGES.notSent : MESSAGES.offline) : '');
  if (!failed && countPending()) scheduleSend(300);
}

const isDated = (data) => typeof data.date === 'string';
const isSession = (data) =>
  isDated(data) && Array.isArray(data.ex) && data.ex.every((entry) => Array.isArray(entry?.sets));

/** A damaged row is left out, so that it cannot stop the whole app from opening. */
function isUsable(collection, data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;
  if (collection === 'sessions') return isSession(data);
  return collection === 'profile' || collection === 'devices' || isDated(data);
}

/** Builds the state from account rows, then lays unsent changes on top. */
function readRows(rows) {
  const next = createEmptyState();
  const base = `data/users/${userId}/`;
  for (const [path, data] of rows) {
    if (!path.startsWith(base)) continue;
    const key = path.slice(base.length).replace(/^lists\//, '');
    const [collection, id] = key.split('/');
    if (!isUsable(collection, data)) continue;
    if (id && COLLECTIONS.includes(collection)) next[collection][id] = structuredClone(data);
    else if (key === 'profile') next.profile = structuredClone(data);
  }
  state = next;
  for (const [key, entry] of Object.entries(pending)) apply(key, entry.v);
}

function open(message = '') {
  learnExercises(state);
  isReady = true;
  setNotice(message);
  onChange('data');
}

function openWithoutAccount() {
  state = withDefaults(readLocal(`data:${LOCAL_USER}`));
  pending = readLocal(`dirty:${LOCAL_USER}`) || {};
  open(MESSAGES.localOnly);
}

function openWithAccount(id) {
  userId = id;
  state = withDefaults(readLocal(`data:${id}`));
  pending = readLocal(`dirty:${id}`) || {};

  // Entries logged before signing in move into the account. Their plan does too, if it has none.
  const isAdopting = readLocal('adopt') === id;
  const localPending = (isAdopting && readLocal(`dirty:${LOCAL_USER}`)) || {};
  const localProfile = localPending.profile?.v;
  for (const [key, entry] of Object.entries(localPending)) {
    if (!key.includes('/') || pending[key]) continue;
    pending[key] = entry;
    apply(key, entry.v);
  }
  persist();

  // Slow or no connection: open this device's copy. Never offer setup over a plan that could not be read.
  if (!navigator.onLine && state.profile) open(MESSAGES.offline);
  const slowTimer = setTimeout(() => {
    if (!isReady && state.profile) open(MESSAGES.slow);
    else if (!isReady) setNotice(MESSAGES.slow);
  }, SLOW_ACCOUNT_MS);

  account.onRows((rows) => {
    clearTimeout(slowTimer);
    readRows(rows);
    if (!state.profile && localProfile) {
      apply('profile', localProfile);
      pending.profile = { v: localProfile };
    }
    persist();
    if (isAdopting) removeLocal(`dirty:${LOCAL_USER}`, `data:${LOCAL_USER}`, 'adopt');
    if (isReady) {
      learnExercises(state);
      onChange('data');
    } else open();
    sendPending();
  });
}

/** @param {(kind: 'data'|'notice') => void} listener Called when the page should catch up. */
export function connect(listener) {
  onChange = listener;
  addEventListener('online', sendPending);
  // Phones stop an app soon after it is left, so the last set goes out at once.
  document.addEventListener('visibilitychange', () => document.hidden && sendPending());
  addEventListener('offline', () => userId && isReady && setNotice(MESSAGES.offline));
  const id = account?.getUserId();
  if (id) openWithAccount(id);
  else openWithoutAccount();
}
