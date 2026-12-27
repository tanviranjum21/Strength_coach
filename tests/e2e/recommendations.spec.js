import {
  completeSetup,
  expect,
  getSaved,
  goTo,
  openToday,
  openWithLog,
  startSetup,
  startWorkout,
  test,
} from './helpers.js';

const next = (page) => page.locator('[data-form=setup] .button--primary').click();
const PROFILE = {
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
  sex: 'm',
  age: 'a30',
  height: 178,
  eq: 'g',
  focus: 'both',
};
/** Runs in the page, so it cannot use anything from this file. */
const weigh = (data) => {
  data.weights['2026-01-01'] = { date: '2026-01-01', w: 80, unit: 'kg' };
};

test('somebody new is told exactly what to lift, and can change it with a tap', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { body: { weight: '80', cm: '178', sex: 'm' } });
  const { profile, weights } = await getSaved(page);
  expect(profile).toMatchObject({ height: 178, sex: 'm' });
  expect(profile.frame).toBeUndefined();
  expect(Object.values(weights)[0]).toMatchObject({ w: 80, unit: 'kg' });

  await startWorkout(page);
  const title = page.locator('.do-this__title');
  await expect(title).toContainText(/Do\s+\d sets of\s+\d+ reps with .*\d+ kg/);
  await expect(page.locator('.do-this')).toContainText(/About \d+ calories/);

  const weight = page.locator('#w-0-0');
  const before = Number(await weight.inputValue());
  expect(before).toBeGreaterThan(0);
  await page.click('#w-dial-0-more');
  expect(Number(await weight.inputValue())).toBeGreaterThan(before);
  await expect(page.locator('#w-dial-0-more')).toBeFocused();
  await page.click('#w-dial-0-less');
  await expect(weight).toHaveValue(String(before));

  // One tap ticks the set, because nothing is left to fill in.
  await page.locator('.set-row__tick').first().click();
  await expect(title).toContainText('Still to do: ');
});

test('height and weight can be typed in feet and stones, and switched', async ({ page }) => {
  await page.goto('/');
  await startSetup(page, { stopAt: 'body' });
  await page.fill('#body-cm', '17');
  await next(page);
  await expect(page.locator('#error-body')).toContainText('Check your height');
  await page.fill('#body-cm', '178');
  await page.fill('#body-now', '80');
  await page.locator('label:has(#body-st)').click();
  await expect(page.locator('#body-feet')).toHaveValue('5');
  await expect(page.locator('#body-inches')).toHaveValue('10');
  await expect(page.locator('#body-now')).toHaveValue('12');
  await next(page);
  await expect(page.locator('#step-feel')).toBeVisible();
});

test('without a body weight there is still a number, and a way to make it fit', async ({ page }) => {
  await openWithLog(page, { profile: { ...PROFILE, sex: undefined, height: undefined }, build: () => {} });
  await startWorkout(page);
  const weight = page.locator('#w-0-0');
  const guess = Number(await weight.inputValue());
  expect(guess).toBeGreaterThan(0);
  await expect(page.locator('.do-this')).toContainText(/About \d+ calories/);
  await page.click('text=Make it fit me');
  await page.fill('#body-now', '95');
  await page.fill('#body-cm', '190');
  await page.locator('label:has(#sex-m)').click();
  await page.click('[data-form=body] .button--primary');
  // Straight back in the workout, with the new weight.
  await expect(page.locator('.do-this')).toContainText('calories');
  expect(Number(await weight.inputValue())).toBeGreaterThan(guess);
});

test('cardio says what to do, how fast and what it uses', async ({ page }) => {
  await openWithLog(page, { profile: PROFILE, build: weigh });
  await openToday(page);
  await page.click('#step-cardio');
  const card = page.locator('#next-step');
  await expect(card.locator('h2')).toContainText('on the treadmill');
  await expect(page.locator('#cardio-speed')).toHaveText('5 km/h');
  await expect(card).toContainText('talk, but not sing');
  await expect(card).toContainText(/About \d+ calories/);
  await page.click('#cardio-speed-more');
  await expect(page.locator('#cardio-speed')).toHaveText('5.5 km/h');
  await page.selectOption('#cardio-step-type', 'Exercise bike');
  await expect(page.locator('#cardio-watts')).toHaveText('50 watts');
  await page.fill('#cardio-step-minutes', '30');
  await expect(card.locator('h2')).toHaveText('Cardio, 30 minutes on the exercise bike');
  await card.locator('.button--primary').click();
  await expect(page.locator('#toast')).toContainText(/About \d+ calories used/);
  const { cardio } = await getSaved(page);
  expect(Object.values(cardio)[0]).toMatchObject({ type: 'Exercise bike', min: 30, set: { watts: 50 } });
});

test('calories can be turned off everywhere', async ({ page }) => {
  await openWithLog(page, { profile: PROFILE, build: weigh });
  await goTo(page, 'body');
  await page.locator('#show-calories').uncheck();
  await page.click('[data-form=body] .button--primary');
  await openToday(page);
  await expect(page.locator('#calories-today')).toHaveCount(0);
  await page.click('#step-cardio');
  await expect(page.locator('#next-step')).toContainText('talk, but not sing');
  await expect(page.locator('#next-step')).not.toContainText('alories');
  await startWorkout(page);
  await expect(page.locator('.do-this')).not.toContainText('alories');
});

const getUsed = async (page) => Number(await page.locator('#calories-today b').textContent());

