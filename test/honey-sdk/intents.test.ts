import { describe, expect, it } from 'vitest';
import { decodeFunctionData, parseAbi, type Address } from 'viem';
import { erc20Abi } from '../../src/abis/erc20.js';
import { disputableVotingAbi } from '../../src/abis/disputableVoting.js';
import { convictionVotingAbi } from '../../src/abis/convictionVoting.js';
import { buildIntent, intentRefusal } from '../../src/intents.js';
const collateral = '0x1111111111111111111111111111111111111111' as Address;
describe('intent encoding', () => {
  it('encodes a bounded signaling proposal and rejects extra arguments', () => {
    const value = {kind:'conviction.addSignalingProposal', title:'Synthetic signal', link:'0x1234'};
    const tx = buildIntent(value, {});
    expect(decodeFunctionData({abi:convictionVotingAbi,data:tx.data})).toMatchObject({functionName:'addSignalingProposal',args:['Synthetic signal','0x1234']});
    expect(() => buildIntent({...value,beneficiary:collateral}, {})).toThrow(intentRefusal);
  });
  it('names the problem and shows a valid expected shape for unknown intents', () => {
    expect(() => buildIntent({ kind: 'anything', data: '0x' }, { collateral })).toThrow(intentRefusal);
    expect(intentRefusal).toContain('{"kind":"decision.vote","voteId":"1","supports":true}');
    expect(() => buildIntent({ kind: 'decision.vote', voteId: '1', supports: true }, { collateral })).not.toThrow();
  });
  it('builds calldata from typed arguments and rejects extra fields', () => {
    const tx = buildIntent({ kind: 'decision.vote', voteId: '42', supports: true }, { collateral });
    expect(decodeFunctionData({ abi: disputableVotingAbi, data: tx.data })).toMatchObject({ functionName: 'vote', args: [42n, true] });
    expect(() => buildIntent({ kind: 'decision.vote', voteId: '42', supports: true, data: '0x' }, { collateral })).toThrow(intentRefusal);
  });
  it('encodes a representative vote for the named principal', () => {
    const representativeVoteAbi = parseAbi(['function voteOnBehalfOf(uint256,bool,address[])']);
    const result = buildIntent({ kind: 'decision.voteRepresentative', voteId: '3', supports: false, principal: collateral }, { collateral });
    expect(decodeFunctionData({ abi: representativeVoteAbi, data: result.data })).toMatchObject({ functionName: 'voteOnBehalfOf', args: [3n, false, [collateral]] });
  });
  it('builds approval to the pinned spender for its funding action', () => {
    const conviction = '0x2222222222222222222222222222222222222222' as Address;
    const keeper = '0x3333333333333333333333333333333333333333' as Address;
    const spenders = { collateral, conviction, keeper };
    for (const [funding, spender] of [['agreement.collateral', collateral], ['conviction.stake', conviction], ['keeper.stake', keeper]]) {
      const tx = buildIntent({ kind: 'token.approve', amount: '12', funding }, spenders);
      expect(decodeFunctionData({ abi: erc20Abi, data: tx.data })).toMatchObject({ functionName: 'approve', args: [spender, 12n] });
    }
    expect(() => buildIntent({ kind: 'token.approve', amount: '12', funding: 'unknown' }, spenders)).toThrow('exact amount');
  });
  it('encodes human identity and case actions without accepting raw calldata', () => {
    const identity = buildIntent({ kind: 'identity.apply', evidenceHash: `0x${'1'.repeat(64)}` }, {});
    expect(identity.contract).toBe('IdentityRegistry');
    expect(() => buildIntent({ kind: 'identity.apply', evidenceHash: '0x12' }, {})).toThrow(intentRefusal);
    expect(buildIntent({ kind: 'case.openAppeal', coreId: '2' }, {}).contract).toBe('KeeperCore');
    expect(() => buildIntent({ kind: 'case.openAppeal', coreId: '2', data: '0x' }, {})).toThrow(intentRefusal);
  });
  it('refuses unlimited approvals', () => {
    expect(() => buildIntent({ kind: 'token.approve', funding: 'agreement.collateral', amount: ((1n << 256n) - 1n).toString() }, { collateral })).toThrow('exact amount');
  });
});
