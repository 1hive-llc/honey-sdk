import { describe, expect, it } from 'vitest';
import { readConvictionParameters, readProposalVoterStake } from '../../src/conviction.js';

const cv = `0x${'1'.repeat(40)}` as const;
const vault = `0x${'2'.repeat(40)}` as const;
const token = `0x${'3'.repeat(40)}` as const;
const account = `0x${'4'.repeat(40)}` as const;

describe('pinned conviction reads', () => {
  it('reads pool and effective supply with contract-scaled parameters at the requested block', async () => {
    const calls: Array<{functionName:string; blockNumber?:bigint; args?:unknown[]}> = [];
    const values: Record<string, unknown> = { vault, requestToken: token, stakeToken: token, decay: 90n, weight: 2n, maxRatio: 30n, D: 100n, totalStaked: 10n, minThresholdStakePercentage: 20n, ONE_HUNDRED_PERCENT: 100n, balanceOf: 50n, totalSupply: 100n, getProposalVoterStake: 7n };
    const client = { getChainId: async () => 31337, async readContract<T>(req: {functionName:string; blockNumber?:bigint; args?:unknown[]}) { calls.push(req); return values[req.functionName] as T; } };
    expect(await readConvictionParameters(client, cv, 42n)).toMatchObject({ poolBalanceRaw: '50', effectiveSupplyRaw: '20', decay: '90', weight: '2', maxRatio: '30', base: '100' });
    expect(await readProposalVoterStake(client, cv, '5', account, 42n)).toBe(7n);
    expect(calls.every(call => call.blockNumber === 42n)).toBe(true);
    expect(calls.find(call => call.functionName === 'balanceOf')?.args).toEqual([vault]);
    expect(calls.find(call => call.functionName === 'getProposalVoterStake')?.args).toEqual([5n, account]);
    await expect(readProposalVoterStake(client, cv, '-1', account, 42n)).rejects.toThrow();
  });
});

it('reconstructs stake history and rejects incomplete event sequences', async () => {
  const { readStakeHistory } = await import('../../src/conviction.js');
  const client = { getChainId: async () => 31337, async readContract<T>(req: { functionName: string; blockNumber?: bigint }) { expect(req.blockNumber).toBe(20n); return (req.functionName === 'getInitializationBlock' ? 10n : 5n) as T; } };
  const events = [
    { account, proposalId: 5n, amount: 8n, added: true, blockNumber: 11n, logIndex: 1 },
    { account, proposalId: 5n, amount: 3n, added: false, blockNumber: 15n, logIndex: 1 }
  ];
  expect(await readStakeHistory(client, cv, '5', account, 20n, async () => events)).toEqual([
    { blockNumber: '11', logIndex: '1', amountRaw: '8', added: true, stakeAfterRaw: '8' },
    { blockNumber: '15', logIndex: '1', amountRaw: '3', added: false, stakeAfterRaw: '5' }
  ]);
  await expect(readStakeHistory(client, cv, '5', account, 20n, async () => events.slice(0, 1))).rejects.toThrow('does not match');
});

it('reconciles the complete voter allocation at one pinned block', async () => {
  const { readAccountSupport } = await import('../../src/conviction.js');
  const client = { getChainId: async () => 31337, async readContract<T>(req: { functionName: string; blockNumber?: bigint; args?: unknown[] }) {
    expect(req.blockNumber).toBe(42n);
    return (req.functionName === 'getTotalVoterStake' ? 7n : req.functionName === 'getVoterStakedProposals' ? [5n, 6n] : req.args?.[0] === 5n ? 3n : 4n) as T;
  } };
  expect(await readAccountSupport(client, cv, account, 42n)).toEqual({totalStakeRaw:'7', proposals:[{proposalId:'5',stakeRaw:'3'},{proposalId:'6',stakeRaw:'4'}]});
});

it('reconciles long indexed support history while retaining the bounded RPC default', async () => {
  const {readStakeHistory}=await import('../../src/conviction.js');
  const client={getChainId:async()=>100,async readContract<T>(req:{functionName:string}){return (req.functionName==='getInitializationBlock'?10n:5n) as T;}};
  const event={account,proposalId:5n,amount:5n,added:true,blockNumber:11n,logIndex:0};
  let calls=0;const scan=async(from:bigint,to:bigint)=>{calls++;expect([from,to]).toEqual([10n,20000n]);return [event];};
  expect(await readStakeHistory(client,cv,'5',account,20000n,scan)).toBeNull();expect(calls).toBe(0);
  expect(await readStakeHistory(client,cv,'5',account,20000n,scan,{maxSpan:20001n,pageSize:20001n})).toMatchObject([{stakeAfterRaw:'5'}]);expect(calls).toBe(1);
});
