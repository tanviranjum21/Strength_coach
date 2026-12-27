/** Runs the built app on a server of its own, which is then switched off for real. */
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { FakeSupabase } from './fake-supabase.js';
import {
  closeFinish,
  finishEarly,
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openToday,
  startWorkout,
  test,
} from './helpers.js';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const build = (folder) => execFileSync('node', ['scripts/build.js', folder]);

async function serve(folder, port) {
  const server = spawn('node', ['scripts/serve.js', folder], { env: { ...process.env, PORT: String(port) } });
  await once(server.stdout, 'data');
  return async () => {
    server.kill();
    await once(server, 'exit');
  };
}

const isKept = (page) => page.evaluate(() => navigator.serviceWorker.ready.then(() => true));

/** Puts a changed version on the server, as a release would, and waits until the page has fetched it. */
async function release(page, folder) {
  build(folder);
  appendFileSync(path.join(folder, 'src/styles/base.css'), 'body { --new: yes; }');
  const worker = path.join(folder, 'service-worker.js');
  writeFileSync(worker, readFileSync(worker, 'utf8').replace('"version":"', '"version":"new-'));
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
    while (!registration.waiting) await new Promise((resolve) => setTimeout(resolve, 50));
  });
}
const isNew = (page) => page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--new').trim());

test.describe('without signal', () => {
  let folder;
  let port;
  let stop;

  test.beforeEach(async ({ page: _page }, { parallelIndex }) => {
    folder = mkdtempSync(path.join(tmpdir(), 'strength-coach-'));
    port = 4300 + parallelIndex;
    build(folder);
    stop = await serve(folder, port);
  });
  test.afterEach(async () => {
    await stop?.();
    rmSync(folder, { recursive: true, force: true });
  });

  test('opens and logs a whole workout with the server gone', async ({ page }) => {
    const address = `http://localhost:${port}/`;
    await page.goto(address);
    await isKept(page);
    await completeSetup(page, { weight: '75' });
    await stop();
    stop = null;

    await page.goto(address);
    await startWorkout(page);
    await page.fill('#w-0-0', '40');
    await page.locator('[data-action="workout:tick"]').first().click();
    await page.reload();
    await page.click('[data-action="workout:finish"]');
    await finishEarly(page);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('done');
    expect(Object.values((await getSaved(page)).sessions)[0].status).toBe('done');

    // The app's own typeface has to be there too.
    const fonts = await page.evaluate(() =>
      document.fonts.load('700 20px "Barlow Condensed"').then((found) => found.length),
    );
    expect(fonts).toBeGreaterThan(0);
    await page.goto(`${address}privacy.html`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('keeps about you');
  });

  test('takes a new version on the next visit, but not during a workout', async ({ page }) => {
    const address = `http://localhost:${port}/`;
    await page.goto(address);
    await isKept(page);
    await completeSetup(page, { weight: '75' });
    await page.reload();
    await startWorkout(page);

    await release(page, folder);
    await expect(page.locator('#update')).toBeHidden();
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForTimeout(500);
    await expect(page.locator('.exercise-card').first()).toBeVisible();
    expect(await isNew(page)).toBe('');

    await goTo(page, 'today');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hey');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    // The page reloads itself here, which can cut a question short.
    await expect.poll(() => isNew(page).catch(() => 'reloading')).toBe('yes');
    const caches = await page.evaluate(() => window.caches.keys());
    expect(caches).toHaveLength(1);
  });

  test('opening the app takes the new version, also halfway through a workout', async ({ page }) => {
    await page.goto(`http://localhost:${port}/`);
    await isKept(page);
    await completeSetup(page, { weight: '75' });
    await page.reload();
    await startWorkout(page);
    await page.fill('#w-0-0', '40');
    await page.locator('.set-row__tick').first().click();
    await release(page, folder);
    expect(await isNew(page)).toBe('');

    await page.goto('about:blank');
    await page.goto(`http://localhost:${port}/`);
    await expect.poll(() => isNew(page).catch(() => 'reloading')).toBe('yes');
    await expect(page.locator('.set-row__tick[aria-pressed="true"]')).toHaveCount(1);
    await expect(page.locator('#w-0-0')).toHaveValue('40');
  });

  test('a version that arrives before anybody touched the page is used at once', async ({ page }) => {
    await page.goto(`http://localhost:${port}/`);
    await isKept(page);
    await completeSetup(page, { weight: '75' });
    await page.reload();
    await release(page, folder).catch(() => {}); // The page reloads itself, which cuts the question short.
    await expect.poll(() => isNew(page).catch(() => 'reloading')).toBe('yes');
  });

  test('offers an Update button when a new version is waiting', async ({ page }) => {
    const address = `http://localhost:${port}/`;
    await page.goto(address);
    await isKept(page);
    await completeSetup(page, { weight: '75' });
    await page.reload();
    await goTo(page, 'install');
    await expect(page.locator('#update-status')).toContainText(/version [0-9a-f]{12}/);
    await page.click('#update-check');
    await expect(page.locator('#update-status')).toContainText('newest version');
    await expect(page.locator('#update')).toBeHidden();

    await release(page, folder);
    await expect(page.locator('#update')).toContainText('A new version is ready');
    await page.click('[data-action="app:update"]');
    await expect(page.locator('#toast')).toContainText('newest version');
    expect(await isNew(page)).toBe('yes');
    await expect(page.locator('#update')).toBeHidden();
    await expect(page.locator('#update-status')).toContainText('version new-');
  });

  test('shows a reminder that arrives while the app is closed', async ({ page, context }) => {
    const address = `http://localhost:${port}/`;
    await page.goto(address);
    await isKept(page);
    // A test browser cannot show notifications, so note what the app asks it to show.
    const [worker] = context.serviceWorkers();
    await worker.evaluate(() => {
      self.shown = [];
      self.registration.showNotification = async (title, options) => self.shown.push({ title, ...options });
    });
    const devtools = await context.newCDPSession(page);
    let registrationId;
    devtools.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      registrationId ??= registrations.find(({ scopeURL }) => scopeURL === address)?.registrationId;
    });
    await devtools.send('ServiceWorker.enable');
    await expect.poll(() => registrationId).toBeTruthy();
    await devtools.send('ServiceWorker.deliverPushMessage', {
      origin: new URL(address).origin,
      registrationId,
      data: JSON.stringify({ title: 'Upper A at 18:00', body: 'Make it 4.', url: './' }),
    });
    const getShown = () => worker.evaluate(() => self.shown);
    await expect
      .poll(getShown)
      .toMatchObject([{ title: 'Upper A at 18:00', body: 'Make it 4.', data: { url: './' } }]);
  });
});

