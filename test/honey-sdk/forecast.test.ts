import { describe, expect, it } from 'vitest';
import { calculateForecast } from '../../src/forecast.js';

describe('conviction forecast', () => {
  it('projects growth and estimates the block at current support', () => {
    // With decay 1/2, support 10 and initial conviction 0, the sequence is
    // 0, 10, 15, 17.5. A threshold of 15 is reached after two blocks.
    const result = calculateForecast({
      proposal: { proposalId: '1', stakedTokens: '10000000000000000000', convictionLast: '0', threshold: '15000000000000000000', blockLast: '100', requestedAmount: '1', open: true, executed: false },
      config: { decay: '1', pctBase: '2' }, currentBlock: 100n, averageBlockTimeSeconds: 5, chainId: 100, dao: 'fixture'
    });
    expect(result.eventualConviction).toBe('20');
    expect(result.estimatedBlocksUntilPass).toBe('2');
    expect(result.estimatedSecondsUntilPass).toBe('10');
    // At block 102, 0 → 10 → 15 under the same half-decay and support.
    expect(calculateForecast({ proposal: { proposalId: '1', stakedTokens: '10000000000000000000', convictionLast: '0', threshold: '15000000000000000000', blockLast: '100', requestedAmount: '1', open: true, executed: false }, config: { decay: '1', pctBase: '2' }, currentBlock: 102n, averageBlockTimeSeconds: 5, chainId: 100, dao: 'fixture' }).projectedCurrentConviction).toBe('15');
  });
});
