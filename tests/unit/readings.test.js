import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { READING_ADVICE } from '../../src/content/readings.js';
import { fitWorkout, getUsualDay } from '../../src/domain/check-in.js';
import { getHoldReason } from '../../src/domain/health.js';
import {
  applyPressure,
  compareDays,
  getDailyAverages,
  getSugarNow,
  isValidPressure,
  isValidSugar,
  isWorthShowing,
  ratePressure,
  rateSugar,
} from '../../src/domain/readings.js';
import { buildWeek } from '../../src/domain/schedule.js';
import { NOW, TODAY, createProfile, daysAgo } from './helpers.js';

const HOUR = 3_600_000;
const pressure = (sys, dia, ago = 0) => ({
  type: 'bp',
  sys,
  dia,
  date: daysAgo(ago),
  at: NOW - ago * 24 * HOUR,
});
const sugar = (v, unit = 'mg', at = NOW) => ({ type: 'glu', v, unit, when: 'other', date: TODAY, at });
const onMedicine = createProfile({ health: ['t2'], check: { sym: 'no', meds: 'yes' } });

describe('ratePressure', () => {
  it('uses the higher risk of the two numbers, right at each limit', () => {
    const expected = [
      [120, 80, 'ok'],
      [159, 99, 'ok'],
      [160, 80, 'high'],
      [120, 100, 'high'],
      [179, 119, 'high'],
      [180, 80, 'urgent'],
      [130, 120, 'urgent'],
      [90, 60, 'ok'],
      [89, 60, 'low'],
      [100, 59, 'low'],
      [165, 55, 'high'],
    ];
    for (const [sys, dia, rating] of expected)
      assert.equal(ratePressure({ sys, dia }), rating, `${sys}/${dia}`);
  });
});

describe('rateSugar', () => {
  it('is right at each limit in both units', () => {
    const expected = [
      [3.9, 'mmol', 'low'],
      [4, 'mmol', 'snack'],
      [6.9, 'mmol', 'snack'],
      [7, 'mmol', 'ok'],
      [12.9, 'mmol', 'ok'],
      [13, 'mmol', 'easy'],
      [16.6, 'mmol', 'easy'],
      [71, 'mg', 'low'],
      [72, 'mg', 'snack'],
      [125, 'mg', 'snack'],
      [126, 'mg', 'ok'],
      [234, 'mg', 'easy'],
      [299, 'mg', 'easy'],
      [300, 'mg', 'high'],
      [16.7, 'mmol', 'high'],
    ];
    for (const [v, unit, rating] of expected)
      assert.equal(rateSugar({ v, unit }, onMedicine), rating, `${v} ${unit}`);
  });

  it('asks for a snack only when a medicine could push it lower, or might', () => {
    const rateWith = (meds) => rateSugar({ v: 85, unit: 'mg' }, createProfile({ check: { meds } }));
    assert.deepEqual(['yes', 'dk', 'no', undefined].map(rateWith), ['snack', 'snack', 'ok', 'ok']);
  });

  it('counts for three hours', () => {
    assert.equal(getSugarNow({ a: sugar(60) }, onMedicine, NOW + 2 * HOUR), 'low');
    assert.equal(getSugarNow({ a: sugar(60) }, onMedicine, NOW + 4 * HOUR), null);
    const treated = { a: sugar(60), b: sugar(130, 'mg', NOW + HOUR / 4) };
    assert.equal(getSugarNow(treated, onMedicine, NOW + HOUR / 2), 'ok');
  });
});

it('has advice for every result, and stops the dangerous ones', () => {
  const stops = (type) =>
    Object.entries(READING_ADVICE[type])
      .filter(([, advice]) => advice.stops)
      .map(([key]) => key);
  assert.deepEqual(stops('bp').sort(), ['high', 'urgent']);
  assert.deepEqual(stops('glu').sort(), ['high', 'low']);
});

