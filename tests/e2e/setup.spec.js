import {
  choose,
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openRow,
  startSetup,
  startWorkout,
  test,
} from './helpers.js';

const next = (page) => page.locator('[data-form=setup] .button--primary').click();
const startButtons = (page) => page.locator('[data-action="workout:start"]');

test('the landing page asks one question and carries the answer into setup', async ({ page }) => {
  await page.goto('/');
  await page.click('#why-calm');
  await expect(page.locator('.setup-progress')).toContainText('Step 1 of');
  await expect(page.locator('input#why-calm')).toBeChecked();
  // A stiff person and a calm-seeker get other suggestions than somebody who wants to be strong.
  await expect(page.locator('input#train-yoga')).toBeChecked();
  await choose(page, 'why', 'strong');
  await expect(page.locator('input#train-mix')).toBeChecked();
  await choose(page, 'why', 'calm');
  await expect(page.locator('input#train-lift')).toBeChecked();
  await choose(page, 'why', 'strong');
  await next(page);
  await expect(page.locator('#error-why')).toContainText('at least one');
});

test('several reasons shape one plan, and changing them changes the training', async ({ page }) => {
  await page.goto('/');
  await goTo(page, 'setup');
  for (const why of ['strong', 'weight', 'calm']) await choose(page, 'why', why);
  await next(page);
  await expect(page.locator('.setup-progress')).toContainText('covers all of them');
  await next(page);
  await choose(page, 'age', 'a30');
  await choose(page, 'life', 'time');
  await next(page);
  await next(page);
  await choose(page, 'feel', 'skip');
  await next(page);
  await expect(page.locator('#step-train')).toContainText('For your goals I would start with a mix');
  await expect(page.locator('#train-mix')).toBeChecked();
  await next(page);
  await choose(page, 'health', 'none');
  await next(page);
  await choose(page, 'sym', 'no');
  for (let i = 0; i < 3; i++) await next(page);
  await expect(page.locator('#step-prog')).toBeVisible();
  await choose(page, 'progWeeks', '0');
  await next(page);
  await next(page);
  await expect(page.locator('.hero')).toContainText(
    'getting your strength back, losing weight and feeling calmer',
  );
  const whys = ['strong', 'weight', 'calm'];
  expect((await getSaved(page)).profile).toMatchObject({
    whys,
    why: 'strong',
    train: 'mix',
    focus: 'fat',
    days: 3,
  });

  await goTo(page, 'setup');
  await choose(page, 'why', 'weight');
  await choose(page, 'why', 'calm');
  await expect(page.locator('#train-lift')).toBeChecked();
  await expect(page.locator('#focus-both')).toBeChecked();
  await next(page);
  await expect(page).toHaveURL(/#plan/);
  expect((await getSaved(page)).profile).toMatchObject({ whys: ['strong'], train: 'lift', focus: 'both' });
});

test('setup asks for an answer about health, and none and a condition exclude each other', async ({
  page,
}) => {
  await page.goto('/');
  await startSetup(page);
  await next(page);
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
  await startSetup(page);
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
  await startWorkout(page);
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
    for (const view of [
      'workout',
      'today',
      'log',
      'journey',
      'breathe',
      'support',
      'progress',
      'plan',
      'profile',
      'reminders',
      'setup',
      'start',
      'account',
    ]) {
      await goTo(page, view);
      await expect(page.locator('h1').first()).toBeVisible();
      await expectNoSidewaysScroll(page);
    }
  });
}

test('an impossible body weight is questioned, and stones are saved as pounds', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await goTo(page, 'setup');
  await choose(page, 'body', 'st');
  await next(page);
  await expect(page).toHaveURL(/#plan/);
  await goTo(page, 'log');
  await openRow(page, 'weight-log');
  await page.fill('#body-weight', '70');
  await page.click('#weight .button');
  await expect(page.locator('#toast')).toContainText('Enter your weight in stones');
  await page.fill('#body-weight', '11');
  await page.fill('#body-weight-lb', '6');
  await page.click('#weight .button');
  await expect(page.locator('#fold-weight-log summary')).toContainText('Last');
  expect(Object.values((await getSaved(page)).weights)[0]).toMatchObject({ w: 160, unit: 'lb' });
});
