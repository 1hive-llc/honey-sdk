import { getAddress } from 'viem';
import type { ChainClient, ContractReadRequest } from '../onehive/clients/chain.js';
import type { HexAddress } from '../onehive/schemas.js';
import { buildProposalActionPreview } from '../onehive/tools/governance.js';
import { QueryFailure, validAddress, validId, type Profile } from './profile.js';

export type ConvictionExecuteInput = { id:string; account:HexAddress };
export async function previewConvictionExecution(p:Profile,input:ConvictionExecuteInput,client:ChainClient) {
  if (!p.jurySimulation || (p.chainId !== 31337 && !p.verifiedTestDao) || !p.contracts.conviction || !validId(input.id) || !validAddress(input.account)) throw new QueryFailure('execution-not-ready');
  if (await client.getChainId() !== p.chainId) throw new QueryFailure('wrong-chain');
  if (!client.getBlockNumber) throw new QueryFailure('unavailable');
  const blockNumber = await client.getBlockNumber();
  const pinned = { ...client, readContract: <T>(req: ContractReadRequest) => client.readContract<T>({ ...req, blockNumber }), simulateContract: (req: Parameters<ChainClient['simulateContract']>[0]) => client.simulateContract({ ...req, blockNumber }) };
  const result = await buildProposalActionPreview({proposalId:input.id,from:getAddress(input.account),chainId:p.chainId},'execute',{client:pinned,conviction:p.contracts.conviction})
    .catch(() => { throw new QueryFailure('simulation'); });
  if (!result.ok || !result.data || result.data.to.toLowerCase() !== p.contracts.conviction.toLowerCase() || result.data.from?.toLowerCase() !== input.account.toLowerCase() || result.data.simulation.status !== 'success') throw new QueryFailure('simulation');
  const tx=result.data;
  return {id:input.id,account:getAddress(input.account),tx:{chainId:tx.chainId,from:tx.from,to:tx.to,data:tx.data,value:tx.value},submitted:false as const};
}
