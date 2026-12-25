// Accounts for the public website. Gives app.js the same small "db" and "user" interface it has inside Claude,
// backed by one Supabase table. Does nothing until config.js is filled in.
{
const c = window.COACH_CONFIG || {}, KEY = 'coach-auth';
if (c.url && c.key && window.supabase && !window.claude?.use) {
  const sb = supabase.createClient(c.url, c.key, { auth: { storageKey: KEY } });
  // Read the remembered person straight from storage, so the app still opens on a gym floor with no signal.
  const me = () => { try { return JSON.parse(localStorage.getItem(KEY))?.user || null; } catch { return null; } };
  const site = location.origin + location.pathname, page = 1000, subs = [], md = { fromCache: false };
  let rows = null, writes = 0, loading = false, timer = 0;
  const fail = e => { throw { code: 'unavailable', message: e.message }; };
  async function load() {
    if (loading || !me()) return; loading = true; clearTimeout(timer);
    try {
      for (;;) {
        const n = writes, out = new Map();
        for (let i = 0; ; i += page) {
          const { data, error } = await sb.from('entries').select('path,data').order('path').range(i, i + page - 1);
          if (error) fail(error);
          data.forEach(r => out.set(r.path, r.data)); if (data.length < page) break;
        }
        if (n === writes) { rows = out; break; } // a save landed while reading: read again
      }
    } catch { loading = false; timer = setTimeout(load, 10000); return; }
    loading = false;
    // Outside the try: a fault in the page must be reported, not mistaken for a lost connection.
    for (const f of subs) try { f(); } catch (e) { reportError(e); }
  }
  addEventListener('online', load);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  const sub = f => { subs.push(f); if (rows) setTimeout(f); else load(); };
  const doc = path => ({
    async set(data) { const { error } = await sb.from('entries').upsert({ user_id: me()?.id, path, data, updated_at: new Date().toISOString() }); writes++; if (error) fail(error); rows?.set(path, data); },
    async delete() { const { error } = await sb.from('entries').delete().eq('user_id', me()?.id).eq('path', path); writes++; if (error) fail(error); rows?.delete(path); },
    onSnapshot(f) { sub(() => f({ exists: rows.has(path), data: () => rows.get(path), metadata: md })); },
  });
  const collection = path => ({
    orderBy() { return this; }, limit() { return this; },
    onSnapshot(f) { sub(() => { const docs = [...rows].filter(([k]) => k.startsWith(path + '/')).map(([k, v]) => ({ id: k.slice(path.length + 1), data: () => v })); f({ docs, empty: !docs.length, metadata: md }); }); },
  });
  // Drop this person's copy from the browser, so the next person on a shared device does not see it.
  const forget = id => { for (const k of ['data:' + id, 'dirty:' + id, 'last', 'drafts', 'rest']) localStorage.removeItem('coach:' + k); localStorage.removeItem(KEY); };
  const say = e => /invalid login/i.test(e.message) ? 'That email and password do not match.' : /already registered/i.test(e.message) ? 'That email already has an account. Sign in instead.' : /not confirmed/i.test(e.message) ? 'Confirm your email first. Check your inbox for the link.' : /fetch|network/i.test(e.message) ? 'No connection. Try again when you are online.' : e.message;
  const run = async p => { const { data, error } = await p; if (error) throw new Error(say(error)); return data; };
  const Cloud = window.Cloud = {
    recovery: false, email: () => me()?.email || '', name: () => String(me()?.user_metadata?.name || ''),
    use: async n => ({ db: me() && { doc, collection }, user: { id: async () => me()?.id || null } })[n] ?? null,
    signIn: (email, password) => run(sb.auth.signInWithPassword({ email, password })),
    // True when signed in at once; false when the person must confirm by email first.
    signUp: async (email, password, name) => !!(await run(sb.auth.signUp({ email, password, options: { emailRedirectTo: site, data: { name } } }))).session,
    reset: email => run(sb.auth.resetPasswordForEmail(email, { redirectTo: site })),
    setPassword: password => run(sb.auth.updateUser({ password })),
    async signOut() { const id = me()?.id; await sb.auth.signOut({ scope: 'local' }).catch(() => {}); forget(id); },
    async deleteAccount() { const id = me()?.id; await run(sb.rpc('delete_my_account')); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); forget(id); },
  };
  const before = me()?.id;
  sb.auth.onAuthStateChange(ev => {
    if (ev === 'PASSWORD_RECOVERY') { Cloud.recovery = true; location.hash = 'account'; dispatchEvent(new Event('hashchange')); }
    // A confirmation link signs the person in after the page has opened.
    else if (ev === 'SIGNED_IN' && !before && !Cloud.busy && me()) setTimeout(() => { if (!Cloud.recovery) location.replace(site); }, 300);
  });
}
}
