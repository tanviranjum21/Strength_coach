/**
 * Notifications on this device. Each device that wants them has a row in the account, which the database
 * reads when a reminder is due. See "Notifications" in docs/architecture.md.
 */
import { config } from '../config.js';
import { account } from './account.js';
import { getDevice, isInstalled } from './install.js';
import { readLocal, writeLocal } from './storage.js';
import { remove, save, sendPending, state, userId } from './store.js';

/** Stays the same on this device, so turning notifications on twice does not add it twice. */
function getDeviceId() {
  const id = readLocal('device') ?? crypto.randomUUID();
  writeLocal('device', id);
  return id;
}

const getSavedDevice = () => state.devices[getDeviceId()];
const getPushManager = async () => (await navigator.serviceWorker.ready).pushManager;

/**
 * @returns {'none'|'needs-app'|'needs-account'|'blocked'|'off'|'on'} `none` where the browser cannot do it.
 */
export function getPushState() {
  if (!account || !config.pushKey) return 'none';
  // Apple allows notifications only in the app on the home screen.
  if (getDevice() === 'iphone' && !isInstalled()) return 'needs-app';
  const isPossible = 'PushManager' in window && 'Notification' in window;
  if (!isPossible || !('offline' in document.documentElement.dataset)) return 'none';
  if (!userId) return 'needs-account';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && getSavedDevice() ? 'on' : 'off';
}

const toBytes = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));

async function subscribe() {
  const manager = await getPushManager();
  const options = { userVisibleOnly: true, applicationServerKey: toBytes(config.pushKey) };
  const { endpoint, keys } = (await manager.subscribe(options)).toJSON();
  const saved = getSavedDevice();
  if (saved?.endpoint === endpoint) return;
  const id = getDeviceId();
  save(`devices/${id}`, { id, endpoint, p256dh: keys.p256dh, auth: keys.auth, kind: getDevice() });
}

/**
 * Call it straight from a tap, or the browser will not ask.
 * @returns {Promise<'on'|'refused'|'not-ready'|'failed'>} `not-ready` before supabase/reminders.sql is run.
 */
export async function turnOnPush() {
  if ((await Notification.requestPermission()) !== 'granted') return 'refused';
  try {
    if (!(await account.call('push_ready'))) return 'not-ready';
  } catch {
    return navigator.onLine ? 'not-ready' : 'failed';
  }
  try {
    await subscribe();
  } catch {
    return 'failed';
  }
  await sendPending();
  return 'on';
}

/** Whoever used this device before must not have their reminders shown to the next person. */
export async function forgetSubscription() {
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => null);
  const subscription = await registration?.pushManager?.getSubscription().catch(() => null);
  await subscription?.unsubscribe().catch(() => {});
}

/** Stops notifications here and leaves other devices alone. */
export async function turnOffPush() {
  if (getSavedDevice()) remove(`devices/${getDeviceId()}`);
  await forgetSubscription();
}

/** @returns {Promise<'sent'|'wait'|'no-device'|'signed-out'>} */
export const sendTestPush = () => account.call('send_test_push');

let wasChecked = false;

/** Browsers change a device's address now and then, so look once each time the app opens. */
export async function refreshPush() {
  if (wasChecked) return;
  wasChecked = true;
  if (getPushState() !== 'on') return forgetSubscription();
  await subscribe().catch(() => {});
}
