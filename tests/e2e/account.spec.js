import { FakeSupabase } from './fake-supabase.js';
import {
  finishEarly,
  completeSetup,
  expect,
  goTo,
  openRow,
  openToday,
  test,
  startWorkout,
} from './helpers.js';

const EMAIL = 'one@example.com';
const PASSWORD = 'password1';

async function submitAccount(page, mode, email, password, name) {
  await goTo(page, 'account');
  await page.click(`#mode-${mode}`);
  if (name) await page.fill('#first-name', name);
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('#sign-in-button');
}

async function openDevice(browser, supabase) {
  const context = await browser.newContext();
  await context.route(/^https:/, (route) => route.abort());
  await supabase.attach(context);
  const page = await context.newPage();
  await page.goto('/');
  return page;
}

async function logOneSet(page) {
  await completeSetup(page, { weight: '75' });
  await startWorkout(page);
  await page.fill('#w-0-0', '40');
  await page.locator('[data-action="workout:tick"]').first().click();
  await page.click('[data-action="workout:finish"]');
  await finishEarly(page);
}

const savedPaths = (supabase, email = EMAIL) => [...(supabase.rowsOf(email)?.keys() ?? [])];

test('entries logged before signing up move into the account and reach other devices', async ({
  browser,
}) => {
  const supabase = new FakeSupabase();
  const phone = await openDevice(browser, supabase);
  await logOneSet(phone);
  await expect(phone.locator('#notice')).toContainText('this device only');
  await submitAccount(phone, 'up', EMAIL, PASSWORD, 'Sam <b>');
  await expect(phone.getByRole('heading', { level: 1 })).toHaveText('Hey Sam <b>');
  await expect(phone.locator('#notice')).toBeHidden();
  await expect.poll(() => savedPaths(supabase).length).toBe(3);

  const laptop = await openDevice(browser, supabase);
  await submitAccount(laptop, 'in', EMAIL, 'wrong-password');
  await expect(laptop.locator('#account-message')).toContainText('do not match');
  await submitAccount(laptop, 'in', EMAIL, PASSWORD);
  await expect(laptop.getByRole('heading', { level: 1 })).toContainText('Hey Sam');
  await openToday(laptop);
  await expect(laptop.locator('#step-train')).toContainText('1 of');

  await goTo(laptop, 'log');
  await openRow(laptop, 'cardio-log');
  await laptop.fill('#cardio-minutes', '20');
  await laptop.locator('#cardio button').click();
  await expect.poll(() => savedPaths(supabase).length).toBe(5);
  await goTo(phone, 'log');
  await phone.reload();
  await expect(phone.locator('#fold-cardio-log summary')).toContainText('20 of');
});

test('entries made offline are sent once the connection returns', async ({ browser }) => {
  const supabase = new FakeSupabase();
  const page = await openDevice(browser, supabase);
  await logOneSet(page);
  await submitAccount(page, 'up', EMAIL, PASSWORD, 'Sam');
  await expect.poll(() => savedPaths(supabase).length).toBe(3);

  supabase.isOffline = true;
  await page.reload();
  await expect(page.locator('#notice')).toContainText('cannot be reached', { timeout: 14_000 });
  await goTo(page, 'log');
  await openRow(page, 'cardio-log');
  await page.fill('#cardio-minutes', '15');
  await page.locator('#cardio button').click();
  await expect(page.locator('#notice')).toContainText('Not saved to your account yet');

  supabase.isOffline = false;
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await expect.poll(() => savedPaths(supabase).length).toBe(5);
});

