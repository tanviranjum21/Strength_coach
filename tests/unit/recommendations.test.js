import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getStrengthWeight, readHeight, showsCalories, toFeet } from '../../src/domain/body.js';
import { ACTIVITIES, chooseActivity, getActivityMet, getSettings } from '../../src/domain/cardio.js';
import { getEnergy, getRestingPerHour, getWorkoutEnergy, roundEnergy } from '../../src/domain/energy.js';
import { EXERCISES, EXERCISE_BY_ID } from '../../src/domain/exercises.js';
import { moveOnRack, roundToRack } from '../../src/domain/loads.js';
import { getNextTarget } from '../../src/domain/progression.js';
import { STARTING_IDS } from '../../src/domain/starting-weight.js';
import { CARDIO_TYPES } from '../../src/content/options.js';
import { NOW, byId, createProfile, createSession } from './helpers.js';

const man = createProfile({ level: 'new', sex: 'm', age: 'a30', height: 178, kilos: 80, reps: undefined });
const target = (id, changes = {}, sessions = {}, ease = null) =>
  getNextTarget({ ...man, ...changes }, sessions, { ex: id, sets: 3 }, ease, NOW);

describe('the first weight', () => {
  it('exists for every exercise with a weight, and for nobody is it empty', () => {
    const loaded = EXERCISES.filter(({ load }) => load).map(({ id }) => id);
    assert.deepEqual([...STARTING_IDS].sort(), loaded.sort());
    for (const id of loaded) {
      for (const changes of [{}, { kilos: undefined, sex: undefined, age: undefined }, { unit: 'lb' }]) {
        assert.ok(target(id, changes).w > 0, id);
      }
    }
  });

  it('is modest: never near what a beginner could lift once', () => {
    for (const { id, load } of EXERCISES.filter((exercise) => exercise.load)) {
      const share = target(id).w / 80;
      assert.ok(share <= (load === 'dumbbell' ? 0.18 : 0.7), `${id} ${share}`);
    }
  });

  it('is lighter for women, older people, newcomers and a gentle plan', () => {
    const usual = target('cpress').w;
    for (const changes of [
      { sex: 'f' },
      { sex: undefined },
      { age: 'a60' },
      { health: ['bp'] },
      { kilos: 60 },
    ]) {
      assert.ok(target('cpress', changes).w < usual, JSON.stringify(changes));
    }
    assert.ok(target('cpress', { level: 'exp' }).w > usual);
    assert.ok(target('cpress', { care: { stage: 'preg' } }).w < usual);
  });

  it('uses the answer about sex from yoga when there is no other', () => {
    assert.equal(target('cpress', { sex: undefined, care: { sex: 'm' } }).w, target('cpress').w);
  });

  it('does not grow in step with extra body weight', () => {
    assert.ok(getStrengthWeight({ height: 170, kilos: 130 }) < 90);
    assert.equal(getStrengthWeight({ height: 170, kilos: 65 }), 65);
  });

  it('is corrected after one time', () => {
    const { w } = target('cpress');
    const start = (reps, effort) => {
      const session = createSession(
        2,
        'cpress',
        [1, 2, 3].map(() => [w, reps]),
        { effort },
      );
      session.ex[0].start = true;
      return byId(session);
    };
    assert.ok(target('cpress', {}, start(8, 'easy')).w > w);
    assert.ok(target('cpress', {}, start(8, 'hard')).w < w);
    assert.equal(target('cpress', {}, start(8, 'right')).w, w);
    assert.equal(target('cpress', { health: ['bp'] }, start(10, 'easy')).w, w);
  });
});

describe('the rack', () => {
  const press = EXERCISE_BY_ID.dbp;
  it('has the weights a gym has', () => {
    assert.equal(roundToRack(9.7, press, 'kg'), 9);
    assert.equal(roundToRack(11.9, press, 'kg'), 10);
    assert.equal(roundToRack(0.4, press, 'kg'), 1);
  });
  it('goes up and down one at a time and comes back', () => {
    assert.equal(moveOnRack(10, press, 'kg', 1), 12);
    assert.equal(moveOnRack(12, press, 'kg', -1), 10);
    assert.equal(moveOnRack(10, press, 'kg', -1), 9);
    assert.equal(moveOnRack(1, press, 'kg', -1), 1);
    assert.equal(moveOnRack(41, EXERCISE_BY_ID.legp, 'kg', 1), 45);
    assert.equal(moveOnRack(null, press, 'kg', 1), 1);
  });
});

