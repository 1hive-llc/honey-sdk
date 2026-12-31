import { decodeEventLog } from 'viem';
import { agreementAbi } from '../../abis/agreement.js';
import { convictionVotingAbi } from '../../abis/convictionVoting.js';
import { disputableVotingAbi } from '../../abis/disputableVoting.js';
import { ONEHIVE } from '../addresses.js';
function sameAddress(a, b) {
    return a.toLowerCase() === b.toLowerCase();
}
export function findProposalAddedLog(logs, convictionVotingAddress = ONEHIVE.CONVICTION_VOTING) {
    for (const log of logs) {
        if (!sameAddress(log.address, convictionVotingAddress))
            continue;
        try {
            const decoded = decodeEventLog({ abi: convictionVotingAbi, data: log.data, topics: log.topics });
            if (decoded.eventName !== 'ProposalAdded')
                continue;
            const args = decoded.args;
            return {
                eventName: 'ProposalAdded',
                proposalId: args.id.toString(),
                actionId: args.actionId.toString(),
                entity: args.entity,
                title: args.title,
                link: args.link,
                amount: args.amount.toString(),
                stable: args.stable,
                beneficiary: args.beneficiary
            };
        }
        catch {
            // Continue scanning unrelated or undecodable logs.
        }
    }
    throw new Error('event_not_found: ProposalAdded');
}
export function findStakeEventLog(logs, eventName, convictionVotingAddress = ONEHIVE.CONVICTION_VOTING) {
    for (const log of logs) {
        if (!sameAddress(log.address, convictionVotingAddress))
            continue;
        try {
            const decoded = decodeEventLog({ abi: convictionVotingAbi, data: log.data, topics: log.topics });
            if (decoded.eventName !== eventName)
                continue;
            const args = decoded.args;
            return {
                eventName,
                proposalId: args.id.toString(),
                ...(args.entity ? { entity: args.entity } : {}),
                amount: args.amount.toString(),
                tokensStaked: args.tokensStaked.toString(),
                totalTokensStaked: args.totalTokensStaked.toString(),
                conviction: args.conviction.toString()
            };
        }
        catch {
            // Continue scanning unrelated or undecodable logs.
        }
    }
    throw new Error(`event_not_found: ${eventName}`);
}
export function decodeDecisionEvents(logs, votingAddress = ONEHIVE.DISPUTABLE_VOTING) {
    const events = [];
    for (const log of logs) {
        if (!sameAddress(log.address, votingAddress))
            continue;
        try {
            const decoded = decodeEventLog({ abi: disputableVotingAbi, data: log.data, topics: log.topics });
            const args = decoded.args;
            events.push({
                eventName: decoded.eventName,
                ...(typeof args.voteId === 'bigint' ? { voteId: args.voteId.toString() } : {}),
                ...(typeof args.actionId === 'bigint' ? { actionId: args.actionId.toString() } : {}),
                ...(typeof args.creator === 'string' ? { creator: args.creator } : {}),
                ...(typeof args.voter === 'string' ? { voter: args.voter } : {}),
                ...(typeof args.caster === 'string' ? { caster: args.caster } : {}),
                ...(typeof args.supports === 'boolean' ? { supports: args.supports } : {}),
                ...(typeof args.context === 'string' ? { context: args.context } : {}),
                ...(typeof args.executionScript === 'string' ? { executionScript: args.executionScript } : {})
            });
        }
        catch {
            // Continue scanning unrelated or undecodable logs.
        }
    }
    return events;
}
export function decodeAgreementEvents(logs, agreementAddress = ONEHIVE.AGREEMENT) {
    const events = [];
    for (const log of logs) {
        if (!sameAddress(log.address, agreementAddress))
            continue;
        try {
            const decoded = decodeEventLog({ abi: agreementAbi, data: log.data, topics: log.topics });
            const args = decoded.args;
            events.push({
                eventName: decoded.eventName,
                ...(typeof args.actionId === 'bigint' ? { actionId: args.actionId.toString() } : {}),
                ...(typeof args.challengeId === 'bigint' ? { challengeId: args.challengeId.toString() } : {}),
                ...(typeof args.settingId === 'bigint' ? { settingId: args.settingId.toString() } : {}),
                ...(typeof args.signer === 'string' ? { signer: args.signer } : {})
            });
        }
        catch {
            // Continue scanning unrelated or undecodable logs.
        }
    }
    return events;
}
