/**
 * Sends the notifications that are due. The database calls this with a one-off token (see
 * supabase/reminders.sql), and this asks the database, with that token, what to send and to which phones.
 * So a stranger who finds the address can do nothing with it.
 *
 * Runs on Vercel. It needs one secret there: VAPID_PRIVATE_KEY. It imports nothing from src/, because it is
 * uploaded by itself.
 */
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';

/** The same public values as in src/config.js. A test keeps them equal. */
export const SETTINGS = {
  siteUrl: 'https://my-strength-coach.vercel.app/',
  supabaseUrl: 'https://yqnocbdpjsdndtauyxvs.supabase.co',
  supabaseKey: 'sb_publishable_m1aVi7H110pBz7OaaNyjMw_7EHrBceY',
  pushKey: 'BPzNTzsMwsDGMijF1OuQ_0lmCpZU2SCwEQspuHoP_OrxZW0amxeMRhWjR4mVGrr1N06xRw3dN2ZhLZzHNdrgqRk',
};

const TOKEN = /^[0-9a-f]{64}$/;
/** Addresses come from people's rows, so only ever call the push services of real browsers. */
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const HOURS_12 = 12 * 60 * 60;
/** A reminder that arrives hours late is worse than none. */
const KEEP_FOR_SECONDS = 60 * 60;
const TIMEOUT_MS = 10_000;
const AT_ONCE = 25;
const WORK_MS = 15_000;
const RECORD_SIZE = 4096;

const encode = (value) => Buffer.from(value).toString('base64url');
const decode = (text) => Buffer.from(text, 'base64url');

export function isPushAddress(endpoint) {
  try {
    const { protocol, hostname, port } = new URL(endpoint);
    return protocol === 'https:' && !port && PUSH_HOSTS.test(hostname);
  } catch {
    return false;
  }
}

/** Encrypts a message so that only one phone can read it (RFC 8291). The last argument is for tests. */
export function encrypt(text, { p256dh, auth }, { salt = randomBytes(16), privateKey } = {}) {
  const sender = createECDH('prime256v1');
  if (privateKey) sender.setPrivateKey(privateKey);
  else sender.generateKeys();
  const senderKey = sender.getPublicKey();
  const phoneKey = decode(p256dh);
  const shared = sender.computeSecret(phoneKey);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), phoneKey, senderKey]);
  const secret = Buffer.from(hkdfSync('sha256', shared, decode(auth), keyInfo, 32));
  const derive = (name, length) =>
    Buffer.from(hkdfSync('sha256', secret, salt, `Content-Encoding: ${name}\0`, length));

  const cipher = createCipheriv('aes-128-gcm', derive('aes128gcm', 16), derive('nonce', 12));
  // The 2 marks the end of the message.
  const body = Buffer.concat([cipher.update(text), cipher.update(Buffer.from([2])), cipher.final()]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(RECORD_SIZE);
  return Buffer.concat([salt, size, Buffer.from([senderKey.length]), senderKey, body, cipher.getAuthTag()]);
}

/** Proves to the push service that the message comes from this site (RFC 8292). */
export function createProof(endpoint, privateKey, publicKey, now = Date.now()) {
  const point = decode(publicKey);
  const key = createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: privateKey,
      x: encode(point.subarray(1, 33)),
      y: encode(point.subarray(33)),
    },
  });
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + HOURS_12,
    sub: SETTINGS.siteUrl,
  };
  const text = `${encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${encode(JSON.stringify(claims))}`;
  const signature = sign('sha256', Buffer.from(text), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${text}.${encode(signature)}, k=${publicKey}`;
}

async function callDatabase(name, values) {
  const response = await fetch(`${SETTINGS.supabaseUrl}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SETTINGS.supabaseKey, 'content-type': 'application/json' },
    body: JSON.stringify(values),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${name} answered ${response.status}`);
  return response.status === 204 ? null : response.json();
}

/** @returns {Promise<'sent'|'gone'|'failed'>} */
async function send({ endpoint, p256dh, auth, title, body, url }, privateKey) {
  if (!isPushAddress(endpoint)) return 'gone';
  try {
    const { status } = await fetch(endpoint, {
      method: 'POST',
      headers: {
        authorization: createProof(endpoint, privateKey, SETTINGS.pushKey),
        'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream',
        ttl: String(KEEP_FOR_SECONDS),
        urgency: 'high',
      },
      body: encrypt(JSON.stringify({ title, body, url }), { p256dh, auth }),
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (status === 404 || status === 410) return 'gone';
    if (status >= 300) console.error(`Push service answered ${status}`);
    return status < 300 ? 'sent' : 'failed';
  } catch (error) {
    console.error(`Push not sent: ${error.name}`);
    return 'failed';
  }
}

/** Tidying up. When it fails, the next reminder tries again, and this one still goes to everybody else. */
async function forget(endpoints, token) {
  try {
    await callDatabase('forget_devices', { t: token, endpoints });
  } catch (error) {
    console.error(`Devices not forgotten: ${error.message}`);
  }
}

export async function POST(request) {
  const { token } = (await request.json().catch(() => null)) ?? {};
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!TOKEN.test(token)) return Response.json({ error: 'No' }, { status: 403 });
  if (!privateKey) return Response.json({ error: 'VAPID_PRIVATE_KEY is not set' }, { status: 500 });

  const totals = { sent: 0, gone: 0, failed: 0 };
  const stopAt = Date.now() + WORK_MS;
  // In portions, so that a lost answer costs a few reminders and not all of them.
  while (Date.now() < stopAt) {
    const messages = await callDatabase('claim_pushes', { t: token });
    if (!messages.length) break;
    for (let i = 0; i < messages.length; i += AT_ONCE) {
      const batch = messages.slice(i, i + AT_ONCE);
      const results = await Promise.all(batch.map((message) => send(message, privateKey)));
      for (const result of results) totals[result]++;
      const gone = batch.filter((_, at) => results[at] === 'gone').map(({ endpoint }) => endpoint);
      if (gone.length) await forget(gone, token);
    }
  }
  return Response.json(totals);
}