describe('cardio', () => {
  it('fits where they train and what is sore', () => {
    assert.equal(chooseActivity({ eq: 'g' }).type, 'Treadmill');
    assert.equal(chooseActivity({ eq: 'g', sore: ['knee'] }).type, 'Exercise bike');
    assert.equal(chooseActivity({ eq: 'b' }).type, 'Walk');
    assert.equal(chooseActivity({ eq: 'g' }, [{ type: 'Row' }, { type: 'Row' }]).type, 'Row');
    assert.equal(chooseActivity({ eq: 'b' }, [{ type: 'Row' }, { type: 'Row' }]).type, 'Walk');
  });

  const speed = (changes, ...rest) =>
    getSettings({ ...man, ...changes }, 'Treadmill', ...rest).settings.speed;
  it('is slower for older people, a gentle plan and a tired day', () => {
    assert.equal(speed({}), 5);
    assert.equal(speed({ age: 'a60' }), 4);
    assert.equal(speed({ health: ['heart'] }), 4);
    assert.equal(speed({}, [], true), 4);
  });

  const entry = (kmh, changes) => ({ type: 'Treadmill', set: { speed: kmh, incline: 0 }, ...changes });
  it('goes up after three times, and never turns a walk into a run', () => {
    assert.equal(speed({}, [entry(5), entry(5)]), 5);
    assert.equal(speed({}, [entry(5), entry(5), entry(5)]), 5.5);
    assert.equal(speed({}, [entry(6), entry(6), entry(6)]), 6);
    assert.equal(speed({ health: ['bp'] }, [entry(5), entry(5), entry(5)]), 5);
    assert.equal(speed({}, [entry(5, { hard: true })]), 4.5);
  });

  it('costs more when it is faster or steeper', () => {
    const met = (kmh, incline = 0) => getActivityMet('Treadmill', { speed: kmh, incline });
    assert.equal(met(5), 3.8);
    assert.ok(met(5, 5) > met(5));
    for (let kmh = 2; kmh < 16; kmh += 0.5) assert.ok(met(kmh + 0.5) >= met(kmh), `${kmh}`);
    assert.equal(getActivityMet('Other'), null);
    assert.equal(getActivityMet('Walk'), 3.8);
  });

  it('only knows activities that can be logged', () => {
    for (const type of Object.keys(ACTIVITIES)) assert.ok(CARDIO_TYPES.includes(type), type);
  });
});

describe('calories', () => {
  it('leave out what the body uses at rest', () => {
    assert.equal(Math.round(getRestingPerHour(man)), Math.round((800 + 1112.5 - 175 + 5) / 24));
    const kcal = getEnergy(man, 3.8, 30);
    assert.ok(kcal > 100 && kcal < 130, `${kcal}`);
  });

  it('need a body weight and count only the sets that were done', () => {
    assert.equal(getEnergy({ ...man, kilos: undefined }, 3.8, 30), null);
    const set = (done) => ({ w: 30, r: 8, done });
    const session = (...done) => ({ ex: [{ id: 'cpress', rest: 90, sets: done.map(set) }] });
    assert.equal(getWorkoutEnergy(man, session(false, false)), 0);
    assert.ok(getWorkoutEnergy(man, session(true, true)) > getWorkoutEnergy(man, session(true, false)));
  });

  it('are rounded, because they are an estimate', () => {
    assert.equal(roundEnergy(23), 25);
    assert.equal(roundEnergy(114), 110);
  });

  it('are hidden for people they could harm, or who do not want them', () => {
    assert.ok(showsCalories(man));
    assert.ok(!showsCalories({ ...man, hideCalories: true }));
    assert.ok(!showsCalories({ ...man, kilos: 50 }));
    assert.ok(!showsCalories({ ...man, care: { stage: 'baby6' } }));
  });
});

describe('height', () => {
  it('reads feet and centimetres', () => {
    assert.equal(readHeight({ feet: 5, inches: 10 }), 178);
    assert.deepEqual(toFeet(178), { feet: 5, inches: 10 });
    assert.equal(readHeight({ cm: 17 }), null);
  });
});
