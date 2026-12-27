import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WHOLE_DAYS_FROM, getStreak, getWeeksInARow, getWorkoutStreak } from '../../src/domain/streak.js';
import { addDays } from '../../src/domain/dates.js';
import { getTrainedDays } from '../../src/domain/training.js';
import { TODAY, byId, createSession, daysAgo } from './helpers.js';

const trainedOn = (...ago) =>
  getTrainedDays({ sessions: byId(...ago.map((count) => createSession(count, 'cpress', []))) });
// TODAY is a Wednesday, so these days ago are Wed, Mon, Fri, Wed, Mon.
const mondayWednesdayFriday = { days: [1, 3, 5], since: daysAgo(30) };

describe('getWorkoutStreak', () => {
  it('counts each planned day that was trained', () => {
    assert.equal(getWorkoutStreak(trainedOn(0, 2, 5, 7), mondayWednesdayFriday, TODAY), 4);
  });

  it('does not break before today is over', () => {
    assert.equal(getWorkoutStreak(trainedOn(2, 5), mondayWednesdayFriday, TODAY), 2);
  });

  it('accepts a planned day done one day late', () => {
    assert.equal(getWorkoutStreak(trainedOn(1, 5), mondayWednesdayFriday, TODAY), 2);
  });

  it('ends at a planned day that was missed', () => {
    assert.equal(getWorkoutStreak(trainedOn(0, 5, 7), mondayWednesdayFriday, TODAY), 1);
  });

  it('allows up to a week between workouts before days are chosen', () => {
    assert.equal(getWorkoutStreak(trainedOn(1, 6, 12), undefined, TODAY), 3);
    assert.equal(getWorkoutStreak(trainedOn(1, 9), undefined, TODAY), 1);
  });
});

it('counts weeks in a row, without holding the current week against anyone', () => {
  assert.equal(getWeeksInARow(trainedOn(4, 11, 18), TODAY), 3);
  assert.equal(getWeeksInARow(trainedOn(0, 11), TODAY), 1);
});

describe('getStreak', () => {
  const at = (count) => addDays(WHOLE_DAYS_FROM, count);
  const log = (...days) => ({
    sessions: {},
    practice: {},
    days: Object.fromEntries(
      days.map(([count, full]) => [at(count), { date: at(count), kept: { water: true }, full }]),
    ),
  });

  it('counts finished days, not days with one tap', () => {
    assert.equal(getStreak(log([0, true], [1, true], [2]), undefined, at(2)), 2);
  });

  it('forgives one day and not two', () => {
    assert.equal(getStreak(log([0, true], [1], [2, true]), undefined, at(2)), 2);
    assert.equal(getStreak(log([0, true], [1], [2], [3, true]), undefined, at(3)), 1);
  });

  it('keeps the days earned before the rule', () => {
    assert.equal(getStreak(log([-2], [-1], [0, true]), undefined, at(0)), 3);
  });
});
