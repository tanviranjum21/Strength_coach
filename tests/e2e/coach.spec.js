import { expect, expectNoSidewaysScroll, getSaved, goTo, openToday, openWithLog, test } from './helpers.js';

/** A Sunday morning. */
const SUNDAY = new Date('2026-06-14T09:00:00');
const PROFILE = {
  name: 'Sara',
  whys: ['weight'],
  why: 'weight',
  habits: ['water'],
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
const open = async (page, changes = {}, build = () => {}, time = SUNDAY) => {
  await page.clock.setFixedTime(time);
  await openWithLog(page, { profile: { ...PROFILE, ...changes }, build });
};
const getProfile = async (page) => (await getSaved(page)).profile;
/** Mornings, always the short size, and one skipped day with a reason. */
const buildMornings = (state, lib) => {
  // Yesterday too, so that nobody counts as away.
  const yesterday = lib.addDays(lib.toDateKey(), -1);
  state.days[yesterday] = { date: yesterday, kept: { water: true } };
  for (const ago of [3, 5, 8, 10, 12, 15]) {
    const date = lib.addDays(lib.toDateKey(), -ago);
    const start = lib.parseDateKey(date).setHours(7);
    state.days[date] = { date, kept: { water: true } };
    state.sessions[date] = {
      id: date,
      date,
      start,
      last: start + 1_200_000,
      day: 0,
      days: 3,
      unit: 'kg',
      status: 'done',
      checkIn: { time: 20, place: 'g', sore: [], feel: 'ok' },
      ex: [{ id: 'bsq', rest: 90, sets: [{ w: 60 - ago, r: 8, done: true }] }],
    };
  }
};

test('the weight programme asks first, then starts small and shows strength', async ({ page }) => {
  await open(page, {}, buildMornings);
  await openToday(page);
  await page.click('[data-action="step:keep"]');
  await page.click('#lean-offer a');
  await expectNoSidewaysScroll(page);
  await page.locator('label:has(#lean-not-no)').click();
  await page.locator('label:has(#lean-meds-yes)').click();
  await page.click('[data-form="lean-join"] .button--primary');
  await expect(page.locator('#error-lean')).toContainText('Check with your GP');
  expect((await getProfile(page)).prog).toBeUndefined();
  await page.check('#lean-checked');
  await page.click('[data-form="lean-join"] .button--primary');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Week 1 of 12');
  await expectNoSidewaysScroll(page);
  await page.check('#lean-habit-veg');
  await page.uncheck('#show-scales');
  await expect(page.locator('#lean-scales')).toHaveCount(0);
  const profile = await getProfile(page);
  expect(profile).toMatchObject({ focus: 'fat', hideScales: true, habits: ['water', 'veg'] });
  expect(JSON.stringify(profile)).not.toMatch(/meds|lean-/);

  await goTo(page, 'today');
  await expect(page.locator('#lean-line')).toContainText('Week 1');
  await goTo(page, 'week');
  await expect(page.locator('#week-goal')).toContainText('of 2 training days');
});

test('the weight programme is not for everybody, and says so kindly', async ({ page }) => {
  await open(page);
  await goTo(page, 'lean');
  await page.locator('label:has(#lean-not-yes)').click();
  await page.locator('label:has(#lean-meds-no)').click();
  await page.click('[data-form="lean-join"] .button--primary');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('not for you right now');
  await expect(page.locator('#main')).toContainText('Beat');
  expect((await getProfile(page)).prog).toBeUndefined();

  await open(page, { care: { sex: 'w', stage: 'baby6', signs: [], aims: [], agreed: '2026-01-01' } });
  await goTo(page, 'lean');
  await expect(page.locator('[data-form="lean-join"]')).toHaveCount(0);
});

test('later in the programme strength stands next to the scales', async ({ page }) => {
  await open(page, { prog: { id: 'lean', since: '2026-05-10' } }, (state, lib) => {
    for (const [ago, w] of [
      [35, 82],
      [16, 80],
      [1, 76],
    ]) {
      const date = lib.addDays(lib.toDateKey(), -ago);
      state.weights[date] = { date, w, unit: 'kg' };
    }
    for (const [ago, w] of [
      [20, 40],
      [2, 50],
    ]) {
      const date = lib.addDays(lib.toDateKey(), -ago);
      const start = lib.parseDateKey(date).getTime();
      state.sessions[date] = {
        id: date,
        date,
        start,
        last: start,
        day: 0,
        days: 3,
        unit: 'kg',
        status: 'done',
        ex: [{ id: 'bsq', sets: [{ w, r: 8, done: true }] }],
      };
    }
  });
  await goTo(page, 'lean');
  await expect(page.locator('#lean-strength')).toContainText('up 25%');
  await expect(page.locator('#lean-scales')).toContainText('down 6 kg');
  await expect(page.locator('#lean-too-fast')).toContainText('see your GP');
  await expectNoSidewaysScroll(page);
});

test('what was learned shows, is used, and can be corrected', async ({ page }) => {
  await open(page, {}, buildMornings);
  await goTo(page, 'known');
  await expect(page.locator('.facts')).toContainText('Mornings');
  await expect(page.locator('.facts')).toContainText('Short');
  await expectNoSidewaysScroll(page);
  await openToday(page);
  await page.click('#step-train');
  await expect(page.locator('#next-step')).toContainText('Mornings usually work for you');
  await expect(page.locator('#size-mid')).toContainText('You usually finish this one');

  await goTo(page, 'known');
  await page.selectOption('#fact-time', 'evening');
  await page.selectOption('#fact-day', '0');
  await goTo(page, 'today');
  await page.click('#step-train');
  await expect(page.locator('#next-step')).toContainText('Evenings usually work for you');
  await expect(page.locator('#size-small')).toContainText('often your hardest day');
});

test('a two-week trial ends with a comparison and a choice', async ({ page }) => {
  await open(page, {}, buildMornings);
  await goTo(page, 'known');
  await page.click('#trial-small');
  await expect(page.locator('#trial-running')).toContainText('Day 1 of 14');
  await openToday(page);
  await page.click('#step-train');
  await expect(page.locator('#size-small')).toContainText('trying this for two weeks');

  await page.clock.setFixedTime(new Date('2026-06-28T09:00:00'));
  await page.reload();
  await openToday(page);
  await page.click('#trial-card');
  await expect(page.locator('#trial-result')).toContainText('can be chance');
  await page.locator('#trial-result .button--primary').click();
  expect(await getProfile(page)).toMatchObject({ size: 'small', trials: [{ id: 'small', isKept: true }] });
});

test('a shift worker with high blood pressure: nights move training, and a late shift keeps it short', async ({
  page,
}) => {
  await open(page, { name: 'Imran', health: ['bp'], check: { sym: 'no', bp: 'ok' }, agreed: '2026-01-01' });
  await goTo(page, 'week');
  await page.selectOption('#life-2026-06-14', 'night');
  await expect(page.locator('.week-days')).toContainText('It moves to your next free day');
  await expectNoSidewaysScroll(page);
  await openToday(page);
  await expect(page.locator('#step-train')).toHaveCount(0);
  await expect(page.locator('#step-cardio')).toHaveCount(0);
  await expect(page.locator('.today__links')).toContainText('Night shift today, so training waits');

  await goTo(page, 'week');
  await page.selectOption('#life-2026-06-14', 'late');
  await goTo(page, 'today');
  await page.click('#step-train');
  await expect(page.locator('#size-mid')).toContainText('Fits before a late shift');
  await expect(page.locator('#size-small')).toContainText('10 minutes');
});

test('fasting with type 2 diabetes sends people to their team', async ({ page }) => {
  await open(page, { health: ['t2'], check: { sym: 'no', meds: 'yes' }, agreed: '2026-01-01' });
  await goTo(page, 'week');
  await page.selectOption('#life-2026-06-14', 'fasting');
  await expect(page.locator('.week-days')).toContainText('diabetes team before you fast');
  await openToday(page);
  await expect(page.locator('#step-train')).toHaveCount(0);
});

test('a hard week brings a letter, and a yes makes the next one lighter', async ({ page }) => {
  await open(page, {}, (state, lib) => {
    const date = lib.addDays(lib.toDateKey(), -3);
    state.days[date] = { date, kept: { water: true, train: false }, reasons: { train: 'time' } };
    const yesterday = lib.addDays(lib.toDateKey(), -1);
    state.days[yesterday] = { date: yesterday, kept: { water: true } };
  });
  await openToday(page);
  await page.click('#letter-card');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dear Sara');
  await expect(page.locator('#main')).toContainText('no time came up most');
  await expectNoSidewaysScroll(page);
  await page.click('[data-action="letter:agree"]');
  await expect(page.locator('#letter-change')).toContainText('Agreed');
  await goTo(page, 'today');
  await expect(page.locator('#letter-card')).toHaveCount(0);

  await page.clock.setFixedTime(new Date('2026-06-15T09:00:00'));
  await page.reload();
  await openToday(page);
  await page.click('#step-train');
  await expect(page.locator('#size-small')).toContainText('What we agreed');
  await goTo(page, 'week');
  await expect(page.locator('#week-goal')).toContainText('0 of 2 training days');
  await expect(page.locator('#week-goal')).toContainText('lighter week');
});

test('the coach talks the way somebody chose, or hardly at all', async ({ page }) => {
  await open(page, {}, buildMornings);
  await goTo(page, 'known');
  await page.locator('label:has(#voice-facts)').click();
  await goTo(page, 'today');
  await expect(page.locator('.hero--today .lead')).toContainText('Streak: ');
  await openToday(page, 'good');
  await expect(page.locator('.hero--today .lead')).toHaveText('Noted.');
  await goTo(page, 'known');
  await page.click('#chat-quiet');
  await goTo(page, 'today');
  await expect(page.locator('.hero--today .lead')).toHaveCount(0);
  await expect(page.locator('#letter-card')).toHaveCount(0);
});
