import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  getTodaysTraining,
  getTrainedDays,
  getWeekGoal,
  getYogaDayOptions,
  wantsKegels,
} from '../../src/domain/training.js';
import { TODAY, byId, createSession, daysAgo } from './helpers.js';

// TODAY is a Wednesday.
const MIX = { train: 'mix', days: 3, yogaDays: 2, care: { sex: 'm', stage: 'none' } };
const lifted = (...ago) => byId(...ago.map((count) => createSession(count, 'cpress', [])));
const practised = (kind, ...ago) =>
  Object.fromEntries(ago.map((count, i) => [i, { kind, date: daysAgo(count), at: i, min: 10 }]));
const todays = (profile, sessions, practice = {}) =>
  getTodaysTraining(profile, { sessions, practice }, TODAY);

it('puts yoga in a mix on the day after lifting, until the week has enough', () => {
  assert.deepEqual(todays(MIX, {}), { kind: 'lift', isDone: false });
  assert.deepEqual(todays(MIX, lifted(1)), { kind: 'yoga', isDone: false });
  assert.deepEqual(todays(MIX, lifted(2)), { kind: 'lift', isDone: false });
  assert.deepEqual(todays(MIX, lifted(0)), { kind: 'lift', isDone: true });
  assert.deepEqual(todays(MIX, lifted(1), practised('yoga', 0)), { kind: 'yoga', isDone: true });
  assert.deepEqual(todays({ ...MIX, yogaDays: 1 }, lifted(1), practised('yoga', 2)), {
    kind: 'lift',
    isDone: false,
  });
});

it('never suggests yoga in a mix to somebody who has to wait for it', () => {
  assert.equal(todays({ ...MIX, care: { sex: 'm', stage: 'cath' } }, lifted(1)).kind, 'lift');
});

it('keeps to the one kind somebody chose', () => {
  assert.equal(todays({ ...MIX, train: 'lift' }, lifted(1)).kind, 'lift');
  assert.equal(todays({ ...MIX, train: 'yoga' }, {}).kind, 'yoga');
  assert.equal(todays({ ...MIX, train: undefined, yogaDays: undefined }, lifted(1)).kind, 'lift');
});

it('fits lifting and yoga into seven days', () => {
  for (const train of ['lift', 'mix', 'yoga', undefined]) {
    for (const days of [2, 3, 4, 5]) {
      for (const yogaDays of [undefined, 1, 4, 7]) {
        const { total } = getWeekGoal({ train, days, yogaDays });
        assert.ok(total >= 2 && total <= 7, `${train} ${days} ${yogaDays}: ${total}`);
      }
    }
  }
  assert.deepEqual(getYogaDayOptions({ train: 'mix', days: 5 }), [1, 2]);
});

it('counts yoga towards the streak, and Kegels not', () => {
  assert.equal(getTrainedDays({ sessions: lifted(2), practice: practised('yoga', 0, 1) }).size, 3);
  assert.equal(getTrainedDays({ sessions: lifted(2), practice: practised('pelvic', 0, 1) }).size, 1);
});

it('shows Kegels only to people who asked, including those from before the question', () => {
  assert.equal(wantsKegels({}, practised('pelvic', 0)), false);
  assert.equal(wantsKegels({ care: { aims: ['hips'] } }, {}), false);
  assert.equal(wantsKegels({ care: { aims: ['leaks'] } }, {}), true);
  assert.equal(wantsKegels({ care: { aims: [] } }, practised('pelvic', 0)), true);
  assert.equal(wantsKegels({ care: { aims: ['leaks'], kegels: false } }, {}), false);
});
