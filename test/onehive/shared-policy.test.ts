import { describe, expect, it } from 'vitest';
import { encodeFunctionData, type Address } from 'viem';
import { disputableVotingAbi } from '../../src/abis/disputableVoting.js';
import { buildTxPreview } from '../../src/onehive/clients/tx.js';
import { previewIntent } from '../../src/onehive/preview-intent.js';
import { preflightSubmitPreview } from '../../src/onehive/tools/tx-preflight.js';
const account = '0x1111111111111111111111111111111111111111' as Address;
const target = '0x2222222222222222222222222222222222222222' as Address;
const tx = () => buildTxPreview({ chainId: 31337, from: account, to: target, data: encodeFunctionData({ abi: disputableVotingAbi, functionName: 'vote', args: [1n, true] }), contractName: 'DisputableVoting', method: 'vote', args: { voteId: '1', supports: true }, humanSummary: 'Vote yes.' });
describe('shared CLI policy boundary', () => {
  it('reconstructs the intent and refuses calldata or argument tampering', () => {
    const preview = tx();
    expect(previewIntent(preview, { collateral: target })).toEqual({ kind: 'decision.vote', voteId: '1', supports: true });
    preview.decoded.args.supports = false;
    expect(() => previewIntent(preview, { collateral: target })).toThrow('does not match its intent');
  });
  it('fails closed when the explicit binding check fails', async () => {
    const result = await preflightSubmitPreview({ tx: tx(), check: async () => { throw Error('No verified deployment.'); } });
    expect(result.checks).toContainEqual(expect.objectContaining({ name: 'shared-transaction-check', status: 'fail' }));
    expect(result.tx.simulation.status).toBe('revert');
  });
});
