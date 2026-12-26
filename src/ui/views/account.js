/** Signing in, creating an account, and account settings. */
import { getFinishedSessions } from '../../domain/schedule.js';
import { account } from '../../services/account.js';
import { forgetSubscription, turnOffPush } from '../../services/push.js';
import { getName } from '../../services/selectors.js';
import { cancelScheduledSaves, countPending, sendPending, state, userId } from '../../services/store.js';
import { barbell } from '../components/barbell.js';
import { segmented } from '../components/fields.js';
import { onActions, onForms } from '../events.js';
import { pluralize } from '../../content/format.js';
import { $, html } from '../html.js';
import { navigate, render } from '../router.js';

const MIN_PASSWORD = 8;
const RESET_PAUSE_MS = 60_000;

/** @type {'in'|'up'|null} Chosen tab, or null to pick the likelier one. */
let mode = account?.linkMessage ? 'in' : null;
let typedEmail = '';
let message = account?.linkMessage ?? '';
let resetAllowedAt = 0;

const getMode = () => mode ?? (state.profile ? 'up' : 'in');

function showMessage(text) {
  message = text;
  const element = $('#account-message');
  if (element) element.textContent = text;
}

/** Runs one request at a time and shows what went wrong, if anything. */
async function submit(request) {
  if (account.isBusy) return;
  account.isBusy = true;
  showMessage('One moment.');
  try {
    await request();
  } catch (error) {
    showMessage(error.message);
  } finally {
    account.isBusy = false;
  }
}

/** A clean start, so nothing of the last person stays in memory. */
function reopenAt(view) {
  history.replaceState(null, '', `#${view}`);
  location.reload();
}

const passwordField = (label, autocomplete) => html`
  <div class="field">
    <label for="password">${label}</label>
    <div class="field__row">
      <input
        id="password"
        name="password"
        type="password"
        autocomplete="${autocomplete}"
        minlength="${MIN_PASSWORD}"
        required
      />
      <button type="button" class="button" data-action="account:show-password" aria-pressed="false">
        Show
      </button>
    </div>
  </div>
`;

const messageLine = () => html`<p class="form-message" id="account-message" role="status">${message}</p>`;

const COPY = {
  in: {
    title: 'Welcome back',
    lead: () =>
      state.profile
        ? 'What is logged on this device moves into the account you sign in to.'
        : 'Your plan, streak and progress are where you left them.',
    button: 'Sign in',
  },
  up: {
    title: 'Take your training anywhere',
    lead: () =>
      state.profile
        ? 'Everything you have logged on this device moves into your account.'
        : 'One free account keeps your plan and progress together.',
    button: 'Create my account',
  },
};

function signInScreen() {
  const current = getMode();
  const isNew = current === 'up';
  const { title, lead, button } = COPY[current];
  return html`
    <div class="account-page">
      <section class="hero">
        <div class="container">
          <h1>${title}</h1>
          <p class="lead">${lead()}</p>
          ${barbell(isNew ? 1 : 4, 5)}
        </div>
      </section>
      <section class="container section">
        ${segmented({
          id: 'mode',
          action: 'account:mode',
          options: [
            { value: 'in', label: 'Sign in' },
            { value: 'up', label: 'Create account' },
          ],
          selected: current,
          label: 'Sign in or create an account',
        })}
        <form class="stack" data-form="sign-in">
          ${
            isNew &&
            html`
              <label class="field">
                First name
                <input
                  id="first-name"
                  name="name"
                  autocomplete="given-name"
                  maxlength="40"
                  value="${getName()}"
                />
              </label>
            `
          }
          <label class="field">
            Email
            <input id="email" name="email" type="email" autocomplete="email" required value="${typedEmail}" />
          </label>
          ${
            isNew
              ? passwordField(`Password, at least ${MIN_PASSWORD} characters`, 'new-password')
              : passwordField('Password', 'current-password')
          }
          <button class="button button--primary button--large" id="sign-in-button">${button}</button>
          ${messageLine()}
          ${
            isNew
              ? html`
                  <p class="small muted">
                    Your entries are stored as described in the <a href="privacy.html">privacy notice</a>.
                  </p>
                `
              : html`
                  <button type="button" class="button button--link" data-action="account:forgot">
                    Forgot your password?
                  </button>
                `
          }
        </form>
        ${!state.profile && html`<p>No plan yet? <a href="#setup">Build one first</a>, no account needed.</p>`}
      </section>
    </div>
  `;
}

