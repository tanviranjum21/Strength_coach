import { choose, completeSetup, expect, getSaved, goTo, openWithLog, test } from './helpers.js';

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
  await page.click('[data-action="workout:start"]');
  const firstTick = page.locator('#exercise-0 [data-action="workout:tick"]').first();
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
  await expect(page.getByRole('heading', { level: 1 })).toContainText('done');
  await expect(page.locator('#rest')).toBeHidden();
  await page.click('[data-action="go:today"]');
  await expect(page.locator('.hero')).toContainText('You are done for today');

  await goTo(page, 'progress');
  await page.locator('details', { hasText: 'Full body A' }).locator('summary').click();
  await page.locator('[data-action="progress:delete"][data-key^="sessions"]').click();
  await expect(page.getByText('No workouts yet.')).toBeVisible();
  await page.locator('#toast button').click();
  await expect(page.getByText('No workouts yet.')).toHaveCount(0);
});

test('swapping an exercise changes the workout and the plan', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await page.click('[data-action="workout:start"]');
  await page.locator('#exercise-1 summary').click();
  const [name] = await page.selectOption('#swap-1', { index: 1 });
  const { profile: saved, sessions } = await getSaved(page);
  expect(Object.values(saved.swaps)).toEqual([name]);
  expect(Object.values(sessions)[0].ex[1].id).toBe(name);
});

test('protein, cardio and weight can be logged and undone', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { weight: '70' });
  await goTo(page, 'today');
  await page.click('[data-action="today:protein"][data-value="30"]');
  await expect(page.locator('#protein')).toContainText('30 g');
  await page.fill('#cardio-minutes', '20');
  await page.locator('#cardio button').click();
  await expect(page.getByText('20 min', { exact: true })).toBeVisible();
  await page.locator('#toast button').click();
  await expect(page.getByText('0 min', { exact: true })).toBeVisible();
  await page.fill('#body-weight', '71,5');
  await page.locator('#weight button').click();
  await expect(page.locator('#body-weight')).toHaveAttribute('placeholder', 'Last 71.5 kg');
});

test('the profile shows gains, and a name survives a change of setup', async ({ page }) => {
  await openWithLog(page, { profile, build: buildMonth });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hey there');
  await page.fill('#name', 'Mia');
  await page.locator('[data-form=name] button').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hey Mia');

  await goTo(page, 'profile');
  await expect(page.locator('.gain')).toHaveCount(4);
  await expect(page.locator('.step').first()).toBeVisible();
  await goTo(page, 'progress');
  await expect(page.locator('#lift-chart polyline')).toBeVisible();
  await expect(page.locator('#weight-chart polyline')).toBeVisible();

  await goTo(page, 'setup');
  await choose(page, 'sym', 'no');
  await page.locator('[data-form=setup] .button--primary').click();
  await expect(page).toHaveURL(/#plan/);
  expect((await getSaved(page)).profile.name).toBe('Mia');
});

test('workout days drive the streak', async ({ page }) => {
  await openWithLog(page, { profile: { ...profile, name: 'Mia' }, build: buildMonth });
  await expect(page.locator('.streak .figure')).toHaveText('12');
  await page.click('[data-action="streak:choose-days"]');
  await page.fill('#reminder-time', '07:30');
  await page.locator('[data-form=reminders] .button--primary').click();
  await expect(page.locator('.streak')).toContainText('07:30');
  await expect(page.locator('.streak .figure')).toHaveText('12');
});
