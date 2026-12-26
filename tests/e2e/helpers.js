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

/** Walks a new visitor through setup. */
export async function completeSetup(
  page,
  { health = [], answers = { sym: 'no' }, name, weight, days, train } = {},
) {
  await goTo(page, 'setup');
  await expect(page.locator('#step-train')).toBeVisible();
  if (train) await choose(page, 'train', train);
  await next(page);
  await expect(page.locator('#step-goal')).toBeVisible();
  await next(page);
  for (const condition of health.length ? health : ['none']) await choose(page, 'health', condition);
  if (health.length) await page.check('#agree');
  await next(page);
  for (const [question, answer] of Object.entries(answers)) await choose(page, question, answer);
  await next(page);
  await next(page);
  if (days) await choose(page, 'days', days);
  await next(page);
  await next(page);
  if (name) await page.fill('#setup-name', name);
  if (weight) await page.fill('#setup-weight', weight);
  await next(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('plan is ready');
}

/** Opens a closed row, such as `cardio-log`. */
export async function openRow(page, id) {
  const row = page.locator(`#fold-${id}`);
  if ((await row.getAttribute('open')) === null) await row.locator('summary').first().click();
}

/** Starts the next workout without changing anything in the check-in. */
export async function startWorkout(page) {
  await page.click('[data-action="workout:start"]');
  await page.click('[data-action="check-in:start"]');
}

export const getSaved = (page, owner = 'local') =>
  page.evaluate((id) => JSON.parse(localStorage.getItem(`coach:data:${id}`)), owner);

/** Opens the app as someone who already has a log in this browser. */
export async function openWithLog(page, { profile, build }) {
  await page.goto('/privacy.html');
  await page.evaluate(
    async ([savedProfile, buildSource]) => {
      const [dates, schedule, { EXERCISE_BY_ID }] = await Promise.all(
        ['dates', 'schedule', 'exercises'].map((name) => import(`/src/domain/${name}.js`)),
      );
      const state = { profile: savedProfile, sessions: {}, cardio: {}, weights: {}, days: {} };
      new Function('state', 'lib', `(${buildSource})(state, lib)`)(state, {
        ...dates,
        ...schedule,
        EXERCISE_BY_ID,
      });
      localStorage.setItem('coach:data:local', JSON.stringify(state));
    },
    [profile, build.toString()],
  );
  await page.goto('/');
}

export async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(0);
}
