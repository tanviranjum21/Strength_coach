import {
  choose,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openToday,
  openWithLog,
  startSetup,
  test,
} from './helpers.js';

const next = (page) => page.locator('[data-form=setup] .button--primary').click();
const getProfile = async (page) => (await getSaved(page)).profile;

/** From the first question to the one about the programme. */
async function walkToProgramme(page, whys) {
  await page.goto('/');
  await startSetup(page, { train: 'lift', why: whys[0] });
  if (whys[1]) {
    // Both reasons, picked together on the first screen.
    await page.evaluate(() => (location.hash = 'setup'));
    for (let i = 0; i < 5; i++) await page.click('[data-action="setup:back"]');
    await choose(page, 'why', whys[1]);
    for (let i = 0; i < 5; i++) await next(page);
  }
  await choose(page, 'health', 'none');
  await next(page);
  await choose(page, 'sym', 'no');
  for (let i = 0; i < 3; i++) await next(page);
  await expect(page.locator('#step-prog')).toBeVisible();
}

test('losing weight and living healthier becomes a dated plan from the first day', async ({ page }) => {
  await walkToProgramme(page, ['weight', 'healthy']);
  await expect(page.locator('#progWeeks-12')).toBeChecked();
  await expect(page.locator('#step-prog')).toContainText('12 weeks is a good length to see progress');
  await expectNoSidewaysScroll(page);
  await next(page);
  await expect(page.locator('#error-prog')).toContainText('Answer both');
  await choose(page, 'progWeeks', '24');
  await choose(page, 'lean-not', 'no');
  await choose(page, 'lean-meds', 'no');
  await next(page);
  await next(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('plan is ready');
  await expect(page.locator('#programme-plan')).toContainText('Your 24 weeks: lose fat, keep strength');
  await expect(page.locator('#programme-plan')).toContainText('Weeks 19 to 24');
  await expectNoSidewaysScroll(page);
  const profile = await getProfile(page);
  expect(profile.prog).toMatchObject({ id: 'lean', weeks: 24 });
  expect(JSON.stringify(profile)).not.toMatch(/lean-|meds|progWeeks/);

  for (const view of ['plan', 'journey']) {
    await goTo(page, view);
    await expect(page.locator('#programme-plan')).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
  await goTo(page, 'lean');
  await page.click('#length-8');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Week 1 of 8');
  await page.click('.section a[href="#why"]');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Why this works');
  await expect(page.locator('#main')).toContainText('Nobody has shown that');
  await expect(page.locator('#evidence-limits')).toContainText('not this app');
  await expectNoSidewaysScroll(page);
});

test('a healthier life has its own plan, without questions about weight', async ({ page }) => {
  await walkToProgramme(page, ['healthy']);
  await expect(page.locator('#lean-not-no')).toHaveCount(0);
  await next(page);
  await next(page);
  await expect(page.locator('#programme-plan')).toContainText('Your 12 weeks: build a healthier life');
  await goTo(page, 'lean');
  await expect(page.locator('#show-scales')).toHaveCount(0);
  await goTo(page, 'why');
  await expect(page.locator('#main')).not.toContainText('How fast is safe');
});

test('no programme for somebody it is not safe for, and no need to have one', async ({ page }) => {
  await walkToProgramme(page, ['weight']);
  await choose(page, 'lean-not', 'yes');
  await expect(page.locator('#prog-stopped')).toContainText('Beat');
  await expect(page.locator('#progWeeks-0')).toBeChecked();
  await next(page);
  await next(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('plan is ready');
  await expect(page.locator('#programme-plan')).toHaveCount(0);
  const profile = await getProfile(page);
  expect(profile.prog).toBeUndefined();
  expect(JSON.stringify(profile)).not.toContain('lean-');
  await openToday(page);
  await expect(page.locator('#lean-offer')).toHaveCount(0);
});

const MEMBER = {
  name: 'Sara',
  whys: ['weight'],
  why: 'weight',
  habits: ['water', 'walk'],
  habitsFrom: '2026-01-01',
  train: 'lift',
  level: 'new',
  days: 3,
  eq: 'g',
  focus: 'fat',
  unit: 'kg',
  sore: [],
  health: [],
  check: { sym: 'no' },
  swaps: {},
  since: '2026-01-01',
};

test('joining shows the exercises, and one tap starts the first workout', async ({ page }) => {
  await openWithLog(page, { profile: MEMBER, build: () => {} });
  await goTo(page, 'lean');
  await expect(page.locator('#first-workout .exercise-row').first()).toBeVisible();
  await choose(page, 'lean-not', 'no');
  await choose(page, 'lean-meds', 'no');
  await page.click('text=Join and start week 1');
  await expect(page.locator('#lean-joined')).toContainText('You are in.');
  await expect(page.locator('#week-count')).toContainText('0 of 2 workouts');
  await expect(page.locator('#next-workout .exercise-row').first()).toBeVisible();
  await expect(page.locator('#next-workout')).toContainText('20 minutes');
  await expect(page.locator('.programme-workout')).toHaveCount(1);
  await page.click('.programme-workout summary');
  await expect(page.locator('.programme-workout .exercise-row').first()).toBeVisible();
  await expectNoSidewaysScroll(page);

  await page.click('#programme-keep-water');
  await expect(page.locator('.programme-kept')).toHaveCount(1);
  const planned = await page.locator('#next-workout .exercise-row h3').allTextContents();
  await page.click('#programme-start');
  await expect(page).toHaveURL(/#check-in/);
  await page.click('[data-action="check-in:start"]');
  await expect(page).toHaveURL(/#workout/);
  const { sessions } = await getSaved(page);
  expect(Object.values(sessions)[0].ex).toHaveLength(planned.length);
  await goTo(page, 'lean');
  await expect(page.locator('#programme-start')).toHaveText('Continue workout');
});

test('a finished workout counts, and the next one is up', async ({ page }) => {
  await openWithLog(page, {
    profile: { ...MEMBER, prog: { id: 'lean', weeks: 12, since: '2026-01-01' } },
    build: (state, lib) => {
      state.profile.prog.since = lib.toDateKey();
      const date = lib.toDateKey();
      state.sessions[date] = {
        id: date,
        date,
        start: Date.now() - 3_600_000,
        last: Date.now(),
        day: 0,
        days: 3,
        name: 'Workout one',
        unit: 'kg',
        status: 'done',
        ex: [{ id: 'bsq', sets: [{ w: 40, r: 8, done: true }] }],
      };
    },
  });
  await goTo(page, 'lean');
  await expect(page.locator('#week-count')).toContainText('1 of 2 workouts');
  await expect(page.locator('#week-done')).toContainText('Workout one');
  await expect(page.locator('#next-workout')).toContainText('Workout 2');
});

test('without training in the plan, adding workouts is one tap', async ({ page }) => {
  const prog = { id: 'life', weeks: 12, since: '2026-01-01' };
  await openWithLog(page, {
    profile: { ...MEMBER, whys: ['healthy'], why: 'healthy', train: 'none', prog },
    build: (state, lib) => void (state.profile.prog.since = lib.toDateKey()),
  });
  await goTo(page, 'lean');
  await expect(page.locator('#programme-start')).toHaveCount(0);
  await page.click('[data-action="lean:lift"]');
  await expect(page).toHaveURL(/#setup/);
  expect((await getProfile(page)).train).toBe('lift');
});
