import { choose, completeSetup, expect, expectNoSidewaysScroll, getSaved, goTo, test } from './helpers.js';

const openChange = (slot) => slot.locator('summary').click();
const openPlan = async (page, options) => {
  await page.goto('/');
  await completeSetup(page, options);
  await goTo(page, 'plan');
};

test('a plan can be shaped and every change taken back', async ({ page }) => {
  await openPlan(page);
  await page.click('#plan-tab-shape');
  await choose(page, 'style', 'ppl');
  await page.click('#plan-tab-workouts');
  await expect(page.locator('#plan-day-0')).toHaveText('Push');
  await expect(page.locator('.plan-slot')).toHaveCount(5);

  const first = page.locator('.plan-slot').first();
  await openChange(first);
  const sets = Number(await first.locator('.stepper b').innerText());
  await first.getByRole('button', { name: /^Add a set/ }).click();
  await expect(first.locator('.stepper b')).toHaveText(String(sets + 1));

  await first.getByRole('button', { name: /^Remove/ }).click();
  await expect(page.locator('.plan-slot')).toHaveCount(4);
  await page.locator('#toast button').click();
  await expect(page.locator('.plan-slot')).toHaveCount(5);

  await page.click('[data-action="plan:reset"]');
  await expect(first.locator('.stepper b')).toHaveText(String(sets));
  await page.click('#plan-tab-shape');
  await choose(page, 'length', '30');
  await page.click('#plan-tab-workouts');
  await expect(page.locator('.plan-length')).toContainText('About 30 minutes');
  await expectNoSidewaysScroll(page);
});

test('no more than two muscles can come first', async ({ page }) => {
  await openPlan(page);
  await page.click('#plan-tab-shape');
  for (const muscle of ['Chest', 'Back', 'Quads']) await choose(page, 'priority', muscle);
  await expect(page.locator('#toast')).toContainText('Pick up to 2');
  await expect(page.locator('#priority-Quads')).not.toBeChecked();
  expect((await getSaved(page)).profile.priority).toEqual(['Chest', 'Back']);
});

test('an exercise from the library joins the workout', async ({ page }) => {
  await openPlan(page);
  await page.getByRole('link', { name: 'Add an exercise' }).click();
  await page.fill('#library-text', 'hack');
  await expect(page.locator('.library__item')).toHaveCount(1);
  await page.locator('.library__item').click();
  await expect(page.locator('#dialog .mistakes li')).toHaveCount(3);
  await page.getByRole('button', { name: 'Add to workout' }).click();
  await expect(page.locator('#toast')).toContainText('Added to Full body A.');
  await goTo(page, 'plan');
  await expect(page.locator('.plan-slots')).toContainText('Hack squat machine');
});

test('a gentle plan keeps its limits', async ({ page }) => {
  await openPlan(page, { health: ['bp'], answers: { sym: 'no', bp: 'ok' } });
  await page.click('#plan-tab-shape');
  await expect(page.locator('#length-30')).toBeAttached();
  await expect(page.locator('#reps-heavy')).toHaveCount(0);
  await expect(page.locator('#priority-Chest')).toHaveCount(0);
  await page.click('#plan-tab-workouts');
  await openChange(page.locator('.plan-slot').first());
  await expect(page.getByRole('button', { name: /^Add a set/ }).first()).toBeEnabled();
  await page
    .getByRole('button', { name: /^Add a set/ })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /^Add a set/ }).first()).toBeDisabled();
});

test('a demo plays, pauses and can be dragged', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await goTo(page, 'exercises');
  await page.locator('.library__item').first().click();
  const demo = page.locator('.demo').first();
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toHaveAttribute('data-playing', '');
  const slider = demo.locator('input');
  await expect.poll(() => slider.inputValue().then(Number)).toBeGreaterThan(20);
  await slider.fill('100');
  await expect(demo.getByRole('button')).toHaveText('Play');
  await expect(demo.locator('.is-now')).toHaveText(await demo.locator('li').nth(1).innerText());
});

test('a swap goes away with the exercise it was made for', async ({ page }) => {
  await openPlan(page);
  const add = async () => {
    await goTo(page, 'exercises');
    await page.fill('#library-text', 'hack');
    await page.locator('.library__item').click();
    await page.getByRole('button', { name: 'Add to workout' }).click();
    await goTo(page, 'plan');
  };
  const added = page.locator('.plan-slot').last();
  await add();
  await openChange(added);
  await added.locator('select').selectOption('sumo');
  await expect(added).toContainText('Dumbbell sumo squat');
  await added.getByRole('button', { name: /^Remove/ }).click();
  await add();
  await expect(added.locator('h3')).toHaveText('Hack squat machine');
  const inUse = await page.locator('.plan-slots').last().locator('h3').allInnerTexts();
  const offered = (await added.locator('option').allInnerTexts()).map((name) => name.trim());
  expect(offered.length).toBeGreaterThan(1);
  expect(offered.filter((name) => inUse.includes(name))).toEqual(['Hack squat machine']);
});
