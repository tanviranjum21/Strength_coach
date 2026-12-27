/**
 * Installs the service worker, and moves to a new version. The website and the phone app are the same files,
 * so both change with each release. It happens by itself when that interrupts nobody, or at a tap on Update.
 * Opening the app is always such a moment: everything logged is saved, also halfway through a workout.
 */

/** A sign-in or password link is handled once, so do not reload over it. */
const openedByLink = /access_token|error_code|[?&]code=/.test(location.href);
const CHECK_MS = 60 * 60_000;
const UPDATED = 'coach:updated';

let registration = null;
let wasAsked = false;
/** Nobody has touched the page since it opened, so starting again interrupts nothing. */
let isJustOpened = true;
let onChange = () => {};

/** Resolves once this device can open the app without signal. Never resolves where it cannot. */
export const whenKept = () => navigator.serviceWorker?.ready ?? new Promise(() => {});

/** True when a newer version is on this device, waiting to be used. */
export const hasUpdate = () => Boolean(registration?.waiting && navigator.serviceWorker.controller);
export const onUpdateChange = (listener) => (onChange = listener);

const moveToNewVersion = () => registration?.waiting?.postMessage('activate');

/** What has been logged is saved already, so this is safe even during a workout. */
export function updateNow() {
  wasAsked = true;
  moveToNewVersion();
}

/** Asks the server. A new version then arrives by itself. @returns {Promise<'new'|'latest'|'failed'>} */
export async function checkForUpdate() {
  try {
    await registration.update();
  } catch {
    return 'failed';
  }
  return registration.installing || registration.waiting ? 'new' : 'latest';
}

/** The version running now, or null when the page is not run from this device. */
export function getVersion() {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return Promise.resolve(null);
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }) => resolve(data);
    worker.postMessage('version', [port2]);
  });
}

/** True once after a tap on Update. */
export function wasJustUpdated() {
  const isNew = sessionStorage.getItem(UPDATED) !== null;
  sessionStorage.removeItem(UPDATED);
  return isNew;
}

function watchForNewVersion(whenReady) {
  const watch = () => registration.installing?.addEventListener('statechange', whenReady);
  registration.addEventListener('updatefound', watch);
  // The browser may have found it before this ran.
  watch();
}

/** @param {{ isBusy: () => boolean }} options `isBusy` is true during a workout or while typing. */
export async function startOffline({ isBusy }) {
  // Only the built app has a service worker, so local changes always show at once.
  if (!navigator.serviceWorker || !('offline' in document.documentElement.dataset)) return;

  for (const touch of ['pointerdown', 'keydown'])
    addEventListener(touch, () => (isJustOpened = false), { capture: true, once: true });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (wasAsked) sessionStorage.setItem(UPDATED, 'yes');
    if (wasAsked || isJustOpened || !isBusy()) location.reload();
  });

  try {
    registration = await navigator.serviceWorker.register('service-worker.js');
  } catch {
    return; // Private windows may refuse. The app still works with a connection.
  }

  const moveWhenFree = () => {
    if (isJustOpened || !isBusy()) moveToNewVersion();
  };
  watchForNewVersion(() => {
    if (isJustOpened && !openedByLink && hasUpdate()) moveToNewVersion();
    onChange();
  });
  if (!openedByLink) moveWhenFree();
  onChange();
  document.addEventListener('visibilitychange', () => {
    moveWhenFree();
    if (!document.hidden) checkForUpdate();
  });
  setInterval(checkForUpdate, CHECK_MS);
}
