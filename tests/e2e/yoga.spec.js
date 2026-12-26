import {
  choose,
  completeSetup,
  expect,
  expectNoSidewaysScroll,
  getSaved,
  goTo,
  openRow,
  test,
} from './helpers.js';

/** Answers the questions behind yoga or Kegels. */
async function answerCare(page, answers) {
  const { view = 'yoga', sex, stage = 'none', signs = [], aims = [] } = answers;
  const next = page.locator('[data-form=care] .button--primary');
  await goTo(page, view);
  await choose(page, 'sex', sex);
  await next.click();
  if (view === 'kegels') {
    const { age = 'a40', now = 'fade', morning = 'yes', leak = 'cough' } = answers;
    await choose(page, 'age', age);
    await next.click();
    for (const aim of aims) await choose(page, 'aims', aim);
    await next.click();
    if (aims.includes('erect')) {
      await choose(page, 'now', now);
      await next.click();
      await choose(page, 'morning', morning);
      await next.click();
    }
    if (aims.includes('leaks')) {
      await choose(page, 'leak', leak);
      await next.click();
    }
    await expect(page.locator('#care-question')).toHaveText('What you can achieve');
    await expect(page.locator('.kegel-path li')).toHaveCount(6);
    await next.click();
  }
  await choose(page, 'stage', stage);
  for (const sign of signs) await choose(page, 'signs', sign);
  if (view === 'yoga') {
    await next.click();
    for (const aim of aims) await choose(page, 'aims', aim);
  }
  await page.check('#care-agree');
  await next.click();
}

const open = async (page, answers, setup) => {
  await page.goto('/');
  await completeSetup(page, setup);
  await answerCare(page, answers);
};
const getPractice = async (page) => Object.values((await getSaved(page)).practice);

test('men and women get different yoga, and need to agree first', async ({ page }) => {
  await page.goto('/');
  await completeSetup(page);
  await goTo(page, 'yoga');
  const next = page.locator('[data-form=care] .button--primary');
  await next.click();
  await expect(page.locator('#care-error')).toContainText('Choose one');
  await choose(page, 'sex', 'm');
  await next.click();
  await expect(page.locator('#stage-preg')).toHaveCount(0);
  await expect(page.locator('#stage-pros')).toBeAttached();
  await next.click();
  await choose(page, 'aims', 'hips');
  await next.click();
  await expect(page.locator('#care-error')).toContainText('agree');
  expect((await getSaved(page)).profile.care).toBeUndefined();
  await page.check('#care-agree');
  await next.click();
  await expect(page.locator('#programme')).toHaveText('Hips and hamstrings');
  await openRow(page, 'programmes');
  await expect(page.locator('#fold-programmes')).toContainText('Strong lower back');
  await expect(page.locator('#fold-programmes')).not.toContainText('Period');

  await page.click('[data-action="care:edit"]');
  await choose(page, 'sex', 'f');
  await next.click();
  await expect(page.locator('#stage-pros')).toHaveCount(0);
  await next.click();
  await choose(page, 'aims', 'period');
  await next.click();
  await expect(page.locator('#fold-programmes')).toContainText('Strength and balance');
  await expect(page.locator('#fold-programmes')).not.toContainText('Open chest');
  await expectNoSidewaysScroll(page);
});

