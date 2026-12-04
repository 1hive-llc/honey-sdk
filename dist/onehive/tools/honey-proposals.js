import { listGardenProposals, readGardenConvictionConfig } from '../clients/garden.js';
import { requireChainClient } from '../clients/chain.js';
import { ONEHIVE } from '../addresses.js';
import { fail, ok } from '../schemas.js';
import { readConvictionProposal } from './governance.js';
import { calculateForecast } from '../../forecast.js';
function chainFromInput(input) {
    return input.chainId ?? input.network ?? 100;
}
function normalizeFirst(input) {
    return input.first ?? input.limit;
}
function lower(value) {
    return value?.toLowerCase();
}
function addMismatch(mismatches, field, subgraph, rpc) {
    if (subgraph === undefined || rpc === undefined)
        return;
    const subgraphValue = String(subgraph);
    const rpcValue = String(rpc);
    if (subgraphValue !== rpcValue)
        mismatches.push({ field, subgraph: subgraphValue, rpc: rpcValue });
}
function compareProposal(proposal, rpc) {
    const mismatches = [];
    addMismatch(mismatches, 'status', proposal.status, rpc.status);
    addMismatch(mismatches, 'requestedAmount', proposal.requestedAmount, rpc.requestedAmount);
    addMismatch(mismatches, 'totalTokensStaked', proposal.totalTokensStaked, rpc.stakedTokens);
    addMismatch(mismatches, 'stable', proposal.stable, rpc.stableRequestAmount);
    const subgraphBeneficiary = lower(proposal.beneficiary);
    const rpcBeneficiary = lower(rpc.beneficiary);
    if (subgraphBeneficiary !== undefined && rpcBeneficiary !== undefined && subgraphBeneficiary !== rpcBeneficiary) {
        mismatches.push({ field: 'beneficiary', subgraph: proposal.beneficiary ?? subgraphBeneficiary, rpc: rpc.beneficiary });
    }
    return { checked: true, ok: mismatches.length === 0, proposalId: rpc.proposalId, rpc, mismatches };
}
function isConvictionProposalType(proposal) {
    const type = proposal.type?.trim().toLowerCase();
    return type === undefined || type === 'proposal' || type === 'suggestion';
}
async function crossCheckProposal(proposal, chainId, client, conviction) {
    if (!isConvictionProposalType(proposal)) {
        const skipped = { checked: false, ok: true, mismatches: [], skippedReason: `RPC getProposal cross-check skipped for non-Conviction record type: ${proposal.type ?? 'unknown'}.` };
        if (proposal.number !== undefined)
            skipped.proposalId = proposal.number;
        return skipped;
    }
    const proposalId = proposal.number;
    if (!proposalId || !/^\d+$/.test(proposalId)) {
        return { checked: false, ok: false, mismatches: [], error: 'Subgraph proposal did not include a numeric proposal number for RPC getProposal cross-check.' };
    }
    try {
        const rpc = await readConvictionProposal({ proposalId, chainId }, client, conviction);
        return compareProposal(proposal, rpc);
    }
    catch (error) {
        return { checked: false, ok: false, proposalId, mismatches: [], error: error instanceof Error ? error.message : 'RPC proposal cross-check failed.' };
    }
}
export async function forecastHoneyProposal(input, deps = {}) {
    try {
        const chainId = chainFromInput(input);
        const dao = input.dao ?? ONEHIVE.DAO_KERNEL;
        const averageBlockTimeSeconds = input.averageBlockTimeSeconds ?? 5;
        const client = requireChainClient(deps.client);
        const configReader = deps.readGardenConvictionConfig ?? readGardenConvictionConfig;
        const proposal = await readConvictionProposal({ proposalId: input.proposalId, chainId }, client, deps.conviction);
        const config = await configReader({ dao, network: chainId }, deps.garden);
        const currentBlock = client.getBlockNumber ? await client.getBlockNumber() : BigInt(proposal.blockLast);
        const forecast = calculateForecast({ proposal, config: config.data, currentBlock, averageBlockTimeSeconds, chainId, dao });
        return ok(forecast, config.warnings);
    }
    catch (error) {
        return fail('honey_proposal_forecast_failed', error instanceof Error ? error.message : 'Failed to forecast Honey proposal.', undefined, true);
    }
}
export async function listHoneyProposals(input, deps = {}) {
    try {
        const chainId = chainFromInput(input);
        const dao = input.dao ?? ONEHIVE.DAO_KERNEL;
        const warnings = [];
        const listFn = deps.listGardenProposals ?? listGardenProposals;
        const listParams = { dao, network: chainId };
        const first = normalizeFirst(input);
        if (first !== undefined)
            listParams.first = first;
        if (input.skip !== undefined)
            listParams.skip = input.skip;
        if (input.statuses !== undefined)
            listParams.statuses = input.statuses;
        listParams.types = input.types ?? ['proposal'];
        if (input.orderBy !== undefined)
            listParams.orderBy = input.orderBy;
        if (input.orderDirection !== undefined)
            listParams.orderDirection = input.orderDirection;
        const subgraph = await listFn(listParams, deps.garden);
        warnings.push(...subgraph.warnings);
        const shouldCrossCheck = input.crossCheckRpc !== false;
        const client = shouldCrossCheck ? requireChainClient(deps.client) : undefined;
        const proposals = [];
        const crossCheckSummary = { checked: 0, passed: 0, failed: 0, errors: 0 };
        for (const proposal of subgraph.data) {
            const summary = { ...proposal, honeyContext: 'canonical-1hive' };
            if (shouldCrossCheck && client) {
                const check = await crossCheckProposal(proposal, chainId, client, deps.conviction);
                summary.rpcCrossCheck = check;
                if (check.checked) {
                    crossCheckSummary.checked += 1;
                    if (check.ok)
                        crossCheckSummary.passed += 1;
                    else if (check.error)
                        crossCheckSummary.errors += 1;
                    else
                        crossCheckSummary.failed += 1;
                }
                if (!check.ok)
                    warnings.push(`RPC cross-check ${check.error ? 'error' : 'mismatch'} for Honey proposal ${proposal.number ?? proposal.id}${check.error ? `: ${check.error}` : ''}.`);
            }
            proposals.push(summary);
        }
        return ok({ source: shouldCrossCheck ? 'gardens-subgraph+rpc-cross-check' : 'gardens-subgraph', dao, chainId, proposals, crossCheckSummary }, warnings);
    }
    catch (error) {
        return fail('honey_proposals_list_failed', error instanceof Error ? error.message : 'Failed to list Honey proposals.', undefined, true);
    }
}
