import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HABIT_KEYS,
  WHY_KEYS,
  getDaySteps,
  getJourney,
  getNextHabits,
  getMainWhy,
  getWhys,
  isHavingAHardTime,
  isTrainingDay,
  rankHabits,
  suggestStart,
  isWholeDay,
} from '../../src/domain/steps.js';
import { getStreak } from '../../src/domain/streak.js';
import { getTodaysTraining, getWeekGoal } from '../../src/domain/training.js';
import * as startWords from '../../src/content/start.js';
import * as stepWords from '../../src/content/steps.js';
import { TODAY, byId, createProfile, createSession, daysAgo } from './helpers.js';

const person = (changes) => createProfile({ why: 'strong', habits: ['water', 'walk'], ...changes });
const keysOf = (steps) => steps.map(({ key }) => key);
const daySteps = (options) => getDaySteps({ profile: person(), today: TODAY, ...options });
const keptOn = (...ago) =>
  Object.fromEntries(ago.map((n) => [daysAgo(n), { date: daysAgo(n), kept: { water: true } }]));
const streakOf = (days, sessions = {}, reminder) =>
  getStreak({ days, sessions, practice: {} }, reminder, TODAY);

describe('the start', () => {
  it('suggests something for every reason, and two habits', () => {
    for (const why of WHY_KEYS) {
      const { train, habits } = suggestStart({ why });
      assert.ok(train, why);
      assert.equal(habits.length, 2);
    }
    assert.equal(suggestStart({ why: 'private' }).train, 'none');
  });

  it('builds one plan around several reasons', () => {
    const start = (...whys) => suggestStart({ whys });
    assert.deepEqual(start('strong', 'calm'), {
      train: 'mix',
      focus: 'both',
      days: 3,
      habits: ['water', 'breathe'],
    });
    assert.equal(start('strong', 'weight').focus, 'fat');
    assert.equal(start('strong', 'weight').days, 3);
    assert.equal(start('calm', 'flexible').train, 'yoga');
    assert.equal(start('strong', 'private').train, 'lift');
    assert.equal(suggestStart({ whys: ['strong', 'calm'], life: 'family' }).days, 2);
    assert.deepEqual(suggestStart({ whys: ['weight'] }), suggestStart({ why: 'weight' }));
  });

  it('reads old profiles, and keeps a private reason out of reminders where it can', () => {
    assert.deepEqual(getWhys({ why: 'calm' }), ['calm']);
    assert.deepEqual(getWhys({}), []);
    assert.equal(getMainWhy(['private', 'calm']), 'calm');
    assert.equal(getMainWhy(['private']), 'private');
    assert.equal(
      startWords.describeWhys(['strong', 'weight', 'private']),
      'getting your strength back and losing weight',
    );
  });

  it('asks for less from somebody with little to spare', () => {
    assert.equal(suggestStart({ why: 'strong' }).days, 3);
    assert.equal(suggestStart({ why: 'strong', life: 'family' }).days, 2);
    assert.equal(suggestStart({ why: 'strong', feel: 'low' }).days, 2);
  });

  it('never suggests water with a heart condition, or a walk on hold', () => {
    assert.ok(!rankHabits(person({ health: ['heart'], check: { heart: 'yes' } })).includes('water'));
    assert.ok(!rankHabits(person({ check: { sym: 'yes' } })).includes('walk'));
  });

  it('has words for everything', () => {
    assert.deepEqual(Object.keys(startWords.WHYS).sort(), [...WHY_KEYS].sort());
    for (const key of HABIT_KEYS)
      assert.ok(stepWords.getStepText(key, { bedAt: '22:30', upAt: '07:00' }).title);
  });
});

describe('getDaySteps', () => {
  it('puts training after the small morning steps', () => {
    assert.deepEqual(keysOf(daySteps({ training: 'todo' })), ['water', 'train', 'walk']);
  });

  it('asks for one gentle thing on a rough day', () => {
    const steps = daySteps({ day: { mood: 'rough' }, training: 'todo', kegels: { done: 0, rounds: 1 } });
    assert.deepEqual(steps, [{ key: 'gentle', status: 'open' }]);
  });

  it('counts something gentle in place of the workout', () => {
    const [, train] = daySteps({ day: { kept: { gentle: true } }, training: 'todo' });
    assert.equal(train.status, 'done');
  });

  it('does not ask about last night on the first day, or for a habit that starts tomorrow', () => {
    const profile = person({ habits: ['bed', 'water'], habitsFrom: TODAY });
    assert.deepEqual(keysOf(daySteps({ profile })), ['water']);
    const newHabit = { key: 'walk', from: daysAgo(-1) };
    assert.deepEqual(keysOf(daySteps({ profile: person({ newHabit }) })), ['water']);
  });

  it('always has a step', () => {
    const profile = person({ habits: ['walk'], check: { sym: 'yes' } });
    assert.deepEqual(keysOf(daySteps({ profile })), ['breathe']);
  });
});

