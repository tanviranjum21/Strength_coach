/** The reward after a workout, cardio and a whole day. */
import {
  expect,
  expectNoSidewaysScroll,
  getSaved,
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
const weigh = (state) => {
  state.weights['2026-01-01'] = { date: '2026-01-01', w: 70, unit: 'kg' };
};
/** The same workout, one week ago, with one rep less in every set. */
const trainedBefore = (state, lib) => {
  state.weights['2026-01-01'] = { date: '2026-01-01', w: 70, unit: 'kg' };
  const date = lib.addDays(lib.toDateKey(), -7);
  const start = lib.parseDateKey(date).getTime();
  const week = lib.buildWeek(state.profile);
  state.sessions[date] = {
    id: date,
    date,
    start,
    last: start,
    day: 2,
    days: 3,
    name: week[2].name,
    unit: 'kg',
    status: 'done',
    ex: week
      .flatMap(({ slots }) => slots)
      .filter(({ ex }, i, all) => all.findIndex((slot) => slot.ex === ex) === i)
      .map(({ ex, key, sets }) => ({
        id: ex,
        key,
        sets: Array.from({ length: sets }, () => ({
          w: lib.EXERCISE_BY_ID[ex].load ? 20 : null,
          r: lib.EXERCISE_BY_ID[ex].reps[0],
          done: true,
        })),
      })),
  };
};

async function train(page, build = weigh) {
  await openWithLog(page, { profile, build });
  await openToday(page);
  await startWorkout(page);
  await tickEverything(page);
}

async function tickEverything(page) {
  await expect(page.locator('.exercise-card')).toBeVisible();
  const count = await page.locator('[id^="rail-"]').count();
  for (let i = 0; i < count; i++) {
    await page.click(`#rail-${i}`);
    const ticks = page.locator('.set-row__tick');
    for (let j = 0; j < (await ticks.count()); j++) await ticks.nth(j).click();
  }
}
const heading = (page) => page.locator('.finish h2');
const next = (page) => page.click('#finish-next');

test('a finished workout says what you did, which muscles you worked and what went up', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await train(page, trainedBefore);
  await page.click('#dialog [data-action="workout:finish"]');
  await expect(heading(page)).toHaveText('Workout complete!');
  await expect(page.locator('.finish__plates')).toContainText('13/13');
  await expect(page.locator('.finish__plates')).toContainText('kg lifted');
  await expect(page.locator('.finish__plates')).toContainText('calories');
  await expectNoSidewaysScroll(page);

  await next(page);
  await expect(heading(page)).toHaveText(/You worked \d+ muscle groups/);
  await expect(page.locator('.body-map')).toHaveAttribute('aria-label', /quads/);
  await expect(page.locator('.body-map [data-state="main"]').first()).toBeVisible();
  await expect(page.locator('.finish__muscles')).toContainText('Quads');
  await expectNoSidewaysScroll(page);

  await next(page);
  await expect(heading(page)).toHaveText('You got stronger');
  await expect(page.locator('.finish__gains')).toContainText('New best');
  await expect(page.locator('.finish')).toContainText('Workout 1 of 3 this week');
  await expect(page.locator('.finish')).toContainText('Next milestone');
  await expect(page.locator('#finish-next')).toContainText('Next: ');
  await expectNoSidewaysScroll(page);
  await next(page);
  await expect(page.locator('#dialog')).toBeHidden();
  await page.reload();
  await expect(page.locator('#next-step')).toBeVisible();
  await expect(page.locator('.finish')).toHaveCount(0);
});

test('a first workout promises nothing, and every set can still be seen', async ({ page }) => {
  await train(page);
  await page.click('#dialog [data-action="workout:finish"]');
  await next(page);
  await next(page);
  await expect(heading(page)).toHaveText('Your progress');
  await expect(page.locator('.finish')).toContainText('You have a starting point for 5 exercises');
  await expect(page.locator('.finish')).toContainText('New milestone: 1 workout');
  await page.click('[data-action="finish:close"]');
  await expect(page.locator('#dialog')).toBeHidden();
  await expect(page.locator('#summary-week')).toContainText('workout 1 of 3');
});

test('the reward waits when the app is closed before it was seen', async ({ page }) => {
  await train(page);
  await page.click('#dialog [data-action="workout:to-cardio"]');
  await expect(page.locator('#cardio-start')).toBeVisible();
  await page.goto('/');
  await expect(heading(page)).toHaveText('Workout complete!');
});

test('cardio on its own gets its own reward', async ({ page }) => {
  await openWithLog(page, { profile, build: weigh });
  await openToday(page);
  await page.click('#step-cardio');
  await page.click('#cardio-done');
  await expect(heading(page)).toHaveText('Cardio done!');
  await expect(page.locator('.finish__plates li').first()).toHaveText(/10\s*minutes/);
  await expect(page.locator('#finish-next')).toContainText('Next: ');
  await next(page);
  await expect(page.locator('#dialog')).toBeHidden();
  expect(Object.values((await getSaved(page)).cardio)).toHaveLength(1);
});

test('the last habit of the day finishes it, with the streak', async ({ page }) => {
  await openWithLog(page, {
    profile: { ...profile, train: 'none', eq: 'n', celebrated: 1 },
    build: (state, lib) => {
      for (const ago of [1, 2, 3]) {
        const date = lib.addDays(lib.toDateKey(), -ago);
        state.days[date] = { date, full: true, kept: { water: true } };
      }
      state.cardio.walk = { date: lib.mondayOf(lib.toDateKey()), type: 'Walk', min: 150, hard: false };
    },
  });
  await openToday(page);
  await page.locator('[data-action="step:keep"]').first().click();
  await expect(heading(page)).toHaveText(/Day finished!/);
  await expect(page.locator('.finish__plates')).toContainText(/4\s*days in a row/);
  await page.getByRole('button', { name: 'Done for today' }).click();
  await expect(page.locator('#dialog')).toBeHidden();
  await expect(page.locator('#next-step')).toContainText('Day finished');
});

test('when cardio ends a day that earns a badge, both are shown, one after the other', async ({ page }) => {
  await openWithLog(page, {
    profile: { ...profile, celebrated: 1 },
    build: (state, lib) => {
      for (const ago of [1, 2]) {
        const date = lib.addDays(lib.toDateKey(), -ago);
        state.days[date] = { date, full: true, kept: { water: true } };
      }
    },
  });
  await openToday(page);
  await page.click('#step-water');
  await page.click('[data-action="step:keep"]');
  await startWorkout(page);
  await tickEverything(page);
  await page.click('#dialog [data-action="workout:finish"]');
  for (let i = 0; i < 3; i++) await next(page);
  await page.click('#cardio-done');
  await expect(heading(page)).toHaveText('Cardio done!');
  await expect(page.locator('.finish')).toContainText('Day finished. That is 3 days in a row');
  await next(page);
  await expect(page.locator('#dialog .badge')).toBeVisible();
  await page.getByRole('button', { name: 'Carry on' }).click();
  await expect(page.locator('#dialog')).toBeHidden();
});
