/**
 * Counts visits with Vercel Web Analytics, without cookies. The address of a screen can say something private, such as
 * `#kegels`, and a link from an email carries a token there, so everything after the page itself is taken off first.
 */
const SCRIPT = '/_vercel/insights/script.js';

/** Not on this computer, not at the old address, and not for people whose browser asks sites not to. */
export const mayCount = ({ protocol, hostname }, { doNotTrack, globalPrivacyControl } = {}) =>
  protocol === 'https:' && !hostname.endsWith('.github.io') && doNotTrack !== '1' && !globalPrivacyControl;

export function stripAddress(event) {
  const { origin, pathname } = new URL(event.url);
  return { ...event, url: origin + pathname };
}

if (globalThis.document && mayCount(location, navigator)) {
  // Calls wait in line until the script has loaded, and it reads this one before it sends anything.
  window.va ??= (...call) => (window.vaq ??= []).push(call);
  window.va('beforeSend', stripAddress);
  const script = document.createElement('script');
  script.src = SCRIPT;
  script.defer = true;
  document.head.append(script);
}
