import {
  closeFinish,
  choose,
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openToday,
  openWithLog,
  startSetup,
  startWorkout,
  test,
} from './helpers.js';

const next = (page) => page.locator('[data-form=setup] .button--primary').click();
const card = (page) => page.locator('#next-step');
const PROFILE = {
  name: 'Mia',
  why: 'strong',
  habits: ['water', 'walk'],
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
const getToday = async (page) => Object.values((await getSaved(page)).days).at(-1);

test('a day is one small step after another, and ends', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { name: 'Mia' });
  await page.click('text=Start day one');
  await expect(card(page)).toHaveCount(1);
  await expect(page.locator('.day-steps')).toHaveCount(0);
  await page.click('#mood-choose-good');

  await expect(card(page)).toContainText('water');
  await page.click('[data-action="step:keep"]');
  await expect(page.locator('#step-water')).toHaveAttribute('data-status', 'done');
  // One tap is a start, not a day.
  await expect(page.locator('.streak-chip .figure')).toHaveText('0');
  await expect(card(page).locator('h2').first()).toBeFocused();
  await page.locator('#toast button').click();
  await expect(page.locator('#step-water')).toHaveAttribute('data-status', 'open');
  await page.click('[data-action="step:keep"]');

  await expect(card(page)).toContainText('Today is Full body A');
  await expectNoSidewaysScroll(page);
  for (let i = 0; i < 4 && (await page.locator('[data-action="step:skip"]').count()); i++) {
    await page.click('[data-action="step:skip"]');
    const pass = page.locator('[data-action="reason:pass"]');
    if (await pass.count()) await pass.click();
  }
  await expect(card(page)).toContainText('Today does not count yet');
  await expect(page.locator('.streak-chip .figure')).toHaveText('0');
  const day = await getToday(page);
  expect(day.kept).toMatchObject({ water: true, train: false, cardio: false });
  expect(day.full).toBeUndefined();
  expect(day.left).toContain('train');
});

test('a rough day offers something gentle, and rest is a day off', async ({ page }) => {
  await openWithLog(page, { profile: PROFILE, build: () => {} });
  await page.click('#mood-choose-rough');
  await expect(page.locator('.day-steps li')).toHaveCount(1);
  await expect(card(page).getByRole('link')).toHaveText('I would like to talk to somebody');
  await page.click('#step-gentle-rest');
  await expect(card(page)).toContainText('Rest well');
  await expect(page.locator('.streak-chip .figure')).toHaveText('0');
  await page.locator('#toast button').click();
  await page.click('#step-gentle-outside');
  await expect(card(page)).toContainText('Day finished');
  await expect(page.locator('.streak-chip .figure')).toHaveText('1');
});

/** Ticks sets in the open workout until this many are done. */
async function tickSets(page, count) {
  for (let done = 0; done < count; done++) {
    if (!(await page.locator('[data-action="workout:tick"]:not([aria-pressed="true"])').count()))
      await page.click('.exercise-card .button--accent[data-action="workout:go"]');
    await page.locator('[data-action="workout:tick"]:not([aria-pressed="true"])').first().click();
  }
}

test('the workout, cardio and habits lead on to each other, and only all of them make a day', async ({
  page,
}) => {
  await openWithLog(page, { profile: { ...PROFILE, eq: 'b' }, build: () => {} });
  await openToday(page);
  await expect(page.locator('.day-steps b')).toHaveText(['Water', 'Full body A', 'Cardio']);
  await page.click('[data-action="step:keep"]');
  await startWorkout(page);
  await expect(page.locator('.rail')).toContainText('Then: Cardio');
  await tickSets(page, 1);
  await page.click('[data-action="workout:finish"]');
  await expect(page.locator('#dialog')).toContainText('short');
  await page.click('[data-action="workout:finish-early"]');
  await expect(page.locator('.finish h2')).toHaveText('You showed up!');
  await closeFinish(page);
  await page.click('[data-action="go:today"]');

  await expect(page.locator('#step-train')).toHaveAttribute('data-status', 'open');
  await page.click('#step-train');
  await page.click('#workout-reopen');
  const left = await page.locator('.rail__item[data-action] span').allTextContents();
  const total = left.reduce((sum, text) => sum + Number(text.match(/of (\d+)/)[1]), 0);
  await tickSets(page, total - 1);
  await expect(page.locator('#dialog')).toContainText('Now cardio');
  await page.click('#dialog [data-action="workout:finish"]');
  await closeFinish(page);
  await expect(page.locator('[data-action="go:today"]')).toContainText('Next: Cardio, 10 min');
  await page.click('[data-action="go:today"]');

  await page.fill('#cardio-step-minutes', '4');
  await page.click('#cardio-done');
  await page.click('#finish-next');
  await expect(card(page)).toContainText('6 minutes of cardio to go');
  await expect(page.locator('.streak-chip .figure')).toHaveText('0');
  await page.click('#cardio-done');
  await expect(card(page)).toContainText('Day finished');
  await expect(page.locator('.streak-chip .figure')).toHaveText('1');
  expect((await getToday(page)).full).toBe(true);
  await page.click('#finish-next');
  await page.locator('#dialog').getByText('Carry on').click();
  await page.locator('#toast button').click();
  await expect(page.locator('.streak-chip .figure')).toHaveText('0');
});

