import { expect, it } from 'vitest';
import { appealFundingTarget, convictionThreshold, stakeDelta, supportAfterChange } from '../../src/calculations.js';

it('calculates the conviction threshold with minimum active stake', () => {
  // alpha = 1/2, beta = 1/2, rho = 1/4, request = 0;
  // minimum active stake is 20% of 50 = 10, so .25 * 10 / (.5 * .5²) = 20.
  expect(convictionThreshold({ requested: 0n, funds: 100n, maxRatio: 50n, weight: 25n, decay: 50n, base: 100n, totalStaked: 8n, tokenSupply: 50n, minStakePercentage: 20n, percentageBase: 100n })).toBe(20n);
});
it('calculates support before and after changing an allocation', () => {
  // Total 12 includes the account's 5; replacing 5 with 8 yields 12 - 5 + 8 = 15.
  expect(supportAfterChange(12n, 5n, 8n)).toEqual({ totalBefore: 12n, totalAfter: 15n, accountBefore: 5n, accountAfter: 8n });
  expect(() => supportAfterChange(4n, 5n, 8n)).toThrow();
});

it('calculates stake changes and appeal funding', () => {
  // Increasing 7 units to 12 requires 5; decreasing to 3 changes it by -4.
  expect(stakeDelta(12n, 7n)).toBe(5n);
  expect(stakeDelta(3n, 7n)).toBe(-4n);
  // Base cost 11 plus a 50% multiplier is 11 + floor(11 * 5000 / 10000) = 16.
  expect(appealFundingTarget(11n, 5000n)).toBe(16n);
});
