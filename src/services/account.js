/** Sign-in and the person's rows in Supabase. `account` is null when config.js has no project. */
import { config } from '../config.js';
import { readLocal, removeLocal, writeLocal } from './storage.js';

const SESSION_KEY = 'coach-auth';
const PAGE_SIZE = 1000;
const RETRY_MS = 10_000;

const OFFLINE = /fetch|network/i;
const FRIENDLY_ERRORS = [
  [/invalid login/i, 'That email and password do not match.'],
  [/already registered/i, 'That email already has an account. Sign in instead.'],
  [/not confirmed/i, 'Confirm your email first. Check your inbox for the link.'],
  [/session|token|jwt/i, 'That link no longer works. Ask for a new one.'],
  [OFFLINE, 'No connection. Try again when you are online.'],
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

/** The address inside a token, only to show whose password is about to change. */
function readEmail(token) {
  try {
    return JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).email ?? '';
  } catch {
    return '';
  }
}

/**
 * What a link in an email brought along. It never signs anybody in: anyone can send a link to their own
 * account, and the log on this device would then go to them. People always sign in with a password.
 * @returns {{ message: string, tokens?: { access_token: string, refresh_token: string } } | null}
 */
function takeLink() {
  const found = new URLSearchParams(location.hash.slice(1));
  const [token, refreshToken] = [found.get('access_token'), found.get('refresh_token')];
  if (!token && !found.has('error')) return null;
  history.replaceState(null, '', `${location.pathname}#account`);
  if (!token) return { message: 'That link no longer works. Ask for a new one.' };
  if (found.get('type') === 'recovery' && refreshToken) {
    return { message: '', tokens: { access_token: token, refresh_token: refreshToken } };
  }
  return { message: getRememberedUser() ? '' : 'Your email is confirmed. Sign in to go on.' };
}

/** @param {() => object} createRecoveryClient Makes a client that remembers nothing. */
function createAccount(client, createRecoveryClient) {
  const siteUrl = location.origin + location.pathname;
  const link = takeLink();
  /** Whose page this is. Another tab can sign out, or sign somebody else in, while this one is open. */
  const userAtStart = getRememberedUser()?.id ?? null;
  const isSamePerson = () => (getRememberedUser()?.id ?? null) === userAtStart;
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
    if (!isSamePerson()) return leaveIfChanged();
    // Outside the try: a fault in the page must be reported, not mistaken for a lost connection.
    for (const listener of listeners) listener(rows);
  }

  addEventListener('online', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });

  /** Starts afresh when this page no longer belongs to whoever is signed in. Unsent changes are kept. */
  function leaveIfChanged() {
    if (account.isBusy || isSamePerson()) return;
    removeLocal(`data:${userAtStart}`, `drafts:${userAtStart}`, 'rest', 'cardio-run', 'finish');
    location.reload();
  }

  function assertSamePerson() {
    if (!isSamePerson()) throw new Error('Someone else is signed in now.');
  }

  /** Only signing in here, with a password, may move what was logged without an account into one. */
  function adoptLocalEntries({ session, user }) {
    if (!session) return false;
    writeLocal('adopt', user.id);
    removeLocal('drafts:local');
    return true;
  }

  async function run(request) {
    const { data, error } = await request;
    if (error) throw new Error(toFriendlyMessage(error));
    return data;
  }

  /** Clears this person's copy, so the next person on a shared device does not see it. */
  async function endSession(userId) {
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
    removeLocal(
      `data:${userId}`,
      `dirty:${userId}`,
      `drafts:${userId}`,
      'last',
      'rest',
      'cardio-run',
      'finish',
    );
    // They had moved into this account, even if it was never reached to say so.
    if (readLocal('adopt') === userId) removeLocal('data:local', 'dirty:local', 'adopt');
    localStorage.removeItem(SESSION_KEY);
  }

  const account = {
    /** True after a password reset link was opened. */
    isRecovering: Boolean(link?.tokens),
    recoveringEmail: link?.tokens ? readEmail(link.tokens.access_token) : '',
    /** What to say about a link that was opened, or an empty string. */
    linkMessage: link?.message ?? '',
    /** True while a form is being sent, so the page does not reload underneath it. */
    isBusy: false,

    isSamePerson,
    getUserId: () => userAtStart,
    getEmail: () => getRememberedUser()?.email || '',
    getName: () => String(getRememberedUser()?.user_metadata?.name || ''),

    /** Calls back with every saved row now, and again whenever they are read afresh. */
    onRows(listener) {
      listeners.push(listener);
      if (rows) listener(rows);
      else refresh();
    },
    async saveRow(path, data) {
      assertSamePerson();
      const { error } = await client
        .from('entries')
        .upsert({ user_id: userAtStart, path, data, updated_at: new Date().toISOString() });
      saveCount++;
      if (error) throw error;
      rows?.set(path, data);
    },
    async deleteRow(path) {
      assertSamePerson();
      const { error } = await client.from('entries').delete().eq('user_id', userAtStart).eq('path', path);
      saveCount++;
      if (error) throw error;
      rows?.delete(path);
    },

    async signIn(email, password) {
      adoptLocalEntries(await run(client.auth.signInWithPassword({ email, password })));
    },
    /** Resolves to true when signed in at once, false when the email must be confirmed first. */
    async signUp(email, password, name) {
      const options = { emailRedirectTo: siteUrl, data: { name } };
      return adoptLocalEntries(await run(client.auth.signUp({ email, password, options })));
    },
    /** Only a lost connection is an error: any other answer would tell whether the email has an account. */
    async sendPasswordReset(email) {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: siteUrl });
      if (error && OFFLINE.test(error.message)) throw new Error(toFriendlyMessage(error));
    },
    /** Finishes a password reset, and signs that account out everywhere. */
    async setPassword(password) {
      const { auth } = createRecoveryClient();
      await run(auth.setSession(link.tokens));
      await run(auth.updateUser({ password }));
      await auth.signOut({ scope: 'global' }).catch(() => {});
      account.isRecovering = false;
    },
    /** Runs a function in the database. */
    call: (name) => run(client.rpc(name)),
    signOut: () => endSession(userAtStart),
    async deleteAccount() {
      assertSamePerson();
      await account.call('delete_my_account');
      await endSession(userAtStart);
    },
  };

  client.auth.onAuthStateChange(leaveIfChanged);
  addEventListener('storage', ({ key }) => key === SESSION_KEY && leaveIfChanged());

  return account;
}

const isConfigured = Boolean(config.supabaseUrl && config.supabaseKey && globalThis.supabase);

const createClient = (auth) =>
  globalThis.supabase.createClient(config.supabaseUrl, config.supabaseKey, {
    auth: { detectSessionInUrl: false, ...auth },
  });

export const account = isConfigured
  ? createAccount(createClient({ storageKey: SESSION_KEY }), () =>
      createClient({ storageKey: `${SESSION_KEY}-reset`, persistSession: false, autoRefreshToken: false }),
    )
  : null;
