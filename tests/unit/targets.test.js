import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getCardioToday } from '../../src/domain/targets.js';

describe('getCardioToday', () => {
  const week = { goal: 90, before: 0, isTrainingDay: false, trainingDaysLeft: 3, daysLeft: 7 };

  it('is short after a workout, and more between workouts', () => {
    assert.equal(getCardioToday({ ...week, isTrainingDay: true }), 10);
    assert.equal(getCardioToday(week), 15);
  });

  it('ends with the week done, and never asks for hours at once', () => {
    assert.equal(getCardioToday({ ...week, before: 90 }), 0);
    assert.equal(getCardioToday({ ...week, goal: 200, trainingDaysLeft: 0, daysLeft: 1 }), 40);
  });
});
