import { expect, expectNoSidewaysScroll, getSaved, goTo, openWithLog, test } from './helpers.js';

const card = (page) => page.locator('#next-step');
const PROFILE = {
  name: 'Mia',
  why: 'strong',
  habits: ['water'],
  habitsFrom: '2026-01-01',
  train: 'lift',
  level: 'new',
  days: 3,
  eq: 'b',
  focus: 'both',
  unit: 'kg',
  sore: [],
  health: [],
  check: { sym: 'no' },
  swaps: {},
  since: '2026-01-01',
};

/** Four of ten sets ticked, and the last one 40 minutes ago. */
const leaveHalfway = (state, lib) => {
  const date = lib.toDateKey();
  const last = Date.now() - 40 * 60_000;
  const sets = (done) => Array.from({ length: 5 }, (_, i) => ({ w: null, r: 8, done: i < done }));
  state.sessions.half = {
    ...{ id: 'half', date, start: last - 900_000, last, day: 0, days: 3, name: 'Full body A' },
    ...{ unit: 'kg', status: 'active', deload: false, note: '' },
    checkIn: { time: 'full', feel: 'ok', place: 'b', sore: [] },
    ex: [
      { id: 'pushup', sets: sets(4) },
      { id: 'bsquat', sets: sets(0) },
    ],
  };
  state.days[date] = { date, mood: 'ok', kept: { water: true } };
};
const buildOnly = (extra) => `(state, lib) => {
  (${leaveHalfway})(state, lib);
  const byPattern = Object.values(lib.EXERCISE_BY_ID).filter(({ equipment, timed }) => equipment === 'b' && !timed);
  state.sessions.half.ex.forEach((entry, i) => (entry.id = byPattern[i].id));
  ${extra}
}`;

async function open(page, extra = '') {
  // The same time of day each time, as extra time ends at midnight.
  await page.clock.install({ time: new Date('2027-06-16T18:00:00') });
  await openWithLog(page, { profile: PROFILE, build: buildOnly(extra) });
}
const read = async (page) => {
  const { sessions, days } = await getSaved(page);
  return { session: sessions.half, day: days['2027-06-16'] };
};
const streak = (page) => page.locator('.streak-chip .figure');

test('asks if everything is alright, and gives more time', async ({ page }) => {
  await open(page);
  await expect(card(page)).toContainText('Everything alright, Mia?');
  await expect(card(page)).toContainText('You did 4 of 10 sets of Full body A');
  await expect(card(page)).toContainText('999');
  await expectNoSidewaysScroll(page);
  await page.click('#pause-time');
  await expect(card(page)).toContainText('Take your time');
  await expect(page.locator('#pause-time')).toHaveCount(0);
  expect((await read(page)).session.later).toBeGreaterThan(Date.parse('2027-06-16T18:59:00'));
  await page.click('[data-action="workout:resume"]');
  await expect(page.locator('#exercise-0')).toBeVisible();
});

test('a break saves the sets, leaves the day open and can be taken back', async ({ page }) => {
  await open(page);
  await page.click('#pause-break');
  await expect(card(page)).toContainText('Cardio');
  expect(await read(page)).toMatchObject({
    session: { status: 'done' },
    day: { pause: 'break', kept: { train: false } },
  });
  await page.click('[data-form="cardio-step"] .button--primary');
  await expect(card(page)).toContainText('Enjoy your break');
  await expect(streak(page)).toHaveText('0');
  await page.click('#workout-reopen');
  await expect(page.locator('#exercise-0')).toBeVisible();
  const { session, day } = await read(page);
  expect(session.status).toBe('active');
  expect(day.pause).toBeUndefined();
});

test('the rest moves to another day, and today counts without it', async ({ page }) => {
  await open(page);
  await page.click('#pause-move');
  await expect(card(page).locator('.tap-list button')).toHaveCount(4);
  await expectNoSidewaysScroll(page);
  await page.click('#pause-day-2027-06-18');
  await expect(page.locator('#moved-away')).toContainText('Full body A waits for you on Fri');
  await expect(page.locator('#step-train')).toHaveCount(0);
  await expect(page.locator('#cardio-step-minutes')).toHaveValue('10');
  await page.click('[data-form="cardio-step"] .button--primary');
  await expect(card(page)).toContainText('Day finished');
  await expect(streak(page)).toHaveText('1');
  await goTo(page, 'week');
  await expect(page.locator('.week-days')).toContainText('You finish Full body A on this day');

  await page.clock.setFixedTime(new Date('2027-06-18T18:00:00'));
  await page.goto('/');
  await page.click('#mood-choose-ok');
  await page.click('#step-train');
  await expect(card(page)).toContainText('Today you finish Full body A');
  await expect(card(page)).toContainText('Another 4 sets and it counts');
  await page.click('#workout-reopen');
  await expect(page.locator('.rail')).toContainText('4 of 5 sets');
  const { session } = await read(page);
  expect(session).toMatchObject({ status: 'active', date: '2027-06-18', moves: 1 });

  // The second time it stays on the list, or it would never get done.
  await goTo(page, 'today');
  await page.click('#pause-move');
  await expect(card(page)).toContainText('It has moved before');
  await page.click('#pause-day-2027-06-19');
  await expect(page.locator('#step-train')).toHaveAttribute('data-status', 'skipped');
});

test('undo brings a moved workout back', async ({ page }) => {
  await open(page);
  await page.click('#pause-move');
  await page.locator('[id^="pause-day-"]').first().click();
  await page.locator('#toast button').click();
  await expect(card(page)).toContainText('Everything alright');
  const { session, day } = await read(page);
  expect(session.to).toBeUndefined();
  expect(day.pause).toBeUndefined();
});

test('a workout with enough sets only needs finishing', async ({ page }) => {
  await open(
    page,
    'state.sessions.half.ex.forEach(({ sets }) => sets.slice(0, 4).forEach((set) => (set.done = true)));',
  );
  await expect(card(page)).toContainText('You did enough for it to count');
  await page.click('[data-action="workout:finish"]');
  await expect(page.locator('[data-action="go:today"]')).toContainText('Next: Cardio');
});

test('stopping early offers the same choices', async ({ page }) => {
  await open(page);
  await page.click('[data-action="workout:resume"]');
  await page.click('[data-action="workout:finish"]');
  await page.click('#dialog [data-action="go:today"]');
  await expect(page.locator('#pause-options button')).toHaveCount(3);
});
