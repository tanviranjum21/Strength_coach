/** How to put the app on this device. */
import { account } from '../../services/account.js';
import {
  askToInstall,
  canInstallNow,
  getDevice,
  isInstalled,
  onInstallChange,
} from '../../services/install.js';
import { checkForUpdate, getVersion, hasUpdate, updateNow, whenKept } from '../../services/offline.js';
import { countPending, userId } from '../../services/store.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { getCurrentView, renderInPlace } from '../router.js';

const STEPS = {
  iphone: [
    'Tap the Share button: a square with an arrow pointing up. If you cannot see it, tap the three dots first.',
    'Scroll down and tap Add to Home Screen.',
    'Tap Add. Open Strength from your home screen from now on.',
  ],
  android: [
    'Open the browser menu: the three dots or lines.',
    'Tap Install app or Add to Home screen.',
    'Open Strength from your home screen from now on.',
  ],
  computer: [
    'In Chrome or Edge, click the install icon at the end of the address bar.',
    'In Safari on a Mac, open the File menu and choose Add to Dock.',
    'For your phone, open this address there and choose Get the phone app in the menu.',
  ],
};

let isKept = false;
let version = null;
let updateStatus = '';

const redraw = () => {
  if (['install', 'today'].includes(getCurrentView())) renderInPlace();
};

/** iPhones give the home screen app a store of its own, so a log kept only in Safari stays behind. */
const signInFirst = () => html`
  <aside class="notice" id="install-sign-in">
    <h2>Sign in first</h2>
    <p>
      An iPhone keeps the app and the browser apart. A free account moves your log across: sign in here, then
      sign in once more in the app.
    </p>
    <a class="button button--primary" href="#account">Create account or sign in</a>
  </aside>
`;

const updates = () => html`
  <h2>Updates</h2>
  <p>
    The website and the app are the same, and new versions arrive by themselves. You never have to download
    the app again.
  </p>
  <p id="update-status" role="status">${updateStatus || `This is version ${version}.`}</p>
  <button type="button" class="button" id="update-check" data-action="install:check">
    ${hasUpdate() ? 'Update now' : 'Check for updates'}
  </button>
`;

const steps = (device) => html`
  <ol class="install-steps">
    ${STEPS[device].map((step) => html`<li>${step}</li>`)}
    ${device === 'iphone' && account && html`<li>Sign in once inside the app to see your log there.</li>`}
  </ol>
  ${
    device === 'iphone' &&
    html`<p class="small muted">Opened this from another app and see no Share button? Open it in Safari.</p>`
  }
`;

export const installView = {
  tab: 'profile',
  render() {
    const device = getDevice();
    const losesLog = device === 'iphone' && account && !userId && countPending() > 0;
    return html`
      <section class="hero">
        <div class="container section">
          <h1>${isInstalled() ? 'You have the app' : 'Put your coach on your phone'}</h1>
          <p class="lead">It opens from your home screen and works without signal.</p>
          ${
            !isInstalled() &&
            canInstallNow() &&
            html`
              <button type="button" class="button button--accent button--large" data-action="install:ask">
                Install the app
              </button>
            `
          }
        </div>
      </section>
      <section class="container section split">
        <div>
          ${!isInstalled() && losesLog && signInFirst()}
          ${
            !isInstalled() &&
            !canInstallNow() &&
            html`<h2>How to add it</h2>
              ${steps(device)}`
          }
          <p id="install-status" role="status">
            ${isKept ? 'Ready: this device can open the app without signal.' : 'Stay online for a moment while the app is saved to this device.'}
          </p>
          ${version && updates()}
        </div>
        <div>
          <h2>Without signal you can</h2>
          <ul class="list">
            <li>check in, and start and finish a workout</li>
            <li>watch every exercise demo</li>
            <li>log cardio, habits, weight and health readings</li>
            <li>see your plan and progress</li>
          </ul>
          <p>
            ${userId ? 'What you log is saved to your account when the signal is back.' : 'What you log stays on this device.'}
            Signing in needs a connection.
          </p>
        </div>
      </section>
    `;
  },
};

const UPDATE_MESSAGES = {
  new: 'A new version is on its way. Tap Update when it appears.',
  latest: 'You have the newest version.',
  failed: 'Could not check. Try again when you are online.',
};

onActions({
  'install:ask': askToInstall,
  async 'install:check'() {
    if (hasUpdate()) return updateNow();
    updateStatus = UPDATE_MESSAGES[await checkForUpdate()];
    redraw();
  },
});
getVersion().then((found) => {
  version = found;
  if (getCurrentView() === 'install') redraw();
});
onInstallChange(redraw);
whenKept().then(() => {
  isKept = true;
  if (getCurrentView() === 'install') redraw();
});
