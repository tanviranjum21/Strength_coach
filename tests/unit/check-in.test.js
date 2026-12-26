import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describePlan } from '../../src/content/check-in.js';
import {
  fitWorkout,
  getHabits,
  getPace,
  getRecurringSoreness,
  getTimeLimits,
  getUsualDay,
} from '../../src/domain/check-in.js';
import { EXERCISE_BY_ID } from '../../src/domain/exercises.js';
import { isAllowed } from '../../src/domain/health.js';
import { getNextTarget } from '../../src/domain/progression.js';
import { AVAILABLE, buildWeek } from '../../src/domain/schedule.js';
import { NOW, TODAY, byId, createProfile, createSession } from './helpers.js';

const fit = (profile, answers = {}, sessions = {}, index = 0) => {
  const checkIn = { ...getUsualDay(profile), ...answers };
  const workout = buildWeek(profile)[index];
  return fitWorkout({ workout, profile, sessions, checkIn, today: TODAY });
};

const subsets = (list) =>
  list.reduce((all, item) => [...all, ...all.map((subset) => [...subset, item])], [[]]);

/** Every kind of person on every kind of day. */
function* everyDay() {
  for (const level of ['new', 'some', 'exp'])
    for (const eq of ['g', 'd', 'b'])
      for (const days of [2, 3, 4, 5])
        for (const health of [[], ['bp']])
          for (const focus of ['muscle', 'fit']) {
            const profile = createProfile({ level, eq, days, health, focus });
            for (let index = 0; index < days; index++)
              for (const time of [...getTimeLimits(profile), 'full'])
                for (const place of ['g', 'd', 'b'])
                  for (const feel of ['strong', 'ok', 'tired'])
                    for (const sore of subsets(['knee', 'back', 'shoulder', 'legs']))
                      yield { profile, index, answers: { time, place, feel, sore } };
          }
}

describe('fitWorkout', () => {
  it('leaves the plan alone on a usual day', () => {
    const profile = createProfile();
    buildWeek(profile).forEach((workout, i) => {
      const plan = fit(profile, {}, {}, i);
      assert.deepEqual(plan.slots, workout.slots);
      assert.deepEqual(describePlan(plan, getUsualDay(profile)), []);
    });
  });

  it('is always possible, safe and on time, for everyone', () => {
    let count = 0;
    for (const { profile, index, answers } of everyDay()) {
      const plan = fit(profile, answers, {}, index);
      const label = JSON.stringify({ ...profile, ...answers, index });
      const planned = buildWeek(profile)[index].slots;
      assert.ok(plan.slots.length > 0, `empty ${label}`);
      if (answers.time !== 'full') assert.ok(plan.minutes <= answers.time, `${plan.minutes} min ${label}`);
      for (const slot of plan.slots) {
        const exercise = EXERCISE_BY_ID[slot.ex];
        const before = planned.find(({ key }) => key === slot.key);
        assert.ok(AVAILABLE[answers.place].includes(exercise.equipment), `equipment ${label}`);
        assert.ok(!answers.sore.some((joint) => exercise.stresses?.includes(joint)), `sore ${label}`);
        assert.ok(isAllowed(exercise, profile), `health ${label}`);
        assert.ok(slot.sets >= 1 && slot.sets <= Math.max(2, before.sets), `sets ${slot.sets} ${label}`);
        if (profile.health.length) assert.equal(slot.rest, before.rest, `rest ${label}`);
      }
      if (profile.health.length || profile.level === 'new') assert.equal(plan.pushOn, null);
      count++;
    }
    assert.ok(count > 50_000);
  });

  it('only changes the exercises that load a sore joint', () => {
    const profile = createProfile();
    const { slots } = fit(profile, { sore: ['knee'] });
    buildWeek(profile)[0].slots.forEach((slot, i) => {
      const isHardOnKnees = EXERCISE_BY_ID[slot.ex].stresses?.includes('knee');
      assert.equal(slots[i].ex !== slot.ex, Boolean(isHardOnKnees));
    });
  });

  it('swaps in an exercise the person already knows', () => {
    const known = createSession(9, 'dbp', [[20, 10]]);
    const { slots } = fit(createProfile(), { place: 'd' }, byId(known));
    assert.equal(slots.find(({ pat }) => pat === 'hpush').ex, 'dbp');
    const other = createSession(9, 'pushup', [[null, 10]]);
    const again = fit(createProfile(), { place: 'd' }, byId(other));
    assert.equal(again.slots.find(({ pat }) => pat === 'hpush').ex, 'pushup');
  });

  it('spends a short day on what has been trained least', () => {
    const profile = createProfile();
    const lastSet = (id) => byId(createSession(1, id, Array(9).fill([40, 10])));
    const patterns = (sessions) => fit(profile, { time: 10 }, sessions).slots.map(({ pat }) => pat);
    assert.ok(!patterns(lastSet('legp')).includes('squat'));
    assert.ok(!patterns(lastSet('cpress')).includes('hpush'));
  });

  it('plans fewer sets for somebody who takes longer', () => {
    const slow = [2, 4, 6].map((ago) => {
      const session = createSession(ago, 'cpress', Array(10).fill([40, 10]));
      const expected = 8 * 60 + 10 * 135;
      return { ...session, last: session.start + expected * 1.4 * 1000 };
    });
    const pace = getPace(byId(...slow));
    assert.ok(Math.abs(pace - 1.4) < 0.01);
    const total = ({ slots }) => slots.reduce((sum, { sets }) => sum + sets, 0);
    assert.ok(
      total(fit(createProfile(), { time: 40 }, byId(...slow))) < total(fit(createProfile(), { time: 40 })),
    );
  });
});

