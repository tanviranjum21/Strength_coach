import {
  choose,
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openToday,
  openWithLog,
  test,
} from './helpers.js';

const form = (page) => page.locator('[data-form=reading]').first();
const saveReading = (page) => form(page).getByRole('button', { name: 'Save reading' }).click();

async function logPressure(page, sys, dia) {
  await form(page).locator('[name=sys]').fill(String(sys));
  await form(page).locator('[name=dia]').fill(String(dia));
  await saveReading(page);
}

test('a high blood pressure reading closes workouts until a lower one', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await goTo(page, 'health');
  await logPressure(page, 80, 120);
  await expect(form(page).locator('.form-error')).toContainText('the higher one first');
  await logPressure(page, 165, 95);
  await expect(form(page).locator('.form-error')).toContainText('Tick the box to agree');
  expect((await getSaved(page)).readings).toEqual({});
  await page.check('[name=agree]');
  await saveReading(page);
  await expect(page.getByRole('heading', { name: 'No lifting for now' })).toBeVisible();
  expect((await getSaved(page)).profile).toMatchObject({ hold: true, check: { bp: 'high' } });

  await goTo(page, 'today');
  await expect(page.locator('[data-action="workout:start"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'Log a new reading' }).click();
  await expect(page.locator('[name=agree]')).toHaveCount(0);
  await logPressure(page, 138, 85);
  await expect(page.getByRole('heading', { name: 'Fine to train' })).toBeVisible();
  await openToday(page);
  await page.click('#step-train');
  await expect(page.locator('[data-action="workout:start"]')).toBeVisible();
});

test('a normal reading does not overrule another reason to wait', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { answers: { sym: 'yes' } });
  await goTo(page, 'health');
  await page.check('[name=agree]');
  await logPressure(page, 120, 80);
  await expect(page.locator('.reading-advice')).toContainText('still waiting for something else');
  await expect(page.locator('#main')).not.toContainText('Fine to train');
  expect((await getSaved(page)).profile.hold).toBe(true);
});

test('undo takes back a mistyped reading and its effect', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await goTo(page, 'health');
  await page.check('[name=agree]');
  await logPressure(page, 182, 95);
  await expect(page.locator('.reading-advice')).toContainText('call 999');
  await page.locator('#toast button').click();
  await expect(page.locator('.reading-advice')).toHaveCount(0);
  const { profile, readings } = await getSaved(page);
  expect(readings).toEqual({});
  expect(profile.hold).toBe(false);
});

test('blood sugar in the check-in can stop, ease or allow a workout', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { health: ['t2'], answers: { sym: 'no', meds: 'yes' } });
  await page.click('[data-action="workout:start"]');
  const log = async (value) => {
    await page.locator('.check-in__reading summary').click();
    await page.fill('#reading-v', value);
    if (await page.locator('[name=agree]').count()) await page.check('[name=agree]');
    await saveReading(page);
  };
  await log('3.5');
  await expect(form(page).locator('.form-error')).toContainText('Choose the unit');
  await choose(page, 'unit', 'mg');
  await saveReading(page);
  await expect(form(page).locator('.form-error')).toContainText('looks like mmol/L');
  await choose(page, 'unit', 'mmol');
  await saveReading(page);
  await expect(page.getByRole('heading', { name: 'Treat this first' })).toBeVisible();
  await expect(page.locator('[data-action="check-in:start"]')).toHaveCount(0);
  await choose(page, 'time', 20);
  await expect(page.locator('[data-action="check-in:start"]')).toHaveCount(0);

  await log('14,5');
  await expect(page.locator('#check-in-result')).toContainText('while your blood sugar is high');
  await expect(page.locator('#time-20')).toBeChecked();
  await log('6.2');
  await expect(page.locator('#check-in-result')).not.toContainText('blood sugar is high');
  await page.click('[data-action="check-in:start"]');
  await expect(page.locator('.exercise-card').first()).toBeVisible();
});

/** Six weeks of readings and workouts. Runs inside the page. */
function buildReadings(state, lib) {
  const today = lib.toDateKey();
  state.readings = {};
  for (let i = 0; i < 12; i++) {
    const date = lib.addDays(today, -40 + i * 3);
    const at = lib.parseDateKey(date).getTime();
    state.readings[date] = { type: 'bp', date, at, sys: 150 - i, dia: 92 - i };
    if (i % 2) {
      state.sessions[date] = {
        id: date,
        date,
        start: at,
        last: at,
        day: 0,
        days: 3,
        name: 'Full body A',
        unit: 'kg',
        status: 'done',
        ex: [],
      };
    }
  }
}
const profile = {
  level: 'some',
  days: 3,
  eq: 'g',
  focus: 'both',
  unit: 'kg',
  sore: [],
  health: ['bp'],
  check: { sym: 'no', bp: 'ok' },
  swaps: {},
  since: 'x',
  readingsAgreed: '2026-01-01',
};

test('shows readings beside training, and deletes them all', async ({ page }) => {
  await openWithLog(page, { profile, build: buildReadings });
  await goTo(page, 'health');
  await expect(page.locator('#reading-chart polyline')).toHaveCount(2);
  await expect(page.locator('.chart__workout')).toHaveCount(6);
  await expect(page.locator('#main')).toContainText('Your first 5 days averaged 148/90');
  await expect(page.locator('#main')).toContainText('141/83 mmHg');
  await expectNoSidewaysScroll(page);
  await page.getByText('Stop keeping my readings').click();
  await page.click('[data-action="health:delete-all"]');
  await expect(page.locator('#reading-chart')).toHaveCount(0);
  const saved = await getSaved(page);
  expect(saved.readings).toEqual({});
  expect(saved.profile.readingsAgreed).toBe(null);
});