test('a session plays, pauses, can be skipped through, and is logged', async ({ page }) => {
  test.slow(); // It plays a whole session, which nearly fills the usual time on a busy computer.
  await page.clock.install();
  await open(page, { sex: 'm', aims: ['hips'] });
  await page.click('#yoga-minutes-5');
  await page.click('[data-action="practice:yoga"]');
  await expect(page.locator('.site-header')).toBeHidden();
  const title = page.locator('#player-words h1');
  await expect(title).toHaveText('Cat and cow');
  await page.click('[data-action="practice:skip"]');
  await expect(title).toHaveText('Low lunge');
  await expect(page.locator('#player-words')).toContainText('First side');
  await page.clock.runFor(9000);
  await expect(page.locator('#player-breath')).toHaveText('Breathe in');

  await page.click('#player-pause');
  const time = await page.locator('#player-time').textContent();
  await page.clock.runFor(5000);
  await expect(page.locator('#player-time')).toHaveText(time);
  await page.click('#player-pause');

  await page.click('[data-action="practice:skip"]');
  await expect(page.locator('#player-words')).toContainText('Other side');
  await expect(page.locator('#player-figure > g')).toHaveAttribute('transform', /scale\(-1 1\)/);
  await page.click('[data-action="practice:back"]');
  await expect(page.locator('#player-words')).toContainText('First side');
  await page.clock.runFor(200_000);
  await page.click('[data-action="practice:end"]');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Done');
  await page.click('[data-action="practice:close"]');
  const [entry] = await getPractice(page);
  expect(entry).toMatchObject({ kind: 'yoga', program: 'm-hips' });
  expect(entry.min).toBeGreaterThanOrEqual(3);

  await goTo(page, 'progress');
  await page.click('#progress-tab-log');
  await openRow(page, 'recent-yoga');
  await expect(page.locator('#fold-recent-yoga')).toContainText('Hips and hamstrings');
  await page.click('[data-key^="practice/"]');
  // It was the only entry, so the first-day screen comes back.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('starts with one workout');
});

test('a session left early is not logged, and leaving stops it', async ({ page }) => {
  await open(page, { sex: 'f' });
  await page.click('[data-action="practice:yoga"]');
  await page.click('[data-action="practice:end"]');
  await expect(page.locator('#toast')).toContainText('not logged');
  await page.click('[data-action="practice:yoga"]');
  await goTo(page, 'today');
  await goTo(page, 'practice');
  await expect(page.locator('#programme')).toBeVisible();
  expect(await getPractice(page)).toEqual([]);
});

test('Kegels run a whole round, count it, and ease off when asked', async ({ page }) => {
  test.slow();
  await page.clock.install();
  await open(page, { view: 'kegels', sex: 'm', aims: ['leaks'] });
  await expect(page.locator('#kegel-plan')).toContainText('no leaks when you cough');
  await expect(page.locator('#kegel-round')).toContainText('Hold 3 s, 5 times');
  await expect(page.locator('#kegel-round')).toContainText('Squeeze before a cough');
  await openRow(page, 'find');
  await expect(page.locator('#fold-find')).toContainText('testicles');
  for (let round = 1; round <= 3; round++) {
    await page.click('[data-action="practice:pelvic"]');
    await expect(page.locator('#player-words')).toContainText('Lying down');
    await page.clock.runFor(10_500);
    await page.click('[data-action="practice:skip"]');
    await page.clock.runFor(7_500);
    await expect(page.locator('#player-words h1')).toHaveText('Squeeze and lift');
    await expect(page.locator('#player-figure')).toHaveAttribute('data-phase', 'squeeze');
    const floor = page.locator('#player-figure .pelvis__floor');
    const start = await floor.getAttribute('d');
    await page.clock.runFor(800);
    expect(await floor.getAttribute('d')).not.toBe(start);
    // The first runs to its end. Half a round is enough for the others.
    for (let second = 0; second < (round === 1 ? 220 : 100); second++) await page.clock.fastForward(1000);
    if (round > 1) await page.click('[data-action="practice:end"]');
    await page.click('#feel-hard');
    await expect(page.locator('#feel-hard')).toHaveAttribute('aria-pressed', 'true');
    await page.click('[data-action="practice:close"]');
    await expect(page.locator('.rounds')).toContainText(`${round} of 3 today`);
  }
  await expect(page.locator('[data-action="practice:pelvic"]')).toHaveCount(0);
  expect((await getPractice(page)).map(({ kind, feel }) => `${kind} ${feel}`)).toEqual(
    Array(3).fill('pelvic hard'),
  );
});

test('pain means breathing in place of squeezes', async ({ page }) => {
  await open(page, { view: 'kegels', sex: 'f', signs: ['pain'], aims: ['advised'] });
  await expect(page.locator('#main')).toContainText('squeezing can make it worse');
  await expect(page.locator('#fold-find')).toHaveCount(0);
  await page.click('[data-action="practice:pelvic"]');
  await expect(page.locator('#player-words h1')).toHaveText('Breathe in');
});

