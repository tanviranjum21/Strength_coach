import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareWithLast, getMilestoneNews, getMusclesWorked } from '../../src/domain/finish.js';
import { parseDateKey } from '../../src/domain/dates.js';

const profile = {
  eq: 'g',
  level: 'new',
  focus: 'both',
  days: 3,
  sore: [],
  health: [],
  swaps: {},
  unit: 'kg',
};
const sets = (w, ...reps) => reps.map((r) => ({ w, r, done: true }));
const session = (date, ...ex) => {
  const start = parseDateKey(date).getTime();
  return { id: date, date, start, last: start, unit: 'kg', status: 'done', ex };
};
const log = (...sessions) => Object.fromEntries(sessions.map((one) => [one.id, one]));

test('muscles count what was ticked, and helpers count half', () => {
  const now = session(
    '2026-03-04',
    { id: 'bsq', sets: [...sets(40, 8, 8), { w: 40, r: 8, done: false }] },
    { id: 'ohp', sets: [{ w: 20, r: 8, done: false }] },
  );
  const muscles = getMusclesWorked(log(now), now, profile);
  assert.deepEqual([muscles[0].name, muscles[0].sets, muscles[0].isMain], ['Quads', 2, true]);
  assert.ok(muscles.slice(1).every(({ sets: count, isMain }) => count === 1 && !isMain));
  assert.ok(!muscles.some(({ name }) => name === 'Shoulders'), 'nothing was ticked for it');
});

test('a week adds up the workouts of the last seven days', () => {
  const [old, last, now] = ['2026-02-20', '2026-03-02', '2026-03-04'].map((date) =>
    session(date, { id: 'bsq', sets: sets(40, 8, 8) }),
  );
  assert.equal(getMusclesWorked(log(old, last, now), now, profile)[0].week, 4);
});

test('gains are more weight, or more reps with the same weight', () => {
  const last = session(
    '2026-03-02',
    { id: 'bsq', sets: sets(40, 8, 8) },
    { id: 'ohp', sets: sets(20, 8, 8) },
    { id: 'bench', sets: sets(50, 8) },
  );
  const now = session(
    '2026-03-04',
    { id: 'bsq', sets: sets(40, 8, 8, 8) },
    { id: 'ohp', sets: sets(22.5, 8, 8) },
    { id: 'bench', sets: sets(40, 12) },
    { id: 'rdl', sets: sets(40, 8) },
  );
  const { gains, first, compared } = compareWithLast(log(last, now), now);
  assert.deepEqual(gains, [
    { id: 'ohp', isBest: true, kind: 'weight', from: 20, to: 22.5 },
    { id: 'bsq', isBest: false, kind: 'reps', from: 16, to: 24 },
  ]);
  assert.ok(first >= 1);
  assert.ok(compared >= 2);
});

test('a milestone is news only in the workout that reached it', () => {
  const [one, two] = ['2026-03-02', '2026-03-04'].map((date) =>
    session(date, { id: 'bsq', sets: sets(40, 8) }),
  );
  assert.deepEqual(getMilestoneNews(log(one), one).passed, [{ kind: 'workouts', step: 1 }]);
  const news = getMilestoneNews(log(one, two), two);
  assert.deepEqual(news.passed, []);
  assert.ok(news.next.next > news.next.count);
});