const newPasswordScreen = () => html`
  <section class="container container--narrow section">
    <h1>Choose a new password</h1>
    ${account.recoveringEmail && html`<p class="lead">For <b>${account.recoveringEmail}</b>.</p>`}
    <form class="stack" data-form="new-password">
      ${passwordField(`New password, at least ${MIN_PASSWORD} characters`, 'new-password')}
      <button class="button button--primary button--large">Save password</button>
      ${messageLine()}
    </form>
  </section>
`;

const settingsScreen = () => html`
  <section class="container container--narrow section">
    <h1>Your account</h1>
    ${messageLine()}
    <p class="lead">
      Signed in as <b>${account.getEmail()}</b>.
      ${countPending() ? `${pluralize(countPending(), 'change')} not sent yet.` : 'Everything is saved to your account.'}
    </p>
    <p>
      ${pluralize(getFinishedSessions(state.sessions).length, 'workout')} logged.
      <a href="#progress">See your progress</a>
    </p>
    <div class="cluster">
      <button type="button" class="button" data-action="account:sign-out">Sign out</button>
      <a class="button button--link" href="privacy.html">Privacy notice</a>
    </div>
    <details class="danger-zone">
      <summary>Delete account</summary>
      <p>This erases your account and everything you have logged. It cannot be undone.</p>
      <form class="field__row" data-form="delete-account">
        <input
          name="confirmation"
          aria-label="Type DELETE to confirm"
          placeholder="Type DELETE"
          autocomplete="off"
        />
        <button class="button">Delete for good</button>
      </form>
    </details>
  </section>
`;

export const accountView = {
  render() {
    if (account.isRecovering) return newPasswordScreen();
    return userId ? settingsScreen() : signInScreen();
  },
};

/** The first press warns about unsent entries. The second one goes ahead. */
function signOut(button) {
  return submit(async () => {
    await sendPending();
    // Something may have changed while the first ones were being sent.
    if (countPending()) await sendPending();
    if (countPending() && !button.dataset.warned) {
      button.dataset.warned = 'true';
      button.textContent = 'Sign out and lose them';
      showMessage(
        'Some changes have not been sent yet. Connect to the internet first, or sign out and lose them.',
      );
      return;
    }
    // The next person on this device must not get these reminders.
    await turnOffPush();
    await sendPending();
    cancelScheduledSaves();
    await account.signOut();
    reopenAt('account');
  });
}

onActions({
  'account:mode'({ id, dataset }) {
    mode = dataset.value;
    typedEmail = $('#email').value;
    message = '';
    render();
    document.getElementById(id).focus();
  },
  'account:show-password'(button) {
    const input = $('#password');
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    button.textContent = isHidden ? 'Hide' : 'Show';
    button.setAttribute('aria-pressed', String(isHidden));
  },
  'account:forgot'() {
    const input = $('#email');
    if (!input.value || !input.checkValidity()) {
      return showMessage('Enter your email first, then choose Forgot your password.');
    }
    return submit(async () => {
      if (Date.now() >= resetAllowedAt) {
        await account.sendPasswordReset(input.value.trim());
        resetAllowedAt = Date.now() + RESET_PAUSE_MS;
      }
      showMessage(
        'If that email has an account, a reset link is on its way. It can take a few minutes. Then you can ask again.',
      );
    });
  },
  'account:sign-out': signOut,
  'account:sign-out-from-menu'() {
    navigate('account');
    setTimeout(() => $('[data-action="account:sign-out"]')?.click(), 80);
  },
});

onForms({
  'sign-in'(form) {
    const answers = new FormData(form);
    const email = answers.get('email').trim();
    const password = answers.get('password');
    return submit(async () => {
      if (getMode() === 'in') {
        await account.signIn(email, password);
      } else {
        const isSignedIn = await account.signUp(email, password, answers.get('name').trim());
        if (!isSignedIn) return showMessage('Check your email for a link to confirm your account.');
      }
      reopenAt('today');
    });
  },
  'new-password': (form) =>
    submit(async () => {
      await account.setPassword(form.elements.password.value);
      mode = 'in';
      message = 'Password saved. Sign in with it.';
      render();
    }),
  'delete-account'(form) {
    if (form.elements.confirmation.value.trim() !== 'DELETE') {
      return showMessage('Type DELETE in capitals to confirm.');
    }
    return submit(async () => {
      cancelScheduledSaves();
      await account.deleteAccount();
      await forgetSubscription();
      reopenAt('account');
    });
  },
});
