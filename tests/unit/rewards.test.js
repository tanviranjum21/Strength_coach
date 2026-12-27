import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getMoment, getReward, getRewardStops } from '../../src/domain/rewards.js';

describe('a reward somebody set', () => {
  it('waits at the next stops that are worth working towards', () => {
    assert.deepEqual(getRewardStops(0), [3, 7, 14]);
    assert.deepEqual(getRewardStops(12), [21, 30, 45]);
    assert.equal(getRewardStops(364).length, 2);
  });

  it('gets closer with finished days and is earned at the end', () => {
    const profile = { reward: { name: 'A day out', from: 4, at: 14 } };
    assert.deepEqual(getReward(profile, 9), {
      name: 'A day out',
      at: 14,
      left: 5,
      share: 0.5,
      isEarned: false,
    });
    assert.equal(getReward(profile, 15).isEarned, true);
    assert.equal(getReward({}, 9), null);
  });
});

it('celebrates a milestone or an earned reward once, on the day it is reached', () => {
  assert.equal(getMoment({}, 7, true), 7);
  assert.equal(getMoment({}, 7, false), null);
  assert.equal(getMoment({ celebrated: 7 }, 7, true), null);
  assert.equal(getMoment({}, 8, true), null);
  assert.equal(getMoment({ reward: { at: 395 } }, 395, true), 395);
});
