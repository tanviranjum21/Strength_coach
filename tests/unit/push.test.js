import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { describe, it, mock } from 'node:test';
import { POST, SETTINGS, createProof, encrypt, isPushAddress } from '../../api/push.mjs';
import { config } from '../../src/config.js';

const decode = (text) => Buffer.from(text, 'base64url');

/** What a phone does with a message, for messages of one record. */
function decrypt(message, phone, auth) {
  const salt = message.subarray(0, 16);
  const senderKey = message.subarray(21, 86);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), phone.getPublicKey(), senderKey]);
  const secret = Buffer.from(hkdfSync('sha256', phone.computeSecret(senderKey), auth, info, 32));
  const derive = (name, length) =>
    Buffer.from(hkdfSync('sha256', secret, salt, `Content-Encoding: ${name}\0`, length));
  const decipher = createDecipheriv('aes-128-gcm', derive('aes128gcm', 16), derive('nonce', 12));
  decipher.setAuthTag(message.subarray(-16));
  return Buffer.concat([decipher.update(message.subarray(86, -16)), decipher.final()]);
}

describe('push messages', () => {
  it('match the example in the standard, RFC 8291', () => {
    const message = encrypt(
      'When I grow up, I want to be a watermelon',
      {
        p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      {
        salt: decode('DGv6ra1nlYgDCS1FRnbzlw'),
        privateKey: decode('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'),
      },
    );
    assert.equal(
      message.toString('base64url'),
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });

  it('can be read by the phone and nobody else', () => {
    const phone = createECDH('prime256v1');
    phone.generateKeys();
    const auth = Buffer.alloc(16, 7);
    const keys = { p256dh: phone.getPublicKey('base64url'), auth: auth.toString('base64url') };
    const read = decrypt(encrypt('Zoë, it is time', keys), phone, auth);
    assert.equal(read.subarray(0, -1).toString(), 'Zoë, it is time');
    assert.throws(() => decrypt(encrypt('x', keys), phone, Buffer.alloc(16, 8)));
  });

  it('are signed for one push service and for less than a day', () => {
    const pair = createECDH('prime256v1');
    pair.generateKeys();
    const point = pair.getPublicKey();
    const now = 1_800_000_000_000;
    const privateKey = pair.getPrivateKey().toString('base64url').padStart(43, 'A');
    const proof = createProof('https://web.push.apple.com/abc', privateKey, point.toString('base64url'), now);
    const [head, claims, signature] = proof.match(/t=([^,]+)/)[1].split('.');
    const key = createPublicKey({
      format: 'jwk',
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: point.subarray(1, 33).toString('base64url'),
        y: point.subarray(33).toString('base64url'),
      },
    });
    const isSigned = verify(
      'sha256',
      Buffer.from(`${head}.${claims}`),
      { key, dsaEncoding: 'ieee-p1363' },
      decode(signature),
    );
    assert.ok(isSigned);
    const { aud, exp } = JSON.parse(decode(claims));
    assert.equal(aud, 'https://web.push.apple.com');
    assert.ok(exp * 1000 > now && exp * 1000 < now + 24 * 3600 * 1000);
  });

  it('go only to the push services of browsers', () => {
    for (const address of [
      'https://fcm.googleapis.com/fcm/send/x',
      'https://updates.push.services.mozilla.com/wpush/v2/x',
      'https://web.push.apple.com/x',
      'https://db5p.notify.windows.com/w/?token=x',
    ])
      assert.ok(isPushAddress(address), address);
    for (const address of [
      'http://fcm.googleapis.com/x',
      'https://fcm.googleapis.com.evil.com/x',
      'https://evil-notify.windows.com.example/x',
      'https://169.254.169.254/latest',
      'https://fcm.googleapis.com:8443/x',
      'nonsense',
      undefined,
    ])
      assert.ok(!isPushAddress(address), String(address));
  });

  it('use the same settings as the app', async () => {
    const { siteUrl, supabaseUrl, supabaseKey, pushKey } = config;
    assert.deepEqual(SETTINGS, { siteUrl, supabaseUrl, supabaseKey, pushKey });
    const sql = await readFile(new URL('../../supabase/reminders.sql', import.meta.url), 'utf8');
    assert.ok(sql.includes(`'${siteUrl}api/push'`));
  });
});

describe('the push function', () => {
  const ask = (body) => POST(new Request('https://x.test/api/push', { method: 'POST', body }));

  it('turns strangers away without asking the database', async (t) => {
    const fetched = t.mock.method(globalThis, 'fetch', () => assert.fail('called out'));
    for (const body of ['', '{}', '{"token":"short"}', `{"token":"${'z'.repeat(64)}"}`]) {
      assert.equal((await ask(body)).status, 403, body);
    }
    assert.equal(fetched.mock.callCount(), 0);
  });

  it('sends what is waiting and forgets phones that are gone', async (t) => {
    const phone = createECDH('prime256v1');
    phone.generateKeys();
    const keys = { p256dh: phone.getPublicKey('base64url'), auth: Buffer.alloc(16, 7).toString('base64url') };
    const send = (name) => ({
      endpoint: `https://fcm.googleapis.com/${name}`,
      ...keys,
      title: 'Hi',
      body: 'There',
      url: './',
    });
    const secret = createECDH('prime256v1');
    secret.setPrivateKey(Buffer.alloc(32, 9));
    // Signing needs a matching pair, so stand in for the public half.
    t.mock.method(console, 'error', mock.fn());
    const publicKey = SETTINGS.pushKey;
    SETTINGS.pushKey = secret.getPublicKey('base64url');
    process.env.VAPID_PRIVATE_KEY = secret.getPrivateKey('base64url');
    t.after(() => {
      SETTINGS.pushKey = publicKey;
      delete process.env.VAPID_PRIVATE_KEY;
    });
    const forgotten = [];
    let portions = 0;
    t.mock.method(globalThis, 'fetch', async (address, { body }) => {
      if (address.endsWith('claim_pushes') && ++portions > 2) return Response.json([]);
      if (address.endsWith('claim_pushes') && portions === 2) return Response.json([send('ok')]);
      if (address.endsWith('claim_pushes'))
        return Response.json([
          send('ok'),
          send('gone'),
          send('broken'),
          { ...send('x'), endpoint: 'https://evil.test/' },
        ]);
      if (address.endsWith('forget_devices')) {
        forgotten.push(...JSON.parse(body).endpoints);
        return new Response(null, { status: 500 }); // Must not stop the rest.
      }
      return new Response(null, { status: { ok: 201, gone: 410, broken: 500 }[address.split('/').at(-1)] });
    });
    const answer = await (await ask(JSON.stringify({ token: 'a'.repeat(64) }))).json();
    assert.deepEqual(answer, { sent: 2, gone: 2, failed: 1 });
    assert.deepEqual(forgotten, ['https://fcm.googleapis.com/gone', 'https://evil.test/']);
  });

  it('turns away a call without a proper token, whatever its shape', async () => {
    for (const body of ['null', '[]', '{}', 'x', '{"token":null}', '{"token":"abc"}']) {
      const response = await POST(new Request('https://example.com', { method: 'POST', body }));
      assert.equal(response.status, 403, body);
    }
  });

  it('may be reached by the page, because the security rules name the same database', async () => {
    const { headers } = JSON.parse(await readFile(new URL('../../vercel.json', import.meta.url), 'utf8'));
    const rules = headers[0].headers.find(({ key }) => key === 'Content-Security-Policy').value;
    assert.ok(rules.includes(`connect-src 'self' ${config.supabaseUrl};`));
    assert.match(rules, /script-src 'self';/);
  });
});
