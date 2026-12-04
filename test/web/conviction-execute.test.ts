import { describe, expect, it } from 'vitest';
import { decodeFunctionData } from 'viem';
import { convictionVotingAbi } from '../../src/abis/convictionVoting.js';
import { ONEHIVE } from '../../src/onehive/addresses.js';
import { previewConvictionExecution } from '../../src/web/conviction-execute.js';
import { actor, fixture, profile } from './fixture.js';

const p = {...profile,contracts:{...profile.contracts,conviction:ONEHIVE.CONVICTION_VOTING}};
function client() {
  const c = fixture({stakePhase:0}).client;
  return {...c,getBytecode:async()=> '0x01' as const,simulateContract:async()=>({status:'success' as const})};
}
describe('local Conviction execution', () => {
  it('builds only the simulated execution for the bound proposal and human account', async () => {
    const result = await previewConvictionExecution(p,{id:'20',account:actor},client());
    expect(result).toMatchObject({submitted:false,tx:{chainId:31337,from:actor,to:ONEHIVE.CONVICTION_VOTING,value:'0'}});
    const decoded = decodeFunctionData({abi:convictionVotingAbi,data:result.tx.data});
    expect(decoded).toMatchObject({functionName:'executeProposal',args:[20n]});
  });
  it('refuses a closed proposal, wrong chain and reverted simulation', async () => {
    await expect(previewConvictionExecution(p,{id:'19',account:actor},client())).rejects.toMatchObject({code:'simulation'});
    const wrong = {...p,contracts:{...p.contracts,conviction:'0x1111111111111111111111111111111111111111' as const}};
    await expect(previewConvictionExecution(wrong,{id:'20',account:actor},client())).rejects.toMatchObject({code:'simulation'});
    await expect(previewConvictionExecution(p,{id:'20',account:actor},{...client(),getChainId:async()=>100})).rejects.toMatchObject({code:'wrong-chain'});
    await expect(previewConvictionExecution(p,{id:'20',account:actor},{...client(),simulateContract:async()=>({status:'revert' as const})})).rejects.toMatchObject({code:'simulation'});
  });
});
