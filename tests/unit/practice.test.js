import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { POSE_TEXT } from '../../src/content/poses.js';
import {
  HOW_TO_FIND,
  PHASES,
  POSITIONS,
  PROGRAMME_TEXT,
  REASONS,
  getAimOptions,
  getStageOptions,
} from '../../src/content/practice.js';
import { POSES } from '../../src/domain/poses.js';
import {
  PROGRAMMES,
  YOGA_MINUTES,
  buildFlow,
  countPelvicRounds,
  getFlowSeconds,
  getPelvicPlan,
  getProgrammes,
  getStepsSeconds,
  getYogaSteps,
  suggestProgramme,
} from '../../src/domain/practice.js';
import { getKegelSteps } from '../../src/domain/kegels.js';
import { TODAY, byId, createProfile, createSession, daysAgo } from './helpers.js';

const care = (changes = {}) => ({ sex: 'm', stage: 'none', signs: [], aims: [], ...changes });
const withCare = (changes, profile) => createProfile({ care: care(changes), ...profile });
const EMPTY = { sessions: {}, practice: {} };

const SORE = [[], ['knee'], ['back'], ['shoulder'], ['knee', 'back', 'shoulder']];
const SIGNS = [[], ['pain'], ['eye'], ['bone'], ['pain', 'eye', 'bone']];
const HEALTH = [[], ['bp'], ['heart'], ['t2']];

/** Every session the app can offer: all answers, all health conditions and all lengths. */
function* everySession() {
  for (const sex of ['m', 'f', 'x'])
    for (const { value: stage } of getStageOptions(sex))
      for (const signs of SIGNS)
        for (const sore of SORE)
          for (const health of HEALTH)
            for (const level of ['new', 'some']) {
              const profile = withCare({ sex, stage, signs }, { sore, health, level });
              for (const id of getProgrammes(profile))
                for (const minutes of YOGA_MINUTES)
                  yield { profile, id, minutes, flow: buildFlow(id, minutes, profile) };
            }
}
const usesTag = (flow, ...tags) => flow.find(({ id }) => POSES[id].tags.some((tag) => tags.includes(tag)));

describe('yoga poses and words', () => {
  it('describes and draws every pose', () => {
    assert.deepEqual(Object.keys(POSE_TEXT).sort(), Object.keys(POSES).sort());
    for (const { name, how, easier, movement } of Object.values(POSE_TEXT)) {
      assert.ok(name && how && easier);
      assert.equal(movement.poses.length, 2);
    }
  });

  it('names every programme and uses only known poses', () => {
    assert.deepEqual(Object.keys(PROGRAMME_TEXT).sort(), Object.keys(PROGRAMMES).sort());
    for (const { flow, first } of Object.values(PROGRAMMES)) {
      for (const id of [...flow, ...first]) assert.ok(POSES[id], id);
    }
  });

  it('gives men and women different programmes', () => {
    const men = getProgrammes(withCare({ sex: 'm' }));
    const women = getProgrammes(withCare({ sex: 'f' }));
    assert.deepEqual(men, ['m-hips', 'm-chest', 'm-back', 'sleep']);
    assert.deepEqual(women, ['w-hips', 'w-posture', 'w-period', 'w-balance', 'sleep']);
    assert.equal(getProgrammes(withCare({ sex: 'x' })).length, men.length + women.length - 1);
  });

  it('asks men and women about different things', () => {
    const keys = (options) => options.map(({ value }) => value);
    assert.ok(!keys(getStageOptions('m')).includes('preg'));
    assert.ok(!keys(getStageOptions('f')).includes('pros'));
    assert.ok(!keys(getAimOptions('m')).includes('period'));
    assert.ok(!keys(getAimOptions('f')).includes('erect'));
  });
});