describe('a tired day', () => {
  const profile = createProfile();
  const normal = createSession(5, 'cpress', Array(3).fill([40, 10]));

  it('takes off one set and a tenth of the weight', () => {
    const plan = fit(profile, { feel: 'tired' });
    const slot = { ...plan.slots[0], ex: 'cpress' };
    const target = getNextTarget(profile, byId(normal), slot, plan.ease, NOW);
    assert.deepEqual([target.sets, target.w], [slot.sets - 1, 35]);
  });

  it('does not hold back the next workout', () => {
    const easy = createSession(2, 'cpress', Array(2).fill([35, 8]), { easy: true });
    const slot = { ex: 'cpress', sets: 3 };
    assert.deepEqual(
      getNextTarget(profile, byId(normal, easy), slot, null, NOW),
      getNextTarget(profile, byId(normal), slot, null, NOW),
    );
  });
});

describe('what the coach remembers', () => {
  const profile = createProfile();
  const withCheckIn = (ago, checkIn) =>
    createSession(ago, 'cpress', [[40, 10]], {
      checkIn: { ...getUsualDay(profile), usual: 'g', ...checkIn },
    });

  it('fills in an answer given twice running on the same weekday', () => {
    const short = { time: 20, place: 'd' };
    assert.deepEqual(getHabits(profile, byId(withCheckIn(7, short), withCheckIn(14, short)), TODAY), short);
    assert.deepEqual(getHabits(profile, byId(withCheckIn(7, short)), TODAY), {});
    assert.deepEqual(getHabits(profile, byId(withCheckIn(6, short), withCheckIn(13, short)), TODAY), {});
    assert.deepEqual(getHabits(profile, byId(withCheckIn(7, {}), withCheckIn(14, short)), TODAY), {});
  });

  it('notices a joint that is sore three times out of five', () => {
    const sore = { sore: ['knee'] };
    const twice = byId(withCheckIn(2, sore), withCheckIn(4, {}), withCheckIn(6, sore));
    assert.deepEqual(getRecurringSoreness(profile, twice, ['knee'], TODAY), ['knee']);
    assert.deepEqual(getRecurringSoreness(profile, twice, ['back'], TODAY), []);
    assert.deepEqual(getRecurringSoreness(createProfile({ sore: ['knee'] }), twice, ['knee'], TODAY), []);
    assert.deepEqual(getRecurringSoreness(profile, byId(withCheckIn(2, sore)), ['knee'], TODAY), []);
  });
});
