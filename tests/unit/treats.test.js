import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describePlan } from '../../src/content/check-in.js';
import { formatClock } from '../../src/content/format.js';
import { describeTreat } from '../../src/content/treats.js';
import { fitWorkout, getUsualDay } from '../../src/domain/check-in.js';
import { getWorkoutClock } from '../../src/domain/duration.js';
import { buildWeek, getMostSets } from '../../src/domain/schedule.js';
import { getTreatWalk, isWellFuelled } from '../../src/domain/treats.js';
import { TODAY, createProfile, daysAgo } from './helpers.js';

const big = (...ago) => Object.fromEntries(ago.map((count) => [daysAgo(count), { treat: 'big' }]));

describe('a treat', () => {
  it('offers an easy walk, unless moving more is a bad idea', () => {
    assert.equal(getTreatWalk('small', createProfile()), 10);
    assert.equal(getTreatWalk('big', createProfile({ health: ['t2'] })), 15);
    assert.equal(getTreatWalk(null, createProfile()), 0);
    assert.equal(getTreatWalk('big', createProfile(), { isUnwell: true }), 0);
    assert.equal(getTreatWalk('big', createProfile({ check: { sym: 'yes' } })), 0);
  });

  it('is fuel only when big, for people who can take more, and twice a week at most', () => {
    const profile = createProfile();
    assert.ok(isWellFuelled(big(0), profile, TODAY));
    assert.ok(isWellFuelled(big(0, 3, 7, 8), profile, TODAY));
    assert.ok(!isWellFuelled(big(0, 1, 6), profile, TODAY));
    assert.ok(!isWellFuelled(big(1), profile, TODAY));
    assert.ok(!isWellFuelled({ [TODAY]: { treat: 'small' } }, profile, TODAY));
    assert.ok(!isWellFuelled(big(0), createProfile({ level: 'new' }), TODAY));
    for (const health of ['bp', 'heart'])
      assert.ok(!isWellFuelled(big(0), createProfile({ health: [health] }), TODAY));
  });

  it('never talks of calories, burning or earning', () => {
    for (const treat of ['small', 'big'])
      for (const walk of [0, 10])
        for (const isFuelled of [true, false]) {
          const text = describeTreat(treat, { walk, isFuelled }).join(' ');
          assert.doesNotMatch(text, /calor|burn|earn|make up for|cheat|guilt|bad/i);
          if (!walk) assert.doesNotMatch(text, /walk/);
        }
  });
});

describe('a workout after a big meal', () => {
  const profile = createProfile();
  const fit = (answers, changes = {}) => {
    const checkIn = { ...getUsualDay(profile), ...answers };
    const plan = fitWorkout({
      workout: buildWeek(profile)[0],
      profile,
      sessions: {},
      checkIn,
      isFuelled: true,
      today: TODAY,
      ...changes,
    });
    return { plan, lines: describePlan(plan, checkIn).join(' ') };
  };

  it('gets one more set on two big lifts, and says why', () => {
    const { plan, lines } = fit({});
    const before = buildWeek(profile)[0].slots;
    const added = plan.slots.map((slot, i) => slot.sets - before[i].sets);
    assert.deepEqual([...new Set(added)].sort(), [0, 1]);
    assert.equal(added.filter(Boolean).length, 2);
    assert.ok(plan.slots.every((slot) => slot.sets <= getMostSets(profile)));
    assert.match(lines, /one extra set/);
  });

  it('stays as it was when anything speaks against more', () => {
    for (const [answers, changes] of [
      [{ feel: 'tired' }],
      [{ sore: ['legs'] }],
      [{ time: 20 }],
      [{}, { isLighter: true }],
      [{}, { isEasyDay: true }],
      [{}, { isFuelled: false }],
    ]) {
      const { plan, lines } = fit(answers, changes);
      assert.ok(!plan.slots.some((slot) => slot.isExtra), JSON.stringify({ answers, changes }));
      assert.doesNotMatch(lines, /big meal/);
    }
  });
});

describe('the workout clock', () => {
  const at = (time, seconds) => getWorkoutClock({ start: 1000, checkIn: { time } }, 1000 + seconds * 1000);

  it('counts down a chosen time and up without one', () => {
    assert.deepEqual(at(10, 90), { elapsed: 90, limit: 10, left: 510 });
    assert.equal(at(10, 601).left, -1);
    assert.deepEqual(at('full', 90), { elapsed: 90, limit: null, left: null });
    assert.equal(getWorkoutClock({ start: 0 }, 5000).limit, null);
    assert.equal(at('full', 5 * 3600), null);
  });

  it('is written as a clock', () => {
    assert.deepEqual([5, 75, 600, 3675].map(formatClock), ['0:05', '1:15', '10:00', '1:01:15']);
  });
});
