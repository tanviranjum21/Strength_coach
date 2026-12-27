import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SIZE_REASONS } from '../../src/content/barriers.js';
import {
  LETTER_CHANGES,
  LIFE,
  TRIALS,
  VOICES,
  describeTrial,
  greet,
  replyToKept,
  replyToMood,
} from '../../src/content/coach.js';
import { EVIDENCE, EVIDENCE_FOR } from '../../src/content/evidence.js';
import { LENGTH_TEXT, PROGRAMMES, getPartText } from '../../src/content/lean.js';
import { addDays, parseDateKey, weekdayOf } from '../../src/domain/dates.js';
import {
  LENGTHS,
  PART_HABITS,
  canStartLean,
  getLeanLifts,
  getLeanWeek,
  getParts,
  getProgrammeFor,
  getStrengthChanges,
  getWeightTrend,
} from '../../src/domain/lean.js';
import { getLearned } from '../../src/domain/learned.js';
import { getLetter, getLetterMonday } from '../../src/domain/letter.js';
import { LIFE_KEYS, getLifePlace, getLifeSize, getWeekly, isTrainingDue } from '../../src/domain/life.js';
import { suggestSize } from '../../src/domain/sizes.js';
import { HABIT_KEYS } from '../../src/domain/steps.js';
import { TRIAL_KEYS, getTrial } from '../../src/domain/trials.js';
import { TODAY, byId, createProfile, createSession, daysAgo } from './helpers.js';

const at = (ago, hour, changes = {}) => {
  const start = parseDateKey(daysAgo(ago)).setHours(hour);
  return createSession(ago, 'bsq', [[40, 8]], { start, last: start + 1, ...changes });
};
const log = (changes = {}) => ({ days: {}, sessions: {}, practice: {}, ...changes });
const byDate = (list) => Object.fromEntries(list.map((entry) => [entry.date, entry]));

describe('what was learned', () => {
  const learn = (changes, profile = createProfile()) => getLearned({ ...log(changes), profile }, TODAY);

  it('finds the time of day once it is clear, and not before', () => {
    const mornings = byId(at(1, 7), at(3, 8), at(5, 9), at(8, 19));
    assert.equal(learn({ sessions: mornings }).time.value, 'morning');
    assert.equal(learn({ sessions: byId(at(1, 7), at(3, 8)) }).time.value, null);
    assert.equal(learn({ sessions: byId(at(1, 7), at(3, 8), at(5, 19), at(8, 20)) }).time.value, null);
  });

  it('lets the person have the last word', () => {
    const sessions = byId(at(1, 7), at(3, 8), at(5, 9), at(8, 9));
    const say = (known) => learn({ sessions }, createProfile({ known })).time;
    assert.deepEqual(say({ time: 'evening' }), { found: 'morning', value: 'evening' });
    assert.deepEqual(say({ time: 'none' }), { found: 'morning', value: null });
  });

  it('brings somebody back the way that worked before', () => {
    const back = (comeback) =>
      suggestSize({ profile: createProfile(), sessions: {}, days: {}, daysAway: 5, today: TODAY, comeback })
        .size;
    assert.equal(back('mid'), 'mid');
    assert.equal(back('yoga'), 'small');
    assert.equal(back(null), 'small');
  });
});

