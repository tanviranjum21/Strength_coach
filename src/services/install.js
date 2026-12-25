/** Putting the app on the home screen. Each kind of phone has its own way. */
import { readLocal, writeLocal } from './storage.js';

let installPrompt = null;
let onChange = () => {};

addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  onChange();
});
addEventListener('appinstalled', () => {
  installPrompt = null;
  onChange();
});

/** Calls back when installing becomes possible, or has just happened. */
export const onInstallChange = (listener) => (onChange = listener);

/** True inside the installed app, not in a browser tab. */
export const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** @returns {'iphone'|'android'|'computer'} */
export function getDevice() {
  const { userAgent, maxTouchPoints } = navigator;
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1))
    return 'iphone';
  return /Android/.test(userAgent) ? 'android' : 'computer';
}

export const canInstallNow = () => Boolean(installPrompt);

/** Opens the browser's own question. */
export async function askToInstall() {
  const prompt = installPrompt;
  installPrompt = null; // It can be shown only once.
  await prompt?.prompt();
  onChange();
}

export const isOfferHidden = () => Boolean(readLocal('install-hidden'));
export const hideOffer = () => writeLocal('install-hidden', true);

// Asks the phone not to clear the log when it runs low on space.
if (isInstalled()) navigator.storage?.persist?.().catch(() => {});
