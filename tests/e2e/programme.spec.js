import {
  choose,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openToday,
  startSetup,
  test,
} from './helpers.js';

const next = (page) => page.locator('[data-form=setup] .button--primary').click();
const getProfile = async (page) => (await getSaved(page)).profile;

/** From the first question to the one about the programme. */
async function walkToProgramme(page, whys) {
  await page.goto('/');
  await startSetup(page, { train: 'lift', why: whys[0] });
  if (whys[1]) {
    // Both reasons, picked together on the first screen.
    await page.evaluate(() => (location.hash = 'setup'));
    for (let i = 0; i < 5; i++) await page.click('[data-action="setup:back"]');
    await choose(page, 'why', whys[1]);
    for (let i = 0; i < 5; i++) await next(page);
  }
  await choose(page, 'health', 'none');
  await next(page);
  await choose(page, 'sym', 'no');
  for (let i = 0; i < 3; i++) await next(page);
  await expect(page.locator('#step-prog')).toBeVisible();
}

test('losing weight and living healthier becomes a dated plan from the first day', async ({ page }) => {
  await walkToProgramme(page, ['weight', 'healthy']);
  await expect(page.locator('#progWeeks-12')).toBeChecked();
  await expect(page.locator('#step-prog')).toContainText('12 weeks is a good length to see progress');
  await expectNoSidewaysScroll(page);
  await next(page);
  await expect(page.locator('#error-prog')).toContainText('Answer both');
  await choose(page, 'progWeeks', '24');
  await choose(page, 'lean-not', 'no');
  await choose(page, 'lean-meds', 'no');
  await next(page);
  await next(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('plan is ready');
  await expect(page.locator('#programme-plan')).toContainText('Your 24 weeks: lose fat, keep strength');
  await expect(page.locator('#programme-plan')).toContainText('Weeks 19 to 24');
  await expectNoSidewaysScroll(page);
  const profile = await getProfile(page);
  expect(profile.prog).toMatchObject({ id: 'lean', weeks: 24 });
  expect(JSON.stringify(profile)).not.toMatch(/lean-|meds|progWeeks/);

  for (const view of ['plan', 'journey']) {
    await goTo(page, view);
    await expect(page.locator('#programme-plan')).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
  await goTo(page, 'lean');
  await page.click('#length-8');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Week 1 of 8');
  await page.click('.section a[href="#why"]');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Why this works');
  await expect(page.locator('#main')).toContainText('Nobody has shown that');
  await expect(page.locator('#evidence-limits')).toContainText('not this app');
  await expectNoSidewaysScroll(page);
});

test('a healthier life has its own plan, without questions about weight', async ({ page }) => {
  await walkToProgramme(page, ['healthy']);
  await expect(page.locator('#lean-not-no')).toHaveCount(0);
  await next(page);
  await next(page);
  await expect(page.locator('#programme-plan')).toContainText('Your 12 weeks: build a healthier life');
  await goTo(page, 'lean');
  await expect(page.locator('#show-scales')).toHaveCount(0);
  await goTo(page, 'why');
  await expect(page.locator('#main')).not.toContainText('How fast is safe');
});

test('no programme for somebody it is not safe for, and no need to have one', async ({ page }) => {
  await walkToProgramme(page, ['weight']);
  await choose(page, 'lean-not', 'yes');
  await expect(page.locator('#prog-stopped')).toContainText('Beat');
  await expect(page.locator('#progWeeks-0')).toBeChecked();
  await next(page);
  await next(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('plan is ready');
  await expect(page.locator('#programme-plan')).toHaveCount(0);
  const profile = await getProfile(page);
  expect(profile.prog).toBeUndefined();
  expect(JSON.stringify(profile)).not.toContain('lean-');
  await openToday(page);
  await expect(page.locator('#lean-offer')).toHaveCount(0);
});
