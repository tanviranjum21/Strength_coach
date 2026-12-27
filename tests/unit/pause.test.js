import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, weekdayOf } from '../../src/domain/dates.js';
import { isTrainingDue } from '../../src/domain/life.js';
import {
  bringBack,
  canStillCount,
  getDaysToMoveTo,
  getMovedTo,
  isLeftAlone,
} from '../../src/domain/pause.js';
import { getNextWorkoutIndex } from '../../src/domain/schedule.js';
import { NOW, TODAY, byId, createProfile, createSession, daysAgo } from './helpers.js';

const MINUTE = 60_000;
const session = (ago, changes) => createSession(ago, 'bsq', [[40, 8]], { last: NOW, ...changes });

describe('a workout that was left halfway', () => {
  it('is left alone after half an hour without a set, or once extra time is over', () => {
    assert.equal(isLeftAlone({ last: NOW }, NOW + 29 * MINUTE), false);
    assert.equal(isLeftAlone({ last: NOW }, NOW + 30 * MINUTE), true);
    assert.equal(isLeftAlone({ last: NOW, later: NOW + 90 * MINUTE }, NOW + 60 * MINUTE), false);
  });

  it('can move to the next days that are not marked off, and says which are training days', () => {
    const tomorrow = addDays(TODAY, 1);
    const profile = createProfile({ rem: { days: [weekdayOf(addDays(TODAY, 2))], since: TODAY } });
    const days = getDaysToMoveTo(profile, { [tomorrow]: { date: tomorrow, life: 'off' } }, TODAY);
    assert.deepEqual(
      days.map(({ date }) => date),
      [2, 3, 4, 5].map((ahead) => addDays(TODAY, ahead)),
    );
    assert.deepEqual(
      days.map(({ isTraining }) => isTraining),
      [true, false, false, false],
    );
  });

  it('waits until its day, and comes back with its sets and its turn', () => {
    const moved = session(2, { status: 'moved', to: TODAY, moves: 1, later: 5 });
    assert.equal(getMovedTo(byId(moved), daysAgo(1)), undefined);
    assert.equal(getMovedTo(byId(moved), TODAY), moved);
    const back = bringBack(moved, TODAY, NOW);
    assert.equal(back.date, TODAY);
    assert.equal(back.firstStart, moved.start);
    assert.deepEqual(back.ex, moved.ex);
    assert.equal(back.to ?? back.later, undefined);
    assert.equal(canStillCount({}), true);
    assert.equal(canStillCount(back), false);
  });

  it('keeps the order of the workouts', () => {
    const profile = createProfile();
    const moved = session(3, { status: 'moved', to: TODAY, day: 0 });
    assert.equal(getNextWorkoutIndex(profile, byId(moved)), 1);
    const next = session(1, { day: 1 });
    const finished = { ...bringBack(moved, TODAY, NOW), status: 'done' };
    assert.equal(getNextWorkoutIndex(profile, byId(next, finished)), 2);
  });

  it('is not missed on the day it moved away from', () => {
    const yesterday = daysAgo(1);
    const profile = createProfile({ rem: { days: [weekdayOf(yesterday)], since: daysAgo(9) } });
    assert.equal(isTrainingDue(profile, new Set(), {}, TODAY), true);
    const days = { [yesterday]: { date: yesterday, pause: 'moved' } };
    assert.equal(isTrainingDue(profile, new Set(), days, TODAY), false);
  });
});
