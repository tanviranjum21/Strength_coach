import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getNeed } from '../../src/content/alternatives.js';
import {
  DIFFICULTY,
  getAlternatives,
  getFewer,
  getLighter,
  moveToEnd,
  replaceEntry,
} from '../../src/domain/alternatives.js';
import { countRunMinutes, getRunClock } from '../../src/domain/cardio.js';
import { EXERCISES, EXERCISE_BY_ID } from '../../src/domain/exercises.js';

const profile = { eq: 'g', level: 'new', sore: [], health: [], unit: 'kg' };
const ids = (...args) => getAlternatives(...args).map(({ id }) => id);

test('every exercise has a difficulty, and says what it needs', () => {
  for (const { id, equipment } of EXERCISES) {
    assert.ok(DIFFICULTY[id] >= 1 && DIFFICULTY[id] <= 4, id);
    if (equipment !== 'b') assert.ok(getNeed(id), id);
  }
  assert.equal(Object.keys(DIFFICULTY).length, EXERCISES.length);
});

test('a machine that is taken gets the nearest match, and nothing advanced', () => {
  for (const { id } of EXERCISES) {
    const found = getAlternatives(id, profile);
    assert.ok(found.length > 0, `${id} has none`);
    assert.ok(!found.some((other) => other.id === id || other.advanced), id);
    assert.ok(
      found[0].muscles.some((muscle) => EXERCISE_BY_ID[id].muscles.includes(muscle)),
      id,
    );
  }
  assert.equal(ids('legp', profile)[0], 'hack');
  assert.ok(!ids('legp', profile, { taken: ['hack'] }).includes('hack'));
});

test('too hard never offers something harder', () => {
  for (const { id } of EXERCISES)
    for (const other of ids(id, profile, { reason: 'hard' })) assert.ok(DIFFICULTY[other] <= DIFFICULTY[id]);
});

test('pain leaves out what loads the same joints', () => {
  for (const { id, stresses = [] } of EXERCISES)
    for (const other of getAlternatives(id, profile, { reason: 'pain' }))
      assert.ok(!stresses.some((joint) => other.stresses?.includes(joint)), `${id}: ${other.id}`);
});

test('lighter is a real weight below, or nothing', () => {
  assert.equal(getLighter(35, EXERCISE_BY_ID.legp, 'kg'), 25);
  assert.equal(getLighter(5, EXERCISE_BY_ID.legp, 'kg'), null);
  assert.equal(getLighter(null, EXERCISE_BY_ID.pushup, 'kg'), null);
  assert.equal(getFewer(10, EXERCISE_BY_ID.legp), 7);
  assert.equal(getFewer(3, EXERCISE_BY_ID.legp), null);
  assert.equal(getFewer(30, EXERCISE_BY_ID.plank), 20);
});

test('changing an exercise never loses sets that were done', () => {
  const old = { id: 'a', sets: [{ done: true }, { done: false }] };
  const rest = { id: 'c', sets: [] };
  const next = { id: 'b', sets: [{ done: false }] };
  assert.deepEqual(replaceEntry([old, rest], 0, next), {
    ex: [{ id: 'a', sets: [{ done: true }] }, next, rest],
    index: 1,
  });
  assert.deepEqual(replaceEntry([{ id: 'a', sets: [{ done: false }] }, rest], 0, next).ex, [next, rest]);
  assert.deepEqual(moveToEnd(['a', 'b', 'c'], 0), ['b', 'c', 'a']);
});

test('the cardio clock counts from when it began, and stops at the plan', () => {
  const run = { entry: { type: 'Walk', min: 10 }, easy: 1, before: 0, since: 0 };
  const at = (seconds, changes) => getRunClock({ ...run, ...changes }, seconds * 1000);
  // Zero is a real time here, but not a start.
  const since = 1000;
  assert.deepEqual(at(31, { since }), { elapsed: 30, left: 570, isOver: false, phase: 'warm' });
  assert.equal(at(61, { since }).phase, 'steady');
  assert.equal(at(541, { since }).phase, 'cool');
  assert.deepEqual(at(9999, { since }), { elapsed: 600, left: 0, isOver: true, phase: 'over' });
  assert.equal(at(9999, { since: null, before: 90_000 }).elapsed, 90);
  assert.deepEqual(
    [29, 30, 200, 600].map((elapsed) => countRunMinutes({ elapsed })),
    [0, 1, 3, 10],
  );
});
