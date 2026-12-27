import {
  closeFinish,
  finishEarly,
  choose,
  completeSetup,
  expect,
  getSaved,
  goTo,
  openRow,
  openToday,
  openWithLog,
  startWorkout,
  test,
} from './helpers.js';

const profile = {
  level: 'some',
  days: 3,
  eq: 'g',
  focus: 'both',
  unit: 'kg',
  sore: [],
  swaps: {},
  since: 'x',
};

/** A month of steady training. Runs inside the page. */
function buildMonth(state, lib) {
  const today = lib.toDateKey();
  const week = lib.buildWeek(state.profile);
  for (let i = 0; i < 12; i++) {
    const date = lib.addDays(today, -2 - Math.round(i * 2.4));
    const day = 2 - (i % 3);
    const start = lib.parseDateKey(date).getTime();
    const ex = week[day].slots.map((slot) => {
      const exercise = lib.EXERCISE_BY_ID[slot.ex];
      const set = { w: exercise.load ? 70 - i * 2 : null, r: exercise.reps[1], done: true };
      return { id: slot.ex, key: slot.key, sets: [set, set, set] };
    });
    state.sessions[date] = {
      id: date,
      date,
      start,
      last: start,
      day,
      days: 3,
      name: week[day].name,
      unit: 'kg',
      status: 'done',
      ex,
    };
  }
  for (const ago of [30, 12, 9]) {
    const date = lib.addDays(today, -ago);
    state.weights[date] = { date, w: 75 - ago * 0.05, unit: 'kg' };
  }
}

test('logs a workout, with rest timer, summary and undo', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { name: 'Mia', weight: '70' });
  await startWorkout(page);
  const firstTick = page.locator('#exercise-0 [data-action="workout:tick"]').first();
  await page.fill('#w-0-0', '');
  await firstTick.click();
  await expect(page.locator('#toast')).toContainText('Enter the weight first');
  await page.fill('#w-0-0', '40');
  await expect(page.locator('#w-0-1')).toHaveValue('40');
  await firstTick.click();
  await expect(firstTick).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#rest')).toContainText('1:5');

  await page.reload();
  await expect(page.locator('#w-0-0')).toHaveValue('40');
  await page.click('[data-action="workout:finish"]');
  await finishEarly(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('done');
  await expect(page.locator('#rest')).toBeHidden();
  await closeFinish(page);
  await page.click('[data-action="go:today"]');
  await openToday(page);
  await expect(page.locator('#step-train')).toHaveAttribute('data-status', 'open');

  await goTo(page, 'progress');
  await page.click('#progress-tab-log');
  await page.locator('.list details', { hasText: 'Full body A' }).locator('summary').click();
  await page.locator('[data-action="progress:delete"][data-key^="sessions"]').click();
  await expect(page.getByText('No workouts yet.')).toBeVisible();
  await page.locator('#toast button').click();
  await expect(page.getByText('No workouts yet.')).toHaveCount(0);
});

test('swapping an exercise changes the workout and the plan', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await startWorkout(page);
  await page.click('#rail-1');
  await page.click('#problem-hard-1');
  const other = page.locator('#dialog [data-action="change:use"]').first();
  const name = await other.getAttribute('data-value');
  await other.click();
  const { profile: saved, sessions } = await getSaved(page);
  expect(Object.values(saved.swaps)).toEqual([name]);
  expect(Object.values(sessions)[0].ex[1].id).toBe(name);
});

test('protein, cardio and weight can be logged and undone', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { weight: '70' });
  await goTo(page, 'log');
  await page.click('#habit-protein');
  await page.click('#habit-protein-30');
  await expect(page.locator('#habit-panel')).toContainText('30 of 110 g today');
  await openRow(page, 'cardio-log');
  await page.fill('#cardio-minutes', '20');
  await page.locator('#cardio button').click();
  await expect(page.locator('#fold-cardio-log summary')).toContainText('20 of');
  await page.locator('#toast button').click();
  await expect(page.locator('#fold-cardio-log summary')).toContainText('0 of');
  await openRow(page, 'weight-log');
  await page.fill('#body-weight', '71,5');
  await page.locator('#weight button').click();
  await expect(page.locator('#body-weight')).toHaveAttribute('placeholder', 'Last 71.5 kg');
});

