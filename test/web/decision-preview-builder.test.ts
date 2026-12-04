import { describe, expect, it, vi } from 'vitest';
import type { ChainClient, ContractReadRequest } from '../../src/onehive/clients/chain.js';
import { previewDecisionVote } from '../../src/web/decision-preview.js';
import { actor, profile } from './fixture.js';

const input = { id: '0', account: actor, supports: false } as const;
function setup(status = 0, open = true, eligible = true) {
  const simulation = vi.fn(async () => ({ status: 'success' as const }));
  const send = vi.fn(async () => { throw Error('unexpected submission'); });
  const client: ChainClient = { chainId: 31337, getChainId: vi.fn(async () => 31337),
    getBlockNumber: async () => 7n, getBytecode: async () => '0x01', estimateGas: async () => 1n,
    simulateContract: simulation,
    async readContract<T>(req: ContractReadRequest) {
      expect(req.blockNumber).toBe(7n);
      const values: Record<string, unknown> = { getVote: [0n,0n,1n,1n,1n,status,0n,0n,0n,0n,0n,0,'0x'],
        getSetting: Array(7).fill(0n), canExecute: false, isVoteOpenForVoting: open, canVote: eligible, getCastVote: [0, actor] };
      return values[req.functionName] as T;
    } };
  return { client, send, simulation };
}

describe('Decision browser projection of the real protocol builder', () => {
  it.each([true,false])('simulates the requested direction (%s), never submitting', async supports => {
    const {client, simulation, send} = setup();
    expect(await previewDecisionVote(profile, {...input, supports}, client)).toMatchObject({...input, supports, simulation:'success', submitted:false, tx: { chainId: 31337, from: actor, data: expect.stringMatching(/^0x/) }});
    expect(simulation).toHaveBeenCalledWith(expect.objectContaining({account:actor, functionName:'vote', args:[0n,supports]}));
    expect(send).not.toHaveBeenCalled();
  });
  it.each([[1,true,true],[2,true,true],[3,true,true],[0,false,true]] as const)('refuses status=%i open=%s eligible=%s', async (status, open, eligible) => {
    const {client, simulation} = setup(status,open,eligible);
    await expect(previewDecisionVote(profile,input,client)).rejects.toMatchObject({code:'decision-not-ready'});
    expect(simulation).not.toHaveBeenCalled();
  });
  it('refuses an ineligible account with a specific reason', async () => {
    await expect(previewDecisionVote(profile,input,setup(0,true,false).client)).rejects.toMatchObject({code:'decision-cannot-vote'});
  });
  it('refuses remote profiles before RPC, wrong actual chains before simulation, and reverts without details', async () => {
    const {client, simulation} = setup();
    await expect(previewDecisionVote({...profile,jurySimulation:false},input,client)).rejects.toMatchObject({code:'decision-not-ready'});
    expect(client.getChainId).not.toHaveBeenCalled();
    await expect(previewDecisionVote(profile,input,{...client,getChainId:async()=>100})).rejects.toMatchObject({code:'wrong-chain'});
    expect(simulation).not.toHaveBeenCalled();
    await expect(previewDecisionVote(profile,input,{...client,simulateContract:async()=>({status:'revert',revertReason:'upstream details'})})).rejects.toMatchObject({message:'simulation'});
  });
});

describe('Decision execution preview', () => {
  it('requires the stored script hash and simulates for the bound human without sending', async () => {
    const { keccak256 } = await import('viem');
    const { ONEHIVE } = await import('../../src/onehive/addresses.js');
    const { previewDecisionExecution } = await import('../../src/web/decision-preview.js');
    const script = '0x00000001' as const;
    const send = vi.fn();
    const client: ChainClient = {chainId:31337,getChainId:async()=>31337,getBlockNumber:async()=>7n,getBytecode:async()=> '0x01',estimateGas:async()=>1n,
      simulateContract:async()=>({status:'success' as const}),
      async readContract<T>(req:ContractReadRequest) {
        if (req.address !== ONEHIVE.DISPUTABLE_VOTING) throw Error('Unexpected Decision binding.');
        const values:Record<string,unknown> = {getVote:[250n,0n,1000n,1n,1n,0,0n,0n,0n,0n,0n,0,keccak256(script)],getSetting:Array(7).fill(0n),canExecute:true,isVoteOpenForVoting:false};
        return values[req.functionName] as T;
      }};
    const bound = {...profile,contracts:{...profile.contracts,decision:ONEHIVE.DISPUTABLE_VOTING}};
    const input = {id:'0',account:actor as `0x${string}`,executionScript:script};
    expect(await previewDecisionExecution(bound,input,client)).toMatchObject({submitted:false,tx:{to:ONEHIVE.DISPUTABLE_VOTING,from:actor}});
    expect(send).not.toHaveBeenCalled();
    const notReady = {...client, async readContract<T>(req:ContractReadRequest) { if (req.functionName === 'canExecute') return false as T; return client.readContract<T>(req); }};
    await expect(previewDecisionExecution(bound,input,notReady)).rejects.toMatchObject({code:'decision-cannot-enact'});
    await expect(previewDecisionExecution(bound,{...input,executionScript:'0x1234'},client)).rejects.toMatchObject({code:'simulation'});
    await expect(previewDecisionExecution(bound,input,{...client,getChainId:async()=>100})).rejects.toMatchObject({code:'wrong-chain'});
    await expect(previewDecisionExecution({...bound,contracts:{...bound.contracts,decision:'0x1111111111111111111111111111111111111111'}},input,client)).rejects.toMatchObject({code:'simulation'});
  });
});