it('trains on the chosen days, or the day after a missed one', () => {
  const on = (days, trained = []) =>
    isTrainingDay({ rem: { days, since: daysAgo(30) } }, new Set(trained), TODAY);
  assert.equal(on([3]), true);
  assert.equal(on([5]), false);
  assert.equal(on([2]), true);
  assert.equal(on([2], [daysAgo(1)]), false);
});

it('offers another habit only once the first ones hold', () => {
  assert.deepEqual(getNextHabits(person(), 6, TODAY), []);
  assert.equal(getNextHabits(person(), 7, TODAY).length, 3);
  assert.deepEqual(getNextHabits(person({ habitsAsked: daysAgo(3) }), 7, TODAY), []);
});

it('follows a path that ends in a year', () => {
  assert.deepEqual(getJourney(5), { next: 7, previous: 3, share: 0.5 });
  assert.equal(getJourney(400).next, null);
});

it('notices a hard week', () => {
  const rough = (...ago) => Object.fromEntries(ago.map((n) => [n, { date: daysAgo(n), mood: 'rough' }]));
  assert.equal(isHavingAHardTime(rough(0, 2, 6), TODAY), true);
  assert.equal(isHavingAHardTime(rough(0, 2, 7), TODAY), false);
});

describe('getStreak', () => {
  it('forgives one missed day, but not two in a row', () => {
    assert.equal(streakOf(keptOn(0, 1, 3, 5)), 4);
    assert.equal(streakOf(keptOn(0, 1, 4, 5)), 2);
    assert.equal(streakOf(keptOn(2, 3)), 2);
    assert.equal(streakOf(keptOn(3, 4)), 0);
  });

  it('counts a workout as a day, and keeps the streak from before small steps', () => {
    const sessions = byId(createSession(1, 'cpress', []), createSession(4, 'cpress', []));
    assert.equal(streakOf(keptOn(0), sessions), 3);
  });

  it('does not count a day where everything was skipped', () => {
    assert.equal(streakOf({ a: { date: TODAY, kept: { water: false } } }), 0);
  });
});

it('has no training for somebody who wants small habits only', () => {
  const profile = person({ train: 'none' });
  assert.equal(getWeekGoal(profile).total, 0);
  assert.equal(getTodaysTraining(profile, { sessions: {}, practice: {} }, TODAY).kind, 'none');
});

describe('a whole day', () => {
  const day = (kept) => ({ kept });
  const lifter = { habits: ['bed', 'water', 'walk'], habitsFrom: '2026-01-01' };
  const options = { profile: lifter, training: 'todo', cardio: { done: 0, goal: 10 }, today: TODAY };

  it('puts cardio after the workout, in place of the walk', () => {
    const keys = getDaySteps(options).map(({ key }) => key);
    assert.deepEqual(keys, ['bed', 'water', 'train', 'cardio']);
  });

  it('is not made by one tap', () => {
    assert.equal(isWholeDay(getDaySteps({ ...options, day: day({ water: true }) })), false);
  });

  it('needs every step, but takes an honest no about last night', () => {
    const done = { ...options, training: 'done', cardio: { done: 10, goal: 10 } };
    assert.equal(isWholeDay(getDaySteps({ ...done, day: day({ bed: false, water: true }) })), true);
    assert.equal(isWholeDay(getDaySteps({ ...done, day: day({ bed: true, water: false }) })), false);
    assert.equal(
      isWholeDay(getDaySteps({ ...done, training: 'short', day: day({ bed: true, water: true }) })),
      false,
    );
  });

  it('is one gentle thing when the day is rough, and never only rest', () => {
    const rough = (gentle) => getDaySteps({ ...options, day: { mood: 'rough', kept: { gentle } } });
    assert.equal(isWholeDay(rough(true)), true);
    assert.equal(isWholeDay(rough(false)), false);
  });
});