test('Today says what to lift, and adds up the calories of the day', async ({ page }) => {
  // No body weight, as for people from before it was asked.
  await openWithLog(page, { profile: PROFILE, build: () => {} });
  await openToday(page);
  await expect(page.locator('#calories-today')).toContainText('0 calories used today');
  await expect(page.locator('#calories-today')).toContainText('Add your weight');
  await page.click('#step-train');
  await expect(page.locator('#fold-todays-weights summary')).toContainText(/\d+ kg/);
  await page.click('#fold-todays-weights summary');
  await expect(page.locator('.todays-weights li').first()).toContainText(/\d sets of \d+, [\d.]+ kg/);

  await page.setViewportSize({ width: 320, height: 800 });
  const spills = await page.$$eval('.todays-weights b', (all) =>
    all.some((b) => b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).display !== 'inline'),
  );
  expect(spills).toBe(false);

  await startWorkout(page);
  const ticks = page.locator('.set-row__tick');
  await expect(ticks.first()).toBeVisible();
  for (let i = 0; i < (await ticks.count()); i++) await ticks.nth(i).click();
  await expect(page.locator('.do-this')).toContainText(/Done\. About \d+ calories used here/);
  await expect(page.locator('#workout-clock')).toContainText(/about \d+ calories/);
  await goTo(page, 'today');
  const lifted = await getUsed(page);
  expect(lifted).toBeGreaterThan(0);

  await page.click('[data-action="workout:resume"]');
  await page.click('[data-action="workout:finish"]');
  await page.click('[data-action="workout:finish-early"]');
  await goTo(page, 'today');
  await page.click('#step-cardio');
  await page.click('[data-form="cardio-step"] .button--primary');
  await expect.poll(() => getUsed(page)).toBeGreaterThan(lifted);

  const total = await getUsed(page);
  await goTo(page, 'progress');
  const progress = page.locator('#calories-progress');
  await expect(progress.locator('dd').first()).toHaveText(String(total));
  await expect(progress.locator('.calorie-bars li').last()).toContainText(`${total}`);
  await expect(progress.locator('.calorie-bars li').last()).toContainText('Today');
});

test('a workout left open in an older version gets its weights', async ({ page }) => {
  await openWithLog(page, {
    profile: PROFILE,
    build: (data, { toDateKey }) => {
      const sets = () => [1, 2].map(() => ({ w: null, r: 8, done: false }));
      const typed = [{ w: 12, r: 8, done: false }];
      data.weights['2026-01-01'] = { date: '2026-01-01', w: 80, unit: 'kg' };
      data.sessions.old = {
        id: 'old',
        date: toDateKey(),
        start: Date.now(),
        last: Date.now(),
        day: 0,
        days: 3,
        name: 'Full body A',
        unit: 'kg',
        status: 'active',
        note: '',
        ex: [
          { id: 'legp', effort: null, why: '', rest: 120, sets: sets() },
          { id: 'cpress', effort: null, why: '', rest: 120, sets: typed },
        ],
      };
    },
  });
  await goTo(page, 'today');
  await page.click('[data-action="workout:resume"]');
  await expect(page.locator('.do-this__title')).toContainText(/with \d+ kg/);
  const { sessions } = await getSaved(page);
  expect(sessions.old.ex[0].sets.every(({ w }) => w > 0)).toBe(true);
  expect(sessions.old.ex[1].sets[0].w).toBe(12);
});

test('yoga counts towards the calories, and Kegels do not', async ({ page }) => {
  const openWith = async (build) => {
    await openWithLog(page, { profile: { ...PROFILE, train: 'yoga' }, build });
    await openToday(page);
  };
  await openWith((data, { toDateKey }) => {
    data.practice = { a: { date: toDateKey(), at: 1, kind: 'pelvic', program: 'pelvic', min: 60 } };
  });
  expect(await getUsed(page)).toBe(0);
  await openWith((data, { toDateKey }) => {
    data.practice = { a: { date: toDateKey(), at: 1, kind: 'yoga', program: 'm-strong', min: 60 } };
  });
  expect(await getUsed(page)).toBeGreaterThan(50);
});

test('details that are missing are asked for where a workout starts', async ({ page }) => {
  const { sex: _sex, age: _age, height: _height, ...bare } = PROFILE;
  await openWithLog(page, { profile: bare, build: () => {} });
  await openToday(page);
  await goTo(page, 'check-in');
  const panel = page.locator('#missing-details');
  await expect(panel.locator('h2')).toHaveText('Add your weight, height, age and sex first');
  const target = page.locator('#check-in-result .exercise-row__target').first();
  const guess = await target.textContent();

  await panel.locator('.button--primary').click();
  await expect(page.locator('#error-details')).toContainText('Fill in what you can');
  await page.fill('#body-now', '95');
  await panel.locator('label:has(#body-st)').click();
  await expect(page.locator('#body-now')).toHaveValue('14');
  await panel.locator('.button--primary').click();

  // Only what is still missing stays, and the workout below has changed already.
  await expect(panel.locator('h2')).toHaveText('Add your height, age and sex first');
  await expect(page.locator('#body-now')).toHaveCount(0);
  await expect(target).not.toHaveText(guess);
  await page.fill('#body-feet', '6');
  await panel.locator('label:has(#age-a30)').click();
  await panel.locator('label:has(#sex-x)').click();
  await panel.locator('.button--primary').click();
  await expect(panel).toHaveCount(0);
  const { profile } = await getSaved(page);
  expect(profile).toMatchObject({ height: 183, age: 'a30', sex: 'x', body: 'st' });
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('.do-this')).toBeVisible();
});

test('missing details can wait until tomorrow, and never stop a workout', async ({ page }) => {
  await openWithLog(page, { profile: { ...PROFILE, height: undefined }, build: weigh });
  await openToday(page);
  await goTo(page, 'check-in');
  await expect(page.locator('#details-title')).toHaveText('Add your height first');
  await page.click('#details-later');
  await expect(page.locator('#missing-details')).toHaveCount(0);
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('.do-this')).toBeVisible();
});
