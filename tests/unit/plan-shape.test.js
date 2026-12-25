import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MISTAKES } from '../../src/content/mistakes.js';
import { MOVEMENTS } from '../../src/content/movements.js';
import { HABITS } from '../../src/content/habits.js';
import { MILESTONE_KINDS, compareWeight } from '../../src/content/milestones.js';
import { STYLES } from '../../src/content/plan-options.js';
import { estimateMinutes, fitWorkout } from '../../src/domain/check-in.js';
import { EXERCISES, EXERCISE_BY_ID } from '../../src/domain/exercises.js';
import { getDailyHabits } from '../../src/domain/habits.js';
import { adaptExercise } from '../../src/domain/health.js';
import { MILESTONES, getMilestones } from '../../src/domain/milestones.js';
import { buildWeek, getNextWorkoutIndex } from '../../src/domain/schedule.js';
import { getStyle, getStyles } from '../../src/domain/splits.js';
import { getNextTarget } from '../../src/domain/progression.js';
import { createProfile } from './helpers.js';

const EVERY_STYLE = [2, 3, 4, 5].flatMap((days) => getStyles(days).map((style) => ({ days, style })));
const setsOf = (week) => week.flatMap(({ slots }) => slots.map(({ sets }) => sets));

describe('exercise guides', () => {
  it('gives every exercise a demo and three mistakes', () => {
    for (const { id } of EXERCISES) {
      assert.equal(MOVEMENTS[id]?.poses.length, 2, `demo of ${id}`);
      assert.equal(MOVEMENTS[id].steps.length, 2, `steps of ${id}`);
      assert.equal(MISTAKES[id]?.length, 3, `mistakes of ${id}`);
    }
    assert.equal(Object.keys(MISTAKES).length, EXERCISES.length);
    assert.equal(Object.keys(MOVEMENTS).length, EXERCISES.length);
  });
});

describe('shaping a plan', () => {
  it('never repeats an exercise or a key within a workout', () => {
    for (const shape of EVERY_STYLE) {
      assert.ok(STYLES[shape.style], shape.style);
      for (const eq of ['g', 'd', 'b']) {
        for (const { name, slots } of buildWeek(createProfile({ ...shape, eq }))) {
          const label = `${shape.days} ${shape.style} ${eq} ${name}`;
          assert.ok(slots.length >= 3, label);
          assert.equal(new Set(slots.map(({ ex }) => ex)).size, slots.length, label);
          assert.equal(new Set(slots.map(({ key }) => key)).size, slots.length, label);
        }
      }
    }
  });

  it('falls back to the default when a style does not fit the days', () => {
    assert.equal(getStyle({ days: 3, style: 'mix' }), 'full');
    assert.equal(getStyle({ days: 4 }), 'ul');
  });

  it('fits every workout to the time chosen', () => {
    for (const shape of EVERY_STYLE) {
      for (const length of ['30', '45', '60']) {
        for (const { name, slots } of buildWeek(createProfile({ ...shape, length, level: 'exp' }))) {
          assert.ok(estimateMinutes(slots) <= Number(length), `${shape.style} ${name} in ${length}`);
          assert.ok(slots.length >= 3);
        }
      }
    }
  });

  it('gives priority muscles more sets, except on a gentle plan', () => {
    const count = (profile) => setsOf(buildWeek(createProfile(profile))).reduce((a, b) => a + b);
    assert.ok(count({ priority: ['Chest'] }) > count({}));
    assert.equal(count({ priority: ['Chest'], health: ['bp'] }), count({ health: ['bp'] }));
  });

  it('keeps changes made by hand within safe limits', () => {
    const [{ slots }] = buildWeek(createProfile({ health: ['bp'] }));
    const edits = { sets: { [slots[0].key]: 6 }, off: slots.slice(1).map(({ key }) => key), added: {} };
    const [day] = buildWeek(createProfile({ health: ['bp'], edits }));
    assert.deepEqual([day.slots.length, day.slots[0].sets], [1, 3]);
  });

  it('never empties a workout, and leaves out additions that are not allowed', () => {
    const plain = buildWeek(createProfile({ eq: 'b' }));
    const off = plain[0].slots.map(({ key }) => key);
    const [day] = buildWeek(createProfile({ eq: 'b', edits: { off, added: { 0: ['dl', 'nonsense'] } } }));
    assert.equal(day.slots.length, 1);
    assert.equal(day.slots[0].ex, plain[0].slots[0].ex);
  });

  it('changes rep ranges for weights only, and never on a gentle plan', () => {
    const reps = (id, profile) => adaptExercise(EXERCISE_BY_ID[id], createProfile(profile)).reps;
    assert.deepEqual(reps('bench', { reps: 'heavy' }), [5, 8]);
    assert.deepEqual(reps('pushup', { reps: 'heavy' }), EXERCISE_BY_ID.pushup.reps);
    assert.deepEqual(reps('bench', { reps: 'heavy', health: ['bp'] }), [10, 15]);
  });

  it('starts from the first workout after a change of style', () => {
    const session = { status: 'done', days: 3, day: 0, start: 1, date: '2026-01-01', ex: [] };
    assert.equal(getNextWorkoutIndex(createProfile({ days: 3 }), { a: session }), 1);
    assert.equal(getNextWorkoutIndex(createProfile({ days: 3, style: 'ppl' }), { a: session }), 0);
  });
});

