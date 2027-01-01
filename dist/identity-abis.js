import { keccak256, parseAbi, toHex } from 'viem';
export const identityRegistryAbi = parseAbi([
    'function stakeRegistry() view returns (address)',
    'function isVerified(address) view returns (bool)',
    'function arbitrator() view returns (address)',
    'function applyForVerification(bytes32 evidenceHash)',
    'function depositAndApply(bytes32 evidenceHash)',
    'function receiveApproval(address from,uint256 amount,address token,bytes data)',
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
export const identityStakeAbi = parseAbi([
    'function deposit(uint256 amount)',
    'function depositAndAllocate(address account,bytes32 context,bytes32 lockId,uint256 amount)',
    'function withdrawableBalanceOf(address) view returns (uint256)',
    'function stakeToken() view returns (address)'
]);
export const identityApproveAndCallAbi = parseAbi([
    'function approveAndCall(address spender,uint256 amount,bytes extraData) returns (bool)'
]);
export const identityRegistryErrorsAbi = parseAbi([
    'error InvalidToken()',
    'error InvalidAmount()',
    'error InvalidEvidenceData()',
    'error TransferFailed()',
    'error ReentrancyGuardReentrantCall()',
    'error SafeERC20CallFailed()',
    'error SafeERC20OperationFailed()'
]);
export const identityArbitratorAbi = parseAbi(['function feeToken() view returns (address)', 'function arbitrationCost() view returns (uint256)']);
// OptimisticIdentityRegistry public getters, honey-protocol 97c6eb92dde48e893c8c7b0872910b585df15007.
export const identityStatusAbi = parseAbi([
    'function latestApplicationOf(address) view returns (uint256)',
    'function applications(uint256) view returns (address account, address applicant, bytes32 evidenceHash, uint64 submittedAt, uint64 challengeDeadline, uint8 status, address challenger, address defender, uint64 responseDeadline, bytes32 challengeEvidenceHash, bytes32 responseEvidenceHash, uint256 disputeId)',
    'function isVerified(address) view returns (bool)',
    'function statusOf(address) view returns (uint8)'
]);
// StakeRegistry & OptimisticIdentityRegistry v0.3.0 surface, derived from honey-protocol
// 97c6eb92dde48e893c8c7b0872910b585df15007 abi/v0.3.0/{OptimisticIdentityRegistry,StakeRegistry}.json.
// Selector lock: approveManager 0xe7768c49, managerAllowance 0x8b522725, contextManager 0xadbcdcf7,
// depositAndAllocate 0x57cd9335, depositAndApply 0xb44eccc7, receiveApproval 0x8f4ffcb1.
export const IDENTITY_BOND = keccak256(toHex('honey-v2.stake-context.identity-bond'));
export const identityManagerAbi = parseAbi([
    'function approveManager(bytes32 context,address manager,uint256 amount)',
    'function managerAllowance(address account,bytes32 context,address manager) view returns (uint256)',
    'function contextManager(bytes32 context) view returns (address manager)',
    'function applicationBond() view returns (uint256)',
    'event ManagerApproved(address indexed account,bytes32 indexed context,address indexed manager,uint256 amount)'
]);
