import { parseAbi } from 'viem';
// Kleros candidate abac549. Round and AdditionalCourtParams are returned as single tuples.
export const coreAbi = parseAbi([
    'struct Round { uint256 disputeKitID; uint256 pnkAtStakePerJuror; uint256 totalFeesForJurors; uint256 nbVotes; uint256 repartitions; uint256 pnkPenalties; address[] drawnJurors; uint96[] drawnJurorFromCourtIDs; uint256 sumFeeRewardPaid; uint256 sumPnkRewardPaid; address feeToken; uint256 drawIterations; uint256 courtParamsIndex; uint256[10] __gap; }',
    'struct AdditionalCourtParams { bool hiddenVotes; uint256 jurorsForCourtJump; uint256[4] timesPerPeriod; }',
    'function pinakion() view returns (address)',
    'function sortitionModule() view returns (address)',
    'function jurorNft() view returns (address)',
    'function paused() view returns (bool)',
    'function arbitrationPaused() view returns (bool)',
    'function arbitrationPauseGracePeriodEnd() view returns (uint256)',
    'function courts(uint256) view returns (uint96 parent, uint256 minStake, uint256 alpha, uint256 feeForJuror, address eligibility)',
    'function disputes(uint256) view returns (uint96 courtID, address arbitrated, uint8 period, bool ruled, uint256 lastPeriodChange)',
    'function getNumberOfRounds(uint256) view returns (uint256)',
    'function getRoundInfo(uint256,uint256) view returns (Round)',
    'function getAdditionalCourtParams(uint96,uint256) view returns (AdditionalCourtParams)',
    'function getTimesPerPeriod(uint96) view returns (uint256[4])',
    'function disputeKits(uint256) view returns (address)',
    'function currentRuling(uint256) view returns (uint256 ruling, bool tied, bool overridden)',
    'function setStake(uint96 courtID,uint256 newStake)',
    'function draw(uint256 disputeID,uint256 iterations) returns (uint256)',
    'function passPeriod(uint256 disputeID)',
    'function execute(uint256 disputeID,uint256 round,uint256 iterations)',
    'function executeRuling(uint256 disputeID)'
]);
export const sortitionAbi = parseAbi([
    'function core() view returns (address)',
    'function phase() view returns (uint8)',
    'function rng() view returns (address)',
    'function lastPhaseChange() view returns (uint256)',
    'function minStakingTime() view returns (uint256)',
    'function maxDrawingTime() view returns (uint256)',
    'function disputesWithoutJurors() view returns (uint256)',
    'function delayedStakeReadIndex() view returns (uint256)',
    'function delayedStakeWriteIndex() view returns (uint256)',
    'function delayedStakes(uint256) view returns (address account,uint96 courtID,uint256 stake)',
    'function getJurorBalance(address,uint96) view returns (uint256 total, uint256 locked, uint256 stakedInCourt, uint256 nbCourts)',
    'function stakeWeightStrategy() view returns (address)',
    'function stakeIdentityOfWallet(address) view returns (address)',
    'function totalStaked() view returns (uint256)',
    'function maxTotalStaked() view returns (uint256)',
    'function maxStakePerJuror() view returns (uint256)',
    'function getJurorLeftoverPNK(address) view returns (uint256)',
    'function passPhase()',
    'function executeDelayedStakes(uint256 iterations)',
    'function withdrawLeftoverPNK(address account)'
]);
export const strategyAbi = parseAbi([
    'function usesIdentityWeight(uint96) view returns (bool)',
    'function identityOf(address) view returns (address)'
]);
export const eligibilityAbi = parseAbi(['function isEligible(address,uint96) view returns (bool)']);
export const classicAbi = parseAbi([
    'function core() view returns (address)',
    'function coreDisputeIDToActive(uint256) view returns (bool dispute, bool currentRound)',
    'function getVoteInfo(uint256,uint256,uint256) view returns (address account, bytes32 commit, uint256 choice, bool voted)',
    'function areVotesAllCast(uint256) view returns (bool)',
    'function isAppealFunded(uint256) view returns (bool)',
    'function getCoherentCount(uint256,uint256) view returns (uint256)',
    'function castVote(uint256 coreDisputeID,uint256[] voteIDs,uint256 choice,uint256 salt,string justification)'
]);
export const adapterAbi = parseAbi([
    'function core() view returns (address)',
    'function honey() view returns (address)',
    'function agreement() view returns (address)',
    'function agreementDisputeByCore(uint256) view returns (uint256)',
    'function AUTO_RESOLVE_GAS_RESERVE() view returns (uint256)',
    'function getDisputeFees() view returns (address recipient, address token, uint256 amount)',
    'function disputes(uint256) view returns (uint256 coreId,uint256 agreementRuling,bool exists,bool finalised)'
]);
export const adapterEventsAbi = parseAbi([
    'event RulingReceived(uint256 indexed disputeId,uint256 indexed coreId,uint256 klerosRuling,uint256 agreementRuling)',
    'event AgreementAutoResolved(uint256 indexed disputeId,uint256 indexed coreId)',
    'event AgreementAutoResolveFailed(uint256 indexed disputeId,uint256 indexed coreId,bytes reason)'
]);
export const courtParamsEnd = '0x4e487b71' + '32'.padStart(64, '0');
function isCourtParamsEnd(error) {
    if (typeof error !== 'object' || error === null)
        return false;
    if ('data' in error) {
        const data = error.data;
        if (data === courtParamsEnd || (typeof data === 'object' && data &&
            (('data' in data && data.data === courtParamsEnd) ||
                ('errorName' in data && data.errorName === 'Panic' && 'args' in data &&
                    Array.isArray(data.args) && (data.args[0] === 50n || data.args[0] === 50)))))
            return true;
    }
    return 'cause' in error && error.cause !== error && isCourtParamsEnd(error.cause);
}
/**
 * Whether new cases in the Keeper group use hidden (commit and reveal) rulings.
 * The core has no getter for the newest setting, so the settings are read in order until one
 * is missing and the last one is cross-checked against the core's own "current periods" getter.
 * Anything that cannot be confirmed is null, and callers treat null as "do not allow staking".
 */
export async function readHiddenVotes(params, currentTimes) {
    let latest = null;
    for (let index = 0n; index < 9n; index++) {
        let next;
        try {
            next = await params(index);
        }
        catch (error) {
            if (!isCourtParamsEnd(error))
                return null;
            break;
        }
        if (index === 8n || typeof next?.hiddenVotes !== 'boolean' || next.timesPerPeriod?.length !== 4)
            return null;
        latest = next;
    }
    if (!latest)
        return null;
    try {
        const times = await currentTimes();
        if (times.length !== 4 || times.some((value, index) => value !== latest.timesPerPeriod[index]))
            return null;
    }
    catch {
        return null;
    }
    return latest.hiddenVotes;
}
/** BlockhashRNG read surface (vendored rng/BlockhashRNG.sol). Only views: members never request or receive randomness. */
export const blockhashRngAbi = parseAbi([
    'function consumer() view returns (address)',
    'function lookaheadTime() view returns (uint256)',
    'function isRandomnessReady() view returns (bool)',
    'function getRandomnessReadyTimestamp() view returns (uint256)'
]);
