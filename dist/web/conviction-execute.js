import { getAddress } from 'viem';
import { buildProposalActionPreview } from '../onehive/tools/governance.js';
import { QueryFailure, validAddress, validId } from './profile.js';
export async function previewConvictionExecution(p, input, client) {
    if (!p.jurySimulation || (p.chainId !== 31337 && !p.verifiedTestDao) || !p.contracts.conviction || !validId(input.id) || !validAddress(input.account))
        throw new QueryFailure('execution-not-ready');
    if (await client.getChainId() !== p.chainId)
        throw new QueryFailure('wrong-chain');
    if (!client.getBlockNumber)
        throw new QueryFailure('unavailable');
    const blockNumber = await client.getBlockNumber();
    const pinned = { ...client, readContract: (req) => client.readContract({ ...req, blockNumber }), simulateContract: (req) => client.simulateContract({ ...req, blockNumber }) };
    const result = await buildProposalActionPreview({ proposalId: input.id, from: getAddress(input.account), chainId: p.chainId }, 'execute', { client: pinned, conviction: p.contracts.conviction })
        .catch(() => { throw new QueryFailure('simulation'); });
    if (!result.ok || !result.data || result.data.to.toLowerCase() !== p.contracts.conviction.toLowerCase() || result.data.from?.toLowerCase() !== input.account.toLowerCase() || result.data.simulation.status !== 'success')
        throw new QueryFailure('simulation');
    const tx = result.data;
    return { id: input.id, account: getAddress(input.account), tx: { chainId: tx.chainId, from: tx.from, to: tx.to, data: tx.data, value: tx.value }, submitted: false };
}
