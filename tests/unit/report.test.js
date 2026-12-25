import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildReport } from '../../src/domain/report.js';
import { TODAY, byId, createProfile, createSession, daysAgo } from './helpers.js';

const empty = { profile: createProfile(), sessions: {}, cardio: {}, weights: {}, readings: {} };
const pressure = (ago, sys, dia) => ({ type: 'bp', date: daysAgo(ago), at: -ago, sys, dia });
const sugar = (ago, v, unit, when) => ({ type: 'glu', date: daysAgo(ago), at: -ago, v, unit, when });

describe('buildReport', () => {
  it('is empty when nothing was logged in that time', () => {
    assert.equal(buildReport(empty, 12, TODAY), null);
    const old = { ...empty, sessions: byId(createSession(90, 'cpress', [[40, 10]])) };
    assert.equal(buildReport(old, 12, TODAY), null);
    assert.equal(buildReport(old, 26, TODAY).workouts.count, 1);
  });

  it('counts exactly the days in the period', () => {
    const sessions = byId(createSession(27, 'cpress', [[40, 10]]), createSession(28, 'cpress', [[40, 10]]));
    const report = buildReport({ ...empty, sessions }, 4, TODAY);
    assert.deepEqual([report.workouts.count, report.from], [1, daysAgo(27)]);
  });

  it('averages over the weeks somebody has logged, not the whole period', () => {
    const sessions = byId(...[13, 10, 6, 3].map((ago) => createSession(ago, 'cpress', [[40, 10]])));
    const cardio = { a: { date: daysAgo(5), min: 60 } };
    const report = buildReport({ ...empty, sessions, cardio }, 12, TODAY);
    assert.deepEqual([report.workouts.perWeek, report.cardioPerWeek], [2, 30]);
  });

  it('sums up blood pressure by day and counts every high reading', () => {
    const readings = { a: pressure(4, 170, 90), b: pressure(4, 150, 80), c: pressure(2, 130, 101) };
    const { pressure: result } = buildReport({ ...empty, readings }, 4, TODAY);
    assert.deepEqual(result.average, [145, 93]);
    assert.deepEqual([result.upper, result.lower, result.high], [[130, 170], [80, 101], 2]);
  });

  it('keeps times of day apart and shows one unit', () => {
    const readings = {
      a: sugar(3, 180, 'mg', 'after'),
      b: sugar(2, 3.5, 'mmol', 'fasting'),
      c: sugar(1, 6, 'mmol', 'fasting'),
    };
    const { sugar: result } = buildReport({ ...empty, readings }, 4, TODAY);
    assert.deepEqual([result.unit, result.count, result.low, result.high], ['mmol', 3, 1, 0]);
    assert.deepEqual(result.times, [
      { when: 'after', count: 1, average: 10, range: [10, 10] },
      { when: 'fasting', count: 2, average: 4.75, range: [3.5, 6] },
    ]);
  });

  it('leaves out unfinished workouts, and gains from before the period', () => {
    const sessions = byId(
      createSession(60, 'cpress', [[20, 10]]),
      createSession(10, 'cpress', [[40, 10]]),
      createSession(1, 'cpress', [[60, 10]], { status: 'active' }),
    );
    const report = buildReport({ ...empty, sessions }, 4, TODAY);
    assert.deepEqual([report.workouts.count, report.gains], [1, []]);
  });
});
