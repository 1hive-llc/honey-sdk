import { parseAbi } from 'viem';
export const identityRegistryAbi = parseAbi([
    'function stakeRegistry() view returns (address)',
    'function isVerified(address) view returns (bool)',
    'function arbitrator() view returns (address)',
    'function applyForVerification(bytes32 evidenceHash)',
    'function finalizeApplication(uint256 applicationId)',
    'function challengeApplication(uint256 applicationId,bytes32 evidenceHash)',
    'function defendApplication(uint256 applicationId,bytes32 evidenceHash)',
    'function challengeMember(address member,bytes32 evidenceHash)',
    'function defendMember(uint256 challengeId,bytes32 evidenceHash)',
    'function claimApplicationDefault(uint256 applicationId)',
    'function claimMemberChallengeDefault(uint256 challengeId)',
    'function resolveApplication(uint256 applicationId)',
    'function resolveMemberChallenge(uint256 challengeId)'
]);
export const identityStakeAbi = parseAbi(['function deposit(uint256 amount)', 'function withdrawableBalanceOf(address) view returns (uint256)', 'function stakeToken() view returns (address)']);
export const identityArbitratorAbi = parseAbi(['function feeToken() view returns (address)', 'function arbitrationCost() view returns (uint256)']);
// OptimisticIdentityRegistry public getters, honey-protocol 03fcc07.
export const identityStatusAbi = parseAbi([
    'function latestApplicationOf(address) view returns (uint256)',
    'function applications(uint256) view returns (address account, address applicant, bytes32 evidenceHash, uint64 submittedAt, uint64 challengeDeadline, uint8 status, address challenger, address defender, uint64 responseDeadline, bytes32 challengeEvidenceHash, bytes32 responseEvidenceHash, uint256 disputeId)',
    'function isVerified(address) view returns (bool)',
    'function statusOf(address) view returns (uint8)'
]);
