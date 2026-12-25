/** Choosing workout days, a time, and whether to be emailed. */
import { config } from '../../config.js';
import { SUGGESTED_DAYS, WEEKDAYS, WEEKDAYS_FROM_MONDAY } from '../../content/options.js';
import { account } from '../../services/account.js';
import { getProfile, today } from '../../services/selectors.js';
import { save, userId } from '../../services/store.js';
import { choices } from '../components/fields.js';
import { onForms } from '../events.js';
import { html } from '../html.js';
import { navigate } from '../router.js';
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
          ${emailField(reminder)}
          <button class="button button--primary button--large">Save</button>
        </form>
      </section>
    `;
  },
};

const sameDays = (a, b) => String(a.toSorted()) === String(b.toSorted());

onForms({
  reminders(form) {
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
    save('profile', { ...profile, rem: reminder });
    navigate('today');
    showToast(
      hasEmailField && email
        ? 'Saved. We will email you 30 minutes before.'
        : 'Saved. Your streak follows these days.',
    );
  },
});
