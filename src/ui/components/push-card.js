/** Offers notifications on Today, because nobody looks for them in a menu. */
import { PUSH_PROBLEMS } from '../../content/push.js';
import { getPushState, sendTestPush, turnOnPush } from '../../services/push.js';
import { getProfile } from '../../services/selectors.js';
import { readLocal, writeLocal } from '../../services/storage.js';
import { save } from '../../services/store.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const HIDDEN = 'push-hidden';

/** Sends a test as soon as notifications are on, so nobody has to wonder whether they work. */
export async function confirmPush() {
  const test = await sendTestPush().catch(() => null);
  showToast(
    test === 'sent'
      ? 'Notifications are on. A test is on its way to this phone.'
      : 'Notifications are on. Send a test from Training days and reminders in the menu.',
  );
}

export function pushCard() {
  if (getPushState() !== 'off' || readLocal(HIDDEN)) return null;
  const hasDays = Boolean(getProfile().rem?.days?.length);
  return html`
    <section class="container section" id="push-card">
      <div class="panel">
        <h2>Get a nudge before you train</h2>
        <p>
          A notification 30 minutes before each workout, and a warning before a streak ends.
          ${!hasDays && 'Pick your workout days first.'}
        </p>
        <div class="cluster">
          ${
            hasDays
              ? html`
                  <button type="button" class="button button--primary" data-action="push-card:on">
                    Turn on notifications
                  </button>
                `
              : html`<a class="button button--primary" href="#reminders">Pick my days</a>`
          }
          <button type="button" class="button button--link" data-action="push-card:hide">Not now</button>
        </div>
      </div>
    </section>
  `;
}

onActions({
  async 'push-card:on'() {
    const result = await turnOnPush();
    if (result !== 'on') {
      renderInPlace();
      return showToast(PUSH_PROBLEMS[result]);
    }
    const profile = getProfile();
    save('profile', {
      ...profile,
      rem: { ...profile.rem, push: true, pushStreak: true, pushAt: Date.now() },
    });
    renderInPlace();
    await confirmPush();
  },
  'push-card:hide'() {
    writeLocal(HIDDEN, true);
    renderInPlace();
  },
});
