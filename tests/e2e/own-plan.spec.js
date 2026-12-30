/** A week that somebody builds themselves, with exercises of their own. */
import {
  choose,
  closeFinish,
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openWithLog,
  test,
} from './helpers.js';

const profile = {
  days: 3,
  unit: 'kg',
  sore: [],
  health: [],
  check: { sym: 'no' },
  swaps: {},
  habits: ['water'],
  train: 'lift',
  why: 'strong',
  since: '2026-01-01',
  level: 'exp',
  eq: 'd',
  focus: 'both',
};
const nothing = () => {};
const weekday = (page) => page.evaluate(() => new Date().getDay());
const pick = (page, id) => page.click(`#pick-${id}`);

test('an experienced lifter builds a week, trains by it and goes back', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openWithLog(page, { profile, build: nothing });
  await goTo(page, 'plan');
  await page.click('#own-plan-card a');
  const today = await weekday(page);
  await page.click(`#own-day-${today}`);
  await page.click('#own-add');
  await pick(page, 'bench');
  await expect(page.locator('#own-picked')).toHaveText(/Done, 1 exercise/);
  await page.click('#own-group-yoga');
  await expect(page.locator('.pick').first()).toContainText('Yoga');
  await pick(page, 'yoga-warrior');
  await expectNoSidewaysScroll(page);
  await page.click('#own-picked');

  await page.locator('.own-slot summary').first().click();
  await page.click('#own-sets-0-more');
  await page.click('#own-low-0-less');
  await page.fill('#own-weight-0', '82,5');
  await page.press('#own-weight-0', 'Tab');
  await expect(page.locator('.own-slot summary').first()).toContainText('5 × 5 to 10');
  await page.fill('#own-name', 'Heavy push');
  await expectNoSidewaysScroll(page);

  // Kept while it is not saved yet.
  await page.reload();
  await expect(page.locator('#own-name')).toHaveValue('Heavy push');
  expect((await getSaved(page)).profile.style).toBeUndefined();
  const other = (today + 2) % 7;
  await page.selectOption('#own-copy', String(other));
  await page.click('#own-done');
  await expect(page.locator(`#own-day-${other}`)).toContainText('Heavy push');
  await page.click('#own-save');
  await expect(page.locator('h1')).toHaveText('2 days a week');
  await expect(page.locator('.own-title')).toHaveText('Heavy push');
  const saved = (await getSaved(page)).profile;
  expect([saved.style, saved.days, saved.eq]).toEqual(['own', 2, 'g']);
  expect(saved.rem.days.toSorted()).toEqual([today, other].toSorted());

  await goTo(page, 'check-in');
  await expect(page.locator('main')).toContainText('Heavy push today');
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('.exercise-card')).toContainText('Goal: 5 to 10 reps');
  await expect(page.locator('#w-0-0')).toHaveValue('82.5');
  await expect(page.locator('#r-0-0')).toHaveValue('5');
  await page.click('#rail-1');
  await expect(page.locator('.exercise-card h2')).toHaveText(/Warrior/);
  await expect(page.locator('.exercise-card .demo svg.stage')).toBeVisible();
  await expectNoSidewaysScroll(page);

  await goTo(page, 'plan');
  await page.click('[data-action="plan:coach"]');
  await expect(page.locator('h1')).toHaveText('3 days a week');
  const back = (await getSaved(page)).profile;
  expect([back.days, back.eq, back.myWeek.days.length]).toEqual([3, 'd', 2]);
  expect(back.rem?.days).toBeUndefined();
  await page.locator('#toast button').click();
  await expect(page.locator('.own-title')).toHaveText('Heavy push');
});