test('somebody signed in gets their log at once without signal', async ({ page, context }) => {
  const supabase = new FakeSupabase();
  await supabase.attach(context);
  await page.goto('/');
  await completeSetup(page, { name: 'Mia', weight: '75' });
  await goTo(page, 'account');
  await page.click('#mode-up');
  await page.fill('#first-name', 'Mia');
  await page.fill('#email', 'one@example.com');
  await page.fill('#password', 'password1');
  await page.click('#sign-in-button');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hey Mia');

  supabase.isOffline = true;
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hey Mia', { timeout: 1500 });
  await expect(page.locator('#notice')).toContainText('No signal. Keep going');
});

test('an iPhone is told how to add the app, and to sign in so the log comes too', async ({ browser }) => {
  const context = await browser.newContext({ userAgent: IPHONE, viewport: { width: 390, height: 844 } });
  await new FakeSupabase().attach(context);
  const page = await context.newPage();
  await page.goto('/');
  await completeSetup(page, { weight: '75' });
  await goTo(page, 'today');
  await expect(page.locator('.streak-chip')).toBeVisible();
  await expect(page.locator('#install-card')).toHaveCount(0);

  await startWorkout(page);
  await page.fill('#w-0-0', '40');
  await page.locator('[data-action="workout:tick"]').first().click();
  await page.click('[data-action="workout:finish"]');
  await finishEarly(page);
  await closeFinish(page);
  await openToday(page);
  await page.click('[data-action="step:keep"]');
  await page.locator('#install-card a').click();
  await expect(page.locator('.install-steps')).toContainText('Add to Home Screen');
  await expect(page.locator('.install-steps')).toContainText('Sign in once inside the app');
  await expect(page.locator('#install-sign-in')).toContainText('Sign in first');
  await expectNoSidewaysScroll(page);

  await goTo(page, 'today');
  await page.click('[data-action="install:hide"]');
  await expect(page.locator('#install-card')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.streak-chip')).toBeVisible();
  await expect(page.locator('#install-card')).toHaveCount(0);
  await context.close();
});

test('offers one tap where the browser can install', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await goTo(page, 'install');
  await expect(page.locator('.install-steps')).toBeVisible();
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt');
    event.prompt = async () => (window.wasAsked = true);
    dispatchEvent(event);
  });
  await page.click('[data-action="install:ask"]');
  expect(await page.evaluate(() => window.wasAsked)).toBe(true);
  await expect(page.locator('.install-steps')).toBeVisible();
});