describe('a week that fits life', () => {
  const wednesday = weekdayOf(TODAY);
  const planned = createProfile({ rem: { days: [wednesday], since: daysAgo(60) } });
  const due = (days, today = TODAY, profile = planned) =>
    isTrainingDue(profile, new Set(), byDate(days), today);

  it('moves a planned day past a night shift, to the next free one', () => {
    assert.equal(due([]), true);
    const nights = [
      { date: TODAY, life: 'night' },
      { date: addDays(TODAY, 1), life: 'night' },
    ];
    assert.equal(due(nights), false);
    assert.equal(due(nights, addDays(TODAY, 1)), false);
    assert.equal(due(nights, addDays(TODAY, 2)), true);
    assert.equal(due([], addDays(TODAY, 2)), false);
  });

  it('keeps a late shift short, and travel free of equipment', () => {
    const profile = createProfile();
    const days = (life) => byDate([{ date: TODAY, life }]);
    assert.deepEqual(getLifeSize(profile, days('late'), TODAY), { size: 'mid', reason: 'late' });
    assert.equal(getLifePlace(profile, days('travel'), TODAY), 'b');
    assert.equal(getLifePlace(profile, days('late'), TODAY), null);
    assert.equal(due([{ date: TODAY, life: 'late' }]), true);
  });

  it('offers no training on a fasting day with type 2 diabetes', () => {
    const fasting = [{ date: TODAY, life: 'fasting' }];
    assert.equal(due(fasting), true);
    assert.equal(due(fasting, TODAY, { ...planned, health: ['t2'] }), false);
  });

  it('ends an agreed week with the week', () => {
    const monday = getLetterMonday(addDays(TODAY, 7));
    assert.ok(getWeekly({ weekly: { monday, size: 'small' } }, TODAY));
    assert.equal(getWeekly({ weekly: { monday, size: 'small' } }, addDays(TODAY, 7)), null);
  });
});

describe('trials', () => {
  it('compares two weeks with the two before', () => {
    const since = daysAgo(14);
    const sessions = byId(at(1, 7), at(3, 7), at(5, 7), at(20, 19));
    const trial = getTrial({ id: 'morning', since }, log({ sessions }), TODAY);
    assert.equal(trial.isOver, true);
    assert.deepEqual([trial.before, trial.after], [1, 3]);
    assert.match(describeTrial(trial), /can be chance/);
    assert.equal(getTrial({ id: 'morning', since: TODAY }, log(), TODAY).day, 1);
  });
});

describe('the Sunday letter', () => {
  const sunday = '2026-06-14';
  const kept = (...dates) => byDate(dates.map((date) => ({ date, kept: { water: true } })));
  const write = (data, options = {}, today = sunday) =>
    getLetter(log(data), today, { goal: 3, day: null, ...options });
  const trainedOn = (...dates) => byId(...dates.map((date) => ({ ...at(1, 9), id: date, date })));

  it('is about the week that ends today on Sunday, and the last one otherwise', () => {
    assert.equal(getLetterMonday(sunday), '2026-06-08');
    assert.equal(getLetterMonday('2026-06-17'), '2026-06-08');
    assert.equal(write({}), null);
    assert.equal(write({ days: kept('2026-06-15') }, {}, '2026-06-17'), null);
  });

  it('answers a hard week with less, never more', () => {
    const hard = write({ days: kept('2026-06-09') });
    assert.equal(hard.change, 'lighter');
    assert.equal(hard.target, '2026-06-15');
    const good = write({ sessions: trainedOn('2026-06-08', '2026-06-10', '2026-06-12') });
    assert.equal(good.change, 'steady');
  });

  it('fits the change to what got in the way', () => {
    const sessions = trainedOn('2026-06-08', '2026-06-10');
    const because = (reason, options) =>
      write(
        { sessions, days: { x: { date: '2026-06-11', kept: { train: false }, reasons: { train: reason } } } },
        options,
      ).change;
    assert.equal(because('time'), 'small');
    assert.equal(because('stress'), 'breathe');
    assert.equal(because('pain'), 'pain');
    assert.equal(because('fancy', { day: 4 }), 'free');
  });

  it('says when a week was the best for a while', () => {
    const early = ['2026-04-06', '2026-04-08', '2026-05-11', '2026-05-20', '2026-06-09', '2026-06-11'];
    assert.deepEqual(write({ sessions: trainedOn(...early) }).best, { date: '2026-04-06' });
    assert.equal(write({ sessions: trainedOn('2026-06-09', '2026-06-11') }).best, null);
  });
});

