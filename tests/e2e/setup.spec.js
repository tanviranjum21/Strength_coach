import { choose, completeSetup, expect, expectNoSidewaysScroll, getSaved, goTo, test } from './helpers.js';

const next = (page) => page.locator('[data-form=setup] .button--primary').click();
const startButtons = (page) => page.locator('[data-action="workout:start"]');

test('the landing page previews a week and carries the choices into setup', async ({ page }) => {
  await page.goto('/');
  await page.click('#days-5');
  await expect(page.locator('.week-grid article')).toHaveCount(5);
  await page.click('#focus-fat');
  await page.fill('#demo-weight', '60');
  await page.fill('#demo-reps', '12');
  await expect(page.locator('#demo-target')).toContainText('62.5 kg');
  await page.locator('#conditions [data-action="welcome:build"]').click();
  await expect(page.locator('input#focus-fat')).toBeChecked();
  await expect(page.locator('#health-none')).toBeChecked();
});

test('setup asks for an answer about health, and none and a condition exclude each other', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, 'setup');
  for (let i = 0; i < 3; i++) await next(page);
  await expect(page.locator('#error-health')).toContainText('Choose any');
  await choose(page, 'health', 'none');
  await choose(page, 'health', 'bp');
  await expect(page.locator('#health-none')).not.toBeChecked();
  await next(page);
  await expect(page.locator('#error-health')).toContainText('agree');
  await page.check('#agree');
  await next(page);
  await next(page);
  await expect(page.locator('#error-safety')).toContainText('each question');
});

test('answers survive a reload and going back', async ({ page }) => {
  await page.goto('/');
  await goTo(page, 'setup');
  await next(page);
  await next(page);
  await choose(page, 'health', 'heart');
  await page.check('#agree');
  await next(page);
  await choose(page, 'heart', 'no');
  await page.reload();
  await expect(page.locator('#heart-no')).toBeChecked();
  await page.click('[data-action="setup:back"]');
  await expect(page.locator('#health-heart')).toBeChecked();
});

test('workouts wait until each health concern is cleared', async ({ page }) => {
  await page.goto('/');
  const answers = { sym: 'no', heart: 'no', bp: 'high' };
  await completeSetup(page, { health: ['bp', 'heart'], answers, name: 'Mia', weight: '80' });
  await expect(page.getByText('Ask your GP or heart team first')).toBeVisible();
  await expect(startButtons(page)).toHaveCount(0);
  expect((await getSaved(page)).profile.hold).toBe(true);

  await goTo(page, 'today');
  await page.click('[data-action="hold:clear"]');
  await expect(page.getByText('Bring your blood pressure down first')).toBeVisible();
  await expect(startButtons(page)).toHaveCount(0);
  await page.click('[data-action="hold:clear"]');
  await startButtons(page).click();
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('main')).toContainText('never hold your breath');
  await expect(page.locator('#exercise-0')).toContainText('10 to 15');
  expect((await getSaved(page)).profile.hold).toBe(false);
});

test('type 2 diabetes lowers the protein goal', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { health: ['t2', 'chol'], answers: { sym: 'no', meds: 'yes' }, weight: '90' });
  await expect(page.locator('main')).toContainText('110 g');
});

test('health answers are erased when they no longer apply', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { health: ['t2'], answers: { sym: 'no', meds: 'yes' } });
  await goTo(page, 'setup');
  await choose(page, 'health', 'none');
  await next(page);
  await expect(page).toHaveURL(/#plan/);
  const { profile } = await getSaved(page);
  expect(profile.health).toEqual([]);
  expect(profile.check).toEqual({ sym: 'no' });
});

for (const width of [360, 760, 1280]) {
  test(`nothing scrolls sideways at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expectNoSidewaysScroll(page);
    await completeSetup(page, { name: 'Mia', weight: '70', days: 5 });
    await expectNoSidewaysScroll(page);
    await startButtons(page).click();
    for (const view of ['workout', 'today', 'progress', 'plan', 'profile', 'reminders', 'setup', 'account']) {
      await goTo(page, view);
      await expect(page.locator('h1').first()).toBeVisible();
      await expectNoSidewaysScroll(page);
    }
  });
}

test('an impossible body weight is questioned, and stones are saved as pounds', async ({ page }) => {
  await page.goto('/');
  await goTo(page, 'setup');
  const next = page.locator('[data-form=setup] .button--primary');
  await next.click();
  await next.click();
  await choose(page, 'health', 'none');
  await next.click();
  await choose(page, 'sym', 'no');
  for (let i = 0; i < 4; i++) await next.click();
  await page.fill('#setup-weight', '70');
  await choose(page, 'body', 'st');
  await expect(page.locator('#setup-weight')).toHaveValue('');
  await page.fill('#setup-weight', '70');
  await next.click();
  await expect(page.locator('#error-you')).toContainText('does not look right');
  await page.fill('#setup-weight', '11');
  await page.fill('#setup-weight-lb', '6');
  await next.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('plan is ready');
  expect(Object.values((await getSaved(page)).weights)[0]).toMatchObject({ w: 160, unit: 'lb' });
});
