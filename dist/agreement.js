import { encodeAbiParameters, keccak256, parseAbi, zeroAddress } from 'viem';
import { agreementAbi, agreementChallengeStates, agreementResolutionAbi } from './abis/agreement.js';
import { convictionVotingAbi } from './abis/convictionVoting.js';
import { disputableVotingAbi } from './abis/disputableVoting.js';
import { adapterAbi } from './kleros-abis.js';
// Agreement faf3df6d, KlerosAgreementAdapter and the vendored Honey/Kleros Core.
const coreDisputeAbi = parseAbi([
    'function disputes(uint256) view returns (uint96 courtID, address arbitrated, uint8 period, bool ruled, uint256 lastPeriodChange)'
]);
function atBlock(client, blockNumber) {
    return (address, abi, functionName, ...args) => client.readContract({ address, abi, functionName, args: [...args], blockNumber });
}
export class AgreementLinkError extends Error {
}
function sameAddress(a, b) {
    return a.toLowerCase() === b?.toLowerCase();
}
async function readKlerosDispute(read, arbitrator, agreement, id, warnings) {
    try {
        const [boundAgreement, core, [coreId, ruling, exists, finalised]] = await Promise.all([
            read(arbitrator, adapterAbi, 'agreement'), read(arbitrator, adapterAbi, 'core'), read(arbitrator, adapterAbi, 'disputes', id)
        ]);
        const expectedId = BigInt(keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'uint256' }], [arbitrator, coreId])));
        if (!sameAddress(boundAgreement, agreement) || sameAddress(core, zeroAddress) || !exists || id !== expectedId ||
            (finalised && (ruling < 2n || ruling > 4n)))
            throw new Error();
        const adapter = { core, coreDisputeId: coreId.toString(), finalised, adapterAgreementRuling: finalised ? ruling.toString() : null };
        try {
            const [courtId, arbitrated, period, coreRuled] = await read(core, coreDisputeAbi, 'disputes', coreId);
            if (!sameAddress(arbitrated, arbitrator))
                throw new Error();
            if (coreRuled !== finalised)
                warnings.push('Core and the adapter report different ruling finality.');
            return { ...adapter, currentCourtId: courtId.toString(), coreRuled, periodCode: period,
                period: ['evidence', 'commit', 'vote', 'appeal', 'execution'][period] ?? 'unknown' };
        }
        catch {
            warnings.push('Kleros Core dispute details are unavailable. Check the Core getter and arbitrated adapter.');
            return { ...adapter, currentCourtId: null, coreRuled: null, periodCode: null, period: null };
        }
    }
    catch {
        warnings.push('Kleros adapter dispute details are unavailable. Check the configured adapter, Agreement binding and namespaced dispute ID.');
        return null;
    }
}
async function readSelectedAction(read, kind, agreement, id, getSetting, warnings, apps) {
    const app = kind === 'conviction' ? apps.conviction : apps.decision;
    const actionId = kind === 'conviction' ? (await read(app, convictionVotingAbi, 'getProposal', id))[6]
        : (await read(app, disputableVotingAbi, 'getVote', id))[7];
    if (actionId === 0n)
        throw new AgreementLinkError('The selected app record has no linked Agreement action.');
    const [disputable, localId, collateralId, settingId, , closed, , challengeId, active] = await read(agreement, agreementAbi, 'getAction', actionId);
    if (!sameAddress(disputable, app) || localId !== id)
        throw new AgreementLinkError('The Agreement action points to a different app or local ID.');
    const setting = await getSetting(settingId);
    let challenge = null;
    if (challengeId !== 0n) {
        const [linkedActionId, challenger, , , , code, , , disputeId, ruling] = await read(agreement, agreementAbi, 'getChallenge', challengeId);
        if (linkedActionId !== actionId)
            throw new AgreementLinkError('The latest challenge points to a different Agreement action.');
        // Agreement's challenge enum differs from the arbitrator ruling codes (3 challenger, 4 submitter).
        const state = agreementChallengeStates[code] ?? 'Unknown';
        const resolved = state === 'Rejected' || state === 'Accepted' || state === 'Voided';
        // Zero is both the unassigned storage default and a valid arbitrator dispute ID.
        const disputed = state === 'Disputed' || resolved;
        if (state === 'Unknown')
            warnings.push('Unknown Agreement challenge state. Dispute and ruling linkage is ambiguous.');
        const court = disputed && setting.kind === 'configured-kleros-adapter'
            ? await readKlerosDispute(read, setting.arbitrator, agreement, disputeId, warnings) : null;
        if (resolved && court && court.adapterAgreementRuling !== ruling.toString()) {
            warnings.push('The resolved Agreement ruling and the configured adapter’s final ruling disagree.');
        }
        challenge = { challengeId: challengeId.toString(), challenger, active, stateCode: code, state,
            disputeId: disputed ? disputeId.toString() : null, agreementRuling: resolved ? ruling.toString() : null, court };
    }
    return { kind, app, appId: id.toString(), actionId: actionId.toString(), closed,
        collateralRequirementId: collateralId.toString(), setting, latestChallenge: challenge,
        challengeState: challenge?.state ?? 'Unchallenged' };
}
export async function readAgreementAtBlock(client, input, chainId, agreement, legacyCourt, selected, apps) {
    const block = await client.getBlockNumber();
    const read = atBlock(client, block);
    const warnings = [];
    async function getSetting(id) {
        const [arbitrator, aragonAppFeesCashier, title, content] = await read(agreement, agreementResolutionAbi, 'getSetting', id);
        const kind = sameAddress(arbitrator, input.adapter) ? 'configured-kleros-adapter' : sameAddress(arbitrator, legacyCourt) ? 'legacy-celeste' : 'unknown';
        if (kind === 'legacy-celeste')
            warnings.push(`Setting ${id} uses legacy Celeste. Dispute details are available only for Honey/Kleros.`);
        if (kind === 'unknown')
            warnings.push(`Setting ${id} has an unrecognized arbitrator. Dispute-specific details are unavailable.`);
        return { settingId: id.toString(), arbitrator, kind, aragonAppFeesCashier, title, content };
    }
    const currentId = await read(agreement, agreementAbi, 'getCurrentSettingId');
    const currentSetting = await getSetting(currentId);
    const kind = input.proposalId === undefined ? 'decision' : 'conviction';
    const action = selected === undefined ? null : await readSelectedAction(read, kind, agreement, BigInt(selected), id => id === currentId ? Promise.resolve(currentSetting) : getSetting(id), warnings, apps);
    return { data: { chainId, blockNumber: block.toString(), agreement, currentSetting, action }, warnings };
}
/** Locate the unique challenge event within a caller-provided bounded scan at a pinned block. */
export async function readChallengeOpened(scan, timestamp, actionId, challengeId, fromBlock, blockNumber) {
    if (fromBlock < 0n || blockNumber < fromBlock || blockNumber - fromBlock >= 10000n)
        return null;
    const matches = [];
    for (let from = fromBlock; from <= blockNumber; from += 2000n) {
        const to = from + 1999n < blockNumber ? from + 1999n : blockNumber;
        const logs = await scan(from, to);
        if (logs.length > 100)
            throw new Error('Too many challenge events.');
        for (const log of logs) {
            if (log.actionId !== actionId || log.challengeId !== challengeId || log.blockNumber < from || log.blockNumber > to)
                throw new Error('Invalid challenge event.');
            matches.push(log);
        }
    }
    if (matches.length !== 1)
        return null;
    const seconds = await timestamp(matches[0].blockNumber);
    if (seconds < 0n || seconds > 8640000000000n)
        throw new Error('Invalid event timestamp.');
    return new Date(Number(seconds) * 1000).toISOString();
}