test('signing out leaves nothing behind for the next person', async ({ browser }) => {
  const supabase = new FakeSupabase();
  const page = await openDevice(browser, supabase);
  await logOneSet(page);
  await submitAccount(page, 'up', EMAIL, PASSWORD, 'Sam');
  await expect.poll(() => savedPaths(supabase).length).toBe(3);

  await page.click('#menu-button');
  await page.click('[data-action="account:sign-out-from-menu"]');
  await expect(page.locator('#email')).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Full body');

  await submitAccount(page, 'up', 'two@example.com', 'password2', 'Kim');
  await expect(page.locator('#step-why')).toBeVisible();
  await expect(page.locator('#account-link')).toHaveText('Account');
  expect(savedPaths(supabase, 'two@example.com')).toEqual([]);
  expect(savedPaths(supabase)).toHaveLength(3);
});

test('signing out waits for a change that is still being sent', async ({ browser }) => {
  const supabase = new FakeSupabase();
  const page = await openDevice(browser, supabase);
  await completeSetup(page);
  await submitAccount(page, 'up', EMAIL, PASSWORD, 'Sam');
  await expect.poll(() => savedPaths(supabase).length).toBe(1);
  await openToday(page);
  await page.context().route('**/rest/v1/entries*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fallback();
  });
  const isOnItsWay = page.waitForRequest((request) => request.method() === 'POST');
  await page.click('[data-action="step:keep"]');
  await isOnItsWay;
  await goTo(page, 'account');
  await page.click('[data-action="account:sign-out"]');
  await expect(page.locator('#email')).toBeVisible();
  expect(savedPaths(supabase)).toHaveLength(2);
});

async function openLink(page, link) {
  await page.goto('about:blank');
  await page.goto(`/${link}`);
}

test('a link signs nobody in, and takes nothing from this device', async ({ browser }) => {
  const supabase = new FakeSupabase();
  const other = await openDevice(browser, supabase);
  await submitAccount(other, 'up', 'other@example.com', PASSWORD, 'Other');
  const page = await openDevice(browser, supabase);
  await completeSetup(page);
  for (const type of ['signup', 'magiclink', 'recovery']) {
    await openLink(page, supabase.linkFor('other@example.com', type));
    await expect(page.locator('#main h1')).toBeVisible();
    expect(page.url()).not.toContain('token');
    expect(await page.evaluate(() => localStorage.getItem('coach-auth'))).toBeNull();
  }
  await expect(page.locator('#main')).toContainText('other@example.com');
  expect(savedPaths(supabase, 'other@example.com')).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('coach:dirty:local'))).toContain('profile');
});

test('a reset link changes the password, and signing in follows', async ({ browser }) => {
  const supabase = new FakeSupabase();
  await submitAccount(await openDevice(browser, supabase), 'up', EMAIL, PASSWORD, 'Sam');
  await expect.poll(() => supabase.users.size).toBe(1);
  const page = await openDevice(browser, supabase);
  await openLink(page, supabase.linkFor(EMAIL, 'recovery'));
  await page.fill('#password', 'password2');
  await page.click('[data-form="new-password"] .button--primary');
  await expect(page.locator('#account-message')).toHaveText('Password saved. Sign in with it.');
  await submitAccount(page, 'in', EMAIL, 'password2');
  await expect(page.locator('#sign-in-button')).toHaveCount(0);
});

test('asking for a reset says the same whether or not the email has an account', async ({ browser }) => {
  const supabase = new FakeSupabase();
  await submitAccount(await openDevice(browser, supabase), 'up', EMAIL, PASSWORD, 'Sam');
  await expect.poll(() => supabase.users.size).toBe(1);
  const answers = [];
  for (const email of [EMAIL, 'nobody@example.com']) {
    const page = await openDevice(browser, supabase);
    await goTo(page, 'account');
    await page.click('#mode-in');
    await page.fill('#email', email);
    for (let i = 0; i < 2; i++) await page.click('[data-action="account:forgot"]');
    await expect(page.locator('#account-message')).toContainText('on its way');
    answers.push(await page.locator('#account-message').textContent());
  }
  expect(answers[0]).toBe(answers[1]);
  expect(supabase.resetsAsked).toBe(2);
});

