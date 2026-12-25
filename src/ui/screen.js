/** Keeps the screen on during a workout, so nobody unlocks a phone with chalky hands. */

/** A workout that somebody forgot to finish must not flatten the battery. Longer than any yoga session. */
const IDLE_MS = 30 * 60_000;
const RETRY_MS = 30_000;

let lock = null;
let isAsking = false;
let retryAt = 0;
let lastTouch = Date.now();

for (const type of ['pointerdown', 'keydown', 'scroll'])
  addEventListener(type, () => (lastTouch = Date.now()), { capture: true, passive: true });
// The browser lets go of the lock whenever the app is hidden.
document.addEventListener('visibilitychange', () => {
  retryAt = 0;
  lastTouch = Date.now();
});

export const canKeepScreenOn = () => 'wakeLock' in navigator;

/** Safe to call over and over: it only acts when something has to change. */
export async function keepScreenOn(isWanted) {
  if (!canKeepScreenOn()) return;
  if (!isWanted || document.hidden || Date.now() - lastTouch > IDLE_MS) {
    lock?.release().catch(() => {});
    lock = null;
    return;
  }
  if (lock || isAsking || Date.now() < retryAt) return;
  isAsking = true;
  try {
    const next = await navigator.wakeLock.request('screen');
    next.addEventListener('release', () => {
      if (lock === next) lock = null;
    });
    lock = next;
  } catch {
    retryAt = Date.now() + RETRY_MS; // Low battery mode refuses.
  } finally {
    isAsking = false;
  }
}
