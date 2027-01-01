import { decodeFunctionData, encodeFunctionData, isAddress, parseAbi, zeroAddress } from 'viem';
import { convictionVotingAbi } from './abis/convictionVoting.js';
import { disputableVotingAbi } from './abis/disputableVoting.js';
import { IDENTITY_BOND, identityApproveAndCallAbi, identityManagerAbi, identityRegistryAbi, identityStakeAbi } from './identity-abis.js';
import { agreementAbi, agreementResolutionAbi } from './abis/agreement.js';
import { erc20Abi } from './abis/erc20.js';
import { classicAbi, coreAbi, sortitionAbi } from './kleros-abis.js';
import { honeyswapRouter02Abi } from './abis/honeyswap.js';
import { celesteRegistryAbi } from './abis/celesteRegistry.js';
import { celesteCourtAbi } from './abis/celesteCourt.js';
import { celesteVotingAbi } from './abis/celesteVoting.js';
import { celesteDisputeManagerAbi } from './abis/celesteDisputeManager.js';
export const intentRefusal = 'Unknown or invalid intent. Expected an object with a supported kind and its exact fields; for example {"kind":"decision.vote","voteId":"1","supports":true}.';
const uint = (x) => typeof x === 'string' && /^(0|[1-9][0-9]*)$/.test(x) && BigInt(x) < (1n << 256n);
const hex = (x) => typeof x === 'string' && /^0x(?:[0-9a-fA-F]{2})*$/.test(x);
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const valid = { uint, hex, bool: (x) => typeof x === 'boolean', text: (x) => typeof x === 'string', address: (x) => typeof x === 'string' && isAddress(x), addresses: (x) => Array.isArray(x) && x.length >= 2 && x.every(a => typeof a === 'string' && isAddress(a)), bytes32: (x) => typeof x === 'string' && /^0x[0-9a-fA-F]{64}$/.test(x), uints: (x) => Array.isArray(x) && x.length > 0 && x.every(uint) && new Set(x).size === x.length };
const specifications = {
    'decision.voteRepresentative': { contract: 'DecisionVoting', method: 'voteOnBehalfOf', abi: parseAbi(['function voteOnBehalfOf(uint256 voteId, bool choice, address[] voters)']), fields: { voteId: 'uint', supports: 'bool', principal: 'address' }, args: v => [BigInt(v.voteId), v.supports, [v.principal]] },
    'decision.vote': { contract: 'DecisionVoting', method: 'vote', abi: disputableVotingAbi, fields: { voteId: 'uint', supports: 'bool' }, args: v => [BigInt(v.voteId), v.supports] },
    'decision.execute': { contract: 'DecisionVoting', method: 'executeVote', abi: disputableVotingAbi, fields: { voteId: 'uint', executionScript: 'hex' }, args: v => [BigInt(v.voteId), v.executionScript] },
    'decision.newVote': { contract: 'DecisionVoting', method: 'newVote', abi: disputableVotingAbi, fields: { executionScript: 'hex', context: 'hex' }, args: v => [v.executionScript, v.context] },
    'conviction.stake': { contract: 'ConvictionVoting', method: 'stakeToProposal', abi: convictionVotingAbi, fields: { proposalId: 'uint', amount: 'uint' }, args: v => [BigInt(v.proposalId), BigInt(v.amount)] },
    'conviction.stakeAll': { contract: 'ConvictionVoting', method: 'stakeAllToProposal', abi: convictionVotingAbi, fields: { proposalId: 'uint' }, args: v => [BigInt(v.proposalId)] },
    'conviction.withdraw': { contract: 'ConvictionVoting', method: 'withdrawFromProposal', abi: convictionVotingAbi, fields: { proposalId: 'uint', amount: 'uint' }, args: v => [BigInt(v.proposalId), BigInt(v.amount)] },
    'conviction.withdrawAll': { contract: 'ConvictionVoting', method: 'withdrawAllFromProposal', abi: convictionVotingAbi, fields: { proposalId: 'uint' }, args: v => [BigInt(v.proposalId)] },
    'conviction.execute': { contract: 'ConvictionVoting', method: 'executeProposal', abi: convictionVotingAbi, fields: { proposalId: 'uint' }, args: v => [BigInt(v.proposalId)] },
    'conviction.cancel': { contract: 'ConvictionVoting', method: 'cancelProposal', abi: convictionVotingAbi, fields: { proposalId: 'uint' }, args: v => [BigInt(v.proposalId)] },
    'conviction.addSignalingProposal': { contract: 'ConvictionVoting', method: 'addSignalingProposal', abi: convictionVotingAbi, fields: { title: 'text', link: 'hex' }, args: v => [v.title, v.link] },
    'conviction.addProposal': { contract: 'ConvictionVoting', method: 'addProposal', abi: convictionVotingAbi, fields: { title: 'text', link: 'hex', amount: 'uint', stable: 'bool', beneficiary: 'address' }, args: v => [v.title, v.link, BigInt(v.amount), v.stable, v.beneficiary] },
    'agreement.retrieve': { contract: 'AgreementStaking', method: 'unstake', abi: parseAbi(['function unstake(uint256,bytes)']), fields: { amount: 'uint' }, args: v => [BigInt(v.amount), '0x'] },
    'agreement.approveAndStake': { contract: 'Honey', method: 'approveAndCall', abi: parseAbi(['function approveAndCall(address,uint256,bytes) returns (bool)']), fields: { amount: 'uint' }, args: (v, spenders) => [spenders.agreementStake, BigInt(v.amount), '0x'] },
    'agreement.stakeCollateral': { contract: 'AgreementStaking', method: 'stake', abi: parseAbi(['function stake(uint256,bytes)']), fields: { amount: 'uint' }, args: v => [BigInt(v.amount), '0x'] },
    'agreement.allowCollateralManager': { contract: 'AgreementStaking', method: 'allowManager', abi: parseAbi(['function allowManager(address,uint256,bytes)']), fields: { amount: 'uint' }, args: (v, s) => [s.collateral, BigInt(v.amount), '0x'] },
    'agreement.increaseCollateralAllowance': { contract: 'AgreementStaking', method: 'increaseLockAllowance', abi: parseAbi(['function increaseLockAllowance(address,uint256)']), fields: { amount: 'uint' }, args: (v, s) => [s.collateral, BigInt(v.amount)] },
    'agreement.sign': { contract: 'Agreement', method: 'sign', abi: agreementAbi, fields: { settingId: 'uint' }, args: v => [BigInt(v.settingId)] },
    'agreement.challenge': { contract: 'Agreement', method: 'challengeAction', abi: agreementAbi, fields: { actionId: 'uint', offer: 'uint', finished: 'bool', context: 'hex' }, args: v => [BigInt(v.actionId), BigInt(v.offer), v.finished, v.context] },
    'agreement.dispute': { contract: 'Agreement', method: 'disputeAction', abi: agreementAbi, fields: { actionId: 'uint', finished: 'bool' }, args: v => [BigInt(v.actionId), v.finished] },
    'agreement.settle': { contract: 'Agreement', method: 'settleAction', abi: agreementAbi, fields: { actionId: 'uint' }, args: v => [BigInt(v.actionId)] },
    'agreement.close': { contract: 'Agreement', method: 'closeAction', abi: agreementAbi, fields: { actionId: 'uint' }, args: v => [BigInt(v.actionId)] },
    'agreement.evidence': { contract: 'Agreement', method: 'submitEvidence', abi: agreementAbi, fields: { actionId: 'uint', disputeId: 'uint', evidence: 'hex', finished: 'bool' }, args: v => [BigInt(v.disputeId), v.evidence, v.finished] },
    'token.approve': { contract: 'Honey', method: 'approve', abi: erc20Abi, fields: { amount: 'uint', funding: 'text' }, args: (v, spenders) => [v.funding === 'conviction.stake' ? spenders.conviction : v.funding === 'keeper.stake' ? spenders.keeper : v.funding === 'identity.deposit' ? spenders.identityStake : v.funding === 'identity.depositAndApply' ? spenders.identityManager : v.funding === 'agreement.staking' ? spenders.agreementStake : spenders.collateral, BigInt(v.amount)] },
    'token.swapApproval': { contract: 'SwapToken', method: 'approve', abi: erc20Abi, fields: { token: 'address', amount: 'uint' }, args: (v, spenders) => [spenders.swapRouter, BigInt(v.amount)] },
    'token.legacyApproval': { contract: 'SwapToken', method: 'approve', abi: erc20Abi, fields: { token: 'address', amount: 'uint' }, args: (v, spenders) => [spenders.legacySpender, BigInt(v.amount)] },
    'identity.fundFee': { contract: 'Honey', method: 'transfer', abi: erc20Abi, fields: { amount: 'uint' }, args: (v, spenders) => [spenders.identityArbitrator, BigInt(v.amount)] },
    'identity.deposit': { contract: 'IdentityStakeRegistry', method: 'deposit', abi: identityStakeAbi, fields: { amount: 'uint' }, args: v => [BigInt(v.amount)] },
    // Permission only: lets the verified IdentityRegistry lock the exact application bond from the deposit.
    'identity.approveManager': { contract: 'IdentityStakeRegistry', method: 'approveManager', abi: identityManagerAbi, fields: { amount: 'uint' }, args: (v, spenders) => [IDENTITY_BOND, spenders.identityManager, BigInt(v.amount)] },
    'identity.approveAndApply': { contract: 'Honey', method: 'approveAndCall', abi: identityApproveAndCallAbi, fields: { amount: 'uint', evidenceHash: 'bytes32' }, args: (v, spenders) => [spenders.identityManager, BigInt(v.amount), v.evidenceHash] },
    'identity.depositAndApply': { contract: 'IdentityRegistry', method: 'depositAndApply', abi: identityRegistryAbi, fields: { evidenceHash: 'bytes32' }, args: v => [v.evidenceHash] },
    'identity.apply': { contract: 'IdentityRegistry', method: 'applyForVerification', abi: identityRegistryAbi, fields: { evidenceHash: 'bytes32' }, args: v => [v.evidenceHash] },
    'identity.finalize': { contract: 'IdentityRegistry', method: 'finalizeApplication', abi: identityRegistryAbi, fields: { id: 'uint' }, args: v => [BigInt(v.id)] },
    'identity.defaultApplication': { contract: 'IdentityRegistry', method: 'claimApplicationDefault', abi: identityRegistryAbi, fields: { id: 'uint' }, args: v => [BigInt(v.id)] },
    'identity.defaultMember': { contract: 'IdentityRegistry', method: 'claimMemberChallengeDefault', abi: identityRegistryAbi, fields: { id: 'uint' }, args: v => [BigInt(v.id)] },
    'identity.resolveApplication': { contract: 'IdentityRegistry', method: 'resolveApplication', abi: identityRegistryAbi, fields: { id: 'uint' }, args: v => [BigInt(v.id)] },
    'identity.resolveMember': { contract: 'IdentityRegistry', method: 'resolveMemberChallenge', abi: identityRegistryAbi, fields: { id: 'uint' }, args: v => [BigInt(v.id)] },
    'identity.challengeApplication': { contract: 'IdentityRegistry', method: 'challengeApplication', abi: identityRegistryAbi, fields: { id: 'uint', evidenceHash: 'bytes32' }, args: v => [BigInt(v.id), v.evidenceHash] },
    'identity.defendApplication': { contract: 'IdentityRegistry', method: 'defendApplication', abi: identityRegistryAbi, fields: { id: 'uint', evidenceHash: 'bytes32' }, args: v => [BigInt(v.id), v.evidenceHash] },
    'identity.defendMember': { contract: 'IdentityRegistry', method: 'defendMember', abi: identityRegistryAbi, fields: { id: 'uint', evidenceHash: 'bytes32' }, args: v => [BigInt(v.id), v.evidenceHash] },
    'identity.challengeMember': { contract: 'IdentityRegistry', method: 'challengeMember', abi: identityRegistryAbi, fields: { member: 'address', evidenceHash: 'bytes32' }, args: v => [v.member, v.evidenceHash] },
    'case.openAppeal': { contract: 'KeeperCore', method: 'passPeriod', abi: coreAbi, fields: { coreId: 'uint' }, args: v => [BigInt(v.coreId)] },
    'case.closeAppeal': { contract: 'KeeperCore', method: 'passPeriod', abi: coreAbi, fields: { coreId: 'uint' }, args: v => [BigInt(v.coreId)] },
    'case.settleRewards': { contract: 'KeeperCore', method: 'execute', abi: coreAbi, fields: { coreId: 'uint', round: 'uint', iterations: 'uint' }, args: v => [BigInt(v.coreId), BigInt(v.round), BigInt(v.iterations)] },
    // Global, permissionless: phase is the reviewed source phase (0 staking, 1 generating). No arguments reach the chain.
    'court.passPhase': { contract: 'KeeperSortition', method: 'passPhase', abi: sortitionAbi, fields: { phase: 'uint' }, args: () => [] },
    // actionId names the Honey Agreement action whose mapped dispute is coreId; it is checked, not sent.
    'case.draw': { contract: 'KeeperCore', method: 'draw', abi: coreAbi, fields: { actionId: 'uint', coreId: 'uint', iterations: 'uint' }, args: v => [BigInt(v.coreId), BigInt(v.iterations)] },
    'case.startVoting': { contract: 'KeeperCore', method: 'passPeriod', abi: coreAbi, fields: { actionId: 'uint', coreId: 'uint' }, args: v => [BigInt(v.coreId)] },
    'case.deliverRuling': { contract: 'KeeperCore', method: 'executeRuling', abi: coreAbi, fields: { coreId: 'uint' }, args: v => [BigInt(v.coreId)] },
    'agreement.resolve': { contract: 'Agreement', method: 'resolve', abi: agreementResolutionAbi, fields: { actionId: 'uint', disputeId: 'uint' }, args: v => [BigInt(v.disputeId)] },
    // The module is not a listed contract: the check pins it through the verified Keeper core.
    'keeper.collect': { contract: 'KeeperSortition', method: 'withdrawLeftoverPNK', abi: sortitionAbi, fields: { account: 'address', amount: 'uint' }, args: v => [v.account] },
    'keeper.applyQueued': { contract: 'KeeperSortition', method: 'executeDelayedStakes', abi: sortitionAbi, fields: { iterations: 'uint' }, args: v => [BigInt(v.iterations)] },
    'keeper.stake': { contract: 'KeeperCore', method: 'setStake', abi: coreAbi, fields: { courtId: 'uint', target: 'uint' }, args: v => [BigInt(v.courtId), BigInt(v.target)] },
    'legacyKeeper.activate': { contract: 'LegacyKeeperRegistry', method: 'activate', abi: celesteRegistryAbi, fields: { amount: 'uint' }, args: v => [BigInt(v.amount)] },
    'legacyKeeper.deactivate': { contract: 'LegacyKeeperRegistry', method: 'deactivate', abi: celesteRegistryAbi, fields: { amount: 'uint' }, args: v => [BigInt(v.amount)] },
    'legacyKeeper.unstake': { contract: 'LegacyKeeperRegistry', method: 'unstake', abi: celesteRegistryAbi, fields: { amount: 'uint' }, args: v => [BigInt(v.amount), '0x'] },
    'legacyKeeper.advanceClock': { contract: 'LegacyDisputes', method: 'heartbeat', abi: celesteCourtAbi, fields: { maxTransitions: 'uint' }, args: v => [BigInt(v.maxTransitions)] },
    'legacyKeeper.stake': { contract: 'LegacyKeeperRegistry', method: 'stakeFor', abi: celesteRegistryAbi, fields: { keeper: 'address', amount: 'uint', data: 'hex' }, args: v => [v.keeper, BigInt(v.amount), v.data] },
    'legacyKeeper.commit': { contract: 'LegacyVoting', method: 'commit', abi: celesteVotingAbi, fields: { voteId: 'uint', commitment: 'bytes32' }, args: v => [BigInt(v.voteId), v.commitment] },
    'legacyKeeper.reveal': { contract: 'LegacyVoting', method: 'reveal', abi: celesteVotingAbi, fields: { voteId: 'uint', keeper: 'address', outcome: 'uint', salt: 'bytes32' }, args: v => [BigInt(v.voteId), v.keeper, Number(v.outcome), v.salt] },
    'legacyKeeper.appeal': { contract: 'LegacyDisputeManager', method: 'createAppeal', abi: celesteDisputeManagerAbi, fields: { disputeId: 'uint', roundId: 'uint', ruling: 'uint' }, args: v => [BigInt(v.disputeId), BigInt(v.roundId), Number(v.ruling)] },
    'legacyKeeper.confirmAppeal': { contract: 'LegacyDisputeManager', method: 'confirmAppeal', abi: celesteDisputeManagerAbi, fields: { disputeId: 'uint', roundId: 'uint', ruling: 'uint' }, args: v => [BigInt(v.disputeId), BigInt(v.roundId), Number(v.ruling)] },
    'legacyKeeper.claimReward': { contract: 'LegacyDisputeManager', method: 'settleReward', abi: celesteDisputeManagerAbi, fields: { disputeId: 'uint', roundId: 'uint', keeper: 'address' }, args: v => [BigInt(v.disputeId), BigInt(v.roundId), v.keeper] },
    'keeper.ballot': { contract: 'DisputeKit', method: 'castVote', abi: classicAbi, fields: { disputeId: 'uint', roundId: 'uint', voteIds: 'uints', choice: 'uint', salt: 'uint', justification: 'text' }, args: v => [BigInt(v.disputeId), v.voteIds.map(BigInt), BigInt(v.choice), BigInt(v.salt), v.justification] },
    'swap.exactInput': { contract: 'SwapRouter', method: 'swapExactTokensForTokens', abi: honeyswapRouter02Abi, fields: { amount: 'uint', limit: 'uint', path: 'addresses', recipient: 'address', deadline: 'uint' }, args: v => [BigInt(v.amount), BigInt(v.limit), v.path, v.recipient, BigInt(v.deadline)] },
    'swap.exactOutput': { contract: 'SwapRouter', method: 'swapTokensForExactTokens', abi: honeyswapRouter02Abi, fields: { amount: 'uint', limit: 'uint', path: 'addresses', recipient: 'address', deadline: 'uint' }, args: v => [BigInt(v.amount), BigInt(v.limit), v.path, v.recipient, BigInt(v.deadline)] }
};
/** Validate an untrusted intent without performing any RPC or accepting raw calldata. */
export function validateIntent(value) {
    if (!obj(value) || typeof value.kind !== 'string' || !Object.hasOwn(specifications, value.kind))
        throw new Error(intentRefusal);
    const spec = specifications[value.kind];
    if (Object.keys(value).length !== Object.keys(spec.fields).length + 1 || Object.entries(spec.fields).some(([key, kind]) => !valid[kind](value[key])))
        throw new Error(intentRefusal);
}
export function buildIntent(value, spenders) {
    validateIntent(value);
    const spec = specifications[value.kind];
    const spender = value.kind !== 'token.approve' ? undefined : value.funding === 'conviction.stake' ? spenders.conviction : value.funding === 'keeper.stake' ? spenders.keeper : value.funding === 'identity.deposit' ? spenders.identityStake : value.funding === 'identity.depositAndApply' ? spenders.identityManager : value.funding === 'agreement.staking' ? spenders.agreementStake : spenders.collateral;
    if (value.kind === 'token.approve' && (!['conviction.stake', 'keeper.stake', 'agreement.collateral', 'agreement.staking', 'identity.deposit', 'identity.depositAndApply'].includes(value.funding) || !spender || !isAddress(spender) || spender.toLowerCase() === zeroAddress || BigInt(value.amount) === (1n << 256n) - 1n))
        throw new Error('Approval requires an exact amount and pinned collateral contract.');
    if (value.kind === 'agreement.approveAndStake' && (!spenders.agreementStake || !isAddress(spenders.agreementStake) || spenders.agreementStake.toLowerCase() === zeroAddress || BigInt(value.amount) === 0n || BigInt(value.amount) === (1n << 256n) - 1n))
        throw new Error('Agreement deposit requires an exact amount and pinned staking contract.');
    if ((value.kind === 'agreement.allowCollateralManager' || value.kind === 'agreement.increaseCollateralAllowance') && (!spenders.collateral || !isAddress(spenders.collateral) || spenders.collateral.toLowerCase() === zeroAddress))
        throw new Error('Agreement manager is not pinned.');
    if (value.kind === 'identity.fundFee' && (!spenders.identityArbitrator || !isAddress(spenders.identityArbitrator) || spenders.identityArbitrator.toLowerCase() === zeroAddress))
        throw new Error('Identity fee destination is not pinned.');
    if (value.kind === 'identity.approveManager' && (!spenders.identityManager || !isAddress(spenders.identityManager) || spenders.identityManager.toLowerCase() === zeroAddress || BigInt(value.amount) === 0n || BigInt(value.amount) === (1n << 256n) - 1n))
        throw new Error('Identity bond permission requires an exact amount and the pinned identity registry.');
    if (value.kind === 'identity.approveAndApply' && (!spenders.identityManager || !isAddress(spenders.identityManager) || spenders.identityManager.toLowerCase() === zeroAddress || BigInt(value.amount) === 0n || BigInt(value.amount) === (1n << 256n) - 1n))
        throw new Error('Identity application requires an exact amount and the pinned identity registry.');
    if (value.kind === 'token.swapApproval' && (!spenders.swapRouter || !isAddress(spenders.swapRouter) || BigInt(value.amount) === (1n << 256n) - 1n))
        throw new Error('Swap approval requires an exact amount and a pinned router.');
    if (value.kind === 'token.legacyApproval' && (!spenders.legacySpender || !isAddress(spenders.legacySpender) || BigInt(value.amount) === (1n << 256n) - 1n))
        throw new Error('Keeper approval requires an exact amount and a pinned spender.');
    if (value.kind === 'legacyKeeper.stake' && value.data !== '0x')
        throw new Error('The data field only supports 0x. Example: {"kind":"legacyKeeper.stake","keeper":"0x0000000000000000000000000000000000000001","amount":"1","data":"0x"}.');
    if (value.kind === 'keeper.applyQueued' && (BigInt(value.iterations) < 1n || BigInt(value.iterations) > 16n))
        throw new Error('Review between 1 and 16 waiting Keeper changes.');
    // Phase '2' is the drawing -> staking step after all draws; checkTransaction gates it with courtReopenStep.
    if (value.kind === 'court.passPhase' && value.phase !== '0' && value.phase !== '1' && value.phase !== '2')
        throw new Error('Only the staking, generating or fully drawn phase can be passed here.');
    if (value.kind === 'case.draw' && (BigInt(value.iterations) < 1n || BigInt(value.iterations) > 16n))
        throw new Error('Review between 1 and 16 draw iterations.');
    if (value.kind === 'keeper.collect' && BigInt(value.amount) === 0n)
        throw new Error('There is no released Keeper stake to collect.');
    const data = encodeFunctionData({ abi: spec.abi, functionName: spec.method, args: spec.args(value, spenders) });
    const decoded = decodeFunctionData({ abi: spec.abi, data });
    if (decoded.functionName !== spec.method || encodeFunctionData({ abi: spec.abi, functionName: decoded.functionName, args: decoded.args }).toLowerCase() !== data.toLowerCase())
        throw new Error('Intent selector or decoded arguments do not match.');
    return { intent: value, contract: spec.contract, method: spec.method, data };
}
