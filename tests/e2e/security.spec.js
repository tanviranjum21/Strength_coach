import { completeSetup, expect, goTo, test } from './helpers.js';

const VIEWS = [
  'today',
  'log',
  'journey',
  'breathe',
  'support',
  'start',
  'ready',
  'progress',
  'plan',
  'health',
  'report',
  'profile',
  'exercises',
  'reminders',
  'install',
];

test('no screen breaks the security rules, and an injected script does not run', async ({ page }) => {
  await page.addInitScript(() => {
    window.blocked = [];
    document.addEventListener('securitypolicyviolation', (event) =>
      window.blocked.push(event.violatedDirective),
    );
  });
  const response = await page.goto('/');
  expect(response.headers()['content-security-policy']).toContain("script-src 'self'");
  await completeSetup(page, { train: 'mix' });
  for (const view of VIEWS) {
    await goTo(page, view);
    await expect(page.locator('#main h1').first()).toBeAttached();
  }
  expect(await page.evaluate(() => window.blocked)).toEqual([]);

  await page.evaluate(() => {
    document.querySelector('#main').innerHTML = '<img src="x" onerror="window.stolen = true">';
  });
  await expect.poll(() => page.evaluate(() => window.blocked.join())).toContain('script-src');
  expect(await page.evaluate(() => window.stolen)).toBeUndefined();
});
