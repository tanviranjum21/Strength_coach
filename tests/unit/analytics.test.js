import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { it } from 'node:test';
import { mayCount, stripAddress } from '../../src/analytics.js';

it('counts visits without the screen or anything else in the address', () => {
  const event = { type: 'pageview', url: 'https://a.app/?token=1#access_token=secret' };
  assert.deepEqual(stripAddress(event), { type: 'pageview', url: 'https://a.app/' });
});

it('leaves out this computer, the old address and people who asked not to be tracked', () => {
  const site = { protocol: 'https:', hostname: 'my-strength-coach.vercel.app' };
  assert.equal(mayCount(site, {}), true);
  assert.equal(mayCount(site, { doNotTrack: '1' }), false);
  assert.equal(mayCount(site, { globalPrivacyControl: true }), false);
  assert.equal(mayCount({ protocol: 'http:', hostname: 'localhost' }), false);
  assert.equal(mayCount({ ...site, hostname: 'someone.github.io' }), false);
});

it('keeps scripts inside the page switched off', async () => {
  const { headers } = JSON.parse(await readFile('vercel.json', 'utf8'));
  const policy = headers[0].headers.find(({ key }) => key === 'Content-Security-Policy').value;
  assert.match(policy, /script-src 'self';/);
  assert.doesNotMatch(await readFile('index.html', 'utf8'), /<script>|<script [^>]*\/_vercel/);
});
