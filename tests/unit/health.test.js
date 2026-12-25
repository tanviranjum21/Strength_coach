import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EXERCISE_BY_ID } from '../../src/domain/exercises.js';
import { adaptExercise, clearHold, getHoldReason } from '../../src/domain/health.js';
import { getNextTarget } from '../../src/domain/progression.js';
import { buildWeek, getSwapOptions } from '../../src/domain/schedule.js';
import { getProteinGoal } from '../../src/domain/targets.js';
import { NOW, TODAY, byId, createProfile, createSession } from './helpers.js';

const LEVELS = ['new', 'some', 'exp'];
const EQUIPMENT = ['g', 'd', 'b'];
const DAYS = [2, 3, 4, 5];
const SORE = [[], ['knee'], ['back'], ['shoulder'], ['knee', 'back', 'shoulder']];

/** Every profile that setup can produce, with the given condition. */
function* everyProfile(health) {
  for (const level of LEVELS)
    for (const eq of EQUIPMENT)
      for (const days of DAYS)
        for (const sore of SORE) yield createProfile({ level, eq, days, sore, health });
}

describe('the plan for high blood pressure and heart disease', () => {
  for (const condition of ['bp', 'heart']) {
    it(`never plans or offers a straining exercise (${condition})`, () => {
      for (const profile of everyProfile([condition])) {
        for (const slot of buildWeek(profile).flatMap(({ slots }) => slots)) {
          const offered = getSwapOptions(slot.pat, profile).map(({ id }) => id);
          for (const id of [slot.ex, ...offered]) {
            assert.ok(!EXERCISE_BY_ID[id].advanced, id);
            assert.ok(!['pike', 'plank', 'splank', 'bpullup'].includes(id), id);
          }
        }
      }
    });

    it(`keeps sets at 10 reps or more (${condition})`, () => {
      const profile = createProfile({ health: [condition] });
      for (const slot of buildWeek(profile).flatMap(({ slots }) => slots)) {
        const exercise = adaptExercise(EXERCISE_BY_ID[slot.ex], profile);
        if (!exercise.timed) assert.ok(exercise.reps[0] >= 10 && exercise.reps[1] >= 15, slot.ex);
      }
    });
  }

  it('ignores a swap saved before the condition was added', () => {
    const plansPlank = (health) =>
      buildWeek(createProfile({ eq: 'b', health, swaps: { '0:core': 'plank' } }))[0].slots.some(
        ({ ex }) => ex === 'plank',
      );
    assert.equal(plansPlank([]), true);
    assert.equal(plansPlank(['bp']), false);
  });

  it('never makes a double jump in weight', () => {
    const profile = createProfile({ health: ['bp'] });
    const sets = [1, 2, 3].map(() => [100, 20]);
    const session = createSession(2, 'legp', sets, { effort: 'easy' });
    const target = getNextTarget(profile, byId(session), { ex: 'legp', sets: 3 }, false, NOW);
    assert.equal(target.w, 105);
  });
});

describe('getHoldReason', () => {
  const reasonFor = (health, check) => getHoldReason(createProfile({ health, check }));

  it('holds anyone with warning symptoms, with or without a condition', () => {
    assert.equal(reasonFor([], { sym: 'yes' }), 'symptoms');
    assert.equal(reasonFor(['heart'], { sym: 'yes', heart: 'yes' }), 'symptoms');
  });

  it('holds heart disease until a doctor has agreed', () => {
    assert.equal(reasonFor(['heart'], { sym: 'no' }), 'heart');
    assert.equal(reasonFor(['heart'], { sym: 'no', heart: 'no' }), 'heart');
    assert.equal(reasonFor(['heart'], { sym: 'no', heart: 'yes' }), null);
  });

  it('holds high or unknown blood pressure', () => {
    assert.equal(reasonFor(['bp'], { sym: 'no', bp: 'high' }), 'pressureHigh');
    assert.equal(reasonFor(['bp'], { sym: 'no', bp: 'dk' }), 'pressureUnknown');
    assert.equal(reasonFor(['bp'], { sym: 'no', bp: 'ok' }), null);
  });

  it('clears one reason at a time', () => {
    const profile = createProfile({ health: ['heart', 'bp'], check: { sym: 'no', heart: 'no', bp: 'high' } });
    const afterHeart = { ...profile, check: clearHold(profile.check, 'heart', TODAY) };
    assert.equal(getHoldReason(afterHeart), 'pressureHigh');
    const afterBoth = { ...profile, check: clearHold(afterHeart.check, 'pressureHigh', TODAY) };
    assert.equal(getHoldReason(afterBoth), null);
  });

  it('lets people without a condition train', () => {
    assert.equal(reasonFor([], { sym: 'no' }), null);
    assert.equal(getHoldReason({}), null);
  });
});

it('sets a lower protein goal where kidney trouble is more common', () => {
  const weight = { w: 90, unit: 'kg' };
  assert.equal(getProteinGoal(createProfile(), weight), 145);
  assert.equal(getProteinGoal(createProfile({ health: ['t2'] }), weight), 110);
  assert.equal(getProteinGoal(createProfile(), undefined), null);
});
