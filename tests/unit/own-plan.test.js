import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describeProblem } from '../../src/content/own-plan.js';
import { POSE_EXERCISES, getMovement } from '../../src/content/pose-exercises.js';
import { fitWorkout, getUsualDay } from '../../src/domain/check-in.js';
import { getExerciseEnergy } from '../../src/domain/energy.js';
import { EXERCISES, EXERCISE_BY_ID, MUSCLES } from '../../src/domain/exercises.js';
import { SAME_AS, matchesSearch } from '../../src/domain/exercise-names.js';
import { getMusclesWorked } from '../../src/domain/finish.js';
import { getAlternatives } from '../../src/domain/alternatives.js';
import { checkName, makeExercise, readMade, suggestMuscles } from '../../src/domain/own-exercise.js';
import { getNeededEquipment, moveReps, suggestName } from '../../src/domain/own-plan.js';
import { getNextTarget } from '../../src/domain/progression.js';
import { buildWeek, getNextWorkoutIndex, isLighterWeek } from '../../src/domain/schedule.js';
import { getSplit } from '../../src/domain/splits.js';
import { getTodaysTraining } from '../../src/domain/training.js';
import { learnExercises } from '../../src/services/known-exercises.js';
import { createProfile } from './helpers.js';

const answers = {
  name: 'Larsen press',
  muscle: 'Chest',
  helpers: ['Triceps'],
  kit: 'barbell',
  timed: false,
  low: 5,
  high: 8,
  sets: 5,
  rest: 180,
  cue: '',
};
const slot = (ex, changes = {}) => ({ ex, sets: 5, reps: [3, 5], rest: 180, ...changes });
const ownProfile = (days, changes = {}) =>
  createProfile({
    style: 'own',
    days: days.length,
    level: 'exp',
    eq: 'g',
    myWeek: { days, before: {} },
    ...changes,
  });
const MONDAY = {
  wd: 1,
  name: 'Push',
  slots: [slot('bench', { w: { w: 80, unit: 'kg' } }), slot('yoga-warrior')],
};
const FRIDAY = { wd: 5, name: 'Legs', slots: [slot('bsq')] };

describe('is it an exercise?', () => {
  it('lets the names through that gyms and yoga mats use', () => {
    const names = `JM press, Larsen press, Zottman curl, Leg curl, Pendlay row, Skull crushers, Farmer's walk, Good morning,
      Turkish get-up, Warrior 3, Cat-cow, Downward dog, Pec deck, Cable crossover, Nordic curls, Meadows row, Child's pose,
      Jumping jacks, Box jumps, Battle ropes, Ab wheel rollout, Wrist curl, Tibialis raise, Belt squat, Lat prayer,
      Chest supported T-bar row, Kettlebell swings, Copenhagen plank, Dragon flag, Sun salutation, 21s curl, Rack pull,
      Hang clean, Tricep rope pushdown, Hip abduction, Wall sit, Mountain climbers, Muscle-up, Ring dips, V-ups,
      Toes to bar, Rope climb, Sqaut jump, Reverse hyper, Incline Dumbbell Bench Press with pause`;
    const refused = names
      .split(/,\s+/)
      .filter((name) => checkName(name) && !['same', 'noMove'].includes(checkName(name).problem));
    assert.deepEqual(refused, []);
    assert.equal(checkName('Toes to bar'), null);
  });

  it('refuses what is not one, and says what to do', () => {
    const cases = {
      '': 'empty',
      ab: 'short',
      'Pizza press': 'other',
      'Phone curl': 'other',
      'Watching telly': 'noMove',
      Table: 'noMove',
      asdfgh: 'random',
      'aaaa press': 'random',
      Running: 'cardio',
      'www.site.com press': 'link',
      'Fuck press': 'rude',
      '💪 press': 'signs',
      '<b>press</b>': 'signs',
      12345: 'signs',
      'Buy my product press': 'tooNew',
    };
    for (const [name, problem] of Object.entries(cases)) {
      const found = checkName(name);
      assert.equal(found?.problem, problem, name);
      assert.ok(describeProblem(found).length > 10);
    }
  });

  it('asks how a new name is done, and knows a real answer from a random one', () => {
    assert.equal(checkName('Xkcdfgh press').problem, 'random');
    assert.equal(checkName('Gironda press').problem, 'explain');
    assert.equal(checkName('Gironda press', 'it is very nice indeed').problem, 'explain');
    assert.equal(checkName('Gironda press', 'Lie on a bench and push the bar up from your neck.'), null);
  });

  it('points at the one we have already', () => {
    for (const { name, id } of EXERCISES) assert.equal(checkName(name)?.same?.id, id, name);
    assert.equal(checkName('push ups').same.id, 'pushup');
  });

  it('finds an exercise by the name of the gym', () => {
    const cases = {
      'push up': 'pushup',
      pushups: 'pushup',
      'lateral raise': 'latr',
      RDL: 'rdl',
      chinup: 'pullup',
      'military press': 'ohp',
      'skull crushers': 'dtri',
      'curl hammer': 'ham',
      'row back': 'crow',
    };
    for (const [search, id] of Object.entries(cases))
      assert.ok(matchesSearch(EXERCISE_BY_ID[id], search), search);
    for (const [id, names] of Object.entries(SAME_AS)) {
      for (const name of names) assert.equal(checkName(name).same?.id, id, name);
    }
    assert.notEqual(checkName('Chin-up')?.problem, 'same');
  });

  it('suggests the muscles, and refuses one that cannot be right', () => {
    assert.equal(suggestMuscles('Leg curl')[0], 'Hamstrings');
    assert.equal(suggestMuscles('Hammer curl')[0], 'Biceps');
    assert.equal(suggestMuscles('Seated leg press')[0], 'Quads');
    assert.equal(
      makeExercise({ ...answers, muscle: 'Hamstrings' }, 'own-aaaa').problem.problem,
      'wrongMuscle',
    );
  });

  it('makes an exercise the rest of the app can use, and refuses wild numbers', () => {
    const { exercise, slot: made } = makeExercise(answers, 'own-aaaa1111');
    assert.deepEqual(made, { sets: 5, reps: [5, 8], rest: 180 });
    assert.equal(exercise.pattern, 'hpush');
    assert.equal(exercise.load, 'upper');
    assert.ok(exercise.barbell && exercise.made);
    for (const wrong of [{ low: 9 }, { high: 500 }, { sets: 0 }, { rest: 5 }, { low: NaN }, { kit: '' }]) {
      assert.ok(makeExercise({ ...answers, ...wrong }, 'own-aaaa').problem, JSON.stringify(wrong));
    }
  });

  it('leaves damaged rows out', () => {
    const { exercise } = makeExercise(answers, 'own-aaaa1111');
    const made = {
      'own-aaaa1111': exercise,
      bsq: exercise,
      'own-bbbb': { ...exercise, muscles: ['Wings'] },
      'own-cccc': null,
      'own-dddd': { ...exercise, reps: 'many' },
    };
    assert.deepEqual(
      readMade({ made }).map(({ id }) => id),
      ['own-aaaa1111'],
    );
    assert.deepEqual(readMade(null), []);
  });
});

