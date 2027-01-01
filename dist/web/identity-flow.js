import { decodeFunctionResult, encodeFunctionData, getAddress, parseAbi, zeroAddress, zeroHash } from 'viem';
import { erc20Abi } from '../abis/erc20.js';
import { IDENTITY_BOND, identityApproveAndCallAbi, identityManagerAbi, identityRegistryAbi, identityStakeAbi } from '../identity-abis.js';
import { buildIntent } from '../intents.js';
import { QueryFailure } from './profile.js';
const registryAbi = parseAbi([
    'function stakeRegistry() view returns (address)',
    'function latestApplicationOf(address) view returns (uint256)',
    'function isVerified(address) view returns (bool)',
    'function applications(uint256) view returns (address account, address applicant, bytes32 evidenceHash, uint64 submittedAt, uint64 challengeDeadline, uint8 status, address challenger, address defender, uint64 responseDeadline, bytes32 challengeEvidenceHash, bytes32 responseEvidenceHash, uint256 disputeId)',
    'function arbitrator() view returns (address)',
    'function activeMemberChallengeOf(address) view returns (uint256)',
    'function memberChallenges(uint256) view returns (address member, address challenger, address defender, bytes32 evidenceHash, bytes32 responseEvidenceHash, uint64 challengedAt, uint64 responseDeadline, uint8 status, uint256 disputeId)',
    'function applicationBond() view returns (uint256)',
    'function challengeBond() view returns (uint256)',
    'function responseBond() view returns (uint256)',
    'function challengeDuration() view returns (uint64)',
    'function responseDuration() view returns (uint64)',
    'function applyForVerification(bytes32 evidenceHash)',
    'function finalizeApplication(uint256 applicationId)',
    'function challengeApplication(uint256 applicationId, bytes32 evidenceHash)',
    'function defendApplication(uint256 applicationId, bytes32 evidenceHash)',
    'function challengeMember(address member, bytes32 evidenceHash)',
    'function defendMember(uint256 challengeId, bytes32 evidenceHash)',
    'function claimApplicationDefault(uint256 applicationId)',
    'function claimMemberChallengeDefault(uint256 challengeId)',
    'function resolveApplication(uint256 applicationId)',
    'function resolveMemberChallenge(uint256 challengeId)'
]);
const arbitratorAbi = parseAbi(['function feeToken() view returns (address)', 'function arbitrationCost() view returns (uint256)', 'function getRuling(uint256) view returns (bool,uint256)', 'function disputes(uint256) view returns (uint256 klerosDisputeId, bool openRuled, uint256 openRuling, uint64 openRuledAt)']);
const ledgerAbi = parseAbi(['function stakeToken() view returns (address)', 'function withdrawableBalanceOf(address) view returns (uint256)', 'function deposit(uint256 amount)']);
function extractRevertData(error, depth = 0) {
    if (depth > 6 || typeof error !== 'object' || error === null)
        return null;
    const e = error;
    for (const field of [e.data, e.raw]) {
        if (typeof field === 'string') {
            const match = /0x[0-9a-fA-F]{8,}/.exec(field);
            if (match)
                return match[0].slice(0, 10).toLowerCase();
        }
        else if (typeof field === 'object' && field !== null) {
            const nested = extractRevertData(field, depth + 1);
            if (nested)
                return nested;
        }
    }
    return e.cause !== undefined && e.cause !== error ? extractRevertData(e.cause, depth + 1) : null;
}
export async function identityFlow(p, input, rpc) {
    if (!p.identityRegistry || !p.jurySimulation || (p.chainId !== 31337 && !p.verifiedTestDao))
        throw new QueryFailure('identity-not-ready');
    if (await rpc.chain() !== p.chainId)
        throw new QueryFailure('wrong-chain');
    const { hash, number, timestamp } = await rpc.block();
    if (!hash || number === null)
        throw new QueryFailure('unavailable');
    const account = getAddress(input.account), registry = getAddress(p.identityRegistry);
    async function read(abi, to, functionName, args = []) {
        const data = encodeFunctionData({ abi, functionName, args });
        return decodeFunctionResult({ abi, functionName, data: await rpc.call({ to, data }, hash) });
    }
    const ledger = getAddress(await read(registryAbi, registry, 'stakeRegistry'));
    const [arbitratorAddress, token, applicationBond, challengeBond, responseBond, challengeDuration, responseDuration, available] = await Promise.all([
        read(registryAbi, registry, 'arbitrator'), read(ledgerAbi, ledger, 'stakeToken'), read(registryAbi, registry, 'applicationBond'), read(registryAbi, registry, 'challengeBond'),
        read(registryAbi, registry, 'responseBond'), read(registryAbi, registry, 'challengeDuration'), read(registryAbi, registry, 'responseDuration'),
        read(ledgerAbi, ledger, 'withdrawableBalanceOf', [account])
    ]);
    if (getAddress(token) !== getAddress(p.honey))
        throw new QueryFailure('identity-not-ready');
    const [symbol, decimals] = await Promise.all([read(erc20Abi, p.honey, 'symbol'), read(erc20Abi, p.honey, 'decimals')]);
    if (typeof symbol !== 'string' || !/^[a-zA-Z0-9._-]{1,16}$/.test(symbol) || Number(decimals) !== 18)
        throw new QueryFailure('identity-not-ready');
    const arbitrator = getAddress(arbitratorAddress);
    const [feeToken, feeCost, feeBalance, balance, allowance] = await Promise.all([read(arbitratorAbi, arbitrator, 'feeToken'), read(arbitratorAbi, arbitrator, 'arbitrationCost'), read(erc20Abi, p.honey, 'balanceOf', [arbitrator]), read(erc20Abi, p.honey, 'balanceOf', [account]), read(erc20Abi, p.honey, 'allowance', [account, ledger])]);
    if (getAddress(feeToken) !== getAddress(p.honey))
        throw new QueryFailure('identity-not-ready');
    // Unsupported (pre-manager) ledgers report null and fail closed for apply and approve-manager.
    const bondManager = await Promise.all([read(identityManagerAbi, ledger, 'contextManager', [IDENTITY_BOND]), read(identityManagerAbi, ledger, 'managerAllowance', [account, IDENTITY_BOND, registry])]).catch(() => null);
    const managerAllowance = bondManager && getAddress(bondManager[0]) === registry ? BigInt(bondManager[1]) : null;
    // Probe v0.3.0 single-tx capabilities read-only (no `from`) without invoking v0.3.0 calls on v0.2.0 deployments.
    const registryV3 = await rpc.call({ to: registry, data: encodeFunctionData({ abi: identityRegistryAbi, functionName: 'receiveApproval', args: [zeroAddress, 0n, zeroAddress, '0x'] }) }, hash)
        .then(() => false, err => extractRevertData(err) === '0xc1ab6dc1');
    let ledgerV3 = false, approveAndCallV3 = false, regAllowance = null;
    if (registryV3 && managerAllowance !== null) {
        const [ledgerProbe, tokenProbe, allowanceRead] = await Promise.all([
            rpc.call({ to: ledger, data: encodeFunctionData({ abi: identityStakeAbi, functionName: 'depositAndAllocate', args: [zeroAddress, IDENTITY_BOND, zeroHash, 0n] }) }, hash)
                .then(() => false, err => extractRevertData(err) === '0xc0fc8a8a'),
            rpc.call({ to: p.honey, data: encodeFunctionData({ abi: identityApproveAndCallAbi, functionName: 'approveAndCall', args: [registry, 0n, '0x'] }) }, hash)
                .then(() => false, err => extractRevertData(err) === '0x2c5211c6'),
            read(erc20Abi, p.honey, 'allowance', [account, registry]).then(value => BigInt(value), () => null)
        ]);
        ledgerV3 = ledgerProbe;
        approveAndCallV3 = tokenProbe;
        regAllowance = allowanceRead;
    }
    const singleTxApplySupported = Boolean(registryV3 && ledgerV3 && managerAllowance !== null);
    const approveAndCallSupported = Boolean(singleTxApplySupported && approveAndCallV3);
    const member = getAddress(input.member ?? account);
    const [activeChallenge, applicationId, verified] = await Promise.all([read(registryAbi, registry, 'activeMemberChallengeOf', [member]), read(registryAbi, registry, 'latestApplicationOf', [member]), read(registryAbi, registry, 'isVerified', [member])]);
    const application = applicationId > 0n ? await read(registryAbi, registry, 'applications', [applicationId]) : null;
    const applicationRuling = application && Number(application[5]) === 2 && application[7] !== '0x0000000000000000000000000000000000000000' ? await read(arbitratorAbi, arbitrator, 'getRuling', [application[11]]) : null;
    const memberChallenge = activeChallenge > 0n ? await read(registryAbi, registry, 'memberChallenges', [activeChallenge]) : null;
    const disputeLink = memberChallenge && Number(memberChallenge[7]) === 2 ? await read(arbitratorAbi, arbitrator, 'disputes', [memberChallenge[8]]) : null;
    const memberRuling = memberChallenge && Number(memberChallenge[7]) === 2 ? await read(arbitratorAbi, arbitrator, 'getRuling', [memberChallenge[8]]) : null;
    const quote = { account, registry, ledger, member, verified, token: { symbol, decimals: Number(decimals) }, application: application ? { id: String(applicationId), status: Number(application[5]), challengeDeadline: String(application[4]), responseDeadline: String(application[8]), challenger: application[6], defender: application[7], rulingReady: applicationRuling ? applicationRuling[0] && (applicationRuling[1] === 1n || applicationRuling[1] === 2n) : false } : null, memberChallenge: memberChallenge ? { id: String(activeChallenge), responseDeadline: String(memberChallenge[6]), status: Number(memberChallenge[7]), challenger: memberChallenge[1], defender: memberChallenge[2], rulingReady: memberRuling ? memberRuling[0] && (memberRuling[1] === 1n || memberRuling[1] === 2n) : false, disputeId: disputeLink ? String(disputeLink[0]) : null } : null, arbitrator, feeCost: String(feeCost), feeBalance: String(feeBalance), blockHash: hash, block: String(number), timestamp: String(timestamp), applicationBond: String(applicationBond), challengeBond: String(challengeBond), responseBond: String(responseBond), challengeDuration: String(challengeDuration), responseDuration: String(responseDuration), available: String(available), balance: String(balance), allowance: String(allowance), managerAllowance: managerAllowance === null ? null : String(managerAllowance), managerPermissionNeeded: managerAllowance === null ? null : managerAllowance < BigInt(applicationBond), singleTxApplySupported, approveAndCallSupported, registryAllowance: singleTxApplySupported && regAllowance !== null ? String(regAllowance) : null };
    if (!input.action)
        return quote;
    const evidence = input.evidenceHash;
    const id = input.id === undefined ? undefined : BigInt(input.id);
    let to = registry, data;
    switch (input.action) {
        case 'approve':
            to = p.honey;
            data = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [ledger, BigInt(input.amount)] });
            break;
        case 'fund-fee':
            if (BigInt(input.amount) !== BigInt(feeCost) - BigInt(feeBalance) || BigInt(feeCost) <= BigInt(feeBalance))
                throw new QueryFailure('identity-not-ready');
            to = p.honey;
            data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [arbitrator, BigInt(input.amount)] });
            break;
        case 'deposit':
            to = ledger;
            data = encodeFunctionData({ abi: ledgerAbi, functionName: 'deposit', args: [BigInt(input.amount)] });
            break;
        case 'approve-manager':
            if (managerAllowance === null || managerAllowance >= BigInt(applicationBond) || input.amount !== String(applicationBond))
                throw new QueryFailure('identity-not-ready');
            to = ledger;
            try {
                data = buildIntent({ kind: 'identity.approveManager', amount: input.amount }, { identityManager: registry }).data;
            }
            catch {
                throw new QueryFailure('identity-not-ready');
            }
            break;
        case 'approve-and-apply':
            if (!approveAndCallSupported || regAllowance !== 0n || BigInt(applicationBond) <= 0n || BigInt(balance) < BigInt(applicationBond) || input.amount !== String(applicationBond) || !evidence)
                throw new QueryFailure('identity-not-ready');
            to = p.honey;
            try {
                data = buildIntent({ kind: 'identity.approveAndApply', amount: input.amount, evidenceHash: evidence }, { identityManager: registry }).data;
            }
            catch {
                throw new QueryFailure('identity-not-ready');
            }
            break;
        case 'deposit-and-apply':
            if (!singleTxApplySupported || regAllowance === null || regAllowance < BigInt(applicationBond) || BigInt(applicationBond) <= 0n || BigInt(balance) < BigInt(applicationBond) || !evidence)
                throw new QueryFailure('identity-not-ready');
            try {
                data = buildIntent({ kind: 'identity.depositAndApply', evidenceHash: evidence }, {}).data;
            }
            catch {
                throw new QueryFailure('identity-not-ready');
            }
            break;
        case 'approve-registry':
            if (!singleTxApplySupported || regAllowance === null || BigInt(applicationBond) <= 0n || input.amount === undefined || !evidence || regAllowance >= BigInt(applicationBond))
                throw new QueryFailure('identity-not-ready');
            if (!(regAllowance === 0n ? BigInt(input.amount) === BigInt(applicationBond) && BigInt(balance) >= BigInt(applicationBond) : BigInt(input.amount) === 0n))
                throw new QueryFailure('identity-not-ready');
            to = p.honey;
            try {
                data = buildIntent({ kind: 'token.approve', funding: 'identity.depositAndApply', amount: input.amount }, { identityManager: registry }).data;
            }
            catch {
                throw new QueryFailure('identity-not-ready');
            }
            break;
        case 'apply':
            if (managerAllowance === null || managerAllowance < BigInt(applicationBond))
                throw new QueryFailure('identity-not-ready');
            data = encodeFunctionData({ abi: registryAbi, functionName: 'applyForVerification', args: [evidence] });
            break;
        case 'finalize':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'finalizeApplication', args: [id] });
            break;
        case 'challenge-application':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'challengeApplication', args: [id, evidence] });
            break;
        case 'defend-application':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'defendApplication', args: [id, evidence] });
            break;
        case 'challenge-member':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'challengeMember', args: [getAddress(input.member), evidence] });
            break;
        case 'defend-member':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'defendMember', args: [id, evidence] });
            break;
        case 'default-application':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'claimApplicationDefault', args: [id] });
            break;
        case 'default-member':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'claimMemberChallengeDefault', args: [id] });
            break;
        case 'resolve-application':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'resolveApplication', args: [id] });
            break;
        case 'resolve-member':
            data = encodeFunctionData({ abi: registryAbi, functionName: 'resolveMemberChallenge', args: [id] });
            break;
    }
    try {
        const out = await rpc.call({ from: account, to, data }, hash);
        if (input.action === 'approve-and-apply' && decodeFunctionResult({ abi: identityApproveAndCallAbi, functionName: 'approveAndCall', data: out }) !== true)
            throw new Error('Callback returned false.');
    }
    catch {
        throw new QueryFailure('identity-not-ready');
    }
    return { ...quote, tx: { chainId: p.chainId, from: account, to, data, value: '0' }, submitted: false };
}
