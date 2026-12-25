import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EXERCISE_BY_ID } from '../../src/domain/exercises.js';
import { buildWeek, getNextWorkoutIndex, isLighterWeek } from '../../src/domain/schedule.js';
import { getCardioGoal, getCardioPlan } from '../../src/domain/targets.js';
import { TODAY, byId, createProfile, createSession, daysAgo } from './helpers.js';

describe('buildWeek', () => {
  it('makes one workout for each training day', () => {
    for (const days of [2, 3, 4, 5]) assert.equal(buildWeek(createProfile({ days })).length, days);
  });

  it('only uses equipment the person has', () => {
    const bodyweight = buildWeek(createProfile({ eq: 'b' })).flatMap(({ slots }) => slots);
    assert.ok(bodyweight.every(({ ex }) => EXERCISE_BY_ID[ex].equipment === 'b'));
  });

  it('keeps a swap of the same kind and ignores any other', () => {
    const withSwap = (id) => buildWeek(createProfile({ swaps: { '0:hpush': id } }))[0].slots[1].ex;
    assert.equal(withSwap('cpress'), 'cpress');
    assert.notEqual(withSwap('bsq'), 'bsq');
  });
});

describe('getNextWorkoutIndex', () => {
  it('follows the last finished workout and wraps around', () => {
    const after = (day) =>
      getNextWorkoutIndex(createProfile(), byId(createSession(1, 'cpress', [], { day })));
    assert.deepEqual([after(0), after(1), after(2)], [1, 2, 0]);
  });

  it('starts again when the number of days has changed', () => {
    const sessions = byId(createSession(1, 'cpress', [], { day: 1, days: 4 }));
    assert.equal(getNextWorkoutIndex(createProfile(), sessions), 0);
  });
});

describe('isLighterWeek', () => {
  const fiveWeeks = byId(
    ...[3, 5, 10, 12, 17, 19, 24, 26, 31, 33].map((ago) => createSession(ago, 'cpress', [])),
  );

  it('comes after five steady weeks', () => {
    assert.equal(isLighterWeek(createProfile(), fiveWeeks, TODAY), true);
  });

  it('is never given to newcomers, or after a gap', () => {
    assert.equal(isLighterWeek(createProfile({ level: 'new' }), fiveWeeks, TODAY), false);
    const { 'session-17': _a, 'session-19': _b, ...withGap } = fiveWeeks;
    assert.equal(isLighterWeek(createProfile(), withGap, TODAY), false);
  });
});

describe('cardio goals', () => {
  it('ramps up for newcomers with a health condition', () => {
    const goalAfter = (weeks) =>
      getCardioGoal(createProfile({ level: 'new', health: ['bp'], since: daysAgo(weeks * 7) }), TODAY);
    assert.deepEqual([0, 1, 2, 20].map(goalAfter), [60, 80, 100, 150]);
  });

  it('splits the goal into sessions that reach it', () => {
    for (const focus of ['muscle', 'both', 'fit', 'fat', 'health']) {
      const { goal, sessions, minutes } = getCardioPlan(createProfile({ focus }), TODAY);
      assert.ok(sessions * minutes >= goal, focus);
    }
  });
});