describe('a week built by hand', () => {
  it('is used exactly as it was built', () => {
    const week = buildWeek(
      ownProfile([FRIDAY, MONDAY], { reps: 'light', length: '30', priority: ['Chest'] }),
    );
    assert.deepEqual(
      week.map(({ name }) => name),
      ['Push', 'Legs'],
    );
    const [bench] = week[0].slots;
    assert.deepEqual([bench.ex, bench.sets, bench.reps, bench.rest], ['bench', 5, [3, 5], 180]);
  });

  it('starts at the planned weight and moves within their own reps', () => {
    const profile = ownProfile([MONDAY]);
    const [bench] = buildWeek(profile)[0].slots;
    assert.deepEqual([getNextTarget(profile, {}, bench).w, getNextTarget(profile, {}, bench).r], [80, 3]);
    const session = (r) => ({
      a: {
        id: 'a',
        date: '2026-03-02',
        start: 1,
        status: 'done',
        unit: 'kg',
        ex: [{ id: 'bench', sets: Array(5).fill({ w: 80, r, done: true }) }],
      },
    });
    const now = 1 + 7 * 86_400_000;
    assert.equal(getNextTarget(profile, session(4), bench, null, now).r, 5);
    assert.equal(getNextTarget(profile, session(5), bench, null, now).w, 82.5);
  });

  it('knows the workout of the day', () => {
    const profile = ownProfile([MONDAY, FRIDAY], { rem: { days: [1, 5], since: '2026-03-01' } });
    const done = (date) => ({ a: { id: 'a', date, start: 1, status: 'done', ex: [] } });
    // 2 March 2026 is a Monday.
    assert.equal(getNextWorkoutIndex(profile, {}, '2026-03-02'), 0);
    assert.equal(getNextWorkoutIndex(profile, {}, '2026-03-03'), 0, 'missed yesterday');
    assert.equal(getNextWorkoutIndex(profile, done('2026-03-02'), '2026-03-02'), 1, 'done today');
    assert.equal(getNextWorkoutIndex(profile, done('2026-03-02'), '2026-03-03'), 1);
    assert.equal(getNextWorkoutIndex(profile, {}, '2026-03-04'), 1);
    assert.equal(getNextWorkoutIndex(profile, {}, '2026-03-06'), 1);
    assert.equal(getNextWorkoutIndex(ownProfile([MONDAY]), done('2026-03-02'), '2026-03-02'), 0);
  });

  it('puts yoga on the free days only', () => {
    const profile = ownProfile([MONDAY, { ...MONDAY, wd: 2 }], { train: 'mix' });
    const log = {
      sessions: { a: { id: 'a', date: '2026-03-02', start: 1, status: 'done', ex: [] } },
      practice: {},
    };
    assert.equal(getTodaysTraining(profile, log, '2026-03-03').kind, 'lift');
    assert.equal(getTodaysTraining(profile, log, '2026-03-04').kind, 'yoga');
  });

  it('still listens to health answers', () => {
    const profile = ownProfile(
      [{ ...MONDAY, slots: [slot('bsq'), slot('plank'), slot('yoga-downdog'), slot('legp')] }],
      {
        health: ['bp'],
      },
    );
    const [{ slots }] = buildWeek(profile);
    assert.ok(slots.every(({ sets }) => sets <= 3));
    assert.ok(!slots.some(({ ex }) => ['bsq', 'plank', 'yoga-downdog'].includes(ex)));
    assert.equal(new Set(slots.map(({ ex }) => ex)).size, slots.length);
    const only = ownProfile([{ ...MONDAY, slots: [slot('yoga-downdog')] }], { health: ['bp'] });
    assert.equal(buildWeek(only)[0].slots.length, 1);
  });

  it('fits the day like any other workout', () => {
    const profile = ownProfile([MONDAY]);
    const [workout] = buildWeek(profile);
    const checkIn = { ...getUsualDay(profile), place: 'b' };
    const plan = fitWorkout({ workout, profile, sessions: {}, checkIn });
    assert.equal(plan.slots[0].insteadOf, 'bench');
    assert.equal(plan.slots[0].reps, undefined);
    assert.equal(plan.slots[1].ex, 'yoga-warrior');
  });

  it('survives a week that is missing or does not add up', () => {
    for (const days of [1, 6, 7]) {
      assert.equal(buildWeek(createProfile({ style: 'own', days })).length, days);
      assert.equal(getSplit({ days, style: 'own' }).length, days);
    }
    assert.equal(isLighterWeek(ownProfile([MONDAY]), {}), false);
  });

  it('names a day after its muscles', () => {
    assert.equal(suggestName([slot('bench'), slot('dbp'), slot('pdown')]), 'Chest and triceps');
    assert.equal(suggestName([slot('yoga-tree')]), 'Yoga');
    assert.equal(suggestName([]), 'Workout');
  });

  it('keeps ranges in order and finds the equipment', () => {
    assert.deepEqual(moveReps([8, 8], 'low', 1), [9, 9]);
    assert.deepEqual(moveReps([8, 8], 'high', -1), [7, 7]);
    assert.deepEqual(moveReps([1, 50], 'low', -1), [1, 50]);
    assert.deepEqual(moveReps([20, 32], 'high', 1, true), [20, 35]);
    assert.equal(getNeededEquipment([MONDAY], 'b'), 'g');
    assert.equal(getNeededEquipment([], 'd'), 'd');
  });
});

