import { encodeFunctionData, stringToHex } from 'viem';
import { parseHnyAmount } from '../../amounts.js';
import { agreementAbi, agreementChallengeStates } from '../../abis/agreement.js';
import { ONEHIVE, referenceAddress } from '../addresses.js';
import { requireChainClient } from '../clients/chain.js';
import { buildTxPreview } from '../clients/tx.js';
import { evaluateTxPolicy } from '../policy.js';
import { fail, ok } from '../schemas.js';
const GNOSIS_CHAIN_ID = 100;
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
export function agreementAddress(address) {
    return address ?? referenceAddress('onehive', 'agreement', ONEHIVE.AGREEMENT);
}
// Builders that read the action and then simulate must keep the caller's trusted Agreement address for the transaction target too;
// an omitted address still resolves to the reference default inside agreementAddress().
function agreementDeps(client, deps) {
    return deps.agreement === undefined ? { client } : { client, agreement: deps.agreement };
}
function parseId(id, label) {
    if (typeof id === 'number') {
        if (!Number.isInteger(id) || id < 0)
            throw new Error(`${label} must be a non-negative integer.`);
        return BigInt(id);
    }
    if (!/^\d+$/.test(id))
        throw new Error(`${label} must be a non-negative integer string.`);
    return BigInt(id);
}
function challengeState(code) {
    return agreementChallengeStates[code] ?? `Unknown(${code})`;
}
async function assertChain(client, chainId) {
    const active = await client.getChainId();
    if (active !== chainId)
        throw new Error(`RPC endpoint is connected to chain ${active}, requested ${chainId}.`);
}
async function readAction(client, agreement, actionId) {
    const result = await client.readContract({
        address: agreement, abi: agreementAbi, functionName: 'getAction', args: [actionId]
    });
    const [canChallenge, canClose] = await Promise.all([
        client.readContract({ address: agreement, abi: agreementAbi, functionName: 'canChallenge', args: [actionId] }),
        client.readContract({ address: agreement, abi: agreementAbi, functionName: 'canClose', args: [actionId] })
    ]);
    const action = {
        actionId: actionId.toString(),
        disputable: result[0],
        disputableActionId: result[1].toString(),
        collateralRequirementId: result[2].toString(),
        settingId: result[3].toString(),
        submitter: result[4],
        closed: result[5],
        context: result[6],
        lastChallengeId: result[7].toString(),
        lastChallengeActive: result[8],
        canChallenge,
        canClose
    };
    if (result[7] > 0n) {
        const [canSettle, canClaimSettlement, canDispute] = await Promise.all([
            client.readContract({ address: agreement, abi: agreementAbi, functionName: 'canSettle', args: [actionId] }).catch(() => false),
            client.readContract({ address: agreement, abi: agreementAbi, functionName: 'canClaimSettlement', args: [actionId] }).catch(() => false),
            client.readContract({ address: agreement, abi: agreementAbi, functionName: 'canDispute', args: [actionId] }).catch(() => false)
        ]);
        action.canSettle = canSettle;
        action.canClaimSettlement = canClaimSettlement;
        action.canDispute = canDispute;
    }
    return action;
}
async function readChallenge(client, agreement, challengeId) {
    const result = await client.readContract({
        address: agreement, abi: agreementAbi, functionName: 'getChallenge', args: [challengeId]
    });
    const challenge = {
        challengeId: challengeId.toString(),
        actionId: result[0].toString(),
        challenger: result[1],
        endDate: result[2].toString(),
        context: result[3],
        settlementOffer: result[4].toString(),
        stateCode: Number(result[5]),
        state: challengeState(Number(result[5])),
        submitterFinishedEvidence: result[6],
        challengerFinishedEvidence: result[7],
        disputeId: result[8].toString(),
        ruling: result[9].toString()
    };
    const fees = await client.readContract({
        address: agreement, abi: agreementAbi, functionName: 'getChallengeArbitratorFees', args: [challengeId]
    }).catch(() => undefined);
    if (fees) {
        challenge.submitterArbitratorFeesToken = fees[0];
        challenge.submitterArbitratorFeesAmount = fees[1].toString();
        challenge.challengerArbitratorFeesToken = fees[2];
        challenge.challengerArbitratorFeesAmount = fees[3].toString();
    }
    return challenge;
}
async function readCollateral(client, agreement, disputable, collateralRequirementId) {
    const result = await client.readContract({
        address: agreement, abi: agreementAbi, functionName: 'getCollateralRequirement', args: [disputable, collateralRequirementId]
    });
    return {
        disputable,
        collateralRequirementId: collateralRequirementId.toString(),
        collateralToken: result[0],
        challengeDuration: result[1].toString(),
        actionAmount: result[2].toString(),
        challengeAmount: result[3].toString()
    };
}
export async function readAgreementState(input, deps = {}) {
    try {
        const chainId = input.chainId ?? GNOSIS_CHAIN_ID;
        const client = requireChainClient(deps.client);
        await assertChain(client, chainId);
        const out = { collateralRiskWarnings: [] };
        if (input.signer) {
            const signer = await client.readContract({ address: agreementAddress(deps.agreement), abi: agreementAbi, functionName: 'getSigner', args: [input.signer] });
            out.signer = { address: input.signer, lastSettingIdSigned: signer[0].toString(), mustSign: signer[1] };
        }
        if (input.actionId !== undefined) {
            const actionId = parseId(input.actionId, 'actionId');
            const action = await readAction(client, agreementAddress(deps.agreement), actionId);
            out.action = action;
            if (action.disputable.toLowerCase() !== ZERO_ADDRESS.toLowerCase()) {
                out.collateralRequirement = await readCollateral(client, agreementAddress(deps.agreement), action.disputable, BigInt(action.collateralRequirementId));
                out.collateralRiskWarnings.push(`Challenging this action can lock challenger collateral amount ${out.collateralRequirement.challengeAmount} of token ${out.collateralRequirement.collateralToken}.`);
            }
            if (BigInt(action.lastChallengeId) > 0n)
                out.challenge = await readChallenge(client, agreementAddress(deps.agreement), BigInt(action.lastChallengeId));
        }
        else if (input.disputableApp) {
            out.collateralRiskWarnings.push(`Provide an actionId to resolve the active collateral requirement for disputable app ${input.disputableApp}.`);
        }
        return ok(out, out.collateralRiskWarnings);
    }
    catch (error) {
        return fail('agreement_state_failed', error instanceof Error ? error.message : 'Failed to read Agreement state.', undefined, true);
    }
}
async function simulateAndPolicy(client, preview, functionName, args, account) {
    await assertChain(client, preview.chainId);
    const code = await client.getBytecode(preview.to);
    const blockNumber = await client.getBlockNumber?.();
    const simulation = await client.simulateContract({ account, address: preview.to, abi: agreementAbi, functionName, args, ...(blockNumber !== undefined ? { blockNumber } : {}) });
    preview.from = account;
    preview.simulation = simulation.status === 'success'
        ? { status: 'success', ...(simulation.gasEstimate !== undefined ? { gasEstimate: simulation.gasEstimate.toString() } : {}) }
        : { status: 'revert', ...(simulation.revertReason !== undefined ? { revertReason: simulation.revertReason } : {}) };
    preview.policy.checks = evaluateTxPolicy(preview, {
        chainId: preview.chainId,
        allowTestnetWrites: preview.chainId !== 100,
        methodSelectorKnown: true,
        targetHasCode: Boolean(code && code !== '0x'),
        abiLockStatus: 'match',
        simulationStatus: preview.simulation.status
    });
    return preview;
}
async function buildAgreementPreview(input, deps = {}) {
    try {
        const chainId = input.chainId ?? GNOSIS_CHAIN_ID;
        const client = requireChainClient(deps.client);
        const account = input.from;
        if (!account)
            return fail('from_required', 'A from address is required to simulate Agreement transaction previews.', undefined, false);
        const data = encodeFunctionData({ abi: agreementAbi, functionName: input.method, args: input.args });
        const preview = buildTxPreview({
            chainId,
            from: account,
            to: agreementAddress(deps.agreement),
            data,
            contractName: 'Agreement',
            method: input.method,
            args: input.decodedArgs,
            humanSummary: input.summary,
            risk: input.risk ?? 'high'
        });
        const simulated = await simulateAndPolicy(client, preview, input.method, input.args, account);
        if (simulated.simulation.status === 'revert')
            return fail('simulation_reverted', `${input.method} simulation reverted.`, simulated, false);
        return ok(simulated);
    }
    catch (error) {
        return fail('agreement_preview_failed', error instanceof Error ? error.message : 'Failed to build Agreement preview.', undefined, true);
    }
}
export async function buildSignAgreementPreview(input, deps = {}) {
    const settingId = parseId(input.settingId, 'settingId');
    return buildAgreementPreview({ chainId: input.chainId, from: input.from, method: 'sign', args: [settingId], decodedArgs: { settingId: settingId.toString() }, summary: `Sign 1Hive Agreement setting ${settingId}.`, risk: 'medium' }, deps);
}
export async function buildChallengeActionPreview(input, deps = {}) {
    const chainId = input.chainId ?? GNOSIS_CHAIN_ID;
    const client = requireChainClient(deps.client);
    const actionId = parseId(input.actionId, 'actionId');
    const action = await readAction(client, agreementAddress(deps.agreement), actionId);
    if (!action.canChallenge)
        return fail('cannot_challenge', `Agreement action ${actionId} cannot be challenged.`, { action }, false);
    const collateral = await readCollateral(client, agreementAddress(deps.agreement), action.disputable, BigInt(action.collateralRequirementId));
    const settlementOffer = parseHnyAmount(input.settlementOfferHny);
    if (settlementOffer > BigInt(collateral.actionAmount))
        return fail('settlement_offer_too_high', 'Settlement offer exceeds the action collateral amount.', { action, collateral, settlementOffer: settlementOffer.toString() }, false);
    const context = stringToHex(input.context);
    const result = await buildAgreementPreview({ chainId, from: input.from, method: 'challengeAction', args: [actionId, settlementOffer, input.finishedEvidence, context], decodedArgs: { actionId: actionId.toString(), settlementOffer: settlementOffer.toString(), finishedEvidence: input.finishedEvidence, context }, summary: `Challenge Agreement action ${actionId}. This can lock challenger collateral and may lead to Celeste dispute costs.`, risk: 'critical' }, agreementDeps(client, deps));
    if (result.ok)
        result.warnings.push(`Collateral risk: challenge can lock ${collateral.challengeAmount} of token ${collateral.collateralToken}; settlement offer ${settlementOffer}.`);
    return result;
}
export async function buildSettleActionPreview(input, deps = {}) {
    const chainId = input.chainId ?? GNOSIS_CHAIN_ID;
    const client = requireChainClient(deps.client);
    const actionId = parseId(input.actionId, 'actionId');
    const action = await readAction(client, agreementAddress(deps.agreement), actionId);
    if (!action.canSettle && !action.canClaimSettlement)
        return fail('cannot_settle', `Agreement action ${actionId} cannot be settled.`, { action }, false);
    return buildAgreementPreview({ chainId, from: input.from, method: 'settleAction', args: [actionId], decodedArgs: { actionId: actionId.toString() }, summary: `Settle Agreement action ${actionId}.`, risk: 'high' }, agreementDeps(client, deps));
}
export async function buildDisputeActionPreview(input, deps = {}) {
    const chainId = input.chainId ?? GNOSIS_CHAIN_ID;
    const client = requireChainClient(deps.client);
    const actionId = parseId(input.actionId, 'actionId');
    const action = await readAction(client, agreementAddress(deps.agreement), actionId);
    if (!action.canDispute)
        return fail('cannot_dispute', `Agreement action ${actionId} cannot be disputed.`, { action }, false);
    const result = await buildAgreementPreview({ chainId, from: input.from, method: 'disputeAction', args: [actionId, input.submitterFinishedEvidence], decodedArgs: { actionId: actionId.toString(), submitterFinishedEvidence: input.submitterFinishedEvidence }, summary: `Dispute Agreement action ${actionId}. This is a collateral-risking Celeste action and may pay arbitrator fees.`, risk: 'critical' }, agreementDeps(client, deps));
    if (result.ok)
        result.warnings.push('Collateral risk: disputing can escalate to Celeste arbitration and may risk arbitration fees/collateral depending on the ruling.');
    return result;
}
export async function buildSubmitEvidencePreview(input, deps = {}) {
    const disputeId = parseId(input.disputeId, 'disputeId');
    const evidence = stringToHex(input.evidence);
    return buildAgreementPreview({ chainId: input.chainId, from: input.from, method: 'submitEvidence', args: [disputeId, evidence, input.finished], decodedArgs: { ...(input.actionId !== undefined ? { actionId: parseId(input.actionId, 'actionId').toString() } : {}), disputeId: disputeId.toString(), evidence, finished: input.finished }, summary: `Submit evidence for Celeste dispute ${disputeId}; preview the evidence bytes/URI before signing.`, risk: 'high' }, deps);
}
export async function buildCloseActionPreview(input, deps = {}) {
    const chainId = input.chainId ?? GNOSIS_CHAIN_ID;
    const client = requireChainClient(deps.client);
    const actionId = parseId(input.actionId, 'actionId');
    const action = await readAction(client, agreementAddress(deps.agreement), actionId);
    if (!action.canClose)
        return fail('cannot_close', `Agreement action ${actionId} cannot be closed.`, { action }, false);
    return buildAgreementPreview({ chainId, from: input.from, method: 'closeAction', args: [actionId], decodedArgs: { actionId: actionId.toString() }, summary: `Close Agreement action ${actionId}.`, risk: 'medium' }, agreementDeps(client, deps));
}
