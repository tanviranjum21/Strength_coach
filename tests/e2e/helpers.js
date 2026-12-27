import { expect, test as base } from '@playwright/test';

/** Every test fails on a script error, and none reaches the real internet. */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(/^https:/, (route) => route.abort());
    const errors = [];
    context.on('weberror', (error) => errors.push(error.error().message));
    await use(context);
    expect(errors).toEqual([]);
  },
});
export { expect };

export const goTo = (page, view) => page.evaluate((hash) => void (location.hash = hash), view);

const next = (page) => page.locator('[data-form=setup] .button--primary').click();
export const choose = (page, name, value) => page.locator(`label:has(#${name}-${value})`).click();

/** Walks a new visitor through setup, up to the health questions. */
export async function startSetup(page, { name, train = 'mix', why = 'strong', body = {}, stopAt } = {}) {
  await goTo(page, 'setup');
  await expect(page.locator('#step-why')).toBeVisible();
  await choose(page, 'why', why);
  await next(page);
  if (name) await page.fill('#setup-name', name);
  await next(page);
  await choose(page, 'age', 'a30');
  await choose(page, 'life', 'time');
  await next(page);
  await expect(page.locator('#step-body')).toBeVisible();
  if (stopAt === 'body') return;
  if (body.cm) await page.fill('#body-cm', body.cm);
  if (body.weight) await page.fill('#body-now', body.weight);
  if (body.sex) await choose(page, 'sex', body.sex);
  await next(page);
  await choose(page, 'feel', 'skip');
  await next(page);
  await choose(page, 'train', train);
  await next(page);
  await expect(page.locator('#step-health')).toBeVisible();
}

/** Walks a new visitor through all of setup. */
export async function completeSetup(
  page,
  { health = [], answers = { sym: 'no' }, name, weight, days, train, body } = {},
) {
  await startSetup(page, { name, train, body });
  for (const condition of health.length ? health : ['none']) await choose(page, 'health', condition);
  if (health.length) await page.check('#agree');
  await next(page);
  for (const [question, answer] of Object.entries(answers)) await choose(page, question, answer);
  await next(page);
  await next(page);
  if (days) await choose(page, 'days', days);
  await next(page);
  await expect(page.locator('#step-habits')).toBeVisible();
  await next(page);
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toContainText('plan is ready');
  if (!weight) return;
  await logWeight(page, weight);
  await goTo(page, 'ready');
  await expect(heading).toContainText('plan is ready');
}

export async function logWeight(page, weight) {
  await goTo(page, 'log');
  await openRow(page, 'weight-log');
  await page.fill('#body-weight', weight);
  await page.click('#weight .button');
  await expect(page.locator('#fold-weight-log summary')).toContainText('Last');
}

/** Opens Today and says how the day is, if it asks. */
export async function openToday(page, mood = 'ok') {
  await goTo(page, 'today');
  await expect(page.locator('.hero--today')).toBeVisible();
  const answer = page.locator(`#mood-choose-${mood}`);
  if (await answer.count()) await answer.click();
}

/** Opens a closed row, such as `cardio-log`. */
export async function openRow(page, id) {
  const row = page.locator(`#fold-${id}`);
  if ((await row.getAttribute('open')) === null) await row.locator('summary').first().click();
}

/** Opens the check-in from the page after setup, or from the log, where a second workout in a day is fine. */
export async function openCheckIn(page) {
  if (!page.url().endsWith('#ready')) {
    await goTo(page, 'log');
    await openRow(page, 'workout');
  }
  await page.click('[data-action="workout:start"]');
}

/** Starts the next workout without changing anything in the check-in. */
export async function startWorkout(page) {
  await openCheckIn(page);
  await page.click('[data-action="check-in:start"]');
}

export const getSaved = (page, owner = 'local') =>
  page.evaluate((id) => JSON.parse(localStorage.getItem(`coach:data:${id}`)), owner);

/** Opens the app as someone who already has a log in this browser. */
export async function openWithLog(page, { profile, build }) {
  await page.goto('/privacy.html');
  await page.evaluate(async () => {
    const [dates, schedule, { EXERCISE_BY_ID }] = await Promise.all(
      ['dates', 'schedule', 'exercises'].map((name) => import(`/src/domain/${name}.js`)),
    );
    window.lib = { ...dates, ...schedule, EXERCISE_BY_ID };
  });
  // Sent as text, because the security rules stop the page itself from turning text into code.
  await page.evaluate(`{
    const state = { profile: ${JSON.stringify(profile)}, sessions: {}, cardio: {}, weights: {}, days: {} };
    (${build})(state, window.lib);
    localStorage.setItem('coach:data:local', JSON.stringify(state));
  }`);
  await page.goto('/');
}

export async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(0);
}

/** Ends a workout with most of its sets left. */
export const finishEarly = (page) => page.click('[data-action="workout:finish-early"]');

/** Leaves the celebration after a workout for the list of every set. */
export const closeFinish = (page) => page.click('[data-action="finish:close"]');
