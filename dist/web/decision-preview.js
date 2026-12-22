import { getAddress } from 'viem';
import { buildDecisionCastVotePreview, buildDecisionExecutePreview } from '../onehive/tools/decision.js';
import { QueryFailure, validAddress, validId } from './profile.js';
export async function previewDecisionVote(p, input, client) {
    if (!p.jurySimulation || (p.chainId !== 31337 && !p.verifiedTestDao) || typeof input.id !== 'string' || !validId(input.id) ||
        !validAddress(input.account) || typeof input.supports !== 'boolean')
        throw new QueryFailure('decision-not-ready');
    if (await client.getChainId() !== p.chainId)
        throw new QueryFailure('wrong-chain');
    if (!client.getBlockNumber)
        throw new QueryFailure('unavailable');
    const blockNumber = await client.getBlockNumber();
    const account = getAddress(input.account);
    let abnormal = false;
    const result = await buildDecisionCastVotePreview({ voteId: input.id, from: account, supports: input.supports, ...(input.principal ? { principal: input.principal } : {}), chainId: p.chainId }, {
        ...(p.contracts.decision ? { decision: p.contracts.decision } : {}),
        client: { ...client, simulateContract: req => client.simulateContract({ ...req, blockNumber }), async readContract(req) {
                const value = await client.readContract({ ...req, blockNumber });
                // Require Normal independently of the two voting-permission getters.
                if (req.functionName === 'getVote' && (!Array.isArray(value) || value[5] !== 0)) {
                    abnormal = true;
                    throw new QueryFailure('decision-not-ready');
                }
                return value;
            } }
    });
    if (result.error?.code === 'cannot_vote')
        throw new QueryFailure('decision-cannot-vote');
    if (abnormal || result.error?.code === 'vote_not_open')
        throw new QueryFailure('decision-not-ready');
    if (result.error?.code === 'simulation_reverted')
        throw new QueryFailure('simulation');
    if (!result.ok || !result.data)
        throw new QueryFailure('unavailable');
    if (result.data.simulation.status !== 'success')
        throw new QueryFailure('simulation');
    return { id: input.id, account, supports: input.supports, simulation: 'success', tx: { chainId: result.data.chainId, from: result.data.from, to: result.data.to, data: result.data.data, value: result.data.value }, submitted: false };
}
export async function previewDecisionExecution(p, input, client) {
    if (!p.jurySimulation || (p.chainId !== 31337 && !p.verifiedTestDao) || !p.contracts.decision || !validId(input.id) || !validAddress(input.account) || !/^0x(?:[a-fA-F0-9]{2}){1,1500}$/.test(input.executionScript))
        throw new QueryFailure('decision-not-ready');
    if (await client.getChainId() !== p.chainId)
        throw new QueryFailure('wrong-chain');
    if (!client.getBlockNumber)
        throw new QueryFailure('unavailable');
    const blockNumber = await client.getBlockNumber();
    const pinned = { ...client, readContract: (req) => client.readContract({ ...req, blockNumber }), simulateContract: (req) => client.simulateContract({ ...req, blockNumber }) };
    const result = await buildDecisionExecutePreview({ voteId: input.id, from: getAddress(input.account), executionScript: input.executionScript, chainId: p.chainId }, { client: pinned, decision: p.contracts.decision });
    if (result.error?.code === 'cannot_execute')
        throw new QueryFailure('decision-cannot-enact');
    if (!result.ok || !result.data || result.data.to.toLowerCase() !== p.contracts.decision.toLowerCase() || result.data.from?.toLowerCase() !== input.account.toLowerCase() || result.data.simulation.status !== 'success')
        throw new QueryFailure('simulation');
    const tx = result.data;
    return { id: input.id, account: getAddress(input.account), tx: { chainId: tx.chainId, from: tx.from, to: tx.to, data: tx.data, value: tx.value }, submitted: false };
}
