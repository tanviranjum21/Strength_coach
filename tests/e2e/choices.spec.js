import { expect, expectNoSidewaysScroll, getSaved, goTo, openToday, openWithLog, test } from './helpers.js';

const card = (page) => page.locator('#next-step');
const PROFILE = {
  name: 'Mia',
  why: 'strong',
  habits: ['water'],
  habitsFrom: '2026-01-01',
  train: 'lift',
  level: 'new',
  days: 3,
  eq: 'g',
  focus: 'both',
  unit: 'kg',
  sore: [],
  health: [],
  check: { sym: 'no' },
  swaps: {},
  since: '2026-01-01',
};
const open = (page, changes = {}, build = () => {}) =>
  openWithLog(page, { profile: { ...PROFILE, ...changes }, build });
const openTraining = async (page, mood) => {
  await openToday(page, mood);
  await page.click('#step-train');
};
const getDay = async (page) => Object.values((await getSaved(page)).days).at(-1);

test('a workout comes in three sizes, and the small one is one light lift', async ({ page }) => {
  await open(page);
  await openTraining(page);
  await expect(page.locator('#sizes button')).toHaveCount(3);
  await expect(page.locator('.tap-list__item--suggested')).toHaveCount(0);
  await expect(page.locator('#size-small')).toContainText('5 minutes, 1 exercise');
  await expectNoSidewaysScroll(page);
  await page.click('#size-small');
  await expect(page.locator('#time-5')).toBeChecked();
  await expect(page.locator('#check-in-result')).toContainText('warm-up is short');
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('#exercise-0')).toBeVisible();
  await expect(page.locator('#exercise-1')).toHaveCount(0);
});

test('a tired day marks the small size, and leaves the others', async ({ page }) => {
  await open(page);
  await openTraining(page, 'tired');
  await expect(page.locator('#size-small')).toContainText('Enough for a day like this');
  await page.click('#size-full');
  await expect(page.locator('#time-full')).toBeChecked();
});

test('high blood pressure has no five-minute size', async ({ page }) => {
  await open(page, { health: ['bp'], check: { sym: 'no', bp: 'ok' }, agreed: '2026-01-01' });
  await openTraining(page);
  await expect(page.locator('#size-small')).toContainText('10 minutes');
  await page.click('#size-small');
  await expect(page.locator('#time-10')).toBeChecked();
  await expect(page.locator('#time-5')).toHaveCount(0);
});

test('a reason for skipping brings a way to keep the day', async ({ page }) => {
  await open(page);
  await openTraining(page);
  await page.click('[data-action="step:skip"]');
  await expect(card(page)).toContainText('What got in the way?');
  await expect(page.locator('#toast')).toBeHidden();
  await page.click('[data-action="reason:back"]');
  await expect(page.locator('#step-train')).toHaveAttribute('data-status', 'open');
  await page.click('[data-action="step:skip"]');
  await expectNoSidewaysScroll(page);
  await page.check('#keep-reasons');
  await page.click('#reason-time');
  await expect(card(page)).toContainText('Busy day');
  expect(await getDay(page)).toMatchObject({ kept: { train: false }, reasons: { train: 'time' } });
  await page.locator('#alternatives button').first().click();
  await expect(page.locator('#time-5')).toBeChecked();
});

test('a reason is not saved without a yes, and leaving it is fine', async ({ page }) => {
  await open(page);
  await openTraining(page);
  await page.click('[data-action="step:skip"]');
  await page.click('#reason-stress');
  await expect(card(page)).toContainText('I would like to talk to somebody');
  await page.click('#leave-it');
  await expect(card(page)).toContainText('water');
  expect((await getDay(page)).reasons).toBeUndefined();
  // Small things are asked about once a day at most.
  await page.click('[data-action="step:skip"]');
  await expect(card(page)).toContainText('Not every day has room');
});