describe('a yoga session', () => {
  it('is never empty, never too long, and fills the time asked for', () => {
    for (const { profile, id, minutes, flow } of everySession()) {
      const length = getFlowSeconds(flow) / 60;
      const about = `${id} for ${minutes} min, ${JSON.stringify(profile.care)} ${profile.sore}`;
      assert.ok(flow.length >= 3, `${about} has ${flow.length} poses`);
      assert.ok(length <= minutes, `${about} takes ${length}`);
      assert.ok(length >= minutes * 0.85, `${about} takes only ${length}`);
    }
  });

  it('never strains sore areas, eyes, bones or blood pressure', () => {
    for (const { profile, flow } of everySession()) {
      const { sore, health, care: answers } = profile;
      if (sore.includes('knee')) assert.ok(!usesTag(flow, 'deepKnee', 'kneel'));
      if (sore.includes('back')) assert.ok(!usesTag(flow, 'bend', 'arch'));
      if (sore.includes('shoulder')) assert.ok(!usesTag(flow, 'shoulder', 'wrists'));
      if (answers.signs.includes('eye')) assert.ok(!usesTag(flow, 'headDown', 'legsUp'));
      if (answers.signs.includes('bone')) assert.ok(!usesTag(flow, 'bend', 'headDown'));
      if (['bp', 'heart'].includes(health[0])) {
        assert.ok(!usesTag(flow, 'headDown', 'legsUp'));
        for (const { id, seconds } of flow) if (POSES[id].tags.includes('effort')) assert.ok(seconds <= 20);
      }
    }
  });

  it('keeps pregnant people off their back and front, and healing people off hard poses', () => {
    let seen = 0;
    for (const { profile, flow } of everySession()) {
      const { stage } = profile.care;
      if (stage === 'preg') {
        seen += 1;
        assert.ok(!usesTag(flow, 'onBack', 'onFront', 'headDown', 'legsUp', 'arch', 'balance'));
      }
      if (['baby6', 'pros'].includes(stage)) {
        assert.ok(!usesTag(flow, 'onFront', 'headDown', 'legsUp', 'arch', 'effort'));
      }
      assert.notEqual(stage, 'cath');
    }
    assert.ok(seen > 0);
  });

  it('does both sides of a one-sided pose', () => {
    const steps = getYogaSteps([
      { id: 'lunge', seconds: 30 },
      { id: 'rest', seconds: 60 },
    ]);
    assert.deepEqual(
      steps.map(({ type, pose, side }) => `${type} ${pose} ${side}`),
      ['settle lunge 1', 'hold lunge 1', 'settle lunge 2', 'hold lunge 2', 'settle rest 0', 'hold rest 0'],
    );
    assert.equal(getStepsSeconds(steps), 38 * 2 + 68);
  });
});

describe('today’s programme', () => {
  const suggest = (profile, state = {}) => suggestProgramme(profile, { ...EMPTY, ...state }, TODAY);
  const yoga = (ago, program) => ({
    [`${program}-${ago}`]: { date: daysAgo(ago), kind: 'yoga', program, min: 10 },
  });

  it('answers what was trained first, then what was asked for, then takes turns', () => {
    const profile = withCare({ aims: ['back'] });
    const legs = { sessions: byId(createSession(0, 'bsq', [[60, 8]])) };
    const chest = { sessions: byId(createSession(1, 'bench', [[60, 8]])) };
    assert.deepEqual(suggest(profile, legs), { id: 'm-hips', reason: 'lower' });
    assert.deepEqual(suggest(profile, chest), { id: 'm-chest', reason: 'upper' });
    assert.deepEqual(suggest(profile), { id: 'm-back', reason: 'aim' });
    assert.equal(suggest(withCare()).reason, 'turn');
    // Not the same one two days running.
    assert.notEqual(suggest(profile, { ...legs, practice: yoga(1, 'm-hips') }).id, 'm-hips');
    assert.notEqual(suggest(withCare(), { practice: yoga(1, 'm-hips') }).id, 'm-hips');
  });

  it('takes turns between the reasons somebody came for', () => {
    const profile = { ...withCare(), whys: ['strong', 'calm', 'flexible'] };
    const first = suggest(profile);
    const second = suggest(profile, { practice: yoga(1, first.id) });
    assert.equal(first.reason, 'aim');
    assert.equal(second.reason, 'aim');
    assert.notEqual(first.id, second.id);
    assert.equal(suggest({ ...withCare(), whys: ['calm'] }).id, 'sleep');
  });

  it('gives women their own answer, and favours balance from menopause', () => {
    const legs = { sessions: byId(createSession(0, 'bsq', [[60, 8]])) };
    assert.equal(suggest(withCare({ sex: 'f' }), legs).id, 'w-hips');
    assert.equal(suggest(withCare({ sex: 'f', aims: ['period'] })).id, 'w-period');
    assert.equal(suggest(withCare({ sex: 'f', stage: 'meno' })).id, 'w-balance');
  });

  it('offers one gentle programme in pregnancy and recovery, and none with a catheter', () => {
    assert.deepEqual(suggest(withCare({ sex: 'f', stage: 'preg' })), { id: 'pregnancy', reason: 'stage' });
    assert.equal(suggest(withCare({ stage: 'pros' })).id, 'recovery');
    assert.equal(suggest(withCare({ stage: 'cath' })), null);
    assert.equal(suggest(createProfile()), null);
  });

  it('has a reason in words for each', () => {
    for (const reason of ['stage', 'lower', 'upper', 'aim', 'turn']) assert.ok(REASONS[reason]);
  });
});