describe('yoga and own exercises next to the library', () => {
  it('gives every pose what an exercise needs', () => {
    for (const pose of POSE_EXERCISES) {
      assert.ok(getMovement(pose.id), pose.id);
      assert.equal(EXERCISE_BY_ID[pose.id], pose);
      assert.ok(
        pose.muscles.every((muscle) => MUSCLES.includes(muscle)),
        pose.id,
      );
      assert.ok(pose.reps[0] <= pose.reps[1]);
    }
    assert.deepEqual(getAlternatives('yoga-tree', createProfile()), []);
  });

  it('counts no stretch as strength work', () => {
    const session = {
      id: 'a',
      date: '2026-03-02',
      start: 1,
      status: 'done',
      ex: [{ id: 'yoga-bridge', sets: [{ r: 30, done: true }] }],
    };
    assert.deepEqual(getMusclesWorked({ a: session }, session, ownProfile([MONDAY])), []);
    const kcal = (id) => getExerciseEnergy({ kilos: 80 }, { id, sets: [{ done: true }] });
    assert.ok(kcal('yoga-bridge') < kcal('pushup'));
  });

  it('works through a whole life of an own exercise', () => {
    const { exercise } = makeExercise(answers, 'own-life0001');
    learnExercises({ profile: { made: { 'own-life0001': exercise } }, sessions: {} });
    const profile = ownProfile([{ ...MONDAY, slots: [slot('own-life0001')] }]);
    const [planned] = buildWeek(profile)[0].slots;
    assert.equal(getNextTarget(profile, {}, planned).w, null, 'nobody can guess its weight');
    assert.ok(getAlternatives('own-life0001', profile, { reason: 'hard' }).length > 0);
  });

  it('stands in for one that got lost', () => {
    const ex = [{ id: 'own-lost0001', name: 'Meadows row', sets: [{ w: 40, r: 8, done: true }] }];
    learnExercises({ profile: null, sessions: { a: { ex } } });
    assert.equal(EXERCISE_BY_ID['own-lost0001'].name, 'Meadows row');
  });
});