test('pregnancy changes the yoga and warns about the lifting plan', async ({ page }) => {
  await open(page, { sex: 'f', stage: 'preg' });
  await expect(page.locator('#programme')).toHaveText('Pregnancy yoga');
  await expect(page.locator('#fold-programmes')).toHaveCount(0);
  for (const view of ['yoga', 'today', 'plan']) {
    await goTo(page, view);
    await expect(page.locator('#stage-note')).toContainText('not made for pregnancy');
  }
});

test('nothing opens with a catheter in, or while a doctor has to clear somebody', async ({ page }) => {
  await open(page, { sex: 'm', stage: 'cath' });
  await expect(page.locator('#stage-note')).toContainText('Wait until your catheter is out');
  await expect(page.locator('[data-action^="practice:"]')).toHaveCount(0);

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await open(page, { sex: 'm' }, { answers: { sym: 'yes' } });
  await expect(page.getByText('See your GP before you train')).toBeVisible();
  await expect(page.locator('[data-action^="practice:"]')).toHaveCount(0);
});

test('the answers can be erased and brought back', async ({ page }) => {
  await open(page, { sex: 'f', aims: ['period'] });
  await page.click('[data-action="care:edit"]');
  await page.click('[data-action="care:erase"]');
  expect((await getSaved(page)).profile.care).toBeNull();
  await expect(page.locator('#care-question')).toContainText('Which version');
  await page.locator('#toast button').click();
  await expect(page.locator('#programme')).toHaveText('Period ease');
});

