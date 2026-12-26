import { expect, test } from './helpers.js';

const OLD = 'https://tanviranjum21.github.io/Strength_coach/';
const NEW = 'https://my-strength-coach.vercel.app/';

test.beforeEach(async ({ context, baseURL }) => {
  await context.route(/github\.io|vercel\.app/, async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/Strength_coach', '');
    await route.fulfill(await toPlaywright(await fetch(baseURL + path)));
  });
});

async function toPlaywright(response) {
  return {
    status: response.status,
    contentType: response.headers.get('content-type'),
    body: await response.text(),
  };
}

test('visitors at the old address are sent to the new one', async ({ page }) => {
  await page.addInitScript(() => {
    if (!location.hostname.endsWith('github.io')) return;
    localStorage.setItem('coach-auth', '{}');
    localStorage.setItem('coach:data:one', '{}');
  });
  await page.goto(`${OLD}#progress`).catch(() => {}); // The redirect interrupts the first load.
  await page.waitForURL(`${NEW}#progress`);
  const { origins } = await page.context().storageState();
  expect(origins.filter(({ origin }) => origin.includes('github.io'))).toEqual([]);
});

test('unsent entries at the old address are not left behind', async ({ page }) => {
  await page.addInitScript(() => {
    const entry = { v: { date: '2026-12-25', type: 'Run', min: 10 } };
    localStorage.setItem('coach:dirty:local', JSON.stringify({ 'cardio/x': entry }));
  });
  await page.goto(OLD);
  await expect(page.locator('#notice')).toContainText('This site has moved');
  await expect(page.locator('#notice a')).toHaveText('Create account or sign in');
});
