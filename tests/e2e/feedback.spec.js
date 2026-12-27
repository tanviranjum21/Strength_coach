/** The seven points testers raised. docs/prd.md has them in full. */
import {
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openToday,
  openWithLog,
  startWorkout,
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
  level: 'new',
  eq: 'g',
  focus: 'both',
};
const weigh = (data) => {
  data.weights['2026-01-01'] = { date: '2026-01-01', w: 70, unit: 'kg' };
};

async function begin(page) {
  await openWithLog(page, { profile, build: weigh });
  await openToday(page);
  await startWorkout(page);
  await expect(page.locator('.exercise-card')).toBeVisible();
}
const title = (page) => page.locator('.exercise-card h2');
const ticks = (page) => page.locator('.set-row__tick');
const ticked = (page) => page.locator('.set-row__tick[aria-pressed="true"]');
const getSession = async (page) => Object.values((await getSaved(page)).sessions)[0];
async function tickAll(page) {
  const count = await ticks(page).count();
  for (let i = 0; i < count; i++) await ticks(page).nth(i).click();
  return count;
}
async function tickEverything(page) {
  const count = (await getSession(page)).ex.length;
  for (let i = 0; i < count; i++) {
    await page.click(`#rail-${i}`);
    await tickAll(page);
  }
}

test('a machine that is not available: it asks first, then swaps for today only', async ({ page }) => {
  await begin(page);
  await expect(title(page)).toHaveText('Leg press');
  await ticks(page).first().click();
  await page.click('#problem-busy-0');
  const dialog = page.locator('#dialog');
  await expect(dialog.locator('h2')).toHaveText('Best alternative: Hack squat machine');
  await expect(dialog).toContainText('It needs the hack squat machine. Can you use that now?');
  await page.click('[data-action="change:next"]');
  await expect(dialog.locator('h2')).toHaveText('Best alternative: Goblet squat');
  await expect(dialog).toContainText('It needs dumbbells');
  await page.click('[data-action="change:next"]');
  // Every other one with dumbbells is out as well.
  await expect(dialog).not.toContainText('dumbbells');
  await page.click('[data-action="change:use"]');
  await expect(dialog).toBeHidden();

  const { ex } = await getSession(page);
  expect(ex[0]).toMatchObject({ id: 'legp', sets: [{ done: true }] });
  expect(ex[1].sets).toHaveLength(2);
  await expect(page.locator('#rail-1')).toBeFocused();
  expect((await getSaved(page)).profile.swaps).toEqual({});

  await page.locator('#toast button').click();
  await expect(title(page)).toHaveText('Leg press');
  await expect(ticked(page)).toHaveCount(1);
  expect((await getSession(page)).ex[0].sets).toHaveLength(3);
});

test('saying no to everything ends with a way out, and the machine can wait until the end', async ({
  page,
}) => {
  await begin(page);
  await page.click('#problem-busy-0');
  const next = page.locator('[data-action="change:next"]');
  for (let i = 0; i < 12 && (await next.count()); i++) await next.click();
  await expect(page.locator('#dialog h2')).toHaveText('That was the last one');
  await page.click('[data-action="change:later"]');
  const { ex } = await getSession(page);
  expect(ex.at(-1).id).toBe('legp');
  await expect(title(page)).not.toHaveText('Leg press');
});

test('too hard: less weight for the sets that are left', async ({ page }) => {
  await begin(page);
  await ticks(page).first().click();
  const [{ sets }] = (await getSession(page)).ex;
  await page.click('#problem-hard-0');
  await page.click('[data-action="change:ease"][data-value="w"]');
  const [eased] = (await getSession(page)).ex;
  expect(eased.sets[0].w).toBe(sets[0].w);
  expect(eased.sets[1].w).toBeLessThan(sets[1].w);
  expect(eased.effort).toBe('hard');
  await expect(ticked(page)).toHaveCount(1);
});

test('it hurts: says when to get help, and offers something kinder', async ({ page }) => {
  await begin(page);
  await page.click('#problem-pain-0');
  await expect(page.locator('#dialog')).toContainText('Call 999 or go to A&E');
  await expect(page.locator('#dialog h2')).toContainText('Best alternative');
  await expect(page.locator('[data-action="change:later"]')).toHaveCount(0);
});

