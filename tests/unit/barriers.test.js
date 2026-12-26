import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { REASON_REPLIES, REASON_TEXT, REASON_TIPS, SIZE_REASONS } from '../../src/content/barriers.js';
import { REASONS, getPattern } from '../../src/domain/barriers.js';
import { addDays, weekdayOf } from '../../src/domain/dates.js';
import { getSizeOf, getSizes, suggestSize } from '../../src/domain/sizes.js';
import { getDaySteps, getHabitKeys } from '../../src/domain/steps.js';
import { TODAY, createProfile } from './helpers.js';

const daysAgo = (n) => addDays(TODAY, -n);
const byDate = (list) => Object.fromEntries(list.map((entry) => [entry.date, entry]));
/** A finished workout with four sets, of which `done` were ticked. */
const workout = (ago, time, done = 4) => ({
  id: `s${ago}`,
  date: daysAgo(ago),
  start: Date.parse(daysAgo(ago)),
  last: Date.parse(daysAgo(ago)) + 1,
  status: 'done',
  checkIn: { time },
  ex: [{ id: 'squat', sets: Array.from({ length: 4 }, (_, i) => ({ w: 40, r: 8, done: i < done })) }],
});
const log = (...list) => Object.fromEntries(list.map((entry) => [entry.id, entry]));
const suggest = (changes = {}) =>
  suggestSize({
    profile: createProfile(),
    sessions: {},
    days: {},
    mood: 'ok',
    daysAway: 1,
    today: TODAY,
    ...changes,
  });

describe('workout sizes', () => {
  it('offers only sizes shorter than the workout, and no five minutes with high blood pressure', () => {
    const times = (profile, minutes) => getSizes(profile, minutes).map(({ time }) => time);
    assert.deepEqual(times(createProfile(), 45), [5, 20, 'full']);
    assert.deepEqual(times(createProfile(), 20), [5, 'full']);
    assert.deepEqual(times(createProfile({ health: ['bp'] }), 45), [10, 20, 'full']);
    assert.deepEqual([5, 10, 20, 40, 'full', undefined].map(getSizeOf), [
      'small',
      'small',
      'mid',
      'mid',
      'full',
      'full',
    ]);
  });

  it('says nothing until there is something to go on', () => {
    assert.equal(suggest(), null);
    assert.equal(suggest({ daysAway: null }), null);
    assert.equal(suggest({ sessions: log(workout(1, 'full'), workout(3, 'full')) }), null);
  });

  it('goes small on a hard day, after a break and after skipped days', () => {
    assert.equal(suggest({ mood: 'tired' }).size, 'small');
    assert.equal(suggest({ daysAway: 4 }).reason, 'back');
    const skipped = byDate([1, 3].map((n) => ({ date: daysAgo(n), kept: { train: false } })));
    assert.equal(suggest({ days: skipped }).reason, 'skips');
    assert.equal(suggest({ days: skipped, profile: createProfile({ size: 'full' }) }).size, 'full');
  });

  it('learns which size gets finished', () => {
    const short = log(workout(1, 20), workout(3, 20), workout(5, 'full'));
    assert.deepEqual(suggest({ sessions: short }), { size: 'mid', reason: 'finished' });
    const unfinished = log(workout(1, 'full', 1), workout(3, 'full', 2), workout(5, 20));
    assert.deepEqual(suggest({ sessions: unfinished }), { size: 'mid', reason: 'unfinished' });
    const whole = log(workout(1, 'full'), workout(3, 'full'), workout(5, 'full'));
    assert.equal(suggest({ sessions: whole }).size, 'full');
  });

  it('has words for every suggestion', () => {
    for (const reason of ['tired', 'back', 'chosen', 'skips', 'unfinished', 'finished'])
      assert.ok(SIZE_REASONS[reason]);
  });
});

describe('what gets in the way', () => {
  it('has words for every reason', () => {
    for (const reason of REASONS)
      assert.ok(REASON_TEXT[reason] && REASON_REPLIES[reason] && REASON_TIPS[reason]);
  });

  it('counts reasons, and names a leader only when one leads', () => {
    const days = byDate([
      { date: daysAgo(1), reasons: { train: 'time', walk: 'tired' } },
      { date: daysAgo(2), reasons: { train: 'time' } },
      { date: daysAgo(90), reasons: { train: 'pain' } },
    ]);
    const pattern = getPattern({ days, sessions: {} }, TODAY);
    assert.equal(pattern.total, 3);
    assert.deepEqual(pattern.reasons, [
      ['time', 2],
      ['tired', 1],
    ]);
    assert.equal(pattern.top, 'time');
    delete days[daysAgo(2)];
    assert.equal(getPattern({ days, sessions: {} }, TODAY).top, null);
  });

  it('finds the hardest weekday, and what brings somebody back', () => {
    const days = byDate([4, 11, 20].map((n) => ({ date: daysAgo(n), kept: { train: false } })));
    const sessions = log(workout(3, 5), workout(10, 5), workout(1, 'full'));
    const pattern = getPattern({ days, sessions }, TODAY);
    assert.equal(pattern.hardestDay, weekdayOf(daysAgo(4)));
    assert.equal(pattern.comeback, 'small');
    // Two days off before one workout are one comeback, which is no pattern yet.
    const once = byDate([4, 5].map((n) => ({ date: daysAgo(n), kept: { train: false } })));
    assert.equal(getPattern({ days: once, sessions }, TODAY).comeback, null);
  });
});

describe('habits somebody picks', () => {
  const profile = createProfile({ habits: ['water', 'own-1'], own: [{ id: 'own-1', name: 'Read' }] });
  const keys = (day, person = profile) =>
    getDaySteps({ profile: person, day, today: TODAY }).map(({ key }) => key);

  it('keeps their own among the rest', () => {
    assert.deepEqual(getHabitKeys(profile), ['water', 'own-1']);
  });

  it('adds and swaps for one day', () => {
    assert.deepEqual(keys({ extra: ['stretch'] }), ['water', 'own-1', 'stretch']);
    assert.deepEqual(keys({ extra: ['stretch'], dropped: ['water'] }), ['own-1', 'stretch']);
    assert.deepEqual(keys({ extra: ['water'] }), ['water', 'own-1']);
  });

  it('leaves out what is not safe, even when it was picked', () => {
    const onHold = { ...profile, check: { sym: 'yes' } };
    assert.deepEqual(keys({ extra: ['stretch', 'veg'] }, onHold), ['water', 'own-1', 'veg']);
  });
});