describe('lose fat, keep strength', () => {
  const since = daysAgo(30);
  const weigh = (ago, w) => ({ date: daysAgo(ago), w, unit: 'kg' });

  it('counts twelve weeks in four parts, with two lifting days at first', () => {
    const on = (days) => getLeanWeek({ prog: { since: daysAgo(days) } }, TODAY);
    assert.equal(getLeanWeek({}, TODAY), null);
    assert.deepEqual([on(0).week, on(0).part.key], [1, 'start']);
    assert.deepEqual([on(21).week, on(21).part.key], [4, 'build']);
    assert.equal(on(83).isOver, false);
    assert.equal(on(84).isOver, true);
    assert.equal(getLeanLifts({ prog: { since: TODAY } }, 4, TODAY), 2);
    assert.equal(getLeanLifts({ prog: { since: daysAgo(21) } }, 4, TODAY), 4);
  });

  it('can be shorter or longer, and every week belongs to one part', () => {
    for (const weeks of LENGTHS) {
      const parts = getParts(weeks);
      assert.equal(parts.length, 4);
      assert.equal(parts.at(-1).to, weeks);
      parts.slice(1).forEach(({ from }, i) => assert.equal(from, parts[i].to + 1));
    }
    const at = (weeks) => getLeanWeek({ prog: { id: 'life', weeks, since: daysAgo(60) } }, TODAY);
    assert.deepEqual([at(8).isOver, at(8).week], [true, 8]);
    assert.deepEqual([at(24).week, at(24).part.key], [9, 'build']);
  });

  it('follows what somebody came for', () => {
    assert.equal(getProgrammeFor(['healthy', 'weight']), 'lean');
    assert.equal(getProgrammeFor(['healthy', 'strong']), 'life');
    assert.equal(getProgrammeFor(['strong']), null);
  });

  it('is not for pregnancy or the months after a birth', () => {
    for (const stage of ['preg', 'baby6']) assert.equal(canStartLean({ care: { stage } }), false);
    assert.equal(canStartLean({}), true);
  });

  it('looks at weekly averages, and warns only when the loss is quick', () => {
    const trend = (...list) => getWeightTrend(byDate(list), since, TODAY);
    assert.equal(trend(weigh(30, 80)), null);
    const steady = trend(weigh(30, 80), weigh(16, 79), weigh(2, 78), weigh(1, 77.6));
    assert.ok(Math.abs(steady.change + 2.2) < 0.01);
    assert.equal(steady.isTooFast, false);
    assert.equal(trend(weigh(30, 80), weigh(16, 79), weigh(1, 76)).isTooFast, true);
  });

  it('measures strength since the start, without the easy days', () => {
    const sessions = byId(
      createSession(40, 'bsq', [[100, 8]]),
      createSession(20, 'bsq', [[40, 8]]),
      createSession(10, 'bsq', [[44, 8]]),
      createSession(2, 'bsq', [[20, 8]], { easy: true }),
    );
    const [squat] = getStrengthChanges(sessions, 'kg', since);
    assert.equal(squat.id, 'bsq');
    assert.ok(Math.abs(squat.share - 0.1) < 0.001);
  });
});

it('has words for everything', () => {
  for (const key of LIFE_KEYS) assert.ok(LIFE[key].effect);
  for (const key of TRIAL_KEYS) assert.ok(TRIALS[key].counts);
  for (const [id, parts] of Object.entries(PART_HABITS)) {
    assert.ok(PROGRAMMES[id].lead && EVIDENCE_FOR[id].every((key) => EVIDENCE[key].sources.length));
    for (const [key, habits] of Object.entries(parts))
      assert.ok(getPartText(id, key).words && habits.every((one) => HABIT_KEYS.includes(one)));
  }
  for (const weeks of LENGTHS) assert.ok(LENGTH_TEXT[weeks].detail);
  for (const key of ['lighter', 'small', 'breathe', 'pain', 'free', 'steady'])
    assert.ok(LETTER_CHANGES[key].text);
  for (const key of ['comeback', 'hardDay', 'weekly', 'trial', 'lean', 'late', 'travel', 'kids', 'fasting'])
    assert.ok(SIZE_REASONS[key]);
  for (const voice of [undefined, ...Object.keys(VOICES)]) {
    for (const kind of ['first', 'back', 'missed', 'streak', 'fresh']) assert.ok(greet({ voice }, kind, 3));
    for (const mood of ['good', 'ok', 'tired', 'rough']) assert.ok(replyToMood({ voice }, mood));
    assert.ok(replyToKept({ voice }, 5));
  }
});
