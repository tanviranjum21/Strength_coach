import {
  finishEarly,
  choose,
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openCheckIn,
  test,
} from './helpers.js';

const getSession = async (page) => Object.values((await getSaved(page)).sessions)[0];

test('a usual day is one extra tap and the planned workout', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { name: 'Mia' });
  await openCheckIn(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How are you today, Mia?');
  await expect(page.locator('#check-in-result')).toContainText('Your planned workout, as it is.');
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('.rail__item[data-action]')).toHaveCount(5);
});

test('fits the workout to the day and keeps the plan', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await openCheckIn(page);
  await choose(page, 'time', 10);
  await choose(page, 'place', 'b');
  await choose(page, 'sore', 'knee');
  await choose(page, 'feel', 'tired');
  await expect(page.locator('#feel-tired')).toBeFocused();
  const result = page.locator('#check-in-result');
  await expect(result).toContainText('Left out:');
  await expect(result).toContainText('to suit what you have');
  await expect(result).toContainText('Nothing here loads your knees heavily.');
  await expectNoSidewaysScroll(page);

  await page.reload();
  await expect(page.locator('#time-10')).toBeChecked();
  await expect(page.locator('#sore-knee')).toBeChecked();
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('.hero')).toContainText('Fitted to 10 minutes with no equipment.');
  expect(await getSession(page)).toMatchObject({
    easy: true,
    deload: false,
    checkIn: { time: 10, place: 'b', sore: ['knee'], feel: 'tired', usual: 'g' },
  });

  await page.click('#rail-1');
  await page.click('#problem-hard-1');
  await page.locator('#dialog [data-action="change:use"]').first().click();
  await expect(page.locator('#toast')).toContainText('for today.');
  expect((await getSaved(page)).profile.swaps).toEqual({});

  await page.click('#rail-0');
  await page.locator('#exercise-0 [data-action="workout:tick"]').first().click();
  await page.click('[data-action="workout:finish"]');
  await finishEarly(page);
  await expect(page.locator('#main')).toContainText('You were tired and trained anyway.');
  await openCheckIn(page);
  await expect(page.locator('.hero')).toContainText('Last time you had sore knees.');
  await expect(page.locator('#sore-knee')).not.toBeChecked();
  await expect(page.locator('#time-full')).toBeChecked();
});

test('sends somebody who is ill to rest', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await openCheckIn(page);
  await choose(page, 'feel', 'ill');
  await expect(page.getByRole('heading', { name: 'Rest today' })).toBeVisible();
  await expect(page.locator('[data-action="check-in:start"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to Today' }).click();
  await expect(page).toHaveURL(/#today/);
});

test('offers to protect a joint that keeps getting sore', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await goTo(page, 'exercises');
  await page.fill('#library-text', 'bent-over row');
  await page.locator('.library__item').first().click();
  await page.getByRole('button', { name: 'Add to workout' }).click();
  expect(Object.values((await getSaved(page)).profile.edits.added)).toEqual([['bbrow']]);
  // Clears the message about the added exercise, which would cover the buttons for a while.
  await page.reload();
  for (let i = 0; i < 2; i++) {
    await openCheckIn(page);
    await choose(page, 'sore', 'back');
    await expect(page.locator('[data-action="check-in:protect"]')).toHaveCount(0);
    await choose(page, 'place', 'b');
    await page.click('[data-action="check-in:start"]');
    await page.locator('[data-action="workout:tick"]').first().click();
    await page.click('[data-action="workout:finish"]');
    await finishEarly(page);
  }
  await openCheckIn(page);
  await choose(page, 'sore', 'back');
  await page.click('[data-action="check-in:protect"]');
  await expect(page.locator('#toast')).toContainText('protects your lower back');
  const { profile } = await getSaved(page);
  expect(profile.sore).toEqual(['back']);
  expect(Object.values(profile.edits.added).flat()).toEqual([]);
});

test('cannot be used to train while on hold', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { answers: { sym: 'yes' } });
  await goTo(page, 'check-in');
  await expect(page.locator('[data-action="check-in:start"]')).toHaveCount(0);
});
