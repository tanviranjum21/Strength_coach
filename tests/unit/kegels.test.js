import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  AGE_OPTIONS,
  FOCUS_TEXT,
  KEGEL_TEXT,
  LEAK_OPTIONS,
  MORNING_OPTIONS,
  NOW_OPTIONS,
  PLAN_PHASES,
  getKegelTips,
  getMilestones,
  getProof,
  needsErectionCheck,
} from '../../src/content/kegels.js';
import { PHASES, POSITIONS } from '../../src/content/practice.js';
import {
  KEGELS,
  getKegelNeeds,
  getKegelSteps,
  getKegelsFor,
  getRoundMoves,
} from '../../src/domain/kegels.js';
import {
  getPelvicLevels,
  getPelvicPlan,
  getStepsSeconds,
  isWaitingForTeam,
} from '../../src/domain/practice.js';
import { createProfile, daysAgo } from './helpers.js';

const care = (changes = {}) => ({ sex: 'm', stage: 'none', signs: [], aims: [], ...changes });
const withCare = (changes, profile) => createProfile({ care: care(changes), ...profile });
const practised = (days) =>
  Object.fromEntries(
    Array.from({ length: days }, (_, i) => [
      i,
      { kind: 'pelvic', program: 'squeeze', date: daysAgo(days - i), at: i, min: 3 },
    ]),
  );
const keys = (options) => options.map(({ value }) => value);

it('explains every exercise: how, the feeling, and what to avoid', () => {
  assert.deepEqual(Object.keys(KEGEL_TEXT).toSorted(), Object.keys(KEGELS).toSorted());
  for (const { how, avoid, feel, helps, short } of Object.values(KEGEL_TEXT)) {
    assert.equal(how.length, 3);
    assert.equal(avoid.length, 3);
    assert.ok(feel && helps && short);
  }
});

it('builds a safe, short and complete round for every answer', () => {
  const needs = [
    { aims: ['strong'] },
    ...keys(NOW_OPTIONS).map((now) => ({ aims: ['erect'], now })),
    ...keys(LEAK_OPTIONS).map((leak) => ({ aims: ['leaks'], leak: [leak] })),
    { aims: ['finish'] },
    { aims: ['erect', 'finish', 'leaks'], now: 'soft', leak: ['cough', 'urge', 'drip'] },
    { aims: ['erect', 'leaks'] },
  ];
  for (const need of needs)
    for (const stage of ['none', 'preg', 'baby6', 'pros'])
      for (const sore of [[], ['knee']])
        for (const days of [
          0, 1, 7, 14, 15, 16, 17, 28, 29, 30, 31, 42, 43, 56, 57, 58, 59, 84, 85, 86, 87,
        ]) {
          const profile = withCare({ ...need, stage }, { sore });
          const plan = getPelvicPlan(profile, practised(days));
          assert.deepEqual([plan.moves[0], plan.moves[1], plan.moves[3]], ['long', 'quick', 'relax']);
          assert.equal(new Set(plan.moves).size, 4);
          for (const id of plan.moves) {
            assert.ok(getKegelsFor(profile).includes(id));
            assert.ok(KEGELS[id].fromLevel <= plan.level);
          }
          if (stage !== 'none') assert.ok(!plan.moves.includes('bridge'));
          if (stage === 'preg') assert.ok(!plan.moves.includes('thigh'));
          if (['baby6', 'pros'].includes(stage)) assert.ok(!plan.moves.includes('squat'));
          if (sore.length) assert.ok(!plan.moves.some((id) => ['stand', 'squat'].includes(id)));
          const steps = getKegelSteps(plan);
          assert.ok(getStepsSeconds(steps) < 7 * 60, `${getStepsSeconds(steps)}`);
          for (const { type, move } of steps) {
            assert.ok(PHASES[type], type);
            assert.ok(POSITIONS[KEGELS[move].position ?? plan.position]);
          }
        }
});

it('changes the third exercise every round, and fits it to the need', () => {
  const extras = (answers, level) =>
    [0, 1, 2, 3].map((roundsDone) => getRoundMoves(withCare(answers), { level, roundsDone })[2]);
  assert.deepEqual(extras({ aims: ['erect'], now: 'fade' }, 3), ['half', 'squat', 'walk', 'bridge']);
  assert.deepEqual(extras({ aims: ['erect'], now: 'soft' }, 2), ['thigh', 'bridge', 'steps', 'half']);
  assert.deepEqual(extras({ aims: ['leaks'], leak: ['cough'] }, 1), ['knack', 'half', 'knack', 'half']);
  assert.equal(extras({ aims: ['finish'] }, 2)[0], 'steps');
  assert.equal(extras({ aims: ['strong'] }, 4)[1], 'stand');
});

it('swaps squeezing for letting go for two days after an ache', () => {
  const rounds = practised(20);
  rounds[19].feel = 'ache';
  assert.equal(rounds[19].date, daysAgo(1));
  const plan = (today) => getPelvicPlan(withCare({ aims: ['strong'] }), rounds, today);
  assert.deepEqual(plan(daysAgo(1)).moves, ['relax']);
  assert.equal(plan(daysAgo(-1)).isResting, true);
  assert.equal(plan(daysAgo(-2)).mode, 'squeeze');
});

it('names every part of the plan', () => {
  assert.equal(PLAN_PHASES.length, getPelvicLevels(withCare()).length);
});

it('uses an answer only while its reason is chosen', () => {
  assert.deepEqual(getKegelNeeds({ aims: ['leaks'], now: 'soft', leak: ['urge'] }), ['urge']);
  assert.deepEqual(getKegelNeeds({ aims: ['erect'], now: 'soft', leak: ['urge'] }), ['soft']);
  for (const need of keys([...NOW_OPTIONS, ...LEAK_OPTIONS])) assert.ok(FOCUS_TEXT[need]);
});

it('sends people with few erections to their GP', () => {
  const check = (now, morning) => needsErectionCheck({ aims: ['erect'], now, morning });
  assert.equal(check('fade', 'yes'), false);
  assert.equal(check('fade', 'no'), true);
  assert.equal(check('rare', 'yes'), true);
  assert.equal(needsErectionCheck({ aims: ['leaks'], now: 'rare' }), false);
});

it('shows results only for what somebody asked, and never the women’s numbers to men', () => {
  assert.equal(getProof(care({ aims: ['leaks'] })).length, 0);
  assert.equal(getProof(care({ aims: ['leaks'], sex: 'f' })).length, 1);
  assert.match(getProof(care({ aims: ['erect'] }))[0], /40 in 100/);
  assert.match(getMilestones({ aims: ['erect', 'finish'] })[3].what, /erections.*control/i);
  for (const age of keys(AGE_OPTIONS))
    for (const morning of keys(MORNING_OPTIONS))
      assert.ok(getKegelTips({ aims: ['erect'], now: 'fade', age, morning }).length >= 2);
});

it('opens nothing with new numbness', () => {
  assert.equal(isWaitingForTeam(care({ signs: ['numb'] })), true);
  assert.equal(getPelvicPlan(withCare({ signs: ['numb', 'pain'] }), {}).mode, 'wait');
});
