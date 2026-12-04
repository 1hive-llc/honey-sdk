import { describe, expect, it } from 'vitest';
import { keccak256, stringToHex, type Address } from 'viem';
import { readDecisionAccount, readIdentityBond, readOwnChallenges, readAgreementDeposits, readActionDeposit, readAccountProposalPage } from '../../src/account.js';
const registry = '0x1111111111111111111111111111111111111111' as Address;
const account = '0x2222222222222222222222222222222222222222' as Address;
const token = '0x3333333333333333333333333333333333333333' as Address;
const ledger = '0x4444444444444444444444444444444444444444' as Address;
describe('account reads', () => {
  it('reads the identity bond context at a pinned block and rejects a different token', async () => {
    const calls: any[] = [];
    const client = { readContract: async <T>(request: any): Promise<T> => {
      calls.push(request); return ({stakeRegistry: ledger, stakeToken: token, lockedBalanceOf: 12n} as any)[request.functionName];
    } };
    expect(await readIdentityBond(client, registry, account, token, 42n)).toMatchObject({lockedRaw:'12',block:'42'});
    expect(calls.every(c => c.blockNumber === 42n)).toBe(true);
    expect(calls.find(c => c.functionName === 'lockedBalanceOf' && c.args.length === 2).args).toEqual([account, keccak256(stringToHex('honey-v2.stake-context.identity-bond'))]);
    await expect(readIdentityBond(client, registry, account, registry, 42n)).rejects.toThrow('Invalid identity bond');
  });
  it('reads eligibility and recorded vote together at the requested block', async () => {
    const calls: any[] = [];
    const client = { readContract: async <T>(request: any): Promise<T> => { calls.push(request); return (request.functionName === 'canVote' ? true : [2, account]) as T; } };
    expect(await readDecisionAccount(client, registry, '8', account, 42n)).toMatchObject({canVote:true,state:'Nay',caster:account,block:'42'});
    expect(calls.every(c => c.blockNumber === 42n)).toBe(true);
    await expect(readDecisionAccount(client, registry, '01', account, 42n)).rejects.toThrow('Invalid Decision');
  });
  it('reconciles bounded challenge events with Agreement and reports incomplete history', async () => {
    const client = { readContract: async <T>(request: any): Promise<T> => {
      if (request.functionName === 'getInitializationBlock') return 1n as T;
      if (request.functionName === 'getChallenge') return [5n,account,0n,'0x',0n,0,false,false,0n,0n] as T;
      if (request.functionName === 'getCollateralRequirement') return [token,0n,3n,4n] as T;
      return [registry,7n,0n,1n,account,false,'0x',3n,true] as T;
    } };
    const scan = async (from: bigint, to: bigint) => from <= 19999n && to >= 19999n ? [{actionId:5n,challengeId:3n,blockNumber:19999n,logIndex:1}] : [];
    const result = await readOwnChallenges(client, registry, account, 20000n, scan);
    expect(result).toMatchObject({complete:false,fromBlock:'10001',rows:[{actionId:'5',appId:'7',active:true,state:'Waiting'}]});
    await expect(readOwnChallenges(client, registry, account, 20000n, async () => [{actionId:5n,challengeId:3n,blockNumber:0n,logIndex:1}])).rejects.toThrow('Invalid challenge event');
  });

  it('separates Agreement locks from withdrawable pool funds and rejects inconsistent totals', async () => {
    let unlocked = 7n;
    const client = { readContract: async <T>(request: any): Promise<T> => ({stakingFactory:registry,getInstance:ledger,token,getLock:[3n,9n],unlockedBalanceOf:unlocked,getBalancesOf:[12n,5n]} as any)[request.functionName] };
    expect(await readAgreementDeposits(client, registry, account, token, 42n)).toMatchObject({lockedRaw:'3',claimableRaw:'7',staking:ledger});
    unlocked = 8n;
    await expect(readAgreementDeposits(client, registry, account, token, 42n)).rejects.toThrow('Inconsistent');
  });

  it('attributes only a bound open action to its submitter', async () => {
    const client = { readContract: async <T>(request:any): Promise<T> => (request.functionName === 'getAction' ? [registry,7n,2n,1n,account,false,'0x',0n,false] : [token,0n,11n,4n]) as T };
    expect(await readActionDeposit(client, ledger, registry, '7', '5', account, token, 42n)).toMatchObject({lockedRaw:'11'});
    await expect(readActionDeposit(client, ledger, registry, '8', '5', account, token, 42n)).rejects.toThrow('does not match');
  });

  it('paginates on-chain proposal IDs and filters by submitter', async () => {
    const client = {readContract:async <T>(r:any):Promise<T> => (r.functionName === 'proposalCounter' ? 5n : r.functionName === 'ABSTAIN_PROPOSAL_ID' ? 1n : [0n,false,ledger,0n,0n,0n,0n,0,r.args[0] === 3n ? account : registry,0n]) as T};
    expect(await readAccountProposalPage(client,registry,account,42n,1,2)).toMatchObject({rows:[{id:'3'}],hasNext:true});
    expect(await readAccountProposalPage(client,registry,account,42n,2,2)).toMatchObject({rows:[],hasNext:false});
    await expect(readAccountProposalPage(client,registry,account,42n,0)).rejects.toThrow('Invalid account proposal page');
  });
  it('skips unreadable proposals while preserving the rest of the account page', async () => {
    const client = {readContract:async <T>(r:any):Promise<T> => {
      if (r.functionName === 'proposalCounter') return 5n as T;
      if (r.functionName === 'ABSTAIN_PROPOSAL_ID') return 1n as T;
      if (r.args[0] === 4n) throw Error('oracle unavailable');
      return [0n,false,ledger,0n,0n,0n,0n,0,account,0n] as T;
    }};
    expect(await readAccountProposalPage(client,registry,account,42n,1,2)).toMatchObject({rows:[{id:'3'}],unreadable:1,hasNext:true});
  });

});

it('permits complete indexed challenge history while keeping the bounded RPC default',async()=>{
 const client={readContract:async <T>():Promise<T>=>1n as T};let ranges:[bigint,bigint][]=[];const scan=async(from:bigint,to:bigint)=>{ranges.push([from,to]);return [];};
 const bounded=await readOwnChallenges(client,registry,account,20000n,scan);expect(bounded.complete).toBe(false);expect(ranges[0]?.[0]).toBe(10001n);
 ranges=[];const indexed=await readOwnChallenges(client,registry,account,20000n,scan,{maxSpan:20001n,pageSize:20001n});expect(indexed.complete).toBe(true);expect(ranges).toEqual([[1n,20000n]]);
});
