import { FakeSupabase } from './fake-supabase.js';
import { completeSetup, expect, expectNoSidewaysScroll, goTo, test } from './helpers.js';

/** The browser's side of notifications, which a test browser does not have. */
async function pretendPush(page, { answer = 'granted' } = {}) {
  await page.addInitScript((reply) => {
    let endpoint = sessionStorage.getItem('endpoint');
    const subscription = () => ({
      toJSON: () => ({ endpoint, keys: { p256dh: 'phone-key', auth: 'phone-auth' } }),
      async unsubscribe() {
        endpoint = null;
        sessionStorage.removeItem('endpoint');
        return true;
      },
    });
    const pushManager = {
      async subscribe() {
        endpoint = 'https://fcm.googleapis.com/one';
        sessionStorage.setItem('endpoint', endpoint);
        return subscription();
      },
      getSubscription: async () => (endpoint ? subscription() : null),
    };
    Object.defineProperty(Navigator.prototype, 'serviceWorker', {
      value: Object.assign(new EventTarget(), {
        ready: Promise.resolve({ pushManager }),
        controller: null,
        register: () => Promise.reject(new Error('none in this test')),
      }),
    });
    window.PushManager = function PushManager() {};
    const read = () => sessionStorage.getItem('permission') ?? 'default';
    window.Notification = {
      get permission() {
        return read();
      },
      async requestPermission() {
        sessionStorage.setItem('permission', reply);
        return reply;
      },
    };
    new MutationObserver((_, observer) => {
      if (!document.documentElement) return;
      document.documentElement.dataset.offline = '';
      observer.disconnect();
    }).observe(document, { childList: true });
  }, answer);
}

async function openSignedIn(page, supabase) {
  await supabase.attach(page.context());
  await page.goto('/');
  await completeSetup(page, { name: 'Mia', weight: '75' });
  await goTo(page, 'reminders');
  await expect(page.locator('#reminder-push-field')).toContainText('Sign in or create one');
  await goTo(page, 'account');
  await page.click('#mode-up');
  await page.fill('#first-name', 'Mia');
  await page.fill('#email', 'one@example.com');
  await page.fill('#password', 'password1');
  await page.click('#sign-in-button');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hey Mia');
  await goTo(page, 'reminders');
}

const devicesOf = (supabase) =>
  [...(supabase.rowsOf('one@example.com') ?? [])]
    .filter(([path]) => path.includes('/lists/devices/'))
    .map(([, data]) => data);
const remOf = (supabase) =>
  [...supabase.rowsOf('one@example.com')].find(([path]) => path.endsWith('/profile'))[1].rem;

test('notifications are turned on, tested and stopped', async ({ page }) => {
  const supabase = new FakeSupabase({ pushKey: 'AAAA' });
  await pretendPush(page);
  await openSignedIn(page, supabase);
  await page.check('#reminder-push');
  await page.check('#reminder-pushStreak');
  await page.click('[data-form=reminders] .button--primary');
  await expect(page.locator('#toast')).toContainText('A test is on its way');
  await expect.poll(() => remOf(supabase)?.push).toBe(true);
  expect(remOf(supabase).pushStreak).toBe(true);
  expect(remOf(supabase).pushAt).toBeGreaterThan(0);
  expect(devicesOf(supabase)).toMatchObject([
    { endpoint: 'https://fcm.googleapis.com/one', p256dh: 'phone-key', auth: 'phone-auth' },
  ]);
  await expectNoSidewaysScroll(page);
  await page.click('#push-test');
  await expect(page.locator('#toast')).toContainText('Sent');

  await page.click('#push-stop');
  await expect(page.locator('#push-start')).toBeVisible();
  await expect.poll(() => devicesOf(supabase).length).toBe(0);
  await page.click('#push-start');
  await expect(page.locator('#toast')).toContainText('A test is on its way');
  await expect.poll(() => devicesOf(supabase).length).toBe(1);

  // Whoever signs in next on this phone must not get them.
  await goTo(page, 'account');
  await page.click('[data-action="account:sign-out"]');
  await expect(page.locator('#sign-in-button')).toBeVisible();
  expect(devicesOf(supabase)).toHaveLength(0);
});

test('says so when notifications are refused or not set up, and keeps the days', async ({ page }) => {
  const supabase = new FakeSupabase({ pushKey: 'AAAA' });
  supabase.isPushReady = false;
  await pretendPush(page);
  await openSignedIn(page, supabase);
  await page.check('#reminder-push');
  await page.click('[data-form=reminders] .button--primary');
  await expect(page.locator('#toast')).toContainText('not set up on this site yet');
  await expect.poll(() => remOf(supabase)?.days?.length).toBeGreaterThan(0);
  expect(remOf(supabase).push).toBeFalsy();
  expect(devicesOf(supabase)).toHaveLength(0);

  await page.evaluate(() => sessionStorage.setItem('permission', 'denied'));
  await page.reload();
  await expect(page.locator('#reminder-push-field')).toContainText('Notifications are blocked');
});

test('Today offers notifications in one tap, and sends a test at once', async ({ page }) => {
  const supabase = new FakeSupabase({ pushKey: 'AAAA' });
  await pretendPush(page);
  await openSignedIn(page, supabase);
  await goTo(page, 'today');
  await page.click('#push-card a');
  await page.click('[data-form=reminders] .button--primary');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hey Mia');
  await page.click('[data-action="push-card:on"]');
  await expect(page.locator('#toast')).toContainText('A test is on its way');
  await expect(page.locator('#push-card')).toHaveCount(0);
  await expect.poll(() => devicesOf(supabase).length).toBe(1);
  await expect.poll(() => remOf(supabase)?.push).toBe(true);
  expect(remOf(supabase).pushStreak).toBe(true);
  expect(remOf(supabase).days.length).toBeGreaterThan(0);
});

test('Today says so when the phone refuses, and Not now hides the offer', async ({ page }) => {
  const supabase = new FakeSupabase({ pushKey: 'AAAA' });
  await pretendPush(page, { answer: 'denied' });
  await openSignedIn(page, supabase);
  await page.click('[data-form=reminders] .button--primary');
  await page.click('[data-action="push-card:on"]');
  await expect(page.locator('#toast')).toContainText('did not allow');
  expect(remOf(supabase)?.push).toBeFalsy();
  await page.evaluate(() => sessionStorage.setItem('permission', 'default'));
  await page.reload();
  await page.click('[data-action="push-card:hide"]');
  await expect(page.locator('#push-card')).toHaveCount(0);
});
