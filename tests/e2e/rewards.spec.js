import { expect, expectNoSidewaysScroll, getSaved, goTo, openWithLog, test } from './helpers.js';

const PROFILE = {
  name: 'Mia',
  why: 'healthy',
  habits: ['water'],
  habitsFrom: '2026-01-01',
  train: 'none',
  level: 'new',
  days: 3,
  eq: 'n',
  focus: 'both',
  unit: 'kg',
  sore: [],
  health: [],
  check: { sym: 'no' },
  swaps: {},
  since: '2026-01-01',
};

/** Finished days before today, counted back. */
const finished = (...ago) => `(state, lib) => {
  for (const count of ${JSON.stringify(ago)}) {
    const date = lib.addDays(lib.toDateKey(), -count);
    state.days[date] = { date, full: true, kept: { water: true } };
  }
  state.cardio.walk = { date: lib.mondayOf(lib.toDateKey()), type: 'Walk', min: 150, hard: false };
}`;

async function open(page, { ago, profile = {} }) {
  await page.clock.install({ time: new Date('2027-06-16T18:00:00') });
  await openWithLog(page, { profile: { ...PROFILE, ...profile }, build: finished(...ago) });
}

async function finishToday(page) {
  await page.click('#mood-choose-ok');
  await page.locator('[data-action="step:keep"]').first().click();
}

test('a milestone is celebrated once, and leads to a reward they choose', async ({ page }) => {
  await open(page, { ago: [1, 2, 3, 4, 5, 6] });
  await finishToday(page);
  const moment = page.locator('#dialog');
  await expect(moment).toContainText('One week');
  await expect(moment.getByText('Carry on')).toBeFocused();
  const download = page.waitForEvent('download');
  await moment.getByText('Share my badge').click();
  expect((await download).suggestedFilename()).toBe('strength-coach-7-days.png');
  await expect(moment).toBeHidden();
  await page.reload();
  await expect(page.locator('#next-step')).toContainText('One week. Day finished');
  await expect(moment).toHaveCount(0);

  await goTo(page, 'journey');
  await expect(page.locator('#rest-days')).toContainText('1 saved rest day');
  await expect(page.locator('.path .badge')).toHaveCount(3);
  await page.getByRole('button', { name: 'A massage' }).click();
  await page.click('label:has(#at-14)');
  await page.getByRole('button', { name: 'Set my reward' }).click();
  await expect(page.locator('#reward')).toContainText('7 days to go');
  await expectNoSidewaysScroll(page);
  expect((await getSaved(page)).profile.reward).toEqual({ name: 'A massage', from: 7, at: 14 });
  await goTo(page, 'today');
  await expect(page.locator('.journey-line')).toContainText('A massage');

  await goTo(page, 'journey');
  await page.getByRole('button', { name: 'Remove it' }).click();
  await expect(page.locator('#reward-name')).toBeVisible();
  await page.locator('#toast button').click();
  await expect(page.locator('#reward')).toContainText('A massage');
});

test('the reward is earned on its day', async ({ page }) => {
  const reward = { name: 'New trainers', from: 0, at: 3 };
  await open(page, { ago: [1, 2], profile: { reward } });
  await finishToday(page);
  await expect(page.locator('#dialog')).toContainText('New trainers. You earned it.');
  await page.getByRole('button', { name: 'Pick my next reward' }).click();
  await expect(page.locator('#reward')).toContainText('You earned it');
  await page.locator('#reward').getByRole('button', { name: 'Pick my next reward' }).click();
  await expect(page.locator('#reward-name')).toBeVisible();
});

test('a saved rest day keeps the streak and says so', async ({ page }) => {
  await open(page, { ago: [3, 4, 5, 6, 7, 8, 9] });
  await expect(page.locator('.streak-chip .figure')).toHaveText('7');
  await expect(page.locator('.hero .lead')).toContainText('A saved rest day kept your 7 days');
  await goTo(page, 'journey');
  await expect(page.locator('#rest-days')).toContainText('0 saved rest days');
  await expect(page.locator('[data-status="saved"]')).toHaveCount(1);
});

test('the menu keeps what is needed every day on top', async ({ page }) => {
  await open(page, { ago: [1] });
  await page.click('#menu-button');
  await expect(page.locator('#menu a:visible')).toHaveCount(5);
  await page.click('#menu summary:has-text("About me")');
  await page.click('#menu a[href="#report"]');
  await expect(page).toHaveURL(/#report$/);
});
