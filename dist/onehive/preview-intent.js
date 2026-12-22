import { buildIntent } from '../intents.js';
import { stringToHex } from 'viem';
/** Reconstruct only supported actions from the displayed arguments, then compare exact calldata. */
export function previewIntent(tx, spenders) {
    const a = tx.decoded.args;
    let value;
    switch (tx.decoded.method) {
        case 'voteOnBehalfOf':
            value = { kind: 'decision.voteRepresentative', voteId: a.voteId, supports: a.supports, principal: a.principal };
            break;
        case 'vote':
            value = { kind: 'decision.vote', voteId: a.voteId, supports: a.supports };
            break;
        case 'executeVote':
            value = { kind: 'decision.execute', voteId: a.voteId, executionScript: a.executionScript };
            break;
        case 'newVote':
            value = { kind: 'decision.newVote', executionScript: a.executionScript, context: a.contextBytes };
            break;
        case 'addSignalingProposal':
            value = { kind: 'conviction.addSignalingProposal', title: a.title, link: typeof a.link === 'string' ? stringToHex(a.link) : a.link };
            break;
        case 'addProposal':
            value = { kind: 'conviction.addProposal', title: a.title, link: typeof a.link === 'string' ? stringToHex(a.link) : a.link, amount: a.requestedAmountWei, stable: a.stableRequestAmount, beneficiary: a.beneficiary };
            break;
        case 'approve': {
            const funding = tx.fundingIntent && typeof tx.fundingIntent === 'object' && 'kind' in tx.fundingIntent ? tx.fundingIntent.kind : undefined;
            if (funding === 'legacyKeeper.stake' || funding === 'legacyKeeper.appeal' || funding === 'legacyKeeper.confirmAppeal') {
                value = { kind: 'token.legacyApproval', token: tx.to, amount: a.amount };
                break;
            }
            if (funding === 'swap.exactInput' || funding === 'swap.exactOutput') {
                value = { kind: 'token.swapApproval', token: tx.to, amount: a.amount };
                break;
            }
            const action = funding === 'conviction.stake' || funding === 'conviction.stakeAll' ? 'conviction.stake' : funding === 'keeper.stake' ? 'keeper.stake' : ['decision.newVote', 'conviction.addProposal', 'conviction.addSignalingProposal'].includes(String(funding)) && typeof a.spender === 'string' && a.spender.toLowerCase() === spenders.agreementStake?.toLowerCase() ? 'agreement.staking' : ['agreement.challenge', 'agreement.dispute', 'decision.newVote', 'conviction.addProposal', 'conviction.addSignalingProposal'].includes(String(funding)) ? 'agreement.collateral' : undefined;
            if (!action)
                throw new Error('Approval requires the action it funds.');
            value = { kind: 'token.approve', amount: a.amount, funding: action };
            break;
        }
        case 'stakeToProposal':
            value = { kind: 'conviction.stake', proposalId: a.proposalId, amount: a.amountWei };
            break;
        case 'stakeAllToProposal':
            value = { kind: 'conviction.stakeAll', proposalId: a.proposalId };
            break;
        case 'withdrawFromProposal':
            value = { kind: 'conviction.withdraw', proposalId: a.proposalId, amount: a.amountWei };
            break;
        case 'withdrawAllFromProposal':
            value = { kind: 'conviction.withdrawAll', proposalId: a.proposalId };
            break;
        case 'executeProposal':
            value = { kind: 'conviction.execute', proposalId: a.proposalId };
            break;
        case 'cancelProposal':
            value = { kind: 'conviction.cancel', proposalId: a.proposalId };
            break;
        case 'sign':
            value = { kind: 'agreement.sign', settingId: a.settingId };
            break;
        case 'stake':
            if (tx.decoded.contractName !== 'AgreementStaking')
                throw new Error('Unsupported stake target.');
            value = { kind: 'agreement.stakeCollateral', amount: a.amountWei };
            break;
        case 'allowManager':
            value = { kind: 'agreement.allowCollateralManager', amount: a.amountWei };
            break;
        case 'increaseLockAllowance':
            value = { kind: 'agreement.increaseCollateralAllowance', amount: a.amountWei };
            break;
        case 'challengeAction':
            value = { kind: 'agreement.challenge', actionId: a.actionId, offer: a.settlementOffer, finished: a.finishedEvidence, context: a.context };
            break;
        case 'settleAction':
            value = { kind: 'agreement.settle', actionId: a.actionId };
            break;
        case 'disputeAction':
            value = { kind: 'agreement.dispute', actionId: a.actionId, finished: a.submitterFinishedEvidence };
            break;
        case 'submitEvidence':
            if (a.actionId === undefined)
                throw new Error('Evidence signing requires its Agreement action ID; for example, supply --action 1 with the dispute ID.');
            value = { kind: 'agreement.evidence', actionId: a.actionId, disputeId: a.disputeId, evidence: a.evidence, finished: a.finished };
            break;
        case 'closeAction':
            value = { kind: 'agreement.close', actionId: a.actionId };
            break;
        case 'activate':
            value = { kind: 'legacyKeeper.activate', amount: a.amountWei };
            break;
        case 'deactivate':
            value = { kind: 'legacyKeeper.deactivate', amount: a.amountWei };
            break;
        case 'unstake':
            value = { kind: tx.decoded.contractName === 'AgreementStaking' ? 'agreement.retrieve' : 'legacyKeeper.unstake', amount: a.amountWei };
            break;
        case 'heartbeat':
            value = { kind: 'legacyKeeper.advanceClock', maxTransitions: a.maxTransitions };
            break;
        case 'stakeFor':
            value = { kind: 'legacyKeeper.stake', keeper: a.juror, amount: a.amountWei, data: a.data };
            break;
        case 'commit':
            value = { kind: 'legacyKeeper.commit', voteId: a.voteId, commitment: a.commitment };
            break;
        case 'reveal':
            value = { kind: 'legacyKeeper.reveal', voteId: a.voteId, keeper: a.juror, outcome: String(a.outcome), salt: a.salt };
            break;
        case 'createAppeal':
            value = { kind: 'legacyKeeper.appeal', disputeId: a.disputeId, roundId: a.roundId, ruling: String(a.ruling) };
            break;
        case 'confirmAppeal':
            value = { kind: 'legacyKeeper.confirmAppeal', disputeId: a.disputeId, roundId: a.roundId, ruling: String(a.ruling) };
            break;
        case 'settleReward':
            value = { kind: 'legacyKeeper.claimReward', disputeId: a.disputeId, roundId: a.roundId, keeper: a.juror };
            break;
        case 'swapExactTokensForTokens':
            value = { kind: 'swap.exactInput', amount: a.amountIn, limit: a.minimumAmountOut, path: a.path, recipient: a.recipient, deadline: a.deadline };
            break;
        case 'swapTokensForExactTokens':
            value = { kind: 'swap.exactOutput', amount: a.estimatedAmountOut, limit: a.maximumAmountIn, path: a.path, recipient: a.recipient, deadline: a.deadline };
            break;
        default: throw new Error(`Unsupported preview method ${tx.decoded.method}; expected a supported intent, for example {"kind":"decision.vote","voteId":"1","supports":true}.`);
    }
    const built = buildIntent(value, spenders);
    if (built.data.toLowerCase() !== tx.data.toLowerCase() || tx.value !== '0')
        throw new Error('Preview calldata or value does not match its intent.');
    return built.intent;
}