describe('pelvic floor training', () => {
  const rounds = (days, changes = {}) =>
    Object.fromEntries(
      Array.from({ length: days }, (_, i) => [
        `p${i}`,
        { date: daysAgo(i), at: 1000 - i, kind: 'pelvic', program: 'squeeze', min: 2, ...changes },
      ]),
    );

  it('starts easy and builds up to 10 seconds', () => {
    const at = (days) => getPelvicPlan(withCare(), rounds(days));
    assert.deepEqual(
      [0, 7, 14, 28, 42, 56, 84].map((days) => at(days).hold),
      [3, 5, 5, 7, 10, 10, 10],
    );
    assert.deepEqual(
      [0, 14, 28, 56, 84].map((days) => at(days).position),
      ['lying', 'sitting', 'standing', 'moving', 'moving'],
    );
    assert.equal(at(5).days, 5);
    assert.deepEqual([at(60).rounds, at(84).rounds], [3, 2]);
    for (const days of [0, 7, 14, 28, 42, 56, 84]) assert.ok(at(days).rest >= at(days).hold);
  });

  it('counts days, not rounds, and steps back after a hard one', () => {
    const sameDay = Object.fromEntries(
      Object.entries(rounds(9)).map(([id, entry]) => [id, { ...entry, date: TODAY }]),
    );
    assert.equal(getPelvicPlan(withCare(), sameDay).level, 1);
    assert.equal(countPelvicRounds(sameDay, TODAY), 9);
    const hard = rounds(15);
    hard.p0.feel = 'hard';
    assert.equal(getPelvicPlan(withCare(), hard).level, 1);
    hard.p1.feel = 'hard';
    hard.p0.feel = 'ok';
    assert.equal(getPelvicPlan(withCare(), hard).level, 2);
  });

  it('never asks for squeezes with pain, or for anything with a catheter', () => {
    for (const sex of ['m', 'f', 'x']) {
      const plan = getPelvicPlan(withCare({ sex, signs: ['pain'] }), rounds(50));
      assert.equal(plan.mode, 'relax');
      assert.deepEqual([...new Set(getKegelSteps(plan).map(({ type }) => type))], ['in', 'out']);
    }
    assert.equal(getPelvicPlan(withCare({ stage: 'cath' }), {}).mode, 'wait');
    assert.equal(getPelvicPlan(withCare({ stage: 'cath', signs: ['pain'] }), {}).mode, 'wait');
  });

  it('does not lie pregnant people on their back', () => {
    assert.equal(getPelvicPlan(withCare({ sex: 'f', stage: 'preg' }), {}).position, 'side');
  });

  it('has words for every part', () => {
    for (const days of [0, 14, 28, 56, 84]) {
      const plan = getPelvicPlan(withCare(), rounds(days));
      assert.ok(POSITIONS[plan.position]);
      for (const { type, seconds } of getKegelSteps(plan)) assert.ok(PHASES[type] && seconds > 0);
      assert.ok(getStepsSeconds(getKegelSteps(plan)) < 7 * 60);
    }
    for (const sex of ['m', 'f', 'x']) assert.equal(HOW_TO_FIND[sex].length, 4);
  });
});
