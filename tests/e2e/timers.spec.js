import {
  completeSetup,
  expect,
  getSaved,
  goTo,
  openRow,
  openWithLog,
  startWorkout,
  test,
} from './helpers.js';

const profile = {
  unit: 'kg',
  level: 'some',
  days: 3,
  eq: 'b',
  focus: 'muscle',
  sore: [],
  health: [],
  check: { sym: 'no' },
  swaps: {},
  since: '2026-01-01',
};

/** Opens a workout at an exercise that is held for time, with the page's clock under our control. */
async function openHold(page) {
  await page.clock.install();
  await openWithLog(page, {
    profile,
    build: (state, lib) => {
      const now = Date.now();
      state.sessions.a = {
        id: 'a',
        date: lib.toDateKey(),
        start: now,
        last: now,
        day: 0,
        days: 3,
        name: 'Full body A',
        unit: 'kg',
        status: 'active',
        checkIn: { time: 10, place: 'b', sore: [], feel: 'ok', usual: 'b' },
        note: '',
        ex: ['plank', 'pushup'].map((id) => ({
          id: lib.EXERCISE_BY_ID[id] ? id : 'push',
          key: id,
          rest: 60,
          why: '',
          effort: null,
          sets: [
            { w: null, r: 30, done: false },
            { w: null, r: 30, done: false },
          ],
        })),
      };
    },
  });
  await goTo(page, 'workout');
  await expect(page.locator('#hold-0')).toContainText('Start timer: 30 seconds');
}

const getSets = async (page) => (await getSaved(page)).sessions.a.ex[0].sets;

test('a held set counts down and ticks itself', async ({ page }) => {
  await openHold(page);
  await page.click('#hold-0');
  await expect(page.locator('#rest')).toContainText('Get into position');
  await page.clock.runFor(6000);
  await expect(page.locator('.rest-timer__label')).toHaveText('Hold');
  await page.reload(); // Phones do this. The timer carries on.
  await page.clock.runFor(1000);
  await expect(page.locator('.rest-timer__label')).toHaveText('Hold');
  await page.clock.runFor(30_000);
  await expect(page.locator('.rest-timer__label')).toHaveText('Rest');
  expect(await getSets(page)).toEqual([
    { w: null, r: 30, done: true },
    { w: null, r: 30, done: false },
  ]);

  await page.click('[data-action="rest:skip"]');
  await page.fill('#r-0-1', '40');
  await expect(page.locator('#hold-0')).toContainText('40 seconds');
  await page.click('#hold-0');
  await page.clock.runFor(17_000);
  await page.click('[data-action="rest:stop-hold"]');
  const [, second] = await getSets(page);
  expect(second.done).toBe(true);
  expect(second.r).toBeGreaterThanOrEqual(11);
  expect(second.r).toBeLessThanOrEqual(13);
});

test('a hold can be cancelled, and one left for long is not ticked', async ({ page }) => {
  await openHold(page);
  await page.click('#hold-0');
  await page.click('[data-action="rest:skip"]');
  await expect(page.locator('#rest')).toBeHidden();
  await page.click('#hold-0');
  await page.clock.fastForward(10 * 60_000);
  await page.clock.runFor(1000);
  await expect(page.locator('#rest')).toBeHidden();
  expect((await getSets(page)).some((set) => set.done)).toBe(false);
});

test('a ten-minute workout shows the time left', async ({ page }) => {
  await openHold(page);
  await expect(page.locator('#workout-clock')).toContainText('left of 10 min');
  await page.clock.runFor(61_000);
  await expect(page.locator('#workout-clock b')).toHaveText(/^8:5\d$/);
  await page.clock.fastForward(9 * 60_000);
  await page.clock.runFor(1000);
  await expect(page.locator('#workout-clock')).toContainText('Time is up');
});

test('the screen stays on during a workout, and only then', async ({ page }) => {
  await page.addInitScript(() => {
    window.locks = 0;
    Object.defineProperty(Navigator.prototype, 'wakeLock', {
      value: {
        async request() {
          window.locks++;
          const lock = new EventTarget();
          lock.release = async () => {
            window.locks--;
            lock.dispatchEvent(new Event('release'));
          };
          return lock;
        },
      },
    });
  });
  const getLocks = () => page.evaluate(() => window.locks);
  await page.goto('/');
  await completeSetup(page, { weight: '75' });
  await goTo(page, 'today');
  expect(await getLocks()).toBe(0);
  await startWorkout(page);
  await expect(page.locator('main')).toContainText('Your screen stays on');
  await expect.poll(getLocks).toBe(1);
  await goTo(page, 'today');
  await expect.poll(getLocks).toBe(0);
});

test('a big meal is logged kindly and adds a set', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page, { weight: '75' });
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('coach:data:local'));
    saved.profile.level = 'some';
    localStorage.setItem('coach:data:local', JSON.stringify(saved));
  });
  await page.goto('/?again#today');
  await openRow(page, 'treat-log');
  await page.click('#treat-small');
  await expect(page.locator('.treats__advice')).toContainText('does not undo');
  await page.click('#treat-walk');
  await expect(page.locator('#treats')).toContainText('Walk done');
  await page.click('#treat-big');
  await expect(page.locator('.treats__advice')).toContainText('one extra set');

  await page.reload();
  await page.click('[data-action="workout:start"]');
  await expect(page.locator('input#treat-big')).toBeChecked();
  await expect(page.locator('#check-in-result')).toContainText('one extra set');
  await page.locator('label:has(#treat-none)').click();
  await expect(page.locator('#check-in-result')).not.toContainText('one extra set');
  await page.locator('label:has(#feel-ill)').click();
  await goTo(page, 'today');
  await openRow(page, 'treat-log');
  await page.click('#treat-small');
  await expect(page.locator('#treat-walk')).toHaveCount(0);
});
