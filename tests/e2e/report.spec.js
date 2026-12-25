import {
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  goTo,
  openWithLog,
  test,
  openRow,
} from './helpers.js';

/** The fullest report anybody could have. Runs inside the page. */
function buildFullLog(state, lib) {
  const today = lib.toDateKey();
  const week = lib.buildWeek(state.profile);
  state.readings = {};
  for (let i = 0; i < 80; i++) {
    const date = lib.addDays(today, -79 + i);
    const at = lib.parseDateKey(date).getTime();
    state.readings[`p${i}`] = {
      type: 'bp',
      date,
      at,
      sys: 162 - Math.round(i / 4),
      dia: 95 - Math.round(i / 8),
    };
    const when = ['fasting', 'after', 'other'][i % 3];
    state.readings[`s${i}`] = { type: 'glu', date, at: at + 1, v: 110 + (i % 40), unit: 'mg', when };
    state.weights[date] = { date, w: 90 - i / 20, unit: 'kg' };
    if (i % 3) continue;
    const day = (i / 3) % 3;
    const ex = week[day].slots.map(({ ex: id, key }) => {
      const set = { w: lib.EXERCISE_BY_ID[id].load ? 20 + i : null, r: 12, done: true };
      return { id, key, sets: [set, set] };
    });
    state.sessions[date] = {
      id: date,
      date,
      start: at,
      last: at + 45 * 60_000,
      day,
      days: 3,
      name: week[day].name,
      unit: 'kg',
      status: 'done',
      ex,
      checkIn: { time: 'full', place: 'g', sore: ['knee', 'back', 'shoulder', 'legs', 'upper'], feel: 'ok' },
    };
  }
}
const profile = {
  name: 'Mia',
  level: 'some',
  days: 3,
  eq: 'g',
  focus: 'both',
  unit: 'kg',
  sore: [],
  health: ['pre', 't2', 'bp', 'chol', 'heart'],
  check: { sym: 'yes', heart: 'yes', bp: 'ok', meds: 'yes' },
  hold: true,
  swaps: {},
  since: 'x',
  readingsAgreed: 'x',
};

const countPages = async (page, format) =>
  (await page.pdf({ format, preferCSSPageSize: false })).toString('latin1').match(/\/Type\s*\/Page\b/g)
    .length;

test('even the fullest report prints on one page, on A4 and Letter', async ({ page }) => {
  await openWithLog(page, { profile, build: buildFullLog });
  await goTo(page, 'report');
  const report = page.locator('#report');
  await expect(report).toContainText('summary for Mia');
  await expect(report).toContainText('Reported chest pain');
  await expect(report.locator('polyline')).toHaveCount(4);
  await page.fill('#report-question-text', 'Can I lift heavier now? <b>And</b> is running fine? '.repeat(8));
  await expect(page.locator('.report__questions')).toContainText('<b>And</b>');
  await expectNoSidewaysScroll(page);
  expect(await countPages(page, 'A4')).toBe(1);
  expect(await countPages(page, 'Letter')).toBe(1);

  await page.check('#report-all');
  await expect(page.locator('.report__readings li')).toHaveCount(160);
  expect(await countPages(page, 'A4')).toBeGreaterThan(1);

  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('[data-action="report:print"]')).toBeHidden();
  await expect(report).toBeVisible();
});

test('says what to do when there is nothing to report, and prints with a useful name', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await goTo(page, 'report');
  await expect(page.getByText('Nothing logged in this time yet')).toBeVisible();
  await expect(page.locator('[data-action="report:print"]')).toHaveCount(0);

  await goTo(page, 'today');
  await openRow(page, 'cardio-log');
  await page.fill('#cardio-minutes', '20');
  await page.locator('#cardio button').click();
  await goTo(page, 'report');
  await page.evaluate(() => (window.print = () => (window.printedAs = document.title)));
  await page.click('[data-action="report:print"]');
  expect(await page.evaluate(() => window.printedAs)).toMatch(/^Strength Coach report \d{4}-\d\d-\d\d$/);
  await expect(page).toHaveTitle(/^(?!Strength Coach report)/);
});