describe('a shaped plan on an unusual day', () => {
  it('never offers one exercise twice in a workout', () => {
    for (const shape of EVERY_STYLE) {
      const profile = createProfile(shape);
      for (const workout of buildWeek(profile)) {
        for (const place of ['g', 'd', 'b']) {
          for (const sore of [[], ['knee'], ['back', 'shoulder']]) {
            const checkIn = { time: 'full', place, sore, feel: 'ok' };
            const { slots } = fitWorkout({ workout, profile, sessions: {}, checkIn });
            const label = `${shape.style} ${workout.name} ${place} ${sore}`;
            assert.ok(slots.length > 0, label);
            assert.equal(new Set(slots.map(({ ex }) => ex)).size, slots.length, label);
          }
        }
      }
    }
  });

  it('takes weight off when somebody moves to more reps', () => {
    const start = Date.now() - 86_400_000;
    const sets = [1, 2, 3].map(() => ({ w: 100, r: 6, done: true }));
    const session = { id: 'a', date: '2026-01-01', start, status: 'done', unit: 'kg', days: 3, day: 0 };
    const sessions = { a: { ...session, ex: [{ id: 'bsq', sets }] } };
    const slot = { ex: 'bsq', sets: 3 };
    const target = getNextTarget(createProfile({ reps: 'light' }), sessions, slot);
    assert.deepEqual([target.w, target.r], [80, 10]);
    assert.equal(getNextTarget(createProfile(), sessions, slot).w, 100);
  });
});

describe('habits and milestones', () => {
  it('counts hard minutes twice, and lets a workout fill the movement goal', () => {
    const moveOf = (input) => getDailyHabits(input).find(({ key }) => key === 'move');
    assert.equal(moveOf({ cardio: [{ min: 11, hard: true }] }).isDone, true);
    assert.equal(moveOf({ cardio: [{ min: 11 }] }).isDone, false);
    assert.equal(moveOf({ sessions: [{}] }).isDone, true);
    for (const { key } of getDailyHabits({})) assert.ok(HABITS[key]);
  });

  it('adds up pounds as kilograms and names every step', () => {
    const session = (id, w) => ({
      id,
      date: `2026-01-0${id}`,
      start: id,
      status: 'done',
      unit: 'lb',
      ex: [{ id: 'bench', sets: [{ w, r: 5, done: true }] }],
    });
    const list = getMilestones({ a: session(1, 200), b: session(2, 220) });
    const byKind = Object.fromEntries(list.map((entry) => [entry.kind, entry]));
    assert.equal(Math.round(byKind.lifted.count), 953);
    assert.equal(byKind.bests.count, 1);
    assert.equal(byKind.workouts.next, 5);
    for (const [kind, steps] of Object.entries(MILESTONES)) {
      for (const step of steps) assert.ok(MILESTONE_KINDS[kind].name(step));
    }
  });

  it('compares a weight with something familiar', () => {
    assert.equal(compareWeight(3), null);
    assert.equal(compareWeight(640), 'about a grand piano');
    assert.equal(compareWeight(5_700), 'about 3 black cabs');
  });
});
