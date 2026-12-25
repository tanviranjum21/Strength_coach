/** Installs the service worker, and moves to a new version when that interrupts nobody. */

/** A sign-in or password link is handled once, so do not reload over it. */
const openedByLink = /access_token|error_code|[?&]code=/.test(location.href);

/** Resolves once this device can open the app without signal. Never resolves where it cannot. */
export const whenKept = () => navigator.serviceWorker?.ready ?? new Promise(() => {});

/** @param {{ isBusy: () => boolean }} options `isBusy` is true during a workout or while typing. */
export async function startOffline({ isBusy }) {
  // Only the built app has a service worker, so local changes always show at once.
  if (!navigator.serviceWorker || !('offline' in document.documentElement.dataset)) return;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!isBusy()) location.reload();
  });

  let registration;
  try {
    registration = await navigator.serviceWorker.register('service-worker.js');
  } catch {
    return; // Private windows may refuse. The app still works with a connection.
  }

  const moveToNewVersion = () => {
    if (!isBusy()) registration.waiting?.postMessage('activate');
  };
  if (!openedByLink) moveToNewVersion();
  document.addEventListener('visibilitychange', () => {
    moveToNewVersion();
    if (!document.hidden) registration.update().catch(() => {});
  });
}