describe('applyPressure', () => {
  const holdAfter = (profile, reading) =>
    getHoldReason({ ...profile, check: applyPressure(profile, reading, TODAY) });

  it('closes workouts for anybody with a high reading, and opens them with a lower one', () => {
    for (const health of [[], ['chol'], ['bp']]) {
      const profile = createProfile({
        health,
        check: { sym: 'no', bp: health.includes('bp') ? 'ok' : undefined },
      });
      assert.equal(holdAfter(profile, pressure(165, 85)), 'pressureHigh');
      const held = { ...profile, check: applyPressure(profile, pressure(165, 85), TODAY) };
      assert.equal(holdAfter(held, pressure(140, 85)), null);
    }
  });

  it('answers the question from setup, but not with an old reading', () => {
    const unknown = createProfile({ health: ['bp'], check: { sym: 'no', bp: 'dk' } });
    assert.equal(getHoldReason(unknown), 'pressureUnknown');
    assert.equal(holdAfter(unknown, pressure(130, 80)), null);
    assert.equal(holdAfter(unknown, pressure(130, 80, 45)), 'pressureUnknown');
    assert.equal(holdAfter(unknown, pressure(170, 80, 45)), 'pressureHigh');
  });

  it('never lifts another reason to wait', () => {
    const symptoms = createProfile({ health: ['bp', 'heart'], check: { sym: 'yes', bp: 'high' } });
    assert.equal(holdAfter(symptoms, pressure(120, 80)), 'symptoms');
    const heart = createProfile({ health: ['bp', 'heart'], check: { sym: 'no', heart: 'no', bp: 'ok' } });
    assert.equal(holdAfter(heart, pressure(120, 80)), 'heart');
  });

  it('forgets a deleted high reading only when setup never asked', () => {
    assert.equal(holdAfter(createProfile({ check: { sym: 'no', bp: 'high' } }), undefined), null);
    const asked = createProfile({ health: ['bp'], check: { sym: 'no', bp: 'high' } });
    assert.equal(holdAfter(asked, undefined), 'pressureHigh');
  });
});

it('makes the workout lighter when blood sugar is high', () => {
  const profile = createProfile();
  const checkIn = { ...getUsualDay(profile), feel: 'strong' };
  const context = { workout: buildWeek(profile)[0], profile, sessions: {}, checkIn, today: TODAY };
  assert.deepEqual([fitWorkout(context).ease, Boolean(fitWorkout(context).pushOn)], [null, true]);
  const easy = fitWorkout({ ...context, isEasyDay: true });
  assert.deepEqual([easy.ease, easy.pushOn], ['day', null]);
});

describe('trends', () => {
  const toValues = ({ sys, dia }) => [sys, dia];

  it('averages each day before comparing', () => {
    const readings = [pressure(150, 90, 3), pressure(130, 80, 3), pressure(120, 70, 1)];
    assert.deepEqual(getDailyAverages(readings, toValues), [
      { date: daysAgo(3), values: [140, 85] },
      { date: daysAgo(1), values: [120, 70] },
    ]);
  });

  it('waits for six days, and never compares a day with itself', () => {
    const days = (count) =>
      Array.from({ length: count }, (_, i) => ({ date: daysAgo(count - i), values: [i] }));
    assert.equal(compareDays(days(5)), null);
    assert.deepEqual(compareDays(days(6)), { count: 3, before: [1], after: [4] });
    assert.deepEqual(compareDays(days(20)), { count: 5, before: [2], after: [17] });
  });

  it('suggests a doctor when readings stay raised in somebody without the condition', () => {
    const days = [136, 138, 134].map((sys, i) => ({ date: daysAgo(3 - i), values: [sys, 80] }));
    assert.equal(isWorthShowing(days, createProfile()), true);
    assert.equal(isWorthShowing(days, createProfile({ health: ['bp'] })), false);
    assert.equal(isWorthShowing(days.slice(1), createProfile()), false);
  });
});

it('rejects numbers no monitor would show', () => {
  assert.ok(isValidPressure({ sys: 128, dia: 82 }));
  for (const [sys, dia] of [
    [80, 120],
    [12.8, 8.2],
    [null, 80],
    [120, null],
    [300, 80],
  ]) {
    assert.ok(!isValidPressure({ sys, dia }));
  }
  assert.ok(isValidSugar({ v: 5.8, unit: 'mmol' }) && isValidSugar({ v: 105, unit: 'mg' }));
  assert.ok(!isValidSugar({ v: 5.8, unit: 'mg' }) && !isValidSugar({ v: 105, unit: 'mmol' }));
});
