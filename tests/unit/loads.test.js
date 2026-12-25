import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, daysBetween, mondayOf } from '../../src/domain/dates.js';
import { EXERCISE_BY_ID } from '../../src/domain/exercises.js';
import { convertWeight, platesPerSide, warmUpSets } from '../../src/domain/loads.js';

describe('loads', () => {
  it('works out the plates for each side', () => {
    assert.deepEqual(platesPerSide(100, 'kg').plates, [25, 15]);
    assert.deepEqual(platesPerSide(20, 'kg').plates, []);
    assert.equal(platesPerSide(15, 'kg'), null);
  });

  it('converts between units and back', () => {
    assert.equal(convertWeight(100, 'kg', 'lb'), 220.5);
    assert.equal(convertWeight(220.5, 'lb', 'kg'), 100);
    assert.equal(convertWeight(null, 'kg', 'lb'), null);
  });

  it('warms up in rising steps that stay below the working weight', () => {
    const weights = warmUpSets(100, EXERCISE_BY_ID.bsq, 'kg').map(({ weight }) => weight);
    assert.deepEqual(weights, [50, 70, 85]);
    assert.deepEqual(warmUpSets(20, EXERCISE_BY_ID.bsq, 'kg'), []);
  });
});

describe('dates', () => {
  it('crosses month, leap day and clock changes', () => {
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(daysBetween('2026-03-01', '2026-04-01'), 31);
  });

  it('starts weeks on Monday', () => {
    assert.equal(mondayOf('2026-06-21'), '2026-06-15');
    assert.equal(mondayOf('2026-06-15'), '2026-06-15');
  });
});