test('an exercise of their own is checked, added, trained and deleted', async ({ page }) => {
  await openWithLog(page, { profile, build: nothing });
  await goTo(page, 'my-plan');
  const today = await weekday(page);
  await page.click(`#own-day-${today}`);
  await page.click('#own-add');
  await page.fill('#own-search', 'pizza press');
  await page.click('#own-make');
  await page.click('.own-form .button--primary');
  await expect(page.locator('#own-error-name')).toContainText('does not sound like an exercise');

  await page.fill('#own-exercise-name', 'Push ups');
  await page.press('#own-exercise-name', 'Tab');
  await expect(page.locator('#own-error-name')).toContainText('We have Press-up already');

  await page.fill('#own-exercise-name', 'Gironda press');
  await expect(page.locator('#muscle-Chest')).toBeChecked();
  await expect(page.locator('#muscle-Biceps')).toHaveCount(0);
  await choose(page, 'muscle', 'Shoulders');
  await expect(page.locator('#muscle-Shoulders')).toBeChecked();
  await choose(page, 'muscle', 'Chest');
  await choose(page, 'helpers', 'Triceps');
  await page.click('.own-form .button--primary');
  await expect(page.locator('#own-error-cue')).toContainText('new to me');
  await page.fill('#own-cue', 'Lie on a bench and push the bar up from your upper chest.');
  await page.click('.own-form .button--primary');
  await expect(page.locator('#own-error-kit')).toContainText('Pick what you use');
  await choose(page, 'kit', 'barbell');
  await page.fill('#own-low', '20');
  await page.click('.own-form .button--primary');
  await expect(page.locator('#own-error-numbers')).toContainText('lowest first');
  await page.fill('#own-low', '6');
  await page.click('.own-form .button--primary');
  await expect(page.locator('.own-slot')).toContainText('Gironda press');
  await expect(page.locator('.own-slot')).toContainText('3 × 6 to 12, rest 90 s');
  await page.click('#own-done');
  await page.click('#own-save');

  await page.locator('.plan-slot .thumbnail').click();
  await expect(page.locator('#dialog .body-map')).toBeVisible();
  await page.click('#dialog [data-action="dialog:close"]');

  await goTo(page, 'check-in');
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('.exercise-card h2')).toHaveText('Gironda press');
  await page.click('#problem-hard-0');
  await expect(page.locator('#dialog')).toBeVisible();
  await page.click('#dialog [data-action="dialog:close"]');
  for (const set of [0, 1, 2]) {
    await page.fill(`#w-0-${set}`, '40');
    await page.fill(`#r-0-${set}`, '8');
    await page.click(`[data-action="workout:tick"][data-set="${set}"]`);
  }
  await page.click('#dialog [data-action="workout:finish"]');
  await closeFinish(page);
  await expect(page.locator('main')).toContainText('Gironda press');

  await goTo(page, 'my-plan');
  await page.click(`#own-day-${today}`);
  await page.click('#own-add');
  await page.click('#own-group-mine');
  await page.click('[data-action="own:edit"]');
  await expect(page.locator('#own-exercise-name')).toHaveValue('Gironda press');
  await page.click('[data-action="own:delete"]');
  await expect(page.locator('#own-results')).toContainText('You have not added any yet');
  await goTo(page, 'progress');
  await expect(page.locator('main')).toContainText('Gironda press');
});

test('a ready-made week is a start, and beginners are left with their coach', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await expect(page.locator('#own-plan-card')).toHaveCount(0);
  await goTo(page, 'plan');
  await expect(page.locator('.plan-slot').first()).toBeVisible();
  await expect(page.locator('#own-plan-card')).toHaveCount(0);
  await page.click('#plan-tab-shape');
  await page.click('#own-plan-link');
  await expect(page.locator('#own-save')).toHaveCount(0);
  await page.click('.own-start summary');
  await page.click('[data-value="ul"]');
  await expect(page.locator('.own-day:not(.own-day--rest)')).toHaveCount(4);
  await page.click('#own-save');
  await expect(page.locator('h1')).toContainText(/4 times/);
  await goTo(page, 'setup');
  await expect(page.locator('#step-week')).toContainText('your own week');
  await page.click('.setup .button--primary');
  await expect(page.locator('#plan-day-3')).toBeVisible();
  for (const view of [
    'today',
    'log',
    'journey',
    'week',
    'reminders',
    'ready',
    'exercises',
    'report',
    'yoga',
  ]) {
    await goTo(page, view);
    await expect(page.locator('#main')).not.toBeEmpty();
  }
});

test('somebody who only does yoga makes a week of poses', async ({ page }) => {
  await openWithLog(page, { profile: { ...profile, train: 'yoga', eq: 'b' }, build: nothing });
  await goTo(page, 'my-plan');
  await page.click(`#own-day-${await weekday(page)}`);
  await page.click('#own-add');
  await page.click('#own-group-yoga');
  for (const id of ['warrior', 'tree']) await pick(page, `yoga-${id}`);
  await page.click('#own-picked');
  await page.click('#own-done');
  await page.click('#own-save');
  await expect(page.locator('.own-title')).toHaveText('Yoga');
  expect((await getSaved(page)).profile.train).toBe('mix');
  await goTo(page, 'check-in');
  await page.click('[data-action="check-in:start"]');
  for (const index of [0, 1]) {
    await page.click(`#rail-${index}`);
    for (const tick of await page.locator(`[data-action="workout:tick"][data-index="${index}"]`).all())
      await tick.click();
  }
  await page.click('#dialog [data-action="workout:finish"]');
  await closeFinish(page);
  await expect(page.locator('main')).toContainText('Warrior');
});