test('signing out in one tab empties the others, and the next person gets none of it', async ({
  browser,
}) => {
  const supabase = new FakeSupabase();
  const first = await openDevice(browser, supabase);
  await completeSetup(first);
  await submitAccount(first, 'up', EMAIL, PASSWORD, 'Sam');
  await expect.poll(() => savedPaths(supabase).length).toBe(1);
  await openToday(first);
  const second = await first.context().newPage();
  await second.goto('/');
  await expect(second.locator('[data-action="step:keep"]')).toBeVisible();

  await goTo(first, 'account');
  await first.click('[data-action="account:sign-out"]');
  await expect(first.locator('#email')).toBeVisible();
  await expect(second.locator('[data-action="step:keep"]')).toHaveCount(0);
  const kept = await second.evaluate(() => Object.keys(localStorage).join());
  expect(kept).not.toContain('00000000-0000');

  await submitAccount(first, 'up', 'two@example.com', PASSWORD, 'Two');
  await expect(first.locator('#sign-in-button')).toHaveCount(0);
  await expect(second.locator('#sign-in-button')).toHaveCount(0);
  expect(savedPaths(supabase, 'two@example.com')).toEqual([]);
});

test('a damaged entry does not stop the app from opening', async ({ browser }) => {
  const supabase = new FakeSupabase();
  const page = await openDevice(browser, supabase);
  await completeSetup(page);
  await submitAccount(page, 'up', EMAIL, PASSWORD, 'Sam');
  await expect.poll(() => savedPaths(supabase).length).toBe(1);
  const base = savedPaths(supabase)[0].replace('profile', 'lists');
  const rows = supabase.rowsOf(EMAIL);
  rows.set(`${base}/sessions/a`, null);
  rows.set(`${base}/sessions/b`, { date: '2026-01-01', status: 'done' });
  rows.set(`${base}/days/c`, [1]);
  rows.set(`${base}/weights/d`, 'x');
  await page.reload();
  for (const view of ['progress', 'today', 'account']) await goTo(page, view);
  await expect(page.locator('[data-action="account:sign-out"]')).toBeVisible();
});

test('deleting an account erases its rows', async ({ browser }) => {
  const supabase = new FakeSupabase();
  const page = await openDevice(browser, supabase);
  await logOneSet(page);
  await submitAccount(page, 'up', EMAIL, PASSWORD, 'Sam');
  await expect.poll(() => savedPaths(supabase).length).toBe(3);

  await goTo(page, 'account');
  await page.locator('.danger-zone summary').click();
  await page.locator('[data-form=delete-account] button').click();
  await expect(page.locator('#account-message')).toContainText('Type DELETE');
  await page.fill('[name=confirmation]', 'DELETE');
  await page.locator('[data-form=delete-account] button').click();
  await expect(page.locator('#email')).toBeVisible();
  expect(supabase.rows.size).toBe(0);
});

test('reminder emails are offered to signed-in people and can be stopped from a link', async ({
  browser,
}) => {
  const supabase = new FakeSupabase({ emailReminders: true });
  const page = await openDevice(browser, supabase);
  await completeSetup(page);
  await goTo(page, 'reminders');
  await expect(page.getByText('Reminders go to the email on your account')).toBeVisible();
  await submitAccount(page, 'up', EMAIL, PASSWORD, 'Sam');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hey Sam');
  await goTo(page, 'reminders');
  await expect(page.locator('#reminder-email')).toBeChecked();
  await page.locator('[data-form=reminders] .button--primary').click();
  const isEmailOn = () =>
    [...(supabase.rowsOf(EMAIL)?.values() ?? [])].some((row) => row.rem?.email === true);
  await expect.poll(isEmailOn).toBe(true);

  const token = 'c81b2990-de2e-44ad-9f42-20d0cc68f628';
  await page.goto(`/stop.html#${token}`);
  await page.click('#stop');
  await expect(page.locator('#message')).toContainText('Done.');
  expect(supabase.stoppedTokens).toEqual([token]);
});
