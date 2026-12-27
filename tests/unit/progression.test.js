import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EXERCISE_BY_ID } from '../../src/domain/exercises.js';
import { getNextTarget, getPersonalBests } from '../../src/domain/progression.js';
import { NOW, byId, createProfile, createSession } from './helpers.js';

const CHEST_PRESS = 'cpress';
const [LOW, HIGH] = EXERCISE_BY_ID[CHEST_PRESS].reps;
const slot = { ex: CHEST_PRESS, sets: 3 };
const three = (weight, reps) => [1, 2, 3].map(() => [weight, reps]);
const next = (sessions, profile = createProfile(), ease = null) =>
  getNextTarget(profile, byId(...sessions), slot, ease, NOW);

describe('getNextTarget', () => {
  it('gives a first weight and says that it is one', () => {
    assert.ok(next([]).w > 0);
    assert.equal(next([]).r, LOW);
    assert.equal(next([]).isStart, true);
  });

  it('adds a rep inside the range', () => {
    const { w, r } = next([createSession(2, CHEST_PRESS, three(40, LOW))]);
    assert.deepEqual([w, r], [40, LOW + 1]);
  });

  it('adds weight and starts the reps again at the top of the range', () => {
    const { w, r } = next([createSession(2, CHEST_PRESS, three(40, HIGH))]);
    assert.deepEqual([w, r], [42.5, LOW]);
  });

  it('holds the weight when the last session felt very hard', () => {
    const { w, r } = next([createSession(2, CHEST_PRESS, three(40, HIGH), { effort: 'hard' })]);
    assert.deepEqual([w, r], [40, HIGH]);
  });

  it('drops the weight only after two sessions below the range', () => {
    const miss = (ago) => createSession(ago, CHEST_PRESS, three(40, LOW - 2));
    assert.equal(next([miss(2)]).w, 40);
    assert.equal(next([miss(2), miss(5)]).w, 35);
  });

  it('eases back in after more than three weeks away', () => {
    assert.equal(next([createSession(30, CHEST_PRESS, three(40, HIGH))]).w, 35);
  });

  it('takes off a set and some weight in a lighter week', () => {
    const { sets, w } = next([createSession(2, CHEST_PRESS, three(40, HIGH))], createProfile(), 'week');
    assert.deepEqual([sets, w], [2, 35]);
  });

  it('converts old weights when the unit changes', () => {
    const { w } = next([createSession(2, CHEST_PRESS, three(100, LOW))], createProfile({ unit: 'lb' }));
    assert.equal(w, 220.5);
  });

  it('ignores sets that were not ticked', () => {
    const session = createSession(2, CHEST_PRESS, three(40, HIGH));
    session.ex[0].sets.forEach((set) => (set.done = false));
    assert.equal(next([session]).isStart, true);
  });
});

describe('getPersonalBests', () => {
  const first = createSession(9, CHEST_PRESS, [[40, 8]]);
  it('reports an exercise that beat every earlier session', () => {
    const better = createSession(2, CHEST_PRESS, [[45, 8]]);
    assert.deepEqual(
      getPersonalBests(byId(first, better), better).map(({ id }) => id),
      [CHEST_PRESS],
    );
  });

  it('does not call the first session, or an equal one, a personal best', () => {
    const equal = createSession(2, CHEST_PRESS, [[40, 8]]);
    assert.deepEqual(getPersonalBests(byId(first), first), []);
    assert.deepEqual(getPersonalBests(byId(first, equal), equal), []);
  });
});