test('Kegels have their own screen, with a moving picture that can be paused', async ({ page }) => {
  await open(page, { view: 'kegels', sex: 'f', aims: ['leaks'] });
  await goTo(page, 'today');
  await page.locator('.fold--link', { hasText: 'Kegels' }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kegels');
  await expect(page.locator('.site-nav [aria-current]')).toHaveText(/Kegels/);
  const floor = page.locator('.kegel-demo .pelvis__floor');
  const shape = () => floor.getAttribute('d');
  const first = await shape();
  await expect.poll(shape).not.toBe(first);
  await page.click('[data-action="kegels:play"]');
  const paused = await shape();
  await page.waitForTimeout(400);
  expect(await shape()).toBe(paused);
  await openRow(page, 'path');
  await expect(page.locator('#fold-path li')).toHaveCount(6);
  await expectNoSidewaysScroll(page);

  // The answers are shared, and yoga keeps its own questions.
  await goTo(page, 'yoga');
  await expect(page.locator('#programme')).toBeVisible();
  await expect(page.locator('#programme')).not.toContainText('Kegel');
  await page.click('[data-action="care:edit"]');
  const next = page.locator('[data-form=care] .button--primary');
  await next.click();
  await next.click();
  await expect(page.locator('#aims-leaks')).toHaveCount(0);
  await choose(page, 'aims', 'period');
  await next.click();
  expect((await getSaved(page)).profile.care.aims).toEqual(['leaks', 'period']);

  await goTo(page, 'kegels');
  await page.click('[data-action="kegels:stop"]');
  await expect(page.locator('.site-nav a[href="#kegels"]')).toBeHidden();
  await page.locator('#toast button').click();
  await expect(page.locator('.site-nav a[href="#kegels"]')).toBeVisible();
});

test('erection answers shape the plan, and every exercise shows how and what to avoid', async ({ page }) => {
  await open(page, { view: 'kegels', sex: 'm', age: 'a50', aims: ['erect'], now: 'rare', morning: 'no' });
  expect((await getSaved(page)).profile.care).toMatchObject({ age: 'a50', now: 'rare', morning: 'no' });
  await expect(page.locator('#kegel-plan')).toContainText('with your GP');
  await expect(page.locator('#erection-check')).toContainText('heart disease');
  await expect(page.locator('#kegel-round li')).toHaveCount(5);

  await page.locator('#kegel-round [data-id="half"]').click();
  const guide = page.locator('#dialog');
  await expect(guide).toContainText('How to do it');
  await expect(guide.locator('.mistakes li')).toHaveCount(3);
  const floor = guide.locator('.pelvis__floor');
  const first = await floor.getAttribute('d');
  await expect.poll(() => floor.getAttribute('d')).not.toBe(first);
  await page.click('[data-action="dialog:close"]');

  await openRow(page, 'path');
  await expect(page.locator('#fold-path')).toContainText('40 in 100');
  await openRow(page, 'moves');
  await expect(page.locator('#fold-moves li')).toHaveCount(17);
  await page.locator('#fold-moves [data-id="bridge"]').click();
  await expect(guide.locator('.pelvis__lens')).toBeVisible();
  await expect(guide).toContainText('Arching your lower back');
  await expectNoSidewaysScroll(page);
  await page.click('[data-action="dialog:close"]');

  // A skip goes to the next exercise, not to the next squeeze.
  await page.click('[data-action="practice:pelvic"]');
  await expect(page.locator('#player-words')).toContainText('Exercise 1 of 5');
  await page.click('[data-action="practice:skip"]');
  await expect(page.locator('#player-words h1')).toHaveText('Long hold');
  await page.click('[data-action="practice:back"]');
  await expect(page.locator('#player-words h1')).toHaveText('Breathwork');
});

test('new numbness opens nothing and says where to go', async ({ page }) => {
  await open(page, { view: 'kegels', sex: 'm', aims: ['strong'], signs: ['numb'] });
  await expect(page.locator('#stage-note')).toContainText('999');
  await expect(page.locator('[data-action^="practice:"]')).toHaveCount(0);
});

test('an aching round swaps squeezes for letting go', async ({ page }) => {
  await page.clock.install();
  await open(page, { view: 'kegels', sex: 'm', aims: ['strong'] });
  await page.click('[data-action="practice:pelvic"]');
  await expect(page.locator('#player-words h1')).toBeVisible();
  for (let second = 0; second < 130; second++) await page.clock.fastForward(1000);
  await page.click('[data-action="practice:end"]');
  await page.click('#feel-ache');
  await page.click('[data-action="practice:close"]');
  await expect(page.locator('#relax-note')).toContainText('Two days of letting go');
  await expect(page.locator('#kegel-round li')).toHaveCount(1);
});

test('the full routine works both sides, and three days reach the first milestone', async ({ page }) => {
  await page.clock.install();
  await open(page, { view: 'kegels', sex: 'm', aims: ['erect'] });
  await expect(page.locator('#next-milestone')).toContainText('0 of 3 days');
  await page.evaluate(() => {
    const data = JSON.parse(localStorage['coach:data:local']);
    for (const ago of [1, 2]) {
      const date = new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10);
      data.practice[`p${ago}`] = {
        kind: 'pelvic',
        program: 'squeeze',
        date,
        at: Date.now() - ago * 864e5,
        min: 3,
      };
    }
    localStorage['coach:data:local'] = JSON.stringify(data);
  });
  await page.reload();
  await expect(page.locator('#next-milestone')).toContainText('2 of 3 days');
  await openRow(page, 'routine');
  await expect(page.locator('#fold-routine li')).toHaveCount(7);
  await page.click('[data-action="practice:routine"]');
  const title = page.locator('#player-words h1');
  const names = [];
  for (let i = 0; i < 16; i++) {
    names.push(await title.textContent());
    if (i < 15) await page.click('[data-action="practice:skip"]');
  }
  expect(names.slice(0, 5)).toEqual([
    'Breathwork',
    'Single knee fallout, first side',
    'Single knee fallout, other side',
    'Mini happy baby',
    'Double knee fallout',
  ]);
  expect(names.at(-1)).toBe('Low lunge, other side');
  // Back to the start, and through more than half of it.
  for (let i = 0; i < 16; i++) await page.click('[data-action="practice:back"]');
  for (let second = 0; second < 400; second++) await page.clock.fastForward(1000);
  await page.click('[data-action="practice:end"]');
  await expect(page.locator('#milestone-reached')).toContainText('Breathe and let go');
  expect((await getPractice(page)).at(-1)).toMatchObject({ kind: 'pelvic', program: 'routine' });
});