test('the profile shows gains, and a name survives a change of setup', async ({ page }) => {
  await openWithLog(page, { profile: { ...profile, train: 'lift' }, build: buildMonth });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hey there');
  await goTo(page, 'profile');
  await openRow(page, 'details');
  await page.fill('#name', 'Mia');
  await page.locator('[data-form=name] button').click();
  await expect(page.locator('#main')).toContainText('Mia');

  await goTo(page, 'today');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hey Mia');
  await goTo(page, 'profile');
  await expect(page.locator('.gain')).toHaveCount(4);
  await expect(page.locator('.step').first()).toBeVisible();
  await goTo(page, 'progress');
  await expect(page.locator('#lift-chart polyline')).toBeVisible();
  await page.click('#progress-tab-body');
  await expect(page.locator('#weight-chart polyline')).toBeVisible();

  await goTo(page, 'setup');
  await choose(page, 'sym', 'no');
  await page.locator('[data-form=setup] .button--primary').click();
  await expect(page).toHaveURL(/#plan/);
  expect((await getSaved(page)).profile.name).toBe('Mia');
});

test('finished days drive the streak', async ({ page }) => {
  await openWithLog(page, {
    profile: { ...profile, name: 'Mia' },
    build: (state, lib) => {
      for (let ago = 1; ago <= 12; ago++) {
        const date = lib.addDays(lib.toDateKey(), -ago);
        state.days[date] = { date, kept: { water: true }, full: true };
      }
    },
  });
  await expect(page.locator('.streak-chip .figure')).toHaveText('12');
  await page.click('.streak-chip');
  await page.click('[data-action="streak:choose-days"]');
  await page.fill('#reminder-time', '07:30');
  await page.locator('[data-form=reminders] .button--primary').click();
  await expect(page.locator('#toast')).toContainText('Saved');
  await goTo(page, 'today');
  await expect(page.locator('.streak-chip .figure')).toHaveText('12');
});

test('a ticked set is only undone on purpose', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await startWorkout(page);
  await page.fill('#w-0-0', '40');
  const tick = page.locator('.exercise-card .set-row__tick').first();
  const dialog = page.locator('#dialog');
  await tick.click();
  await expect(page.locator('#rest')).toBeVisible();

  await tick.click();
  await expect(dialog).toContainText('Set 1 is already done');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(tick).toHaveAttribute('aria-pressed', 'true');

  await tick.click();
  await dialog.getByText('I have not finished the reps').click();
  await expect(tick).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#r-0-0')).toBeFocused();
  await expect(page.locator('#rest')).toBeHidden();

  await tick.click();
  await tick.click();
  await dialog.getByText('I ticked it by mistake').click();
  await expect(tick).toHaveAttribute('aria-pressed', 'false');
  await expect(tick).toBeFocused();
  await expect(page.locator('#w-0-0')).toHaveValue('40');
});

test('finishing an exercise loads a plate and leads to the next one', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await startWorkout(page);
  await expect(page.locator('.avoid__line')).toHaveCount(3);
  await page.fill('#w-0-0', '40');
  const ticks = page.locator('.exercise-card .set-row__tick');
  for (let i = 0; i < (await ticks.count()); i++) await ticks.nth(i).click();
  await expect(page.locator('#workout-bar svg')).toHaveAccessibleName('Barbell with 1 of 5 plates loaded');
  await page
    .locator('.exercise-card')
    .getByRole('button', { name: /^Next:/ })
    .click();
  await expect(page.locator('#exercise-1')).toBeVisible();
  await expect(page.locator('#rail-1')).toHaveAttribute('aria-current', 'step');
  await page.reload();
  await expect(page.locator('#exercise-1')).toBeVisible();
});

test('a new best is called out as it happens', async ({ page }) => {
  await openWithLog(page, { profile: { ...profile, name: 'Mia' }, build: buildMonth });
  await startWorkout(page);
  await page.fill('.set-row input', '150');
  await page.locator('.set-row__tick').first().click();
  await expect(page.locator('.new-best')).toContainText('New personal best: 150 kg');
});

test('daily habits share one log and fill their plates', async ({ page }) => {
  await openWithLog(page, { profile: { ...profile, name: 'Mia' }, build: buildMonth });
  await goTo(page, 'log');
  await page.click('#habit-veg');
  for (let i = 0; i < 5; i++) await page.click('#habit-veg-1');
  await expect(page.locator('#habit-veg')).toHaveClass(/is-done/);
  await page.click('#habit-sleep');
  await page.click('#habit-sleep-8');
  const [day] = Object.values((await getSaved(page)).days);
  expect(day).toMatchObject({ veg: 5, sleep: 8 });
  await openRow(page, 'cardio-log');
  await page.fill('#cardio-minutes', '15');
  await page.check('#cardio-hard');
  await page.locator('#cardio .button').click();
  await expect(page.locator('#habit-move')).toHaveAccessibleName('Move: 30 of 22 min');
});

test('never suggests hard effort to somebody on a gentle plan', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { health: ['bp'], answers: { sym: 'no', bp: 'ok' } });
  for (let day = 1; day <= 7; day++) {
    await page.clock.setFixedTime(new Date(2027, 0, day, 12));
    await goTo(page, 'plan');
    await expect(page.locator('.plan-slot').first()).toBeVisible();
    await goTo(page, 'log');
    const move = page.locator('#habit-move');
    if ((await move.getAttribute('aria-pressed')) === 'false') await move.click();
    await expect(page.locator('#habit-panel')).not.toContainText(/hard|parkrun|5K|five-a-side/i);
  }
});

test('a message stays on the screen it belongs to, and never covers the next one', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { weight: '75' });
  await goTo(page, 'log');
  await openRow(page, 'weight-log');
  await page.fill('#body-weight', '74');
  await page.click('#weight .button');
  await expect(page.locator('#toast')).toContainText('Weight saved');
  await goTo(page, 'today');
  await expect(page.locator('#toast')).toBeHidden();

  // A message about what just happened comes along to the screen that opens.
  await startWorkout(page);
  await page.click('[data-action="workout:discard"]');
  await expect(page.locator('.hero--today')).toBeVisible();
  await expect(page.locator('#toast')).toContainText('Workout deleted');
});