test('somebody can stop the question, and turn it on again', async ({ page }) => {
  await open(page);
  await openTraining(page);
  await page.click('[data-action="step:skip"]');
  await page.click('[data-action="reason:never"]');
  await page.click('[data-action="step:skip"]');
  await expect(card(page)).toContainText('Not every day has room');
  await goTo(page, 'pattern');
  await expect(page.locator('#ask-why')).not.toBeChecked();
  await page.check('#ask-why');
  expect((await getSaved(page)).profile.noReasons).toBeUndefined();
});

const buildPattern = (state, lib) => {
  for (const [ago, reason] of [
    [2, 'time'],
    [9, 'time'],
    [12, 'tired'],
  ]) {
    const date = lib.addDays(lib.toDateKey(), -ago);
    state.days[date] = { date, kept: { water: true, train: false }, reasons: { train: reason } };
  }
};

test('the pattern shows, sets a usual size, and can be erased', async ({ page }) => {
  await open(page, { reasonsAgreed: '2026-01-01' }, buildPattern);
  await openToday(page);
  await page.click('.today__links a[href="#known"]');
  await page.click('#main a[href="#pattern"]');
  await expect(page.locator('.reason-bars li').first()).toContainText('No time');
  await expect(page.locator('.reason-bars li').first()).toContainText('2 times');
  await expect(page.locator('#pattern-tip')).toContainText('small workout');
  await expectNoSidewaysScroll(page);
  await page.click('#size-mid');
  await goTo(page, 'today');
  await page.click('#step-train');
  await expect(page.locator('#size-mid')).toContainText('Your usual');

  await goTo(page, 'pattern');
  await page.click('[data-action="pattern:forget"]');
  await expect(page.locator('.reason-bars')).toHaveCount(0);
  const saved = await getSaved(page);
  expect(saved.profile.reasonsAgreed).toBeNull();
  expect(Object.values(saved.days).some(({ reasons }) => reasons)).toBe(false);
  expect(Object.values(saved.days).every(({ kept }) => kept.water)).toBe(true);
});

test('today can be changed: swap a step, or add one', async ({ page }) => {
  await open(page);
  await openToday(page);
  await page.click('[data-action="step:swap"]');
  await expectNoSidewaysScroll(page);
  await page.click('#step-pick-stretch');
  await expect(card(page)).toContainText('Stretch');
  await expect(page.locator('#step-water')).toHaveCount(0);
  await page.click('[data-action="step:keep"]');
  await expect(page.locator('#step-stretch')).toHaveAttribute('data-status', 'done');
  await page.click('#step-add');
  await page.click('#step-pick-veg');
  await expect(card(page)).toContainText('fruit or veg');
  await expectNoSidewaysScroll(page);
  expect((await getSaved(page)).profile.habits).toEqual(['water']);
});

test('habits can be chosen, tied to a routine, and written by hand', async ({ page }) => {
  await open(page);
  await goTo(page, 'habits');
  await page.selectOption('#cue-water', 'teeth');
  await page.check('#habit-stretch');
  await page.fill('#own-name', 'Read <b>two</b> pages before the day begins');
  await page.click('[data-form="own-habit"] button');
  await expect(page.locator('.habit-row b')).toHaveCount(0);
  await expectNoSidewaysScroll(page);
  await openToday(page);
  await expect(card(page)).toContainText('After I brush my teeth');
  await expect(page.locator('.day-steps')).toContainText('Read <b>two</b>');
  await expectNoSidewaysScroll(page);

  await goTo(page, 'setup');
  await expect(page.locator('#step-habits')).toContainText('Read <b>two</b>');
  await goTo(page, 'habits');
  await page.locator('[data-action="habits:remove"]').click();
  await page.uncheck('#habit-stretch');
  await page.locator('label:has(#habit-water)').click();
  await expect(page.locator('#toast')).toContainText('Keep at least one');
  await expect(page.locator('#habit-water')).toBeChecked();
});