test('the three mistakes are on the first screen of a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await begin(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  const last = await page.locator('.avoid__line').last().boundingBox();
  const tabs = await page.locator('.site-nav').boundingBox();
  expect(last.y + last.height).toBeLessThan(tabs.y);
  await page.click('.avoid summary');
  await expect(page.locator('.avoid .mistakes__fix')).toHaveCount(3);
});

test('leaving the app keeps the place and every tick', async ({ page }) => {
  await begin(page);
  await page.click('#rail-1');
  const name = await title(page).textContent();
  const count = await tickAll(page);
  await page.reload();
  await expect(title(page)).toHaveText(name);
  await expect(ticked(page)).toHaveCount(count);

  // The phone closed the app, and its icon opens the start page.
  await page.goto('about:blank');
  await page.goto('/');
  await expect(title(page)).toHaveText(name);
  await expect(ticked(page)).toHaveCount(count);

  await goTo(page, 'today');
  await page.click('[data-action="workout:resume"]');
  await expect(title(page)).toHaveText(name);
  await expect(ticked(page)).toHaveCount(count);
});

test('a workout with sets in it is not deleted by one tap', async ({ page }) => {
  await begin(page);
  await ticks(page).first().click();
  await page.click('[data-action="workout:discard"]');
  await expect(page.locator('#dialog h2')).toHaveText('Delete this workout?');
  await page.click('#dialog [data-action="dialog:close"]');
  await expect(ticked(page)).toHaveCount(1);
  await page.click('[data-action="workout:discard"]');
  await page.click('[data-action="workout:delete"]');
  await expect(page.locator('#toast')).toContainText('Workout deleted');
  expect((await getSaved(page)).sessions).toEqual({});
});

test('the last set leads to cardio, with a timer that ends in the summary', async ({ page }) => {
  await page.clock.install();
  await begin(page);
  await expect(page.locator('.workout-end')).toContainText('This ends only today. Your plan goes on.');
  await expect(page.locator('.workout-end')).toContainText('End today’s workout early');
  await tickEverything(page);
  const dialog = page.locator('#dialog');
  await expect(dialog.locator('h2')).toHaveText('That was the last exercise');
  await expect(dialog).toContainText('Now cardio: 10 min');
  await page.click('#dialog [data-action="workout:to-cardio"]');
  expect((await getSession(page)).status).toBe('done');

  await page.click('#cardio-start');
  const time = page.locator('.cardio-run__time');
  await expect(page.locator('.cardio-run')).toContainText('Start slowly');
  await page.clock.fastForward(120_000);
  await expect(page.locator('.cardio-run')).toContainText('Now your normal pace');
  await expect(time).toHaveText(/^(8:00|7:5\d)$/);

  await page.click('#cardio-pause');
  const paused = await time.textContent();
  await page.clock.fastForward(30_000);
  await expect(time).toHaveText(paused);
  await page.click('#cardio-resume');
  await page.clock.fastForward(500_000);
  await expect(page.locator('.cardio-run')).toContainText('Cardio finished');
  await page.click('#cardio-save');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('done');
  await expect(page.locator('#summary-week')).toContainText('workout 1 of 3 this week');
  expect(Object.values((await getSaved(page)).cardio)).toMatchObject([{ type: 'Treadmill', min: 10 }]);
});

test('the timer survives the phone, and cardio can be stopped early and taken back', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.clock.install();
  await openWithLog(page, { profile, build: weigh });
  await openToday(page);
  await page.click('#step-cardio');
  await page.click('#cardio-start');
  await expect(page.locator('.cardio-run__time')).toHaveText(/^(10:00|9:5\d)$/);
  // The phone closes the app, and the time goes on.
  await page.goto('about:blank');
  await page.clock.fastForward(185_000);
  await page.goto('/');
  await expect(page.locator('.cardio-run__time')).toHaveText(/^(7:00|6:5\d)$/);
  await expectNoSidewaysScroll(page);
  await page.click('#cardio-pause');
  await page.click('#cardio-drop');
  await expect(page.locator('#toast')).toContainText('Not saved');
  await page.locator('#toast button').click();
  await expect(page.locator('#cardio-save')).toHaveText(/Stop and save 3 minutes/);
  await goTo(page, 'today');
  await page.click('#step-cardio');
  await page.click('#cardio-open');
  await page.click('#cardio-save');
  expect(Object.values((await getSaved(page)).cardio)).toMatchObject([{ min: 3 }]);
});
