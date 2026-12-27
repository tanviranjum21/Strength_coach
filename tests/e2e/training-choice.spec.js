import {
  choose,
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openRow,
  openToday,
  openWithLog,
  startSetup,
  test,
} from './helpers.js';

const next = (page, form = 'setup') => page.locator(`[data-form=${form}] .button--primary`).click();
const tabs = (page) => page.locator('.site-nav a:visible').allTextContents();
const tabNames = async (page) => (await tabs(page)).map((name) => name.trim());

const LIFTER = {
  level: 'new',
  days: 3,
  eq: 'g',
  focus: 'both',
  unit: 'kg',
  sore: [],
  health: [],
  check: { sym: 'no' },
};
const CARE = { sex: 'm', stage: 'none', signs: [], aims: ['hips'], agreed: '2026-01-01' };

test('somebody who only wants yoga never sees lifting', async ({ page }) => {
  await page.goto('/');
  await startSetup(page, { train: 'yoga', why: 'flexible' });
  await choose(page, 'health', 'none');
  await next(page);
  await choose(page, 'sym', 'no');
  await next(page);
  await expect(page.locator('#step-week')).toContainText('Days you want to do yoga');
  await expect(page.locator('#step-week')).not.toContainText('train with');
  await choose(page, 'yogaDays', 4);
  await next(page);
  await next(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('plan is ready');
  await expect(page.locator('#main')).not.toContainText('workout');

  await goTo(page, 'yoga');
  await choose(page, 'sex', 'f');
  await next(page, 'care');
  await next(page, 'care');
  await page.check('#care-agree');
  await next(page, 'care');
  await expect(page.locator('.rounds')).toContainText('0 of 4 this week');
  expect(await tabNames(page)).toEqual(['Today', 'Progress', 'Yoga']);

  await openToday(page);
  await page.click('#step-train');
  await expect(page.locator('.hero')).toContainText('Today is yoga');
  await expect(page.locator('[data-action="workout:start"], #fold-workout')).toHaveCount(0);
  await goTo(page, 'progress');
  await expect(page.locator('.hero')).toContainText('one session');
  await goTo(page, 'plan');
  await expect(page.locator('#programme')).toBeVisible();
  await goTo(page, 'profile');
  await expect(page.locator('#main')).toContainText('Do today’s yoga');
  await expect(page.locator('#main')).not.toContainText(/(your|start|do|next) workout/i);
  await expectNoSidewaysScroll(page);
});

test('a mix puts yoga on the day after lifting', async ({ page }) => {
  await openWithLog(page, {
    profile: { ...LIFTER, train: 'mix', yogaDays: 2, care: CARE },
    build: (state, { addDays, toDateKey }) => {
      const date = addDays(toDateKey(), -1);
      state.sessions.a = {
        id: 'a',
        date,
        start: 1,
        last: 2,
        status: 'done',
        unit: 'kg',
        day: 0,
        days: 3,
        ex: [],
      };
    },
  });
  await openToday(page);
  await page.click('#step-train');
  await expect(page.locator('.hero')).toContainText('Today is yoga: hips and hamstrings');
  await expect(page.locator('.hero [data-action="workout:start"]')).toHaveText('Lift instead');
  await page.clock.install();
  await page.click('.hero [data-action="practice:yoga"]');
  await expect(page.locator('#player-words h1')).toBeVisible();
  await page.clock.fastForward(400_000);
  await page.click('[data-action="practice:end"]');
  await expect(page.locator('.rounds')).toContainText('1 of 2 this week');
  await page.click('[data-action="practice:close"]');
  await expect(page.locator('.hero')).toContainText('Hey');
  await expect(page.locator('#step-train')).toHaveAttribute('data-status', 'done');
  await goTo(page, 'progress');
  await page.click('#progress-tab-yoga');
  await expect(page.locator('.figures', { hasText: 'days with yoga' })).toContainText('1 of 2');
  await expectNoSidewaysScroll(page);
});

test('people from before the choice are asked once, and can change it later', async ({ page }) => {
  await openWithLog(page, { profile: LIFTER, build: () => {} });
  await openToday(page);
  await expect(page.locator('#training-offer, #personal-offer')).toHaveCount(0);
  await page.click('[data-action="step:keep"]');
  await expect(page.locator('#personal-offer')).toBeVisible();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('coach:data:local'));
    saved.profile.why = 'strong';
    localStorage.setItem('coach:data:local', JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.locator('#training-offer')).toBeVisible();
  expect(await tabNames(page)).toEqual(['Today', 'Progress', 'Plan', 'Yoga']);
  await choose(page, 'train', 'lift');
  await expect(page.locator('#training-offer')).toHaveCount(0);
  expect(await tabNames(page)).toEqual(['Today', 'Progress', 'Plan']);

  await goTo(page, 'profile');
  await openRow(page, 'training');
  await choose(page, 'train', 'yoga');
  expect(await tabNames(page)).toEqual(['Today', 'Progress', 'Yoga']);
  await page.locator('#toast button').click();
  expect(await tabNames(page)).toEqual(['Today', 'Progress', 'Plan']);
  await choose(page, 'train', 'yoga');
  // Lifting needs answers that yoga never asked for.
  await choose(page, 'train', 'mix');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Change your setup');
  await expect(page.locator('#step-week')).toContainText('Days you can lift');
});

test('Kegels appear only for somebody with a reason', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  expect(await tabNames(page)).toEqual(['Today', 'Progress', 'Plan', 'Yoga']);
  await goTo(page, 'today');
  await expect(page.locator('#main')).not.toContainText('Kegels');

  await page.click('#menu-button');
  await page.click('#menu summary:has-text("Training")');
  await page.click('#menu a[href="#kegels"]');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Do you need Kegels?');
  await choose(page, 'sex', 'm');
  await next(page, 'care');
  await next(page, 'care');
  await expect(page.locator('#care-error')).toContainText('Choose one');
  await choose(page, 'age', 'a30');
  await next(page, 'care');
  await next(page, 'care');
  await expect(page.locator('#care-error')).toContainText('at least one reason');
  await choose(page, 'aims', 'advised');
  await next(page, 'care');
  await next(page, 'care');
  await page.check('#care-agree');
  await next(page, 'care');
  await expect(page.locator('#kegel-plan')).toBeVisible();
  expect(await tabNames(page)).toEqual(['Today', 'Progress', 'Plan', 'Yoga', 'Kegels']);
  expect((await getSaved(page)).profile.care.kegels).toBe(true);
});

test('poses can be read aloud, once asked for', async ({ page }) => {
  await page.addInitScript(() => {
    window.spoken = [];
    speechSynthesis.speak = ({ text }) => window.spoken.push(text);
  });
  await openWithLog(page, {
    profile: { ...LIFTER, train: 'yoga', yogaDays: 3, care: CARE },
    build: () => {},
  });
  const spoken = () => page.evaluate(() => window.spoken);
  await openToday(page);
  await page.click('#step-train');
  await page.click('.hero [data-action="practice:yoga"]');
  await page.click('[data-action="practice:skip"]');
  expect(await spoken()).toEqual([]);
  await page.click('#player-voice');
  await page.click('[data-action="practice:skip"]');
  expect(await spoken()).toHaveLength(2);
  expect((await spoken())[0]).toContain('Low lunge. First side');
});
