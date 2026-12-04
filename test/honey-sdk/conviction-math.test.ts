import { expect, it } from 'vitest';
import { accountConviction, accountConvictionShare, blocksToPass, convictionAfter, futureConviction, maxConviction, minimumStake, normaliseConviction } from '../../src/conviction-math.js';
import { convictionThreshold, thresholdFromEffectiveSupply } from '../../src/calculations.js';

it('projects conviction after time and its convergence', () => {
  // With alpha 1/2, y0 = 4 and stake = 10: y1 = 12, y2 = 16, limit = 20.
  expect(convictionAfter(.5, 4, 10, 2)).toBe(16);
  expect(maxConviction(.5, 10)).toBe(20);
  expect(futureConviction(.5, 10)).toBe(20);
});
it('returns no threshold at or above the maximum pool share', () => {
  // beta = 50/100 and pool = 100, so a request of 50 reaches the forbidden boundary.
  expect(thresholdFromEffectiveSupply({ requested: 0n, funds: 100n, maxRatio: 50n, weight: 25n, decay: 50n, base: 100n, effectiveSupply: 10n })).toBe(20n);
  expect(thresholdFromEffectiveSupply({ requested: 0n, funds: 0n, maxRatio: 50n, weight: 25n, decay: 50n, base: 100n, effectiveSupply: 10n })).toBeNull();
  expect(convictionThreshold({ requested: 50n, funds: 100n, maxRatio: 50n, weight: 25n, decay: 50n, base: 100n, totalStaked: 10n, tokenSupply: 50n, minStakePercentage: 20n, percentageBase: 100n })).toBeNull();
});
it('computes the minimum stake and time to pass at current support', () => {
  // Threshold 15 with alpha 1/2 needs 15 * (1 - 1/2) = 7.5 stake at convergence.
  expect(minimumStake(.5, 15)).toBe(7.5);
  // With 10 stake and zero initial conviction: 0, 10, 15; reaching 15 takes 2 blocks.
  expect(blocksToPass(.5, 0, 10, 15)).toBe(2);
  expect(blocksToPass(.5, 15, 10, 15)).toBe(0);
  // The limit with 5 stake is 10, so threshold 15 is never reached.
  expect(blocksToPass(.5, 0, 5, 15)).toBeNull();
  // Approaching the limit 10 from below never reaches it in finite time.
  expect(blocksToPass(.5, 0, 5, 10)).toBeNull();
});
it('normalises current, future and threshold against effective supply', () => {
  // Supply 20 at alpha 1/2 has maximum 40; 10, 20 and 40 are 1/4, 1/2 and 1.
  expect(normaliseConviction(.5, 20, 10, 20, 40)).toEqual({ current: .25, future: .5, threshold: 1 });
});
it('tracks an account contribution using its own stake history', () => {
  // Stake 10 at block 0 gives conviction 10 at block 1; change to 4 then gives 5 + 4 = 9 at block 2.
  const history = [{ block: 0, stake: 10 }, { block: 1, stake: 4 }];
  expect(accountConviction(.5, history, 2)).toBe(9);
  // The account's 9 out of total conviction 18 is one half.
  expect(accountConvictionShare(.5, history, 2, 18)).toBe(.5);
});

it('builds a display from the contract threshold and raw amounts', async () => {
  const { convictionDisplay } = await import('../../src/conviction-math.js');
  // Threshold is 31, maximum conviction is 200, convergence is 40.
  const p = { requested: 25n, funds: 100n, effectiveSupply: 100n, maxRatio: 50n, weight: 1n, decay: 50n, base: 100n, currentConviction: 8n, totalStaked: 20n, accountConviction: 2n };
  expect(convictionDisplay(p)).toEqual({ currentShare: .04, forecastShare: .2, neededShare: .155, yoursShare: .01, othersShare: .03, outcome: 'mayPass', blocksToPass: 2, extraSupportNeeded: 0n, overLimit: false });
  expect(convictionDisplay({ ...p, requested: 0n }).outcome).toBe('signalling');
  expect(convictionDisplay({ ...p, requested: 0n }).neededShare).toBeNull();
  expect(convictionDisplay({ ...p, requested: 50n })).toMatchObject({ outcome: 'overLimit', overLimit: true, neededShare: null });
  expect(convictionDisplay({ ...p, currentConviction: 32n })).toMatchObject({ outcome: 'passed', blocksToPass: 0 });
  expect(convictionDisplay({ ...p, currentConviction: 31n })).toMatchObject({ outcome: 'mayPass', blocksToPass: 1 });
  expect(convictionDisplay({ ...p, currentConviction: 0n, totalStaked: 0n, accountConviction: 0n })).toMatchObject({ outcome: 'wontPass', blocksToPass: null, extraSupportNeeded: 16n });
  // Conviction is falling from an earlier peak, but has not yet reached the threshold.
  expect(convictionDisplay({ ...p, currentConviction: 28n, totalStaked: 4n })).toMatchObject({ outcome: 'wontPass', forecastShare: .04, extraSupportNeeded: 12n });
  expect(convictionDisplay({ ...p, paused: true })).toMatchObject({ outcome: 'paused', blocksToPass: null, forecastShare: null });
  expect(convictionDisplay({ ...p, funds: 0n })).toMatchObject({ outcome: 'overLimit' });
  expect(convictionDisplay({ ...p, effectiveSupply: 0n })).toMatchObject({ currentShare: null, forecastShare: null });
});
