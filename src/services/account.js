/** Sign-in and the person's rows in Supabase. `account` is null when config.js has no project. */
import { config } from '../config.js';
import { removeLocal } from './storage.js';

const SESSION_KEY = 'coach-auth';
const PAGE_SIZE = 1000;
const RETRY_MS = 10_000;

const FRIENDLY_ERRORS = [
  [/invalid login/i, 'That email and password do not match.'],
  [/already registered/i, 'That email already has an account. Sign in instead.'],
  [/not confirmed/i, 'Confirm your email first. Check your inbox for the link.'],
  [/fetch|network/i, 'No connection. Try again when you are online.'],
];

const toFriendlyMessage = ({ message }) =>
  FRIENDLY_ERRORS.find(([pattern]) => pattern.test(message))?.[1] ?? message;

/** Read straight from storage, so the app still opens on a gym floor with no signal. */
function getRememberedUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY))?.user || null;
  } catch {
    return null;
  }
}

function createAccount(client) {
  const siteUrl = location.origin + location.pathname;
  const listeners = [];
  let rows = null;
  let saveCount = 0;
  let isLoading = false;
  let retryTimer = 0;

  async function fetchAllRows() {
    const found = new Map();
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await client
        .from('entries')
        .select('path,data')
        .order('path')
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      data.forEach((row) => found.set(row.path, row.data));
      if (data.length < PAGE_SIZE) return found;
    }
  }

  async function refresh() {
    if (isLoading || !getRememberedUser()) return;
    isLoading = true;
    clearTimeout(retryTimer);
    try {
      let savesBefore;
      do {
        savesBefore = saveCount;
        rows = await fetchAllRows();
      } while (savesBefore !== saveCount); // A save landed while reading, so read again.
    } catch {
      retryTimer = setTimeout(refresh, RETRY_MS);
      return;
    } finally {
      isLoading = false;
    }
    // Outside the try: a fault in the page must be reported, not mistaken for a lost connection.
    for (const listener of listeners) listener(rows);
  }

  addEventListener('online', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });

  async function run(request) {
    const { data, error } = await request;
    if (error) throw new Error(toFriendlyMessage(error));
    return data;
  }

  /** Clears this person's copy, so the next person on a shared device does not see it. */
  async function endSession(userId) {
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
    removeLocal(`data:${userId}`, `dirty:${userId}`, 'last', 'drafts', 'rest');
    localStorage.removeItem(SESSION_KEY);
  }

  const userAtStart = getRememberedUser()?.id;
  const account = {
    /** True after a password reset link was opened. */
    isRecovering: false,
    /** True while a form is being sent, so the page does not reload underneath it. */
    isBusy: false,

    getUserId: () => getRememberedUser()?.id ?? null,
    getEmail: () => getRememberedUser()?.email || '',
    getName: () => String(getRememberedUser()?.user_metadata?.name || ''),

    /** Calls back with every saved row now, and again whenever they are read afresh. */
    onRows(listener) {
      listeners.push(listener);
      if (rows) listener(rows);
      else refresh();
    },
    async saveRow(path, data) {
      const { error } = await client
        .from('entries')
        .upsert({ user_id: account.getUserId(), path, data, updated_at: new Date().toISOString() });
      saveCount++;
      if (error) throw error;
      rows?.set(path, data);
    },
    async deleteRow(path) {
      const { error } = await client
        .from('entries')
        .delete()
        .eq('user_id', account.getUserId())
        .eq('path', path);
      saveCount++;
      if (error) throw error;
      rows?.delete(path);
    },

    signIn: (email, password) => run(client.auth.signInWithPassword({ email, password })),
    /** Resolves to true when signed in at once, false when the email must be confirmed first. */
    async signUp(email, password, name) {
      const options = { emailRedirectTo: siteUrl, data: { name } };
      const { session } = await run(client.auth.signUp({ email, password, options }));
      return Boolean(session);
    },
    sendPasswordReset: (email) => run(client.auth.resetPasswordForEmail(email, { redirectTo: siteUrl })),
    setPassword: (password) => run(client.auth.updateUser({ password })),
    /** Runs a function in the database. */
    call: (name) => run(client.rpc(name)),
    signOut: () => endSession(account.getUserId()),
    async deleteAccount() {
      const userId = account.getUserId();
      await account.call('delete_my_account');
      await endSession(userId);
    },
  };

  client.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      account.isRecovering = true;
      location.hash = 'account';
      dispatchEvent(new Event('hashchange'));
      return;
    }
    // A confirmation link signs the person in after the page has opened.
    const signedInByLink = event === 'SIGNED_IN' && !userAtStart && !account.isBusy && getRememberedUser();
    if (signedInByLink) {
      setTimeout(() => {
        if (!account.isRecovering) location.replace(siteUrl);
      }, 300);
    }
  });

  return account;
}

const isConfigured = Boolean(config.supabaseUrl && config.supabaseKey && globalThis.supabase);

export const account = isConfigured
  ? createAccount(
      globalThis.supabase.createClient(config.supabaseUrl, config.supabaseKey, {
        auth: { storageKey: SESSION_KEY },
      }),
    )
  : null;
