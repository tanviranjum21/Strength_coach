/** Offers notifications on Today, because nobody looks for them in a menu. */
import { PUSH_PROBLEMS } from '../../content/push.js';
import { getPushState, sendTestPush, turnOnPush } from '../../services/push.js';
import { getProfile, today } from '../../services/selectors.js';
import { readLocal, writeLocal } from '../../services/storage.js';
import { save } from '../../services/store.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

export const DEFAULT_TIME = '18:00';
const HIDDEN = 'push-hidden';

/** Nudges work before anybody has chosen training days. */
const createReminder = (reminder) => ({
  days: [],
  time: DEFAULT_TIME,
  since: today(),
  ...reminder,
  tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
});

/** Sends a test as soon as notifications are on, so nobody has to wonder whether they work. */
export async function confirmPush() {
  const test = await sendTestPush().catch(() => null);
  showToast(
    test === 'sent'
      ? 'Notifications are on. A test is on its way to this phone.'
      : 'Notifications are on. Send a test from Days and reminders in the menu.',
  );
}

/** What has to happen before this device can get nudges. */
const FIRST_NEEDED = {
  'needs-account': [
    '#account',
    'Create a free account',
    'It needs a free account, which also keeps your days safe.',
  ],
  'needs-app': ['#install', 'Get the phone app', 'On an iPhone it needs the app on your home screen.'],
};

export function pushCard() {
  const status = getPushState();
  const needed = FIRST_NEEDED[status];
  // Hidden for one situation, so it can come back once when things change.
  if ((status !== 'off' && !needed) || readLocal(HIDDEN) === status) return null;
  return html`
    <section class="container section" id="push-card">
      <div class="panel">
        <h2>Shall I push you?</h2>
        <p>
          A call in the morning, one before you train, and another if your list is not finished by the
          evening. I name what is left and what is at stake. I go quiet if you do.
          ${needed?.[2] ?? 'You can change it under Days and reminders.'}
        </p>
        <div class="cluster">
          ${
            needed
              ? html`<a class="button button--primary" href="${needed[0]}">${needed[1]}</a>`
              : html`<button type="button" class="button button--primary" data-action="push-card:on">
                  Yes, push me
                </button>`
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
      rem: { ...createReminder(profile.rem), push: true, pushStreak: true, pushAt: Date.now() },
    });
    renderInPlace();
    await confirmPush();
  },
  'push-card:hide'() {
    writeLocal(HIDDEN, getPushState());
    renderInPlace();
  },
});
