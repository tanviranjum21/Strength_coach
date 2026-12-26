/** Enough of Supabase, in memory, to test accounts without a network. */
const HOST = 'https://yqnocbdpjsdndtauyxvs.supabase.co'; // The security rules in vercel.json allow only this one. Nothing real is called.
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const decode = (text) => JSON.parse(Buffer.from(text, 'base64url'));

function createSession({ id, email, name }) {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  const token = [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub: id, exp: expiresAt, email }), 'x'].join(
    '.',
  );
  return {
    access_token: token,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    refresh_token: 'refresh',
    user: { id, email, aud: 'authenticated', user_metadata: { name } },
  };
}

export class FakeSupabase {
  users = new Map();
  rows = new Map();
  isOffline = false;
  stoppedTokens = [];
  /** False before supabase/reminders.sql has been run. */
  isPushReady = true;

  constructor({ emailReminders = false, pushKey = '' } = {}) {
    this.config = { siteUrl: '/', supabaseUrl: HOST, supabaseKey: 'key', emailReminders, pushKey };
  }

  rowsOf(email) {
    return this.rows.get(this.users.get(email)?.id);
  }

  async attach(context) {
    await context.route('**/src/config.js', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `export const config = ${JSON.stringify(this.config)};`,
      }),
    );
    await context.route(`${HOST}/**`, (route) => this.handle(route));
  }

  async handle(route) {
    const request = route.request();
    const reply = (status, body) =>
      route.fulfill({
        status,
        headers: CORS,
        contentType: 'application/json',
        body: body === undefined ? '' : JSON.stringify(body),
      });
    if (request.method() === 'OPTIONS') return reply(200, {});
    if (this.isOffline) return route.abort();

    const url = new URL(request.url());
    const body = request.postDataJSON() ?? {};
    switch (url.pathname) {
      case '/auth/v1/signup': {
        if (this.users.has(body.email)) {
          return reply(422, { code: 'user_already_exists', msg: 'User already registered' });
        }
        const id = `00000000-0000-4000-8000-${String(this.users.size + 1).padStart(12, '0')}`;
        this.users.set(body.email, { id, email: body.email, password: body.password, name: body.data?.name });
        this.rows.set(id, new Map());
        return reply(200, createSession(this.users.get(body.email)));
      }
      case '/auth/v1/token': {
        const user = this.users.get(body.email);
        if (user?.password === body.password) return reply(200, createSession(user));
        return reply(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      case '/auth/v1/logout':
        return reply(204);
      case '/rest/v1/rpc/stop_reminders':
        this.stoppedTokens.push(body.t);
        return reply(204);
      case '/rest/v1/rpc/push_ready':
        return this.isPushReady ? reply(200, true) : reply(404, { message: 'no such function' });
      case '/rest/v1/rpc/send_test_push':
        return reply(200, 'sent');
    }

    const { sub: id, email } = decode(request.headers().authorization.split('.')[1]);
    const rows = this.rows.get(id);
    if (url.pathname === '/rest/v1/rpc/delete_my_account') {
      this.rows.delete(id);
      this.users.delete(email);
      return reply(204);
    }
    if (url.pathname !== '/rest/v1/entries') return reply(404, {});
    if (request.method() === 'GET')
      return reply(
        200,
        [...rows].map(([path, data]) => ({ path, data })),
      );
    if (request.method() === 'POST') {
      if (body.user_id !== id) return reply(403, { message: 'row-level security' });
      rows.set(body.path, body.data);
      return reply(201);
    }
    rows.delete(url.searchParams.get('path').slice('eq.'.length));
    return reply(204);
  }
}