test('a rough day still leaves the choice to train', async ({ page }) => {
  await openWithLog(page, { profile: { ...PROFILE, train: 'mix', yogaDays: 2 }, build: () => {} });
  await page.click('#mood-choose-rough');
  await expect(page.locator('#rough-go-yoga')).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.click('#rough-workout-start');
  await expect(page.locator('#feel-tired')).toBeChecked();
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('#exercise-0')).toBeVisible();
});

test('a rough day offers no workout while a doctor has to say yes', async ({ page }) => {
  await openWithLog(page, { profile: { ...PROFILE, check: { sym: 'yes' }, hold: true }, build: () => {} });
  await page.click('#mood-choose-rough');
  await expect(page.locator('#step-gentle-rest')).toBeVisible();
  await expect(page.locator('#train-anyway')).toHaveCount(0);
});

test('feeling low does not stop setup, and is not kept without a yes', async ({ page }) => {
  await page.goto('/');
  await startSetup(page, { name: 'Mia' });
  await page.click('[data-action="setup:back"]');
  await page.click('[data-action="setup:back"]');
  await choose(page, 'feel', 'low');
  await next(page);
  await expect(page.locator('#step-train')).toBeVisible();
  await choose(page, 'train', 'lift');
  await next(page);
  await choose(page, 'health', 'none');
  await next(page);
  await choose(page, 'sym', 'no');
  for (let i = 0; i < 4; i++) await next(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('plan is ready');
  expect((await getSaved(page)).profile).toMatchObject({ feel: 'skip', selfAgreed: null, train: 'lift' });
});

test('something lighter keeps the training step', async ({ page }) => {
  await openWithLog(page, { profile: PROFILE, build: () => {} });
  await openToday(page, 'tired');
  await page.click('#step-train');
  await expect(card(page)).toContainText('We make it lighter');
  await page.click('[data-action="step:lighter"]');
  await page.click('#step-gentle-outside');
  await expect(page.locator('#step-train')).toHaveAttribute('data-status', 'done');
});

test('breathing for half a minute counts, and less does not', async ({ page }) => {
  await page.clock.install();
  await openWithLog(page, { profile: { ...PROFILE, habits: ['breathe'] }, build: () => {} });
  await openToday(page);
  await page.click('[data-action="step:breathe"]');
  await page.clock.runFor(1000);
  await expect(page.locator('#breath-words')).toHaveText('Breathe in');
  await page.clock.runFor(4000);
  await expect(page.locator('#breath-words')).toHaveText('Breathe out');
  await page.click('[data-action="breathe:finish"]');
  await expect(page.locator('#step-breathe')).toHaveAttribute('data-status', 'open');
  await page.click('[data-action="step:breathe"]');
  await page.clock.runFor(31_000);
  await page.click('[data-action="breathe:finish"]');
  await expect(page.locator('#step-breathe')).toHaveAttribute('data-status', 'done');

  await goTo(page, 'breathe');
  await page.reload();
  await expect(page.locator('#breath')).toBeVisible();
});

test('how somebody feels is kept only after they agree, and is erased when they take it back', async ({
  page,
}) => {
  await page.goto('/');
  await startSetup(page, { name: 'Mia' });
  await page.click('[data-action="setup:back"]');
  await page.click('[data-action="setup:back"]');
  await choose(page, 'feel', 'low');
  await expect(page.locator('#step-feel')).toContainText('116 123');
  await page.check('#feel-agree');
  await next(page);
  await next(page);
  await choose(page, 'health', 'none');
  await next(page);
  await choose(page, 'sym', 'no');
  for (let i = 0; i < 4; i++) await next(page);
  await openToday(page, 'ok');
  expect((await getSaved(page)).profile).toMatchObject({ why: 'strong', feel: 'low' });
  expect((await getToday(page)).mood).toBe('ok');

  await goTo(page, 'setup');
  await choose(page, 'feel', 'skip');
  await next(page);
  await expect(page).toHaveURL(/#plan/);
  const saved = await getSaved(page);
  expect(saved.profile).toMatchObject({ feel: 'skip', selfAgreed: null });
  expect(Object.values(saved.days).some(({ mood }) => mood)).toBe(false);
});

test('somebody who did not agree is still asked, but the answer is not saved', async ({ page }) => {
  await openWithLog(page, { profile: PROFILE, build: () => {} });
  await openToday(page, 'tired');
  await expect(card(page)).toContainText('water');
  expect((await getSaved(page)).days).toEqual({});
});

test('a private reason needs a yes, and leads to the private plan', async ({ page }) => {
  await page.goto('/');
  await page.click('#why-private');
  await next(page);
  await expect(page.locator('#error-why')).toContainText('Tick the box');
  await page.check('#why-agree');
  await next(page);
  await next(page);
  await choose(page, 'age', 'a50');
  await choose(page, 'life', 'desk');
  await next(page);
  await next(page);
  await choose(page, 'feel', 'good');
  await next(page);
  await expect(page.locator('#train-none')).toBeChecked();
  await next(page);
  await choose(page, 'health', 'none');
  await next(page);
  await choose(page, 'sym', 'no');
  await next(page);
  await expect(page.locator('#step-habits')).toBeVisible();
  await next(page);
  await expect(page.locator('[data-action="workout:start"]')).toHaveCount(0);
  await page.click('text=Set up my exercises');
  await expect(page).toHaveURL(/#kegels/);
});

test('people from before the questions are asked once, one at a time', async ({ page }) => {
  const { why: _why, habits: _habits, habitsFrom: _from, ...old } = PROFILE;
  await openWithLog(page, { profile: old, build: () => {} });
  await openToday(page);
  await page.click('[data-action="step:keep"]');
  await page.click('#personal-offer a');
  await expect(page.locator('.setup-progress')).toContainText('Step 1 of 7');
  await choose(page, 'why', 'calm');
  await choose(page, 'why', 'strong');
  await next(page);
  await expect(page.locator('#step-life')).toBeVisible();
  await choose(page, 'age', 'a40');
  await choose(page, 'life', 'shifts');
  await next(page);
  await expect(page.locator('#step-body')).toBeVisible();
  await next(page);
  await choose(page, 'feel', 'skip');
  await next(page);
  await expect(page.locator('#train-mix')).toBeChecked();
  await next(page);
  await expect(page.locator('#days-3')).toBeChecked();
  await next(page);
  await next(page);
  await expect(page).toHaveURL(/#today/);
  const { profile } = await getSaved(page);
  expect(profile).toMatchObject({
    whys: ['strong', 'calm'],
    life: 'shifts',
    train: 'mix',
    days: 3,
    yogaDays: 2,
    name: 'Mia',
  });
  expect(profile.habits).toContain('breathe');
});

/** Eight days in a row with something kept. */
const buildWeek = (state, lib) => {
  for (let ago = 1; ago <= 8; ago++) {
    const date = lib.addDays(lib.toDateKey(), -ago);
    state.days[date] = { date, kept: { water: true }, full: true, ...(ago < 4 && { mood: 'rough' }) };
  }
};

test('a week kept offers one more habit, which starts tomorrow', async ({ page }) => {
  await openWithLog(page, { profile: PROFILE, build: buildWeek });
  await page.evaluate(() => localStorage.setItem('coach:push-card-hidden', '1'));
  await expect(page.locator('.streak-chip .figure')).toHaveText('8');
  await openToday(page);
  await page.click('[data-action="step:keep"]');
  if (await page.locator('#push-card').count()) await page.click('[data-action="push-card:hide"]');
  await page.locator('#habit-offer [data-action="habit-offer:add"]').first().click();
  await expect(page.locator('#toast')).toContainText('starts tomorrow');
  await expect(page.locator('#habit-offer')).toHaveCount(0);
  const { profile } = await getSaved(page);
  expect(profile.habits).toHaveLength(3);
  await expect(page.locator(`#step-${profile.newHabit.key}`)).toHaveCount(0);

  await goTo(page, 'journey');
  await expect(page.locator('.path__stop[data-state="reached"]')).toHaveCount(3);
  await expectNoSidewaysScroll(page);
});

test('three rough days in a week point to somebody to talk to', async ({ page }) => {
  await openWithLog(page, { profile: PROFILE, build: buildWeek });
  await page.click('#talk-notice a');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You can talk to somebody');
  await expect(page.locator('#main')).toContainText('116 123');
  await expect(page.locator('#main')).toContainText('999');
});
