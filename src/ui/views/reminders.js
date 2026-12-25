/** Choosing workout days, a time, and how to be reminded. */
import { config } from '../../config.js';
import { SUGGESTED_DAYS, WEEKDAYS, WEEKDAYS_FROM_MONDAY } from '../../content/options.js';
import { account } from '../../services/account.js';
import { getPushState, sendTestPush, turnOffPush, turnOnPush } from '../../services/push.js';
import { getProfile, today } from '../../services/selectors.js';
import { save, userId } from '../../services/store.js';
import { choices } from '../components/fields.js';
import { onActions, onForms } from '../events.js';
import { html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';

const DEFAULT_TIME = '18:00';

function emailField(reminder) {
  if (!config.emailReminders || !account) return null;
  const isOn = reminder.email !== false;
  return html`
    <fieldset>
      <legend>Email reminder</legend>
      ${
        userId
          ? html`
              <label class="consent">
                <input type="checkbox" id="reminder-email" name="email" ${isOn ? 'checked' : ''} />
                <span>Email me 30 minutes before, at ${account.getEmail()}</span>
              </label>
            `
          : html`
              <p>Reminders go to the email on your account. <a href="#account">Sign in or create one</a></p>
            `
      }
    </fieldset>
  `;
}

const PUSH_PROBLEMS = {
  refused: 'Notifications are not allowed, so nothing was turned on.',
  'not-ready': 'Notifications are not set up on this site yet. Your days are saved.',
  failed: 'This device could not turn on notifications. Check your connection and try again.',
};
const TEST_RESULTS = {
  sent: 'Sent. It should arrive within a minute.',
  wait: 'One was just sent. Wait a moment and try again.',
  'no-device': 'This device is not registered yet. Try again in a moment.',
  'signed-out': 'Sign in again first.',
};

const wantsPush = (reminder) => Boolean(reminder?.push || reminder?.pushStreak);

const pushChoice = (name, isOn, label) => html`
  <label class="consent">
    <input type="checkbox" id="reminder-${name}" name="${name}" ${isOn ? 'checked' : ''} />
    <span>${label}</span>
  </label>
`;

const PUSH_ADVICE = {
  'needs-app': html`
    <p>On an iPhone, notifications work only in the app. <a href="#install">Get the phone app</a></p>
  `,
  'needs-account': html`<p>Notifications need an account. <a href="#account">Sign in or create one</a></p>`,
  blocked: html`
    <p>
      Notifications are blocked. Allow them for Strength Coach in the settings of your phone or browser, then
      come back here.
    </p>
  `,
};

const pushButton = (action, label) => html`
  <button type="button" class="button button--compact" id="push-${action}" data-action="push:${action}">
    ${label}
  </button>
`;

function pushField(reminder) {
  const status = getPushState();
  if (status === 'none') return null;
  return html`
    <fieldset id="reminder-push-field">
      <legend>Notifications</legend>
      ${
        PUSH_ADVICE[status] ??
        html`
          ${pushChoice('push', reminder.push, 'Remind me 30 minutes before each workout')}
          ${pushChoice('pushStreak', reminder.pushStreak, 'Warn me the day after I miss one, before my streak ends')}
          <div class="cluster">
            ${status === 'on' && [pushButton('test', 'Send a test'), pushButton('stop', 'Stop on this device')]}
            ${status === 'off' && wantsPush(reminder) && pushButton('start', 'Turn on for this device too')}
          </div>
        `
      }
    </fieldset>
  `;
}

export const remindersView = {
  tab: '',
  render() {
    const profile = getProfile();
    const reminder = profile.rem || {};
    const days = WEEKDAYS_FROM_MONDAY.map((day) => ({ value: day, label: WEEKDAYS[day].slice(0, 3) }));
    const selected = reminder.days?.length ? reminder.days : SUGGESTED_DAYS[profile.days];
    return html`
      <section class="container container--narrow section">
        <h1>When will you train?</h1>
        <p class="lead">
          Your plan has ${profile.days} workouts a week. Each one you finish adds to your streak. Rest days
          are safe, and you can be one day late.
        </p>
        <form data-form="reminders">
          <fieldset>
            <legend>Days</legend>
            ${choices('day', days, selected, { type: 'checkbox' })}
          </fieldset>
          <fieldset>
            <legend><label for="reminder-time">Time</label></legend>
            <input
              class="input--short"
              id="reminder-time"
              name="time"
              type="time"
              required
              value="${reminder.time || DEFAULT_TIME}"
            />
          </fieldset>
          ${pushField(reminder)} ${emailField(reminder)}
          <button class="button button--primary button--large">Save</button>
        </form>
      </section>
    `;
  },
};

const sameDays = (a, b) => String(a.toSorted()) === String(b.toSorted());

onForms({
  async reminders(form) {
    const answers = new FormData(form);
    const days = answers.getAll('day').map(Number);
    if (!days.length) return showToast('Pick at least one day.');
    const profile = getProfile();
    const previous = profile.rem;
    const hasEmailField = Boolean(form.elements.email);
    const email = hasEmailField ? answers.has('email') : previous?.email;
    const reminder = {
      days,
      time: answers.get('time'),
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      // New days count from today, so a change never breaks a streak already earned.
      since: previous && sameDays(previous.days, days) ? previous.since : today(),
    };
    if (email !== undefined) Object.assign(reminder, { email, at: Date.now() });
    const hasPushField = Boolean(form.elements.push);
    const push = hasPushField ? answers.has('push') : previous?.push;
    const pushStreak = hasPushField ? answers.has('pushStreak') : previous?.pushStreak;
    const isWanted = Boolean(push || pushStreak);
    // Asked for the first time. On a second device there is a button, so saving there never surprises.
    const isNew = hasPushField && isWanted && !wantsPush(previous) && getPushState() !== 'on';
    const result = isNew ? await turnOnPush() : 'on';
    if (isWanted && result === 'on') {
      Object.assign(reminder, {
        push,
        pushStreak,
        pushAt: isNew ? Date.now() : (previous?.pushAt ?? Date.now()),
      });
    }
    save('profile', { ...getProfile(), rem: reminder });
    if (isNew) {
      render();
      return showToast(PUSH_PROBLEMS[result] ?? 'Saved. Notifications are on.');
    }
    navigate('today');
    showToast(
      hasEmailField && email
        ? 'Saved. We will email you 30 minutes before.'
        : 'Saved. Your streak follows these days.',
    );
  },
});

onActions({
  async 'push:start'() {
    const result = await turnOnPush();
    render();
    showToast(PUSH_PROBLEMS[result] ?? 'Notifications are on for this device.');
  },
  async 'push:stop'() {
    await turnOffPush();
    render();
    showToast('This device gets no more notifications.');
  },
  async 'push:test'() {
    const result = await sendTestPush().catch(() => null);
    showToast(TEST_RESULTS[result] ?? 'Could not send. Try again when you are online.');
  },
});
